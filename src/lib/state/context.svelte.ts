/** QR entry context. The URL carries an opaque table token, never a table number. */
const params = new URLSearchParams(window.location.search);
export const tableToken: string | null = params.get('t');

class OrderContext {
  last = $state<{ id: string; tableId: string } | null>((() => {
    try {
      const raw = localStorage.getItem('reco-last-order');
      if (!raw) return null;
      const value = JSON.parse(raw) as { id: string; tableId: string };
      return value.id && value.tableId ? value : null;
    } catch {
      return null;
    }
  })());

  /** Stops watching an order the customer has cancelled themselves. */
  forget(): void {
    this.last = null;
    try {
      localStorage.removeItem('reco-last-order');
    } catch {
      // Nothing to clean up when storage is unavailable.
    }
  }

  remember(id: string, table: string): void {
    this.last = { id, tableId: table };
    try {
      localStorage.setItem('reco-last-order', JSON.stringify({ id, tableId: table }));
    } catch {
      // Tracking still works in-memory when storage is unavailable.
    }
  }
}

export const orderContext = new OrderContext();
