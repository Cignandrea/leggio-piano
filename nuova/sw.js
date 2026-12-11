// Service worker del Leggio nuovo (cartella nuova/): una copia per l'uso senza rete.
// Rete prima per la pagina e i dati (piano.json, esercizi.json), così le novità arrivano alla riapertura;
// cache prima per codice, stili e caratteri, che cambiano solo con la versione.
// Il sito è condiviso con la vecchia app e con altre app: questo tocca solo le sue cache «nuova-leggio-»,
// perché la vecchia app cancella le cache «leggio-» che non sono sue.
const VERSION = '3.0.0-prova.2';
const CACHE = `nuova-leggio-${VERSION}`;
const ASSETS = ['./', './index.html', './app.css', './kit/base.css', './kit/b.css',
  './fonts/b-literata-tondo.woff2', './fonts/b-literata-corsivo.woff2', './fonts/b-segni.woff2', './fonts/b-segni-forte.woff2',
  './js/app.js', './js/stato.js', './js/dati.js', './js/diario.js', './js/teoria.js', './js/blocchi.js', './js/suono.js',
  './js/tastiera.js', './js/motore.js', './js/dom.js', './js/palco.js', './js/blocco.js', './js/oggi.js',
  './js/flusso.js', './js/leggio.js', './js/prima.js', './js/pausa.js',
  '../piano.json', '../esercizi.json', '../icons/favicon-64.png'];
const nuovo = (u) => new Request(u, { cache: 'reload' });   // salta la cache HTTP del browser

async function curaCache() {
  const c = await caches.open(CACHE);
  const ci = new Set((await c.keys()).map((r) => r.url));
  const manca = ASSETS.map((u) => new URL(u, self.registration.scope).href).filter((u) => !ci.has(u));
  await Promise.all(manca.map((u) => c.add(nuovo(u)).catch(() => {})));
}
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map(nuovo))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('nuova-leggio-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname;
  const pagina = req.mode === 'navigate';
  const fresco = pagina || p.endsWith('/') || p.endsWith('.html') || p.endsWith('.json');
  if (fresco) {
    const key = url.origin + (p.endsWith('/') ? p + 'index.html' : p);
    const rete = pagina ? fetch(key, { cache: 'no-cache' }) : fetch(req);
    e.respondWith(rete.then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
      return res;
    }).catch(() => caches.open(CACHE).then((c) => c.match(key).then((r) => r || (pagina ? c.match(new URL('./index.html', self.registration.scope).href) : null)))
      .then((r) => r || Response.error())));
    if (pagina) e.waitUntil(rete.then(curaCache, () => {}));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((r) => r || fetch(req).then((res) => {
    if (res.ok && url.pathname.includes('/nuova/')) { const copy = res.clone(); e.waitUntil(c.put(req, copy)); }
    return res;
  }))));
});
