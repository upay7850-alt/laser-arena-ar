/* sw.js - Network-First Service Worker with Safe Pre-Cache & Auto Old-Cache Cleanup */
const CACHE_NAME = 'lwar2-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/style_v2.css?v=2.0',
  '/core_state.js?v=2.0',
  '/sfx_pack.js?v=2.0',
  '/translations_v2.js?v=2.0',
  '/weapons_v2.js?v=2.0',
  '/onboarding_v2.js?v=2.0',
  '/ranks_v2.js?v=2.0',
  '/light_pass.js?v=2.0',
  '/coins_wheel.js?v=2.0',
  '/store_v2.js?v=2.0',
  '/armory_looks.js?v=2.0',
  '/standings_v2.js?v=2.0',
  '/lobby_v2.js?v=2.0',
  '/combat_v2.js?v=2.0',
  '/settings.js?v=2.0',
  '/offline.html',
  '/privacy.html'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        ASSETS.map(function (url) {
          return cache.add(url).catch(function () {});
        })
      );
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (e.request.url.indexOf(self.location.origin) !== 0) return;

  e.respondWith(
    fetch(e.request)
      .then(function (res) {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(e.request, clone).catch(function () {});
          });
        }
        return res;
      })
      .catch(function () {
        return caches.match(e.request).then(function (cached) {
          return cached || caches.match('/offline.html');
        });
      })
  );
});