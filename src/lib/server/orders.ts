import { randomBytes, randomUUID } from 'node:crypto';
import type {
  CartLine,
  OrderRequestLine,
  OrderSnapshot,
  OrderStatus,
  ReviewReceipt,
  SelectedOption
} from '#lib/types';
import { db, ready } from './db';
import { getTableByToken, isOrdersOpen } from './catalog';
import { cairoMonthRange } from './time';
import { getLoyalty, normalizePhone, REWARD_STAMPS } from './loyalty';
import { formatOrderMessage, telegramConfigured } from './telegram';

export class OrderError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const ORDER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const ORDER_ID_PATTERN = /^RC-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6,12}$/;

function orderCode(length = 8): string {
  const bytes = randomBytes(length);
  let code = '';
  for (const byte of bytes) code += ORDER_ALPHABET[byte % ORDER_ALPHABET.length];
  return code;
}

export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'rejected', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['completed', 'cancelled'],
  completed: [],
  rejected: [],
  cancelled: []
};

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled'
};

interface ProductRow {
  id: string;
  name: string;
  price: number;
  available: boolean;
  drink: boolean;
}

interface GroupRow {
  id: string;
  product_id: string;
  label: string;
  required: boolean;
  multiple: boolean;
}

interface ChoiceRow {
  group_id: string;
  id: string;
  label: string;
  price_delta: number;
}

interface OrderRow {
  id: string;
  table_id: string;
  status: OrderStatus;
  total: number;
  note: string | null;
  customer_phone: string | null;
  discount: number;
  created_at: string;
}

interface LineRow {
  id: string;
  order_id: string;
  product_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  note: string | null;
}

interface LineOptionRow {
  line_id: string;
  group_id: string;
  group_label: string;
  choice_id: string;
  choice_label: string;
  price_delta: number;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

function cleanNote(note: unknown): string | undefined {
  if (typeof note !== 'string') return undefined;
  const trimmed = note.trim().slice(0, 200);
  return trimmed || undefined;
}

/** Creates an order from identifiers only. Every price is recalculated here. */
export async function createOrder(input: {
  tableId?: unknown;
  lines?: unknown;
  customerPhone?: unknown;
  useReward?: unknown;
}): Promise<OrderSnapshot> {
  await ready();

  const tableToken = typeof input.tableId === 'string' ? input.tableId.trim() : '';
  const table = await getTableByToken(tableToken);
  if (!table || !table.active) {
    throw new OrderError(400, 'This table is not recognised. Scan the QR code on your table and try again.');
  }
  if (!(await isOrdersOpen())) {
    throw new OrderError(409, 'The café is not taking orders right now. Please ask the team at the counter.');
  }
  const waiting = await db().execute({
    sql: `SELECT id FROM orders WHERE table_id = ? AND status = 'pending' LIMIT 1`,
    args: [table.id]
  });
  if (waiting.rows.length > 0) {
    throw new OrderError(
      409,
      'There is already an order waiting at this table. Follow its status or cancel it before ordering again.'
    );
  }
  const rawPhone = typeof input.customerPhone === 'string' ? input.customerPhone.trim() : '';
  const customerPhone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !customerPhone) {
    throw new OrderError(400, 'That phone number does not look right.');
  }
  if (!Array.isArray(input.lines) || input.lines.length === 0) {
    throw new OrderError(400, 'Your cart is empty. Add something from the menu first.');
  }
  if (input.lines.length > 50) {
    throw new OrderError(400, 'This order has too many lines.');
  }

  const requested = input.lines.map((raw): OrderRequestLine => {
    const line = (raw ?? {}) as Record<string, unknown>;
    const quantity = Number(line.quantity);
    if (typeof line.productId !== 'string' || !line.productId) {
      throw new OrderError(400, 'An item in your cart is invalid. Remove it and add it again.');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new OrderError(400, 'Each item needs a quantity between 1 and 99.');
    }
    const optionIds = Array.isArray(line.optionIds)
      ? [...new Set(line.optionIds.filter((id): id is string => typeof id === 'string'))]
      : [];
    return {
      productId: line.productId,
      optionIds,
      quantity,
      note: cleanNote(line.note)
    };
  });

