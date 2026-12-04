import type { CartLine } from '../types';

/** crypto.randomUUID is unavailable on non-secure origins (e.g. http://192.168.x.x). */
function makeLineId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

class CartStore {
  lines = $state<CartLine[]>([]);

  get count(): number {
    return this.lines.reduce((sum, line) => sum + line.quantity, 0);
  }

  /** Prototype-only display value. Production totals come from the backend. */
  get estimatedTotal(): number {
    return this.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  }

  add(line: Omit<CartLine, 'id'>): void {
    const signature = JSON.stringify([line.productId, line.options, line.note ?? '']);
    const existing = this.lines.find(
      (l) => JSON.stringify([l.productId, l.options, l.note ?? '']) === signature
    );
    if (existing) {
      existing.quantity += line.quantity;
      return;
    }
    this.lines.push({ ...line, id: `cart-${makeLineId()}` });
  }

  setQuantity(id: string, quantity: number): void {
    const line = this.lines.find((l) => l.id === id);
    if (!line) return;
    if (quantity <= 0) {
      this.remove(id);
      return;
    }
    line.quantity = Math.min(quantity, 99);
  }

  remove(id: string): void {
    this.lines = this.lines.filter((line) => line.id !== id);
  }

  clear(): void {
    this.lines = [];
  }

  toRequest() {
    return this.lines.map((line) => ({
      productId: line.productId,
      optionIds: line.options.map((o) => o.choiceId),
      quantity: line.quantity,
      note: line.note || undefined
    }));
  }
}

export const cart = new CartStore();
