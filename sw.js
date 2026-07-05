/* JEE 2028 — Prep Journal — service worker
   Caches the app shell (and the dashboard hero photo, once loaded online)
   so the app works fully offline. All your actual data stays in
   localStorage on your device — this only caches the static files. */

const CACHE_NAME = 'jee-journal-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// The dashboard hero photo — cached opportunistically the first time
// it loads successfully with an internet connection.
const REMOTE_ASSETS = [
  'https://commons.wikimedia.org/wiki/Special:FilePath/Main_building_in_IIT_Bombay.jpg?width=900'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const isRemoteHero = REMOTE_ASSETS.some((u) => request.url.startsWith(u.split('?')[0]));

  // App navigation: try network first, fall back to cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Hero photo (cross-origin): cache-first once we have it, else fetch + store.
  if (isRemoteHero) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request, { mode: 'no-cors' }).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Everything else local: cache-first, refresh in background.
  event.respondWith(
    caches.match(request).then((cached) => {
      return (
        cached ||
        fetch(request).then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        }).catch(() => cached)
      );
    })
  );
});
