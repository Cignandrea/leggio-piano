/* blocco.js — i pezzi di un blocco che si leggono: «Come si fa», il testo con gli elenchi numerati e le domande in colonna,
   le fasi, il ritorno; e la schermata dei blocchi da leggere (senza metronomo): il numero, il titolo, il compito con le domande
   una per riga, «Occhio» una volta, lo strumento, «Fatto» (il solo rosso). Da aperto il testo sta a sinistra; lo strumento,
   l'«Occhio» e «Fatto» a destra. Nella forma «Edizione»: niente riquadri, l'avvertenza fra parentesi quadre come le note dell'editore. */
import { st, R } from "./stato.js";
import { curBlock, fasiOf, phaseNow, targetOf, countOf, isQuiz, isGiro, isMetro, estMin } from "./blocchi.js";
import { inEsercizio, numero } from "./flusso.js";
import { h, azione, metti, tondo, testoRiga, intere } from "./dom.js";
import { lettera, romano } from "./segni.js";
import { palco, aggiornaPalco, filaEl, tempoEl } from "./palco.js";
import { nelEsercizio } from "./schemi.js";

const volteDi = N => N === 1 ? "volta" : "volte";
/* La testatina in cima alle schermate di un blocco: «Oggi» (o «Esercizi») a sinistra, a destra quanto dura. */
export const cima = (...kids) => h("div", {class: "cima"}, ...kids);
/* Quanto dura un blocco, stimato («≈ 2 minuti»): lo stesso numero in Oggi, nella Scheda e in Esercizi. */
export const durataTesto = b => estMin(b) === 1 ? "1 minuto" : `${estMin(b)} minuti`;
export const durata = (b, id) => h("span", {class: "c-dato", "data-certezza": "stimato", id}, durataTesto(b));
/* Il numero del blocco nel riquadro (fuori dalla sessione, da Esercizi, non c'è), il titolo e lo scopo. */
export function titoloBlocco(b, id, o = {}){
  return h("header", {class: "titolo-brano c-verdetto" + (o.cls ? " " + o.cls : "")},
    inEsercizio() ? null : tondo(romano(numero(b)), "adesso", {class: "tondo tondo--grande", "aria-hidden": "true"}),
    h("div", {class: "titolo-brano__testo"}, h(o.tag || "h2", {class: o.titolo || "t-titolo-2", id, tabindex: "-1"}, intere(b.titolo)),
      b.scopo && !o.senzaScopo ? h("p", {class: "t-corpo"}, b.scopo) : null));
}

/* L'avviso è un'avvertenza vera («Attenzione:»), fra parentesi quadre come una nota dell'editore; le soluzioni («Soluzioni: …»)
   si scoprono a richiesta, perché il testo dell'esercizio chiede di controllarle solo dopo aver risposto. */
function avvisoEl(t){
  const m = /^\s*soluzion[ei]\s*:\s*/i.exec(t);
  if (m) return h("details", {class: "c-dettaglio soluzioni"}, h("summary", null, "Soluzioni"), h("p", {class: "t-corpo"}, t.slice(m[0].length)));
  return h("p", {class: "avvertenza"}, "[", h("span", {class: "avvertenza__parola"}, "Attenzione:"), " ", t, "]");
}
/* «Lezione 4 · §4.7»: il paragrafo citato si apre nel quaderno. */
export function rifEl(t){
  const out = []; let i = 0;
  for (const m of String(t).matchAll(/§(\d+\.\d+)/g)){
    const tra = t.slice(i, m.index);
    /* tra due rimandi la virgola non serve: ogni rimando ha già il suo spazio da toccare */
    out.push(i && /^\s*,\s*$/.test(tra) ? "" : tra, h("a", {class: "rimando", href: "quaderno.html#par-" + m[1], "aria-label": "Apri il " + m[0] + " nel quaderno"}, m[0])); i = m.index + m[0].length;
  }
  out.push(t.slice(i));
  return h("p", {class: "t-nota rif"}, out.filter(x => x !== ""));
}
const occhioEl = t => h("p", {class: "t-corpo occhio"}, h("strong", null, "Occhio: "), t);