  const database = db();
  const productIds = [...new Set(requested.map((line) => line.productId))];
  const productResult = await database.execute({
    sql: `SELECT p.id, p.name, p.price, p.available, c.drink
      FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.id IN (${placeholders(productIds.length)})`,
    args: productIds
  });
  const products = new Map(
    (productResult.rows as unknown as ProductRow[]).map((row) => [row.id, row])
  );

  const groupsResult = await database.execute({
    sql: `SELECT id, product_id, label, required, multiple FROM option_groups
      WHERE product_id IN (${placeholders(productIds.length)})`,
    args: productIds
  });
  const groups = groupsResult.rows as unknown as GroupRow[];
  const groupIds = groups.map((group) => group.id);
  const choicesResult = groupIds.length
    ? await database.execute({
        sql: `SELECT group_id, id, label, price_delta FROM option_choices
          WHERE group_id IN (${placeholders(groupIds.length)})`,
        args: groupIds
      })
    : { rows: [] };
  const choices = choicesResult.rows as unknown as ChoiceRow[];

  const lines: CartLine[] = requested.map((line) => {
    const product = products.get(line.productId);
    if (!product) {
      throw new OrderError(400, 'An item is no longer on the menu. Review your cart and try again.');
    }
    if (!product.available) {
      throw new OrderError(409, `${product.name} is sold out. Remove it from your cart.`);
    }

    const productGroups = groups.filter((group) => group.product_id === product.id);
    const selected: SelectedOption[] = [];
    for (const optionId of line.optionIds) {
      const group = productGroups.find((candidate) =>
        choices.some((choice) => choice.group_id === candidate.id && choice.id === optionId)
      );
      if (!group) {
        throw new OrderError(400, `An option for ${product.name} is invalid. Choose again.`);
      }
      const choice = choices.find(
        (candidate) => candidate.group_id === group.id && candidate.id === optionId
      );
      if (!choice) {
        throw new OrderError(400, `An option for ${product.name} is invalid. Choose again.`);
      }
      selected.push({
        groupId: group.id,
        groupLabel: group.label,
        choiceId: choice.id,
        choiceLabel: choice.label,
        priceDelta: choice.price_delta
      });
    }

    for (const group of productGroups) {
      const chosen = selected.filter((option) => option.groupId === group.id);
      if (!group.multiple && chosen.length > 1) {
        throw new OrderError(400, `Choose only one ${group.label.toLowerCase()} for ${product.name}.`);
      }
      if (group.required && chosen.length === 0) {
        throw new OrderError(400, `Choose a ${group.label.toLowerCase()} for ${product.name}.`);
      }
    }

    const unitPrice = product.price + selected.reduce((sum, option) => sum + option.priceDelta, 0);
    return {
      id: `line-${randomUUID()}`,
      productId: product.id,
      name: product.name,
      unitPrice,
      quantity: line.quantity,
      options: selected,
      note: line.note
    };
  });

  const linesTotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const useReward = input.useReward === true;
  let discount = 0;
  if (useReward) {
    if (!customerPhone) {
      throw new OrderError(400, 'Add your phone number to use your free drink.');
    }
    const drinkPrices = lines
      .filter((line) => products.get(line.productId)?.drink)
      .map((line) => line.unitPrice);
    if (drinkPrices.length === 0) {
      throw new OrderError(400, 'Add a drink to use your free drink reward.');
    }
    discount = Math.min(Math.max(...drinkPrices), linesTotal);
  }
  const total = Math.max(0, linesTotal - discount);
  const orderId = `RC-${orderCode()}`;
  const now = new Date().toISOString();
  const snapshot: OrderSnapshot = {
    id: orderId,
    tableId: table.id,
    status: 'pending',
    placedAt: now,
    lines,
    total,
    discount: discount || undefined
  };

