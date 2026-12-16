/* casa.js — il percorso sullo schermo (dalla 3.2.0): il benvenuto, l'elenco delle tappe e la pagina di una tappa.
   Percorso: le dodici tappe, il numero (quella di adesso nel riquadro), il titolo, che cosa si impara e, a destra, «adesso»,
   «passata» o la lezione da cui viene. Tappa: da dove viene, il titolo, i suoi esercizi (si aprono come in Esercizi), quando si
   passa alla dopo; per chi segue il percorso, nella tappa di adesso, «Inizia la seduta» (il solo rosso) e «Passo alla tappa …»;
   nelle altre «Comincia da questa tappa» o «Torna a questa tappa». Il benvenuto si vede una volta, su un telefono nuovo.
   Da aperto: l'elenco a sinistra, la tappa scelta (o quella di adesso) a destra; il benvenuto a sinistra, le tappe a destra. */
import { st, R } from "./stato.js";
import { estMin, hasBeat } from "./blocchi.js";
import { h, metti, azione, tondo, testoRiga, intere } from "./dom.js";
import { cima } from "./blocco.js";
import { attaccoEl } from "./prima.js";
import { nomeLeggio, segnoPf } from "./segni.js";
import { sezioni } from "./oggi.js";
import { primoDaFare } from "./flusso.js";
import { inPercorso, tappe, tappaN, tappaDiAdesso, criterio, esercizio, seduteBene, SEDUTE_BENE } from "./percorso.js";

const dettaglio = (titolo, attrs, ...corpo) => h("details", Object.assign({class: "c-dettaglio"}, attrs || {}), h("summary", null, titolo), ...corpo);

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const primi = n => h("span", {class: "c-dato", "data-certezza": "stimato"}, h("span", {"aria-hidden": "true"}, n + "′"), h("span", {class: "sr"}, minuti(n)));
const tappeConti = n => n === 1 ? "1 tappa" : n + " tappe";

/* Una tappa nell'elenco: il titolo; che cosa si impara solo per la tappa di adesso (le altre lo dicono quando si aprono). */
function rigaTappa(t, n0, perc, scelta){
  const adesso = perc && t.n === n0, passata = perc && t.n < n0;
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce voce-tappa", "data-act": "tappa", "data-n": t.n,
      "data-stato": adesso ? "tocca-a-te" : passata ? "chiuso" : "in-attesa", "aria-current": adesso ? "step" : scelta ? "true" : null},
    tondo(t.n, adesso ? "adesso" : passata ? "fatto" : "attesa", {"aria-hidden": "true"}),
    testoRiga([h("span", {class: "c-voce__nome"}, t.titolo), adesso ? h("span", {class: "c-voce__breve"}, t.breve) : null],
      h("span", null, adesso ? "adesso" : passata ? "passata" : perc ? "" : `lez. ${t.lezione}`))));
}
export function vistaPercorso(sx, dx, largo){
  const T = tappe(), perc = inPercorso(), n0 = tappaDiAdesso();
  metti(sx,
    h("header", {class: "frontespizio c-verdetto"}, h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, "Percorso"),
      h("p", {class: "frontespizio__conti"}, perc ? `${tappeConti(T.length)} · sei alla ${n0}` : `${tappeConti(T.length)}, nell'ordine delle lezioni`)),
    h("ol", {class: "voci indice tappe", "aria-label": "Le tappe"}, T.map(t => rigaTappa(t, n0, perc, largo && t.n === (R.tappa || n0)))),
    sezioni("percorso"));
  if (!largo){ metti(dx); return; }
  vistaTappa(dx, R.tappa || n0, {largo: true});
}

/* Un esercizio della tappa: il titolo, lo scopo, quanto dura; si apre come da Esercizi e si torna alla tappa. */
function rigaEsercizio(e, inOggi){
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce voce-esercizio", "data-act": "lib", "data-id": e.id, "data-da": "tappa"},
    testoRiga([h("span", {class: "c-voce__nome"}, intere(e.titolo)), e.scopo ? h("span", {class: "c-voce__breve"}, e.scopo) : null],
      inOggi ? h("span", null, "oggi") : primi(estMin(e)))));
}
/* o.largo: da aperto, a destra del Percorso (senza ritorno). */
export function vistaTappa(el, n, o = {}){
  if (!el) return;
  const T = tappaN(n) || tappaN(tappaDiAdesso()); if (!T){ metti(el); return; }
  const perc = inPercorso(), n0 = tappaDiAdesso(), N = tappe().length, adesso = perc && T.n === n0;
  const oggi = new Set((st.PLAN ? st.PLAN.blocchi : []).map(b => b.id));
  const es = T.esercizi.map(esercizio).filter(Boolean);
  const j = adesso ? primoDaFare() : -1, prossimo = j >= 0 ? st.PLAN.blocchi[j] : null;
  const tit = o.largo ? "titolo-tappa" : "titolo";
  metti(el,
    o.largo ? null : cima(azione("Percorso", "percorso", "secondaria", {class: "c-azione indietro", "aria-label": "Torna al Percorso"})),
    h("header", {class: "testa c-verdetto"},
      h("p", {class: "t-nota"}, inPercorso() ? `Tappa ${T.n} di ${N}` : `Tappa ${T.n} di ${N} · dalla lezione ${T.lezione}`),
      h(o.largo ? "h2" : "h1", {class: "t-titolo-2", id: tit, tabindex: "-1"}, T.titolo),
      h("p", {class: "t-corpo"}, T.breve)),
    adesso ? h("div", {class: "tappa-attacco"}, prossimo ? attaccoEl("Inizia la seduta", "inizia", hasBeat(prossimo)) : attaccoEl("Com'è andata?", "fine", false)) : null,
    h("section", {class: "sezione", "aria-labelledby": "tappa-es-" + T.n},
      h("h2", {class: "sezione__titolo", id: "tappa-es-" + T.n}, es.length === 1 ? "L'esercizio" : "Gli esercizi"),
      h("ol", {class: "voci indice"}, es.map(e => rigaEsercizio(e, adesso && oggi.has(e.id))))),
    passaEl(T, N, perc, adesso, n0),
    o.largo ? null : sezioni("percorso"));
}

