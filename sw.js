/* Guarda o app no aparelho para abrir sem internet. A rede vem primeiro, para as atualizações chegarem logo. */
var V = 'ext-7';
var A = ['./', 'index.html', 'style.css', 'config.js', 'logo.js', 'comum.js', 'relatorio.js', 'app.js', 'vendor/jspdf.umd.min.js', 'manifest.json', 'icons/icon-192.png', 'fontes/rhd.woff2', 'fontes/rht.woff2', 'fontes/m300.woff2', 'fontes/m600.woff2'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(A.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf('ext-') === 0 && n !== V; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(new Promise(function (ok) {
    var guardado = function () { return caches.match(e.request, { ignoreSearch: true }); }, feito = false;
    var t = setTimeout(function () { guardado().then(function (r) { if (r && !feito) { feito = true; ok(r); } }); }, 2500);
    fetch(e.request.url, { cache: 'no-cache' }).then(function (r) { clearTimeout(t); if (r.ok) { var c = r.clone(); caches.open(V).then(function (k) { k.put(e.request, c); }); } if (!feito) { feito = true; ok(r); } })
      .catch(function () { clearTimeout(t); guardado().then(function (r) { if (!feito) { feito = true; ok(r || Response.error()); } }); });
  }));
});
