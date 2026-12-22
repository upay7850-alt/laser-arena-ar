/* sw.js - Laser Arena AR v3.6 Service Worker (Network-First GLB & Gift Codes + v3.6 Cache + Play Store TWA Safe) */
const CACHE_NAME = 'laser-arena-v3.6';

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
  './style_v2.css?v=3.6',
  './core_state.js?v=3.6',
  './backend_bridge.js?v=3.6',
  './gift_codes.js?v=3.6',
  './sfx_pack.js?v=3.6',
  './translations_v2.js?v=3.6',
  './weapons_v2.js?v=3.6',
  './weapon3d.js?v=3.6',
  './onboarding_v2.js?v=3.6',
  './ranks_v2.js?v=3.6',
  './light_pass.js?v=3.6',
  './coins_wheel.js?v=3.6',
  './store_v2.js?v=3.6',
  './armory_looks.js?v=3.6',
  './standings_v2.js?v=3.6',
  './lobby_v2.js?v=3.6',
  './combat_v2.js?v=3.6',
  './arena3d_core.js?v=3.6',
  './arena3d.js?v=3.6',
  './settings.js?v=3.6'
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

function isCacheableGLB(res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return false;
  var ct = res.headers.get('content-type') || '';
  if (/text\/html|application\/json/i.test(ct)) return false;
  var cl = res.headers.get('content-length');
  if (cl !== null && Number(cl) < 100) return false;
  return true;
}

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

  // 1. 3D GLB Models: Network-First
  if (isGLB) {
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(function (res) {
        if (isCacheableGLB(res)) {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(e.request, clone).catch(function () {});
          });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request).then(function (cached) {
          return cached || Response.error();
        });
      })
    );
    return;
  }

  // 2. App Code, Gift Codes, HTML, CSS, Images & Manifest: Network-First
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