// First production hybrid release. Keep this version unique after publication.
var VERSION = 'lifthub-2.11.5-programs-rc1';
var FILES = ['./', 'index.html', 'style.css', 'seed.js', 'cues.js', 'programs.js', 'logic.js', 'progression.js', 'avatar.js', 'activities.js', 'activity-storage.js', 'activity-editor.js', 'safety.js', 'activity-session.js', 'activity-ui.js', 'hybrid.js', 'hybrid-templates.js', 'hybrid-training.js', 'hybrid-ui.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', function (event) {
  // Install one complete runtime before activation. An interrupted update leaves the old worker active.
  event.waitUntil(caches.open(VERSION).then(function (cache) {
    return cache.addAll(FILES.map(function (file) {
      return new Request(new URL(file, self.registration.scope).href, { cache: 'reload' });
    }));
  }));
  // Deliberately no skipWaiting: a running workout/editor is not replaced underneath the user.
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (name) {
      return /^lifthub-\d+(?:\.\d+){1,2}$/.test(name) && name !== VERSION;
    }).map(function (name) { return caches.delete(name); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  var scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  var canonical = FILES.map(function (file) { return new URL(file, scope).href; })
    .find(function (href) { return new URL(href).pathname === url.pathname; });
  if (!canonical) return;
  // A versioned runtime must stay internally consistent; do not mix network scripts into its cache.
  event.respondWith(caches.open(VERSION).then(function (cache) {
    return cache.match(canonical).then(function (cached) { return cached || fetch(event.request); });
  }));
});
