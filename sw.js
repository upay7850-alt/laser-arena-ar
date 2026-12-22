/* sw.js - Laser Arena AR v3.0 Service Worker (Play Store TWA & Supabase Safe + Fast 3D GLB Cache) */
const CACHE_NAME = 'laser-arena-v3.0';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './offline.html',
  './privacy.html',
  './icon.png',
  './lobby_bg.png',
  './loading_bg.png',
  './light_pass_badge.png',
  './style_v2.css?v=3.0',
  './core_state.js?v=3.0',
  './backend_bridge.js?v=3.0',
  './sfx_pack.js?v=3.0',
  './translations_v2.js?v=3.0',
  './weapons_v2.js?v=3.0',
  './weapon3d.js?v=3.0',
  './onboarding_v2.js?v=3.0',
  './ranks_v2.js?v=3.0',
  './light_pass.js?v=3.0',
  './coins_wheel.js?v=3.0',
  './store_v2.js?v=3.0',
  './armory_looks.js?v=3.0',
  './standings_v2.js?v=3.0',
  './lobby_v2.js?v=3.0',
  './combat_v2.js?v=3.0',
  './arena3d.js?v=3.0',
  './settings.js?v=3.0'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        CORE_ASSETS.map(function (url) {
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
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;

  var reqUrl;
  try {
    reqUrl = new URL(e.request.url);
  } catch (err) {
    return;
  }

  // Bypass external origins (Supabase, Google Auth/Play, PeerJS, CDNs, Fonts)
  if (reqUrl.origin !== self.location.origin) return;

  // Never cache Play Store TWA assetlinks verification
  if (reqUrl.pathname.indexOf('/.well-known/') === 0) return;

  var isGLB = /\.glb$/i.test(reqUrl.pathname);

  // 1. 3D GLB Models: Stale-While-Revalidate (instant 3D preview + background refresh)
  if (isGLB) {
    e.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(e.request).then(function (cached) {
          var networkFetch = fetch(e.request).then(function (res) {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(e.request, res.clone()).catch(function () {});
            }
            return res;
          }).catch(function () {
            return cached;
          });

          if (cached) {
            e.waitUntil(networkFetch);
            return cached;
          }
          return networkFetch;
        });
      })
    );
    return;
  }

  // 2. App Code, HTML, CSS, Images & Manifest: Network-First (always loads latest deploy)
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var clone = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(e.request, clone).catch(function () {});
        });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (cached) {
        if (cached) return cached;
        return caches.match(e.request, { ignoreSearch: true }).then(function (loose) {
          if (loose) return loose;
          if (e.request.mode === 'navigate') {
            return caches.match('./index.html').then(function (idx) {
              return idx || caches.match('./offline.html');
            });
          }
          return Response.error();
        });
      });
    })
  );
});