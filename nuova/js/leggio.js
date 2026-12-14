/* leggio.js — mentre suoni, nella forma «Strumento»: la fase, la volta in una pillola, la tastiera su una tavola,
   il battito a blocchi (quello di adesso è l'unico accento della schermata) e che cosa viene poi.
   Da chiuso una colonna; da aperto a sinistra le parole (fase, volta, accordo, poi), a destra la tastiera e il battito.
   La tastiera mostra solo la posizione della mano di adesso, in una finestra che non scorre a ogni nota.
   Un tocco dove vuoi mette in pausa: lo dice l'ultima riga, che è anche il comando per la tastiera e il lettore di schermo.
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
export const contaEl = (c, id) => h("p", {class: "conta volta", id, hidden: c ? null : true}, c ? [h("span", null, c.cosa), " ", h("b", null, `${c.n} di ${c.di}`)] : null);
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
  const fase = h("h1", {class: "fase", id: "fase"}, nomeFase(b));
  const volta = contaEl(conta(b), "conta");
  const poiEl = h("p", {class: "poi", id: "poi"});
  const accordo = gi ? h("div", {class: "accordo", id: "accordo"}, h("span", {class: "accordo__sigla", id: "sigla"}), h("p", {class: "accordo__nome", id: "accordo-nome"})) : null;
  const kb = hd => h("div", {class: "kb-mano"},
    mani.length > 1 ? h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), gi ? (hd === "r" ? "destra, l'accordo" : "sinistra, il basso") : MANO[hd]) : null,
    h("div", {class: "kb-box", "data-mano": hd}));
  const battitiEl = h("div", {class: "battiti battiti--leggio", id: "battiti", "aria-hidden": "true"});
  // la tastiera e il battito stanno insieme, al centro dello spazio che resta
  const tastiere = h("div", {class: "tastiere-area"}, h("div", {class: "tavola tastiere"}, (mani.length > 1 ? ["r", "l"] : mani).map(kb)), battitiEl);
  const tocco = h("button", {type: "button", class: "tocco-pausa", "data-act": "pausa"}, "Tocca lo schermo per la pausa");
  if (!largo){
    metti(sx, h("div", {class: "leggio-testa c-verdetto"}, fase, volta), accordo, tastiere, poiEl, tocco);
    metti(dx);
  } else {
    metti(sx, h("div", {class: "leggio-parole"}, h("div", {class: "leggio-testa c-verdetto"}, fase, volta), accordo, poiEl), tocco);
    metti(dx, tastiere);
  }
  requestAnimationFrame(adattaLeggio);
}

/* ---------- Tutto in una schermata ----------
   Il leggio non scorre: fase, volta, tastiera, battito e «poi» devono stare insieme nello schermo. Se non ci stanno (finestra
   piccola: Chrome su Android, quando il telefono ingrandisce il testo, ingrandisce la pagina e la finestra si restringe; oppure
   un nome di fase lungo), le misure in rem scendono tutte insieme di quanto basta, attraverso --l-zoom (app.css), finché nessuna
   colonna esce dallo schermo e la tastiera ha la sua altezza minima. Si rifà all'ingresso, quando cambia la finestra, quando
   cambiano fase e volta, e a un colpo solo se qualcosa ha smesso di starci. */
const ZOOM_MIN = .4;
let adattando = false, arreso = false; // arreso: nemmeno al minimo ci sta, e non si riprova a ogni colpo
const sta = el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
const ciSta = () => $$(".schermo > .meta, .tastiere-area, .tastiere").every(sta);
function zoom(k){
  const r = document.documentElement;
  if (k >= 1) r.style.removeProperty("--l-zoom"); else r.style.setProperty("--l-zoom", String(k));
  $$(".kb-box").forEach(x => { delete x.dataset.win; });
  aggiornaLeggio();
}
/* Prima di rimpicciolire tutto insieme si prova lo «stretto» (app.css): meno spazio fra i gruppi, la volta e il battito più
   piccoli, la fase al minimo da leggere. L'accordo, il «poi» e le tastiere restano a misura piena. */
const stretto = si => { if (si) document.body.dataset.stretto = ""; else delete document.body.dataset.stretto; };
export function adattaLeggio(){
  if (R.modo !== "leggio" || !$("#battiti") || adattando) return;
  adattando = true;
  try {
    stretto(false); zoom(1);
    if (!ciSta()){ stretto(true); zoom(1); }
    if (!ciSta()){
      let lo = ZOOM_MIN, hi = 1;
      for (let i = 0; i < 6; i++){ const k = (lo + hi) / 2; zoom(k); if (ciSta()) lo = k; else hi = k; }
      zoom(Math.floor(lo * 100) / 100);
    }
    arreso = !ciSta();
  } finally { adattando = false; }
}

/* L'altezza che ogni tastiera può prendere: lo spazio della tastiera e del battito, tolti il battito, i margini della tavola
   e le etichette, diviso fra le mani. Così la tavola abbraccia la tastiera e la tastiera prende tutto il posto che c'è, senza uscire. */
