import { fail, redirect } from '@sveltejs/kit';
import { getMenu, getPendingLifetime, isOrdersOpen, listTables, setOrdersOpen, setPendingLifetime, toggleTable as flipTable } from '#lib/server/catalog';
import {
  cancelStalePending,
  listOrderMonths,
  listOrders,
  listOrdersForMonth,
  OrderError,
  STATUS_FLOW,
  STATUS_LABELS,
  updateOrderStatus
} from '#lib/server/orders';
import { db, ready } from '#lib/server/db';
import { endSession, startSession } from '#lib/server/auth';
import { hashPassword, verifyPassword } from '#lib/server/password';
import { adjustStamps as adjustCustomerStamps, listLoyaltyCustomers, loyaltySummary, LoyaltyError, normalizePhone, redeemReward, REWARD_STAMPS } from '#lib/server/loyalty';
import { deleteProductImage, ImageError, saveProductImage } from '#lib/server/images';
import { buildMonthAnalytics } from '#lib/server/analytics';
import { shiftMonth } from '#lib/server/time';
import type { OrderStatus } from '#lib/types';

export async function load({ url }) {
  const lifetime = await getPendingLifetime();
  const expired = await cancelStalePending(lifetime);

  const [orders, menu, open, months, tables, loyalty, loyaltyCustomers] = await Promise.all([
    listOrders(100),
    getMenu(),
    isOrdersOpen(),
    listOrderMonths(),
    listTables(),
    loyaltySummary(),
    listLoyaltyCustomers(25)
  ]);

  const active = orders.filter((order) => !['completed', 'rejected', 'cancelled'].includes(order.status));
  const since = Date.now() - 24 * 60 * 60 * 1000;
  const recent = orders.filter((order) => new Date(order.placedAt).getTime() >= since);
  const earned = recent
    .filter((order) => order.status !== 'rejected' && order.status !== 'cancelled')
    .reduce((sum, order) => sum + order.total, 0);

  const requestedMonth = url.searchParams.get('month');
  const month = requestedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : null;
  const monthOrders = month ? await listOrdersForMonth(month) : [];
  const previousOrders = month ? await listOrdersForMonth(shiftMonth(month, -1)) : [];
  const analytics = month ? buildMonthAnalytics(month, monthOrders, previousOrders) : null;

  return {
    orders,
    menu,
    open,
    flow: STATUS_FLOW,
    labels: STATUS_LABELS,
    lifetime,
    expired,
    loyalty,
    loyaltyCustomers,
    rewardStamps: REWARD_STAMPS,
    all: url.searchParams.get('all') === '1',
    recentCutoff: new Date(since).toISOString(),
    months,
    tables: tables.map((table) => ({ ...table, url: `${url.origin}/?t=${table.token}` })),
    month,
    monthOrders,
    analytics,
    stats: {
      active: active.length,
      pending: orders.filter((order) => order.status === 'pending').length,
      ready: orders.filter((order) => order.status === 'ready').length,
      recent: recent.length,
      earned
    }
  };
}

function requireAdmin(locals: App.Locals): { id: string; username: string } {
  if (!locals.admin) redirect(303, '/admin/login');
  return locals.admin;
}

