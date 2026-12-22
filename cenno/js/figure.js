/* figure.js — le figure che sono solo del Leggio, disegnate con le regole di Cenno (contorno il posto, pieno ciò che c'è, inchiostro):
   la tastiera della Home col primo esercizio, la tastiera piccola di ogni riga, la corona (il segno di conferma del Leggio) e
   l'icona dei Compiti (tre tasti, come la figura della sua porta). Le note vengono sempre dall'esercizio vero. */
import { buildFig, figSpecOf, fasiOf, isFig, isGiro, isScale, chordsOf } from "./blocchi.js";
import { posizioni, finestraSu, bordi } from "./flusso.js";
import { wi, fromWi, isBlack } from "./teoria.js";
import { svg } from "./dom.js";

/* I tasti da cui parte un esercizio, nell'ordine in cui si suonano: la prima posizione della prima fase (una mano), il primo
   accordo di un giro, l'ottava di una scala. Un esercizio di solo testo non ne ha. */
export function tastiDi(b){
  if (isGiro(b)){ const C = chordsOf(b.giri.find(g => g.id === fasiOf(b)[0].giro) || b.giri[0]); return C.length ? C[0].rh.map(n => n.m) : []; }
  if (!isFig(b)) return [];
  const f = fasiOf(b)[0], F = buildFig(figSpecOf(b, f.variante), f.mano || "r"), hd = F.hands[0]; if (!hd) return [];
  if (isScale(b)) return [...new Set(F.groups[0].steps.flat().filter(n => n.h === hd).map(n => n.m))].slice(0, 8);
  const p = posizioni(F, hd).P[0]; if (!p) return [];
  const passi = F.groups[0].steps.flat().filter(n => n.h === hd && p.note.has(n.m)).map(n => n.m);
  return [...new Set([...passi, ...p.note.keys()])];
}
/* Una tastiera da lo a hi, con accesi i tasti ms. W, H: un tasto bianco; r: gli angoli. */
function tasti([lo, hi], ms, W, H, r, filo){
  const N = wi(hi) - wi(lo) + 1, x = m => (wi(m) - wi(lo)) * W, su = new Set(ms), bw = W * .6;
  let s = "";
  const uno = (m, nero) => { const a = su.has(m); // i tasti accesi si muovono nell'ordine in cui si suonano (casa.js)
    return `<rect class="${nero ? "f-nero" : "f-bianco"}"${a ? ` data-ordine="${ms.indexOf(m)}"` : ""} x="${nero ? x(m - 1) + W - bw / 2 : x(m) + filo / 2}" y="${filo / 2}" width="${nero ? bw : W}" height="${nero ? H * .6 : H}" rx="${nero ? r * .8 : r}" stroke-width="${filo}"/>`; };
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) s += uno(m, false);
  for (let m = lo + 1; m < hi; m++) if (isBlack(m)) s += uno(m, true);
  return {s, w: N * W + filo, h: H + filo};
}
export function tastieraCasa(b, largo){
  const ms = b ? tastiDi(b) : [], t = tasti(finestraSu(ms.length ? ms : [60, 64, 67], 9), ms, 40, largo ? 160 : 80, 5, 1.6);
  return svg(`<svg class="f-tastiera f-casa" viewBox="0 0 ${t.w} ${t.h}" aria-hidden="true">${t.s}</svg>`);
}
/* Fra più esercizi, il primo che ha delle note: per dare una figura a un gruppo. */
export const conNote = B => B.find(b => tastiDi(b).length) || B[0];
/* La stessa cosa in piccolo, davanti al nome in un elenco: vuota se l'esercizio non ha note scritte. */
export function tastieraMini(b){
  const ms = tastiDi(b), [l, u] = bordi(ms.length ? ms : [60, 72]), a = l - Math.max(0, Math.floor((8 - (u - l + 1)) / 2));
  const t = tasti([fromWi(a), fromWi(a + 7)], ms, 7, 28, 1.4, 1);
  return svg(`<svg class="f-tastiera f-mini" viewBox="0 0 ${t.w} ${t.h}" aria-hidden="true">${t.s}</svg>`);
}
/* La corona: l'arco e il punto, a tratto, perché il gesto di conferma del kit la disegna. */
export const corona = (cls = "f-corona") => svg(`<svg class="${cls}" viewBox="0 0 120 80" aria-hidden="true"><path d="M14 72A46 46 0 0 1 106 72"/><circle cx="60" cy="66" r="4"/></svg>`);
/* L'icona dei Compiti nella barra: tre tasti riempiti a metà, come i livelli della sua porta. */
export const iconaCompiti = () => svg('<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h5v16H3zM9.500 4h5v16h-5zM16 4h5v16h-5z"/><path class="p" d="M3 11h5v9H3zM16 15h5v5h-5z"/></svg>');
/* I livelli dei compiti per la porta: uno per compito; oltre sei si raggruppano (il libro: al più sei elementi). */
export function livelli(v){
  if (v.length <= 6) return v;
  return Array.from({length: 6}, (_, i) => { const g = v.slice(Math.floor(i * v.length / 6), Math.floor((i + 1) * v.length / 6)); return g.reduce((a, x) => a + x, 0) / g.length; });
}
export const figura = (tipo, dati, limite) => svg(Cenno.figura(tipo, dati, limite));
