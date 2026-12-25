/* leggio.js — mentre suoni, a settanta centimetri dagli occhi: la fase, la volta, la tastiera (la cosa più grande), i battiti e
   che cosa viene poi. Niente giallo: il battito di adesso è inchiostro pieno, i colori sono solo quelli delle mani.
   Da chiuso una colonna; da aperto a sinistra le parole, a destra la tastiera e i battiti. La tastiera mostra solo la posizione
   della mano di adesso, in una finestra che non scorre a ogni nota. Un tocco dove vuoi mette in pausa: lo dice l'ultima riga,
   che è anche il comando per la tastiera del computer e il lettore di schermo.
   Si aggiorna a ogni colpo attraverso i ganci del motore (kb, giro, colpo, attacco, conta). */
import { st, R } from "./stato.js";
import { curBlock, curFig, groupOf, fasiOf, phaseNow, targetOf, countOf, isGiro, giroOf, tempoDi, chordsOf, giroWin, sameRh } from "./blocchi.js";
import { posizioni, primeNote, finestraFase, guida } from "./flusso.js";
import { dipingiGrande } from "./tastiera.js";
import { wi, fromWi } from "./teoria.js";
import { colpo as colpoDi } from "./armonia.js";
import { h, $, $$, metti, passi } from "./dom.js";
import { battitiEl, accendi } from "./palco.js";
import { nomeFase, nelTesto } from "./prima.js";

const MANO = {r: "destra", l: "sinistra"}, DITA = ["", "pollice", "indice", "medio", "anulare", "mignolo"];
let attaccoN = 0;           // il colpo d'attacco in corso (1–4), 0 se non c'è

/* ---------- Le parole ---------- */
/* Il conto: le volte se sono più di una, altrimenti le fasi; niente se c'è una volta sola di una fase sola. */
export function contaTesto(b){
  const F = fasiOf(b), i = phaseNow(b), N = targetOf(b, F[i]); if (b.conta) return b.conta;
  return N > 1 ? `volta ${Math.min(countOf(b, i) + 1, N)} di ${N}` : F.length > 1 ? `fase ${i + 1} di ${F.length}` : "";
}
/* Che cosa viene dopo la volta di adesso. */
function poi(b){
  const F = fasiOf(b), i = phaseNow(b), resta = targetOf(b, F[i]) - countOf(b, i) - 1;
  if (resta >= 1) return resta === 1 ? "ancora una volta" : `ancora ${resta} volte`;
  return i + 1 < F.length ? nelTesto(F[i + 1], i + 1) : "hai finito";
}
/* Il preavviso: nell'ultima battuta dell'ultima volta di una fase, se ne viene un'altra. */
function preavviso(b){
  const F = fasiOf(b), i = phaseNow(b);
  return !!(R.running && R.colpo && R.colpo.resta <= tempoDi(b) && i + 1 < F.length && countOf(b, i) + 1 >= targetOf(b, F[i]));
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
  const suona = !g.ritmo || g.ritmo === "lungo" || !running || colpoDi(g.ritmo, R.step, ch.beats).includes(hd === "r" ? "a" : "b"); // col ritmo una mano per volta
  cur.forEach(n => out.set(n.m, mk(n, !running ? "poi" : on && suona ? "ora" : "pos")));
  const lo = hd === "r" ? W.r : W.l;
  return {lo, hi: fromWi(wi(lo) + W.n - 1), segni: [...out.values()], ch};
}

