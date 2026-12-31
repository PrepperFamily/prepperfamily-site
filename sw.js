// PrepperFamily.org — Service Worker v106 (PWA)
// Estrategia: páginas, partials (header/footer/apoyo), JS, CSS y JSON
// van red primero (con copia en caché para sin conexión), así la app
// instalada ve los cambios al abrir sin esperar al ciclo de
// actualización del SW. Imágenes y fuentes: caché primero.
// Sin conexión y sin copia guardada, se muestra /offline.html.
const CACHE = 'prepperfamily-v106';
const CORE = [
  '/',
 '/es/', '/en/',
  '/manifest.webmanifest',
  '/offline.html',
  '/assets/css/tipografia-sitio.css?v=2',
  '/assets/images/header/logo.webp',
  '/assets/images/header/logo-app.webp',
  '/favicon.ico',
  '/apple-touch-icon.png',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/search-index-es.json',
  '/assets/search-index-en.json',
  '/assets/js/pwa-install.js?v=10',
  '/es/guardados/', '/en/saved/'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // cache:'reload' salta la caché HTTP (GitHub Pages sirve
      // max-age=600): el precache nunca guarda una copia vieja.
      .then(cache => cache.addAll(
        CORE.map(u => new Request(u, { cache: 'reload' }))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Red primero con respaldo en caché. Solo se guardan respuestas
// buenas (res.ok): una página de error guardada se seguiría
// sirviendo sin conexión aunque ya funcionara.
function networkFirst(req, fallbackUrl) {
  return fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(cache => cache.put(req, copy));
    }
    return res;
  }).catch(() =>
    caches.match(req).then(cached =>
      cached || (fallbackUrl ? caches.match(fallbackUrl) : Response.error()))
  );
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegación (páginas): red primero, luego caché, luego offline.
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, '/offline.html'));
    return;
  }

  // Partials y código/datos que cambian seguido: red primero.
  // Antes iban caché primero y la app instalada seguía mostrando
  // el pie/apoyo viejo aunque la web ya tuviera el nuevo.
  if (url.pathname.startsWith('/partials/') ||
      /\.(?:js|css|json|webmanifest)$/.test(url.pathname)) {
    event.respondWith(networkFirst(req));
    return;
  }

  // Resto (imágenes, fuentes, iconos): caché primero.
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req, { cache: 'no-cache' }).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
