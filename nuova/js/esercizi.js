/* esercizi.js — Esercizi (dalla 3.2.0): gli esercizi assegnati dal maestro, raggruppati per tipo (Dita, Scale, Accordi, Basso
   e giri, Brani) in 11 esercizi semplici, ognuno coi suoi gradini (percorso.json). Nella forma «Edizione» è un indice: il tipo
   col conteggio e quando farlo, poi una riga per esercizio, il nome, che cosa allena e quanti gradini.
   La pagina di un esercizio: il tipo, il nome, che cosa allena, i gradini numerati (quello da fare nel riquadro: il primo con
   un esercizio mai fatto), sotto ogni gradino gli esercizi della libreria, che si aprono e si suonano come un blocco della
   sessione (prima del blocco, al leggio, pausa), fuori dalla sessione; da lì si torna alla pagina dell'esercizio.
   Chi segue il percorso vede solo gli esercizi del percorso, senza i numeri delle lezioni. Da chiuso l'elenco; da aperto l'elenco a sinistra e l'esercizio
   scelto (o il primo) a destra. */
import { st, R } from "./stato.js";
import { estMin } from "./blocchi.js";
import { h, metti, azione, tondo, testoRiga, intere } from "./dom.js";
import { sezioni } from "./oggi.js";
import { cima } from "./blocco.js";
import { giorniDi } from "./flusso.js";
import { gruppiVisibili, gruppoDi, gradiniDi, lezioneDi, esercizio, inPercorso, tappaDi, tappaDiAdesso } from "./percorso.js";

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const primi = n => h("span", {class: "c-dato", "data-certezza": "stimato"}, h("span", {"aria-hidden": "true"}, n + "′"), h("span", {class: "sr"}, minuti(n)));
const gradiniConti = n => n === 1 ? "" : `${n} gradini`;
export const libreria = () => (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []);

/* Un esercizio è stato fatto almeno una volta: nel diario (sessione o Esercizi) o oggi. */
const maiFatto = id => giorniDi(id).size === 0 && !st.S.done[id] && !st.S.done["lib:" + id];

/* Una riga per esercizio: il nome e quanti gradini; che cosa si impara lo dice la sua pagina (contratto di Esercizi). */
function voceGruppo(g, scelto){
  const n = gradiniDi(g).length;
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce voce-gruppo", "data-act": "gruppo", "data-id": g.id,
      "aria-current": scelto ? "true" : null},
    testoRiga([h("span", {class: "c-voce__nome"}, g.titolo)], h("span", null, gradiniConti(n)))));
}
export function vistaEsercizi(sx, dx, largo){
  const G = gruppiVisibili(), n = G.reduce((a, x) => a + x.es.length, 0);
  const sel = largo ? (R.gruppo && gruppoDi(R.gruppo) ? R.gruppo : (G[0] && G[0].es[0].id)) : null;
  metti(sx,
    h("header", {class: "frontespizio c-verdetto"}, h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, "Esercizi"),
      n ? h("p", {class: "frontespizio__conti"}, `${n} esercizi in ${G.length} tipi`) : null),
    n ? null : h("div", {class: "c-vuoto"}, h("p", {class: "t-titolo-3"}, "Gli esercizi arrivano con la rete"),
      h("p", {class: "t-nota"}, "Apri il Leggio una volta in rete: poi restano anche senza.")),
    G.map(({t, es}) => h("section", {class: "c-gruppo area", id: "tipo-" + t.id, "aria-labelledby": "tipo-" + t.id + "-t"},
      h("h2", {class: "c-gruppo__titolo", id: "tipo-" + t.id + "-t"}, h("span", null, t.nome), h("span", {class: "c-conteggio"}, String(es.length))),
      t.quando ? h("p", {class: "t-nota tipo__quando"}, t.quando) : null,
      h("ol", {class: "voci indice"}, es.map(g => voceGruppo(g, sel === g.id))))),
    sezioni("esercizi"));
  if (!largo){ metti(dx); return; }
  if (sel) vistaGruppo(dx, sel, {largo: true}); else metti(dx);
}

/* ---------- Un esercizio coi suoi gradini ---------- */
function rigaLib(e, oggi){
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce voce-esercizio", "data-act": "lib", "data-id": e.id, "data-da": "gruppo"},
    testoRiga(intere(e.titolo), oggi.has(e.id) ? h("span", null, "oggi") : primi(estMin(e)))));
}
/* o.largo: da aperto, a destra di Esercizi (senza ritorno). */
export function vistaGruppo(el, id, o = {}){
  if (!el) return;
  const g = gruppoDi(id); if (!g){ metti(el); return; }
  const G = gradiniDi(g), oggi = new Set((st.PLAN ? st.PLAN.blocchi : []).map(b => b.id));
  // il gradino di adesso: col percorso quello della tappa di adesso (i gradini delle tappe passate sono fatti); con le lezioni il
  // primo con un esercizio mai fatto
  const perc = inPercorso(), n0 = perc ? tappaDiAdesso() : 0, nT = id => (tappaDi(id) || {n: 99}).n;
  const k = perc ? G.findIndex(x => x.esercizi.some(id => nT(id) === n0)) : G.findIndex(x => x.esercizi.some(maiFatto)), tit = o.largo ? "titolo-gruppo" : "titolo";
  metti(el,
    o.largo ? null : cima(azione("Esercizi", "esercizi", "secondaria", {class: "c-azione indietro", "aria-label": "Torna a Esercizi"})),
    h("header", {class: "testa c-verdetto"},
      h("p", {class: "t-nota"}, [g.tipo.nome, gradiniConti(G.length)].filter(Boolean).join(" · ")),
      h(o.largo ? "h2" : "h1", {class: "t-titolo-2", id: tit, tabindex: "-1"}, g.titolo),
      h("p", {class: "t-corpo"}, g.breve)),
    h("ol", {class: "gradini", "aria-label": "I gradini"}, G.map((x, i) => {
      const fatto = perc ? x.esercizi.every(id => nT(id) < n0) : !x.esercizi.some(maiFatto), adesso = i === k, lez = perc ? null : lezioneDi(x.esercizi);
      return h("li", {class: "gradino", "data-stato": adesso ? "tocca-a-te" : fatto ? "chiuso" : "in-attesa", "aria-current": adesso ? "step" : null},
        h("div", {class: "gradino__testa"}, G.length > 1 ? tondo(x.n, adesso ? "adesso" : fatto ? "fatto" : "attesa", {"aria-hidden": "true"}) : null,
          h("p", {class: "gradino__testo"}, G.length > 1 ? h("span", {class: "sr"}, `Gradino ${x.n}: `) : null, x.testo),
          lez ? h("span", {class: "gradino__lez"}, `lez. ${lez}`) : null),
        h("ol", {class: "voci indice"}, x.esercizi.map(esercizio).filter(Boolean).map(e => rigaLib(e, oggi))));
    })),
    G.length > 1 && !perc ? h("p", {class: "t-nota"}, "Si passa al gradino dopo quando questo riesce tre volte di fila; il riquadro segna il primo con un esercizio mai fatto.") : null,
    o.largo ? null : sezioni("esercizi"));
}
