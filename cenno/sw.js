// Service worker della prova «Cenno» (cartella cenno/): una copia per l'uso senza rete.
// Rete prima per le pagine e i dati (piano.json, esercizi.json, pattern.json, il quaderno cifrato), così le novità arrivano alla riapertura;
// cache prima per codice, stili e caratteri: codice e stili hanno la versione nell'indirizzo (?v=…),
// quindi una versione nuova non trova mai in cache il codice di quella prima.
// Vive accanto all'app in uso, sulla stessa origine: il suo scope è solo cenno/ e le sue cache cominciano con «cenno-leggio-».
// Non legge né cancella quelle degli altri («nuova-leggio-», «leggio-», «prova-leggio-»), e il loro nome non cancella le sue.
const VERSION = '4.0.0-prova.2';
const CACHE = `cenno-leggio-${VERSION}`;
// versione: inizio (elenco scritto da strumenti/versione.py, mai a mano)
const ASSETS = ['./', './index.html', './quaderno.html', './app.css?v=4.0.0-prova.2',
  './kit/cenno.css?v=4.0.0-prova.2', './q-carta.css?v=4.0.0-prova.2', './quaderno.css?v=4.0.0-prova.2',
  './schemi.css?v=4.0.0-prova.2', './tema.css?v=4.0.0-prova.2', './fonts/atkinson-corsivo.woff2',
  './fonts/atkinson-tondo.woff2', './fonts/b-literata-carta-corsivo-400.woff2',
  './fonts/b-literata-carta-corsivo-700.woff2', './fonts/b-literata-carta-tondo-400.woff2',
  './fonts/b-literata-carta-tondo-700.woff2', './fonts/b-segni-forte.woff2', './fonts/b-segni.woff2',
  './tema.js?v=4.0.0-prova.2', './kit/cenno.js?v=4.0.0-prova.2', './js/app.js?v=4.0.0-prova.2',
  './js/armonia.js?v=4.0.0-prova.2', './js/blocchi.js?v=4.0.0-prova.2', './js/blocco.js?v=4.0.0-prova.2',
  './js/casa.js?v=4.0.0-prova.2', './js/compiti.js?v=4.0.0-prova.2', './js/dati.js?v=4.0.0-prova.2',
  './js/diario.js?v=4.0.0-prova.2', './js/dom.js?v=4.0.0-prova.2', './js/esercizi.js?v=4.0.0-prova.2',
  './js/esito.js?v=4.0.0-prova.2', './js/figure.js?v=4.0.0-prova.2', './js/flusso.js?v=4.0.0-prova.2',
  './js/impostazioni.js?v=4.0.0-prova.2', './js/leggio.js?v=4.0.0-prova.2', './js/motore.js?v=4.0.0-prova.2',
  './js/pagine.js?v=4.0.0-prova.2', './js/palco.js?v=4.0.0-prova.2', './js/pausa.js?v=4.0.0-prova.2',
  './js/percorso.js?v=4.0.0-prova.2', './js/piano.js?v=4.0.0-prova.2', './js/prima.js?v=4.0.0-prova.2',
  './js/q-casa.js?v=4.0.0-prova.2', './js/q-cerca.js?v=4.0.0-prova.2', './js/q-dati.js?v=4.0.0-prova.2',
  './js/q-figure.js?v=4.0.0-prova.2', './js/q-lettura.js?v=4.0.0-prova.2', './js/q-lezione.js?v=4.0.0-prova.2',
  './js/q-pagine.js?v=4.0.0-prova.2', './js/q-schemi.js?v=4.0.0-prova.2', './js/q-stampa.js?v=4.0.0-prova.2',
  './js/q-testo.js?v=4.0.0-prova.2', './js/q-via.js?v=4.0.0-prova.2', './js/quaderno.js?v=4.0.0-prova.2',
  './js/regola.js?v=4.0.0-prova.2', './js/schemi.js?v=4.0.0-prova.2', './js/stato.js?v=4.0.0-prova.2',
  './js/suona.js?v=4.0.0-prova.2', './js/suono.js?v=4.0.0-prova.2', './js/tastiera.js?v=4.0.0-prova.2',
  './js/teoria.js?v=4.0.0-prova.2', './js/zero-dati.js?v=4.0.0-prova.2', './js/zero-viste.js?v=4.0.0-prova.2',
  './js/zero.js?v=4.0.0-prova.2', '../vendor/marked.min.js?v=4.0.0-prova.2',
  '../vendor/purify.min.js?v=4.0.0-prova.2', '../vendor/abcjs-basic-min.js?v=4.0.0-prova.2',
  '../pattern/nucleo.js?v=4.0.0-prova.2', '../pattern/grafico.js?v=4.0.0-prova.2',
  '../pattern/motori/accordi-tonalita.js?v=4.0.0-prova.2', '../pattern/motori/circolo.js?v=4.0.0-prova.2',
  '../pattern/motori/esercizi.js?v=4.0.0-prova.2', '../pattern/motori/forma-canzone.js?v=4.0.0-prova.2',
  '../pattern/motori/giri.js?v=4.0.0-prova.2', '../pattern/motori/intervalli.js?v=4.0.0-prova.2',
  '../pattern/motori/rigo.js?v=4.0.0-prova.2', '../pattern/motori/rivolto-vicino.js?v=4.0.0-prova.2',
  '../pattern/motori/scale-dita.js?v=4.0.0-prova.2', '../pattern/motori/tempo.js?v=4.0.0-prova.2',
  '../pattern/motori/triadi-rivolti.js?v=4.0.0-prova.2', '../piano.json', '../esercizi.json', '../percorso.json',
  '../pattern.json', '../quaderno.cifrato.json', './manifest.webmanifest', './icone/favicon-64.png',
  './icone/apple-touch-icon.png', './icone/icon-192.png'];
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
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cenno-leggio-') && k !== CACHE).map((k) => caches.delete(k))))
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
    if (res.ok && (url.pathname.includes('/cenno/') || url.searchParams.has('v'))) { const copy = res.clone(); e.waitUntil(c.put(req, copy)); }
    return res;
  }))));
});
