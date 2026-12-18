// Caches the app shell so it opens fast. Data always comes live from Google.
var CACHE = 'cognotic-team-1.1.1';
var SHELL = ['./', 'index.html', 'styles.css', 'config.js', 'core.js', 'demo.js', 'api.js', 'app.js', 'manifest.json',
  'assets/mark.png', 'assets/logo-full.png', 'assets/wordmark.png', 'assets/icon-192.png', 'assets/icon-512.png'];

self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never cache Google calls
  // network first, fall back to cache (so updates show up straight away)
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
