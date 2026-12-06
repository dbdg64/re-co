import { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } from '$app/env/private';
import type { OrderSnapshot } from '#lib/types';
import { db, ready } from './db';

export function telegramConfigured(): boolean {
  return Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID);
}

export function formatOrderMessage(order: OrderSnapshot): string {
  const lines = order.lines.map((line) => {
    const options = line.options.map((option) => option.choiceLabel).join(', ');
    const suffix = options ? ` (${options})` : '';
    return `${line.quantity} × ${line.name}${suffix} — ${line.unitPrice * line.quantity} EGP`;
  });
  return [
    `New order ${order.id}`,
    `Table ${order.tableId}`,
    '',
    ...lines,
    '',
    `Total: ${order.total} EGP`,
    'Payment: cash at the counter'
  ].join('\n');
}

async function sendTelegram(text: string): Promise<void> {
  if (!telegramConfigured()) throw new Error('Telegram is not configured.');
  const response = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text,
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(8000)
    }
  );
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Telegram responded ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }
}

export type DeliveryResult = 'sent' | 'failed' | 'disabled' | 'missing';

/**
 * Delivers the oldest unsent notification for an order. The outbox row was
 * written in the same transaction as the order, so a Telegram failure can never
 * lose the order itself.
 */
export async function deliverOrderNotification(orderId: string): Promise<DeliveryResult> {
  await ready();
  const database = db();
  const result = await database.execute({
    sql: `SELECT id, payload, attempts FROM notification_outbox
      WHERE order_id = ? AND status IN ('pending', 'failed') ORDER BY id LIMIT 1`,
    args: [orderId]
  });
  const row = result.rows[0];
  if (!row) return 'missing';

  if (!telegramConfigured()) {
    await database.execute({
      sql: `UPDATE notification_outbox SET status = 'disabled' WHERE id = ?`,
      args: [row.id]
    });
    return 'disabled';
  }

  try {
    await sendTelegram(String(row.payload));
    await database.execute({
      sql: `UPDATE notification_outbox SET status = 'sent', sent_at = ?, attempts = attempts + 1, last_error = NULL WHERE id = ?`,
      args: [new Date().toISOString(), row.id]
    });
    return 'sent';
  } catch (cause) {
    await database.execute({
      sql: `UPDATE notification_outbox SET status = 'failed', attempts = attempts + 1, last_error = ? WHERE id = ?`,
      args: [cause instanceof Error ? cause.message.slice(0, 500) : 'Unknown error', row.id]
    });
    return 'failed';
  }
}

/** Retries a handful of failed notifications. Called after a new order arrives. */
export async function retryFailedNotifications(limit = 5): Promise<number> {
  await ready();
  const result = await db().execute({
    sql: `SELECT order_id FROM notification_outbox
      WHERE status = 'failed' GROUP BY order_id ORDER BY MIN(id) LIMIT ?`,
    args: [limit]
  });
  let sent = 0;
  for (const row of result.rows) {
    if ((await deliverOrderNotification(String(row.order_id))) === 'sent') sent += 1;
  }
  return sent;
}
