/**
 * RutaViva — Service Worker (Práctica 1)
 * Estrategias:
 * - Precache (Install): App Shell completo + datos + ilustraciones SVG + iconos.
 * - Stale-While-Revalidate: data/posts.json para mostrar contenido inmediato y actualizar en segundo plano.
 * - Network-First con fallback a offline.html: peticiones de navegación (HTML).
 * - Cache-First con fallback de red: assets estáticos (CSS, JS, SVG, PNG).
 */

const SHELL_CACHE = 'rutaviva-shell-v3';
const RUNTIME_CACHE = 'rutaviva-runtime-v3';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './offline.html',
  './manifest.json',
  './css/styles.css',
  './js/app.js',
  './data/posts.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-192.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/images/barrancas.svg',
  './assets/images/oaxaca.svg',
  './assets/images/kioto.svg',
  './assets/images/patagonia.svg',
  './assets/images/islandia.svg',
  './assets/images/cusco.svg',
  './assets/images/lisboa.svg',
  './assets/images/yucatan.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          APP_SHELL_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
        )
      )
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

  // Solo interceptamos peticiones GET del mismo origen
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Navegación HTML -> Network First con fallback a caché y finalmente offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          return caches.match('./offline.html');
        })
    );
    return;
  }

  // 2. Datos JSON del blog -> Stale-While-Revalidate
  if (url.pathname.endsWith('/data/posts.json')) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = (await cache.match(request)) || (await caches.match(request));
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => null);

        return cached || (await networkPromise) || new Response('[]', {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // 3. Assets estáticos del App Shell -> Cache First
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request)
        .then((networkResponse) => {
          if (!networkResponse || networkResponse.status !== 200) {
            return networkResponse;
          }
          const responseClone = networkResponse.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, responseClone));
          return networkResponse;
        })
        .catch(() => caches.match('./offline.html'));
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
