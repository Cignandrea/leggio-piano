/* blocco.js — i pezzi di un esercizio che si leggono: «Come si fa», il testo con gli elenchi numerati e le domande in colonna,
   il rimando al quaderno; e la schermata degli esercizi da leggere (senza metronomo): il compito, «Occhio», lo strumento, «Fatto». */
import { avvisoDi } from "./risposte.js";
import { isQuiz, isMetro, estMin, hasBeat } from "./blocchi.js";
import { curva } from "./piano.js";
import { nuovo } from "./flusso.js";
import { h, azione, dettaglio } from "./dom.js";
import { palco } from "./palco.js";
import { nelEsercizio } from "./schemi.js";

/* Quanto dura un esercizio, stimato («≈ 2 min»): lo stesso numero ovunque; il lettore di schermo sente «circa 2 minuti». */
export const durata = b => h("span", {class: "c-dato", "data-certezza": "stimato"}, `${estMin(b)} min`);

/* L'avviso è una cosa da non sbagliare; le soluzioni («Soluzioni: …») si scoprono a richiesta, perché il testo dell'esercizio
   chiede di controllarle solo dopo aver risposto. */
function avvisoEl(t){
  const m = /^\s*soluzion[ei]\s*:\s*/i.exec(t);
  if (m) return dettaglio("Soluzioni", null, h("p", {class: "t-corpo"}, curva(t.slice(m[0].length))));
  return h("p", {class: "t-corpo"}, h("strong", null, "Attenzione: "), curva(t));
}
/* «Lezione 4 · §4.7»: il paragrafo citato si apre nel quaderno. */
export function rifEl(t){
  const out = []; let i = 0;
  for (const m of String(t).matchAll(/§(\d+\.\d+)/g)){
    const tra = t.slice(i, m.index).replace(" · ", ", ");
    out.push(i && /^\s*,\s*$/.test(tra) ? " " : tra, h("a", {class: "rimando", href: "quaderno.html#par-" + m[1], "aria-label": "Apri il " + m[0] + " nel quaderno"}, m[0])); i = m.index + m[0].length;
  }
  out.push(t.slice(i).replace(" · ", ", "));
  return h("p", {class: "t-nota rif"}, out.filter(Boolean));
}
const isSus = b => !!(b.widget && b.widget.tipo === "sus");
const occhioEl = t => h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), curva(t));

/* I segni della tastiera al leggio, detti una volta. */
const corpoTasti = b => hasBeat(b) ? h("p", {class: "t-nota"}, "Sulla tastiera: il segno pieno si suona adesso, il cerchio vuoto e spesso viene dopo, il puntino è il do centrale.") : null;
/* Le parole nuove di una tappa, ognuna con che cosa vuol dire. */
export const paroleEl = b => b.parole && b.parole.length ? h("dl", {class: "parole"}, b.parole.map(([p, s]) => [h("dt", null, p), h("dd", null, s)])) : null;

/* ---------- Come si fa: il testo, «Occhio», l'avvertenza, da dove viene; dietro un tocco ----------
   Un esercizio di spiega.js, finché è nuovo, dice i suoi passi in vista (spiegazione): chi lo apre non l'ha mai visto fare. Dal
   giorno dopo sta dietro un tocco come gli altri. Le sue parole nuove si leggono già nella riga che le apre. */
export const daSpiegare = b => !!b.spiegato && nuovo(b);
export const spiegazione = b => h("section", {class: "s-corpo spiegazione", "aria-label": "Come si fa"}, testoEl(b.testo), occhioEl(b.occhio), b.avviso ? avvisoEl(b.avviso) : null);
function rigaParole(b){
  const P = b.parole || []; if (!P.length) return null;
  const prime = P.slice(0, P.length > 2 ? 2 : P.length).map(([p], i) => i ? p.charAt(0).toLowerCase() + p.slice(1) : p).join(", "), altre = P.length > 2 ? P.length - 2 : 0;
  return dettaglio([h("span", null, "Parole nuove"), h("span", {class: "valore"}, altre ? `${prime} e ${altre === 1 ? "un’altra" : `altre ${altre}`}` : prime)], {class: "parole-nuove"}, paroleEl(b));
}
export function comeSiFa(b){
  if (b.spiegato) return [daSpiegare(b) ? null : dettaglio("Come si fa", null, testoEl(b.testo), occhioEl(b.occhio), b.avviso ? avvisoEl(b.avviso) : null, rifEl(b.rif), corpoTasti(b)), rigaParole(b)];
  const corpo = [b.testo ? testoEl(b.testo) : null, b.occhio ? occhioEl(b.occhio) : null, b.avviso ? avvisoEl(avvisoDi(b)) : null, b.rif ? rifEl(b.rif) : null, corpoTasti(b)].filter(Boolean), P = paroleEl(b);
  return corpo.length || P ? [corpo.length ? dettaglio("Come si fa", null, corpo) : null, P ? dettaglio("Le parole nuove", null, P) : null] : null;
}

