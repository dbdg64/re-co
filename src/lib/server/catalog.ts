import type { Category, Menu, OptionChoice, OptionGroup, Product } from '#lib/types';
import { db, ready } from './db';

interface CategoryRow {
  id: string;
  name: string;
}

interface ProductRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  available: number;
  rating: number | null;
  review_count: number;
  sort_order: number;
}

interface GroupRow {
  id: string;
  product_id: string;
  label: string;
  required: number;
  multiple: number;
  sort_order: number;
}

interface ChoiceRow {
  group_id: string;
  id: string;
  label: string;
  price_delta: number;
  sort_order: number;
}

/** The public catalogue. Prices are whole EGP and always come from the database. */
export async function getMenu(): Promise<Menu> {
  await ready();
  const database = db();

  const [categoryResult, productResult, groupResult, choiceResult] = await Promise.all([
    database.execute('SELECT id, name FROM categories ORDER BY sort_order, name'),
    database.execute(
      'SELECT id, category_id, name, description, price, image, available, rating, review_count, sort_order FROM products ORDER BY sort_order, name'
    ),
    database.execute('SELECT id, product_id, label, required, multiple, sort_order FROM option_groups ORDER BY sort_order'),
    database.execute('SELECT group_id, id, label, price_delta, sort_order FROM option_choices ORDER BY sort_order')
  ]);

  const choicesByGroup = new Map<string, OptionChoice[]>();
  for (const row of choiceResult.rows as unknown as ChoiceRow[]) {
    const list = choicesByGroup.get(row.group_id) ?? [];
    list.push({ id: row.id, label: row.label, priceDelta: row.price_delta });
    choicesByGroup.set(row.group_id, list);
  }

  const groupsByProduct = new Map<string, OptionGroup[]>();
  for (const row of groupResult.rows as unknown as GroupRow[]) {
    const list = groupsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      label: row.label,
      required: row.required === 1,
      multiple: row.multiple === 1,
      choices: choicesByGroup.get(row.id) ?? []
    });
    groupsByProduct.set(row.product_id, list);
  }

  const products: Product[] = (productResult.rows as unknown as ProductRow[]).map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    price: row.price,
    rating: row.rating ?? undefined,
    reviewCount: row.review_count,
    available: row.available === 1,
    image: row.image,
    options: groupsByProduct.get(row.id) ?? []
  }));

  const categories: Category[] = (categoryResult.rows as unknown as CategoryRow[]).map((row) => ({
    id: row.id,
    name: row.name
  }));

  return { categories, products };
}

export interface TableInfo {
  id: string;
  label: string;
  active: boolean;
}

export async function getTable(id: string | null | undefined): Promise<TableInfo | null> {
  if (!id) return null;
  await ready();
  const result = await db().execute({
    sql: 'SELECT id, label, active FROM tables WHERE id = ?',
    args: [id]
  });
  const row = result.rows[0];
  if (!row) return null;
  return { id: String(row.id), label: String(row.label), active: Number(row.active) === 1 };
}

export async function isOrdersOpen(): Promise<boolean> {
  await ready();
  const result = await db().execute({
    sql: 'SELECT value FROM settings WHERE key = ?',
    args: ['orders_open']
  });
  return result.rows[0]?.value !== '0';
}

export async function setOrdersOpen(open: boolean): Promise<void> {
  await ready();
  await db().execute({
    sql: `INSERT INTO settings (key, value) VALUES ('orders_open', ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    args: [open ? '1' : '0']
  });
}
