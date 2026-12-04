import { sampleMenu } from '../data/menu';
import type {
  Menu, OrderRequest, OrderSnapshot, OrderStatus, ReviewReceipt, ReviewRequest
} from '../types';

/**
 * PROTOTYPE ADAPTER.
 * The real backend replaces these functions with HTTP calls and a real-time
 * channel (WebSocket/SSE). Its responses keep the same shape: prices and totals
 * are always server values; the browser never submits either.
 */
const latency = () => new Promise<void>((resolve) => setTimeout(resolve, 280));

/** Keep catalogue and orders alive across Vite hot module replacement. */
type HotData = { catalogue?: Menu; orders?: Map<string, OrderSnapshot> };
const hot = import.meta.hot;
const globalKey = '__reco_api_state__';
const globals = globalThis as Record<string, unknown>;
const shared: HotData = (globals[globalKey] as HotData | undefined) ?? {};
globals[globalKey] = shared;

let catalogue: Menu | undefined = shared.catalogue;

export async function getMenu(): Promise<Menu> {
  await latency();
  catalogue = structuredClone(sampleMenu);
  shared.catalogue = catalogue;
  return catalogue;
}

const ORDER_STORAGE = 'reco-orders';

function loadOrders(): Map<string, OrderSnapshot> {
  try {
    const raw = localStorage.getItem(ORDER_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, OrderSnapshot>;
      if (parsed && typeof parsed === 'object') return new Map(Object.entries(parsed));
    }
  } catch {
    // Corrupt or unavailable storage must not break the prototype.
  }
  return new Map();
}

function persistOrders(): void {
  try {
    localStorage.setItem(ORDER_STORAGE, JSON.stringify(Object.fromEntries(storedOrders)));
  } catch {
    // Orders remain available in memory for this session.
  }
}

const storedOrders: Map<string, OrderSnapshot> = shared.orders ?? loadOrders();
shared.orders = storedOrders;

const PROGRESSION: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready', 'completed'];
const UPDATE_INTERVAL = 7000;

type OrderListener = (order: OrderSnapshot | null) => void;
type OrderChannel = { listeners: Set<OrderListener>; timer: ReturnType<typeof setInterval> | null };
const channels = new Map<string, OrderChannel>();

export async function submitOrder(request: OrderRequest): Promise<OrderSnapshot> {
  await latency();
  if (!request.tableId) {
    throw new Error('This order has no table. Open the menu using your table QR code.');
  }
  if (request.lines.length === 0) {
    throw new Error('Your cart is empty. Add something from the menu first.');
  }

  const source = catalogue ?? sampleMenu;
  const lines = request.lines.map((line, index) => {
    const product = source.products.find((p) => p.id === line.productId);
    if (!product) throw new Error('An item is no longer on the menu. Review your cart and try again.');
    if (!product.available) throw new Error(`${product.name} is sold out. Remove it from your cart.`);

    const selected = product.options.flatMap((group) =>
      line.optionIds
        .map((id) => group.choices.find((choice) => choice.id === id))
        .filter((choice) => choice !== undefined)
        .map((choice) => ({
          groupId: group.id,
          groupLabel: group.label,
          choiceId: choice.id,
          choiceLabel: choice.label,
          priceDelta: choice.priceDelta
        }))
    );

    return {
      id: `line-${index}-${product.id}`,
      productId: product.id,
      name: product.name,
      unitPrice: product.price + selected.reduce((sum, o) => sum + o.priceDelta, 0),
      quantity: line.quantity,
      options: selected,
      note: line.note
    };
  });

  // Server-owned total. The prototype adapter computes it from catalogue prices.
  const order: OrderSnapshot = {
    id: `RC-${Math.floor(1000 + Math.random() * 9000)}`,
    tableId: request.tableId,
    status: 'pending',
    placedAt: new Date().toISOString(),
    lines,
    total: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  };
  storedOrders.set(order.id, order);
  persistOrders();
  return structuredClone(order);
}

/**
 * Prototype review endpoint. The real backend performs these checks authoritatively,
 * deduplicates by order + item, and updates the aggregate it serves to the catalogue.
 * No customer identity or price is submitted.
 */
export async function submitReview(request: ReviewRequest): Promise<ReviewReceipt> {
  await latency();
  if (!Number.isInteger(request.rating) || request.rating < 1 || request.rating > 5) {
    throw new Error('Choose a rating between 1 and 5 stars.');
  }
  const order = storedOrders.get(request.orderId);
  if (!order) throw new Error('We could not find that order. Ask at the counter if you need help.');
  if (order.status !== 'ready' && order.status !== 'completed') {
    throw new Error('You can rate items once your order is ready.');
  }
  if (!order.lines.some((line) => line.productId === request.productId)) {
    throw new Error('That item is not in this order.');
  }
  return {
    orderId: request.orderId,
    productId: request.productId,
    rating: request.rating,
    acceptedAt: new Date().toISOString()
  };
}

function snapshot(id: string): OrderSnapshot | null {
  const order = storedOrders.get(id);
  return order ? structuredClone(order) : null;
}

export async function getOrder(id: string): Promise<OrderSnapshot> {
  await latency();
  const order = snapshot(id);
  if (!order) throw new Error('We could not find that order. Check the order number and try again.');
  return order;
}

/**
 * Simulated live order channel. One timer per order, one shared stream for all
 * listeners. In production this is a WebSocket/SSE subscription; the component
 * contract (callback + unsubscribe) stays the same.
 */
export function subscribeToOrder(id: string, listener: OrderListener): () => void {
  let channel = channels.get(id);
  if (!channel) {
    channel = { listeners: new Set(), timer: null };
    channels.set(id, channel);
  }
  channel.listeners.add(listener);
  listener(snapshot(id));

  if (channel.timer === null && storedOrders.has(id)) {
    channel.timer = setInterval(() => {
      const order = storedOrders.get(id);
      if (!order) return;
      const index = PROGRESSION.indexOf(order.status);
      if (index >= 0 && index < PROGRESSION.length - 1) {
        order.status = PROGRESSION[index + 1];
        persistOrders();
      }
      const current = snapshot(id);
      for (const notify of channel?.listeners ?? []) notify(current);
    }, UPDATE_INTERVAL);
  }

  return () => {
    const active = channels.get(id);
    if (!active) return;
    active.listeners.delete(listener);
    if (active.listeners.size === 0) {
      if (active.timer !== null) clearInterval(active.timer);
      channels.delete(id);
    }
  };
}

hot?.dispose(() => {
  for (const channel of channels.values()) {
    if (channel.timer !== null) clearInterval(channel.timer);
  }
  channels.clear();
});
