/* esercizi.js — la parte «Esercizi»: scegli tu che cosa suonare. I cinque tipi (Dita, Scale, Accordi, Basso e giri, Brani) si
   aprono sui loro esercizi; un esercizio a gradini ha la sua pagina, dal gradino più semplice. Accanto, ciò che è da ripassare e
   la porta del Percorso: le dodici tappe, e la pagina di ognuna.
   Un esercizio aperto da qui è quello intero della libreria (tutte le fasi e tutte le volte), non la versione breve della seduta. */
import { st } from "./stato.js";
import { h, metti, azione, testata, scheda, voce, elenco, dettaglio, porta, freccia, maiuscola } from "./dom.js";
import { durata } from "./blocco.js";
import { figura, tastieraMini, conNote } from "./figure.js";
import { giorniDi } from "./flusso.js";
import { nome, titolo, curva, daRipassare, tappaFatta } from "./piano.js";
import { vuota } from "./casa.js";
import { PIENO } from "./regola.js";
import { gruppiVisibili, gruppoDi, gradiniDi, lezioneDi, esercizio, inPercorso, tappe, tappaN, tappaDi, tappaDiAdesso } from "./percorso.js";

/* Una riga che apre un esercizio della libreria. */
const rigaLib = (e, breve) => voce({titolo: titolo(e), breve, meta: [durata(e), h("span", {"data-icona": "suona"})]}, {"data-act": "lib", "data-id": e.id, "data-chiave": e.id});
/* Un esercizio di un tipo: con più gradini apre la sua pagina, con uno solo si apre subito. */
function rigaGruppo(g){
  const G = gradiniDi(g), ids = G.flatMap(x => x.esercizi);
  if (ids.length === 1) return voce({titolo: curva(g.titolo), breve: curva(g.breve), meta: durata(esercizio(ids[0]))}, {"data-act": "lib", "data-id": ids[0]});
  return voce({titolo: curva(g.titolo), breve: curva(g.breve), meta: [G.length > 1 ? `${G.length} gradini` : `${ids.length} esercizi`, freccia()]}, {"data-act": "pagina", "data-id": "gruppo", "data-v": g.id});
}
export function vistaEsercizi(el){
  const T = gruppiVisibili();
  if (!T.length){ metti(el, testata("Esercizi", "Arrivano con la rete"), vuota()); return; }
  const R = daRipassare(), T0 = tappe(), N = T0.length;
  metti(el, testata("Esercizi", "Scegli tu che cosa suonare"),
    h("div", {class: "c-colonne"},
      scheda("Per tipo", h("div", {class: "c-elenco tipi"}, T.map(({t, es}) => dettaglio([tastieraMini(conNote(es.flatMap(g => gradiniDi(g).flatMap(x => x.esercizi)).map(esercizio))), h("span", null, h("b", null, t.nome), h("small", null, curva(t.quando).replace(/\.$/, "")))], {class: "con-figura"}, elenco(es.map(rigaGruppo)))))),
      h("div", {class: "pila"},
        inPercorso() ? null : porta(figura("passi", [Math.round(T0.filter(t => t.esercizi.every(id => !maiFatto(id))).length / N * 6), 6]), "Lezione per lezione", `Gli esercizi avuti finora, in ${N} tappe`, {"data-act": "pagina", "data-id": "percorso"}),
        R.length ? scheda("Da ripassare", elenco(R.slice(0, 5).map(x => voce({titolo: nome(x.b), breve: maiuscola(x.quando), meta: durata(x.b)}, {"data-act": "compito", "data-id": x.e.id}))),
          R.length > 5 ? h("p", {class: "t-nota"}, `Altri ${R.length - 5} aspettano: ne arriva uno al giorno nella seduta.`) : null)
          : scheda("Da ripassare", h("p", {class: "t-corpo"}, "Niente, per ora. Ciò che ti riesce torna qui dopo qualche giorno.")))));
}

