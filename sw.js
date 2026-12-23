/* sw.js - Laser Arena AR v3.8 Service Worker (v3.8 Cache,images/ Precache, models/ Runtime Cache incl. anim_*.glb & TWA Safe) */
const CACHE_NAME = 'laser-arena-v3.8';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=3.8',
  './offline.html',
  './privacy.html',
  './images/icon.png',
  './images/lobby_bg.png',
  './images/loading_bg.png',
  './images/light_pass_badge.png',
  './images/rifle_fps.png?v=3.8',
  './images/spark9_fps.png?v=3.8',
  './images/magno8_fps.png?v=3.8',
  './images/blitz5_fps.png?v=3.8',
  './images/kronos_fps.png?v=3.8',
  './images/voltex_fps.png?v=3.8',
  './images/breaker_fps.png?v=3.8',
  './images/swarm40_fps.png?v=3.8',
  './images/solaris_fps.png?v=3.8',
  './images/spark9_side.jpg?v=3.8',
  './style_v2.css?v=3.8',
  './core_state.js?v=3.8',
  './backend_bridge.js?v=3.8',
  './vault_v2.js?v=3.8',
  './gift_codes.js?v=3.8',
  './sfx_pack.js?v=3.8',
  './translations_v2.js?v=3.8',
  './weapons_v2.js?v=3.8',
  './weapon3d.js?v=3.8',
  './lobby_char3d.js?v=3.8',
  './onboarding_v2.js?v=3.8',
  './ranks_v2.js?v=3.8',
  './light_pass.js?v=3.8',
  './coins_wheel.js?v=3.8',
  './store_v2.js?v=3.8',
  './armory_looks.js?v=3.8',
  './standings_v2.js?v=3.8',
  './lobby_v2.js?v=3.8',
  './combat_v2.js?v=3.8',
  './arena3d_core.js?v=3.8',
  './arena3d.js?v=3.8',
  './settings.js?v=3.8'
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

  // बाहरी ओरिजिन (Supabase, Google Auth/Play, PeerJS, CDNs, Fonts) सीधे नेटवर्क पर
  if (reqUrl.origin !== self.location.origin) return;

  // Play Store TWA assetlinks और खुद sw.js कभी कैश न करें
  if (reqUrl.pathname.indexOf('/.well-known/') === 0) return;
  if (/\/sw\.js$/i.test(reqUrl.pathname)) return;

  var isGLB = /\.glb$/i.test(reqUrl.pathname) || reqUrl.pathname.indexOf('/models/') === 0;

  // 1. 3D GLB Models (models/*.glb): Network-First + Runtime Cache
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
          if (cached) return cached;
          return caches.match(e.request, { ignoreSearch: true }).then(function (loose) {
            return loose || Response.error();
          });
        });
      })
    );
    return;
  }

  // 2. App Code, Gift Codes, HTML, CSS, images/ & Manifest: Network-First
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