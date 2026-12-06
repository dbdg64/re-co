import { db, ready } from './db';

/** Stamps needed for one free drink. */
export const REWARD_STAMPS = 8;

export class LoyaltyError extends Error {}

export interface LoyaltyCard {
  phone: string;
  /** Qualifying orders that earned a stamp. */
  orders: number;
  redeemed: number;
  available: number;
  /** Stamps towards the next reward (available % 8). */
  progress: number;
  needed: number;
  rewardsReady: number;
  lastOrder?: string;
}

export type LoyaltyBadge = Pick<LoyaltyCard, 'available' | 'progress' | 'needed' | 'rewardsReady'>;

export interface LoyaltySummary {
  customers: number;
  repeatCustomers: number;
  regularRevenue: number;
  totalRevenue: number;
}

const QUALIFYING = `status NOT IN ('rejected', 'cancelled')`;

/**
 * Canonical phone form. Egyptian numbers become `20` + the rest; anything
 * entered with an explicit international `+` is kept as digits.
 */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;

  if (raw.startsWith('+')) return digits;

  let value = digits;
  if (value.startsWith('0020')) value = value.slice(2);
  if (!value.startsWith('20')) {
    if (value.startsWith('0')) value = '20' + value.slice(1);
    else if (value.length === 10) value = '20' + value;
  }
  return value.length >= 11 && value.length <= 15 ? value : null;
}

export function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 4)}•••${phone.slice(-3)}`;
}

function cardFrom(phone: string, earned: number, redeemed: number, lastOrder?: string): LoyaltyCard {
  const available = Math.max(0, earned - redeemed);
  return {
    phone,
    orders: earned,
    redeemed,
    available,
    progress: available % REWARD_STAMPS,
    needed: REWARD_STAMPS - (available % REWARD_STAMPS),
    rewardsReady: Math.floor(available / REWARD_STAMPS),
    lastOrder
  };
}

export async function getLoyalty(phone: string): Promise<LoyaltyCard> {
  await ready();
  const [orders, redemptions] = await Promise.all([
    db().execute({
      sql: `SELECT COUNT(*) AS count FROM orders WHERE customer_phone = ? AND ${QUALIFYING}`,
      args: [phone]
    }),
    db().execute({
      sql: 'SELECT COALESCE(SUM(stamps), 0) AS stamps FROM loyalty_redemptions WHERE phone = ?',
      args: [phone]
    })
  ]);
  return cardFrom(
    phone,
    Number(orders.rows[0]?.count ?? 0),
    Number(redemptions.rows[0]?.stamps ?? 0)
  );
}

/** Spends one reward's worth of stamps. Staff confirms the drink at the counter. */
export async function redeemReward(phone: string): Promise<LoyaltyCard> {
  const card = await getLoyalty(phone);
  if (card.rewardsReady < 1) {
    throw new LoyaltyError('This customer does not have a free drink yet.');
  }
  await db().execute({
    sql: 'INSERT INTO loyalty_redemptions (phone, stamps, created_at) VALUES (?, ?, ?)',
    args: [phone, REWARD_STAMPS, new Date().toISOString()]
  });
  return getLoyalty(phone);
}

export async function listLoyaltyCustomers(limit = 25): Promise<LoyaltyCard[]> {
  await ready();
  const result = await db().execute({
    sql: `SELECT o.customer_phone AS phone,
        COUNT(*) AS orders,
        MAX(o.created_at) AS last_order,
        COALESCE((
          SELECT SUM(r.stamps) FROM loyalty_redemptions r WHERE r.phone = o.customer_phone
        ), 0) AS redeemed
      FROM orders o
      WHERE o.customer_phone IS NOT NULL AND o.${QUALIFYING}
      GROUP BY o.customer_phone
      ORDER BY last_order DESC
      LIMIT ?`,
    args: [Math.min(Math.max(limit, 1), 100)]
  });
  return result.rows.map((row) =>
    cardFrom(
      String(row.phone),
      Number(row.orders ?? 0),
      Number(row.redeemed ?? 0),
      String(row.last_order ?? '')
    )
  );
}

export async function loyaltySummary(): Promise<LoyaltySummary> {
  await ready();
  const [totals, repeats] = await Promise.all([
    db().execute(
      `SELECT COUNT(DISTINCT customer_phone) AS customers, COALESCE(SUM(total), 0) AS revenue
        FROM orders WHERE customer_phone IS NOT NULL AND ${QUALIFYING}`
    ),
    db().execute(
      `SELECT COUNT(*) AS customers, COALESCE(SUM(total), 0) AS revenue FROM orders o
        WHERE o.customer_phone IS NOT NULL AND o.${QUALIFYING}
        AND (
          SELECT COUNT(*) FROM orders o2
          WHERE o2.customer_phone = o.customer_phone AND o2.${QUALIFYING}
        ) > 1`
    )
  ]);
  return {
    customers: Number(totals.rows[0]?.customers ?? 0),
    totalRevenue: Number(totals.rows[0]?.revenue ?? 0),
    repeatCustomers: Number(repeats.rows[0]?.customers ?? 0),
    regularRevenue: Number(repeats.rows[0]?.revenue ?? 0)
  };
}
