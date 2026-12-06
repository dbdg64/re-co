import { json } from '@sveltejs/kit';
import { getOrder } from '#lib/server/orders';

export async function GET({ params, setHeaders }) {
  const order = await getOrder(params.id);
  if (!order) {
    return json({ error: 'We could not find that order.' }, { status: 404 });
  }
  setHeaders({ 'cache-control': 'no-store' });
  return json(order);
}
