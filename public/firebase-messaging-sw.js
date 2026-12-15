/* Service Worker for Wanchai Soy Milk & Pa Thong Ko — FCM & Web Push Lock-Screen Alerts */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

/**
 * Handles background FCM / Web Push messages pushed from Firebase Cloud Messaging
 * and displays an interactive lock-screen alert on mobile & desktop.
 */
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    const rawText = event.data ? event.data.text() : '';
    payload = { notification: { title: 'Wanchai Soy Milk', body: rawText } };
  }

  const notif = payload.notification || payload.data || {};
  const title = notif.title || 'Wanchai (วันชัย) — Order Ready!';
  const body =
    notif.body ||
    'Your freshly made Soy Milk & Pa Thong Ko order is ready for pickup at Wua Lai Soi 2.';
  const orderId = notif.orderId || (payload.data && payload.data.orderId) || '';

  const options = {
    body,
    icon: notif.icon || '/favicon.svg',
    badge: '/favicon.svg',
    tag: orderId ? `order-ready-${orderId}` : 'wanchai-order-ready',
    renotify: true,
    requireInteraction: true,
    vibrate: [220, 100, 220, 100, 260],
    data: {
      url: '/#profile',
      orderId,
    },
    actions: [
      { action: 'view-order', title: 'View Pickup Pass' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

/**
 * Handles real-time foreground/active-session lock-screen alerts dispatched from the app
 * when an order transitions from 'preparing' -> 'ready'.
 */
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'SHOW_ORDER_READY_NOTIFICATION') return;

  const { title, body, orderId } = event.data;
  const options = {
    body:
      body ||
      'Your order is ready for pickup at Wanchai (Wua Lai Rd Soi 2)!',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: orderId ? `order-ready-${orderId}` : 'wanchai-order-ready',
    renotify: true,
    requireInteraction: true,
    vibrate: [220, 100, 220, 100, 260],
    data: {
      url: '/#profile',
      orderId: orderId || '',
    },
  };

  event.waitUntil(self.registration.showNotification(title || 'Order Ready!', options));
});

/**
 * Opens or focuses the storefront directly at the customer's Order Tracker (#profile)
 * when the user taps the lock-screen notification.
 */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/#profile';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => undefined);
          }
          return undefined;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
