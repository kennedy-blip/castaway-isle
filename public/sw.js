const CACHE_PREFIX = 'castaway-isle-';
const rawVersion = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE_VERSION = /^[a-z\d._-]{1,80}$/i.test(rawVersion) ? rawVersion : 'dev';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const MAX_CACHE_ENTRIES = 180;
const CORE = [
  '/manifest.webmanifest',
  '/models/castaway-human.glb',
  '/models/animals/animal-dog.glb',
  '/models/animals/animal-cat.glb',
  '/models/animals/Textures/colormap.png'
];
const STATIC_ASSET = /\.(?:avif|bin|css|gif|glb|gltf|ico|jpe?g|js|json|m4a|mjs|mp3|ogg|otf|png|svg|ttf|wasm|wav|webmanifest|webp|woff2?)$/i;
let cacheWriteQueue = Promise.resolve();

function shouldCache(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search || url.hash || url.pathname === '/sw.js') return false;
  if (url.pathname.startsWith('/api/')) return false;
  if (request.mode === 'navigate') return url.pathname === '/';
  return url.pathname.startsWith('/_app/')
    || url.pathname.startsWith('/models/')
    || url.pathname.startsWith('/basis/')
    || STATIC_ASSET.test(url.pathname);
}

async function trimCache(cache) {
  const requests = await cache.keys();
  const overflow = requests.length - MAX_CACHE_ENTRIES;
  if (overflow <= 0) return;
  await Promise.all(requests.slice(0, overflow).map((request) => cache.delete(request)));
}

function putBounded(cache, request, response) {
  cacheWriteQueue = cacheWriteQueue.catch(() => {}).then(async () => {
    await cache.put(request, response);
    await trimCache(cache);
  });
  return cacheWriteQueue;
}

async function precacheShell(cache) {
  const response = await fetch('/');
  if (!response.ok) throw new Error(`Offline shell returned ${response.status}.`);
  const html = await response.clone().text();
  const appAssets = new Set();
  for (const [, source] of html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const url = new URL(source, self.location.origin);
    if (url.origin === self.location.origin && !url.search && url.pathname.startsWith('/_app/')) appAssets.add(url.pathname);
  }
  await cache.put('/', response.clone());
  await cache.addAll([...CORE, ...appAssets]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await precacheShell(cache);
        await trimCache(cache);
        await self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!shouldCache(request)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.status !== 206 && response.type !== 'opaque') {
        try {
          const cache = await caches.open(CACHE_NAME);
          await putBounded(cache, request, response.clone());
        } catch {
          // A full/disabled cache must never turn a successful network response into an error.
        }
      }
      return response;
    } catch {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') return (await cache.match('/')) || Response.error();
      } catch {
        // Cache storage can be unavailable in private or quota-constrained browsing modes.
      }
      return Response.error();
    }
  })());
});