/* ---------- Come si fa ----------
   Dietro un tocco (la riga sottolineata), chiuso anche da aperto: il contratto della scheda lo vuole «dietro» (dal 15/12/2026;
   prima, da aperto, partiva aperto a fianco della tastiera). Dentro, in quest'ordine, il testo, «Occhio», l'avvertenza e da
   dove viene. */
export function comeSiFa(b, apri){
  const corpo = [
    b.testo ? testoEl(b.testo) : null,
    b.occhio ? occhioEl(b.occhio) : null,
    isGiro(b) ? h("p", {class: "t-nota"}, "Sotto ogni accordo c'è il suo grado nella tonalità; «fuori» vuol dire fuori dalla scala.") : null,
    b.avviso ? avvisoEl(b.avviso) : null,
    b.rif ? rifEl(b.rif) : null];
  if (!corpo.some(Boolean)) return null;
  return h("details", {class: "c-dettaglio come", open: apri ? true : null}, h("summary", null, "Come si fa"), corpo);
}

/* ---------- Un testo con dentro un elenco numerato ----------
   «1. … 2. … 3. …» si presenta come elenco: le stesse parole, una voce per riga, il numero in un tondo. Una frase breve
   dopo l'ultima domanda di una voce («Dalle lezioni prima.») è il titolo del gruppo che segue. */
function voci(t){
  const parti = String(t || "").split(/\s+(?=\d{1,2}\.\s)/), testa = /^\d{1,2}\.\s/.test(parti[0]) ? null : parti.shift();
  const v = parti.map(x => ({n: parseInt(x, 10), t: x.replace(/^\d{1,2}\.\s+/, "")}));
  return v.length >= 3 && v.every((x, i) => x.n === i + 1) ? {testa, v} : null;
}
/* Le frasi di un testo: finisce una frase dove dopo un punto, un punto interrogativo o esclamativo viene una maiuscola o «. */
export const frasi = t => String(t || "").split(/(?<=[.?!])\s+(?=[«"A-ZÀ-ÖØ-Þ])/u);
const domanda = f => /\?\s*$/.test(f);
/* Un testo con più domande: le frasi intorno restano paragrafi, le domande vanno in colonna, una per riga.
   Le parole restano le stesse, carattere per carattere. */
function conDomande(t){
  const F = frasi(t); if (F.filter(domanda).length < 2) return null;
  const out = []; let par = [], dom = [];
  const chiudi = () => {
    if (par.length){ out.push(h("p", {class: "t-corpo"}, par.join(" "))); par = []; }
    if (dom.length){ out.push(h("ul", {class: "domande-col"}, dom.map(d => h("li", null, d)))); dom = []; }
  };
  F.forEach(f => { if (domanda(f) !== (dom.length > 0) && (par.length || dom.length)) chiudi(); (domanda(f) ? dom : par).push(f); });
  chiudi();
  return h("div", {class: "testo-domande"}, out);
}
/* Le voci numerate di un testo, a gruppi: [{titolo, voci: [{n, t}]}], o null. Una frase breve dopo l'ultima domanda di una voce
   («Dalle lezioni prima.») è il titolo del gruppo che segue; la frase prima della voce 1 («Nuove.») è il titolo del primo. */
export function gruppiDomande(t){
  const r = voci(t); if (!r) return null;
  const pulito = x => x ? x.replace(/[.:]\s*$/, "") : null, gruppi = [{titolo: pulito(r.testa), voci: []}];
  r.v.forEach((x, i) => {
    const q = x.t.lastIndexOf("?"), coda = q >= 0 ? x.t.slice(q + 1).trim() : "";
    if (i < r.v.length - 1 && coda && coda.length <= 40 && !coda.includes("?")){ gruppi[gruppi.length - 1].voci.push({n: x.n, t: x.t.slice(0, q + 1)}); gruppi.push({titolo: pulito(coda), voci: []}); }
    else gruppi[gruppi.length - 1].voci.push(x);
  });
  return gruppi.filter(g => g.voci.length);
}
export function testoEl(t){
  const G = gruppiDomande(t); if (!G) return conDomande(t) || h("p", {class: "t-corpo"}, t);
  const titolo = x => x ? h("p", {class: "elenco__gruppo"}, x) : null;
  return h("div", {class: "elenco"}, G.map(g => [titolo(g.titolo),
    h("ol", {class: "elenco__voci", start: g.voci[0].n}, g.voci.map(v => h("li", null, tondo(v.n, "passo", {"aria-hidden": "true"}), h("span", {class: "t-corpo"}, v.t))))]).flat());
}

/* ---------- Le fasi, in pausa: dietro un tocco; si tocca quella da cui ripartire ---------- */
export function fasiEl(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  const i = phaseNow(b), fatte = F.filter((f, j) => countOf(b, j) >= targetOf(b, f)).length;
  return h("details", {class: "c-dettaglio fasi", id: "fasi"},
    h("summary", null, h("span", null, "Le fasi"), h("span", {class: "c-conteggio"}, `${fatte} di ${F.length} fatte`)),
    h("ol", {class: "voci fasi__lista", "aria-label": "Le fasi"}, F.map((f, j) => { const N = targetOf(b, f), c = Math.min(countOf(b, j), N), fatta = c >= N;
      return h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "phase", "data-i": j,
          "data-stato": fatta && j !== i ? "chiuso" : j === i ? "tocca-a-te" : "in-attesa", "aria-current": j === i ? "step" : null},
        tondo(lettera(j), fatta ? "fatto" : j === i ? "adesso" : "attesa", {"aria-hidden": "true"}),
        testoRiga(f.nome || `Fase ${j + 1}`, h("span", null, `${c} di ${N} ${volteDi(N)}`)))); })));
}

