import { db, ready } from './db';

export interface LimitState {
  count: number;
  /** Seconds until the window resets. */
  retryAfter: number;
}

export interface LimitResult extends LimitState {
  allowed: boolean;
  remaining: number;
}

function secondsUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000));
}

/** Reads a counter without changing it. */
export async function peekLimit(key: string): Promise<LimitState> {
  await ready();
  const result = await db().execute({
    sql: 'SELECT count, reset_at FROM rate_limits WHERE key = ?',
    args: [key]
  });
  const row = result.rows[0];
  if (!row) return { count: 0, retryAfter: 0 };
  const retryAfter = secondsUntil(String(row.reset_at));
  if (retryAfter === 0) return { count: 0, retryAfter: 0 };
  return { count: Number(row.count), retryAfter };
}

/** Atomically counts one hit in a fixed window and reports whether it is allowed. */
export async function hitLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<LimitResult> {
  await ready();
  const now = new Date();
  const nowIso = now.toISOString();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000).toISOString();

  const result = await db().execute({
    sql: `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= ? THEN ? ELSE rate_limits.reset_at END
      RETURNING count, reset_at`,
    args: [key, resetAt, nowIso, nowIso, resetAt]
  });

  const row = result.rows[0];
  const count = Number(row?.count ?? 1);
  const retryAfter = secondsUntil(String(row?.reset_at ?? resetAt));
  return {
    allowed: count <= limit,
    count,
    remaining: Math.max(0, limit - count),
    retryAfter
  };
}

export async function clearLimit(key: string): Promise<void> {
  await ready();
  await db().execute({ sql: 'DELETE FROM rate_limits WHERE key = ?', args: [key] });
}

/** Drops expired counters so the table stays small. */
export async function pruneLimits(): Promise<void> {
  await ready();
  await db().execute({
    sql: 'DELETE FROM rate_limits WHERE reset_at < ?',
    args: [new Date().toISOString()]
  });
}
