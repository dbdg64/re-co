import { fail, redirect } from '@sveltejs/kit';
import { db, ready } from '#lib/server/db';
import { verifyPassword } from '#lib/server/password';
import { startSession } from '#lib/server/auth';
import { hitLimit, peekLimit, clearLimit } from '#lib/server/rate-limit';

export function load({ locals }) {
  if (locals.admin) redirect(303, '/admin');
}

export const actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const data = await request.formData();
    const username = String(data.get('username') ?? '').trim().toLowerCase();
    const password = String(data.get('password') ?? '');

    if (!username || !password) {
      return fail(400, { error: 'Enter your username and password.', username });
    }

    const limitKey = `login:${getClientAddress()}`;
    const attempts = await peekLimit(limitKey);
    if (attempts.count >= 5) {
      return fail(429, {
        error: `Too many failed attempts. Try again in ${Math.ceil(attempts.retryAfter / 60)} minutes.`,
        username
      });
    }

    await ready();
    const result = await db().execute({
      sql: 'SELECT id, username, password_hash FROM admin_users WHERE username = ?',
      args: [username]
    });
    const admin = result.rows[0];

    if (!admin || !verifyPassword(password, String(admin.password_hash))) {
      await hitLimit(limitKey, 5, 15 * 60);
      return fail(401, { error: 'Wrong username or password.', username });
    }

    await clearLimit(limitKey);
    await startSession(cookies, { id: String(admin.id), username: String(admin.username) });
    redirect(303, '/admin');
  }
};
