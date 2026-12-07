/* GEMAO 1.11 · Caché del programa (red primero, respaldo sin conexión para Android y PC).
   No guarda el TXT ni los adjuntos de Dropbox: los datos viven en localStorage/IndexedDB y en Dropbox. */
const CACHE = 'gemao-dropbox-sync-1.11.4-hoy';
const CORE = ['./index.html', './js/inicio.js', './js/dropbox.js', './js/app.js', './css/styles.css', './AYUDA_GEMAO.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gemao-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  const isNav = event.request.mode === 'navigate' || /\/(?:index\.html|AYUDA_GEMAO\.html)$/.test(url.pathname);
  const isAsset = /\/(?:js\/[^/]+\.js|css\/[^/]+\.css)$/.test(url.pathname);
  if (!isNav && !isAsset) return;

  event.respondWith(
    fetch(event.request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => {
          const isMainPage = /\/(?:index\.html)?$/.test(url.pathname);
          if (isNav && isMainPage) return Promise.all([cache.put(event.request, copy), cache.put('./index.html', response.clone())]);
          return cache.put(event.request, copy);
        }));
      }
      return response;
    }).catch(async () => {
      const cached = await caches.match(event.request, { ignoreSearch: isAsset });
      if (cached) return cached;
      if (isNav) {
        if (/AYUDA_GEMAO\.html$/.test(url.pathname)) {
          const help = await caches.match('./AYUDA_GEMAO.html');
          if (help) return help;
        }
        const main = await caches.match('./index.html');
        if (main) return main;
      }
      return Response.error();
    })
  );
});
