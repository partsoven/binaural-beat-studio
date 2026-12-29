// SPDX-License-Identifier: GPL-2.0-only
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Test-only and audit files are not part of the app shell.
const SKIP = /^(sw\.js|engine-harness\.html|spectrum\.mjs|client-licenses\.json|robots\.txt|legal\/)|\.map$/;

/** Writes sw.js with a precache list and a version derived from the built files. */
export function writeServiceWorker(outDir, base) {
  const hash = createHash('sha256');
  const files = fs.readdirSync(outDir, { recursive: true })
    .map((f) => String(f).split(path.sep).join('/'))
    .filter((f) => !SKIP.test(f) && fs.statSync(path.join(outDir, f)).isFile())
    .sort();
  for (const f of files) hash.update(f).update(fs.readFileSync(path.join(outDir, f)));
  const urls = files.map((f) => (f === 'index.html' ? base : base + f));
  const version = hash.digest('hex').slice(0, 16);
  fs.writeFileSync(path.join(outDir, 'sw.js'), `// SPDX-License-Identifier: GPL-2.0-only
const CACHE = 'bbs-shell-${version}';
const BASE = ${JSON.stringify(base)};
const PRECACHE = ${JSON.stringify(urls)};
const ROUTES = [BASE, BASE + 'lab', BASE + 'player', BASE + 'credits', BASE + 'index.html'];

// No skipWaiting: an open page keeps the engine files it started with. A new
// deploy takes over once every tab of the app has been closed.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bbs-shell-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = request.mode === 'navigate' && ROUTES.includes(url.pathname) ? BASE : url.pathname;
  if (!PRECACHE.includes(key)) return;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(key, { ignoreVary: true }))
    .then((hit) => hit || fetch(request)));
});
`);
}
