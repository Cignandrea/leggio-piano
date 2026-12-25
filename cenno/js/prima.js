/* prima.js — prima di suonare, in due modi.
   La scheda (nessun conto): da dove parte la mano, da quale fase, a che tempo; dietro un tocco la scelta e «Come si fa»;
   in basso «Inizia». Si apre così un esercizio toccato in un elenco, e uno mai suonato quando ci arriva la seduta.
   Il conto (dieci secondi): una schermata sola, da leggere dal leggio. Parte dopo «Inizia» o quando la seduta passa a un
   esercizio già noto. «Ferma il conto» lo ferma; se il telefono è già sul leggio lo ferma anche un tocco dove vuoi. */
import { st, R } from "./stato.js";
import { curFig, groupOf, fasiOf, phaseNow, targetOf, repsOf, isGiro, isScale, scSel, giroOf, chordsOf, giroWin } from "./blocchi.js";
import { posizioni, finestraSu, nuovo } from "./flusso.js";
import { kbGrande, dipingiGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, nomeDi } from "./teoria.js";
import { h, $, azione, annuncia, dettaglio, svg, conta } from "./dom.js";
import { comeSiFa, daSpiegare, spiegazione } from "./blocco.js";
import { sceltaScala, scalaDetta, tempoEl, tempoDetto } from "./palco.js";
import { nelEsercizio } from "./schemi.js";

export const ATTESA = 10; // secondi fra il tocco (o l'esercizio di prima) e l'attacco
const largo = matchMedia("(min-width:860px)"); // da aperto la figura ha mezza schermata per sé: i tasti sono più lunghi
const secondi = n => n === 1 ? "secondo" : "secondi";

/* ---------- Il conto alla rovescia ---------- */
/* tocco: il conto è partito da un tocco sullo schermo, quindi il telefono è ancora in mano: mentre lo appoggi
   un tocco per sbaglio non deve fermarlo (lo fermano solo «Ferma il conto» ed Esc). */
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
const restaConto = () => R.conto ? Math.max(0, Math.ceil((R.conto.fine - Date.now()) / 1000)) : ATTESA;
export const iniziato = b => repsOf(b).some(x => x > 0) || (st.S.group[b.id] || 0) > 0 || (st.S.giroPos[b.id] || 0) > 0;

/* Il nome di una fase, come lo legge chi suona: «do · destra» diventa «do, destra». */
export const nomeFase = (f, i) => (f.nome || `fase ${i + 1}`).replace(/ · /g, ", ");
/* Dentro una frase («poi …») comincia con la minuscola; i giri tengono il loro nome («Sezione B»). */
export const nelTesto = (f, i) => { const n = nomeFase(f, i); return f.giro ? n : n.charAt(0).toLowerCase() + n.slice(1); };

/* ---------- La tastiera da cui partire: una per mano ---------- */
function partenza(b){
  const out = [];
  if (isGiro(b)){
    const C = chordsOf(giroOf(b)), W = giroWin(C), ch = C[(st.S.giroPos[b.id] || 0) % C.length], sola = fasiOf(b)[phaseNow(b)].mano;
    [["r", ch.rh, W.r, "destra, l'accordo"], ["l", ch.bass, W.l, "sinistra, il basso"]].filter(x => !sola || x[0] === sola).forEach(([hd, ns, lo, et]) => {
      out.push({hd, et, lo, hi: fromWi(wi(lo) + W.n - 1), segni: ns.map(n => ({m: n.m, f: n.f, h: hd, k: "poi", nome: n.nome})), label: `Mano ${et}: ${ns.map(n => n.nome || nomeDi(n.m)).join(", ")}`});
    });
    return out;
  }
  const F = curFig(); if (!F) return out;
  const g = groupOf(b, F), G = F.groups[g];
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), p = P[(dove[g] && dove[g][0]) || 0]; if (!p) return;
    const primi = new Set(G.steps[0].filter(n => n.h === hd).map(n => n.m));
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: primi.has(n.m) ? "poi" : "pos", nome: n.nome}));
    const [lo, hi] = finestraSu(segni.map(x => x.m), 7), et = hd === "r" ? "destra" : "sinistra";
    out.push({hd, et, lo, hi, segni, label: `Dove parte la mano ${et}: ` + segni.slice().sort((a, b2) => a.m - b2.m).map(x => `${x.nome || nomeDi(x.m)}, dito ${x.f}`).join("; ")});
  });
  return out;
}
export const manoEt = (hd, testo) => h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), testo);
const figura = (b, tasti) => { const K = partenza(b); return K.map(k => h("div", {class: "kb-mano"}, K.length > 1 && tasti ? manoEt(k.hd, k.et) : null, h("div", {class: "kb-box"}, tasti && tasti(k)))); };
const daVicino = k => svg(kbGrande(k.lo, k.hi, k.segni, {...VICINO, nomi: true, ...(largo.matches ? {H: 150, BH: 92} : {}), tocca: true, label: k.label}));

