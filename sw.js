/* Momentum offline shell. Bump CACHE whenever index.html changes. */
var CACHE = 'momentum-v39';
var SHELL = ['./', './index.html', './manifest.json',
             './icon-192.png', './icon-512.png', './icon-maskable.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE)
    .then(function (c) { return c.addAll(SHELL); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys()
    .then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    })
    .then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;          /* never intercept the Google calls */

  if (e.request.mode === 'navigate' || /\.html$/.test(url.pathname)) {
    /* newest page when online, cached page when not */
    e.respondWith(fetch(e.request)
      .then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      })
      .catch(function () {
        return caches.match(e.request).then(function (r) { return r || caches.match('./index.html'); });
      }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (r) {
    return r || fetch(e.request).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    });
  }));
});

/* Done / Not yet / Skip on a task reminder */
self.addEventListener('notificationclick', function (e) {
  var tag = (e.notification && e.notification.tag) || '';
  var act = e.action || 'open';
  e.notification.close();
  if (tag.indexOf('task:') !== 0) {
    e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function (cs) {
      if (cs.length) return cs[0].focus();
      return self.clients.openWindow('./');
    }));
    return;
  }
  var id = tag.slice(5);
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function (cs) {
    /* app already open - tell it, and only surface the window if they tapped the body */
    if (cs.length) {
      cs.forEach(function (c) { c.postMessage({kind:'task', id:id, act:act}); });
      return act === 'open' ? cs[0].focus() : null;
    }
    /* app closed - carry the answer in the URL */
    return self.clients.openWindow('./?task=' + encodeURIComponent(id) +
      '&do=' + encodeURIComponent(act === 'open' ? 'open' : act));
  }));
});
