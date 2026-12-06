import { redirect } from '@sveltejs/kit';

export function load({ locals, url }) {
  if (url.pathname.startsWith('/admin/login')) {
    return { admin: null };
  }
  if (!locals.admin) {
    redirect(303, '/admin/login');
  }
  return { admin: locals.admin };
}
