import type { OrderSnapshot } from '../types';

const BASE_TITLE = document.title;

type PermissionState = NotificationPermission | 'unsupported';

function titleFor(status: OrderSnapshot['status']): string {
  switch (status) {
    case 'ready': return `(Ready) ${BASE_TITLE}`;
    case 'rejected': return `(Order issue) ${BASE_TITLE}`;
    case 'cancelled': return `(Cancelled) ${BASE_TITLE}`;
    default: return BASE_TITLE;
  }
}

function messageFor(order: OrderSnapshot): { title: string; body: string } {
  if (order.status === 'rejected') {
    return { title: 'Re&Co — order issue', body: `Order ${order.id} could not be accepted. Ask at the counter.` };
  }
  if (order.status === 'cancelled') {
    return { title: 'Re&Co — order cancelled', body: `Order ${order.id} was cancelled. Ask at the counter.` };
  }
  return {
    title: 'Re&Co — your order is ready',
    body: `Order ${order.id} · Table ${order.tableId} · collect at the counter.`
  };
}

async function showBrowserNotification(order: OrderSnapshot): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const { title, body } = messageFor(order);
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.showNotification) {
      await registration.showNotification(title, { body, tag: `reco-${order.id}` });
    } else {
      new Notification(title, { body });
    }
  } catch {
    // In-page toast remains the fallback on insecure origins or restricted browsers.
  }
}

class NotificationStore {
  current = $state<OrderSnapshot | null>(null);
  permission = $state<PermissionState>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  async enable(): Promise<boolean> {
    if (typeof Notification === 'undefined') return false;
    try {
      this.permission = await Notification.requestPermission();
    } catch {
      this.permission = 'denied';
    }
    return this.permission === 'granted';
  }

  show(order: OrderSnapshot): void {
    this.current = order;
    document.title = titleFor(order.status);
    void showBrowserNotification(order);
  }

  clear(): void {
    this.current = null;
    document.title = BASE_TITLE;
  }
}

export const notifications = new NotificationStore();
