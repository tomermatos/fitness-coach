// Service Worker: שומר את קבצי האפליקציה בטלפון כדי שתעבוד גם בלי אינטרנט.
// כשמעדכנים את האפליקציה, מעלים את מספר הגרסה כאן.
const VERSION = 'v1.1.0';
const CACHE = 'fitcoach-' + VERSION;
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/engine.js', './js/storage.js', './js/util.js', './js/ics.js',
  './data/exercises.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// קודם מהמטמון (מהיר ועובד אופליין), ובמקביל מעדכנים מהרשת לפעם הבאה
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
    return cached || net;
  }));
});
