/* blocchi.js — il modello di un esercizio (nei dati si chiama blocco): fasi, volte, figure, giri, scale e quiz.
   Lo stato vive in st (stato.js), così lo condividono la seduta e gli esercizi aperti da soli. */
import { st } from "./stato.js";
import { giroIn } from "./armonia.js";
import { wi, fromWi, wUp, isBlack, midiOf, parseChord, scala, scDita, SC_TON, scOk, clone } from "./teoria.js";
/* Senza la sessione (la prima apertura senza rete) non ci sono blocchi: i comandi devono rispondere lo stesso. */
export const blocks = () => st.SOLO ? [st.SOLO] : st.PLAN ? st.PLAN.blocchi : [];
export const allBlocks = () => (st.PLAN ? st.PLAN.blocchi : []).concat(st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []);
export const curBlock = () => blocks()[st.S.cur] || null;
export const fasiOf = b => (b.fasi && b.fasi.length) ? b.fasi : [{nome: ""}];
export const sk = b => b._lib || b.id;
export const bpmOf = b => st.S.bpm[sk(b)] || b.bpm || 60;
export const isQuiz = b => !!(b && b.widget && b.widget.tipo === "gradi");
export const targetOf = (b, f) => f.rip || (hasBeat(b) ? 3 : 1);
export const repsOf = b => st.S.rep[b.id] || (st.S.rep[b.id] = []);
export const countOf = (b, i) => repsOf(b)[i] || 0;
export const phaseNow = b => Math.min(st.S.ph[b.id] || 0, fasiOf(b).length - 1);
export const blockComplete = b => !!b && fasiOf(b).every((f, i) => countOf(b, i) >= targetOf(b, f));
export function estSec(b){
  return fasiOf(b).reduce((a, f) => {
    const N = targetOf(b, f), beat = 60 / bpmOf(b);
    if (isFig(b)){ const F = buildFig(figSpecOf(b, f.variante), f.mano || "r"); return a + N * (F.groups.length * F.groups[0].steps.length * valOf(b, F) + 4) * beat + 3; }
    if (isGiro(b)){ const g = b.giri.find(x => x.id === f.giro) || b.giri[0]; return a + N * (chordsOf(g).reduce((t, c) => t + c.beats, 0) + (g.tempo || 4)) * beat + 3; }
    return a + N * (isQuiz(b) ? 120 : 60);
  }, 0);
}
export const estMin = b => Math.max(1, Math.round(estSec(b) / 60));
export function figSpecOf(b, varId){
  if (isScale(b)) return scaleSpec(b, varId);
  if (b.figuraDa){ const pool = b._lib ? (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []).concat(st.PLAN ? st.PLAN.blocchi : []) : allBlocks();
    const src = pool.find(x => x.id === b.figuraDa); if (src && src !== b) return figSpecOf(src, varId); }
  if (b.varianti && b.varianti.length) return (b.varianti.find(v => v.id === varId) || b.varianti[0]).figura;
  return b.figura || null;
}
export const isFig = b => !!figSpecOf(b);
export const isGiro = b => !!(b && b.widget && b.widget.tipo === "giro" && b.giri && b.giri.length);
export const hasBeat = b => isFig(b) || isGiro(b);
export const isMetro = b => !!(b && b.bpm && !hasBeat(b) && !(b.widget && b.widget.tipo));
/* I battiti di una battuta: quattro, o quanti ne ha la canzone. */
export const tempoDi = b => isGiro(b) ? giroOf(b).tempo || 4 : 4;
export function giroOf(b){ const ph = fasiOf(b)[phaseNow(b)]; return b.giri.find(g => g.id === ph.giro) || b.giri[0]; }
export const GIRC = new WeakMap();
export function giroWin(C){
  const r = C.flatMap(c => c.rh.map(n => n.m)), l = C.flatMap(c => c.bass.map(n => n.m));
  const top = Math.max(...r), lo = Math.min(...r.map(wi)), hi = wi(top) + (isBlack(top) ? 1 : 0);
  const ll = Math.min(...l.map(wi)), topL = Math.max(...l), hiL = wi(topL) + (isBlack(topL) ? 1 : 0);
  const n = Math.max(8, hi - lo + 1, hiL - ll + 1);
  return {r: fromWi(lo), l: fromWi(ll), n};
}
export function chordsOf(g){ let c = GIRC.get(g); if (!c){ c = g.gradi ? giroIn(g.gradi, g.ton, g.tempo) : (g.accordi || []).map(x => { const m = /^(.*?)(?::(\d+))?$/.exec(String(x).trim()), ch = parseChord(m[1]); if (ch) ch.beats = m[2] ? Math.max(1, +m[2]) : (g.battiti || 4); return ch; }).filter(Boolean); GIRC.set(g, c); } return c; }
export const sameRh = (a, b) => !!(a && b) && a.rh.map(n => n.m).join() === b.rh.map(n => n.m).join();
export const phaseOf = b => fasiOf(b)[phaseNow(b)];
export const FIGC = new WeakMap();
export function buildFig(spec, mano){
  let c = FIGC.get(spec); if (!c){ c = {}; FIGC.set(spec, c); }
  if (c[mano]) return c[mano];
  const want = mano === "rl" ? ["r","l"] : [mano];
  const hands = want.filter(h => spec.mani && spec.mani[h]);
  const missing = want.filter(h => !(spec.mani && spec.mani[h]));
  const NG = Math.max(1, spec.gruppi || 1), passo = spec.passo || 1, groups = [];
  const arr = x => Array.isArray(x) ? x : [x];
  for (let g = 0; g < NG; g++){
    const per = {};
    hands.forEach(h => { const H = spec.mani[h];
      if (H.note){ per[h] = H.note.map((n, i) => ({m:n.m, nome:n.nome, f:H.dita[i], h})); return; }
      const base = wUp(midiOf(H.base), g * passo); per[h] = H.tasti.map((o, i) => ({m:wUp(base, o), f:H.dita[i], h})); });
    const steps = [];
    for (let k = 0; k < spec.seq.length; k++) steps.push(hands.flatMap(h => arr((spec.mani[h].seq || spec.seq)[k]).map(i => per[h][i]).filter(Boolean)));
    groups.push({per, steps});
  }
  const win = {};
  hands.forEach(h => { let span = 0; groups.forEach(G => { const w = G.per[h].map(n => wi(n.m)); span = Math.max(span, Math.max(...w) - Math.min(...w) + 1); }); win[h] = Math.max(8, span + 2); });
  return (c[mano] = {hands, missing, groups, win, spec});
}
export function curFig(){ const b = curBlock(); if (!b || !isFig(b)) return null; const ph = phaseOf(b); return buildFig(figSpecOf(b, ph.variante), ph.mano || "r"); }
export const groupOf = (b, F) => Math.min(st.S.group[b.id] || 0, F.groups.length - 1);
export const valOf = (b, F) => { const V = (F && F.spec.valori) || [1]; const v = st.S.vsel[sk(b)]; return V.includes(v) ? v : V[0]; };
export const scTons = b => SC_TON.filter(t => { const d = b.widget.dita[t]; return d && scOk(d.d) && scOk(d.s); });
export const isScale = b => !!(b && b.widget && b.widget.tipo === "scale" && b.widget.dita && scTons(b).length);
export function scSel(b){
  const o = (st.S.scala || {})[sk(b)] || {}, T = scTons(b);
  return {ton: T.includes(o.ton) ? o.ton : T.includes(b.widget.ton) ? b.widget.ton : T[0], ott: o.ott === 1 || o.ott === 2 ? o.ott : b.widget.ottave === 1 ? 1 : 2};
}
/* Dita salendo su «ott» ottave. mano "r": dopo ogni pollice si conta in su (1-2-3…); mano "l": verso ogni pollice si conta in giù (…3-2-1).
   Le note prima del primo pollice e dopo l'ultimo tengono le dita scritte per un'ottava (l'attacco e l'arrivo). */
