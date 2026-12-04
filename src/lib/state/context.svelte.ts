/** QR entry context. In production the backend validates the table identifier. */
const params = new URLSearchParams(window.location.search);
export const tableId: string | null = params.get('table');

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
