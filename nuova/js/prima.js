/* prima.js — prima del blocco, in due modi.
   Da leggere (nessun conto): il titolo, lo scopo, le pillole (fasi, volte, velocità), la tastiera da cui partire con le fasi
   da scegliere, «Come si fa», e «Inizia» fisso in basso. Così si apre un blocco dall'elenco, da Esercizi, dopo «Aspetta»,
   e un blocco mai fatto quando ci arriva la sessione: la prima volta si legge con calma (scelta dell'11/12/2026).
   Il conto (dieci secondi): una schermata sola, da leggere dal leggio: il titolo, «parti da …», la tastiera, «Parte fra N secondi»,
   «Aspetta» e «Inizia ora». Finito un blocco, il successivo parte così da solo; «Aspetta» o un tocco dove vuoi fermano il conto
   (se il conto è partito da un tocco sullo schermo, il telefono è ancora in mano: allora solo «Aspetta»). */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, groupOf, fasiOf, phaseNow, targetOf, repsOf, isGiro, isScale, scSel, giroOf, chordsOf, giroWin, bpmOf, estMin } from "./blocchi.js";
import { numero, posizioni, finestraSu, nuovo, posto, inEsercizio } from "./flusso.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, nomeDi } from "./teoria.js";
import { h, $, azione, metti, annuncia, tondo, pillole, segmenti } from "./dom.js";
import { comeSiFa, indietro, cima } from "./blocco.js";
import { sceltaScala, tempoEl } from "./palco.js";
import { nelTesto } from "./leggio.js";
import { nelEsercizio } from "./schemi.js";

export const ATTESA = 10; // secondi fra il tocco (o la fine del blocco prima) e l'attacco
const secondi = n => n === 1 ? "secondo" : "secondi";
/* Un riquadro con dentro un disegno già pronto (la tastiera è una stringa SVG fatta da tastiera.js, con i testi già protetti). */
export const svgIn = (cls, svg) => { const d = h("div", {class: cls}); d.innerHTML = svg; return d; };

/* ---------- Il conto alla rovescia ---------- */
/* tocco: il conto è partito da un tocco sullo schermo, quindi il telefono è ancora in mano: mentre lo appoggi
   un tocco per sbaglio non deve fermarlo (lo fermano solo «Aspetta» ed Esc). Finito un blocco, o col pedale, il telefono
   è già sul leggio: lì un tocco dove vuoi fa aspettare. */
export function avviaConto(allaFine, tocco = false){
  fermaConto();
  R.conto = {fine: Date.now() + ATTESA * 1000, allaFine, tocco, t: setInterval(tic, 200)};
  annuncia(`Parte fra ${ATTESA} secondi`);
}
export function fermaConto(){ if (R.conto){ clearInterval(R.conto.t); R.conto = null; } }
function tic(){
  const c = R.conto; if (!c) return;
  const s = Math.max(0, Math.ceil((c.fine - Date.now()) / 1000)), n = $("#parte-n"), u = $("#parte-u");
  if (n && n.textContent !== String(s)) n.textContent = String(s);
  if (u && u.textContent !== secondi(s)) u.textContent = secondi(s);
  if (s <= 0){ fermaConto(); c.allaFine(); }
}
export const restaConto = () => R.conto ? Math.max(0, Math.ceil((R.conto.fine - Date.now()) / 1000)) : ATTESA;
export const iniziato = b => repsOf(b).some(x => x > 0) || (st.S.group[b.id] || 0) > 0 || (st.S.giroPos[b.id] || 0) > 0;

/* ---------- Le parole ---------- */
const volte = n => n === 1 ? "1 volta" : `${n} volte`;
const alMinuto = b => `${bpmOf(b)} al minuto`, minuti = b => estMin(b) === 1 ? "1 minuto" : `${estMin(b)} minuti`;
/* Le pillole: quante fasi, quante volte, a che velocità. */
export function misure(b){
  const F = fasiOf(b), N = F.map(f => targetOf(b, f)), uguali = N.every(x => x === N[0]);
  return [F.length > 1 ? `${F.length} fasi` : null, F.length > 1 ? (uguali ? volte(N[0]) + " ciascuna" : volte(N.reduce((a, x) => a + x, 0)) + " in tutto") : volte(N[0]), alMinuto(b)];
}
export const misura = b => misure(b).filter(Boolean).join(" · ");