/* Il ritorno: la parola in neretto sottolineata in alto a sinistra: ai blocchi di oggi dalla sessione; da un esercizio aperto
   fuori dalla sessione, alla pagina da cui lo si è aperto (una tappa, o Esercizi). */
export const nomeRitorno = () => R.da && R.da.modo === "tappa" ? `Tappa ${R.da.tappa}` : "Esercizi";
export const indietro = extra => {
  const x = Object.assign({}, extra || {}, {class: "c-azione indietro" + (extra && extra.class ? " " + extra.class : "")});
  return inEsercizio() ? azione(nomeRitorno(), "torna", "secondaria", Object.assign({"aria-label": "Torna a " + nomeRitorno()}, x))
    : azione("Oggi", "oggi", "secondaria", Object.assign({"aria-label": "Torna ai blocchi di oggi"}, x));
};

/* ---------- La schermata di un blocco da leggere ----------
   o.anteprima: dentro Oggi o Esercizi da aperto, tutto in una colonna e senza il ritorno. */
export function vistaMano(sx, dx, o = {}){
  const b = curBlock(); if (!b || !sx) return;
  const S = st.S, fatto = !!S.done[b.id], w = palco(b), es = inEsercizio();
  const testa = [
    o.anteprima ? null : cima(indietro(), h("p", {class: "t-nota"}, durata(b))),
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    titoloBlocco(b, o.anteprima ? "titolo-anteprima" : "titolo-blocco"),
    // da dove viene («Lezione 4 · §4.7») sta col titolo: è un dato del blocco, non un pezzo a sé
    b.rif ? rifEl(b.rif) : null,
    b.testo ? testoEl(b.testo) : null];
  const lato = [
    b.occhio ? occhioEl(b.occhio) : null,
    w ? h("section", {class: "palco", id: "palco", "aria-label": isQuiz(b) ? "Il quiz" : isMetro(b) ? "Il metronomo" : "Da ascoltare"},
      isMetro(b) ? tempoEl(b, null, false) : null, w) : null,
    b.fila ? filaEl(b) : null,
    b.avviso ? avvisoEl(b.avviso) : null,
    es ? nelEsercizio({...b, id: b._lib}) : null,
    fatto ? h("p", {class: "c-fatto", role: "status"}, "Fatto.") : null,
    h("div", {class: "piede"}, h("div", {class: "attacco"}, es
      ? (fatto ? azione(nomeRitorno(), "torna", "primaria", {"aria-label": "Fatto: torna a " + nomeRitorno()})
        : azione("Fatto", "fatto", "primaria", {"aria-label": "Fatto: segna l'esercizio come fatto oggi"}))
      : azione(fatto ? "Avanti" : "Fatto", "fatto", "primaria", {"aria-label": fatto ? "Avanti, al blocco dopo" : "Fatto: segna il blocco e vai avanti"})))];
  if (dx){ metti(sx, testa); metti(dx, lato); } else metti(sx, testa, lato);
  aggiornaPalco();
}