  // Spend the reward first, atomically, so two orders cannot use it twice.
  let redemptionId: number | null = null;
  if (useReward) {
    const redeemed = await database.execute({
      sql: `INSERT INTO loyalty_redemptions (phone, stamps, order_id, created_at)
        SELECT ?, ?, NULL, ?
        WHERE (
          (SELECT COUNT(*) FROM orders
            WHERE customer_phone = ? AND status NOT IN ('rejected', 'cancelled'))
          + (SELECT COALESCE(SUM(stamps), 0) FROM loyalty_adjustments WHERE phone = ?)
          - (SELECT COALESCE(SUM(stamps), 0) FROM loyalty_redemptions WHERE phone = ?)
        ) >= ? RETURNING id`,
      args: [customerPhone, REWARD_STAMPS, now, customerPhone, customerPhone, customerPhone, REWARD_STAMPS]
    });
    if (!redeemed.rows[0]) {
      throw new OrderError(409, 'That free drink was already used. Reload the page and try again.');
    }
    redemptionId = Number(redeemed.rows[0].id);
  }

  const transaction = await database.transaction('write');
  try {
    await transaction.execute({
      sql: `INSERT INTO orders (id, table_id, status, total, note, customer_phone, discount, created_at, updated_at)
        VALUES (?, ?, 'pending', ?, NULL, ?, ?, ?, ?)`,
      args: [orderId, table.id, total, customerPhone, discount, now, now]
    });
    for (const line of lines) {
      await transaction.execute({
        sql: `INSERT INTO order_lines (id, order_id, product_id, name, unit_price, quantity, note)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [line.id, orderId, line.productId, line.name, line.unitPrice, line.quantity, line.note ?? null]
      });
      for (const option of line.options) {
        await transaction.execute({
          sql: `INSERT INTO order_line_options
            (line_id, group_id, group_label, choice_id, choice_label, price_delta)
            VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            line.id,
            option.groupId,
            option.groupLabel,
            option.choiceId,
            option.choiceLabel,
            option.priceDelta
          ]
        });
      }
    }
    await transaction.execute({
      sql: `INSERT INTO notification_outbox (order_id, payload, status, created_at)
        VALUES (?, ?, ?, ?)`,
      args: [
        orderId,
        formatOrderMessage(snapshot),
        telegramConfigured() ? 'pending' : 'disabled',
        now
      ]
    });
    await transaction.commit();
  } catch (cause) {
    await transaction.rollback();
    if (redemptionId !== null) {
      await database
        .execute({ sql: 'DELETE FROM loyalty_redemptions WHERE id = ?', args: [redemptionId] })
        .catch(() => {
          // Staff can correct a lost reward with a manual stamp adjustment.
        });
    }
    throw cause;
  }

  if (redemptionId !== null) {
    await database.execute({
      sql: 'UPDATE loyalty_redemptions SET order_id = ? WHERE id = ?',
      args: [orderId, redemptionId]
    });
  }

  if (customerPhone) {
    const loyalty = await getLoyalty(customerPhone);
    snapshot.loyalty = {
      available: loyalty.available,
      progress: loyalty.progress,
      needed: loyalty.needed,
      rewardsReady: loyalty.rewardsReady
    };
  }

  return snapshot;
}