/* ---------- La schermata ---------- */
export function vistaLeggio(b, posto){
  const gi = isGiro(b), F = fasiOf(b), i = phaseNow(b), mani = gi ? (F[i].mano ? [F[i].mano] : ["r", "l"]) : curFig().hands.length > 1 ? ["r", "l"] : curFig().hands;
  const kb = hd => h("div", {class: "kb-mano"}, mani.length > 1 ? h("p", {class: "sr"}, gi ? (hd === "r" ? "destra, l'accordo" : "sinistra, il basso") : MANO[hd]) : null, h("div", {class: "kb-box", "data-mano": hd}));
  return [
    h("div", {class: "l-testa"}, posto ? passi(posto.n, posto.di, posto.fatto) : null),
    h("div", {class: "l-parole"},
      h("h1", {class: "l-fase", id: "fase", tabindex: "-1"}, nomeFase(F[i], i)), h("p", {class: "l-secondo", id: "conta"}, contaTesto(b)),
      gi ? h("div", {class: "l-accordo"}, h("b", {id: "sigla"}), h("span", {id: "accordo-nome"})) : null),
    h("div", {class: "l-tastiere"}, mani.map(kb)),
    battitiEl(tempoDi(b), "battiti"),
    h("p", {class: "l-secondo l-poi", id: "poi"}),
    h("button", {type: "button", class: "l-tocco", "data-act": "pausa"}, "Tocca lo schermo per la pausa")];
}

/* ---------- Tutto in una schermata ----------
   Il leggio non scorre: tutto sta insieme nello schermo. Se non ci sta (una finestra piccola, il testo ingrandito dal telefono, un
   nome di fase lungo, il giro con due tastiere), prima si stringono gli spazi (data-stretto), poi le misure scendono tutte
   insieme di quanto basta (--l-zoom, app.css). Si rifà all'ingresso, quando cambiano finestra, fase o volta, e a un colpo solo se
   qualcosa ha smesso di starci. */
const ZOOM_MIN = .4;
let adattando = false, arreso = false; // arreso: nemmeno al minimo ci sta, e non si riprova a ogni colpo
let moto = [];                         // finché la tastiera scorre al suo posto (suona.js) le misure non valgono
export const inMoto = animazioni => { moto = animazioni; };
const pagina = () => $("#suona > .c-pagina");
const largo = el => el.scrollWidth <= el.clientWidth + 1, alto = el => el.scrollHeight <= el.clientHeight + 1;
const ciSta = () => { const p = pagina(), t = $(".l-tastiere", p); return largo(p) && alto(p) && largo(t) && alto(t) && largo($(".l-parole", p)); };
function zoom(k){
  pagina().style.setProperty("--l-zoom", String(k));
  $$(".kb-box").forEach(x => { delete x.dataset.win; });
  aggiornaLeggio();
}
export function adattaLeggio(){
  if (R.modo !== "leggio" || !$("#battiti") || adattando) return;
  adattando = true; moto.forEach(x => x.finish());
  try {
    const p = pagina(); p.removeAttribute("data-stretto"); zoom(1);
    if (!ciSta()){ p.setAttribute("data-stretto", ""); zoom(1); }
    if (!ciSta()){
      let lo = ZOOM_MIN, hi = 1;
      for (let i = 0; i < 6; i++){ const k = (lo + hi) / 2; zoom(k); if (ciSta()) lo = k; else hi = k; }
      zoom(Math.floor(lo * 100) / 100);
    }
    arreso = !ciSta();
  } finally { adattando = false; }
}
/* L'altezza che ogni tastiera può prendere: lo spazio della loro riga, diviso fra le mani. */
function altoTastiera(){
  const a = $(".l-tastiere"), n = a.children.length;
  return Math.max(0, (a.clientHeight - (parseFloat(getComputedStyle(a).rowGap) || 0) * (n - 1)) / n - 4);
}
/* A ogni colpo: prima le parole e i battiti, poi la tastiera, che prende l'altezza che resta. */
export function aggiornaLeggio(){
  const b = curBlock(); if (!b || R.modo !== "leggio" || !$("#battiti")) return;
  const gi = isGiro(b), avviso = preavviso(b), F = gi ? null : curFig();
  if (!gi && !F) return;
  const p = $("#poi");
  if (gi){
    const C = chordsOf(giroOf(b)), i = (st.S.giroPos[b.id] || 0) % C.length, ch = C[i], nx = C[i + 1];
    const tiene = ch.slash && i > 0 && sameRh(C[i - 1], ch);
    $("#sigla").textContent = ch.disp;
    $("#accordo-nome").textContent = tiene ? `solo il basso: ${ch.bass[0].nome}` : ch.grado ? `${ch.nome}, ${ch.grado}` : ch.nome;
    const dopo = poi(b); // a fine giro: da capo se resta un'altra volta, altrimenti la fase dopo o la fine
    const viene = nx ? nx.disp : /^ancora/.test(dopo) ? C[0].disp : ""; // la sigla che viene è ciò che si legge suonando: grande quanto quella di adesso
    metti(p, nx ? "Poi " : viene ? "Poi da capo, " : "Poi " + dopo, viene ? h("b", null, viene) : null);
  } else p.textContent = b.guidato && attaccoN ? "Ascolta il conto, poi suona" : "Poi " + poi(b);
  p.toggleAttribute("data-forte", avviso || !!(b.guidato && attaccoN));
  battiti(b, avviso && !b.guidato); // a chi comincia i numeri non si girano mai: sarebbero un altro conto da capire
  const altezza = altoTastiera();
  if (gi) ["r", "l"].forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
    const t = giro(b, hd);
    dipingiGrande(box, t.lo, t.hi, t.segni, {doNomi: true, adatta: true, alto: altezza, Hmax: 300, minPx: 24, label: hd === "r" ? `Mano destra: ${t.ch.nome}` : `Mano sinistra, il basso: ${t.ch.bass.map(n => n.nome).join(" e ")}`}); });
  else F.hands.forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
    const t = figura(b, F, hd), [lo, hi] = finestraFigura(F, hd, t.k, 7);
    dipingiGrande(box, lo, hi, t.segni, {doNomi: true, adatta: true, alto: altezza, Hmax: 320, minPx: 24, label: dettaPosizione(t.segni, hd, t.k, t.P.length)}); });
  if (!adattando && !arreso && !moto.some(x => x.playState === "running") && !ciSta()) adattaLeggio(); // un «poi» più lungo o un accordo col nome lungo: si rifà la misura
}
/* I battiti: una casella per battito (nel giro, quanti sono quelli dell'accordo). All'attacco si accendono 1, 2, 3, 4 (o 1, 2, 3 se si conta in tre); mentre
   suoni quello di adesso; nell'ultima battuta prima di una fase nuova i numeri scendono: 4, 3, 2, 1. */
