/* q-cerca.js — la ricerca nel quaderno: titoli, testo, didascalie e parole del glossario. Solo calcolo, niente pagina.
   Si cerca come si parla: senza accenti, senza badare a singolare e plurale («rivolto» trova «rivolti»), «fa diesis» come «fa♯».
   Con più parole le vuole tutte. Prima chi le ha nel titolo, poi chi ne parla di più, a parità nell'ordine degli argomenti. */
import { Q, str, arr, paragrafi, parti, haManuale, argomento } from "./q-dati.js";

/* Lunga quanto il testo di partenza, carattere per carattere: così un punto trovato qui è lo stesso punto nel testo da mostrare. */
const piana = t => [...str(t)].map(c => { const x = c === "♯" ? "#" : c === "♭" ? "b" : c.normalize("NFD")[0].toLowerCase(); return x.length === c.length ? x : c; }).join("").replace(/[’`]/g, "'");
const LETTERA = /[a-z0-9#]/;
const parole = q => piana(q).replace(/\b(do|re|mi|fa|sol|la|si) (diesis|bemolle)\b/g, (m, n, a) => n + (a === "diesis" ? "#" : "b")).split(/[^a-z0-9#]+/).filter(Boolean)
  .map(p => p.length > 4 ? p.replace(/[aeiou]$/, "") : p);
/* I punti in cui una parola comincia così. */
function punti(t, p){ const out = []; for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + 1)) if (!i || !LETTERA.test(t[i - 1])) out.push(i); return out; }

const pulito = md => str(md).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^\s*\|?[\s:|-]+\|\s*$/gm, " ").replace(/[*_`>]|^#+ |^- |^\d+\. /gm, "").replace(/\s*\|\s*/g, " ").replace(/\s+/g, " ").trim();
function testoDi(w){
  return arr(w.s.blocchi).flatMap(b => b && typeof b === "object" ? [b.titolo, b.sotto, b.md, b.didascalia, ...arr(b.righe).map(r => r && r.etichetta)] : []).filter(Boolean).map(pulito).filter(Boolean).join(" ");
}
let indice = null, di = null;
function prepara(){
  if (indice && di === Q.lezioni) return indice; di = Q.lezioni;
  const fila = haManuale() ? parti().flatMap(p => p.sez) : paragrafi();
  return indice = fila.map((w, i) => { const testo = testoDi(w), temi = arr(w.s.argomenti).map(a => (argomento(a) || {}).titolo).filter(Boolean).join(", ");
    return {w, i, testo, nTitolo: piana(w.s.titolo), nTesto: piana(testo), nTemi: piana(temi)}; });
}
/* Il pezzo di testo attorno alla prima parola trovata: [prima, trovata, dopo]. */
function pezzo(x, ps){
  const primi = ps.map(p => punti(x.nTesto, p)[0]).filter(i => i != null); if (!primi.length) return [x.testo.slice(0, 90).replace(/\s+\S*$/, "") + "…", "", ""];
  const i = Math.min(...primi); let f = i; while (f < x.nTesto.length && LETTERA.test(x.nTesto[f])) f++;
  let a = Math.max(0, i - 36), b = Math.min(x.testo.length, f + 60); if (a) a = x.testo.indexOf(" ", a) + 1; if (b < x.testo.length) b = x.testo.lastIndexOf(" ", b);
  if (a > i) a = i; if (b < f) b = f;
  return [(a ? "…" : "") + x.testo.slice(a, i), x.testo.slice(i, f), x.testo.slice(f, b) + (b < x.testo.length ? "…" : "")];
}
/* {parole del glossario che cominciano così, al più due; paragrafi trovati} */
export function cerca(q){
  const ps = parole(q); if (!ps.length) return null;
  const trovati = prepara().map(x => { let voto = 0;
    for (const p of ps){ const v = (punti(x.nTitolo, p).length ? 100 : 0) + (punti(x.nTemi, p).length ? 30 : 0) + Math.min(20, punti(x.nTesto, p).length * 4); if (!v) return null; voto += v; }
    return {w: x.w, i: x.i, voto, pezzo: pezzo(x, ps)}; }).filter(Boolean).sort((a, b) => b.voto - a.voto || a.i - b.i);
  const voci = ps.join("").length < 3 ? [] : Q.argomenti.filter(a => str(a.definizione) && ps.every(p => punti(piana(a.titolo), p).length)).sort((a, b) => str(a.titolo).length - str(b.titolo).length).slice(0, 2);
  return {trovati, voci};
}
/* Una parola del quaderno che somiglia a quella scritta male; "" se non ce n'è una vicina. */
export function forse(q){
  const s = piana(q).trim(); if (s.length < 3 || /\s/.test(s)) return "";
  const tutte = new Set([...Q.argomenti.map(a => str(a.titolo)), ...paragrafi().map(w => str(w.s.titolo))].flatMap(t => t.toLowerCase().split(/[^\p{L}♯♭]+/u)).filter(p => p.length > 3));
  let meglio = "", d0 = s.length > 5 ? 3 : 2;
  for (const p of tutte){ const d = distanza(s, piana(p)); if (d && d < d0){ d0 = d; meglio = p; } }
  return meglio;
}
function distanza(a, b){
  if (Math.abs(a.length - b.length) > 2) return 9; let r = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++){ const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); r = n; }
  return r[b.length];
}