/* ---------- La tastiera da cui partire, con i nomi delle note ---------- */
function partenza(b, grande){
  const out = [];
  if (isGiro(b)){
    const C = chordsOf(giroOf(b)), W = giroWin(C), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
    [["r", ch.rh, W.r, "destra, l'accordo"], ["l", ch.bass, W.l, "sinistra, il basso"]].forEach(([hd, ns, lo, et]) => {
      const segni = ns.map(n => ({m: n.m, f: n.f, h: hd, k: "poi", nome: n.nome}));
      out.push({hd, et, svg: kbGrande(lo, fromWi(wi(lo) + W.n - 1), segni, Object.assign(grande ? {H: 150, BH: 92} : {...VICINO}, {nomi: true, tocca: true, label: `Mano ${et}: ${ns.map(n => n.nome || nomeDi(n.m)).join(", ")}`}))});
    });
    return out;
  }
  const F = curFig(); if (!F) return out;
  const g = groupOf(b, F), G = F.groups[g], due = F.hands.length > 1;
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), p = P[(dove[g] && dove[g][0]) || 0]; if (!p) return;
    const primi = new Set(G.steps[0].filter(n => n.h === hd).map(n => n.m));
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: primi.has(n.m) ? "poi" : "pos", nome: n.nome}));
    const [lo, hi] = finestraSu(segni.map(x => x.m), 7), et = hd === "r" ? "destra" : "sinistra";
    out.push({hd, et, svg: kbGrande(lo, hi, segni, {...(grande ? {H: due ? 150 : 180, BH: due ? 92 : 110} : VICINO), nomi: true, tocca: true,
      label: `Dove parte la mano ${et}: ` + segni.slice().sort((a, b2) => a.m - b2.m).map(x => `${x.nome || nomeDi(x.m)}, dito ${x.f}`).join("; ")})});
  });
  return out;
}
/* La tavola della tastiera: sopra, se le fasi sono più d'una, le fasi da scegliere (da leggere); poi una tastiera per mano. */
function tavolaTastiera(b, o = {}){
  const kb = partenza(b, o.grande), F = fasiOf(b), i = phaseNow(b);
  /* il nome della fase basta: l'ordine si legge da sinistra a destra (il numero resta per il lettore di schermo) */
  const fasi = o.fasi && F.length > 1 ? segmenti("Fase da cui partire", F.map((f, j) => h("button", {type: "button", class: "segmento", "data-act": "phase", "data-i": j, "aria-pressed": j === i ? "true" : "false",
    "aria-label": f.nome ? `Fase ${j + 1}: ${f.nome}` : null}, f.nome || `Fase ${j + 1}`)), {class: "segmenti fasi-scelta", style: `--col:${F.length <= 3 ? F.length : F.length === 4 ? 2 : 3}`}) : null;
  return h("section", {class: "tavola kb-tavola", "aria-label": "Da dove parte la mano"}, fasi,
    kb.map(k => h("div", {class: "kb-mano"}, kb.length > 1 ? h("p", {class: "mano-et " + k.hd}, h("i", {"aria-hidden": "true"}), k.et) : null, svgIn("kb-box kb-prima", k.svg))));
}

/* ---------- Tutto in una schermata, nel conto ----------
   Il titolo, la tastiera da cui partire e il conto devono stare insieme nella prima schermata: se non ci stanno,
   le tastiere si rimpiccioliscono, ma non oltre metà della loro misura (numeri e nomi restano sopra i 14 px).
   Se non basta (il giro con due tastiere sul telefono chiuso), il conto si fa «stretto» (app.css): il titolo scende di un grado,
   gli spazi si stringono, e le tastiere riprendono il posto che resta. */
function stringiTastiere(su, svgs){ // vero se alla fine la colonna sta nella piega
  svgs.forEach(x => { x.style.maxHeight = ""; });
  const piega = parseFloat(getComputedStyle(su).minHeight) || innerHeight, troppo = su.getBoundingClientRect().height - piega;
  if (troppo <= 1) return true;
  const alti = svgs.map(x => x.getBoundingClientRect().height), tot = alti.reduce((a, x) => a + x, 0);
  const minimi = svgs.map(x => Math.ceil(x.viewBox.baseVal.height * .52)), f = Math.max(0, tot - troppo - 2) / tot; if (f >= 1) return true;
  svgs.forEach((x, i) => { x.style.maxHeight = Math.max(minimi[i], Math.floor(alti[i] * f)) + "px"; });
  return su.getBoundingClientRect().height - piega <= 1;
}
export function adattaPrima(){
  document.querySelectorAll(".prima-su").forEach(su => {
    const svgs = [...su.querySelectorAll(".kb-prima svg")]; if (!svgs.length) return;
    delete su.dataset.stretto;
    if (!stringiTastiere(su, svgs) && su.classList.contains("conto")){ su.dataset.stretto = ""; stringiTastiere(su, svgs); }
  });
}

