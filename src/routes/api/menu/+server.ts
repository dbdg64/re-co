import { json } from '@sveltejs/kit';
import { getMenu } from '#lib/server/catalog';

export async function GET({ setHeaders }) {
  const menu = await getMenu();
  setHeaders({
    'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300'
  });
  return json(menu);
}
