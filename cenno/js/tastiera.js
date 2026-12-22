/* tastiera.js — la tastiera con i segni delle dita: al leggio, prima di suonare, in pausa e negli strumenti.
   I segni si leggono anche senza colore:
   - la mano si riconosce dal tratto: destra pieno, sinistra tratteggiato (rosso e blu sono il secondo segnale);
   - il momento dal peso: la nota di adesso è un disco pieno, la prossima ha il tratto spesso, le altre della posizione il tratto
     sottile. La forma dei tasti (angoli, contorno) è quella delle figure di Cenno: i colori stanno in app.css. */
import { wi, fromWi, isBlack, nomeDi, pc, esc } from "./teoria.js";

/* Il tasto sotto il dito, dalla geometria: la tastiera intera è un solo punto da toccare, e un tasto nero
   si prende anche un po' fuori dal suo bordo (6 unità per lato), perché è più stretto del dito. */
export function tastoDa(svg, x, y){
  const ctm = svg.getScreenCTM(); if (!ctm) return null;
  const p = new DOMPoint(x, y).matrixTransform(ctm.inverse()), lo = +svg.dataset.lo, hi = +svg.dataset.hi;
  const [W, FT, H, BW, BH] = svg.dataset.g.split(",").map(Number), g = {W, FT, H, BW, BH};
  if (p.y < 0 || p.y > g.FT + g.H) return null;
  const i = Math.floor(p.x / g.W), bianco = fromWi(wi(lo) + i);
  if (p.y < g.FT + g.BH){
    for (const [bordo, m] of [[(i + 1) * g.W, bianco + 1], [i * g.W, bianco - 1]])
      if (isBlack(m) && m > lo && m < hi && Math.abs(p.x - bordo) <= g.BW / 2 + 6) return m;
  }
  return bianco >= lo && bianco <= hi ? bianco : null;
}
/* ---------- La tastiera grande: al leggio, prima di suonare e in pausa ----------
   Tasti in proporzione, dita grandi, un punto sul do centrale e, al leggio, «do» sotto ogni do per sapere dove sei;
   prima di suonare e in pausa anche i nomi delle note segnate (quelli dei tasti neri su una seconda riga, per non accavallarsi).
   segni: [{m, f, h ("r"|"l"), k ("ora"|"poi"|"pos"), nome}]. Le misure sono unità del disegno: l'altezza dei tasti
   si adatta allo spazio che c'è, così la tastiera prende tutta la larghezza senza uscire dallo schermo. */
export const GRANDE = {W:52, H:196, BW:32, BH:120, FT:1, rB:19, rN:17, fB:31, fN:31, fNome:28, fDo:28, basso:16};
/* La tastiera da tenere in mano (prima di suonare, in pausa, negli strumenti): segni più piccoli, che non toccano i neri,
   e i nomi delle note quieti, perché non pesino quanto il titolo. Al leggio e nel conto resta GRANDE. */
export const VICINO = {H:104, BH:62, rB:14, rN:12, fB:20, fN:20, fNome:17, fDo:17, basso:10, vicino:true};
/* i neri si fermano sopra i segni dei bianchi, con 8 unità d'aria: un disco non copre mai un tasto nero */
const neriSopra = G => { G.BH = Math.min(G.BH, G.H - 2 * G.rB - G.basso - 8); return G; };
const opz = o => neriSopra(Object.assign({}, GRANDE, o));
/* VICINO è misurata su una finestra di 7 tasti bianchi. In una finestra più larga (un giro di accordi) ogni tasto
   si vede più stretto: segni, nomi e altezza crescono con la finestra, fino alle misure di GRANDE, e sullo schermo
   restano della stessa misura. */
const MISURE = ["H", "BH", "rB", "rN", "fB", "fN", "fNome", "fDo", "basso"];
function perFinestra(G, n){
  if (!G.vicino || n <= 7) return G;
  const k = n / 7;
  for (const p of MISURE) G[p] = Math.min(GRANDE[p], Math.round(G[p] * k * 10) / 10);
  return neriSopra(G);
}
/* I nomi sotto i tasti: quelli dei tasti bianchi sulla prima riga; quelli dei neri sulla prima se c'è posto, altrimenti sulla seconda;
   «do» (doNomi) sotto ogni do rimasto libero. Ritorna le etichette e quante righe servono. */
