import { dev } from '$app/env';
import { ADMIN_PASSWORD, ADMIN_USERNAME, DATABASE_URL } from '$app/env/private';
import { randomBytes } from 'node:crypto';
import { sampleMenu } from '#lib/data/menu';
import { hashPassword } from './password';

/**
 * Database access with one Postgres dialect everywhere:
 * - development / tests: embedded Postgres (PGlite) in a local directory
 * - production: Neon Postgres over HTTPS
 *
 * Callers use `?` placeholders and the same small interface in both cases.
 */

export interface SqlStatement {
  sql: string;
  args?: unknown[];
}

export interface SqlResult {
  rows: Record<string, unknown>[];
  rowsAffected: number;
}

export interface SqlTransaction {
  execute(statement: SqlStatement): Promise<SqlResult>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

export interface Database {
  execute(statement: SqlStatement | string, args?: unknown[]): Promise<SqlResult>;
  batch(statements: SqlStatement[], mode?: 'write'): Promise<SqlResult[]>;
  transaction(mode?: 'write'): Promise<SqlTransaction>;
}

interface Engine {
  query(sql: string, args: unknown[]): Promise<SqlResult>;
  transaction(statements: SqlStatement[]): Promise<SqlResult[]>;
}

/** Converts `?` placeholders to Postgres `$1, $2, ...`, ignoring quoted text. */
function toPostgres(sql: string): string {
  let index = 0;
  let inString = false;
  let out = '';
  for (const char of sql) {
    if (char === "'") inString = !inString;
    if (char === '?' && !inString) {
      index += 1;
      out += `$${index}`;
    } else {
      out += char;
    }
  }
  return out;
}

function rowsOf(value: unknown): Record<string, unknown>[] {
  return (Array.isArray(value) ? value : []) as Record<string, unknown>[];
}

async function createPgliteEngine(): Promise<Engine> {
  // A variable specifier keeps PGlite out of the production bundle.
  const moduleName = '@electric-sql/pglite';
  const { PGlite } = (await import(/* @vite-ignore */ moduleName)) as typeof import('@electric-sql/pglite');
  const pg = new PGlite('local-pg');
  await pg.waitReady;

  return {
    async query(sql, args) {
      const result = await pg.query(sql, args);
      return {
        rows: rowsOf(result.rows),
        rowsAffected: result.affectedRows ?? result.rowCount ?? result.rows.length
      };
    },
    async transaction(statements) {
      const results: SqlResult[] = [];
      await pg.transaction(async (tx) => {
        for (const statement of statements) {
          const result = await tx.query(statement.sql, statement.args ?? []);
          results.push({
            rows: rowsOf(result.rows),
            rowsAffected: result.affectedRows ?? result.rowCount ?? result.rows.length
          });
        }
      });
      return results;
    }
  };
}

async function createNeonEngine(url: string): Promise<Engine> {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);

  return {
    async query(text, args) {
      const rows = await sql.query(text, args);
      return { rows: rowsOf(rows), rowsAffected: rows.length };
    },
    async transaction(statements) {
      const results = await sql.transaction((txn) =>
        statements.map((statement) => txn.query(statement.sql, statement.args ?? []))
      );
      return results.map((rows) => ({ rows: rowsOf(rows), rowsAffected: rows.length }));
    }
  };
}

let enginePromise: Promise<Engine> | undefined;

function engine(): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      if (DATABASE_URL && /^postgres(ql)?:\/\//.test(DATABASE_URL)) {
        return createNeonEngine(DATABASE_URL);
      }
      if (process.env.VERCEL) {
        throw new Error('DATABASE_URL is not set. Connect a Postgres database to this project.');
      }
      return createPgliteEngine();
    })().catch((cause) => {
      enginePromise = undefined;
      throw cause;
    });
  }
  return enginePromise;
}

