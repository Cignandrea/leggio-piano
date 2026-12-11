/* leggio.js — mentre suoni: quattro cose grandi (la fase, il conto, la tastiera, il poi) e la pausa.
   Da chiuso una colonna; da aperto a sinistra il tempo (il conto, i cerchi, il poi), a destra che cosa suonare
   (la fase, la tastiera, la pausa); nel giro a sinistra il basso e a destra l'accordo, come le mani.
   La tastiera mostra solo la posizione della mano di adesso, in una finestra che non scorre a ogni nota.
   Si aggiorna a ogni colpo attraverso i ganci del motore (kb, giro, colpo, attacco, conta). */
import { st, R } from "./stato.js";
import { curBlock, curFig, groupOf, fasiOf, phaseNow, targetOf, countOf, isGiro, giroOf, chordsOf, giroWin, sameRh } from "./blocchi.js";
import { posizioni, primeNote, finestraFase, guida } from "./flusso.js";
import { dipingiGrande } from "./tastiera.js";
import { wi, fromWi } from "./teoria.js";
import { h, $, $$, azione, metti } from "./dom.js";

const MANO = {r: "destra", l: "sinistra"}, DITA = ["", "pollice", "indice", "medio", "anulare", "mignolo"];
let attaccoN = 0;           // il colpo d'attacco in corso (1–4), 0 se non c'è

/* ---------- Le parole ---------- */
export const nomeFase = b => fasiOf(b)[phaseNow(b)].nome || b.titolo;
/* Il nome di una fase dentro una frase («parti da …», «poi …»): con la minuscola, come «Ora: …» del motore; i giri tengono il loro nome. */
export const nelTesto = (f, b) => !f || !f.nome ? (b ? b.titolo : "") : f.giro ? f.nome : f.nome.charAt(0).toLowerCase() + f.nome.slice(1);
/* Il conto: le volte se sono più di una, altrimenti le fasi; niente se c'è una volta sola di una fase sola. */
export function conta(b){
  const F = fasiOf(b), i = phaseNow(b), N = targetOf(b, F[i]), n = Math.min(countOf(b, i) + 1, N);
  if (N > 1) return {cosa: "volta", n, di: N};
  if (F.length > 1) return {cosa: "fase", n: i + 1, di: F.length};
  return null;
}
export const contaEl = (c, id) => h("p", {class: "conta", id}, c ? [h("span", null, c.cosa + " "), h("b", null, String(c.n)), ` di ${c.di}`] : null);
/* Che cosa viene dopo la volta di adesso. */
export function poi(b){
  const F = fasiOf(b), i = phaseNow(b), resta = targetOf(b, F[i]) - countOf(b, i) - 1;
  if (resta >= 1) return resta === 1 ? "ancora una volta" : `ancora ${resta} volte`;
  if (i + 1 < F.length) return F[i + 1].nome ? nelTesto(F[i + 1]) : `fase ${i + 2}`;
  return "fine del blocco";
}
/* Il preavviso: nell'ultima battuta dell'ultima volta di una fase, se ne viene un'altra. */
function preavviso(b){
  const F = fasiOf(b), i = phaseNow(b);
  return !!(R.running && R.colpo && R.colpo.resta <= 4 && i + 1 < F.length && countOf(b, i) + 1 >= targetOf(b, F[i]));
}

/* ---------- I segni sulla tastiera ---------- */
function figura(b, F, hd){
  const {P, dove} = posizioni(F, hd), g = groupOf(b, F), G = F.groups[g], L = G.steps.length, s = R.step;
  const k = (dove[g] && dove[g][Math.max(0, s)]) || 0, pos = P[k];
  if (!pos) return {k: 0, P, segni: []};
  const mk = (n, kk) => ({m: n.m, f: n.f, h: hd, k: kk, nome: n.nome}), mie = ns => (ns || []).filter(n => n.h === hd), out = new Map();
  pos.note.forEach(n => out.set(n.m, mk(n, "pos")));
  if (s < 0) mie(G.steps[0]).forEach(n => out.set(n.m, mk(n, "poi")));
  else if (guida(b)){
    const dopo = s + 1 < L ? G.steps[s + 1] : g + 1 < F.groups.length ? F.groups[g + 1].steps[0] : null;
    mie(dopo).forEach(n => out.set(n.m, mk(n, "poi")));
    mie(G.steps[s]).forEach(n => out.set(n.m, mk(n, "ora")));
  }
  return {k, P, segni: [...out.values()]};
}
function finestraFigura(F, hd, k, n){
  const {P} = posizioni(F, hd);
  if (!P.length) return [60, 74];
  const gruppi = P.map((p, i) => [...p.note.keys(), ...(P[i + 1] ? primeNote(F, P[i + 1], hd).map(x => x.m) : [])]);
  return finestraFase(gruppi, k, n);
}
const dettaPosizione = (segni, hd, k, n) => `Mano ${MANO[hd]}, posizione ${k + 1} di ${n}: ` +
  segni.slice().sort((a, b) => a.m - b.m).map(x => `${x.nome || ""} ${DITA[x.f] || ""}`.trim()).join(", ");

