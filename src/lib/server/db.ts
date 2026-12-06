import { createClient, type Client } from '@libsql/client';
import { dev } from '$app/env';
import { ADMIN_PASSWORD, ADMIN_USERNAME, DATABASE_AUTH_TOKEN, DATABASE_URL } from '$app/env/private';
import { sampleMenu } from '#lib/data/menu';
import { hashPassword } from './password';

/**
 * Database access. One libsql client works for a local SQLite file in
 * development and a hosted libsql/Turso database in production.
 */
let client: Client | undefined;
let readyPromise: Promise<void> | undefined;

function databaseUrl(): string {
  if (DATABASE_URL) return DATABASE_URL;
  if (process.env.VERCEL) {
    throw new Error('DATABASE_URL is not set. Configure a hosted database for this deployment.');
  }
  return 'file:local.db';
}

export function db(): Client {
  if (!client) {
    client = createClient({
      url: databaseUrl(),
      authToken: DATABASE_AUTH_TOKEN || undefined
    });
  }
  return client;
}

/** Runs migrations and first-run seeding exactly once per server instance. */
export function ready(): Promise<void> {
  if (!readyPromise) {
    readyPromise = migrateAndSeed().catch((cause) => {
      readyPromise = undefined;
      throw cause;
    });
  }
  return readyPromise;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories(id),
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL CHECK (price >= 0),
    image TEXT,
    available INTEGER NOT NULL DEFAULT 1,
    rating REAL,
    review_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS option_groups (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    label TEXT NOT NULL,
    required INTEGER NOT NULL DEFAULT 0,
    multiple INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS option_choices (
    group_id TEXT NOT NULL REFERENCES option_groups(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    key TEXT NOT NULL,
    label TEXT NOT NULL,
    price_delta INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_id, id)
  )`,
  `CREATE TABLE IF NOT EXISTS tables (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    table_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    total INTEGER NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS order_lines (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    unit_price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    note TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS order_line_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    line_id TEXT NOT NULL REFERENCES order_lines(id) ON DELETE CASCADE,
    group_id TEXT NOT NULL,
    group_label TEXT NOT NULL,
    choice_id TEXT NOT NULL,
    choice_label TEXT NOT NULL,
    price_delta INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id),
    product_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TEXT NOT NULL,
    UNIQUE (order_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS notification_outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id),
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL,
    sent_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL,
    username TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at)`,
  `CREATE INDEX IF NOT EXISTS order_lines_order_idx ON order_lines (order_id)`,
  `CREATE INDEX IF NOT EXISTS outbox_status_idx ON notification_outbox (status)`
];

async function migrateAndSeed(): Promise<void> {
  const database = db();
  await database.execute('PRAGMA foreign_keys = ON');
  for (const statement of SCHEMA) {
    await database.execute(statement);
  }
  await seedMenu(database);
  await seedTables(database);
  await seedSettings(database);
  await seedAdmin(database);
}

async function isEmpty(database: Client, table: string): Promise<boolean> {
  const result = await database.execute(`SELECT COUNT(*) AS count FROM ${table}`);
  return Number(result.rows[0]?.count ?? 0) === 0;
}

async function seedMenu(database: Client): Promise<void> {
  if (!(await isEmpty(database, 'products'))) return;

  const statements = [];
  for (const [index, category] of sampleMenu.categories.entries()) {
    statements.push({
      sql: 'INSERT INTO categories (id, name, sort_order) VALUES (?, ?, ?)',
      args: [category.id, category.name, index]
    });
  }

  for (const [index, product] of sampleMenu.products.entries()) {
    statements.push({
      sql: `INSERT INTO products
        (id, category_id, name, description, price, image, available, rating, review_count, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        product.id,
        product.categoryId,
        product.name,
        product.description,
        product.price,
        product.image,
        product.available ? 1 : 0,
        product.rating ?? null,
        product.reviewCount ?? 0,
        index
      ]
    });

    for (const [groupIndex, group] of product.options.entries()) {
      const groupId = `${product.id}:${group.id}`;
      statements.push({
        sql: `INSERT INTO option_groups (id, product_id, key, label, required, multiple, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [groupId, product.id, group.id, group.label, group.required ? 1 : 0, group.multiple ? 1 : 0, groupIndex]
      });
      for (const [choiceIndex, choice] of group.choices.entries()) {
        statements.push({
          sql: `INSERT INTO option_choices (group_id, id, key, label, price_delta, sort_order)
            VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            groupId,
            `${group.id}-${choice.id}`,
            choice.id,
            choice.label,
            choice.priceDelta,
            choiceIndex
          ]
        });
      }
    }
  }

  await database.batch(statements, 'write');
}

async function seedTables(database: Client): Promise<void> {
  if (!(await isEmpty(database, 'tables'))) return;
  const statements = [];
  for (let number = 1; number <= 24; number += 1) {
    statements.push({
      sql: 'INSERT INTO tables (id, label, active) VALUES (?, ?, 1)',
      args: [String(number), `Table ${number}`]
    });
  }
  await database.batch(statements, 'write');
}

async function seedSettings(database: Client): Promise<void> {
  await database.execute({
    sql: 'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
    args: ['orders_open', '1']
  });
}

async function seedAdmin(database: Client): Promise<void> {
  if (!(await isEmpty(database, 'admin_users'))) return;

  const username = ADMIN_USERNAME || (dev ? 'admin' : '');
  const password = ADMIN_PASSWORD || (dev ? 'reco-admin' : '');
  if (!username || !password) return;

  const hash = hashPassword(password);
  await database.execute({
    sql: 'INSERT INTO admin_users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)',
    args: ['admin-1', username.toLowerCase(), hash, new Date().toISOString()]
  });
}
