import { json } from '@sveltejs/kit';
import { getLoyalty, normalizePhone, REWARD_STAMPS } from '#lib/server/loyalty';
import { hitLimit } from '#lib/server/rate-limit';

const empty = { available: 0, progress: 0, needed: REWARD_STAMPS, rewardsReady: 0, cost: REWARD_STAMPS };

/** Minimal stamp-card lookup used by checkout. Phone numbers are not enumerated. */
export async function GET({ url, getClientAddress, setHeaders }) {
  const limited = await hitLimit(`loyalty:ip:${getClientAddress()}`, 30, 10 * 60);
  if (!limited.allowed) {
    return json({ error: 'Too many lookups. Try again shortly.' }, { status: 429 });
  }

  const phone = normalizePhone(url.searchParams.get('phone'));
  if (!phone) return json(empty);

  const card = await getLoyalty(phone);
  setHeaders({ 'cache-control': 'no-store' });
  return json({
    available: card.available,
    progress: card.progress,
    needed: card.needed,
    rewardsReady: card.rewardsReady,
    cost: REWARD_STAMPS
  });
}
