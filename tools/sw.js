// Written by tools/release.mjs. Do not edit here: change tools/sw.js and run `npm run release`.
// Keeps one complete copy of the game, so it plays offline and never mixes files of two versions.
const VERSION = '__VERSION__', NAME = 'offshore-days-' + VERSION, FILES = __FILES__;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('offshore-days-') && k !== NAME).map(k => caches.delete(k))))));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(async c => await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }) || fetch(e.request)));
});
