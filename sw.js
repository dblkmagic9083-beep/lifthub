// Offline cache. Bump VERSION when any file changes so phones pick up the update.
var VERSION = 'lifthub-2.10.1';
var FILES = ['./', 'index.html', 'style.css', 'seed.js', 'cues.js', 'programs.js', 'logic.js', 'progression.js', 'avatar.js', 'activities.js', 'activity-storage.js', 'activity-editor.js', 'activity-session.js', 'activity-ui.js', 'hybrid.js', 'hybrid-templates.js', 'hybrid-training.js', 'hybrid-ui.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
// Network first (so updates show when online), cache when offline.
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