/* ---------- Un esercizio coi suoi gradini ---------- */
const maiFatto = id => giorniDi(id).size === 0 && !st.S.done[id] && !st.S.done["lib:" + id];
let gruppo = null; export const scegliGruppo = id => { gruppo = id; };
export function vistaGruppo(el){
  const g = gruppoDi(gruppo); if (!g){ metti(el); return; }
  const G = gradiniDi(g), perc = inPercorso(), n0 = tappaDiAdesso(), nT = id => (tappaDi(id) || {n: 99}).n;
  // il gradino di adesso: col percorso quello della tappa; con le lezioni il primo con un esercizio mai fatto
  const k = perc ? G.findIndex(x => x.esercizi.some(id => nT(id) === n0)) : G.findIndex(x => x.esercizi.some(maiFatto));
  metti(el, testata(curva(g.titolo), curva(g.breve), {indietro: true}),
    h("ol", {class: "gradini"}, G.map((x, i) => { const lez = perc ? null : lezioneDi(x.esercizi);
      return h("li", {class: "c-scheda", "aria-current": i === k ? "step" : null},
        h("div", {class: "gradino"}, G.length > 1 ? h("p", {class: "etichetta"}, `Gradino ${x.n}`, i === k ? h("span", {class: "c-etichetta"}, "sei qui") : null, lez ? h("span", {class: "valore"}, `lezione ${lez}`) : null) : null, h("p", {class: "t-corpo"}, curva(x.testo))),
        elenco(x.esercizi.map(esercizio).filter(Boolean).map(e => rigaLib(e, null)))); })));
}

/* ---------- Il Percorso: le dodici tappe ---------- */
export function vistaPercorso(el){
  const T = tappe(), perc = inPercorso(), n0 = tappaDiAdesso();
  metti(el, testata(perc ? "Percorso" : "Lezione per lezione", perc ? `Sei alla tappa ${n0} di ${T.length}` : `${T.length} tappe, nell’ordine delle lezioni`, {indietro: true}),
    h("section", {class: "c-scheda", "aria-label": "Le tappe"}, h("ol", {class: "c-elenco tappe", role: "list"}, T.map(t => { const adesso = perc && t.n === n0;
      return h("li", null, h("button", {type: "button", class: "c-voce", "data-cede": "poco", "data-act": "pagina", "data-id": "tappa", "data-n": t.n, "aria-current": adesso ? "step" : null},
        h("span", {class: "tappa__n"}, String(t.n)), h("span", {class: "c-voce__titolo"}, t.titolo), h("span", {class: "c-voce__breve"}, t.breve),
        h("span", {class: "c-voce__meta"}, adesso ? "sei qui" : perc && t.n < n0 ? "passata" : perc ? null : `lezione ${t.lezione}`))); }))));
}

/* ---------- Una tappa ---------- */
let tappa = 0; export const scegliTappa = n => { tappa = n; };
export function vistaTappa(el){
  const T = tappaN(tappa) || tappaN(tappaDiAdesso()); if (!T){ metti(el); return; }
  const perc = inPercorso(), n0 = tappaDiAdesso(), N = tappe().length, f = perc && T.n === n0 ? tappaFatta() : null;
  metti(el, testata(T.titolo, `Tappa ${T.n} di ${N}${perc ? "" : `, dalla lezione ${T.lezione}`}`, {indietro: true}),
    h("div", {class: perc ? "c-colonne" : "una"},
      scheda(null, h("p", {class: "t-corpo"}, T.breve), elenco(T.esercizi.map(esercizio).filter(Boolean).map(e => rigaLib(e, e.scopo ? curva(e.scopo) : null)))),
      !perc ? null : T.n === n0 ? scheda("Sei qui", h("p", {class: "t-corpo"}, `Si passa alla dopo quando ogni esercizio ti è andato bene ${T.basta === 1 ? "una volta" : `in ${PIENO} giorni`}. Adesso ${f.n} su ${f.di}.`))
        : scheda(T.n < n0 ? "L’hai già passata" : "Più avanti", h("p", {class: "t-corpo"}, `Se ${T.n < n0 ? "torni" : "salti"} qui, da oggi la seduta ha gli esercizi della tappa ${T.n}.`), azione(`${T.n < n0 ? "Torna" : "Salta"} alla tappa ${T.n}`, "vai-tappa", "secondaria", {"data-n": T.n}))));
}
