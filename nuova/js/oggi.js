/* oggi.js — la sezione Oggi: la sessione preparata dopo l'ultima lezione e, alla fine, «Com'è andata?».
   Si apre qui (scelta del 5/12): in cima la lezione e quanti blocchi sono fatti, sotto i blocchi;
   il resto (suono, diario, dati, come funziona) sta chiuso in fondo. */
import { st, R } from "./stato.js";
import { blocks, estMin, fasiOf, targetOf, firstTodo, isGiro } from "./blocchi.js";
import { minutiDi, studyNow, ymd, VERSIONE } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { h, $, azione, scelta, metti } from "./dom.js";
import { GUSTO } from "./palco.js";

const VAL = {bene: "bene", cosi: "così così", no: "non ancora"};
const SEZIONI = [
  ["Oggi", "la sessione preparata dopo l'ultima lezione: si segue dall'alto, un blocco alla volta."],
  ["Esercizi", "tutti gli esercizi assegnati finora, per argomento: si ripetono quando servono."],
  ["Quaderno", "il manuale delle lezioni: ogni argomento spiegato e verificato, con gli Schemi."]];
let ripresa = null;
export const mostraRipresa = t => { ripresa = t; };

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const stimato = t => h("span", {class: "c-dato", "data-certezza": "stimato"}, t);
/* Una riga per la lista, uguale per tutti i blocchi: lo scopo; se il piano non lo dà, da dove viene il blocco; poi le fasi. */
function breve(b){
  const corta = t => { if (!t) return ""; if (t.length <= 52) return t; const c = t.slice(0, 50); return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:.·]\s*$/, "").trim() + "…"; };
  if (b.scopo) return corta(b.scopo);
  if (b.rif) return corta(b.rif);
  const F = fasiOf(b); if (F.length <= 1) return "";
  const t = F.map(f => `${f.nome}, ${targetOf(b, f)} ${targetOf(b, f) === 1 ? "volta" : "volte"}`).join(" · ");
  return t.length <= 52 ? t : `${F.length} fasi`;
}
export const restanti = () => blocks().filter(b => !st.S.done[b.id]).reduce((a, b) => a + estMin(b), 0);
export const fatti = () => blocks().filter(b => st.S.done[b.id]).length;
export function tempoSuonato(){ const s = secondiSuonati(); return s >= 60 ? `${minuti(Math.round(s / 60))} al piano oggi` : ""; }
export function aggiornaTempo(){ const el = $("#suonato"); if (el) el.textContent = tempoSuonato(); }

function sezioni(){
  return h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
    h("a", {class: "c-barra__voce", href: "./", "aria-current": "page"}, "Oggi"),
    h("a", {class: "c-barra__voce", href: "../#esercizi"}, "Esercizi"),
    h("a", {class: "c-barra__voce", href: "../quaderno.html"}, "Quaderno"));
}
function voce(b, i, inMano){
  const S = st.S, done = !!S.done[b.id], iniziato = (S.rep[b.id] || []).some(x => x > 0);
  const meta = [done ? h("span", null, "fatto") : iniziato ? h("span", null, "iniziato") : null, stimato(minuti(estMin(b)))];
  return h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "open", "data-i": i,
      "data-stato": done ? "chiuso" : i === firstTodo() ? "tocca-a-te" : "in-attesa", "aria-current": inMano ? "step" : null},
    h("span", {class: "c-voce__titolo"}, `${i + 1}. ${b.titolo}`), breve(b) ? h("span", {class: "c-voce__breve"}, breve(b)) : null, h("span", {class: "c-voce__meta"}, meta)));
}
function settimana(){
  const days = new Set((st.DIARIO || []).map(d => d.giorno)), now = studyNow(), dow = (now.getDay() + 6) % 7;
  let n = 0;
  for (let i = 0; i <= dow; i++){ const d = new Date(now); d.setDate(now.getDate() - dow + i); const k = ymd(d); if (days.has(k) || (i === dow && fatti() > 0)) n++; }
  return n === 0 ? "Questa settimana: ancora nessun giorno al piano." : `Questa settimana: ${n === 1 ? "1 giorno" : n + " giorni"} al piano.`;
}
export function diarioEl(n){
  const D = st.DIARIO || [];
  if (!D.length) return h("p", {class: "t-nota"}, "Ancora nessuna sessione: il diario si scrive da solo quando finisci un blocco.");
  return h("ol", {class: "diario"}, D.slice(0, n).map(d => {
    let when = d.giorno || ""; try { when = new Date(d.data).toLocaleString("it-IT", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}); } catch(e){}
    const v = d.valutazioni || {}, vt = (st.PLAN.valuta || []).filter(x => v[x.id]).map(x => `${x.nome}: ${VAL[v[x.id]] || v[x.id]}`).join(" · ");
    const nb = (d.blocchi_fatti || []).length;
    return h("li", null, h("p", null, `${when} · ${minuti(minutiDi(d))} al piano · ${nb === 1 ? "1 blocco" : nb + " blocchi"}`), vt ? h("p", {class: "t-nota"}, vt) : null, d.nota ? h("p", {class: "t-nota"}, d.nota) : null);
  }));
}
const dettaglio = (titolo, ...corpo) => h("details", {class: "c-dettaglio"}, h("summary", null, titolo), ...corpo);

