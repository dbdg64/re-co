import type { Handle } from '@sveltejs/kit/hooks';
import { readSession, SESSION_COOKIE } from '#lib/server/auth';

export const handle: Handle = async ({ event, resolve }) => {
  const session = await readSession(event.cookies.get(SESSION_COOKIE));
  event.locals.admin = session ? { id: session.id, username: session.username } : null;

  const response = await resolve(event);
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  return response;
};
