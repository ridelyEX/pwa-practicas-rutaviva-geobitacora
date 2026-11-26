/**
 * GeoBitácora — Service Worker Avanzado (Práctica 2)
 * - Precache de App Shell y vista /offline
 * - Cache Storage diferenciado (Network First para SSR/API, Cache First para estáticos)
 * - Background Sync ("sync-field-entries") leyendo directamente desde IndexedDB
 * - Web Push Notifications (eventos push y notificationclick)
 */

const SHELL_CACHE = 'geobitacora-shell-v1';
const RUNTIME_CACHE = 'geobitacora-runtime-v1';
const IDB_NAME = 'geobitacora-db';
const IDB_VERSION = 1;
const OUTBOX_STORE = 'outbox';

const PRECACHE_URLS = [
  '/',
  '/offline',
  '/manifest.json',
  '/css/styles.css',
  '/js/db.js',
  '/js/hardware.js',
  '/js/push.js',
  '/js/app.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/h2-console') || url.pathname.startsWith('/actuator')) return;

  // 1. Navegación SSR -> Network First con fallback a caché y /offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return (await caches.match('/')) || (await caches.match('/offline'));
        })
    );
    return;
  }

  // 2. API GET -> Network First con caché de respaldo
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 3. Assets estáticos -> Cache First
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});

// ========================
// Background Sync (IndexedDB -> Spring Boot)
// ========================

function openDatabase() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('entries')) {
        db.createObjectStore('entries', { keyPath: 'clientUuid' });
      }
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        db.createObjectStore(OUTBOX_STORE, { keyPath: 'clientUuid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOutboxItems() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX_STORE, 'readonly');
    const req = tx.objectStore(OUTBOX_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function clearOutboxKeys(uuids) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(OUTBOX_STORE, 'readwrite');
    const store = tx.objectStore(OUTBOX_STORE);
    uuids.forEach((uuid) => store.delete(uuid));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function syncPendingOutbox() {
  const pending = await getOutboxItems();
  if (!pending.length) return;

  const response = await fetch('/api/entries/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries: pending })
  });

  if (!response.ok) {
    throw new Error('Error sincronizando lote pendiente: HTTP ' + response.status);
  }

  const result = await response.json();
  await clearOutboxKeys(pending.map((item) => item.clientUuid));

  const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of windowClients) {
    client.postMessage({
      type: 'SYNC_COMPLETED',
      created: result.created || 0,
      processed: result.processed || 0
    });
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-field-entries') {
    event.waitUntil(syncPendingOutbox());
  }
});

// ========================
// Web Push Notifications
// ========================

self.addEventListener('push', (event) => {
  let data = {
    title: 'GeoBitácora',
    body: 'Tienes una actualización en tu bitácora de campo.',
    url: '/'
  };

  if (event.data) {
    try {
      data = Object.assign(data, event.data.json());
    } catch {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      vibrate: [120, 60, 120],
      data: { url: data.url || '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
