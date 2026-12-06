import { randomBytes } from 'node:crypto';
import { dev } from '$app/env';
import type { Cookies } from '@sveltejs/kit';
import { db, ready } from './db';

export const SESSION_COOKIE = 'reco_admin';
const MAX_AGE_SECONDS = 60 * 60 * 12;

export interface AdminSession {
  id: string;
  username: string;
}

function cookieOptions() {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: !dev,
    maxAge: MAX_AGE_SECONDS
  };
}

/** Stores a random session id in the database and an httpOnly cookie. */
export async function startSession(
  cookies: Cookies,
  admin: { id: string; username: string }
): Promise<void> {
  await ready();
  const id = randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + MAX_AGE_SECONDS * 1000);

  await db().execute({
    sql: 'INSERT INTO admin_sessions (id, admin_id, username, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    args: [id, admin.id, admin.username, now.toISOString(), expires.toISOString()]
  });
  await db().execute({
    sql: 'DELETE FROM admin_sessions WHERE expires_at < ?',
    args: [now.toISOString()]
  });

  cookies.set(SESSION_COOKIE, id, cookieOptions());
}

/** Looks the session up server-side, so logout can actually revoke it. */
export async function readSession(value: string | undefined): Promise<AdminSession | null> {
  if (!value) return null;
  await ready();
  const result = await db().execute({
    sql: 'SELECT admin_id, username FROM admin_sessions WHERE id = ? AND expires_at > ?',
    args: [value, new Date().toISOString()]
  });
  const row = result.rows[0];
  return row ? { id: String(row.admin_id), username: String(row.username) } : null;
}

export async function endSession(cookies: Cookies): Promise<void> {
  const id = cookies.get(SESSION_COOKIE);
  if (id) {
    await ready();
    await db().execute({ sql: 'DELETE FROM admin_sessions WHERE id = ?', args: [id] });
  }
  cookies.delete(SESSION_COOKIE, { path: '/' });
}
