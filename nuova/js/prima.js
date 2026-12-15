/* prima.js — prima del blocco, in due modi, nella forma «Edizione».
   Da leggere (nessun conto): il numero del blocco nel riquadro, il titolo e lo scopo; come si suona scritto come in musica
   (♩ = 50, le fasi come lettere di prova fra i segni di ripresa, ×N se le volte sono più di due); la tastiera da cui partire;
   «Inizia» (il solo rosso) con la corona dei dieci secondi; «Come si fa» chiuso. Così si apre un blocco dall'elenco,
   da Esercizi, dopo «Ferma il conto», e un blocco mai fatto quando ci arriva la sessione (scelta dell'11/12/2026).
   Il conto (dieci secondi): una schermata sola, da leggere dal leggio: il titolo, «parti da» con la lettera della fase,
   la tastiera, «Parte fra N secondi», «Inizia ora» e «Ferma il conto». Finito un blocco, il successivo parte così da solo;
   «Ferma il conto» o un tocco dove vuoi fermano il conto (se il conto è partito da un tocco sullo schermo, il telefono
   è ancora in mano: allora solo «Ferma il conto» ed Esc). */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, groupOf, fasiOf, phaseNow, targetOf, repsOf, isGiro, isScale, scSel, giroOf, chordsOf, giroWin, bpmOf, estMin } from "./blocchi.js";
import { posizioni, finestraSu, inEsercizio, numero } from "./flusso.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, nomeDi } from "./teoria.js";
import { h, $, azione, metti, annuncia, tondo } from "./dom.js";
import { svg, romano, lettera, letteraAccanto, semiminima, ripresa, corona } from "./segni.js";
import { comeSiFa, indietro, cima, titoloBlocco, durata, durataTesto } from "./blocco.js";
import { sceltaScala, tempoEl } from "./palco.js";
import { nelTesto } from "./leggio.js";
import { nelEsercizio } from "./schemi.js";

export const ATTESA = 10; // secondi fra il tocco (o la fine del blocco prima) e l'attacco
const secondi = n => n === 1 ? "secondo" : "secondi";
/* Un riquadro con dentro un disegno già pronto (la tastiera è una stringa SVG fatta da tastiera.js, con i testi già protetti). */
export const svgIn = (cls, disegno) => { const d = h("div", {class: cls}); d.innerHTML = disegno; return d; };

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

/* ---------- Le parole e i segni ---------- */
const volte = n => n === 1 ? "1 volta" : `${n} volte`;
/* Le misure dette a parole (per il lettore di schermo e per Esercizi): quante fasi, quante volte, a che velocità. */
export function misure(b){
  const F = fasiOf(b), N = F.map(f => targetOf(b, f)), uguali = N.every(x => x === N[0]);
  return [F.length > 1 ? `${F.length} fasi` : null, F.length > 1 ? (uguali ? volte(N[0]) + " ciascuna" : volte(N.reduce((a, x) => a + x, 0)) + " in tutto") : volte(N[0]), `${bpmOf(b)} al minuto`];
}
export const misura = b => misure(b).filter(Boolean).join(" · ");
/* Le volte come in musica: una volta niente; due volte i segni di ripresa; di più, la ripresa e «×N». */
export function ripetuta(n, ...dentro){
  return h("span", {class: "ripetuta"}, n >= 2 ? svg(ripresa("inizio", 24)) : null, ...dentro, n >= 2 ? svg(ripresa("fine", 24)) : null,
    n > 2 ? h("span", {class: "ripetuta__n"}, `×${n}`) : null);
}
/* L'attacco: il comando rosso e, per i blocchi a tempo, la corona con i secondi per appoggiare il telefono. */
export function attaccoEl(testo, act, conCorona, extra){
  return h("div", {class: "attacco"}, azione(testo, act, "primaria", extra),
    conCorona ? h("span", {class: "attesa"}, svg(corona(30)), h("span", {"aria-hidden": "true"}, `${ATTESA}″`),
      h("span", {class: "sr"}, `Dopo il tocco hai ${ATTESA} secondi per appoggiare il telefono.`)) : null);
}

/* ---------- Come si suona: il tempo (♩ = 50, che apre la scelta) e le fasi da cui partire ---------- */
function andamento(b){
  const F = fasiOf(b), N = targetOf(b, F[0]);
  return h("div", {class: "andamento"},
    h("button", {type: "button", class: "tempo-segno", "data-act": "tempo", "aria-expanded": "false", "aria-controls": "tempo-pannello",
        "aria-label": `Tempo: ${bpmOf(b)} al minuto. Cambia`, id: "tempo-segno"},
      svg(semiminima(21)), h("span", {id: "bpm-pillola"}, `= ${bpmOf(b)}`)),
    F.length === 1 && N > 1 ? h("span", {class: "andamento__volte", role: "img", "aria-label": volte(N)}, ripetuta(N)) : null);
}
const tempoPannello = b => h("div", {class: "tempo-pannello", id: "tempo-pannello", hidden: true}, tempoEl(b, isGiro(b) ? null : curFig(), false));
/* Le fasi: la lettera di prova, poi il nome fra i segni di ripresa; si tocca quella da cui partire.
   Fino a tre fasi stanno tutte in vista; da quattro in su (le mani di una scala, le dodici tonalità) la fase scelta sta in una
   riga che apre l'elenco, come la scala: il contratto della Scheda vuole al più 7 comandi nella prima schermata. */