const database: Database = {
  async execute(statement, args) {
    const normalized =
      typeof statement === 'string'
        ? { sql: statement, args: args ?? [] }
        : { sql: statement.sql, args: statement.args ?? [] };
    return (await engine()).query(toPostgres(normalized.sql), normalized.args);
  },

  async batch(statements, _mode) {
    return (await engine()).transaction(
      statements.map((statement) => ({
        sql: toPostgres(statement.sql),
        args: statement.args ?? []
      }))
    );
  },

  async transaction(_mode) {
    const pending: SqlStatement[] = [];
    return {
      async execute(statement) {
        pending.push({ sql: toPostgres(statement.sql), args: statement.args ?? [] });
        return { rows: [], rowsAffected: 0 };
      },
      async commit() {
        await (await engine()).transaction(pending);
        pending.length = 0;
      },
      async rollback() {
        pending.length = 0;
      }
    };
  }
};

export function db(): Database {
  return database;
}

let readyPromise: Promise<void> | undefined;

/** Runs migrations and first-run seeding once per server instance. */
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
    sort_order INTEGER NOT NULL DEFAULT 0,
    drink BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories(id),
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL CHECK (price >= 0),
    image TEXT,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    rating REAL,
    review_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS option_groups (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    label TEXT NOT NULL,
    required BOOLEAN NOT NULL DEFAULT FALSE,
    multiple BOOLEAN NOT NULL DEFAULT FALSE,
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
    active BOOLEAN NOT NULL DEFAULT TRUE,
    token TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    table_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    total INTEGER NOT NULL,
    note TEXT,
    customer_phone TEXT,
    discount INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS loyalty_redemptions (
    id BIGSERIAL PRIMARY KEY,
    phone TEXT NOT NULL,
    stamps INTEGER NOT NULL,
    order_id TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS loyalty_adjustments (
    id BIGSERIAL PRIMARY KEY,
    phone TEXT NOT NULL,
    stamps INTEGER NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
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
    id BIGSERIAL PRIMARY KEY,
    line_id TEXT NOT NULL REFERENCES order_lines(id) ON DELETE CASCADE,
    group_id TEXT NOT NULL,
    group_label TEXT NOT NULL,
    choice_id TEXT NOT NULL,
    choice_label TEXT NOT NULL,
    price_delta INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id BIGSERIAL PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    product_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TEXT NOT NULL,
    UNIQUE (order_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS notification_outbox (
    id BIGSERIAL PRIMARY KEY,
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
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    reset_at TEXT NOT NULL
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
  // One transaction (one round trip on Neon) for all idempotent DDL.
  await database.batch(SCHEMA.map((sql) => ({ sql })));

  await migrateTables();
  await resetInventedRatings();
  await seedSettings();
  await seedMenu();
  await seedTables();
  await seedAdmin();
}

/** Adds columns introduced after the first deployment. */
async function migrateTables(): Promise<void> {
  await database.execute('ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT');
  await database.execute('ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount INTEGER NOT NULL DEFAULT 0');
  await database.execute('ALTER TABLE loyalty_redemptions ADD COLUMN IF NOT EXISTS order_id TEXT');
  await database.execute('ALTER TABLE categories ADD COLUMN IF NOT EXISTS drink BOOLEAN NOT NULL DEFAULT FALSE');
  await database.execute(
    `UPDATE categories SET drink = TRUE
      WHERE id IN ('hot-coffee', 'iced-coffee', 'frappes', 'tea-matcha', 'fresh-juice')`
  );
  await database.execute('CREATE INDEX IF NOT EXISTS orders_phone_idx ON orders (customer_phone)');
  await database.execute('ALTER TABLE tables ADD COLUMN IF NOT EXISTS token TEXT');
  await database.execute(
    `UPDATE tables
      SET token = substr(md5(random()::text || clock_timestamp()::text || id), 1, 20)
      WHERE token IS NULL OR token = ''`
  );
  await database.execute('CREATE UNIQUE INDEX IF NOT EXISTS tables_token_idx ON tables (token)');
}

/** Removes the invented demo ratings once, while keeping real review aggregates. */
async function resetInventedRatings(): Promise<void> {
  const marker = await database.execute({
    sql: `SELECT 1 FROM settings WHERE key = 'ratings_reset_v1'`
  });
  if (marker.rows.length > 0) return;
  await database.batch([
    {
      sql: `UPDATE products p SET rating = NULL, review_count = 0
        WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.product_id = p.id)`
    },
    {
      sql: `INSERT INTO settings (key, value) VALUES ('ratings_reset_v1', '1') ON CONFLICT (key) DO NOTHING`
    }
  ]);
}

async function seedMenu(): Promise<void> {
  const marker = await database.execute({
    sql: `SELECT 1 FROM settings WHERE key = 'catalogue_seeded'`
  });
  if (marker.rows.length > 0) return;

  const count = await database.execute('SELECT COUNT(*) AS count FROM products');
  if (Number(count.rows[0]?.count ?? 0) > 0) return;

  const statements: SqlStatement[] = [];
  const drinkCategories = new Set(['hot-coffee', 'iced-coffee', 'frappes', 'tea-matcha', 'fresh-juice']);
  for (const [index, category] of sampleMenu.categories.entries()) {
    statements.push({
      sql: `INSERT INTO categories (id, name, sort_order, drink) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      args: [category.id, category.name, index, drinkCategories.has(category.id)]
    });
  }

  for (const [index, product] of sampleMenu.products.entries()) {
    statements.push({
      sql: `INSERT INTO products
        (id, category_id, name, description, price, image, available, rating, review_count, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
      args: [
        product.id,
        product.categoryId,
        product.name,
        product.description,
        product.price,
        product.image,
        product.available,
        product.rating ?? null,
        product.reviewCount ?? 0,
        index
      ]
    });

    for (const [groupIndex, group] of product.options.entries()) {
      const groupId = `${product.id}:${group.id}`;
      statements.push({
        sql: `INSERT INTO option_groups (id, product_id, key, label, required, multiple, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
        args: [
          groupId,
          product.id,
          group.id,
          group.label,
          group.required,
          group.multiple,
          groupIndex
        ]
      });
      for (const [choiceIndex, choice] of group.choices.entries()) {
        statements.push({
          sql: `INSERT INTO option_choices (group_id, id, key, label, price_delta, sort_order)
            VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (group_id, id) DO NOTHING`,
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

  statements.push({
    sql: `INSERT INTO settings (key, value) VALUES ('catalogue_seeded', '1') ON CONFLICT (key) DO NOTHING`
  });
  await database.batch(statements);
}

async function seedTables(): Promise<void> {
  const statements: SqlStatement[] = [];
  for (let number = 1; number <= 24; number += 1) {
    statements.push({
      sql: `INSERT INTO tables (id, label, active, token) VALUES (?, ?, TRUE, ?) ON CONFLICT (id) DO NOTHING`,
      args: [String(number), `Table ${number}`, randomBytes(15).toString('base64url')]
    });
  }
  await database.batch(statements);
}

async function seedSettings(): Promise<void> {
  await database.batch([
    {
      sql: `INSERT INTO settings (key, value) VALUES ('orders_open', '1') ON CONFLICT (key) DO NOTHING`
    },
    {
      sql: `INSERT INTO settings (key, value) VALUES ('pending_lifetime_minutes', '30') ON CONFLICT (key) DO NOTHING`
    }
  ]);
}

async function seedAdmin(): Promise<void> {
  const existing = await database.execute('SELECT COUNT(*) AS count FROM admin_users');
  if (Number(existing.rows[0]?.count ?? 0) > 0) return;

  const username = ADMIN_USERNAME || (dev ? 'admin' : '');
  const password = ADMIN_PASSWORD || (dev ? 'reco-admin' : '');
  if (!username || !password) return;

  await database.execute({
    sql: `INSERT INTO admin_users (id, username, password_hash, created_at)
      VALUES (?, ?, ?, ?) ON CONFLICT (username) DO NOTHING`,
    args: ['admin-1', username.toLowerCase(), hashPassword(password), new Date().toISOString()]
  });
}
