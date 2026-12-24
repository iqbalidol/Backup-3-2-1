/* bump on every content change so stale caches (e.g. the old top-level core.js) get purged */
const CACHE = 'vault-v26';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'assets/app.css',
  'assets/vault-core.js',
  'assets/app.js',
  'assets/charts.js',
  'assets/icon.svg'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    fetch(req).then(res => {
      // Never poison the cache with error responses (e.g. a transient 502),
      // and fall back to a cached copy when the network answer is broken.
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }
      return caches.match(req).then(cached => cached || res);
    }).catch(() => caches.match(req).then(cached => cached || caches.match('index.html')))
  );
});
