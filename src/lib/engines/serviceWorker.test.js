import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SW_SOURCE = readFileSync(fileURLToPath(new URL('../../../public/sw.js', import.meta.url)), 'utf8');
const ORIGIN = 'https://isle.example';

class MemoryCache {
  constructor(origin) { this.origin = origin; this.entries = new Map(); }
  async addAll(paths) {
    for (const path of paths) this.entries.set(new URL(path, this.origin).href, new Response(`core:${path}`));
  }
  async put(request, response) { this.entries.set(new URL(typeof request === 'string' ? request : request.url, this.origin).href, response.clone()); }
  async match(request) { return this.entries.get(new URL(typeof request === 'string' ? request : request.url, this.origin).href)?.clone(); }
  async keys() { return [...this.entries.keys()].map((url) => ({ url, method: 'GET' })); }
  async delete(request) { return this.entries.delete(new URL(typeof request === 'string' ? request : request.url, this.origin).href); }
}

function makeWorker({ version = 'release-a', network = async (request) => new Response(`network:${new URL(typeof request === 'string' ? request : request.url, ORIGIN).pathname}`) } = {}) {
  const origin = ORIGIN;
  const cachesByName = new Map();
  const listeners = new Map();
  const cacheApi = {
    async open(name) {
      if (!cachesByName.has(name)) cachesByName.set(name, new MemoryCache(origin));
      return cachesByName.get(name);
    },
    async keys() { return [...cachesByName.keys()]; },
    async delete(name) { return cachesByName.delete(name); }
  };
  const self = {
    location: { href: `${origin}/sw.js?v=${encodeURIComponent(version)}`, origin },
    addEventListener(type, callback) { listeners.set(type, callback); },
    async skipWaiting() { self.skippedWaiting = true; },
    clients: { async claim() { self.claimedClients = true; } }
  };
  vm.runInNewContext(SW_SOURCE, { self, caches: cacheApi, URL, Response, fetch: network, Promise });
  return {
    self,
    cacheApi,
    cachesByName,
    listeners,
    async install() {
      let work;
      listeners.get('install')({ waitUntil(promise) { work = promise; } });
      await work;
    },
    async activate() {
      let work;
      listeners.get('activate')({ waitUntil(promise) { work = promise; } });
      await work;
    },
    async fetch(url, { method = 'GET', mode = 'cors' } = {}) {
      let response;
      listeners.get('fetch')({
        request: { url: new URL(url, origin).href, method, mode },
        respondWith(promise) { response = promise; }
      });
      return response;
    }
  };
}

test('service worker versions its cache by deployment and keeps offline shell/model precache', async () => {
  const worker = makeWorker({ version: 'commit-123' });
  await worker.install();
  assert.deepEqual([...worker.cachesByName.keys()], ['castaway-isle-commit-123']);
  assert.equal(worker.self.skippedWaiting, true);
  const cache = worker.cachesByName.get('castaway-isle-commit-123');
  assert.ok(await cache.match('/'));
  assert.ok(await cache.match('/manifest.webmanifest'));
  assert.ok(await cache.match('/models/castaway-human.glb'));
  assert.ok(await cache.match('/models/animals/animal-dog.glb'));
  assert.ok(await cache.match('/models/animals/animal-cat.glb'));
  assert.ok(await cache.match('/models/animals/Textures/colormap.png'));
});

test('install precaches same-origin app chunks referenced by the offline shell', async () => {
  const worker = makeWorker({
    version: 'commit-shell-assets',
    network: async (request) => {
      const path = new URL(typeof request === 'string' ? request : request.url, ORIGIN).pathname;
      if (path === '/') return new Response('<link rel="stylesheet" href="/_app/immutable/assets/app.css"><script type="module" src="/_app/immutable/entry/start.js"></script><script src="https://cdn.example/remote.js"></script>');
      return new Response(`asset:${path}`);
    }
  });
  await worker.install();
  const cache = worker.cachesByName.get('castaway-isle-commit-shell-assets');
  assert.ok(await cache.match('/_app/immutable/assets/app.css'));
  assert.ok(await cache.match('/_app/immutable/entry/start.js'));
  assert.equal(await cache.match('https://cdn.example/remote.js'), undefined);
});

test('activation removes only old Castaway caches and leaves unrelated origin caches alone', async () => {
  const worker = makeWorker({ version: 'commit-new' });
  await worker.cacheApi.open('castaway-isle-commit-old');
  await worker.cacheApi.open('another-app-cache');
  await worker.install();
  await worker.activate();
  assert.deepEqual((await worker.cacheApi.keys()).sort(), ['another-app-cache', 'castaway-isle-commit-new']);
  assert.equal(worker.self.claimedClients, true);
});

test('runtime cache is bounded, skips dynamic/query requests, and serves cached assets offline', async () => {
  let online = true;
  const worker = makeWorker({
    version: 'commit-cache-test',
    network: async (request) => {
      if (!online) throw new Error('offline');
      return new Response(`network:${new URL(typeof request === 'string' ? request : request.url, ORIGIN).pathname}`);
    }
  });
  await worker.install();
  assert.equal(await worker.fetch('/api/castaway_island'), undefined, 'API requests bypass the runtime cache');
  assert.equal(await worker.fetch('/assets/game.js?variant=one'), undefined, 'query variants bypass the cache');
  assert.equal(await worker.fetch('https://cdn.example/game.js'), undefined, 'cross-origin requests bypass the cache');
  assert.equal(await worker.fetch('/assets/no-store.js', { method: 'POST' }), undefined);

  const assetPath = '/models/castaway-human.glb';
  const onlineResponse = await worker.fetch(assetPath);
  assert.equal(await onlineResponse.text(), 'network:/models/castaway-human.glb');
  online = false;
  const offlineResponse = await worker.fetch(assetPath);
  assert.equal(await offlineResponse.text(), 'network:/models/castaway-human.glb');

  online = true;
  for (let index = 0; index < 185; index += 1) await worker.fetch(`/assets/chunk-${index}.js`);
  const cache = worker.cachesByName.get('castaway-isle-commit-cache-test');
  assert.ok((await cache.keys()).length <= 180, 'FIFO pruning never grows beyond the fixed entry ceiling');
});