export const SCC = new Map();
/* La figura di una scala: D sono le dita di un'ottava ({d, s}), v il verso («apre» e «chiude»: le due mani a specchio). */
export function figuraScala(D, ton, ott, v = "su", valori = [1]){
  const s = scala(ton), N = 7 * ott + 1, contr = v === "apre" || v === "chiude";
  const note = base => Array.from({length:N}, (_, i) => ({m: base + 12 * Math.floor(i / 7) + s[i % 7].m - s[0].m, nome: s[i % 7].nome}));
  const up = Array.from({length:N}, (_, i) => i), su = up.concat(up.slice(0, -1).reverse()), giu = su.map(i => N - 1 - i);
  // Destra dalla tonica sopra il do centrale; sinistra un'ottava sotto. Nel moto contrario la sinistra scende da lì.
  const r = {note: note(s[0].m), dita: scDita(D.d, "r", ott)};
  const l = {note: note(s[0].m - 12 * (contr ? ott + 1 : 1)), dita: scDita(D.s, "l", ott)};
  if (contr) l.seq = v === "apre" ? giu : su;
  return {scala:true, ton, ott, volta:N - 1, gruppi:1, passo:1, valori, seq: v === "giu" || v === "chiude" ? giu : su, mani:{r, l}};
}
export function scaleSpec(b, varId){
  const v = ["su","giu","apre","chiude"].includes(varId) ? varId : "su", {ton, ott} = scSel(b), D = b.widget.dita[ton], key = [sk(b), ton, ott, v, D.d, D.s].join("|");
  let sp = SCC.get(key); if (!sp) SCC.set(key, sp = figuraScala(D, ton, ott, v));
  return sp;
}
export function newRound(q){ const a = [0,1,2,3,4,5,6]; for (let i = 6; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } a.sort((x, y) => (q.err[y] || 0) - (q.err[x] || 0)); q.queue = a; q.done = []; q.rev = false; }
export function qz(id){ let q = st.S.quiz[id]; if (!q || !Array.isArray(q.queue)){ q = st.S.quiz[id] = {err: (q && Array.isArray(q.err)) ? q.err : [0,0,0,0,0,0,0], queue:null, done:[], rev:false, last:0}; newRound(q); } return q; }
export function quizTime(b, q){ const now = Date.now(); if (q.last) addPlayed(b, Math.min(60, (now - q.last) / 1000)); q.last = now; }
export const addPlayed = (b, sec) => { st.S.played[b.id] = (st.S.played[b.id] || 0) + sec; };
export const soloTesto = b => !(isFig(b) || isGiro(b) || (b.widget && (b.widget.tipo === "gradi" || b.widget.tipo === "sus")) || isMetro(b));