function etichette(lo, hi, segni, G){
  const out = [], x0 = m => (wi(m) - wi(lo)) * G.W, occ = [[], []], fatti = new Set();
  const largo = (t, fs) => [...t].length * fs * .56 + 10;
  const libero = (r, a, b) => occ[r].every(([c, d]) => b <= c || a >= d);
  const metti = (m, testo, fs, cls, solo1) => {
    const x = isBlack(m) ? x0(m - 1) + G.W : x0(m) + G.W / 2, w = largo(testo, fs), a = x - w / 2, b = x + w / 2;
    const r = libero(0, a, b) ? 0 : !solo1 && libero(1, a, b) ? 1 : -1; if (r < 0) return;
    occ[r].push([a, b]); out.push({x, testo, fs, cls, r}); fatti.add(m);
  };
  if (G.nomi){
    const ns = segni.filter(g => g.m >= lo - 1 && g.m <= hi + 1);
    ns.filter(g => !isBlack(g.m)).forEach(g => { if (!fatti.has(g.m)) metti(g.m, g.nome || nomeDi(g.m), G.fNome, "kb-nome"); });
    ns.filter(g => isBlack(g.m)).forEach(g => { if (!fatti.has(g.m)) metti(g.m, g.nome || nomeDi(g.m), G.fNome, "kb-nome"); });
  }
  if (G.doNomi) for (let m = lo; m <= hi; m++) if (pc(m) === 0 && !fatti.has(m)) metti(m, "do", G.fDo, "kb-nome kb-do", true);
  return {out, righe: out.some(e => e.r === 1) ? 2 : out.length ? 1 : 0};
}
const altoSotto = (lo, hi, segni, G) => { const r = etichette(lo, hi, segni, G).righe; return r ? r * (Math.max(G.fNome, G.fDo) + 8) + 8 : 0; };
function tastiGrande(lo, hi, segni, G){
  const x0 = m => (wi(m) - wi(lo)) * G.W;
  let s = "";
  for (let m = lo; m <= hi; m++) if (!isBlack(m)){
    s += `<rect class="kb-b" x="${x0(m) + .75}" y="${G.FT}" width="${G.W - 1.5}" height="${G.H}"/>`;
    if (m === 60 && !(G.nomi && segni.some(g => g.m === 60))) s += `<circle class="kb-dc" cx="${x0(m) + G.W / 2}" cy="${G.FT + G.H - 9}" r="5"/>`;
  }
  s += `<g class="kb-tinte">${tinte(lo, hi, segni, G)}</g>`;
  // ai bordi niente mezzi neri: la finestra comincia e finisce su un tasto bianco intero
  for (let m = lo + 1; m < hi; m++) if (isBlack(m)) s += `<rect class="kb-n" x="${x0(m - 1) + G.W - G.BW / 2}" y="${G.FT}" width="${G.BW}" height="${G.BH}"/>`;
  return s;
}
/* il tasto bianco della nota di adesso, tinto col colore della mano: un segnale in più, oltre al disco pieno (sotto i neri) */
function tinte(lo, hi, segni, G){
  const x0 = m => (wi(m) - wi(lo)) * G.W;
  return segni.filter(g => g.k === "ora" && !isBlack(g.m) && g.m >= lo && g.m <= hi)
    .map(g => `<rect class="kb-tinta ${g.h === "l" ? "l" : "r"}" x="${x0(g.m) + .75}" y="${G.FT}" width="${G.W - 1.5}" height="${G.H}"/>`).join("");
}
function segniGrande(lo, hi, segni, G){
  const x0 = m => (wi(m) - wi(lo)) * G.W, riga = Math.max(G.fNome, G.fDo) + 8, y1 = G.FT + G.H + riga;
  let s = "";
  for (const g of segni){
    if (g.m < lo - 1 || g.m > hi + 1) continue;
    const N = isBlack(g.m), r = N ? G.rN : G.rB, x = N ? x0(g.m - 1) + G.W : x0(g.m) + G.W / 2,
      y = N ? G.FT + G.BH - r - 8 : G.FT + G.H - r - G.basso, h = g.h === "l" ? "l" : "r", k = g.k || "pos";
    if (k === "ora" && N) s += `<rect class="kb-tinta-n ${h}" x="${x0(g.m - 1) + G.W - G.BW / 2}" y="${G.FT}" width="${G.BW}" height="${G.BH}"/>`;
    if (k === "ora" && h === "l") s += `<circle class="kb-alone" cx="${x}" cy="${y}" r="${r + 6}"/>`;
    s += `<circle class="kb-segno ${h} ${k}" cx="${x}" cy="${y}" r="${r}"/>`;
    if (g.f !== "" && g.f != null) s += `<text class="kb-dito ${k === "ora" ? "pieno" : h}" x="${x}" y="${y + 1}" style="font-size:${N ? G.fN : G.fB}px">${esc(g.f)}</text>`;
  }
  for (const e of etichette(lo, hi, segni, G).out) s += `<text class="${e.cls}" x="${e.x}" y="${y1 + e.r * riga}" style="font-size:${e.fs}px">${esc(e.testo)}</text>`;
  return s;
}
export function kbGrande(lo, hi, segni, o = {}){
  const n = wi(hi) - wi(lo) + 1, G = perFinestra(opz(o), n), alto = G.FT + G.H + altoSotto(lo, hi, segni, G);
  return `<svg class="kb-grande${G.vicino ? " kb-vicino" : ""}${G.tocca ? " kb-tocca" : ""}" data-lo="${lo}" data-hi="${hi}" data-g="${[G.W, G.FT, G.H, G.BW, G.BH].join(",")}" viewBox="0 0 ${n * G.W} ${alto}" role="img" aria-label="${esc(G.label || "Tastiera")}"><g>${tastiGrande(lo, hi, segni, G)}</g><g class="kb-segni">${segniGrande(lo, hi, segni, G)}</g></svg>`;
}
/* Disegna nel riquadro box. Con o.adatta l'altezza dei tasti viene dallo spazio del riquadro, o da o.alto se il riquadro
   abbraccia il disegno (tra o.Hmin e o.Hmax);
   se finestra e misure non cambiano, si riscrivono solo i segni (a ogni colpo). */
