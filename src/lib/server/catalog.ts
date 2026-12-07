import type { Category, Menu, OptionChoice, OptionGroup, Product } from '#lib/types';
import { db, ready } from './db';

interface CategoryRow {
  id: string;
  name: string;
  drink: boolean;
}

interface ProductRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image: string | null;
  available: boolean;
  rating: number | null;
  review_count: number;
  sort_order: number;
}

interface GroupRow {
  id: string;
  product_id: string;
  label: string;
  required: boolean;
  multiple: boolean;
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
    database.execute('SELECT id, name, drink FROM categories ORDER BY sort_order, name'),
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
      required: row.required,
      multiple: row.multiple,
      choices: choicesByGroup.get(row.id) ?? []
    });
    groupsByProduct.set(row.product_id, list);
  }

  const categoryRows = categoryResult.rows as unknown as CategoryRow[];
  const drinkCategories = new Set(categoryRows.filter((row) => row.drink).map((row) => row.id));

  const products: Product[] = (productResult.rows as unknown as ProductRow[]).map((row) => ({
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    price: row.price,
    rating: row.rating ?? undefined,
    reviewCount: row.review_count,
    available: row.available,
    image: row.image,
    drink: drinkCategories.has(row.category_id),
    options: groupsByProduct.get(row.id) ?? []
  }));

  const categories: Category[] = categoryRows.map((row) => ({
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

export interface AdminTable extends TableInfo {
  token: string;
}

/** Resolves the unguessable token in a table's QR code. */
export async function getTableByToken(token: string | null | undefined): Promise<TableInfo | null> {
  if (!token) return null;
  await ready();
  const result = await db().execute({
    sql: 'SELECT id, label, active FROM tables WHERE token = ?',
    args: [token]
  });
  const row = result.rows[0];
  if (!row) return null;
  return { id: String(row.id), label: String(row.label), active: row.active === true };
}

export async function listTables(): Promise<AdminTable[]> {
  await ready();
  const result = await db().execute(
    'SELECT id, label, active, token FROM tables ORDER BY length(id), id'
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    label: String(row.label),
    active: row.active === true,
    token: String(row.token ?? '')
  }));
}

export async function toggleTable(id: string): Promise<boolean> {
  await ready();
  const result = await db().execute({
    sql: 'UPDATE tables SET active = NOT active WHERE id = ? RETURNING active',
    args: [id]
  });
  return result.rows[0]?.active === true;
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

/** Minutes an unaccepted pending order may wait before it is auto-cancelled. */
export async function getPendingLifetime(): Promise<number> {
  await ready();
  const result = await db().execute({
    sql: `SELECT value FROM settings WHERE key = 'pending_lifetime_minutes'`,
    args: []
  });
  const minutes = Number(result.rows[0]?.value);
  return Number.isInteger(minutes) && minutes >= 5 && minutes <= 240 ? minutes : 30;
}

export async function setPendingLifetime(minutes: number): Promise<void> {
  await ready();
  await db().execute({
    sql: `INSERT INTO settings (key, value) VALUES ('pending_lifetime_minutes', ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    args: [String(minutes)]
  });
}
