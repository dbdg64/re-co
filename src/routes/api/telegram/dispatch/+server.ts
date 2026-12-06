import { json } from '@sveltejs/kit';
import { dev } from '$app/env';
import { CRON_SECRET } from '$app/env/private';
import { retryFailedNotifications } from '#lib/server/telegram';
import { pruneLimits } from '#lib/server/rate-limit';

/**
 * Retries failed Telegram notifications. Call it from a cron job:
 *   Authorization: Bearer $CRON_SECRET
 * Vercel Cron sends that header automatically when CRON_SECRET is set.
 */
export async function GET({ request }) {
  const secret = CRON_SECRET;
  if (secret) {
    if (request.headers.get('authorization') !== `Bearer ${secret}`) {
      return json({ error: 'Unauthorized' }, { status: 401 });
    }
  } else if (!dev) {
    return json({ error: 'CRON_SECRET is not configured.' }, { status: 503 });
  }

  const sent = await retryFailedNotifications(20);
  await pruneLimits();
  return json({ ok: true, sent });
}
