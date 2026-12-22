/* zero-viste.js — le schermate che ha solo il modo «Da zero»: dove canti comodo, a orecchio, scrivi il tuo giro, dove hai
   inciampato, la tieni? E i loro comandi. La logica sta in zero.js; qui si disegna e si ascolta. */
import { curBlock } from "./blocchi.js";
import { audio, tone } from "./suono.js";
import { h, $, $$, azione, scelta, passi, annuncia, dettaglio } from "./dom.js";
import { giroIn, passaggi, cheFa, posti, RITMI, VUOL_DIRE } from "./armonia.js";
import { testoEl } from "./blocco.js";
import { ton, nomeTon, sposta, scegliTon, sigla, bozza, salvaBozza, giroDaIdea, segnaInciampo, tieni, nomeIdea, T } from "./zero.js";
import * as SU from "./suona.js";

/* ---------- Ascoltare un giro ----------
   Si programma poco per volta, così fermarsi è immediato. battuta(i): quale accordo sta suonando, -1 quando tace; idea: è
   il giro intero, che lo stesso comando ferma (un accordo sentito mentre lo scegli no). */
let suona = null;
export function fermaAscolto(){ if (!suona) return; clearInterval(suona.t); const s = suona; suona = null; s.fermo(); }
function ascolta(accordi, ritmo, bpm, battuta, idea){
  fermaAscolto(); const a = audio(); if (!a || !accordi.length) return;
  const colpi = RITMI[ritmo].colpi, seq = accordi.flatMap((c, i) => Array.from({length: c.beats}, (_, j) => [i, j])), beat = 60 / bpm;
  let k = 0, t = a.currentTime + .12; const me = {idea, fermo: () => battuta(-1)}; suona = me;
  me.t = setInterval(() => {
    while (k < seq.length && t < a.currentTime + .15){
      const [i, j] = seq[k], c = accordi[i], che = colpi[j % 4], d = ritmo === "lungo" ? beat * c.beats * .95 : beat * .9;
      if (che.includes("b")) c.bass.forEach(n => tone(n.m, t, Math.min(3, beat * c.beats * .95), .2));
      if (che.includes("a")) c.rh.forEach(n => tone(n.m, t, Math.min(3, d), .15));
      if (j === 0) setTimeout(() => { if (suona === me) battuta(i); }, Math.max(0, (t - a.currentTime) * 1000));
      t += beat; k++;
    }
    if (k >= seq.length && a.currentTime > t){ clearInterval(me.t); suona = null; battuta(-1); }
  }, 25);
}

/* ---------- Dove canti comodo ---------- */
let prova = null;                                             // la tonalità che stai provando
const tonOra = () => prova || ton();
function vistaTon(b){
  const t = tonOra(), C = giroIn(["I", "vi", "ii", "V7"], t);
  return [h("div", {class: "s-corpo"}, testoEl(b.testo)),
    h("section", {class: "c-scheda s-figura", id: "palco", "aria-label": "La tonalità"}, h("div", {class: "strumento strumento--centro"},
      h("div", {class: "passo-ton"}, azione("Più basso", "ton", "secondaria", {"data-d": "-1"}), h("p", {class: "ton", "aria-live": "polite"}, h("b", null, nomeTon(t)), h("span", null, "maggiore")), azione("Più alto", "ton", "secondaria", {"data-d": "1"})),
      h("ol", {class: "battute", "aria-label": "I quattro accordi"}, C.map(c => h("li", {class: "battuta battuta--ferma"}, h("b", null, c.disp)))),
      azione("Senti i quattro accordi", "ton-senti", "secondaria"))),
    h("div", {class: "s-piede"}, azione(`Canto comodo in ${nomeTon(t)}`, "ton-qui", "primaria"))];
}

/* ---------- A orecchio ----------
   «funzione»: che cosa fa l'ultimo accordo (chiude, chiede, riapre); «grado»: quale accordo arriva dopo la casa. */
