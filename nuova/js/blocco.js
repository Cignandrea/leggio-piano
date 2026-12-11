/* blocco.js — i pezzi di un blocco che si leggono: «Come si fa», il testo con gli elenchi numerati, le fasi;
   e la schermata dei blocchi da leggere (senza metronomo): titolo, testo intero, «Occhio», da dove vengono, «Fatto».
   Da aperto il testo sta a sinistra, l'«Occhio» e «Fatto» a destra. */
import { st, R } from "./stato.js";
import { curBlock, fasiOf, phaseNow, targetOf, countOf, isQuiz, isGiro, isMetro } from "./blocchi.js";
import { posto, inEsercizio } from "./flusso.js";
import { h, $, azione, metti } from "./dom.js";
import { palco, aggiornaPalco, filaEl, tempoEl } from "./palco.js";
import { nelEsercizio } from "./schemi.js";

const volteDi = N => N === 1 ? "volta" : "volte";

/* L'avviso è un'avvertenza vera («Attenzione:»), salvo le soluzioni («Soluzioni: …»): quelle si scoprono a richiesta,
   perché il testo dell'esercizio chiede di controllarle solo dopo aver risposto. */
function avvisoEl(t){
  const m = /^\s*soluzion[ei]\s*:\s*/i.exec(t);
  if (m) return h("details", {class: "c-dettaglio soluzioni"}, h("summary", null, "Soluzioni"), h("p", {class: "t-corpo"}, t.slice(m[0].length)));
  return h("p", {class: "c-avviso", "data-tono": "attenzione"}, h("strong", null, "Attenzione: "), t);
}
/* «Lezione 4 · §4.7»: il paragrafo citato si apre nel quaderno. */
function rifEl(t){
  const out = []; let i = 0;
  for (const m of String(t).matchAll(/§(\d+\.\d+)/g)){
    out.push(t.slice(i, m.index), h("a", {class: "rimando", href: "quaderno.html#par-" + m[1], "aria-label": "Apri il " + m[0] + " nel quaderno"}, m[0])); i = m.index + m[0].length;
  }
  out.push(t.slice(i));
  return h("p", {class: "t-nota"}, out.filter(x => x !== ""));
}

/* ---------- Come si fa ---------- */
export function comeSiFa(b, aperto, apriDettaglio){
  const corpo = [
    b.scopo && !aperto ? h("p", {class: "t-corpo come__scopo"}, b.scopo) : null,
    b.testo ? testoEl(b.testo) : null,
    b.occhio ? h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), b.occhio) : null,
    isGiro(b) ? h("p", {class: "t-nota"}, "Sotto ogni accordo c'è il suo grado nella tonalità; «fuori» vuol dire fuori dalla scala.") : null,
    b.avviso ? avvisoEl(b.avviso) : null,
    b.rif ? rifEl(b.rif) : null];
  if (aperto) return h("div", {class: "come aperto"}, corpo);
  if (!corpo.some(Boolean)) return null;
  return h("details", {class: "c-dettaglio come", open: apriDettaglio ? true : null}, h("summary", null, "Come si fa"), corpo);
}

/* ---------- Un testo con dentro un elenco numerato ----------
   «1. … 2. … 3. …» si presenta come elenco: le stesse parole, una voce per riga. Una frase breve dopo l'ultima domanda
   di una voce («Dalle lezioni prima.») è il titolo del gruppo che segue. */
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
    h("ol", {class: "elenco__voci", start: g.voci[0].n}, g.voci.map(v => h("li", {class: "t-corpo"}, v.t)))]).flat());
}

/* ---------- Le fasi, in pausa: chiuse, si tocca quella da cui ripartire ---------- */
export function fasiEl(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  const i = phaseNow(b), fatte = F.filter((f, j) => countOf(b, j) >= targetOf(b, f)).length;
  return h("details", {class: "c-dettaglio fasi", id: "fasi"}, h("summary", null, `Le fasi: ${fatte} di ${F.length} fatte`),
    h("ol", {class: "fasi__lista"}, F.map((f, j) => { const N = targetOf(b, f), c = Math.min(countOf(b, j), N);
      return h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "phase", "data-i": j,
          "data-stato": c >= N ? "chiuso" : j === i ? null : "in-attesa", "aria-current": j === i ? "step" : null},
        h("span", {class: "c-voce__titolo"}, f.nome || `Fase ${j + 1}`), h("span", {class: "c-voce__meta"}, h("span", null, `${c} di ${N} ${volteDi(N)}`)))); })));
}

/* Il comando per tornare indietro: a Oggi dalla sessione, a Esercizi da un esercizio aperto lì. */
export const indietro = extra => inEsercizio() ? azione("‹ Esercizi", "esercizi", "quieta", extra) : azione("‹ Oggi", "home", "quieta", extra);

/* ---------- La schermata di un blocco da leggere ----------
   o.anteprima: dentro Oggi da aperto, tutto in una colonna e senza «‹ Oggi». */
export function vistaMano(sx, dx, o = {}){
  const b = curBlock(); if (!b || !sx) return;
  const S = st.S, fatto = !!S.done[b.id], w = palco(b);
  const testa = [
    o.anteprima ? (posto(b) ? h("p", {class: "t-nota"}, posto(b)) : null)
      : h("div", {class: "riga cima"}, indietro(), posto(b) ? h("p", {class: "t-nota"}, posto(b)) : null),
    h("div", {class: "c-verdetto"}, h("h2", {class: "c-verdetto__frase", id: "titolo-blocco", tabindex: "-1"}, b.titolo)),
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    b.scopo ? h("p", {class: "t-corpo come__scopo"}, b.scopo) : null,
    b.testo ? testoEl(b.testo) : null];
  const lato = [
    b.occhio ? h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), b.occhio) : null,
    b.avviso ? avvisoEl(b.avviso) : null,
    b.rif ? rifEl(b.rif) : null,
    w ? h("section", {class: "palco", id: "palco", "aria-label": isQuiz(b) ? "Il quiz" : isMetro(b) ? "Il metronomo" : "Da ascoltare"}, w) : null,
    isMetro(b) ? tempoEl(b, null, false) : null,
    b.fila ? filaEl(b) : null,
    inEsercizio() ? nelEsercizio({...b, id: b._lib}) : null,
    fatto ? h("p", {class: "c-fatto", role: "status"}, "Fatto.") : null,
    h("div", {class: "spinto"}, inEsercizio()
      ? (fatto ? azione("‹ Esercizi", "esercizi", "primaria", {class: "c-azione largo", "aria-label": "Fatto: torna agli esercizi"})
        : azione("Fatto", "fatto", "primaria", {class: "c-azione largo", "aria-label": "Fatto: segna l'esercizio come fatto oggi"}))
      : azione(fatto ? "Avanti" : "Fatto", "fatto", "primaria", {class: "c-azione largo", "aria-label": fatto ? "Avanti, al blocco dopo" : "Fatto: segna il blocco e vai avanti"}))];
  if (dx){ metti(sx, testa); metti(dx, lato); } else metti(sx, testa, lato);
  aggiornaPalco();
}