/* ---------- Un testo con dentro un elenco numerato ----------
   «1. … 2. … 3. …» si presenta come elenco: le stesse parole, una voce per riga. Una frase breve dopo l'ultima domanda di una
   voce («Dalle lezioni prima.») è il titolo del gruppo che segue. */
function voci(t){
  const parti = String(t || "").split(/\s+(?=\d{1,2}\.\s)/), testa = /^\d{1,2}\.\s/.test(parti[0]) ? null : parti.shift();
  const v = parti.map(x => ({n: parseInt(x, 10), t: x.replace(/^\d{1,2}\.\s+/, "")}));
  return v.length >= 3 && v.every((x, i) => x.n === i + 1) ? {testa, v} : null;
}
/* Le frasi di un testo: finisce una frase dove dopo un punto, un punto interrogativo o esclamativo viene una maiuscola o «. */
export const frasi = t => String(t || "").split(/(?<=[.?!])\s+(?=[«"A-ZÀ-ÖØ-Þ])/u);
const domanda = f => /\?\s*$/.test(f);
/* Un testo con più domande: le frasi intorno restano paragrafi, le domande vanno in colonna, una per riga. */
function conDomande(t){
  const F = frasi(t); if (F.filter(domanda).length < 2) return null;
  const out = []; let par = [], dom = [];
  const chiudi = () => {
    if (par.length){ out.push(h("p", {class: "t-corpo"}, par.join(" "))); par = []; }
    if (dom.length){ out.push(h("ul", {class: "punti"}, dom.map(d => h("li", null, d)))); dom = []; }
  };
  F.forEach(f => { if (domanda(f) !== (dom.length > 0) && (par.length || dom.length)) chiudi(); (domanda(f) ? dom : par).push(f); });
  chiudi();
  return h("div", {class: "testo"}, out);
}
/* Le voci numerate di un testo, a gruppi: [{titolo, voci: [{n, t}]}], o null. */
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
/* Un testo già a passi (spiega.js) arriva come elenco. */
export function testoEl(t0){
  if (Array.isArray(t0)) return h("div", {class: "testo"}, h("ol", {class: "punti numerati"}, t0.map(x => h("li", null, x))));
  const t = curva(t0), G = gruppiDomande(t); if (!G) return conDomande(t) || h("p", {class: "t-corpo"}, t);
  return h("div", {class: "testo"}, G.map(g => [g.titolo ? h("p", {class: "etichetta"}, g.titolo) : null, h("ol", {class: "punti numerati", start: g.voci[0].n}, g.voci.map(v => h("li", null, v.t)))]));
}

/* ---------- La schermata di un esercizio da leggere ---------- */
export function vistaMano(b, fatto, solo){
  const w = palco(b), prima = daSpiegare(b);
  // il quiz: prima la domanda col suo comando, che si tocca sette volte; come si fa sta dietro un tocco
  if (isQuiz(b)) return [prima ? spiegazione(b) : null, h("section", {class: "c-scheda s-figura", id: "palco", "aria-label": "Il quiz"}, w),
    h("section", {class: "c-scheda s-righe", "aria-label": "Il resto"}, h("div", {class: "c-elenco"}, comeSiFa(b)), solo && b._lib ? nelEsercizio({...b, id: b._lib}) : null),
    h("div", {class: "s-piede"}, azione("Finisci qui", "fatto"))];
  return [
    b.spiegato ? spiegazione(b) : h("div", {class: "s-corpo"}, b.testo ? testoEl(b.testo) : null, b.occhio ? occhioEl(b.occhio) : null, b.avviso ? avvisoEl(avvisoDi(b)) : null, b.rif ? rifEl(b.rif) : null),
    w ? h("section", {class: "c-scheda s-figura", id: "palco", "aria-label": isMetro(b) ? "Il metronomo" : isSus(b) ? "Da ascoltare" : "Per controllare"}, w) : null,
    b.spiegato && b.parole ? h("section", {class: "c-scheda s-righe", "aria-label": "Il resto"}, h("div", {class: "c-elenco"}, rigaParole(b)), solo && b._lib ? nelEsercizio({...b, id: b._lib}) : null)
      : solo && b._lib ? h("div", {class: "s-righe"}, nelEsercizio({...b, id: b._lib})) : null,
    h("div", {class: "s-piede"}, azione(fatto ? "Fatto di nuovo" : "Fatto", "fatto", "primaria"))];
}
