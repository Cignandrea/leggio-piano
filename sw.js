// Service worker della radice del Leggio.
// Dalla 3.0.0 l'app vive in nuova/, con il suo service worker (nuova/sw.js). Alla radice restano tre pagine che portano lì
// (index, quaderno, pattern): l'icona sul telefono e i link salvati aprono ancora questi indirizzi, e devono rispondere
// anche senza rete. Questo service worker tiene solo quelle pagine, il manifest e le icone; tutto il resto non passa di qui.
// All'avvio cancella le copie della vecchia app (le cache «leggio-» che non sono la sua). L'origine cignandrea.github.io è
// condivisa con altre app dell'account: le loro cache, e le «nuova-leggio-» della nuova app, restano dove sono.
// Lo registrano le pagine della nuova app (nuova/js/app.js e nuova/js/quaderno.js), perché quelle della radice ripartono subito.
// porta-2 (3.1.0, 15/12/2026): le icone «pf» di Edizione, con indirizzi nuovi; cancella anche le cache della prova finita («prova-leggio-»).
const VERSION = 'porta-2';
const CACHE = `leggio-${VERSION}`;
const ASSETS = ['./index.html', './quaderno.html', './pattern.html', './manifest.webmanifest',
  './icons/pf-favicon-64.png', './icons/pf-icon-192.png', './icons/pf-icon-512.png', './icons/pf-icon-maskable-512.png', './icons/pf-apple-touch-icon.png'];
const nuovo = (u) => new Request(u, { cache: 'reload' });   // salta la cache HTTP del browser
const BASE = new URL('./', self.location.href).pathname;      // la cartella di questo file: la radice del Leggio
const MIEI = new Set(ASSETS.map((u) => new URL(u, self.location.href).pathname));

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map(nuovo))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => (k.startsWith('leggio-') && k !== CACHE) || k.startsWith('prova-leggio-')).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname === BASE ? BASE + 'index.html' : url.pathname;
  if (!MIEI.has(p)) return;   // la nuova app, i dati e ogni altra cosa: li serve la rete, o il service worker di nuova/
  const key = url.origin + p; // la chiave di cache ignora #… e ?…
  if (p.endsWith('.html')) {
    // le pagine prima dalla rete, così un cambio arriva alla riapertura; senza rete, la copia
    e.respondWith(fetch(key, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
      return res;
    }).catch(() => caches.open(CACHE).then((c) => c.match(key)).then((r) => r || Response.error())));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((r) => r || fetch(req)));
});
