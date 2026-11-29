// Service Worker: שומר את קבצי האפליקציה בטלפון כדי שתעבוד גם בלי אינטרנט.
// כשמעדכנים את האפליקציה, מעלים את מספר הגרסה כאן.
const VERSION = 'v1.2.0';
const CACHE = 'fitcoach-' + VERSION;
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/engine.js', './js/storage.js', './js/util.js', './js/ics.js',
  './data/exercises.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

// בהתקנה מורידים את כל הקבצים ישר מהשרת (לא מזיכרון הדפדפן), כדי לא לשמור גרסה ישנה
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// קודם מהרשת (כדי לקבל תמיד את הגרסה העדכנית), ואם אין אינטרנט או שהרשת איטית, מהמטמון
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    if (!cached) return net;
    const timeout = new Promise(r => setTimeout(() => r(cached), 3000));
    return Promise.race([net.catch(() => cached), timeout]);
  })());
});
