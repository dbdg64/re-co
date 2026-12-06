import { json } from '@sveltejs/kit';
import { cancelPendingOrder, OrderError } from '#lib/server/orders';

export async function POST({ params }) {
  try {
    const order = await cancelPendingOrder(params.id);
    return json(order);
  } catch (cause) {
    if (cause instanceof OrderError) {
      return json({ error: cause.message }, { status: cause.status });
    }
    console.error('Cancel failed', cause);
    return json({ error: 'The order could not be cancelled.' }, { status: 500 });
  }
}
