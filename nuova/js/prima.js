/* prima.js — prima del blocco: che cosa hai finito, che cosa viene, da dove partire e fra quanto.
   Finito un blocco, il successivo parte da solo dopo 10 secondi: «Aspetta» o un tocco dove vuoi fermano il conto
   (se il conto è partito da un tocco sullo schermo, il telefono è ancora in mano: allora solo «Aspetta»).
   Un blocco mai fatto aspetta «Inizia», perché la prima volta si legge con calma come si fa (scelta dell'11/12/2026). */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, groupOf, fasiOf, phaseNow, targetOf, repsOf, isGiro, isScale, scSel, giroOf, chordsOf, giroWin, bpmOf, estMin } from "./blocchi.js";
import { numero, posizioni, finestraSu, nuovo, posto, inEsercizio } from "./flusso.js";
import { kbGrande } from "./tastiera.js";
import { wi, fromWi, nomeDi } from "./teoria.js";
import { h, $, azione, metti, annuncia } from "./dom.js";
import { comeSiFa, indietro } from "./blocco.js";
import { sceltaScala } from "./palco.js";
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
const volte = n => n === 1 ? "una volta" : `${n} volte`;
export function misura(b){
  const F = fasiOf(b), N = F.map(f => targetOf(b, f)), uguali = N.every(x => x === N[0]);
  const t = F.length > 1 ? `${F.length} fasi, ${uguali ? volte(N[0]) + " ciascuna" : volte(N.reduce((a, x) => a + x, 0)) + " in tutto"}` : volte(N[0]);
  return `${t} · ${bpmOf(b)} al minuto`;
}

/* ---------- La tastiera da cui partire, con i nomi delle note ---------- */
function partenza(b){
  const out = [];
  if (isGiro(b)){
    const C = chordsOf(giroOf(b)), W = giroWin(C), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
    [["r", ch.rh, W.r, "destra, l'accordo"], ["l", ch.bass, W.l, "sinistra, il basso"]].forEach(([hd, ns, lo, et]) => {
      const segni = ns.map(n => ({m: n.m, f: n.f, h: hd, k: "poi", nome: n.nome}));
      out.push({hd, et, svg: kbGrande(lo, fromWi(wi(lo) + W.n - 1), segni, {nomi: true, tocca: true, H: 110, BH: 68, label: `Mano ${et}: ${ns.map(n => n.nome || nomeDi(n.m)).join(", ")}`})});
    });
    return out;
  }
  const F = curFig(); if (!F) return out;
  const g = groupOf(b, F), G = F.groups[g];
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), p = P[(dove[g] && dove[g][0]) || 0]; if (!p) return;
    const primi = new Set(G.steps[0].filter(n => n.h === hd).map(n => n.m));
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: primi.has(n.m) ? "poi" : "pos", nome: n.nome}));
    const [lo, hi] = finestraSu(segni.map(x => x.m), 10), et = hd === "r" ? "destra" : "sinistra";
    out.push({hd, et, svg: kbGrande(lo, hi, segni, {nomi: true, tocca: true, H: F.hands.length > 1 ? 104 : 120, BH: F.hands.length > 1 ? 64 : 74,
      label: `Dove parte la mano ${et}: ` + segni.slice().sort((a, b2) => a.m - b2.m).map(x => `${x.nome || nomeDi(x.m)}, dito ${x.f}`).join("; ")})});
  });
  return out;
}

/* ---------- Il conto o l'attesa: si cambia sul posto, senza ridisegnare la schermata ---------- */
function parteEl(b){
  const conto = !!R.conto, s = restaConto();
  if (conto) return [h("p", {class: "parte", role: "timer"}, h("span", null, "Parte fra "), h("span", {class: "parte__n", id: "parte-n"}, String(s)), " ", h("span", {id: "parte-u"}, secondi(s))),
    h("div", {class: "comandi"}, azione("Aspetta", "aspetta"), azione("Inizia ora", "inizia-ora", "primaria")),
    h("p", {class: "suggerimento"}, R.conto.tocco ? "Appoggia il telefono: parte da solo." : "o tocca dove vuoi per aspettare")];
  return [nuovo(b) ? h("p", {class: "t-corpo"}, "È la prima volta: leggi «Come si fa» qui sotto, poi «Inizia».") : null,
    azione(R.ended ? "Ancora" : iniziato(b) ? "Riprendi" : "Inizia", "inizia", "primaria", {class: "c-azione largo"}),
    h("p", {class: "suggerimento"}, `Dopo il tocco hai ${ATTESA} secondi per appoggiare il telefono.`)];
}
export function aggiornaParte(){ const box = $("#parte-box"), b = curBlock(); if (box && b){ metti(box, parteEl(b)); adattaPrima(); } }

