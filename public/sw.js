/**
 * RIFAD-016B conservative service worker — static shells only.
 * Never cache auth, API, admin, or private messaging routes.
 * CMS content and media are served from /api/ and are never cached here; the manifest and theme
 * bootstrap are network-first so published branding changes are never pinned by an old cache.
 */
const SHELL = 'rifad-pwa-shell-v2';
const STATIC_PREFIXES = ['/assets/', '/theme-init.js'];

function isCacheableGet(url) {
  if (url.method !== 'GET') return false;
  const p = new URL(url.url).pathname;
  if (p.startsWith('/api/')) return false;
  if (p.includes('admin') || p.includes('marai')) return false;
  if (p.startsWith('/messages')) return false;
  return STATIC_PREFIXES.some((pre) => p.startsWith(pre)) || p.endsWith('.webmanifest');
}

function isNetworkFirst(request) {
  const p = new URL(request.url).pathname;
  return p.endsWith('.webmanifest') || p === '/theme-init.js';
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL).then((cache) =>
      cache.addAll(['/site.webmanifest', '/theme-init.js']).catch(() => undefined),
    ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (!isCacheableGet(event.request)) return;
  if (isNetworkFirst(event.request)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(event.request)),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request)),
  );
});