/* Passare di tappa. Nella tappa di adesso: la regola e quante sedute sono andate «Bene» in tutto; arrivati a SEDUTE_BENE il
   passaggio è un comando, prima sta dietro «Passa comunque». Le altre tappe si scelgono dietro un tocco: la seduta di oggi cambia. */
function passaEl(T, N, perc, adesso, n0){
  const stato = h("p", {class: "t-nota", id: "stato-tappa-" + T.n, "aria-live": "polite"});
  if (!perc || !adesso){
    const salto = !perc ? null : dettaglio(T.n < n0 ? "Torna a questa tappa" : "Comincia da questa tappa", {class: "c-dettaglio salto"},
      h("p", {class: "t-corpo"}, `La seduta di oggi riparte da capo, con la tappa ${T.n}.`),
      azione(T.n < n0 ? `Torno alla tappa ${T.n}` : `Comincio dalla tappa ${T.n}`, "vai-tappa", "quieta", {"data-n": T.n}));
    return salto ? h("section", {class: "sezione passa", "aria-label": "Scegli questa tappa"}, salto, stato) : null;
  }
  if (T.n >= N) return h("section", {class: "sezione passa", "aria-labelledby": "tappa-passa-" + T.n},
    h("h2", {class: "sezione__titolo", id: "tappa-passa-" + T.n}, "Dopo l'ultima tappa"),
    h("p", {class: "t-corpo"}, "Le tappe passate restano da ripassare: una a giro entra nella seduta di ogni giorno."));
  const k = Math.min(seduteBene(T.n), SEDUTE_BENE), pronta = k >= SEDUTE_BENE;
  const passa = azione(`Passo alla tappa ${T.n + 1}`, "vai-tappa", pronta ? "secondaria" : "quieta", {"data-n": T.n + 1});
  return h("section", {class: "sezione passa", "aria-labelledby": "tappa-passa-" + T.n},
    h("h2", {class: "sezione__titolo", id: "tappa-passa-" + T.n}, `La tappa ${T.n + 1}`),
    h("p", {class: "t-corpo"}, criterio()),
    h("p", {class: "t-nota conta-bene"}, pronta ? `Tutto «Bene» in ${SEDUTE_BENE} sedute: puoi passare.` : `Tutto «Bene» in ${k} sedute su ${SEDUTE_BENE}.`),
    pronta ? passa : dettaglio("Passa comunque", {class: "c-dettaglio salto"}, passa),
    stato);
}

/* ---------- Il benvenuto: la prima apertura su un telefono nuovo ---------- */
const PUNTI = [
  ["A", "12 tappe", "Gli esercizi che un maestro ha dato, lezione dopo lezione."],
  ["B", "Ogni giorno", "La seduta è pronta nella Home: dita, tappa e ripasso."],
  ["C", "Quando passi", "Alla tappa dopo, quando in tre sedute ti è andato tutto bene."]];
export function vistaBenvenuto(sx, dx, largo){
  const N = tappe().length || 12;
  metti(sx,
    h("header", {class: "benvenuto c-verdetto"}, segnoPf(56), nomeLeggio(40, "marchio marchio--grande"),
      h("h1", {class: "t-titolo-2", id: "titolo", tabindex: "-1"}, "Il pianoforte, una tappa per volta.")),
    h("ol", {class: "voci benvenuto__punti"}, PUNTI.map(([l, t, d]) => h("li", null, tondo(l, "attesa", {"aria-hidden": "true"}),
      h("span", {class: "benvenuto__testo"}, h("span", {class: "c-voce__titolo"}, l === "A" ? `${N} tappe` : t), h("span", {class: "c-voce__breve"}, d))))),
    h("p", {class: "t-nota"}, "Serve una tastiera o un pianoforte, e il telefono sul leggio."),
    h("div", {class: "piede"}, attaccoEl("Inizia dalla prima tappa", "accogli", false)),
    azione("Faccio lezione con un maestro", "modo", "quieta", {"data-v": "lezioni", class: "c-azione benvenuto__lezioni"}));
  if (!largo){ metti(dx); return; }
  const T = tappe();
  metti(dx, h("section", {class: "sezione", "aria-labelledby": "benv-tappe"}, h("h2", {class: "sezione__titolo", id: "benv-tappe"}, "Le tappe"),
    h("ol", {class: "voci indice tappe"}, T.map(t => h("li", null, h("p", {class: "c-voce riga-voce voce-tappa"}, tondo(t.n, "attesa", {"aria-hidden": "true"}),
      testoRiga([h("span", {class: "c-voce__nome"}, t.titolo)])))))));
}
