/* esercizi.js — Esercizi: tutti gli esercizi assegnati finora, per argomento, da ripetere quando servono. Nella forma «Edizione»
   è un indice: l'argomento in corsivo col conteggio, poi una riga per esercizio, il nome e quanto dura («in Oggi» se è anche
   nella sessione); a che cosa serve si legge nella Scheda. In cima, se ci sono, gli ultimi ripresi da qui; in fondo, dietro
   un tocco, a che cosa serve ogni argomento e quando suonarlo (aree_info, che la 3.0.0 scriveva sotto ogni argomento).
   Un esercizio si apre e si suona come un blocco della sessione (prima del blocco, al leggio, pausa), fuori dalla sessione.
   Da chiuso l'elenco; da aperto l'elenco a sinistra e l'esercizio scelto a destra. */
import { st } from "./stato.js";
import { estMin, hasBeat } from "./blocchi.js";
import { h, metti, testoRiga, intere } from "./dom.js";
import { sezioni } from "./oggi.js";
import { vistaPrima } from "./prima.js";
import { vistaMano } from "./blocco.js";

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const idArea = a => "area-" + a.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-").replace(/-$/, "");
export const libreria = () => (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []);

/* Ripreso da qui: dal diario (libero) e da oggi. */
function ripreso(e){
  let ultimo = null;
  (st.DIARIO || []).forEach(d => { if (d && d.giorno && (d.libero || []).includes(e.id) && (!ultimo || d.giorno > ultimo)) ultimo = d.giorno; });
  const S = st.S;
  if (S.done["lib:" + e.id] || (S.rep["lib:" + e.id] || []).some(x => x > 0)) ultimo = S.day;
  return ultimo;
}
const giorniFra = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5);

/* «≈ 4′», come nell'indice di Oggi (lo stesso numero); il lettore di schermo sente «4 minuti». */
const primi = n => h("span", {class: "c-dato", "data-certezza": "stimato"}, h("span", {"aria-hidden": "true"}, n + "′"), h("span", {class: "sr"}, minuti(n)));
function voce(e, scelto, inSessione){
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce voce-esercizio", "data-act": "lib", "data-id": e.id,
      "data-stato": scelto ? "tocca-a-te" : null, "aria-current": scelto ? "true" : null}, // in libreria nessuno aspetta: il peso di base
    testoRiga(intere(e.titolo), inSessione ? h("span", null, "in Oggi") : primi(estMin(e)))));
}
/* A che cosa serve ogni argomento e quando: le stesse frasi della 3.0.0, una voce per argomento, dietro un tocco. */
const cap1 = t => String(t || "").replace(/^\p{Ll}/u, c => c.toUpperCase());
function areeInfo(gruppi){
  const I = (st.LIB && st.LIB.aree_info) || {}, voci = gruppi.filter(a => I[a] && (I[a].serve || I[a].quando));
  if (!voci.length) return null;
  return h("details", {class: "c-dettaglio aree-info"}, h("summary", null, "A che cosa serve ogni argomento"),
    h("dl", {class: "sezioni-spiega"}, voci.map(a => h("div", null, h("dt", null, a),
      h("dd", null, [I[a].serve ? cap1(I[a].serve) : null, I[a].quando ? cap1(I[a].quando) : null].filter(Boolean).join(" "))))));
}
function gruppo(titolo, id, es, sel, oggi){
  return h("section", {class: "c-gruppo area", id, "aria-labelledby": id + "-t"},
    h("h2", {class: "c-gruppo__titolo", id: id + "-t"}, h("span", null, titolo), h("span", {class: "c-conteggio"}, String(es.length))),
    h("ol", {class: "voci indice"}, es.map(e => voce(e, sel === e.id, oggi.has(e.id)))));
}

export function vistaEsercizi(sx, dx, largo){
  const L = libreria(), aree = (st.LIB && st.LIB.aree) || [];
  const sel = st.LIB_SEL ? st.LIB_SEL._lib : null, oggi = new Set((st.PLAN ? st.PLAN.blocchi : []).map(b => b.id));
  const gruppi = aree.filter(a => L.some(e => e.area === a)).concat([...new Set(L.map(e => e.area))].filter(a => a && !aree.includes(a)));
  const recenti = L.map(e => [e, ripreso(e)]).filter(([, g]) => g && giorniFra(g, st.S.day) <= 14).sort((a, b) => (b[1] > a[1]) - (b[1] < a[1])).slice(0, 3).map(([e]) => e);
  metti(sx,
    h("header", {class: "frontespizio c-verdetto"}, h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, "Esercizi"),
      L.length ? h("p", {class: "frontespizio__conti"}, `${L.length} esercizi in ${gruppi.length} argomenti`) : null),
    L.length ? null : h("div", {class: "c-vuoto"}, h("p", {class: "t-titolo-3"}, "Gli esercizi arrivano con la rete"),
      h("p", {class: "t-nota"}, "Apri il Leggio una volta in rete: poi restano anche senza.")),
    recenti.length ? gruppo("Ripresi di recente", "recenti", recenti, sel, oggi) : null,
    gruppi.map(a => gruppo(a, idArea(a), L.filter(e => e.area === a), sel, oggi)),
    areeInfo(gruppi),
    sezioni("esercizi"));
  if (!largo){ metti(dx); return; }
  if (st.LIB_SEL) hasBeat(st.LIB_SEL) ? vistaPrima(dx, {anteprima: true}) : vistaMano(dx, null, {anteprima: true});
  else metti(dx, h("div", {class: "c-vuoto vuoto-scelta"}, h("p", {class: "t-titolo-3"}, "Scegli un esercizio")));
}