export function dipingiGrande(box, lo, hi, segni, o = {}){
  const n = wi(hi) - wi(lo) + 1, G = perFinestra(opz(o), n);
  if (G.adatta){
    const w = box.clientWidth, hh = G.alto || box.clientHeight;
    // al leggio (minPx) cifre e nomi non scendono sotto quel corpo sullo schermo: con una finestra larga, come il giro a due mani,
    // crescono nel disegno, e i tondi con loro (contratto «Al leggio»: niente sotto i 24 px)
    if (w && G.minPx){ const f = Math.ceil(G.minPx * n * G.W / w);
      if (f > G.fB){ G.fB = G.fN = f; G.rB = Math.max(G.rB, Math.round(f * .62)); G.rN = Math.max(G.rN, Math.round(f * .55)); }
      G.fDo = Math.max(G.fDo, f); G.fNome = Math.max(G.fNome, f); }
    if (w && hh){ const sc = w / (n * G.W), H = Math.round(Math.max(G.Hmin || 110, Math.min(G.Hmax || 320, hh / sc - G.FT - altoSotto(lo, hi, segni, G) - 2))); G.H = H; G.BH = Math.round(H * .61); neriSopra(G); }
  }
  const key = [lo, hi, G.H, G.BH, G.fB, G.fDo, G.nomi ? 1 : 0, G.doNomi ? 1 : 0, etichette(lo, hi, segni, G).righe].join(":");
  if (box.dataset.win !== key){ box.innerHTML = kbGrande(lo, hi, segni, G); box.dataset.win = key; }
  else {
    const g = box.querySelector(".kb-segni"); if (g) g.innerHTML = segniGrande(lo, hi, segni, G);
    const t = box.querySelector(".kb-tinte"); if (t) t.innerHTML = tinte(lo, hi, segni, G);
    const sv = box.querySelector("svg"); if (sv && G.label) sv.setAttribute("aria-label", G.label);
  }
}
