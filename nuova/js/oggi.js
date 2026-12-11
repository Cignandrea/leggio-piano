/* oggi.js — Oggi e la fine. Oggi si apre col verdetto, «Adesso: 3. …», quanti blocchi sono fatti e quanti minuti restano,
   e un solo bottone; sotto i blocchi che mancano; chiusi in fondo i fatti, «Per la lezione» e il resto.
   «Per la lezione» (le domande e il messaggio per il maestro) è fuori dalla sessione: una riga chiusa qui e alla fine.
   Da aperto Oggi è la metà sinistra; a destra il blocco di adesso. */
import { st, R } from "./stato.js";
import { blocks, estMin, fasiOf, targetOf, hasBeat, isGiro } from "./blocchi.js";
import { minutiDi, studyNow, ymd, VERSIONE } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { sessione, numero, lezione, fattiSessione, tuttiFatti } from "./flusso.js";
import { h, $, azione, scelta, metti } from "./dom.js";
import { GUSTO } from "./palco.js";
import { testoEl, vociNumerate } from "./blocco.js";
import { ATTESA } from "./prima.js";

const VAL = {bene: "bene", cosi: "così così", no: "non ancora"};
const SEZIONI = [
  ["Oggi", "la sessione preparata dopo l'ultima lezione. Parte con un tocco e va avanti da sola: fra un blocco e l'altro hai 10 secondi; un blocco mai fatto aspetta «Inizia»."],
  ["Al piano", "mentre suoni lo schermo mostra la fase, il conto, la posizione della mano e che cosa viene poi. Un tocco dove vuoi, la barra spaziatrice o un pedale mettono in pausa: lì ci sono tutti i comandi."],
  ["Esercizi", "tutti gli esercizi assegnati finora, per argomento: si ripetono quando servono."],
  ["Quaderno", "il manuale delle lezioni: ogni argomento spiegato e verificato, con gli Schemi."]];

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const stimato = t => h("span", {class: "c-dato", "data-certezza": "stimato"}, t);
const dettaglio = (titolo, ...corpo) => h("details", {class: "c-dettaglio"}, h("summary", null, titolo), ...corpo);
export const restanti = () => sessione().filter(b => !st.S.done[b.id]).reduce((a, b) => a + estMin(b), 0);
export function tempoSuonato(){ const s = secondiSuonati(); return s >= 60 ? `${minuti(Math.round(s / 60))} al piano oggi` : ""; }
export function aggiornaTempo(){ const el = $("#suonato"); if (el) el.textContent = tempoSuonato(); }

/* Una riga per la lista, uguale per tutti i blocchi: lo scopo; se il piano non lo dà, da dove viene il blocco; poi le fasi. */
function breve(b){
  const corta = t => { if (!t) return ""; if (t.length <= 52) return t; const c = t.slice(0, 50); return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:.·]\s*$/, "").trim() + "…"; };
  if (b.scopo) return corta(b.scopo);
  if (b.rif) return corta(b.rif);
  const F = fasiOf(b); if (F.length <= 1) return "";
  const t = F.map(f => `${f.nome}, ${targetOf(b, f)} ${targetOf(b, f) === 1 ? "volta" : "volte"}`).join(" · ");
  return t.length <= 52 ? t : `${F.length} fasi`;
}
function voce(b, adesso){
  const i = blocks().indexOf(b), done = !!st.S.done[b.id], iniziato = (st.S.rep[b.id] || []).some(x => x > 0);
  return h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "open", "data-i": i,
      "data-stato": done ? "chiuso" : adesso ? "tocca-a-te" : "in-attesa", "aria-current": adesso ? "step" : null},
    h("span", {class: "c-voce__titolo"}, `${numero(b)}. ${b.titolo}`), breve(b) ? h("span", {class: "c-voce__breve"}, breve(b)) : null,
    h("span", {class: "c-voce__meta"}, done ? h("span", null, "fatto") : iniziato ? h("span", null, "iniziato") : null, stimato(minuti(estMin(b))))));
}
/* Le sezioni del Leggio, in cima a Oggi e a Esercizi; cur dice dove sei. */
export function sezioni(cur = "oggi"){
  const voce = (t, act, k) => h("button", {type: "button", class: "c-barra__voce", "data-act": act, "aria-current": cur === k ? "page" : null}, t);
  return h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
    voce("Oggi", "home", "oggi"), voce("Esercizi", "esercizi", "esercizi"),
    h("a", {class: "c-barra__voce", href: "quaderno.html"}, "Quaderno"));
}
function settimana(){
  const days = new Set((st.DIARIO || []).map(d => d.giorno)), now = studyNow(), dow = (now.getDay() + 6) % 7;
  let n = 0;
  for (let i = 0; i <= dow; i++){ const d = new Date(now); d.setDate(now.getDate() - dow + i); const k = ymd(d); if (days.has(k) || (i === dow && fattiSessione() > 0)) n++; }
  return n === 0 ? "Questa settimana: ancora nessun giorno al piano." : `Questa settimana: ${n === 1 ? "1 giorno" : n + " giorni"} al piano.`;
}
const avanzamento = () => { const S = sessione(); return h("div", {class: "avanzamento", "aria-hidden": "true"},
  S.map(b => h("i", {class: st.S.done[b.id] ? "fatto" : b === blocks()[st.S.cur] ? "ora" : null}))); };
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