export const actions = {
  setStatus: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const orderId = String(data.get('orderId') ?? '');
    const status = String(data.get('status') ?? '') as OrderStatus;
    try {
      await updateOrderStatus(orderId, status);
    } catch (cause) {
      if (cause instanceof OrderError) return fail(cause.status, { error: cause.message });
      throw cause;
    }
    return { message: `${orderId} is now ${STATUS_LABELS[status] ?? status}.` };
  },

  setPendingLifetime: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const minutes = Number(data.get('minutes'));
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 240) {
      return fail(400, { error: 'Pending lifetime must be between 5 and 240 minutes.' });
    }
    await setPendingLifetime(minutes);
    return { message: `Unaccepted orders will be cancelled after ${minutes} minutes.` };
  },

  toggleOrders: async ({ locals }) => {
    requireAdmin(locals);
    const open = await isOrdersOpen();
    await setOrdersOpen(!open);
    return { message: open ? 'New orders are paused.' : 'New orders are open.' };
  },

  toggleProduct: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const id = String(data.get('productId') ?? '');
    const result = await db().execute({
      sql: 'UPDATE products SET available = NOT available WHERE id = ? RETURNING id',
      args: [id]
    });
    if (result.rows.length === 0) return fail(404, { error: 'Product not found.' });
    return { message: `Availability updated for ${id}.` };
  },

  updateProduct: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const id = String(data.get('productId') ?? '');
    const name = String(data.get('name') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    const price = Number(data.get('price'));

    if (!id) return fail(400, { error: 'Missing product.' });
    if (!name || name.length > 80) return fail(400, { error: 'Product name must be 1–80 characters.' });
    if (description.length > 300) return fail(400, { error: 'Description must be 300 characters or fewer.' });
    if (!Number.isInteger(price) || price < 0 || price > 100000) {
      return fail(400, { error: 'Price must be a whole number of EGP.' });
    }

    let image: string | null = null;
    try {
      image = await saveProductImage(data.get('image'));
    } catch (cause) {
      if (cause instanceof ImageError) return fail(400, { error: cause.message });
      throw cause;
    }

    const database = db();
    const previous = await database.execute({
      sql: 'SELECT image FROM products WHERE id = ?',
      args: [id]
    });
    if (previous.rows.length === 0) return fail(404, { error: 'Product not found.' });

    await database.execute({
      sql: `UPDATE products
        SET name = ?, description = ?, price = ?, image = COALESCE(?, image)
        WHERE id = ? RETURNING id`,
      args: [name, description, price, image, id]
    });

    if (image) await deleteProductImage(previous.rows[0]?.image as string | null);
    return { message: `${name} saved.` };
  },

  createProduct: async ({ request, locals }) => {
    requireAdmin(locals);
    await ready();
    const data = await request.formData();
    const name = String(data.get('name') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    const categoryId = String(data.get('categoryId') ?? '');
    const price = Number(data.get('price'));

    if (!name || name.length > 80) return fail(400, { error: 'Product name must be 1–80 characters.' });
    if (description.length > 300) return fail(400, { error: 'Description must be 300 characters or fewer.' });
    if (!Number.isInteger(price) || price < 0 || price > 100000) {
      return fail(400, { error: 'Price must be a whole number of EGP.' });
    }

    let image: string | null = null;
    try {
      image = await saveProductImage(data.get('image'));
    } catch (cause) {
      if (cause instanceof ImageError) return fail(400, { error: cause.message });
      throw cause;
    }

    const database = db();
    const category = await database.execute({
      sql: 'SELECT id FROM categories WHERE id = ?',
      args: [categoryId]
    });
    if (!category.rows[0]) return fail(400, { error: 'Choose an existing category.' });

    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'item';
    const id = `${base}-${Date.now().toString(36).slice(-4)}`;

    await database.execute({
      sql: `INSERT INTO products
        (id, category_id, name, description, price, image, available, rating, review_count, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, TRUE, NULL, 0, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM products))`,
      args: [id, categoryId, name, description, price, image]
    });
    return { message: `${name} added.` };
  },

  deleteProduct: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const id = String(data.get('productId') ?? '');
    if (!id) return fail(400, { error: 'Missing product.' });

    const database = db();
    const product = await database.execute({
      sql: 'SELECT image FROM products WHERE id = ?',
      args: [id]
    });
    await database.execute({
      sql: 'DELETE FROM option_choices WHERE group_id IN (SELECT id FROM option_groups WHERE product_id = ?)',
      args: [id]
    });
    await database.execute({
      sql: 'DELETE FROM option_groups WHERE product_id = ?',
      args: [id]
    });
    await database.execute({ sql: 'DELETE FROM products WHERE id = ?', args: [id] });
    await deleteProductImage(product.rows[0]?.image as string | null);
    return { message: 'Product removed.' };
  },

  adjustStamps: async ({ request, locals }) => {
    requireAdmin(locals);
    const data = await request.formData();
    const phone = normalizePhone(data.get('phone'));
    const stamps = Number(data.get('stamps'));
    const note = String(data.get('note') ?? '');
    if (!phone) return fail(400, { error: 'Enter a valid phone number.' });
    try {
      const card = await adjustCustomerStamps(phone, stamps, note);
      return { message: `${phone} now has ${card.available} stamps.` };
    } catch (cause) {
      if (cause instanceof LoyaltyError) return fail(400, { error: cause.message });
      throw cause;
    }
  },

  redeemStamp: async ({ request, locals }) => {
    requireAdmin(locals);
    const phone = normalizePhone((await request.formData()).get('phone'));
    if (!phone) return fail(400, { error: 'Missing customer phone.' });
    try {
      const card = await redeemReward(phone);
      return { message: `Free drink redeemed for ${phone}. ${card.progress}/${REWARD_STAMPS} stamps towards the next one.` };
    } catch (cause) {
      if (cause instanceof LoyaltyError) return fail(400, { error: cause.message });
      throw cause;
    }
  },

  changePassword: async ({ request, locals, cookies }) => {
    const admin = requireAdmin(locals);
    const data = await request.formData();
    const current = String(data.get('current') ?? '');
    const next = String(data.get('next') ?? '');
    const confirm = String(data.get('confirm') ?? '');

    if (next.length < 8) return fail(400, { error: 'The new password must be at least 8 characters.' });
    if (next !== confirm) return fail(400, { error: 'The new passwords do not match.' });

    const database = db();
    const result = await database.execute({
      sql: 'SELECT username, password_hash FROM admin_users WHERE id = ?',
      args: [admin.id]
    });
    const account = result.rows[0];
    if (!account || !verifyPassword(current, String(account.password_hash))) {
      return fail(401, { error: 'Your current password is wrong.' });
    }

    await database.execute({
      sql: 'UPDATE admin_users SET password_hash = ? WHERE id = ?',
      args: [hashPassword(next), admin.id]
    });
    await database.execute({
      sql: 'DELETE FROM admin_sessions WHERE admin_id = ?',
      args: [admin.id]
    });
    await startSession(cookies, { id: admin.id, username: String(account.username) });
    return { message: 'Password updated. Other devices were signed out.' };
  },

  toggleTable: async ({ request, locals }) => {
    requireAdmin(locals);
    const id = String((await request.formData()).get('tableId') ?? '');
    if (!id) return fail(400, { error: 'Missing table.' });
    const active = await flipTable(id);
    return { message: `Table ${id} is now ${active ? 'active' : 'disabled'}.` };
  },

  logout: async ({ cookies }) => {
    await endSession(cookies);
    redirect(303, '/admin/login');
  }
};