/* ---------- La scheda ---------- */
const riga = (nome, valore, id, ...corpo) => dettaglio([h("span", null, nome), h("span", {class: "valore", id}, valore)], null, corpo);
function fasiEl(b){
  const F = fasiOf(b), i = phaseNow(b); if (F.length < 2) return null;
  return riga("Parti da", nomeFase(F[i], i), null, h("div", {class: "c-filtri", role: "group", "aria-label": "Da quale fase partire"},
    F.map((f, j) => { const N = targetOf(b, f), n = nomeFase(f, j); return h("button", {type: "button", class: "c-filtro", "data-act": "phase", "data-i": j, "aria-pressed": j === i ? "true" : "false", "aria-label": `${n}, ${conta(N, "volta", "volte")}`}, n, N > 1 ? h("span", {class: "filtro__n"}, `× ${N}`) : null); })));
}
/* Un esercizio guidato (ospite.js) dice subito che cosa fare, senza scelte: chi lo apre non ha mai suonato. */
const vistaGuidata = b => [
  h("section", {class: "c-scheda s-figura", "aria-label": "Da dove parte la mano"}, figura(b, daVicino)),
  h("section", {class: "c-scheda s-righe", "aria-label": "Come si suona"}, h("p", {class: "t-corpo"}, b.testo)),
  h("div", {class: "s-piede"}, h("p", {class: "t-corpo pronti"}, h("b", null, `Dopo «${iniziato(b) ? "Riprendi" : "Inizia"}» hai ${ATTESA} secondi`), h("span", null, "per appoggiare il telefono e mettere le dita. Poi quattro clic, e da lì una nota a ogni clic.")), azione(R.ended ? "Ancora" : iniziato(b) ? "Riprendi" : "Inizia", "inizia-conto", "primaria"))];
export function vistaScheda(b, solo){
  if (b.guidato) return vistaGuidata(b);
  return [
    h("section", {class: "c-scheda s-figura", "aria-label": "Da dove parte la mano"}, figura(b, daVicino)),
    daSpiegare(b) ? spiegazione(b) : null,
    h("section", {class: "c-scheda s-righe", "aria-label": "Come si suona"}, h("div", {class: "c-elenco"},
      isScale(b) ? riga("Scala", scalaDetta(b), null, sceltaScala(b)) : null, fasiEl(b),
      riga("Tempo", tempoDetto(b), "tempo-detto", tempoEl(b, isGiro(b) ? null : curFig())), comeSiFa(b)),
      solo && b._lib ? nelEsercizio({...b, id: b._lib}, {ton: isScale(b) ? scSel(b).ton : null}) : null),
    h("div", {class: "s-piede"}, nuovo(b) && !iniziato(b) && !b.spiegato ? h("p", {class: "l-secondo aspetta-te"}, "È nuovo: parte quando vuoi tu") : null, azione(R.ended ? "Ancora" : iniziato(b) ? "Riprendi" : "Inizia", "inizia-conto", "primaria"))];
}

/* ---------- Il conto ----------
   La tastiera è già quella del leggio: senza il nome della mano (da lontano parlano tratto e colore), larga quanto la pagina, coi tasti alti quanto lo spazio che resta (adattaConto, dopo che la
   pagina c'è e quando cambia la finestra). */
export function adattaConto(b){
  const B = [...document.querySelectorAll(".conto__figura .kb-box")]; B.forEach(x => { x.replaceChildren(); delete x.dataset.win; });
  const alto = B.map(x => x.clientHeight);
  partenza(b).forEach((k, i) => dipingiGrande(B[i], k.lo, k.hi, k.segni, {doNomi: true, tocca: true, adatta: true, alto: Math.max(96, alto[i]), minPx: 24, label: k.label}));
}
export function vistaConto(b){
  const s = restaConto(), F = fasiOf(b), i = phaseNow(b);
  return [
    h("div", {class: "s-corpo conto__parole"}, F.length > 1 ? h("p", {class: "l-secondo"}, "Parti da: ", h("b", null, nomeFase(F[i], i))) : null),
    h("div", {class: "s-figura conto__figura"}, figura(b)),
    h("div", {class: "s-piede"}, h("p", {class: "parte", role: "timer"}, h("span", null, "Parte fra "), h("span", {class: "parte__n", id: "parte-n"}, String(s)), " ", h("span", {id: "parte-u"}, secondi(s))),
      h("div", {class: "comandi comandi--larghi"}, azione("Parti ora", "inizia-ora"), azione("Ferma il conto", "aspetta")))];
}
