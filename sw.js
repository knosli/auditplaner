// Anliker Audit Planer - Service Worker
// Network only - immer frische Daten, kein Caching
self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Nur app-eigene Caches löschen (Präfix «anliker-audit»; die App legt selbst keine an). Andere Apps auf
  // derselben Adresse (z.B. knosli.github.io/…) dürfen nicht berührt werden.
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key.startsWith('anliker-audit')).map(key => caches.delete(key)))
    ).then(() => clients.claim())
  );
});

// Always fetch from network - no caching
self.addEventListener('fetch', e => {
  e.respondWith(fetch(e.request));
});
