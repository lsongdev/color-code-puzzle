const PREFIX = 'color-code-puzzle-';
const CACHE = PREFIX + 'v1.4.1';
const APP = './index.html';
const FILES = [
  APP, './index.css?v=1.4.1', './index.js?v=1.4.1', './pwa.js?v=1.4.1',
  './campaign.js', './game.js', './manifest.json?v=1.4.1',
  './icons/color-code.svg?v=2', './icons/color-code-180.png?v=2', './icons/color-code-192.png?v=2', './icons/color-code-512.png?v=2', './icons/color-code-maskable-512.png?v=2',
];
const scope = new URL(self.registration.scope);
const allowed = new Set(FILES.map(file => new URL(file, scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const entry = event.request.mode === 'navigate' && url.origin === scope.origin &&
    (url.pathname === scope.pathname || url.pathname === new URL(APP, scope).pathname);
  if (!entry && !allowed.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      return await fetch(event.request);
    } catch {
      return (await cache.match(entry ? APP : event.request)) || Response.error();
    }
  })());
});
