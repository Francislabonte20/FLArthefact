/* L'île des lettres : fonctionnement hors ligne, limité à ce dossier. */
var VERSION = 'ile-des-lettres-v9';
var FICHIERS = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/three.min.js', 'js/lettres.js', 'js/trace.js', 'js/voix.js', 'js/decor2d.js', 'js/ile3d.js', 'js/geo-sxm.js', 'js/perso.js', 'js/aventure.js', 'js/garderobe.js', 'js/jeu.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FICHIERS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf('ile-des-lettres-') === 0 && k !== VERSION; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  var portee = new URL('./', self.registration.scope).pathname;
  if (url.pathname.indexOf(portee) !== 0) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (r) {
      if (r) return r;
      return fetch(e.request).then(function (rep) {
        if (rep && rep.ok) { var copie = rep.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copie); }); }
        return rep;
      }).catch(function () {
        if (e.request.mode === 'navigate') return caches.match('index.html');
        return Response.error();
      });
    })
  );
});
