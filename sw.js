const CACHE_NAME = 'lwar2-v1';
const ASSETS = ['/', '/index.html', '/style.css', '/game.js', '/offline.html', '/privacy.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request).then((r) => r || caches.match('/offline.html')))
  );
});
