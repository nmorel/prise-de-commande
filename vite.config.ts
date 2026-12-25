import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

const BASE_PATH = '/prise-de-commande/';

function collectFiles(dir: string, prefix = ''): { relPath: string; content: Buffer }[] {
  const results: { relPath: string; content: Buffer }[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = prefix ? posix.join(prefix, entry) : entry;
    const stats = statSync(full);
    if (stats.isDirectory()) {
      results.push(...collectFiles(full, rel));
    } else if (stats.isFile()) {
      results.push({ relPath: rel, content: readFileSync(full) });
    }
  }
  return results;
}

function pwaServiceWorkerPlugin(basePath: string): Plugin {
  let publicDir = '';

  return {
    name: 'prise-de-commande-sw',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const hash = createHash('sha256');
      const precacheSet = new Set<string>([basePath, `${basePath}index.html`]);

      const sortedKeys = Object.keys(bundle).sort();
      for (const fileName of sortedKeys) {
        if (fileName === 'sw.js') continue;
        const chunk = bundle[fileName];
        if (!chunk) continue;
        precacheSet.add(`${basePath}${fileName}`);
        hash.update(fileName);
        if (chunk.type === 'chunk') {
          hash.update(chunk.code);
        } else {
          hash.update(chunk.source);
        }
      }

      if (publicDir) {
        const publicFiles = collectFiles(publicDir).sort((a, b) =>
          a.relPath.localeCompare(b.relPath),
        );
        for (const file of publicFiles) {
          if (file.relPath === 'sw.js') continue;
          precacheSet.add(`${basePath}${file.relPath}`);
          hash.update(file.relPath);
          hash.update(file.content);
        }
      }

      const buildVersion = hash.digest('hex').slice(0, 12);
      const cacheName = `prise-de-commande-${buildVersion}`;
      const precacheUrls = Array.from(precacheSet).sort();

      const swSource = `/* Generated deterministic Service Worker for Prise de commande */
const CACHE_PREFIX = 'prise-de-commande-';
const CACHE_NAME = ${JSON.stringify(cacheName)};
const BUILD_VERSION = ${JSON.stringify(buildVersion)};
const BASE_PATH = ${JSON.stringify(basePath)};
const INDEX_URL = ${JSON.stringify(`${basePath}index.html`)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      for (const url of PRECACHE_URLS) {
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (!response.ok) {
          throw new Error('Precache failed for ' + url + ' (' + response.status + ')');
        }
        await cache.put(url, response);
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'GET_VERSION' && event.ports[0]) {
    event.ports[0].postMessage({ version: BUILD_VERSION });
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedIndex = await cache.match(INDEX_URL);
        if (cachedIndex) return cachedIndex;
        return fetch(request);
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url.pathname);
      if (cached) return cached;
      return fetch(request);
    })(),
  );
});
`;

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: swSource,
      });
    },
  };
}

export default defineConfig({
  base: BASE_PATH,
  plugins: [preact(), pwaServiceWorkerPlugin(BASE_PATH)],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
