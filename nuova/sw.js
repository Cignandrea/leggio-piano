// Service worker del Leggio nuovo (cartella nuova/): una copia per l'uso senza rete.
// Rete prima per la pagina e i dati (piano.json, esercizi.json), così le novità arrivano alla riapertura;
// cache prima per codice, stili e caratteri: codice e stili hanno la versione nell'indirizzo (?v=…),
// quindi una versione nuova non trova mai in cache il codice di quella prima.
// Il sito è condiviso con la vecchia app e con altre app: questo tocca solo le sue cache «nuova-leggio-»,
// perché la vecchia app cancella le cache «leggio-» che non sono sue.
const VERSION = '3.0.0-prova.2.1';
const CACHE = `nuova-leggio-${VERSION}`;
// versione: inizio (elenco scritto da strumenti/versione.py, mai a mano)
const ASSETS = ['./', './index.html', './app.css?v=3.0.0-prova.2.1', './kit/b.css?v=3.0.0-prova.2.1',
  './kit/base.css?v=3.0.0-prova.2.1', './fonts/b-literata-corsivo.woff2', './fonts/b-literata-tondo.woff2',
  './fonts/b-segni-forte.woff2', './fonts/b-segni.woff2', './js/app.js?v=3.0.0-prova.2.1',
  './js/blocchi.js?v=3.0.0-prova.2.1', './js/blocco.js?v=3.0.0-prova.2.1', './js/dati.js?v=3.0.0-prova.2.1',
  './js/diario.js?v=3.0.0-prova.2.1', './js/dom.js?v=3.0.0-prova.2.1', './js/flusso.js?v=3.0.0-prova.2.1',
  './js/leggio.js?v=3.0.0-prova.2.1', './js/motore.js?v=3.0.0-prova.2.1', './js/oggi.js?v=3.0.0-prova.2.1',
  './js/palco.js?v=3.0.0-prova.2.1', './js/pausa.js?v=3.0.0-prova.2.1', './js/prima.js?v=3.0.0-prova.2.1',
  './js/stato.js?v=3.0.0-prova.2.1', './js/suono.js?v=3.0.0-prova.2.1', './js/tastiera.js?v=3.0.0-prova.2.1',
  './js/teoria.js?v=3.0.0-prova.2.1', '../piano.json', '../esercizi.json', '../icons/favicon-64.png'];
// versione: fine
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
