// Nexory Service Worker

const CACHE_NAME = 'nexory-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.svg',
  '/logo_push.svg',
];
const clientUserMap = new Map();

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames
        .filter((name) => name !== CACHE_NAME)
        .map((name) => caches.delete(name))
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (
    event.request.url.includes('/api/') ||
    event.request.url.includes('ws://') ||
    event.request.url.includes('wss://')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (event.request.method === 'GET' && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
        return new Response('Offline', { status: 503 });
      }))
  );
});

self.addEventListener('push', (event) => {
  let data = { title: 'Nexory', body: 'New message', url: '/' };

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { ...data, body: event.data.text() };
    }
  }

  const payloadData = typeof data.data === 'object' && data.data !== null ? data.data : {};
  const targetUrl = data.url || payloadData.url || '/';

  const options = {
    body: data.body || 'New message',
    icon: data.icon || '/logo_push.svg',
    badge: data.badge || '/logo_push.svg',
    tag: data.tag || 'nexory-message',
    renotify: true,
    vibrate: [100, 50, 100],
    data: {
      ...payloadData,
      url: targetUrl,
    },
    timestamp: Date.now(),
    requireInteraction: false
  };

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      const activeIds = new Set(windowClients.map((client) => client.id));
      for (const id of clientUserMap.keys()) {
        if (!activeIds.has(id)) {
          clientUserMap.delete(id);
        }
      }

      const targetUserId = Number(
        payloadData.recipient_id ||
        payloadData.target_user_id ||
        payloadData.user_id ||
        data.user_id ||
        0
      );

      const hasVisibleTargetClient = targetUserId
        ? windowClients.some((client) => (
          client.visibilityState === 'visible' && clientUserMap.get(client.id) === targetUserId
        ))
        : windowClients.some((client) => client.visibilityState === 'visible');

      if (hasVisibleTargetClient) {
        return;
      }

      await self.registration.showNotification(data.title || 'Nexory', options);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client && (client.url === url || client.url.includes(url))) {
          return client.focus();
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(url);
      }

      return undefined;
    })
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages());
  }
});

async function syncMessages() {
  console.log('[SW] Syncing messages...');
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (event.data && event.data.type === 'SW_SET_USER') {
    const client = event.source;
    if (!client || !client.id) {
      return;
    }

    const userId = Number(event.data.userId || 0);
    if (userId > 0) {
      clientUserMap.set(client.id, userId);
    } else {
      clientUserMap.delete(client.id);
    }
  }
});
