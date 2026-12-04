/* Minimal service worker for Re&Co order notifications (prototype).
   Production: the backend sends `push` events with order status updates. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { /* ignore */ }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Re&Co', {
      body: payload.body || 'Your order has an update.',
      tag: payload.tag || 'reco-order'
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const target = clients.find((client) => client.url.includes('/?table=')) || clients[0];
      return target ? target.focus() : self.clients.openWindow('/');
    })
  );
});
