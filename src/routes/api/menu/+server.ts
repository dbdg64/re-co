import { json } from '@sveltejs/kit';
import { getMenu, getTableByToken } from '#lib/server/catalog';

export async function GET({ url, setHeaders }) {
  const token = url.searchParams.get('t');
  const [menu, table] = await Promise.all([
    getMenu(),
    token ? getTableByToken(token) : Promise.resolve(null)
  ]);

  setHeaders({
    'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300'
  });

  return json({
    ...menu,
    table: table && table.active ? { id: table.id, label: table.label } : undefined
  });
}