export function vistaSessione(inMano){
  const el = $("#sessione"); if (!el) return;
  const P = st.PLAN, bs = blocks(), nd = fatti(), resta = restanti();
  const frase = nd === 0 ? `${bs.length} blocchi da fare` : nd === bs.length ? `Tutti i ${bs.length} blocchi fatti` : `${nd} di ${bs.length} blocchi fatti`;
  metti(el,
    sezioni(),
    h("header", {class: "testa"}, h("h1", {class: "t-titolo", id: "titolo", tabindex: "-1"}, P.lezione || "La sessione di oggi"), P.quando ? h("p", {class: "t-nota"}, P.quando) : null),
    h("div", {class: "c-verdetto"}, h("p", {class: "c-verdetto__frase"}, frase),
      h("p", {class: "t-nota"}, nd < bs.length ? ["Restano ", stimato(minuti(resta)), "."] : "Adesso: com'è andata?", " ", h("span", {id: "suonato"}, tempoSuonato()))),
    ripresa ? h("p", {class: "c-ripresa"}, ripresa) : null,
    st.PLAN_ERR ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("p", null, h("strong", null, "Attenzione: "), "la sessione nuova non si è caricata, resta quella di prima."), azione("Riprova", "riprova")) : null,
    h("section", {class: "c-gruppo", "aria-labelledby": "titolo-sessione"},
      h("h2", {class: "c-gruppo__titolo", id: "titolo-sessione"}, "La sessione", h("span", {class: "c-conteggio"}, String(bs.length))),
      h("ol", {class: "voci"}, bs.map((b, i) => voce(b, i, inMano === i)))),
    h("p", {class: "t-nota"}, settimana()),
    h("div", {class: "chiusi"},
      dettaglio("Suono e comandi",
        h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"}), azione("Prova il suono", "prova")),
        h("p", {class: "t-nota", id: "stato-suono"}, "Il suono parte al primo tocco."),
        h("p", {class: "t-nota"}, "Da computer: la barra spaziatrice avvia e ferma, le frecce cambiano blocco.")),
      P.fonte || (P.valuta || []).length ? dettaglio("Questa sessione",
        P.fonte ? h("p", {class: "t-corpo"}, P.fonte) : null,
        (P.valuta || []).length ? h("p", {class: "t-corpo"}, h("strong", null, "Da portare a lezione: "), P.valuta.map(v => v.nome).join(" · ")) : null) : null,
      dettaglio("Diario", diarioEl(5), h("div", {class: "filtri"}, azione("Copia per Claude", "perclaude")), h("p", {class: "c-frase testo-copia", id: "pctext-oggi", hidden: true})),
      dettaglio("I tuoi dati",
        h("p", {class: "t-corpo"}, "Tutto ciò che il Leggio tiene su questo telefono: la giornata, il diario, le spunte del quaderno. La chiave del quaderno resta fuori."),
        h("div", {class: "filtri"}, azione("Salva una copia dei dati", "copia-dati"), azione("Azzera la sessione di oggi", "reset", "quieta")),
        h("p", {class: "t-nota", id: "stato-dati", "aria-live": "polite"}),
        h("p", {class: "t-nota"}, `Versione ${VERSIONE} · sessione ${P.versione || "di riserva"}.`)),
      dettaglio("Come funziona il Leggio", h("dl", {class: "sezioni-spiega"}, SEZIONI.map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t)))))),
    h("p", {class: "t-nota versione"}, "Leggio nuovo, in prova · ", h("a", {href: "../"}, "torna alla versione di prima")));
}
export function vistaVuota(){
  const el = $("#sessione"); if (!el) return;
  metti(el, sezioni(), h("header", {class: "testa"}, h("h1", {class: "t-titolo", id: "titolo"}, "Leggio del piano")),
    h("div", {class: "c-verdetto"}, h("p", {class: "c-verdetto__frase"}, "La sessione non si è caricata"),
      h("p", {class: "t-nota"}, "Serve la rete la prima volta: poi il Leggio funziona anche senza.")),
    h("p", null, azione("Riprova", "riprova", "primaria")));
}
export function vistaFine(){
  const el = $("#blocco"); if (!el) return;
  const S = st.S, P = st.PLAN, V = P.valuta || [], tutteBene = V.length && V.every(v => S.val[v.id] === "bene");
  const GI = blocks().flatMap(b => isGiro(b) ? b.giri.filter(g => !g.esercizio) : []);
  const nota = h("textarea", {id: "nota", class: "c-cerca nota", rows: "3", "aria-label": "Nota per il diario", placeholder: "per esempio: nel moto contrario il pollice arriva tardi"});
  nota.value = S.nota || "";
  const nd = fatti(), n = blocks().length;
  metti(el,
    h("div", {class: "cima"}, azione("‹ Oggi", "home", "quieta", {class: "c-azione solo-stretto"})),
    h("h2", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Com'è andata?"),
    h("div", {class: "c-verdetto solo-stretto"}, h("p", {class: "c-verdetto__frase"}, nd === n ? `Tutti i ${n} blocchi fatti` : `${nd} di ${n} blocchi fatti`),
      tempoSuonato() ? h("p", {class: "t-nota"}, tempoSuonato() + ".") : null),
    ...V.map(v => h("div", {class: "valuta"}, h("p", {class: "t-titolo-3", id: "val-" + v.id}, v.nome),
      h("div", {class: "filtri", role: "group", "aria-labelledby": "val-" + v.id}, [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]].map(([k, l]) => scelta(l, "rate", S.val[v.id] === k, {"data-id": v.id, "data-v": k}))))),
    h("p", {class: "t-nota", id: "dstat", "aria-live": "polite"}, S.savedAt ? `Salvato nel diario alle ${S.savedAt}.` : "Il diario si scrive da solo: a ogni blocco fatto e a ogni risposta qui sopra."),
    tutteBene && P.messaggio ? h("div", {class: "messaggio"}, h("p", {class: "t-titolo-3"}, "Per la lezione"),
      h("p", {class: "c-frase"}, h("span", {"aria-hidden": "true"}, "«"), h("span", {class: "c-frase__testo", id: "msgtext"}, P.messaggio), h("span", {"aria-hidden": "true"}, "»")),
      azione("Copia il messaggio", "copia")) : null,
    dettaglio("Una nota per il diario", nota),
    h("p", {class: "t-nota"}, "«Copia per Claude» copia le sessioni nuove del diario, da incollare in chat."),
    h("p", {class: "c-frase testo-copia", id: "pctext", hidden: true}),
    GI.length ? dettaglio(`Brani provati (${GI.length})`, h("ul", {class: "diario"}, GI.map(g => h("li", null, h("p", null, g.titolo + (g.livello ? " · livello " + g.livello : "")), h("p", {class: "t-nota"}, [g.artista, S.gusto[g.id] ? "ti piace suonarlo: " + GUSTO[S.gusto[g.id]] : "non ancora provato"].filter(Boolean).join(" · ")))))) : null,
    dettaglio("Diario", diarioEl(5)));
}
