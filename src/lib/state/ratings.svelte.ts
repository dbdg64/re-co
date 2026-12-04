/** Local demo ratings. Production stores these on the backend, keyed by order + item. */
export type MyRating = { orderId: string; rating: number; at: string };

const STORAGE_KEY = 'reco-my-ratings';

function load(): Record<string, MyRating> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, MyRating>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore corrupt or unavailable storage.
  }
  return {};
}

class RatingStore {
  entries = $state<Record<string, MyRating>>(load());

  key(orderId: string, productId: string): string {
    return `${orderId}:${productId}`;
  }

  get(orderId: string, productId: string): MyRating | undefined {
    return this.entries[this.key(orderId, productId)];
  }

  /** Most recent local rating for a product, across the customer's orders. */
  latestForProduct(productId: string): MyRating | undefined {
    return Object.entries(this.entries)
      .filter(([key]) => key.endsWith(`:${productId}`))
      .map(([, value]) => value)
      .sort((a, b) => b.at.localeCompare(a.at))[0];
  }

  set(orderId: string, productId: string, rating: number): void {
    this.entries[this.key(orderId, productId)] = {
      orderId,
      rating,
      at: new Date().toISOString()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
    } catch {
      // Keep the rating in memory when storage is unavailable.
    }
  }
}

export const myRatings = new RatingStore();
