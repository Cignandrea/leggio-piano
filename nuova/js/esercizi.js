/* esercizi.js — Esercizi: tutti gli esercizi assegnati finora, per argomento, da ripetere quando servono.
   Ogni voce dice il titolo, a che cosa serve in una riga, l'ultima volta che l'hai fatto e quanto dura; ogni argomento è una tavola.
   In cima, se ci sono, gli ultimi ripresi da qui: si torna a ciò che si stava ripassando.
   Un esercizio si apre e si suona come un blocco della sessione (prima del blocco, al leggio, pausa), fuori dalla sessione.
   Da chiuso l'elenco; da aperto l'elenco a sinistra e l'esercizio scelto a destra. */
import { st } from "./stato.js";
import { estMin, hasBeat } from "./blocchi.js";
import { giorniDi } from "./flusso.js";
import { h, metti } from "./dom.js";
import { sezioni } from "./oggi.js";
import { vistaPrima } from "./prima.js";
import { vistaMano } from "./blocco.js";

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const cap1 = t => { t = String(t || "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
const idArea = a => "area-" + a.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/-$/, "");
export const libreria = () => (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []);

/* I giorni in cui l'esercizio risulta fatto: dal diario (nella sessione o da qui) e da oggi. */
function giorni(e){
  const g = giorniDi(e.id), S = st.S;
  if (S.done[e.id] || S.done["lib:" + e.id] || (S.rep["lib:" + e.id] || []).some(x => x > 0)) g.add(S.day);
  return [...g].sort();
}
/* Ripreso da qui: dal diario (libero) e da oggi. */
function ripreso(e){
  let ultimo = null;
  (st.DIARIO || []).forEach(d => { if (d && d.giorno && (d.libero || []).includes(e.id) && (!ultimo || d.giorno > ultimo)) ultimo = d.giorno; });
  const S = st.S;
  if (S.done["lib:" + e.id] || (S.rep["lib:" + e.id] || []).some(x => x > 0)) ultimo = S.day;
  return ultimo;
}
const giorniFra = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);
export function quando(giorno){
  if (!giorno) return "mai fatto";
  const n = giorniFra(giorno, st.S.day);
  if (n <= 0) return "fatto oggi";
  if (n === 1) return "fatto ieri";
  if (n < 14) return `fatto ${n} giorni fa`;
  return "fatto il " + new Date(giorno + "T12:00:00").toLocaleDateString("it-IT", {day: "numeric", month: "short"});
}

function voce(e, scelto, inSessione){
  const g = giorni(e), ult = g.length ? g[g.length - 1] : null;
  return h("li", null, h("button", {type: "button", class: "c-voce voce-esercizio", "data-act": "lib", "data-id": e.id,
      "data-stato": scelto ? "tocca-a-te" : null, "aria-current": scelto ? "true" : null}, // in libreria nessuno aspetta: il peso di base
    h("span", {class: "c-voce__titolo"}, e.titolo),
    e.scopo ? h("span", {class: "c-voce__breve"}, e.scopo) : null,
    h("span", {class: "c-voce__meta"}, h("span", null, quando(ult)), inSessione ? h("span", null, "anche oggi") : null,
      h("span", {class: "c-dato", "data-certezza": "stimato"}, minuti(estMin(e))))));
}
function gruppo(titolo, id, riga, es, sel, oggi){
  return h("section", {class: "c-gruppo area gruppo-lungo", id, "aria-labelledby": id + "-t"},
    h("h2", {class: "c-gruppo__titolo", id: id + "-t"}, h("span", null, titolo), h("span", {class: "c-conteggio"}, String(es.length))),
    riga ? h("p", {class: "t-nota area__riga"}, riga) : null,
    h("ol", {class: "voci"}, es.map(e => voce(e, sel === e.id, oggi.has(e.id)))));
}

export function vistaEsercizi(sx, dx, largo){
  const L = libreria(), aree = (st.LIB && st.LIB.aree) || [], info = (st.LIB && st.LIB.aree_info) || {};
  const sel = st.LIB_SEL ? st.LIB_SEL._lib : null, oggi = new Set((st.PLAN ? st.PLAN.blocchi : []).map(b => b.id));
  const gruppi = aree.filter(a => L.some(e => e.area === a)).concat([...new Set(L.map(e => e.area))].filter(a => a && !aree.includes(a)));
  const recenti = L.map(e => [e, ripreso(e)]).filter(([, g]) => g && giorniFra(g, st.S.day) <= 14).sort((a, b) => (b[1] > a[1]) - (b[1] < a[1])).slice(0, 3).map(([e]) => e);
  metti(sx,
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo", id: "titolo", tabindex: "-1"}, "Esercizi"),
      L.length ? h("p", {class: "t-nota"}, `${L.length} esercizi in ${gruppi.length} argomenti · si suonano come quelli di Oggi`) : null),
    L.length ? null : h("div", {class: "c-vuoto"}, h("p", {class: "t-titolo-3"}, "Gli esercizi arrivano con la rete"),
      h("p", {class: "t-nota"}, "Apri il Leggio una volta in rete: poi restano anche senza.")),
    recenti.length ? gruppo("Ripresi di recente", "recenti", "", recenti, sel, oggi) : null,
    gruppi.map(a => { const I = info[a] || {}; return gruppo(a, idArea(a), I.serve ? cap1(I.serve) + (I.quando ? " " + cap1(I.quando) : "") : "", L.filter(e => e.area === a), sel, oggi); }),
    sezioni("esercizi"));
  if (!largo){ metti(dx); return; }
  if (st.LIB_SEL) hasBeat(st.LIB_SEL) ? vistaPrima(dx, {anteprima: true}) : vistaMano(dx, null, {anteprima: true});
  else metti(dx, h("div", {class: "c-vuoto vuoto-scelta"}, h("p", {class: "t-titolo-3"}, "Scegli un esercizio"),
    h("p", null, "Qui compaiono da dove parte la mano e come si fa; con «Inizia» lo suoni come un blocco della sessione.")));
}
