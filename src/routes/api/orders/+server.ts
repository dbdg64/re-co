import { json } from '@sveltejs/kit';
import { createOrder, OrderError } from '#lib/server/orders';
import { deliverOrderNotification, retryFailedNotifications } from '#lib/server/telegram';

export async function POST({ request, platform }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return json({ error: 'Invalid request.' }, { status: 400 });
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