let O = null;
const DICE = {I: ["Chiude", "sei a casa"], V7: ["Chiede", "resta in sospeso"], IV: ["Riapre", "comincia un tratto nuovo"]};
const COME = {IV: "è maggiore e sta fermo", V7: "non sta fermo, vuole tornare a casa", vi: "è l’unico minore dei tre"};
const caso = a => a[Math.floor(Math.random() * a.length)];
function nuovaDomanda(b){
  const W = b.widget, G = W.gradi.filter(g => !O.prima || O.prima.filter(x => x === g).length < 2 || O.prima[O.prima.length - 1] !== g), g = caso(G.length ? G : W.gradi);
  O.prima = [...(O.prima || []), g].slice(-2); O.seq = W.sequenze ? caso(W.sequenze[g]) : [g]; O.giusta = g; O.detta = null; O.sentita = false;
}
function aOrecchio(b){
  if (!O || O.id !== b.id) { O = {id: b.id, n: 1, ok: 0}; nuovaDomanda(b); }
  const W = b.widget, fun = W.chiede === "funzione", et = g => fun ? DICE[g][0] : `${g}, ${sigla(g)}`;
  const giusto = O.detta && O.detta === O.giusta;
  return [h("div", {class: "s-corpo"}, O.n === 1 ? testoEl(b.testo) : null, h("div", {class: "c-elenco"}, dettaglio("Se non sei sicuro", null, h("p", {class: "t-corpo"}, b.occhio)))),
    h("section", {class: "c-scheda s-figura", id: "palco", "aria-label": "A orecchio"}, h("div", {class: "strumento strumento--centro"},
      passi(O.n, W.giri), h("p", {class: "t-titolo-2", id: "or-dico", role: "status"}, !O.detta ? (fun ? "Che cosa fa l’ultimo accordo?" : "Dove si va, partendo da casa?") : giusto ? "Sì" : "No"),
      h("p", {class: "t-corpo or-perche"}, !O.detta ? null : fun ? `${DICE[O.giusta][0]}: ${DICE[O.giusta][1]}. Era ${sigla(O.giusta)}, il ${O.giusta}.` : `Era ${sigla(O.giusta)}, il ${O.giusta}: ${COME[O.giusta]}.`),
      azione(O.sentita ? "Riascolta" : "Ascolta", "or-senti", O.detta || O.sentita ? "secondaria" : "primaria"),
      h("div", {class: "risposte", role: "group", "aria-label": "La tua risposta"}, W.gradi.map(g => azione(et(g), "or-dico", "secondaria", {"data-v": g, disabled: O.detta || !O.sentita || null, "data-esito": O.detta ? (g === O.giusta ? "giusta" : g === O.detta ? "sbagliata" : null) : null}))))),
    h("div", {class: "s-piede"}, O.detta ? azione(O.n >= W.giri ? "Com’è andata" : "Avanti", "or-avanti", "primaria") : azione("Finisci qui", "fatto", "quieta"))];
}
/* Prima si sente dov'è casa: la nota, o casa con l'accordo che la chiede; poi un silenzio, poi la domanda. */
function sentiDomanda(b){
  const t = ton(), zitto = {bass: [], rh: [], beats: 1}, casa = posti(t).basso.get(String(giroIn(["I"], t)[0].lh.m % 12));
  const prima = b.widget.sequenze ? [{bass: [casa, {m: casa.m + 12}], rh: [], beats: 2}] : giroIn(["I:2", "V7:2", "I:3"], t);
  ascolta([...prima, zitto, ...giroIn(O.seq.map((g, i) => g + (i === O.seq.length - 1 ? ":4" : ":2")), t)], "lungo", 84, () => {}); O.sentita = true;
}