/* ---------- Per la lezione: le domande da chiarire e il messaggio per il maestro ----------
   Il messaggio compare quando tutte le valutazioni sono «Bene», come nella 2.9.3. */
export function perLaLezione(){
  const L = lezione(), P = st.PLAN, V = P.valuta || [], bene = V.length > 0 && V.every(v => st.S.val[v.id] === "bene");
  if (!L && !P.messaggio) return null;
  const n = L ? vociNumerate(L.testo) : 0;
  const titolo = "Per la lezione" + (n ? `: ${n === 1 ? "1 domanda" : n + " domande"}` : "") + (P.messaggio ? (n ? " e il messaggio" : ": il messaggio") : "");
  return dettaglio(titolo,
    L && L.testo ? testoEl(L.testo) : null,
    L && L.occhio ? h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), L.occhio) : null,
    L && L.rif ? h("p", {class: "t-nota"}, L.rif) : null,
    P.messaggio ? (bene
      ? h("div", {class: "messaggio"}, h("p", {class: "t-titolo-3"}, "Il messaggio per il maestro"),
          h("p", {class: "c-frase"}, h("span", {"aria-hidden": "true"}, "«"), h("span", {class: "c-frase__testo", id: "msgtext"}, P.messaggio), h("span", {"aria-hidden": "true"}, "»")),
          azione("Copia il messaggio", "copia"))
      : h("p", {class: "t-nota"}, "Il messaggio per il maestro compare qui quando a «Com'è andata?» rispondi «Bene» a tutto.")) : null);
}

/* ---------- La sessione ----------
   o.compatta: da aperto, metà sinistra (il verdetto e il bottone stanno a destra, sul blocco di adesso). */
