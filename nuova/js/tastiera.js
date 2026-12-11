/* tastiera.js — la tastiera disegnata in proporzione, con i segni delle dita.
   Geometria e logica dalla 2.9.3; segni nuovi, che si leggono anche senza colore:
   - la mano si riconosce dal tratto: destra pieno, sinistra tratteggiato (rosso e blu sono il secondo segnale);
   - il momento dal peso: la nota di adesso è un disco pieno, la prossima ha il tratto spesso, le altre della posizione il tratto sottile.
   I nomi dei tasti neri stanno sulla fascia del feltro, quelli dei tasti bianchi sotto la tastiera.
   Un tasto bianco non scende mai sotto 44 px: se la tastiera non entra, scorre da sola fino alla nota del momento. */
import { wi, fromWi, isBlack, nomeDi, pc, esc } from "./teoria.js";

export const LARGO_MIN = 44, LARGO_MAX = 64;
export const geo = small => ({W:44, FT:20, H: small ? 100 : 128, BW:28, BH: small ? 64 : 82, LB:26});
const STATO = {hot: "ora", next: "poi", on: "pos"};

function keysSVG(lo, hi, g){
  const x0 = m => (wi(m) - wi(lo)) * g.W, n = wi(hi) - wi(lo) + 1;
  let s = `<rect class="kb-feltro" x="0" y="0" width="${n * g.W}" height="${g.FT}"/>`;
  for (let m = lo; m <= hi; m++) if (!isBlack(m)){
    s += `<rect class="kb-b" x="${x0(m) + .75}" y="${g.FT}" width="${g.W - 1.5}" height="${g.H}" rx="4"/>`;
    if (m === 60) s += `<circle class="kb-dc" cx="${x0(m) + g.W / 2}" cy="${g.FT + g.H - 7}" r="3.5"/>`;
  }
  for (let m = lo - 1; m <= hi + 1; m++) if (isBlack(m)) s += `<rect class="kb-n" x="${x0(m - 1) + g.W - g.BW / 2}" y="${g.FT}" width="${g.BW}" height="${g.BH}" rx="3"/>`;
  return s;
}
function marksSVG(lo, hi, marks, g){
  const x0 = m => (wi(m) - wi(lo)) * g.W;
  const xy = m => isBlack(m) ? [x0(m - 1) + g.W, g.FT + g.BH - 20] : [x0(m) + g.W / 2, g.FT + g.H - 25];
  const yl = g.FT + g.H + 19, named = new Set();
  let s = "";
  for (const [m, mk] of marks){ if (m < lo - 1 || m > hi + 1) continue;
    const nero = isBlack(m);
    s += `<text class="kb-nome ${nero ? "su-feltro" : "forte"}" x="${xy(m)[0]}" y="${nero ? g.FT - 5 : yl}">${esc(mk.nome || nomeDi(m))}</text>`; named.add(m); }
  for (let m = lo; m <= hi; m++) if (pc(m) === 0 && !named.has(m) && !named.has(m + 1) && !named.has(m - 1)) s += `<text class="kb-nome" x="${x0(m) + g.W / 2}" y="${yl}">do</text>`;
  for (const [m, mk] of marks){
    if (m < lo - 1 || m > hi + 1) continue;
    const [x, y] = xy(m), h = mk.h === "l" ? "l" : "r", k = STATO[mk.k] || "pos", r = mk.f ? 15 : 11;
    if (k === "ora" && h === "l") s += `<circle class="kb-alone" cx="${x}" cy="${y}" r="${r + 4.5}"/>`;
    s += `<circle class="kb-segno ${h} ${k}" cx="${x}" cy="${y}" r="${r}"/>`;
    if (mk.f) s += `<text class="kb-dito ${k === "ora" ? "pieno" : h}" x="${x}" y="${y + .5}">${esc(mk.f)}</text>`;
  }
  return s;
}
export function kbStatic(lo, hi, marks, label, small){
  const g = geo(small), n = wi(hi) - wi(lo) + 1;
  return `<svg class="kb-tocca" data-lo="${lo}" data-hi="${hi}" data-small="${small ? 1 : 0}" viewBox="0 0 ${n * g.W} ${g.FT + g.H + g.LB}" role="img" aria-label="${esc(label || "Tastiera")}"><g>${keysSVG(lo, hi, g)}</g><g class="kb-segni">${marksSVG(lo, hi, marks, g)}</g></svg>`;
}
/* Il tasto sotto il dito, dalla geometria: la tastiera intera è un solo punto da toccare, e un tasto nero
   si prende anche un po' fuori dal suo bordo (6 unità per lato), perché è più stretto del dito. */
export function tastoDa(svg, x, y){
  const ctm = svg.getScreenCTM(); if (!ctm) return null;
  const p = new DOMPoint(x, y).matrixTransform(ctm.inverse()), lo = +svg.dataset.lo, hi = +svg.dataset.hi, g = geo(svg.dataset.small === "1");
  if (p.y < 0 || p.y > g.FT + g.H) return null;
  const i = Math.floor(p.x / g.W), bianco = fromWi(wi(lo) + i);
  if (p.y < g.FT + g.BH){
    for (const [bordo, m] of [[(i + 1) * g.W, bianco + 1], [i * g.W, bianco - 1]])
      if (isBlack(m) && m >= lo - 1 && m <= hi + 1 && Math.abs(p.x - bordo) <= g.BW / 2 + 6) return m;
  }
  return bianco >= lo && bianco <= hi ? bianco : null;
}
/* Ridisegna i tasti solo se cambia la finestra; a ogni battito aggiorna solo i segni. */
export function paintKb(box, lo, hi, marks, label, small){
  const key = lo + ":" + hi + ":" + (small ? 1 : 0);
  if (box.dataset.win !== key){ box.innerHTML = kbStatic(lo, hi, marks, label, small); box.dataset.win = key; }
  else { const mk = box.querySelector(".kb-segni"); if (mk) mk.innerHTML = marksSVG(lo, hi, marks, geo(small)); }
}
/* Larghezza: i tasti bianchi tra 44 e 64 px; se non entrano, la tastiera scorre e tiene in vista la nota m. */
export function adatta(box, lo, hi, m, liscio){
  const svg = box.querySelector("svg"); if (!svg) return;
  const w = box.clientWidth, n = wi(hi) - wi(lo) + 1; if (!w) return;
  const stretta = w / n < LARGO_MIN;
  svg.style.width = stretta ? (n * LARGO_MIN) + "px" : "";
  svg.style.maxWidth = stretta ? "none" : (n * LARGO_MAX) + "px";
  box.classList.toggle("scorre", stretta);
  if (!stretta || m == null) return;
  const x = (wi(m) - wi(lo) + (isBlack(m) ? 1 : .5)) * LARGO_MIN, left = Math.max(0, Math.min(n * LARGO_MIN - w, x - w / 2));
  if (Math.abs(box.scrollLeft - left) > 2) box.scrollTo({left, behavior: liscio ? "smooth" : "auto"});
}