function fasiScelta(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  const i = phaseNow(b), nomeDi = j => F[j].nome || `Fase ${j + 1}`;
  const voci = h("div", {class: "fasi-scelta", role: "group", "aria-label": "Fase da cui partire"},
    F.map((f, j) => { const N = targetOf(b, f), nome = nomeDi(j);
      return h("button", {type: "button", class: "fase-voce", "data-act": "phase", "data-i": j, "aria-pressed": j === i ? "true" : "false",
          "aria-label": `${lettera(j)}, ${nome}: ${volte(N)}`},
        tondo(lettera(j), j === i ? "scelto" : "attesa", {"aria-hidden": "true"}), ripetuta(N, h("span", {class: "fase-voce__nome"}, nome))); }));
  if (F.length <= 3) return voci;
  return h("details", {class: "c-dettaglio scelta-fasi"},
    h("summary", {"aria-label": `Parti da ${lettera(i)}, ${nomeDi(i)}: fase ${i + 1} di ${F.length}. Cambia la fase`},
      tondo(lettera(i), "scelto", {"aria-hidden": "true"}), h("span", {class: "scelta-fasi__nome"}, nomeDi(i)), h("span", {class: "t-nota"}, `${i + 1} di ${F.length}`)),
    voci);
}

/* ---------- La tastiera da cui partire ---------- */
function partenza(b, grande, conNomi = true){
  const out = [];
  if (isGiro(b)){
    const C = chordsOf(giroOf(b)), W = giroWin(C), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
    [["r", ch.rh, W.r, "destra, l'accordo"], ["l", ch.bass, W.l, "sinistra, il basso"]].forEach(([hd, ns, lo, et]) => {
      const segni = ns.map(n => ({m: n.m, f: n.f, h: hd, k: "poi", nome: n.nome}));
      out.push({hd, et, svg: kbGrande(lo, fromWi(wi(lo) + W.n - 1), segni, Object.assign(grande ? {H: 150, BH: 92} : {...VICINO}, {nomi: conNomi, doNomi: !conNomi, tocca: true, label: `Mano ${et}: ${ns.map(n => n.nome || nomeDi(n.m)).join(", ")}`}))});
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
    out.push({hd, et, svg: kbGrande(lo, hi, segni, {...(grande ? {H: due ? 150 : 180, BH: due ? 92 : 110} : VICINO), nomi: conNomi, doNomi: !conNomi, tocca: true,
      label: `Dove parte la mano ${et}: ` + segni.slice().sort((a, b2) => a.m - b2.m).map(x => `${x.nome || nomeDi(x.m)}, dito ${x.f}`).join("; ")})});
  });
  return out;
}
/* La figura: una tastiera per mano, col nome della mano se sono due. È un oggetto largo: arriva al bordo delle tavole. */
function tavolaTastiera(b, o = {}){
  const kb = partenza(b, o.grande, !o.conto);
  return h("figure", {class: "figura-kb kb-tavola", "aria-label": "Da dove parte la mano"},
    kb.map(k => h("div", {class: "kb-mano"}, kb.length > 1 ? h("p", {class: "mano-et " + k.hd}, h("i", {"aria-hidden": "true"}), k.et) : null, svgIn("kb-box kb-prima", k.svg))));
}

/* ---------- Tutto in una schermata, nel conto ----------
   Il titolo, la tastiera da cui partire e il conto devono stare insieme nella prima schermata: se non ci stanno,
   le tastiere si rimpiccioliscono, ma non oltre metà della loro misura (numeri e nomi restano sopra i 14 px).
   Se non basta (il giro con due tastiere sul telefono chiuso), il conto si fa «stretto» (app.css): il titolo scende di un grado,
   gli spazi si stringono, e le tastiere riprendono il posto che resta. */
function stringiTastiere(su, svgs){ // vero se alla fine la colonna sta nella piega
  svgs.forEach(x => { x.style.width = ""; });
  const piega = parseFloat(getComputedStyle(su).minHeight) || innerHeight, troppo = su.getBoundingClientRect().height - piega;
  if (troppo <= 1) return true;
  const alti = svgs.map(x => x.getBoundingClientRect().height), tot = alti.reduce((a, x) => a + x, 0);
  const minimi = svgs.map(x => Math.ceil(x.viewBox.baseVal.height * .52)), f = Math.max(0, tot - troppo - 2) / tot; if (f >= 1) return true;
  // si stringe la larghezza, e l'altezza segue: la tastiera resta attaccata all'inizio della colonna, senza bande ai lati
  svgs.forEach((x, i) => { x.style.width = Math.floor(Math.max(minimi[i] / alti[i], f) * 1000) / 10 + "%"; });
  return su.getBoundingClientRect().height - piega <= 1;
}
export function adattaPrima(){
  document.querySelectorAll(".prima-su").forEach(su => {
    const svgs = [...su.querySelectorAll(".kb-prima svg")]; if (!svgs.length) return;
    delete su.dataset.stretto;
    if (!stringiTastiere(su, svgs) && su.classList.contains("conto")){ su.dataset.stretto = ""; stringiTastiere(su, svgs); }
  });
}

/* «Fatto: III. …»: il blocco appena finito, sopra il titolo di quello che viene (da leggere; nel conto basta il numero). */
function fattoEl(es){
  const fatto = !es && R.dopo ? blocks().find(x => x.id === R.dopo) : null;
  if (fatto) return h("p", {class: "c-ripresa fatto-prima"}, `Fatto: ${romano(numero(fatto))}. ${fatto.titolo}`);
  if (es && R.ended && !R.conto) return h("p", {class: "c-ripresa fatto-prima"}, "Fatto. Per ripeterlo, «Ancora».");
  return null;
}
const quanto = b => durata(b, "stima-blocco");
/* Cambiato il tempo, «♩ = 50» e la stima dei minuti seguono senza ridisegnare la schermata, così il fuoco resta su «−» e «+». */
export function aggiornaMisure(b){
  const p = $("#bpm-pillola"), q = $("#stima-blocco"), t = $("#tempo-segno");
  if (p) p.textContent = `= ${bpmOf(b)}`;
  if (q) q.textContent = durataTesto(b);
  if (t) t.setAttribute("aria-label", `Tempo: ${bpmOf(b)} al minuto. Cambia`);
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
  const s = restaConto(), F = fasiOf(b), i = phaseNow(b);
  // il conto è un momento, non una pagina: niente ritorno a Oggi (si ferma con «Ferma il conto» e si torna dalla scheda)
  const parole = [
    titoloBlocco(b, "titolo-blocco", {cls: "titolo-conto", titolo: "titolo-leggio", senzaScopo: true}),
    F.length > 1 ? h("p", {class: "parti"}, h("span", {class: "parti__da"}, "parti da"), letteraAccanto(i, F[i].nome) ? tondo(lettera(i), "scelto", {"aria-hidden": "true"}) : null, nelTesto(F[i], b)) : null];
  const parte = h("div", {class: "parte-box", id: "parte-box"},
    h("p", {class: "parte", role: "timer"}, h("span", null, "Parte fra "), h("span", {class: "parte__n", id: "parte-n"}, String(s)), " ", h("span", {id: "parte-u"}, secondi(s))),
    h("div", {class: "attacco"}, azione("Inizia ora", "inizia-ora", "primaria"), azione("Ferma il conto", "aspetta", "secondaria")));
  const kb = tavolaTastiera(b, {grande: true, conto: true}); // grande: se non ci sta, adattaPrima la rimpicciolisce
  if (o.dx){ metti(el, h("div", {class: "prima-su conto"}, parole, parte)); metti(o.dx, h("div", {class: "prima-su prima-kb"}, kb)); }
  else metti(el, h("div", {class: "prima-su conto"}, parole, kb, parte));
}

function vistaLettura(el, b, o){
  const es = inEsercizio();
  const testa = [
    o.anteprima ? null : cima(indietro(), h("p", {class: "t-nota"}, quanto(b))),
    o.anteprima ? null : fattoEl(es),
    R.ripresa && !o.anteprima ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    titoloBlocco(b, o.anteprima ? "titolo-anteprima" : "titolo-blocco"),
    h("div", {class: "come-si-suona"}, andamento(b), tempoPannello(b), fasiScelta(b), isScale(b) ? sceltaScala(b, false) : null)];
  const kb = tavolaTastiera(b, {grande: !!o.dx});
  const come = [comeSiFa(b, false), es ? nelEsercizio({...b, id: b._lib}, {ton: isScale(b) ? scSel(b).ton : null}) : null]; // gli Schemi dell'esercizio, sotto «Come si fa»
  const piede = h("div", {class: "piede"}, attaccoEl(R.ended ? "Ancora" : iniziato(b) ? "Riprendi" : "Inizia", "inizia", true));
  if (o.dx){ metti(el, testa, piede, come); metti(o.dx, h("div", {class: "prima-kb"}, kb)); }
  // l'anteprima a destra in Oggi ed Esercizi sta nella piega come la scheda da chiuso: la tastiera si stringe, «Inizia» non la copre
  else if (o.anteprima) metti(el, h("div", {class: "prima-su anteprima"}, testa, kb, piede), come);
  else metti(el, testa, kb, piede, come);
}
