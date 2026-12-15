// La prova della 3.1.0 è finita il 15/12/2026: la versione è passata in nuova/. Su un telefono che aveva la prova,
// questo file prende il posto del suo service worker, cancella le sue cache («prova-leggio-»), si toglie
// e ricarica le pagine aperte, che portano alla stessa sezione in nuova/.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('prova-leggio-')).map((k) => caches.delete(k))))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then((cs) => Promise.all(cs.map((c) => c.navigate(c.url).catch(() => {})))));
});
