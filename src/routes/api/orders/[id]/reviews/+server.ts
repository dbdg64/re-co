import { json } from '@sveltejs/kit';
import { OrderError, submitReview } from '#lib/server/orders';

export async function POST({ params, request }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return json({ error: 'Invalid request.' }, { status: 400 });
  }
  try {
    const receipt = await submitReview({
      orderId: params.id,
      productId: String(body.productId ?? ''),
      rating: Number(body.rating)
    });
    return json(receipt, { status: 201 });
  } catch (cause) {
    if (cause instanceof OrderError) {
      return json({ error: cause.message }, { status: cause.status });
    }
    console.error('Review failed', cause);
    return json({ error: 'Your rating could not be saved.' }, { status: 500 });
  }
}