function toSnapshot(
  order: OrderRow,
  lines: LineRow[],
  options: LineOptionRow[]
): OrderSnapshot {
  const optionsByLine = new Map<string, SelectedOption[]>();
  for (const option of options) {
    const list = optionsByLine.get(option.line_id) ?? [];
    list.push({
      groupId: option.group_id,
      groupLabel: option.group_label,
      choiceId: option.choice_id,
      choiceLabel: option.choice_label,
      priceDelta: option.price_delta
    });
    optionsByLine.set(option.line_id, list);
  }
  return {
    id: order.id,
    tableId: order.table_id,
    status: order.status,
    placedAt: order.created_at,
    total: order.total,
    discount: order.discount || undefined,
    note: order.note ?? undefined,
    lines: lines.map((line) => ({
      id: line.id,
      productId: line.product_id,
      name: line.name,
      unitPrice: line.unit_price,
      quantity: line.quantity,
      options: optionsByLine.get(line.id) ?? [],
      note: line.note ?? undefined
    }))
  };
}

async function snapshotsFor(orders: OrderRow[]): Promise<OrderSnapshot[]> {
  if (orders.length === 0) return [];
  const database = db();
  const ids = orders.map((order) => order.id);
  const [lineResult, optionResult] = await Promise.all([
    database.execute({
      sql: `SELECT id, order_id, product_id, name, unit_price, quantity, note
        FROM order_lines WHERE order_id IN (${placeholders(ids.length)})`,
      args: ids
    }),
    database.execute({
      sql: `SELECT o.line_id, o.group_id, o.group_label, o.choice_id, o.choice_label, o.price_delta
        FROM order_line_options o
        JOIN order_lines l ON l.id = o.line_id
        WHERE l.order_id IN (${placeholders(ids.length)})`,
      args: ids
    })
  ]);
  const lines = lineResult.rows as unknown as LineRow[];
  const options = optionResult.rows as unknown as LineOptionRow[];
  return orders.map((order) =>
    toSnapshot(
      order,
      lines.filter((line) => line.order_id === order.id),
      options
    )
  );
}

export async function getOrder(id: string): Promise<OrderSnapshot | null> {
  if (!ORDER_ID_PATTERN.test(id)) return null;
  await ready();
  const result = await db().execute({
    sql: 'SELECT id, table_id, status, total, note, customer_phone, discount, created_at FROM orders WHERE id = ?',
    args: [id]
  });
  const order = result.rows[0] as unknown as OrderRow | undefined;
  if (!order) return null;
  const [snapshot] = await snapshotsFor([order]);
  if (snapshot && order.customer_phone) {
    const loyalty = await getLoyalty(order.customer_phone);
    snapshot.loyalty = {
      available: loyalty.available,
      progress: loyalty.progress,
      needed: loyalty.needed,
      rewardsReady: loyalty.rewardsReady
    };
  }
  return snapshot;
}

export async function listOrders(limit = 100): Promise<OrderSnapshot[]> {
  await ready();
  const result = await db().execute({
    sql: `SELECT id, table_id, status, total, note, customer_phone, discount, created_at FROM orders
      ORDER BY created_at DESC LIMIT ?`,
    args: [Math.min(Math.max(limit, 1), 200)]
  });
  return snapshotsFor(result.rows as unknown as OrderRow[]);
}

/** Cancels pending orders that have waited longer than their lifetime. */
export async function cancelStalePending(minutes: number): Promise<number> {
  await ready();
  const cutoff = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const result = await db().execute({
    sql: `UPDATE orders SET status = 'cancelled', updated_at = ?
      WHERE status = 'pending' AND created_at < ? RETURNING id`,
    args: [new Date().toISOString(), cutoff]
  });
  return result.rows.length;
}

export interface OrderMonth {
  month: string;
  orders: number;
}

/** Months that contain orders, newest first. */
export async function listOrderMonths(): Promise<OrderMonth[]> {
  await ready();
  const result = await db().execute(
    `SELECT substring(created_at, 1, 7) AS month, COUNT(*) AS orders
      FROM orders GROUP BY month ORDER BY month DESC`
  );
  return result.rows.map((row) => ({
    month: String(row.month),
    orders: Number(row.orders)
  }));
}