/* ---------- Scrivi il tuo giro ---------- */
let scelto = {id: null, i: 0};
const ritmoDice = k => `${RITMI[k].nome}: ${RITMI[k].dice}.`;
function vistaComponi(b){
  const z = bozza(b.bozza), N = z.gradi.length, i = scelto.id === b.id ? Math.min(scelto.i, N - 1) : 0, tav = b.tavolozza || T.find(t => t.id === b.bozza).inventa.tavolozza;
  return [h("div", {class: "s-corpo"}, testoEl(b.testo), b.occhio ? h("div", {class: "c-elenco"}, dettaglio("E la melodia?", null, h("p", {class: "t-corpo"}, b.occhio))) : null),
    h("section", {class: "c-scheda s-figura", id: "palco", "aria-label": "Il tuo giro"}, h("div", {class: "strumento"},
      h("div", {class: "battute", role: "group", "aria-label": "Le battute: tocca quella da cambiare"}, z.gradi.map((g, j) => h("button", {type: "button", class: "battuta", "data-act": "bt", "data-i": j, "aria-pressed": j === i ? "true" : "false", "aria-label": `Battuta ${j + 1}: ${sigla(g)}, ${g}`}, h("b", null, sigla(g)), h("span", null, cheFa(z.gradi, j))))),
      h("p", {class: "t-nota", id: "bt-dico"}, `Battuta ${i + 1}, ${cheFa(z.gradi, i)}: ${VUOL_DIRE[cheFa(z.gradi, i)]}. Tocca un accordo per cambiarla.`),
      h("div", {class: "c-filtri tavolozza", role: "group", "aria-label": `L’accordo della battuta ${i + 1}`}, tav.map(g => h("button", {type: "button", class: "c-filtro", "data-act": "tav", "data-v": g, "aria-pressed": g === z.gradi[i] ? "true" : "false", "aria-label": `${sigla(g)}, ${g}`}, h("b", null, sigla(g)), h("span", {class: "filtro__n"}, g)))),
      scelta("L’accompagnamento", "ritmo", Object.entries(RITMI).map(([k, r]) => [k, r.nome]), z.ritmo, {class: "c-scelta c-scelta--larga"}), h("p", {class: "t-nota", id: "ritmo-dice"}, ritmoDice(z.ritmo)))),
    h("div", {class: "s-piede"}, h("div", {class: "comandi comandi--larghi"}, azione("Finisci qui", "fatto", "quieta"), azione("Ascolta", "senti-idea"), azione("Suonalo tu", "suona-idea", "primaria")))];
}
const accendiBattuta = i => $$(".battute .battuta").forEach((x, j) => x.toggleAttribute("data-ora", j === i));

/* ---------- Alla fine: dove hai inciampato, la tieni? ---------- */
export function vistaInciampo(b){
  const P = passaggi(b.giri[0].gradi);
  return h("div", {class: "s-centro s-centro--largo"}, h("p", {class: "l-secondo"}, "La canzone, come viene"), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Dove hai inciampato?"),
    h("div", {class: "passaggi", role: "group", "aria-label": "Il passaggio fra due accordi"}, P.map(([x, y]) => h("button", {type: "button", class: "c-filtro", "data-act": "inciampo", "data-v": `${x}>${y}`, "aria-label": `Da ${sigla(x)} a ${sigla(y)}`}, sigla(x), h("span", {"aria-hidden": "true"}, "→"), sigla(y)))),
    h("div", {class: "comandi comandi--larghi"}, azione("Quando canto", "inciampo", "secondaria", {"data-v": "voce"}), azione("Da nessuna parte", "inciampo", "secondaria", {"data-v": "niente"})),
    h("p", {class: "da-sola", id: "da-sola", "aria-hidden": "true"}));
}
/* Dopo il passaggio ripetuto: l'app non ti sente, lo dici tu. */
export const vistaTre = b => h("div", {class: "s-centro"}, h("p", {class: "l-secondo"}, b.titolo), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Tre giuste di fila?"),
  h("div", {class: "comandi comandi--larghi"}, azione("Sì", "tre", "secondaria", {"data-v": "si"}), azione("Non ancora", "tre", "secondaria", {"data-v": "no"})), h("p", {class: "da-sola", id: "da-sola", "aria-hidden": "true"}));
export function vistaIdea(b){
  const z = bozza(b.bozza);
  return h("div", {class: "s-centro"}, h("p", {class: "l-secondo"}, nomeIdea(z)), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "La tieni?"),
    h("div", {class: "comandi comandi--larghi"}, azione("Tienila", "idea", "secondaria", {"data-v": "tieni"}), azione("Lasciala andare", "idea", "secondaria", {"data-v": "lascia"})),
    h("p", {class: "t-nota"}, "Le idee che tieni stanno in Tappa."), h("p", {class: "da-sola", id: "da-sola", "aria-hidden": "true"}));
}