export function vistaSessione(el, adesso, o = {}){
  if (!el) return;
  const P = st.PLAN, S = sessione(), nd = fattiSessione(), tutti = tuttiFatti(), resta = restanti();
  const ora = adesso >= 0 ? blocks()[adesso] : null, fatti = S.filter(b => st.S.done[b.id]);
  const daFare = S.filter(b => !st.S.done[b.id] && (o.compatta || b !== ora));
  const stato = tutti ? `Sessione finita: ${S.length} di ${S.length}` : `${nd} di ${S.length} fatti`;
  const testa = o.compatta
    ? h("div", {class: "riassunto"}, h("p", {class: "t-titolo-2"}, stato),
        h("p", {class: "t-nota"}, tutti ? "" : ["restano ", stimato(minuti(resta)), " "], h("span", {id: "suonato"}, tempoSuonato())), avanzamento())
    : h("div", {class: "c-verdetto"},
        h("p", {class: "c-verdetto__frase"}, tutti ? stato : `Adesso: ${numero(ora)}. ${ora.titolo}`),
        h("p", {class: "t-nota"}, tutti ? "" : [`${nd} di ${S.length} fatti · restano `, stimato(minuti(resta)), " "], h("span", {id: "suonato"}, tempoSuonato())),
        avanzamento());
  const bottone = o.compatta ? null : tutti
    ? [azione("Com'è andata?", "fine", "primaria", {class: "c-azione largo"})]
    : [azione(nd > 0 || (st.S.rep[ora.id] || []).some(x => x > 0) ? "Riprendi" : "Inizia", "inizia", "primaria", {class: "c-azione largo"}),
       hasBeat(ora) ? h("p", {class: "suggerimento"}, `Dopo il tocco hai ${ATTESA} secondi per appoggiare il telefono.`) : null];
  metti(el,
    sezioni(),
    h("header", {class: "testa"}, h("h1", {class: "t-titolo", id: "titolo", tabindex: "-1"}, P.lezione || "La sessione di oggi"), P.quando ? h("p", {class: "t-nota"}, P.quando) : null),
    testa,
    R.ripresa && !o.compatta ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    st.PLAN_ERR ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("p", null, h("strong", null, "Attenzione: "), "la sessione nuova non si è caricata, resta quella di prima."), azione("Riprova", "riprova")) : null,
    bottone,
    daFare.length ? h("ol", {class: "voci", "aria-label": o.compatta ? "I blocchi da fare" : "Dopo"}, daFare.map(b => voce(b, o.compatta && b === ora))) : null,
    nd > 0 && !tutti ? azione("Finisci qui: com'è andata?", "fine", "quieta", {class: "c-azione sinistra"}) : null,
    h("p", {class: "t-nota"}, settimana()),
    h("div", {class: "chiusi"},
      fatti.length ? dettaglio(`Fatti oggi: ${fatti.length}`, h("ol", {class: "voci"}, fatti.map(b => voce(b, false)))) : null,
      perLaLezione(),
      dettaglio("Suono e comandi",
        h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"}), azione("Prova il suono", "prova")),
        h("p", {class: "t-nota", id: "stato-suono"}, "Il suono parte al primo tocco."),
        h("p", {class: "t-corpo"}, "Mentre suoni: un tocco dove vuoi, la barra spaziatrice, Invio, le frecce o un pedale (pagina su e giù) mettono in pausa; in pausa e prima del blocco gli stessi tasti fanno partire.")),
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
/* Da aperto, a destra in Oggi quando la sessione è finita. */
export function finitaAnteprima(el){
  const S = sessione();
  metti(el, h("div", {class: "c-verdetto"}, h("p", {class: "c-verdetto__frase"}, `Sessione finita: ${S.length} di ${S.length}`),
      h("p", {class: "t-nota"}, tempoSuonato() ? tempoSuonato() + "." : "Il diario è già scritto.")),
    azione("Com'è andata?", "fine", "primaria", {class: "c-azione largo"}));
}
/* Senza sessione: mentre arriva dalla rete «Carico…»; se non arriva, l'avviso e «Riprova». */
export function vistaVuota(el){
  if (!el) return;
  const carica = !!R.carica;
  metti(el, sezioni(), h("header", {class: "testa"}, h("h1", {class: "t-titolo", id: "titolo"}, "Leggio del piano")),
    h("div", {class: "c-verdetto", role: "status"}, h("p", {class: "c-verdetto__frase"}, carica ? "Carico la sessione di oggi…" : "La sessione non si è caricata"),
      h("p", {class: "t-nota"}, "Serve la rete la prima volta: poi il Leggio funziona anche senza.")),
    carica ? null : azione("Riprova", "riprova", "primaria", {class: "c-azione largo"}));
}

/* ---------- La fine: com'è andata, la nota, la copia per Claude; chiusi «Per la lezione» e i blocchi fatti ---------- */
export function vistaFine(sx, dx){
  const S = st.S, P = st.PLAN, V = P.valuta || [], SS = sessione(), nd = fattiSessione();
  const GI = SS.flatMap(b => isGiro(b) ? b.giri.filter(g => !g.esercizio) : []);
  const nota = h("textarea", {id: "nota", class: "c-cerca nota", rows: "3", "aria-label": "Nota per il diario", placeholder: "per esempio: nel moto contrario il pollice arriva tardi"});
  nota.value = S.nota || "";
  const salvato = S.savedAt ? `salvato nel diario alle ${S.savedAt}` : "il diario si scrive da solo";
  metti(sx,
    h("div", {class: "riga cima"}, azione("‹ Oggi", "home", "quieta")),
    h("div", {class: "c-verdetto"}, h("p", {class: "c-verdetto__frase", id: "titolo-blocco", tabindex: "-1"}, nd === SS.length ? `Sessione finita: ${nd} di ${SS.length}` : `${nd} di ${SS.length} blocchi fatti`),
      h("p", {class: "t-nota", id: "dstat", "aria-live": "polite"}, [tempoSuonato(), salvato].filter(Boolean).join(" · ") + ".")),
    V.length ? h("h2", {class: "t-titolo-3"}, "Com'è andata?") : null,
    V.map(v => h("div", {class: "valuta"}, h("p", {class: "valuta__nome", id: "val-" + v.id}, v.nome),
      h("div", {class: "filtri", role: "group", "aria-labelledby": "val-" + v.id}, [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]].map(([k, l]) => scelta(l, "rate", S.val[v.id] === k, {"data-id": v.id, "data-v": k}))))));
  metti(dx,
    dettaglio("Una nota per il diario", nota),
    azione("Copia per Claude", "perclaude", "primaria", {class: "c-azione largo", id: "perclaude"}),
    h("p", {class: "t-nota"}, "Copia le sessioni nuove del diario, da incollare in chat."),
    h("p", {class: "c-frase testo-copia", id: "pctext", hidden: true}),
    h("div", {class: "chiusi"},
      perLaLezione(),
      dettaglio(`Blocchi fatti: ${nd} di ${SS.length} · togli o aggiungi`,
        h("p", {class: "t-nota"}, "Con la partenza da sola un blocco saltato può risultare fatto: toccalo per toglierlo, o per segnarlo se l'hai suonato."),
        h("ol", {class: "voci"}, SS.map(b => h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "segna", "data-id": b.id, "aria-pressed": S.done[b.id] ? "true" : "false"},
          h("span", {class: "c-voce__titolo"}, `${numero(b)}. ${b.titolo}`), h("span", {class: "c-voce__meta"}, h("span", null, S.done[b.id] ? "fatto" : "non fatto"))))))),
      GI.length ? dettaglio(`Brani provati: ${GI.length}`, h("ul", {class: "diario"}, GI.map(g => h("li", null, h("p", null, g.titolo + (g.livello ? " · livello " + g.livello : "")),
        h("p", {class: "t-nota"}, [g.artista, S.gusto[g.id] ? "ti piace suonarlo: " + GUSTO[S.gusto[g.id]] : "non ancora provato"].filter(Boolean).join(" · ")))))) : null,
      dettaglio("Diario", diarioEl(5))));
}
