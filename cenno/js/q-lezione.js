/* q-lezione.js — la pagina di una lezione (il riassunto per ripassare, i suoi paragrafi, i compiti di allora) e il glossario. */
import { h, metti, testata, scheda, elenco, dettaglio, conta, intere, annuncia } from "./dom.js";
import { Q, str, arr, capitolo, paragrafi, paragrafiDellArgomento, compitoFatto, cambiaSpunta, dLunga } from "./q-dati.js";
import { md } from "./q-testo.js";
import { nomePar, nomeLezione, breve, daRiprendere, lezioneVista } from "./q-via.js";
import { rigaPar } from "./q-casa.js";
import { vista } from "./q-pagine.js";

/* I compiti di quella lezione: le spunte restano su questo telefono, le stesse dell'app in uso (leggio-spunte). */
const quanti = l => `${arr(l.compiti).filter((c, i) => compitoFatto(l, i)).length} di ${arr(l.compiti).length}`;
function compiti(l){
  if (!arr(l.compiti).length) return null;
  return dettaglio([h("span", null, "I compiti di allora"), h("span", {class: "valore", "data-quanti": l._n}, quanti(l))], null,
    h("ul", {class: "domande"}, arr(l.compiti).map((c, i) => { const id = `q-c-${l._n}-${i}`;
      const come = [Number(c.metronomo) > 0 ? "metronomo a " + Number(c.metronomo) : "", str(c.pagina) ? "pagina " + str(c.pagina) : "", str(c.battute) ? "battute " + str(c.battute) : ""].filter(Boolean).join(", ");
      return h("li", {class: "domanda"}, h("input", {type: "checkbox", id, "data-cap": l._n, "data-i": i, checked: compitoFatto(l, i), disabled: !!c.fatto}), h("label", {for: id}, h("b", null, str(c.testo))), come ? h("p", {class: "t-nota"}, come) : null); })));
}
document.addEventListener("change", e => {
  const t = e.target; if (!t.matches("input[data-cap]")) return; const l = capitolo(+t.dataset.cap), i = +t.dataset.i;
  if (!cambiaSpunta(l, i)){ t.checked = !t.checked; annuncia("Questa spunta non si salva su questo telefono"); return; }
  document.querySelector(`[data-quanti="${l._n}"]`).textContent = quanti(l);
});

vista(/^cap-\d+$/, (el, v) => {
  const l = capitolo(+v.slice(4)), sez = paragrafi().filter(w => w.l === l), r = daRiprendere(), testi = arr(l.riassunto);
  const altro = [l.cornice ? dettaglio("Introduzione", null, md(l.cornice)) : null, compiti(l),
    l.note || l.fonte ? dettaglio("Note", null, l.note ? md(l.note) : null, l.fonte ? md(l.fonte) : null) : null].filter(Boolean);
  metti(el, testata(intere(nomeLezione(l)), `Lezione ${l._n}, ${dLunga(l.data)}`, {indietro: true}),
    h("div", {class: "c-colonne q-lezione"},
      testi.length ? scheda("Riassunto", testi.map(x => dettaglio(str(x.titolo), null, md(x.md)))) : null,
      scheda("Paragrafi", elenco(sez.map(w => rigaPar(w, "lezioni")))),
      altro.length ? h("section", {class: "c-scheda q-altro", "aria-label": "Il resto della lezione"}, altro) : null));
  if (r) el.querySelector(`[data-vista="${r.vista}"]`)?.setAttribute("aria-current", "true");
  lezioneVista(l);
}, {titolo: v => `Lezione ${v.slice(4)} · Quaderno`});

/* Il glossario: ogni parola con che cosa vuol dire e dove si spiega. In cima le lettere, per saltare a quella giusta. */
const lettera = a => (str(a.titolo).normalize("NFD")[0] || "#").toUpperCase();
vista(/^indice$/, el => {
  const L = new Map(); [...Q.argomenti].sort((a, b) => str(a.titolo).localeCompare(str(b.titolo), "it", {sensitivity: "base"})).forEach(a => { const x = lettera(a); if (!L.has(x)) L.set(x, []); L.get(x).push(a); });
  const id = x => "q-lettera-" + x.charCodeAt(0);
  metti(el, testata("Glossario", conta(Q.argomenti.length, "parola", "parole"), {indietro: true}),
    h("nav", {class: "c-filtri q-lettere", "aria-label": "Le lettere"}, [...L.keys()].map(x => h("button", {type: "button", class: "c-filtro", "data-act": "punto", "data-punto": id(x), "aria-label": "Lettera " + x}, x))),
    h("div", {class: "q-glossario"}, [...L].map(([x, voci]) => h("section", {class: "c-scheda", "aria-labelledby": id(x)}, h("h2", {class: "t-titolo-2", id: id(x), tabindex: "-1"}, x),
      voci.map(a => { const w = paragrafiDellArgomento(a._id); return h("div", {class: "q-parola"}, h("h3", {class: "t-titolo-3"}, str(a.titolo)), a.definizione ? h("p", null, str(a.definizione)) : null,
        w.length ? h("p", {class: "t-nota q-dove"}, "In: ", w.map((x, i) => [i ? ", " : null, h("a", {class: "q-ref", href: "quaderno.html#par-" + x.num, "data-act": "vai", "data-vista": "par-" + x.num}, breve(nomePar(x)))])) : null); })))));
}, {titolo: () => "Glossario · Quaderno"});