function giro(b, hd){
  const g = giroOf(b), C = chordsOf(g), W = giroWin(C), i = (st.S.giroPos[b.id] || 0) % C.length, ch = C[i], nx = C[i + 1];
  const running = R.step >= 0, ultimo = running && R.step === ch.beats - 1, on = guida(b);
  const cur = hd === "r" ? ch.rh : ch.bass, dopo = nx ? (hd === "r" ? nx.rh : nx.bass) : [];
  const out = new Map(), mk = (n, kk) => ({m: n.m, f: n.f, h: hd, k: kk, nome: n.nome});
  if (ultimo && on) dopo.forEach(n => out.set(n.m, mk(n, "poi")));
  cur.forEach(n => out.set(n.m, mk(n, !running ? "poi" : on ? "ora" : "pos")));
  const lo = hd === "r" ? W.r : W.l;
  return {lo, hi: fromWi(wi(lo) + W.n - 1), segni: [...out.values()], ch};
}

/* ---------- La schermata ---------- */
export function vistaLeggio(sx, dx, largo){
  const b = curBlock(), gi = isGiro(b), F = gi ? null : curFig(), mani = gi ? ["r", "l"] : F.hands;
  const fase = h("div", {class: "c-verdetto fase-ora"}, h("p", {class: "fase c-verdetto__frase", id: "fase"}, nomeFase(b)));
  const riga = h("div", {class: "riga conta-riga"}, contaEl(conta(b), "conta"), h("div", {class: "battiti", id: "battiti", "aria-hidden": "true"}));
  const poiEl = h("p", {class: "poi", id: "poi"});
  const accordo = gi ? h("div", {class: "accordo", id: "accordo"}, h("span", {class: "accordo__sigla", id: "sigla"}),
    h("div", {class: "accordo__dx"}, h("p", {class: "accordo__nome", id: "accordo-nome"}), poiEl)) : null;
  const kb = hd => h("div", {class: "kb-mano"},
    mani.length > 1 ? h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), gi ? (hd === "r" ? "destra, l'accordo" : "sinistra, il basso") : MANO[hd]) : null,
    h("div", {class: "kb-box", "data-mano": hd}));
  const pausa = h("div", {class: "spinto pausa-box"}, azione("Pausa", "pausa", "secondaria", {class: "c-azione largo pausa-tocco"}),
    h("p", {class: "suggerimento"}, "o tocca dove vuoi · spazio · pedale"));
  if (!largo){
    metti(sx, fase, riga, accordo, h("div", {class: "tastiere"}, mani.map(kb)), gi ? null : h("div", {class: "poi-box"}, poiEl), pausa);
    metti(dx);
  } else if (gi){
    metti(sx, fase, riga, h("div", {class: "tastiere"}, kb("l")));
    metti(dx, accordo, h("div", {class: "tastiere"}, kb("r")), pausa);
  } else {
    metti(sx, riga, mani.length > 1 ? h("div", {class: "tastiere"}, kb("l")) : null, h("div", {class: "spinto poi-box"}, poiEl));
    metti(dx, fase, h("div", {class: "tastiere"}, kb(mani.length > 1 ? "r" : mani[0])), pausa);
  }
  requestAnimationFrame(aggiornaLeggio);
}

