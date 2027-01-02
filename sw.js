/* Service worker de la web parroquial: permite instalarla como app y consultarla sin conexión.
   Estrategia: páginas, datos, estilos y scripts -> primero la red (siempre lo último) y, si no hay conexión, la copia guardada.
   Imágenes y fuentes -> primero la copia guardada. Cambia VERSION para forzar una limpieza de la caché. */
const VERSION = 'v20-2027-01-02';
const CACHE = 'parroquia-' + VERSION;
const BASICOS = [
  './', 'index.html', 'horarios.html', 'avisos.html', 'calendario.html', 'oracion.html', 'pastoral.html',
  'cofradias.html', 'historia.html', 'galeria.html', 'contacto.html', 'donativos.html', 'politica.html', '404.html',
  'assets/css/estilo.css', 'assets/js/app.js', 
  'assets/fonts/eb-garamond-latin-wght-normal.woff2', 'assets/fonts/eb-garamond-latin-wght-italic.woff2',
  'assets/fonts/source-serif-4-latin-wght-normal.woff2', 'assets/fonts/source-serif-4-latin-wght-italic.woff2',
  'datos/textos.json', 'datos/parroquia.json', 'datos/horarios.json', 'datos/avisos.json', 'datos/calendario.json',
  'datos/rosario.json', 'datos/latin.json', 'datos/novenas.json', 'datos/misa.json', 'datos/viacrucis.json', 'datos/confesion.json', 'datos/oraciones.json', 'datos/callosa.json', 'datos/historia.json', 'datos/cofradias.json', 'datos/patrimonio.json', 'datos/difuntos.json', 'datos/liturgia.json', 'datos/jornadas.json', 'datos/fiestas.json', 'datos/pastoral.json', 'datos/intenciones.json', 'datos/oficio.json', 'datos/navidad.json',
  'imagenes/escudo-hq.webp', 'imagenes/hero-cristo.webp', 'imagenes/app/icono-192.png', 'manifest.webmanifest'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASICOS.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('parroquia-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const estatico = /\.(?:webp|png|jpe?g|svg|ico|woff2)$/i.test(url.pathname);
  if (estatico){
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { if (res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); } return res; })));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