function altoTastiera(){
  const area = $(".tastiere-area"), card = $(".tastiere"), bt = $("#battiti"); if (!area || !card) return 0;
  const cs = getComputedStyle(card), n = card.querySelectorAll(".kb-box").length || 1;
  const sotto = bt ? bt.getBoundingClientRect().height + (parseFloat(getComputedStyle(area).rowGap) || 0) : 0;
  const et = [...card.querySelectorAll(".mano-et")].reduce((a, x) => a + x.getBoundingClientRect().height + (parseFloat(getComputedStyle(x.parentNode).rowGap) || 0), 0);
  return Math.max(0, (area.clientHeight - sotto - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (parseFloat(cs.rowGap) || 0) * (n - 1) - et) / n);
}
/* A ogni colpo: il conto, il battito, il poi, e per ultimi i segni della tastiera. Prima le parole e il battito, poi la tastiera:
   l'altezza che le resta dipende da loro (alla prima volta il «poi» e il battito sono ancora vuoti, e una tastiera misurata
   prima di riempirli uscirebbe dallo schermo di quanto sono alti). */
export function aggiornaLeggio(){
  const b = curBlock(); if (!b || R.modo !== "leggio" || !$("#battiti")) return;
  const gi = isGiro(b), avviso = preavviso(b), F = gi ? null : curFig();
  if (!gi && !F) return;
  const p = $("#poi");
  if (gi){
    const C = chordsOf(giroOf(b)), i = (st.S.giroPos[b.id] || 0) % C.length, ch = C[i], nx = C[i + 1];
    const tiene = ch.slash && i > 0 && sameRh(C[i - 1], ch);
    $("#sigla").textContent = ch.disp;
    $("#accordo-nome").textContent = tiene ? `solo il basso: ${ch.bass[0].nome}` : ch.nome;
    const dopo = poi(b); // a fine giro: da capo se resta un'altra volta, altrimenti la fase dopo o la fine
    p.replaceChildren("poi ", nx ? nx.disp : /^ancora/.test(dopo) ? `da capo, ${C[0].disp}` : dopo);
  } else p.replaceChildren("poi ", poi(b));
  p.classList.toggle("poi--forte", avviso);
  battiti(b, avviso);
  const alto = altoTastiera();
  if (gi) ["r", "l"].forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
    const t = giro(b, hd);
    dipingiGrande(box, t.lo, t.hi, t.segni, {doNomi: true, adatta: true, alto, Hmax: 300, label: hd === "r" ? `Mano destra: ${t.ch.nome}` : `Mano sinistra, il basso: ${t.ch.bass.map(n => n.nome).join(" e ")}`}); });
  else F.hands.forEach(hd => { const box = $(`.kb-box[data-mano="${hd}"]`); if (!box) return;
    const t = figura(b, F, hd), [lo, hi] = finestraFigura(F, hd, t.k, 7);
    dipingiGrande(box, lo, hi, t.segni, {doNomi: true, adatta: true, alto, Hmax: 320, label: dettaPosizione(t.segni, hd, t.k, t.P.length)}); });
  if (!adattando && !arreso && !ciSta()) adattaLeggio(); // un «poi» più lungo o un accordo col nome lungo: si rifà la misura
}
/* Il battito a blocchi, con il numero sempre scritto: all'attacco si accendono 1, 2, 3, 4 (quelli passati restano in inchiostro);
   mentre suoni si accende il colpo; nel preavviso, l'ultima battuta prima di una fase nuova, contano 4, 3, 2, 1. */
function battiti(b, avviso){
  const el = $("#battiti"); if (!el) return;
  let n = 4, stato = j => "", nome = j => String(j + 1), modo = "";
  if (attaccoN){ modo = "attacco"; stato = j => j === attaccoN - 1 ? "acceso" : j < attaccoN - 1 ? "passato" : ""; }
  else if (avviso){ modo = "giu"; const r = R.colpo.resta, k = 4 - r; nome = j => String(4 - j); stato = j => j === k ? "acceso" : j < k ? "passato" : ""; }
  else if (R.running && R.colpo){
    if (isGiro(b)){ const C = chordsOf(giroOf(b)), ch = C[(st.S.giroPos[b.id] || 0) % C.length]; n = ch.beats; stato = j => j === R.step ? "acceso" : ""; }
    else { const c = R.colpo.n % 4; stato = j => j === c ? "acceso" : ""; }
  }
  if (el.children.length !== n) el.replaceChildren(...Array.from({length: n}, () => h("i")));
  el.className = "battiti battiti--leggio" + (modo ? " " + modo : "");
  [...el.children].forEach((x, j) => { const s = stato(j); x.classList.toggle("acceso", s === "acceso"); x.classList.toggle("passato", s === "passato"); const t = nome(j); if (x.textContent !== t) x.textContent = t; });
}
export function colpo(n, resta){ R.colpo = {n, resta}; if (R.modo === "leggio") aggiornaLeggio(); }
/* Il conto e il poi dopo una volta; il lampo su ciò che è appena cambiato (una volta finita, una fase nuova). */
export function aggiornaConta(){
  const b = curBlock(), el = $("#conta"); if (!b || !el) return;
  R.colpo = null; el.replaceWith(contaEl(conta(b), "conta"));
  const f = $("#fase"); if (f) f.textContent = nomeFase(b);
  adattaLeggio();
}
export function attaccoLeggio(text, tipo, ms){
  clearTimeout(R.pillT);
  const spegni = () => { $$(".lampo").forEach(x => x.classList.remove("lampo")); };
  spegni();
  if (text == null){ attaccoN = 0; R.colpo = null; aggiornaLeggio(); return; }
  if (tipo === "conto"){ attaccoN = +text || 0; R.colpo = null; aggiornaLeggio(); }
  else { const t = $(tipo === "fase" ? "#fase" : "#conta"); if (t) t.classList.add("lampo"); if (ms) R.pillT = setTimeout(spegni, ms); }
}
