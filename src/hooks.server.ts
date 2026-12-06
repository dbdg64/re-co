import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { readSession, SESSION_COOKIE } from '#lib/server/auth';

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

export const handle: Handle = async ({ event, resolve }) => {
  const session = await readSession(event.cookies.get(SESSION_COOKIE));
  event.locals.admin = session ? { id: session.id, username: session.username } : null;

  const response = await resolve(event);
  if (!dev) response.headers.set('content-security-policy', CSP);
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  return response;
};
