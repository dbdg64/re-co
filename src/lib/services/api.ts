import type {
  Menu,
  OrderRequest,
  OrderSnapshot,
  ReviewReceipt,
  ReviewRequest
} from '../types';

/**
 * Client for the Re&Co API. The browser sends identifiers only; the server
 * recalculates every price and total from the database.
 */
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...init?.headers
    }
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `The request failed (${response.status}). Please try again.`);
  }
  return (await response.json()) as T;
}

export async function getMenu(tableToken?: string | null): Promise<Menu> {
  const query = tableToken ? `?t=${encodeURIComponent(tableToken)}` : '';
  return request<Menu>(`/api/menu${query}`);
}

/** Customers may cancel only while the café has not accepted the order. */
export async function cancelOrder(id: string): Promise<OrderSnapshot> {
  return request<OrderSnapshot>(`/api/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST'
  });
}

export interface LoyaltyLookup {
  available: number;
  progress: number;
  needed: number;
  rewardsReady: number;
  cost: number;
}

export async function lookupLoyalty(phone: string): Promise<LoyaltyLookup> {
  return request<LoyaltyLookup>(`/api/loyalty?phone=${encodeURIComponent(phone)}`);
}

export async function submitOrder(order: OrderRequest): Promise<OrderSnapshot> {
  return request<OrderSnapshot>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(order)
  });
}

export async function getOrder(id: string): Promise<OrderSnapshot> {
  return request<OrderSnapshot>(`/api/orders/${encodeURIComponent(id)}`);
}

export async function submitReview(review: ReviewRequest): Promise<ReviewReceipt> {
  return request<ReviewReceipt>(`/api/orders/${encodeURIComponent(review.orderId)}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ productId: review.productId, rating: review.rating })
  });
}

const POLL_INTERVAL = 6000;

/**
 * Live order updates over short polling. The component contract is the same as
 * a future WebSocket/SSE channel: a callback plus an unsubscribe function.
 */
export function subscribeToOrder(
  id: string,
  listener: (order: OrderSnapshot | null) => void
): () => void {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hasData = false;
  let lastSignature = '';

  const tick = async (): Promise<void> => {
    try {
      const order = await getOrder(id);
      hasData = true;
      const signature = `${order.status}:${order.total}:${order.lines.length}`;
      if (active && signature !== lastSignature) {
        lastSignature = signature;
        listener(order);
      }
    } catch {
      // Keep the last known state on transient failures; report a miss only
      // when nothing has ever loaded.
      if (active && !hasData) listener(null);
    }
    if (active) timer = setTimeout(tick, POLL_INTERVAL);
  };

  void tick();

  return () => {
    active = false;
    if (timer) clearTimeout(timer);
  };
}