/* «Fatto: 3. …»: il blocco appena finito, sopra il titolo di quello che viene. */
function fattoEl(es){
  const fatto = !es && R.dopo ? blocks().find(x => x.id === R.dopo) : null;
  if (fatto) return h("p", {class: "c-ripresa fatto-prima"}, tondo(0, "fatto", {"aria-hidden": "true"}), h("span", null, h("b", null, "Fatto: "), `${numero(fatto)}. ${fatto.titolo}`));
  if (es && R.ended && !R.conto) return h("p", {class: "c-ripresa fatto-prima"}, tondo(0, "fatto", {"aria-hidden": "true"}), h("span", null, h("b", null, "Fatto. "), "Per ripeterlo, «Ancora»; per cambiare esercizio, «‹ Esercizi»."));
  return null;
}
const quanto = b => [posto(b) ? posto(b) + " · " : "", h("span", {class: "c-dato", "data-certezza": "stimato", id: "stima-blocco"}, minuti(b))];
/* Il tempo si sceglie anche prima di partire (nella vecchia app «Più lento» e «Più veloce» stavano accanto ad «Avvia»):
   chiuso, con lo stesso nome e gli stessi comandi della pausa. Cambiato il tempo, la pillola e la stima dei minuti
   seguono senza ridisegnare la schermata, così il fuoco resta su «−» e «+». */
const tempoPrima = b => h("details", {class: "c-dettaglio tempo-prima"}, h("summary", null, "Tempo"), tempoEl(b, isGiro(b) ? null : curFig(), false));
export function aggiornaMisure(b){
  const p = $("#bpm-pillola"), q = $("#stima-blocco");
  if (p) p.textContent = alMinuto(b);
  if (q) q.textContent = minuti(b);
}

/* ---------- La schermata ----------
   o.anteprima: dentro Oggi o Esercizi, da aperto (senza il ritorno e senza la riga del blocco finito), sempre da leggere.
   o.dx: da aperto, la tastiera va a destra, grande; a sinistra restano le parole (e il conto). */
export function vistaPrima(el, o = {}){
  const b = curBlock(); if (!el || !b) return;
  if (R.conto && !o.anteprima) vistaConto(el, b, o); else vistaLettura(el, b, o);
  requestAnimationFrame(adattaPrima);
}

function vistaConto(el, b, o){
  const s = restaConto();
  const parole = [
    cima(indietro(), h("p", {class: "t-nota"}, quanto(b))),
    fattoEl(inEsercizio()),
    h("h2", {class: "titolo-leggio c-verdetto", id: "titolo-blocco", tabindex: "-1"}, b.titolo),
    h("p", {class: "parti"}, h("span", null, "parti da "), nelTesto(fasiOf(b)[phaseNow(b)], b))];
  const parte = h("div", {class: "parte-box", id: "parte-box"},
    h("p", {class: "parte", role: "timer"}, h("span", null, "Parte fra "), h("span", {class: "parte__n", id: "parte-n"}, String(s)), " ", h("span", {id: "parte-u"}, secondi(s))),
    h("div", {class: "comandi"}, azione("Aspetta", "aspetta"), azione("Inizia ora", "inizia-ora", "primaria")),
    h("p", {class: "suggerimento"}, R.conto.tocco ? "Appoggia il telefono: parte da solo." : "o tocca dove vuoi per aspettare"));
  const kb = tavolaTastiera(b, {grande: true}); // grande: se non ci sta, adattaPrima la rimpicciolisce
  if (o.dx){ metti(el, h("div", {class: "prima-su conto"}, parole, parte)); metti(o.dx, h("div", {class: "prima-su prima-kb"}, kb)); }
  else metti(el, h("div", {class: "prima-su conto"}, parole, kb, parte));
}

function vistaLettura(el, b, o){
  const es = inEsercizio(), prima = nuovo(b);
  const testa = [
    o.anteprima ? null : cima(indietro(), h("p", {class: "t-nota"}, quanto(b))),
    o.anteprima ? null : fattoEl(es),
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    h("header", {class: "testa-blocco c-verdetto"}, h("h2", {class: "t-titolo-2", id: o.anteprima ? "titolo-anteprima" : "titolo-blocco", tabindex: "-1"}, b.titolo),
      b.scopo ? h("p", {class: "t-corpo"}, b.scopo) : null),
    pillole([o.anteprima ? posto(b) : null, ...misure(b).slice(0, -1), h("span", {id: "bpm-pillola"}, alMinuto(b))]),
    isScale(b) ? sceltaScala(b, true) : null];
  const kb = tavolaTastiera(b, {fasi: true, grande: !!o.dx});
  const come = [comeSiFa(b, prima || !!o.dx), es ? nelEsercizio({...b, id: b._lib}, {ton: isScale(b) ? scSel(b).ton : null}) : null]; // gli Schemi dell'esercizio, sotto «Come si fa»
  const piede = h("div", {class: "piede"}, azione(R.ended ? "Ancora" : iniziato(b) ? "Riprendi" : "Inizia", "inizia", "primaria", {class: "c-azione largo"}),
    h("p", {class: "suggerimento"}, `Dopo il tocco hai ${ATTESA} secondi per appoggiare il telefono.`));
  const tempo = tempoPrima(b);
  if (o.dx){ metti(el, testa, tempo, come, piede); metti(o.dx, h("div", {class: "prima-kb"}, kb)); }
  else if (o.anteprima) metti(el, testa, tempo, come, kb, piede); // accanto alla lista: prima il testo, poi la figura, come nel mockup
  else metti(el, testa, kb, tempo, come, piede);
}
