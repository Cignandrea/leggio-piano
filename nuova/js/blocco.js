/* blocco.js — i pezzi di un blocco che si leggono: «Come si fa», il testo con gli elenchi numerati, le fasi, il ritorno;
   e la schermata dei blocchi da leggere (senza metronomo): titolo, scopo, testo, «Occhio», lo strumento, «Fatto» fisso in basso.
   Da aperto il testo sta a sinistra; lo strumento, l'«Occhio» e «Fatto» a destra. */
import { st, R } from "./stato.js";
import { curBlock, fasiOf, phaseNow, targetOf, countOf, isQuiz, isGiro, isMetro } from "./blocchi.js";
import { posto, inEsercizio } from "./flusso.js";
import { h, azione, metti, tondo, tavola, pillole, testoRiga } from "./dom.js";
import { palco, aggiornaPalco, filaEl, tempoEl } from "./palco.js";
import { nelEsercizio } from "./schemi.js";

const volteDi = N => N === 1 ? "volta" : "volte";
/* La riga in cima alle schermate di un blocco: «‹ Oggi» (o «‹ Esercizi») a sinistra, a destra dove sei. */
export const cima = (...kids) => h("div", {class: "cima"}, ...kids);

/* L'avviso è un'avvertenza vera («Attenzione:»), salvo le soluzioni («Soluzioni: …»): quelle si scoprono a richiesta,
   perché il testo dell'esercizio chiede di controllarle solo dopo aver risposto. */
function avvisoEl(t){
  const m = /^\s*soluzion[ei]\s*:\s*/i.exec(t);
  if (m) return h("details", {class: "c-dettaglio soluzioni"}, h("summary", null, "Soluzioni"), h("p", {class: "t-corpo"}, t.slice(m[0].length)));
  return h("p", {class: "c-avviso", "data-tono": "attenzione"}, h("strong", null, "Attenzione: "), t);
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
   Una tavola: aperta la prima volta (apri) e sempre da aperto a fianco della tastiera; chiusa, con «›», le altre volte. */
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
export const vociNumerate = t => { const r = voci(t); return r ? r.v.length : 0; };
export function testoEl(t){
  const r = voci(t); if (!r) return h("p", {class: "t-corpo"}, t);
  const gruppi = [{titolo: r.testa, voci: []}];
  r.v.forEach((x, i) => {
    const q = x.t.lastIndexOf("?"), coda = q >= 0 ? x.t.slice(q + 1).trim() : "";
    if (i < r.v.length - 1 && coda && coda.length <= 40 && !coda.includes("?")){ gruppi[gruppi.length - 1].voci.push({n: x.n, t: x.t.slice(0, q + 1)}); gruppi.push({titolo: coda, voci: []}); }
    else gruppi[gruppi.length - 1].voci.push(x);
  });
  const titolo = x => x ? h("p", {class: "elenco__gruppo"}, x.replace(/[.:]\s*$/, "")) : null;
  return h("div", {class: "elenco"}, gruppi.filter(g => g.voci.length).map(g => [titolo(g.titolo),
    h("ol", {class: "elenco__voci", start: g.voci[0].n}, g.voci.map(v => h("li", null, tondo(v.n, "passo", {"aria-hidden": "true"}), h("span", {class: "t-corpo"}, v.t))))]).flat());
}

/* ---------- Le fasi, in pausa: una tavola, si tocca quella da cui ripartire ---------- */
export function fasiEl(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  const i = phaseNow(b), fatte = F.filter((f, j) => countOf(b, j) >= targetOf(b, f)).length;
  return h("section", {class: "c-gruppo fasi", id: "fasi", "aria-labelledby": "fasi-t"},
    h("h2", {class: "c-gruppo__titolo", id: "fasi-t"}, h("span", null, "Le fasi"), h("span", {class: "c-conteggio"}, `${fatte} di ${F.length} fatte`)),
    h("ol", {class: "voci fasi__lista"}, F.map((f, j) => { const N = targetOf(b, f), c = Math.min(countOf(b, j), N), fatta = c >= N;
      return h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "phase", "data-i": j,
          "data-stato": fatta && j !== i ? "chiuso" : j === i ? "tocca-a-te" : "in-attesa", "aria-current": j === i ? "step" : null},
        tondo(j + 1, fatta ? "fatto" : j === i ? "adesso" : "attesa", {"aria-hidden": "true"}),
        testoRiga(f.nome || `Fase ${j + 1}`, h("span", null, `${c} di ${N} ${volteDi(N)}`)))); })));
}

/* Il ritorno: una pillola in alto a sinistra, a Oggi dalla sessione, a Esercizi da un esercizio aperto lì. */
export const indietro = extra => {
  const x = Object.assign({}, extra || {}, {class: "c-azione indietro" + (extra && extra.class ? " " + extra.class : "")});
  return inEsercizio() ? azione("‹ Esercizi", "esercizi", "secondaria", x) : azione("‹ Oggi", "home", "secondaria", x);
};

/* ---------- La schermata di un blocco da leggere ----------
   o.anteprima: dentro Oggi o Esercizi da aperto, tutto in una colonna e senza il ritorno. */
export function vistaMano(sx, dx, o = {}){
  const b = curBlock(); if (!b || !sx) return;
  const S = st.S, fatto = !!S.done[b.id], w = palco(b), es = inEsercizio();
  const testa = [
    o.anteprima ? (posto(b) ? pillole([posto(b)]) : null) : cima(indietro(), posto(b) ? h("p", {class: "t-nota"}, posto(b)) : null),
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    // da dove viene («Lezione 4 · §4.7») sta col titolo, come nella tavola di adesso: è un dato del blocco, non un pezzo a sé
    h("header", {class: "testa-blocco c-verdetto"}, h("h2", {class: "t-titolo-2", id: o.anteprima ? "titolo-anteprima" : "titolo-blocco", tabindex: "-1"}, b.titolo),
      b.scopo ? h("p", {class: "t-corpo"}, b.scopo) : null, b.rif ? rifEl(b.rif) : null),
    b.testo ? testoEl(b.testo) : null];
  const lato = [
    b.occhio ? occhioEl(b.occhio) : null,
    b.avviso ? avvisoEl(b.avviso) : null,
    w ? tavola({class: "palco", id: "palco", "aria-label": isQuiz(b) ? "Il quiz" : isMetro(b) ? "Il metronomo" : "Da ascoltare"}, null,
      isMetro(b) ? tempoEl(b, null, false) : null, w) : null,
    b.fila ? filaEl(b) : null,
    es ? nelEsercizio({...b, id: b._lib}) : null,
    fatto ? h("p", {class: "c-fatto", role: "status"}, "Fatto.") : null,
    h("div", {class: "piede"}, es
      ? (fatto ? azione("‹ Esercizi", "esercizi", "primaria", {class: "c-azione largo", "aria-label": "Fatto: torna agli esercizi"})
        : azione("Fatto", "fatto", "primaria", {class: "c-azione largo", "aria-label": "Fatto: segna l'esercizio come fatto oggi"}))
      : azione(fatto ? "Avanti" : "Fatto", "fatto", "primaria", {class: "c-azione largo", "aria-label": fatto ? "Avanti, al blocco dopo" : "Fatto: segna il blocco e vai avanti"}))];
  if (dx){ metti(sx, testa); metti(dx, lato); } else metti(sx, testa, lato);
  aggiornaPalco();
}
