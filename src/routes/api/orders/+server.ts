import { json } from '@sveltejs/kit';
import { createOrder, OrderError } from '#lib/server/orders';
import { deliverOrderNotification, retryFailedNotifications } from '#lib/server/telegram';
import { getTableByToken } from '#lib/server/catalog';
import { hitLimit } from '#lib/server/rate-limit';

const WINDOW_SECONDS = 10 * 60;

function limited(retryAfter: number, message: string): Response {
  return json(
    { error: message },
    { status: 429, headers: { 'retry-after': String(retryAfter) } }
  );
}

export async function POST({ request, platform, getClientAddress }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return json({ error: 'Invalid request.' }, { status: 400 });
  }

  const ip = getClientAddress();
  const byIp = await hitLimit(`order:ip:${ip}`, 60, WINDOW_SECONDS);
  if (!byIp.allowed) {
    return limited(
      byIp.retryAfter,
      `Too many orders from this device. Try again in ${Math.ceil(byIp.retryAfter / 60)} minutes.`
    );
  }

  const table = typeof body.tableId === 'string' ? await getTableByToken(body.tableId) : null;
  if (table) {
    const byTable = await hitLimit(`order:table:${table.id}`, 10, WINDOW_SECONDS);
    if (!byTable.allowed) {
      return limited(
        byTable.retryAfter,
        `Too many orders from this table. Try again in ${Math.ceil(byTable.retryAfter / 60)} minutes.`
      );
    }
  }

  let order;
  try {
    order = await createOrder(body);
  } catch (cause) {
    if (cause instanceof OrderError) {
      return json({ error: cause.message }, { status: cause.status });
    }
    console.error('Order creation failed', cause);
    return json({ error: 'The order could not be placed. Please try again.' }, { status: 500 });
  }

  // The order is already committed. Telegram delivery must never affect the
  // customer response, so it runs after the transaction, with retries.
  const delivery = (async () => {
    await deliverOrderNotification(order.id);
    await retryFailedNotifications();
  })().catch((cause) => console.error('Telegram delivery failed', cause));

  const waitUntil = platform?.context?.waitUntil;
  if (typeof waitUntil === 'function') waitUntil(delivery);

  return json(order, { status: 201 });
}
