/* GEMAO única · laboratorio. Solo archivos del programa; no TXT ni Dropbox. */
const CACHE = 'gemao-unica-programa-lab-v1';
const CORE = ['./index.html', './js/inicio.js', './js/operario_boot.js', './js/bloqueo_inicio.js', './js/dropbox.js', './js/app.js', './js/operario.js', './js/vistas.js', './css/styles.css', './css/operario.css', './AYUDA_GEMAO.html'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())));
// No borrar cachés ajenas ni antiguas: pueden pertenecer a la aplicación actual.
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url), scope = new URL(self.registration.scope);
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  const main = relative === '' || relative === 'index.html';
  const help = relative === 'AYUDA_GEMAO.html';
  const asset = /^(js\/[^/]+\.js|css\/[^/]+\.css)$/.test(relative);
  if (!main && !help && !asset) return;
  event.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const response = await fetch(req);
      if (response.ok) {
        // Una sola entrada para el documento principal, con o sin parámetros OAuth.
        // Nunca se almacenan las direcciones con code/state en la caché.
        const key = main ? new URL('./index.html', scope).href : req;
        await c.put(key, response.clone());
      }
      return response;
    } catch (_) {
      const key = main ? new URL('./index.html', scope).href : req;
      return (await c.match(key, {ignoreSearch: asset})) || Response.error();
    }
  })());
});