/* A ogni colpo: i segni della tastiera, il conto, i cerchi, il poi. */
export function aggiornaLeggio(){
  const b = curBlock(); if (!b || R.modo !== "leggio" || !$("#battiti")) return;
  const gi = isGiro(b), avviso = preavviso(b);
  if (gi){
    let ch = null;
    ["r", "l"].forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
      const t = giro(b, hd); ch = t.ch;
      dipingiGrande(box, t.lo, t.hi, t.segni, {doNomi: true, adatta: true, Hmax: 300, label: hd === "r" ? `Mano destra: ${t.ch.nome}` : `Mano sinistra, il basso: ${t.ch.bass.map(n => n.nome).join(" e ")}`}); });
    const g = giroOf(b), C = chordsOf(g), i = (st.S.giroPos[b.id] || 0) % C.length, nx = C[i + 1];
    const tiene = ch.slash && i > 0 && sameRh(C[i - 1], ch);
    $("#sigla").textContent = ch.disp;
    $("#accordo-nome").textContent = tiene ? `solo il basso: ${ch.bass[0].nome}` : ch.nome;
    const dopo = poi(b), p = $("#poi"); // a fine giro: da capo se resta un'altra volta, altrimenti la fase dopo o la fine
    p.replaceChildren(h("span", null, "poi "), nx ? nx.disp : /^ancora/.test(dopo) ? `da capo, ${C[0].disp}` : dopo);
    p.classList.toggle("poi--forte", avviso);
  } else {
    const F = curFig(); if (!F) return;
    F.hands.forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
      const t = figura(b, F, hd), [lo, hi] = finestraFigura(F, hd, t.k, 10);
      dipingiGrande(box, lo, hi, t.segni, {doNomi: true, adatta: true, Hmax: 320, label: dettaPosizione(t.segni, hd, t.k, t.P.length)}); });
    const p = $("#poi"); p.replaceChildren(h("span", null, "poi "), poi(b)); p.classList.toggle("poi--forte", avviso);
  }
  battiti(b, avviso);
}
/* I cerchi: all'attacco si riempiono 1, 2, 3, 4; mentre suoni si accende il colpo; nel preavviso contano 4, 3, 2, 1. */
function battiti(b, avviso){
  const el = $("#battiti"); if (!el) return;
  let n = 4, acceso = j => false, nome = () => "", modo = "";
  if (attaccoN){ modo = "conto"; acceso = j => j < attaccoN; nome = j => String(j + 1); }
  else if (avviso){ modo = "conto giu"; const r = R.colpo.resta; acceso = j => j <= 4 - r; nome = j => String(4 - j); }
  else if (R.running && R.colpo){
    if (isGiro(b)){ const C = chordsOf(giroOf(b)), ch = C[(st.S.giroPos[b.id] || 0) % C.length]; n = ch.beats; acceso = j => j === R.step; }
    else { const c = R.colpo.n % 4; acceso = j => j === c; }
  }
  if (el.children.length !== n) el.replaceChildren(...Array.from({length: n}, () => h("i")));
  el.className = "battiti" + (modo ? " " + modo : "");
  [...el.children].forEach((x, j) => { x.classList.toggle("acceso", acceso(j)); const t = nome(j); if (x.textContent !== t) x.textContent = t; });
}
export function colpo(n, resta){ R.colpo = {n, resta}; if (R.modo === "leggio") aggiornaLeggio(); }
/* Il conto e il poi dopo una volta; il lampo su ciò che è appena cambiato (una volta finita, una fase nuova). */
export function aggiornaConta(){
  const b = curBlock(), el = $("#conta"); if (!b || !el) return;
  R.colpo = null; el.replaceWith(contaEl(conta(b), "conta"));
  const f = $("#fase"); if (f) f.textContent = nomeFase(b);
  aggiornaLeggio();
}
export function attaccoLeggio(text, tipo, ms){
  clearTimeout(R.pillT);
  const spegni = () => { $$(".lampo").forEach(x => x.classList.remove("lampo")); };
  spegni();
  if (text == null){ attaccoN = 0; R.colpo = null; aggiornaLeggio(); return; }
  if (tipo === "conto"){ attaccoN = +text || 0; R.colpo = null; aggiornaLeggio(); }
  else { const t = $(tipo === "fase" ? "#fase" : "#conta"); if (t) t.classList.add("lampo"); if (ms) R.pillT = setTimeout(spegni, ms); }
}
