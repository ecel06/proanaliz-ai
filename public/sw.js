// public/sw.js
// ProAnaliz AI - Modern PWA Service Worker (v2.4 - Network-Only API & MIME-Safe Assets)
const CACHE_NAME = 'proanaliz-ai-v2.4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable.png'
];

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('PWA önbelleğe varlık eklenirken uyarı:', err);
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network-First for HTML/Navigation & APIs to prevent stale chunk 404s
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Dynamic APIs & live bulletin JSON: ALWAYS Network-Only (never serve stale coupons/matches from SW cache)
  const isHtmlNavigation = event.request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html');
  const isApiOrBulletin = url.pathname.startsWith('/api') || url.pathname.includes('bulletin.json');

  if (isApiOrBulletin) {
    return;
  }

  // 2. Navigation / HTML pages: ALWAYS Network-First with cache: 'no-store' to prevent stale chunk/CSS mismatches
  if (isHtmlNavigation) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET') {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(event.request).then((cached) => {
            if (cached) return cached;
            return caches.match('/index.html');
          });
        })
    );
    return;
  }

  // 3. Static hashed assets (.js, .css, images, fonts): Cache-first with MIME sanity check
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        const ct = (networkResponse.headers.get('content-type') || '').toLowerCase();
        const isBrokenHtmlAsset = /\.(css|js|mjs)$/i.test(url.pathname) && ct.includes('text/html');
        if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET' && !isBrokenHtmlAsset) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
        }
        return networkResponse;
      });
    })
  );
});