export async function listOrdersForMonth(month: string): Promise<OrderSnapshot[]> {
  await ready();
  const { start, end } = cairoMonthRange(month);
  const result = await db().execute({
    sql: `SELECT id, table_id, status, total, note, customer_phone, discount, created_at FROM orders
      WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC LIMIT 500`,
    args: [start, end]
  });
  return snapshotsFor(result.rows as unknown as OrderRow[]);
}

/** A customer may cancel their own order only while it is still pending. */
export async function cancelPendingOrder(id: string): Promise<OrderSnapshot> {
  await ready();
  const result = await db().execute({
    sql: `UPDATE orders SET status = 'cancelled', updated_at = ?
      WHERE id = ? AND status = 'pending' RETURNING id`,
    args: [new Date().toISOString(), id]
  });
  if (result.rows.length === 0) {
    const existing = await getOrder(id);
    if (!existing) throw new OrderError(404, 'We could not find that order.');
    throw new OrderError(409, 'This order is no longer waiting for the café, so it cannot be cancelled here.');
  }
  await refundReward(id);
  const order = await getOrder(id);
  if (!order) throw new OrderError(404, 'We could not find that order.');
  return order;
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  await ready();
  const database = db();
  const result = await database.execute({
    sql: 'SELECT status FROM orders WHERE id = ?',
    args: [id]
  });
  const row = result.rows[0];
  if (!row) throw new OrderError(404, 'Order not found.');
  const current = String(row.status) as OrderStatus;
  if (current === status) return;
  if (!STATUS_FLOW[current]?.includes(status)) {
    throw new OrderError(409, `Cannot move an order from ${STATUS_LABELS[current]} to ${STATUS_LABELS[status]}.`);
  }
  await database.execute({
    sql: 'UPDATE orders SET status = ?, updated_at = ? WHERE id = ?',
    args: [status, new Date().toISOString(), id]
  });
  if (status === 'cancelled' || status === 'rejected') await refundReward(id);
}

/** A cancelled order gives back the free drink it spent. */
async function refundReward(orderId: string): Promise<void> {
  await db().execute({
    sql: 'DELETE FROM loyalty_redemptions WHERE order_id = ?',
    args: [orderId]
  });
}

/** Reviews are accepted only for a real, finished order containing the item. */
export async function submitReview(input: {
  orderId: string;
  productId: string;
  rating: number;
}): Promise<ReviewReceipt> {
  await ready();
  const { orderId, productId } = input;
  const rating = Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new OrderError(400, 'Choose a rating between 1 and 5 stars.');
  }

  const order = await getOrder(orderId);
  if (!order) throw new OrderError(404, 'We could not find that order.');
  if (order.status !== 'ready' && order.status !== 'completed') {
    throw new OrderError(409, 'You can rate items once your order is ready.');
  }
  if (!order.lines.some((line) => line.productId === productId)) {
    throw new OrderError(400, 'That item is not in this order.');
  }

  const database = db();
  const now = new Date().toISOString();
  try {
    await database.execute({
      sql: 'INSERT INTO reviews (order_id, product_id, rating, created_at) VALUES (?, ?, ?, ?)',
      args: [orderId, productId, rating, now]
    });
  } catch {
    throw new OrderError(409, 'You already rated this item for this order.');
  }

  const product = await database.execute({
    sql: 'SELECT rating, review_count FROM products WHERE id = ?',
    args: [productId]
  });
  const row = product.rows[0];
  if (row) {
    const count = Number(row.review_count ?? 0);
    const previous = row.rating === null ? 0 : Number(row.rating);
    const nextCount = count + 1;
    const nextRating = Math.round(((previous * count + rating) / nextCount) * 10) / 10;
    await database.execute({
      sql: 'UPDATE products SET rating = ?, review_count = ? WHERE id = ?',
      args: [nextRating, nextCount, productId]
    });
  }

  return { orderId, productId, rating, acceptedAt: now };
}
