/* Ayakaleaf Pro — Weak-Network & iPad Offline-Resilient Service Worker (v12 Hash Cache-First) */
const STATIC_CACHE = 'xin-ol-static-v1';
const THEME_CACHE = 'xin-ol-theme-v13';
const SHELL_CACHE = 'xin-ol-shell-v1';
const KEEP_CACHES = new Set([STATIC_CACHE, THEME_CACHE, SHELL_CACHE]);

const PRECACHE_URLS = [
  '/__theme/skin.css',
  '/__theme/skin.js',
  '/__theme/ai-history.js',
  '/__theme/manifest.json',
  '/__theme/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(THEME_CACHE).then((cache) =>
      cache.addAll(PRECACHE_URLS.map((u) => new Request(u, { cache: 'reload' }))).catch(() =>
        cache.addAll(PRECACHE_URLS).catch(() => {})
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !KEEP_CACHES.has(k)).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function isBypassPath(pathname) {
  return (
    pathname.startsWith('/socket.io/') ||
    pathname.startsWith('/workbench/') ||
    pathname.startsWith('/system/') ||
    pathname.startsWith('/git/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/logout') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/user/') ||
    /\/project\/[a-f0-9]{24}\/(compile|output|doc|file|blob|entities|upload|download|mcp|history|updates)/i.test(pathname)
  );
}

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SW_TIMEOUT')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

async function pruneStaleThemeVersions(cache, pathname, currentHref) {
  try {
    const keys = await cache.keys();
    for (const k of keys) {
      const ku = new URL(k.url);
      if (ku.pathname === pathname && ku.search && k.url !== currentHref) {
        cache.delete(k);
      }
    }
  } catch (_) {}
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (isBypassPath(url.pathname)) return;

  const forceReload = req.cache === 'reload' || req.cache === 'no-store';

  // 1. Theme & Workbench assets (/__theme/*):
  //    - Versioned (?v=<sha256_8>): 0ms Cache-First hit on weak-network iPad! When Nginx bumps ?v=<new_hash>,
  //      cache misses automatically, fetches the new immutable build once, and prunes old ?v= entries.
  //    - Unversioned (manifest.json / icon.svg): fast Network-First with 2s offline fallback.
  if (url.pathname.startsWith('/__theme/')) {
    event.respondWith((async () => {
      const cache = await caches.open(THEME_CACHE);
      const hasVersionHash = url.searchParams.has('v');

      if (hasVersionHash && !forceReload) {
        const exactHit = await cache.match(req);
        if (exactHit) return exactHit;
      }

      try {
        const fresh = await fetchWithTimeout(req, 2200);
        if (fresh && fresh.ok) {
          await cache.put(req, fresh.clone());
          if (url.search) {
            cache.put(url.pathname, fresh.clone());
            pruneStaleThemeVersions(cache, url.pathname, req.url);
          }
        }
        return fresh;
      } catch (_) {
        const cached =
          (await cache.match(req)) ||
          (await cache.match(url.pathname)) ||
          (await cache.match(req, { ignoreSearch: true }));
        if (cached) return cached;
        return fetch(req);
      }
    })());
    return;
  }

  // 1b. Patched Visual Editor bundle (/js/9719-*): Stale-While-Revalidate (0ms weak-net startup + HTTP disk-cache bypass!)
  if (url.pathname.startsWith('/js/9719-')) {
    event.respondWith((async () => {
      const cache = await caches.open(THEME_CACHE);
      const netReq = new Request(req, { cache: 'no-cache' });
      if (forceReload) {
        try {
          const fresh = await fetch(netReq);
          if (fresh && fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch (err) {
          const fallback = await cache.match(req);
          if (fallback) return fallback;
          throw err;
        }
      }
      const cached = await cache.match(req);
      const netPromise = fetch(netReq).then((fresh) => {
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      }).catch(() => null);
      return cached || (await netPromise) || new Response('', { status: 504 });
    })());
    return;
  }

  // 2. Immutable hashed static bundles (/js/*, /stylesheets/*, /fonts/*, /img/*):
  //    Cache-First so weak iPad Wi-Fi / cellular loads 15MB+ Overleaf engine in 0ms from local disk!
  if (/^\/(js|stylesheets|fonts|img)\//.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE);
      if (!forceReload) {
        const cached = await cache.match(req);
        if (cached) return cached;
      }
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    })());
    return;
  }

  // 3. HTML Shell Navigation (/project and /project/<24-hex>):
  //    Network-First with 4.5s weak-net timeout -> falls back to cached shell if completely offline
  if (req.mode === 'navigate' && /^\/project(\/[a-f0-9]{24})?\/?$/i.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const fresh = await fetchWithTimeout(req, 4500);
        if (fresh && fresh.ok && (fresh.headers.get('content-type') || '').includes('text/html')) {
          cache.put(url.pathname, fresh.clone());
        }
        return fresh;
      } catch (err) {
        const cached = await cache.match(url.pathname);
        if (cached) return cached;
        return fetch(req);
      }
    })());
  }
});
