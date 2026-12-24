/* sw.js - Laser Arena AR v4.0.4 Service Worker (v4.0.4 Cache Sync w/ combat_gadgets.js & combat_fx.js, Navigation no-cache & Exact ?v=3.9.0 Image Query Match Preserved) */
const CACHE_NAME = 'laser-arena-v4.0.4';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=4.0.4',
  './offline.html',
  './privacy.html',
  './images/icon.png',
  './images/lobby_bg.png',
  './images/loading_bg.png',
  './images/light_pass_badge.png',
  './images/rifle_fps.png?v=3.9.0',
  './images/spark9_fps.png?v=3.9.0',
  './images/magno8_fps.png?v=3.9.0',
  './images/blitz5_fps.png?v=3.9.0',
  './images/kronos_fps.png?v=3.9.0',
  './images/voltex_fps.png?v=3.9.0',
  './images/breaker_fps.png?v=3.9.0',
  './images/swarm40_fps.png?v=3.9.0',
  './images/spark9_side.jpg?v=3.9.0',
  './style_v2.css?v=4.0.4',
  './core_state.js?v=4.0.4',
  './backend_bridge.js?v=4.0.4',
  './vault_v2.js?v=4.0.4',
  './gift_codes.js?v=4.0.4',
  './sfx_pack.js?v=4.0.4',
  './translations_v2.js?v=4.0.4',
  './weapons_v2.js?v=4.0.4',
  './weapon3d.js?v=4.0.4',
  './lobby_char3d.js?v=4.0.4',
  './onboarding_v2.js?v=4.0.4',
  './ranks_v2.js?v=4.0.4',
  './light_pass.js?v=4.0.4',
  './coins_wheel.js?v=4.0.4',
  './store_v2.js?v=4.0.4',
  './armory_looks.js?v=4.0.4',
  './standings_v2.js?v=4.0.4',
  './lobby_friends.js?v=4.0.4',
  './lobby_v2.js?v=4.0.4',
  './combat_gadgets.js?v=4.0.4',
  './combat_fx.js?v=4.0.4',
  './combat_v2.js?v=4.0.4',
  './arena3d_core.js?v=4.0.4',
  './arena3d.js?v=4.0.4',
  './settings.js?v=4.0.4'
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

  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.pathname.indexOf('/.well-known/') === 0) return;
  if (/\/sw\.js$/i.test(reqUrl.pathname)) return;

  var isGLB = /\.glb$/i.test(reqUrl.pathname) || reqUrl.pathname.indexOf('/models/') === 0;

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

  var fetchPromise = (e.request.mode === 'navigate')
    ? fetch(e.request, { cache: 'no-cache' })
    : fetch(e.request);

  e.respondWith(
    fetchPromise.then(function (res) {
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