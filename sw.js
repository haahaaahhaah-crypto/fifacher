// ---------------------------------------------------------------------------
// Service worker — makes FIFAcher installable and fully offline.
//
// The game already ships zero external requests; this only turns "loads with no
// network" into "loads with no network *after the first visit*", which is what
// Android needs to offer a real install rather than a bookmark shortcut.
//
// Strategy per type, because the two halves of the project change at different
// rates:
//   - index.html and src/*.js  → network first (code you are actively editing),
//                                cache as the offline fallback.
//   - vendor/, icons, manifest → cache first (three.js is vendored and pinned).
//
// Bump VERSION on a release that must invalidate everything immediately.
// ---------------------------------------------------------------------------

const VERSION = 'fifacher-1.1.0';
const CORE = [
  './', './index.html', './manifest.webmanifest', './sw.js',
  './icon.svg', './favicon-32.png',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isCode = (url) => url.pathname.endsWith('.html') || url.pathname.endsWith('/') ||
  url.pathname.includes('/src/') || url.pathname.endsWith('/sw.js');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (isCode(url)) {
    // Network first: a fresh build must win over the cache when there is one.
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // Cache first: vendored three.js and the icon set never change under us.
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
