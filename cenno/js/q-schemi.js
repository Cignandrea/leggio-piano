/* q-schemi.js — la raccolta degli Schemi e la pagina di uno schema. I disegni sono dei motori di ../pattern/ (schemi.js li monta). */
import { h, metti, azione, testata, scheda, voce, elenco, freccia } from "./dom.js";
import { paragrafo } from "./q-dati.js";
import * as SC from "./schemi.js";
import { rigaPar } from "./q-casa.js";
import { vista } from "./q-pagine.js";

/* Le miniature sono dei disegni comuni (PG.pittogramma): se non sono ancora arrivate si lascia il posto, e si riempie. */
function miniatura(tipo){
  const el = h("span", {class: "q-mini", "aria-hidden": "true"}), metti = () => el.replaceChildren(window.PG.pittogramma(tipo));
  if (window.PG) metti(); else SC.pronto().then(metti, () => {}); return el;
}
vista(/^schemi$/, el => {
  const testa = sotto => testata("Schemi", sotto, {indietro: true});
  if (!SC.caricate()) return metti(el, testa("Senza rete"), h("section", {class: "c-vuoto"}, h("h2", {class: "t-titolo-2"}, "Gli Schemi non sono arrivati"),
    h("p", {id: "q-schemi-esito", role: "status"}, "La prima volta serve la rete; poi si aprono anche senza."), azione("Riprova", "riprova-schemi", "primaria")));
  metti(el, testa("Da toccare e ascoltare"), h("div", {class: "q-raccolta"}, SC.gruppi().map(g => [g, SC.tavole().filter(t => t.gruppo === g.id)]).filter(([, T]) => T.length).map(([g, T]) =>
    scheda(g.titolo, elenco(T.map(t => voce({prima: miniatura(t.disegno), titolo: t.titolo, breve: t.serve, meta: freccia()}, {"data-act": "vai", "data-vista": "schema-" + t.id})), {class: "c-elenco con-figura"})))));
}, {titolo: () => "Schemi · Quaderno"});

vista(/^schema-[a-z0-9-]+$/, (el, v) => {
  const t = SC.tavola(v.slice(7)), dove = SC.paragrafiDi(t).map(paragrafo).filter(Boolean);
  metti(el, testata(t.titolo, t.serve, {indietro: true}), h("div", {class: "c-colonne"},
    h("section", {class: "c-scheda", "aria-label": "Lo schema"}, SC.inFigura(t, undefined, {vista: true})),
    h("div", {class: "pila"}, t.tastiera ? scheda("Alla tastiera", h("p", null, SC.ricco(t.tastiera))) : null,
      dove.length ? scheda("Dove si spiega", elenco(dove.map(w => rigaPar(w, "argomenti")))) : null)));
}, {titolo: v => (SC.tavola(v.slice(7)) || {}).titolo + " · Quaderno"});