function battiti(b, avviso){
  const el = $("#battiti");
  const T = tempoDi(b); let n = T, k = -1;
  if (attaccoN) k = attaccoN - 1;
  else if (avviso) k = Math.min(T - 1, Math.max(0, T - R.colpo.resta));
  else if (R.running && R.colpo){
    if (isGiro(b)){ const C = chordsOf(giroOf(b)); n = C[(st.S.giroPos[b.id] || 0) % C.length].beats; k = R.step; }
    else k = R.colpo.n % 4;
  }
  if (el.children.length !== n) el.replaceChildren(...battitiEl(n).childNodes);
  [...el.children].forEach((x, j) => { const t = String(avviso ? n - j : j + 1); if (x.textContent !== t) x.textContent = t; });
  accendi(el, k);
}
export function colpo(n, resta){ R.colpo = {n, resta}; if (R.modo === "leggio") aggiornaLeggio(); }
/* Il conto dopo una volta, il nome dopo una fase. */
export function aggiornaConta(){
  const b = curBlock(), el = $("#conta"); if (!b || !el) return;
  const i = phaseNow(b); R.colpo = null; el.textContent = contaTesto(b); $("#fase").textContent = nomeFase(fasiOf(b)[i], i);
  adattaLeggio();
}
/* Il conteggio d'attacco e il lampo su ciò che è appena cambiato (una volta finita, una fase nuova). */
export function attaccoLeggio(testo, tipo, ms){
  clearTimeout(R.pillT);
  const spegni = () => $$("[data-lampo]").forEach(x => x.removeAttribute("data-lampo"));
  spegni();
  if (testo == null){ attaccoN = 0; R.colpo = null; aggiornaLeggio(); return; }
  if (tipo === "conto"){ attaccoN = +testo || 0; R.colpo = null; aggiornaLeggio(); }
  else { const t = $(tipo === "fase" ? "#fase" : "#conta"); if (t) t.setAttribute("data-lampo", ""); if (ms) R.pillT = setTimeout(spegni, ms); }
}