/* ---------- Le schermate da toccare, per tipo ---------- */
const VISTE = {tonalita: vistaTon, orecchio: aOrecchio, componi: vistaComponi, inventa: vistaComponi};
export const haVista = b => !!(b && b.widget && VISTE[b.widget.tipo]);
export const vistaZero = b => VISTE[b.widget.tipo](b);
/* Uscendo dall'esercizio si riparte da capo: la domanda, la tonalità in prova. */
export function chiudiZero(){ fermaAscolto(); O = null; prova = null; }

const rifai = () => { fermaAscolto(); SU.disegna(); };
const ferma = (testo, act) => { const b = $(`[data-act=${act}]`); if (b) b.textContent = testo; };
export const comandiZero = {
  ton: t => { prova = sposta(tonOra(), +t.dataset.d); rifai(); sentiTon(); $(`[data-act=ton][data-d="${t.dataset.d}"]`)?.focus({preventScroll: true}); },
  "ton-senti": () => suona ? fermaAscolto() : sentiTon(),
  "ton-qui": () => { const x = nomeTon(tonOra()); scegliTon(tonOra()); chiudiZero(); SU.fattoTon(`Da adesso la canzone è in ${x}.`); },
  "or-senti": () => { sentiDomanda(curBlock()); if (!O.detta){ SU.disegna(); $("[data-act=or-senti]")?.focus({preventScroll: true}); } },
  "or-dico": t => { O.detta = t.dataset.v; if (O.detta === O.giusta) O.ok++; fermaAscolto(); SU.disegna(); $("[data-act=or-avanti]")?.focus({preventScroll: true}); },
  "or-avanti": () => { const b = curBlock(), N = b.widget.giri;
    if (O.n >= N){ const ok = O.ok; chiudiZero(); SU.rispondi(ok >= N - 1 ? "bene" : ok >= N / 2 ? "cosi" : "no", `${ok} su ${N}. `); return; }
    O.n++; nuovaDomanda(b); sentiDomanda(b); SU.disegna(); },
  bt: t => { scelto = {id: curBlock().id, i: +t.dataset.i}; rifai(); $(`[data-act=bt][data-i="${t.dataset.i}"]`)?.focus({preventScroll: true}); },
  tav: t => { const b = curBlock(), z = bozza(b.bozza), i = scelto.id === b.id ? scelto.i : 0, g = t.dataset.v; z.gradi[i] = g; salvaBozza(b.bozza, z);
    scelto = {id: b.id, i: (i + 1) % z.gradi.length}; rifai(); ascolta(giroIn([g + ":2"], ton()), "lungo", 90, () => {}); annuncia(`Battuta ${i + 1}: ${sigla(g)}`); },
  ritmo: t => { const b = curBlock(), z = bozza(b.bozza); z.ritmo = t.value; salvaBozza(b.bozza, z); fermaAscolto(); $("#ritmo-dice").textContent = ritmoDice(t.value); },
  "senti-idea": () => { if (suona && suona.idea){ fermaAscolto(); return; } const z = bozza(curBlock().bozza);
    ascolta(giroIn(z.gradi, ton()), z.ritmo, 84, i => { accendiBattuta(i); if (i < 0) ferma("Ascolta", "senti-idea"); }, true); ferma("Ferma", "senti-idea"); },
  "suona-idea": () => { const b = curBlock(); fermaAscolto(); giroDaIdea(b, bozza(b.bozza), b.ruolo === "nuovo" ? 2 : 3); SU.conto(true); },
  inciampo: t => { segnaInciampo(t.dataset.v); SU.dopoInciampo(t.dataset.v); },
  tre: t => SU.dopoTre(t.dataset.v === "si"),
  idea: t => { const b = curBlock(); if (t.dataset.v === "tieni") tieni(bozza(b.bozza)); SU.dopoIdea(t.dataset.v === "tieni"); },
};
function sentiTon(){ ascolta(giroIn(["I", "vi", "ii", "V7"], tonOra()), "lungo", 72, i => { accendiBattuta(i); if (i < 0) ferma("Senti i quattro accordi", "ton-senti"); }, true); ferma("Ferma", "ton-senti"); }