/* ---------- Tutto in una schermata ----------
   Il titolo, la tastiera da cui partire e il conto devono stare insieme nella prima schermata: se non ci stanno,
   le tastiere si rimpiccioliscono, ma non oltre metà della loro misura (numeri e nomi restano sopra i 14 px); il resto sta sotto. */
export function adattaPrima(){
  document.querySelectorAll(".prima-su").forEach(su => {
    const svgs = [...su.querySelectorAll(".kb-prima svg")]; if (!svgs.length) return;
    svgs.forEach(x => { x.style.maxHeight = ""; });
    const piega = parseFloat(getComputedStyle(su).minHeight) || innerHeight, troppo = su.getBoundingClientRect().height - piega;
    if (troppo <= 1) return;
    const alti = svgs.map(x => x.getBoundingClientRect().height), tot = alti.reduce((a, x) => a + x, 0);
    const minimi = svgs.map(x => Math.ceil(x.viewBox.baseVal.height * .52)), f = Math.max(0, tot - troppo - 2) / tot; if (f >= 1) return;
    svgs.forEach((x, i) => { x.style.maxHeight = Math.max(minimi[i], Math.floor(alti[i] * f)) + "px"; });
  });
}

/* ---------- La schermata ----------
   o.anteprima: dentro Oggi, da aperto (senza «‹ Oggi» e senza la riga del blocco finito).
   o.dx: da aperto, le tastiere vanno a destra, grandi; a sinistra restano le parole e il conto. */
export function vistaPrima(el, o = {}){
  const b = curBlock(); if (!el || !b) return;
  const es = inEsercizio(), fatto = !o.anteprima && !es && R.dopo ? blocks().find(x => x.id === R.dopo) : null;
  const kb = partenza(b), quanto = [posto(b) ? posto(b) + " · " : "", h("span", {class: "c-dato", "data-certezza": "stimato"}, estMin(b) === 1 ? "1 minuto" : `${estMin(b)} minuti`)];
  const testa = [
    o.anteprima ? h("p", {class: "t-nota"}, quanto) : h("div", {class: "riga cima"}, indietro({class: o.dx ? "c-azione" : "c-azione solo-stretto"}), h("p", {class: "t-nota"}, quanto)),
    fatto ? h("p", {class: "fatto-prima"}, h("b", null, "Fatto: "), `${numero(fatto)}. ${fatto.titolo}`) : null,
    es && R.ended && !R.conto ? h("p", {class: "fatto-prima"}, h("b", null, "Fatto. "), "Per ripeterlo, «Ancora»; per cambiare esercizio, «‹ Esercizi».") : null,
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    h("div", {class: "c-verdetto"}, h("h2", {class: "titolo-leggio c-verdetto__frase", id: o.anteprima ? null : "titolo-blocco", tabindex: "-1"}, b.titolo),
      h("p", {class: "parti"}, h("span", null, "parti da "), nelTesto(fasiOf(b)[phaseNow(b)], b))),
    isScale(b) ? sceltaScala(b) : null];
  const tastiere = kb.map(k => h("div", {class: "kb-mano"}, kb.length > 1 ? h("p", {class: "mano-et " + k.hd}, h("i", {"aria-hidden": "true"}), k.et) : null, svgIn("kb-box kb-prima", k.svg)));
  const parte = h("div", {class: "parte-box", id: "parte-box"}, parteEl(b));
  const dopo = [h("p", {class: "t-corpo"}, b.scopo ? b.scopo + " " : "", h("span", {class: "t-nota"}, misura(b) + ".")), comeSiFa(b, false, !R.conto && nuovo(b)),
    es ? nelEsercizio({...b, id: b._lib}, {ton: isScale(b) ? scSel(b).ton : null}) : null]; // gli Schemi dell'esercizio, chiusi sotto «Come si fa»
  // il conto (con «Inizia») subito sotto il titolo anche da aperto: un «Come si fa» lungo, aperto la prima volta, non lo spinge sotto la piega
  if (o.dx){ metti(el, h("div", {class: "prima-su"}, testa, parte), dopo); metti(o.dx, h("div", {class: "prima-su prima-kb"}, tastiere)); }
  else metti(el, h("div", {class: "prima-su"}, testa, tastiere, parte), dopo);
  requestAnimationFrame(adattaPrima);
}
