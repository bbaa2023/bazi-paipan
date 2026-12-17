/* 乾元排盘 Service Worker
 *
 * 缓存版本维护规则（必须与 HTML 中的 ?v= 同步）：
 *   1. 任何 CSS/JS 内容改动 → 改 HTML 里的 ?v=；
 *   2. 同步修改下方 CACHE_VERSION；
 *   3. 同步修改 PRECACHE 里对应的 URL。
 * 详细说明见 docs/PWA_PLAN.md。
 *
 * 更新策略：新版本安装后不调用 skipWaiting()，等用户下次启动 App 时自然接管，
 * 做到「静默更新、下次启动生效」。
 */
'use strict';

var CACHE_VERSION = '20261217h';
var CACHE_PREFIX = 'qianyuan-';
var CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
var OFFLINE_URL = '/offline.html';
var NAV_TIMEOUT = 3500;

var PRECACHE = [
  // 页面骨架（知识库分类/文章共用同一个 HTML，靠查询参数取内容）
  '/index.html',
  '/tools.html',
  '/guide/index.html',
  '/guide/category.html',
  '/guide/article.html',
  '/offline.html',
  '/manifest.webmanifest',

  // 样式
  '/assets/style-early.css?v=20261217e',
  '/assets/style.css?v=20261217e',
  '/assets/style-p8.css?v=20261217e',
  '/assets/style-p13.css?v=20261217d',
  '/assets/style-p14.css?v=20261109c',
  '/assets/style-p15.css?v=20261115b',
  '/assets/style-p16.css?v=20261211a',
  '/assets/style-p17.css?v=20261206a',
  '/assets/style-p18.css?v=20261206c',
  '/assets/style-dark.css?v=20261217e',
  '/assets/style-pwa.css?v=20261211b',
  '/assets/style-mobile.css?v=20261217d',
  '/assets/style-ai-prompt.css?v=20261216c',
  '/assets/mobile-fold.js?v=20261217a',
  '/assets/mobile-cards.js?v=20261211a',
  '/guide/assets/guide.css?v=20261216a',

  // 脚本
  '/assets/app.js?v=20261217e',
  '/assets/layout-p8.js?v=20261217e',
  '/assets/layout-p13.js?v=20261217d',
  '/assets/layout-p14.js?v=20261217a',
  '/assets/layout-p17.js?v=20261217a',
  '/assets/layout-p18.js?v=20261206c',
  '/assets/layout-theme.js?v=20261108c',
  '/assets/city-data.js?v=20261206a',
  '/assets/tools.js?v=20261217a',
  '/assets/ai-prompt.js?v=20261217g',
  '/assets/pwa.js?v=20261211b',
  '/guide/assets/guide.js?v=20261103h',

  // 本地计算引擎
  '/vendor/lunar.js?v=20261024e',
  '/vendor/bazi-engine.web.js?v=20261024e',

  // 图标
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.webp',
  '/assets/icons/icon-maskable-512.webp',
  '/assets/icons/apple-touch-icon-180.png',
  '/assets/icons/favicon-32.png',
  '/assets/icons/favicon-48.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // 逐个缓存：单个资源失败不至于让整个安装流程失败（失败会打印警告）
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function (err) {
            console.warn('[sw] 预缓存失败：' + url, err);
          });
        })
      );
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* 把目录型导航统一映射到 index.html：/ → /index.html，/guide/ → /guide/index.html */
function navigationKey(pathname) {
  return pathname.charAt(pathname.length - 1) === '/' ? pathname + 'index.html' : pathname;
}

function fetchWithTimeout(request) {
  if (typeof AbortController === 'undefined') return fetch(request);
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, NAV_TIMEOUT);
  return fetch(request, { signal: controller.signal }).then(function (response) {
    clearTimeout(timer);
    return response;
  }, function (err) {
    clearTimeout(timer);
    throw err;
  });
}

function handleNavigate(request, url) {
  return fetchWithTimeout(request).catch(function () {
    return caches.open(CACHE_NAME).then(function (cache) {
      // 忽略查询参数：category.html?topic=xxx 全部命中缓存的 category.html
      return cache.match(navigationKey(url.pathname), { ignoreSearch: true });
    }).then(function (cached) {
      return cached || caches.match(OFFLINE_URL);
    }).then(function (response) {
      return response || new Response('当前离线，且该页面尚未缓存。', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    });
  });
}

function handleAsset(request) {
  return caches.open(CACHE_NAME).then(function (cache) {
    // 精确匹配（含 ?v=），避免旧版本资源串用
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
          cache.put(request, response.clone());
        }
        return response;
      }).catch(function (err) {
        return cache.match(request, { ignoreSearch: true }).then(function (fallback) {
          if (fallback) return fallback;
          throw err;
        });
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  // 跨域请求（如统计脚本）直接交给浏览器，不缓存、不拦截
  if (url.origin !== self.location.origin) return;
  // 这两个文件必须始终走网络，否则无法发现新版本
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request, url));
    return;
  }

  event.respondWith(handleAsset(request));
});
