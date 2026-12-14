/* oggi.js — Oggi, le sue due pagine («Per la lezione», «Altro») e la fine, nella forma «Strumento».
   Oggi si apre col titolo della lezione, quanti blocchi e quanti minuti, e la barra dell'avanzamento;
   poi la tavola del blocco di adesso, con il solo «Inizia»; sotto «Poi» (i blocchi che mancano) e «Fatti oggi»;
   in fondo «Questa settimana», le righe «Per la lezione» e «Altro», e la barra delle sezioni.
   Da aperto Oggi è la metà sinistra, con un elenco solo nell'ordine della sessione; a destra il blocco di adesso,
   o la pagina aperta da una delle due righe. «Per la lezione» (le domande e il messaggio per il maestro) è fuori dalla sessione. */
import { st, R } from "./stato.js";
import { blocks, estMin, hasBeat, isGiro } from "./blocchi.js";
import { minutiDi, studyNow, ymd, VERSIONE } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { sessione, numero, lezione, fattiSessione, tuttiFatti } from "./flusso.js";
import { h, $, azione, scelta, metti, tondo, tavola, segmenti, testoRiga, sceltaTema } from "./dom.js";
import { GUSTO } from "./palco.js";
import { testoEl, vociNumerate, rifEl, cima } from "./blocco.js";
import { ATTESA } from "./prima.js";

const VAL = {bene: "bene", cosi: "così così", no: "non ancora"};
const SEZIONI = [
  ["Oggi", "la sessione preparata dopo l'ultima lezione. Parte con un tocco e va avanti da sola: fra un blocco e l'altro hai 10 secondi; un blocco mai fatto aspetta «Inizia»."],
  ["Al piano", "mentre suoni lo schermo mostra la fase, la volta, la posizione della mano, il battito e che cosa viene poi. Un tocco dove vuoi, la barra spaziatrice o un pedale mettono in pausa: lì ci sono tutti i comandi."],
  ["Esercizi", "tutti gli esercizi assegnati finora, per argomento: si ripetono quando servono."],
  ["Quaderno", "il manuale delle lezioni: ogni argomento spiegato e verificato, con gli Schemi."]];
const GIORNI = [["L", "lunedì"], ["M", "martedì"], ["M", "mercoledì"], ["G", "giovedì"], ["V", "venerdì"], ["S", "sabato"], ["D", "domenica"]];

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const stimato = t => h("span", {class: "c-dato", "data-certezza": "stimato"}, t);
const dettaglio = (titolo, attrs, ...corpo) => h("details", Object.assign({class: "c-dettaglio"}, attrs || {}), h("summary", null, titolo), ...corpo);
export const restanti = () => sessione().filter(b => !st.S.done[b.id]).reduce((a, b) => a + estMin(b), 0);
export function tempoSuonato(){ const s = secondiSuonati(); return s >= 60 ? `${minuti(Math.round(s / 60))} al piano oggi` : ""; }
/* #suonato porta il tempo al piano dentro la riga sotto il titolo, con il suo « · » davanti quando c'è. */
export function aggiornaTempo(){ const el = $("#suonato"); if (el){ const t = tempoSuonato(); el.textContent = t ? " · " + t : ""; } }
const suonatoEl = () => { const t = tempoSuonato(); return h("span", {id: "suonato"}, t ? " · " + t : ""); };
const indietroOggi = () => azione("‹ Oggi", "home", "secondaria", {class: "c-azione indietro"});

/* ---------- La barra delle sezioni: in basso, la corrente in una pillola ---------- */
export function sezioni(cur = "oggi"){
  const voce = (t, act, k) => h("button", {type: "button", class: "c-barra__voce", "data-act": act, "aria-current": cur === k ? "page" : null}, h("span", null, t));
  return h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
    voce("Oggi", "home", "oggi"), voce("Esercizi", "esercizi", "esercizi"),
    h("a", {class: "c-barra__voce", href: "quaderno.html"}, h("span", null, "Quaderno")));
}

/* ---------- Questa settimana: i sette giorni, quelli al piano in inchiostro, oggi con l'anello ---------- */
function giorniSettimana(){
  const days = new Set((st.DIARIO || []).map(d => d.giorno)), now = studyNow(), dow = (now.getDay() + 6) % 7, out = [];
  for (let i = 0; i < 7; i++){
    const d = new Date(now); d.setDate(now.getDate() - dow + i);
    out.push({i, oggi: i === dow, fatto: i <= dow && (days.has(ymd(d)) || (i === dow && fattiSessione() > 0))});
  }
  return out;
}
export const giorniAlPiano = () => giorniSettimana().filter(g => g.fatto).length;
function settimanaEl(){
  const G = giorniSettimana(), n = G.filter(g => g.fatto).length;
  return tavola({class: "settimana-tavola", "aria-labelledby": "sett-t"},
    h("div", {class: "tavola__testa"}, h("h2", {class: "tavola__titolo", id: "sett-t"}, "Questa settimana"),
      h("p", {class: "t-nota"}, n === 0 ? "ancora nessun giorno al piano" : `${n === 1 ? "1 giorno" : n + " giorni"} al piano`)),
    h("ol", {class: "settimana"}, G.map(g => h("li", {"data-stato": g.fatto ? "fatto" : g.oggi ? "oggi" : null, "aria-current": g.oggi ? "date" : null},
      h("span", {"aria-hidden": "true"}, GIORNI[g.i][0]), h("span", {class: "sr"}, GIORNI[g.i][1] + (g.oggi ? ", oggi" : "") + (g.fatto ? ": al piano" : ""))))));
}

/* ---------- Le righe ---------- */
/* Un blocco della sessione: il tondo (il numero, pieno se è quello di adesso, con la spunta se è fatto), il titolo, i minuti. */
function rigaBlocco(b, stato){
  const i = blocks().indexOf(b), fatto = stato === "fatto", adesso = stato === "adesso", iniziato = !fatto && (st.S.rep[b.id] || []).some(x => x > 0);
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "open", "data-i": i,
      "data-stato": fatto ? "chiuso" : adesso ? "tocca-a-te" : "in-attesa", "aria-current": adesso ? "step" : null},
    tondo(numero(b), fatto ? "fatto" : adesso ? "adesso" : "attesa", {"aria-hidden": "true"}),
    testoRiga(b.titolo, fatto ? h("span", null, "fatto") : iniziato ? h("span", null, "iniziato") : stimato(minuti(estMin(b))))));
}
/* Una riga che apre una pagina: il titolo, una riga sotto, e «›». */
const rigaApri = (titolo, sotto, act, corrente) => h("ul", {class: "voci apri"}, h("li", null,
  h("button", {type: "button", class: "c-voce riga-apri", "data-act": act, "aria-current": corrente ? "page" : null},
    h("span", {class: "c-voce__titolo"}, titolo), sotto ? h("span", {class: "c-voce__breve"}, sotto) : null)));
function sottoLezione(){
  const L = lezione(), n = L ? vociNumerate(L.testo) : 0, msg = !!st.PLAN.messaggio;
  if (!L && !msg) return null;
  const d = n ? `${n === 1 ? "1 domanda" : n + " domande"} da chiarire` : L ? "le cose da chiarire" : "";
  return d && msg ? d + " e il messaggio" : d || "il messaggio per il maestro";
}
const avanzamento = () => { const S = sessione(), ora = blocks()[st.S.cur]; return h("div", {class: "avanzamento", "aria-hidden": "true"},
  S.map(b => h("i", {class: st.S.done[b.id] ? "fatto" : b === ora ? "ora" : null}))); };

export function diarioEl(n){
  const D = st.DIARIO || [];
  if (!D.length) return h("p", {class: "t-nota"}, "Ancora nessuna sessione: il diario si scrive da solo quando finisci un blocco.");
  return h("ol", {class: "diario"}, D.slice(0, n).map(d => {
    let when = d.giorno || ""; try { when = new Date(d.data).toLocaleString("it-IT", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}); } catch(e){}
    const v = d.valutazioni || {}, vt = (st.PLAN.valuta || []).filter(x => v[x.id]).map(x => `${x.nome}: ${VAL[v[x.id]] || v[x.id]}`).join(" · ");
    const nb = (d.blocchi_fatti || []).length;
    return h("li", null, h("p", null, when), h("p", {class: "t-nota"}, `${minuti(minutiDi(d))} al piano · ${nb === 1 ? "1 blocco" : nb + " blocchi"}`),
      vt ? h("p", {class: "t-nota"}, vt) : null, d.nota ? h("p", {class: "t-nota"}, d.nota) : null);
  }));
}

/* ---------- Il blocco di adesso: una tavola con il tondo pieno, il titolo, lo scopo, da dove viene, e «Inizia» ----------
   Il titolo, con «›», apre il blocco da leggere senza far partire il conto. */
function adessoEl(b){
  const ripresa = fattiSessione() > 0 || (st.S.rep[b.id] || []).some(x => x > 0);
  return tavola({class: "adesso", "aria-labelledby": "adesso-t"},
    h("h2", {class: "adesso__titolo", id: "adesso-t"}, h("button", {type: "button", class: "adesso__apri", "data-act": "open", "data-i": blocks().indexOf(b)},
      tondo(numero(b), "adesso", {class: "tondo tondo--grande", "aria-hidden": "true"}), h("span", null, b.titolo))),
    b.scopo ? h("p", {class: "t-corpo"}, b.scopo) : null,
    h("p", {class: "t-nota"}, b.rif ? b.rif + " · " : "", stimato(minuti(estMin(b)))),
    azione(ripresa ? "Riprendi" : "Inizia", "inizia", "primaria", {class: "c-azione largo"}),
    hasBeat(b) ? h("p", {class: "suggerimento"}, `Dopo il tocco hai ${ATTESA} secondi per appoggiare il telefono.`) : null);
}
/* Sessione finita: la stessa tavola, con il conto e «Com'è andata?». */
function finitaEl(){
  const S = sessione();
  return tavola({class: "adesso finita", "aria-labelledby": "adesso-t"},
    h("h2", {class: "adesso__titolo", id: "adesso-t"}, "Sessione finita"),
    h("p", {class: "t-nota"}, `${S.length} di ${S.length} fatti`, suonatoEl()),
    azione("Com'è andata?", "fine", "primaria", {class: "c-azione largo"}));
}

/* ---------- La sessione ----------
   o.compatta: da aperto, la metà sinistra (il blocco di adesso sta a destra); o.pagina: la pagina aperta a destra («lezione», «altro»). */
export function vistaSessione(el, adesso, o = {}){
  if (!el) return;
  const P = st.PLAN, S = sessione(), nd = fattiSessione(), tutti = tuttiFatti();
  const ora = adesso >= 0 ? blocks()[adesso] : null;
  const riga = tutti ? `${S.length} di ${S.length} fatti` : nd ? [`${nd} di ${S.length} fatti · restano `, stimato(minuti(restanti()))]
    : [`${S.length === 1 ? "1 blocco" : S.length + " blocchi"} · `, stimato(minuti(restanti()))];
  const lez = sottoLezione();
  const fondo = [
    nd > 0 && !tutti ? azione("Finisci qui: com'è andata?", "fine", "quieta", {class: "c-azione sinistra"}) : null,
    settimanaEl(),
    lez ? rigaApri("Per la lezione", lez, "lezione", o.pagina === "lezione") : null,
    rigaApri("Altro", "Suono e comandi, sessione, diario, dati, guida", "altro", o.pagina === "altro"),
    h("p", {class: "t-nota versione"}, "Leggio nuovo, in prova · ", h("a", {href: "../"}, "torna alla versione di prima")),
    sezioni()];
  const testa = [
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo", id: "titolo", tabindex: "-1"}, P.lezione || "La sessione di oggi"),
      h("p", {class: "t-nota", id: "riassunto"}, riga, suonatoEl()), avanzamento()),
    R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    st.PLAN_ERR ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("p", null, h("strong", null, "Attenzione: "), "la sessione nuova non si è caricata, resta quella di prima."), azione("Riprova", "riprova")) : null];
  if (o.compatta){
    metti(el, testa,
      h("ol", {class: "voci elenco-oggi", "aria-label": "I blocchi di oggi"}, S.map(b => rigaBlocco(b, st.S.done[b.id] ? "fatto" : b === ora ? "adesso" : "attesa"))),
      fondo);
    return;
  }
  const poi = S.filter(b => !st.S.done[b.id] && b !== ora), fatti = S.filter(b => st.S.done[b.id]);
  const gruppo = (titolo, id, lista, conteggio) => h("section", {class: "c-gruppo", "aria-labelledby": id},
    h("h2", {class: "c-gruppo__titolo", id}, h("span", null, titolo), conteggio ? h("span", {class: "c-conteggio"}, String(lista.length)) : null),
    h("ol", {class: "voci"}, lista.map(b => rigaBlocco(b, st.S.done[b.id] ? "fatto" : "attesa"))));
  /* i fatti restano al loro posto, prima di adesso, come nella lista da aperto: chiusi in una riga, perché adesso resti in alto */
  const fattiEl = fatti.length && !tutti ? h("details", {class: "c-dettaglio fatti-oggi"},
    h("summary", null, h("span", null, "Fatti oggi"), h("span", {class: "c-conteggio"}, String(fatti.length))),
    h("ol", {class: "voci", "aria-label": "I blocchi fatti oggi"}, fatti.map(b => rigaBlocco(b, "fatto")))) : null;
  metti(el, testa,
    fattiEl,
    ora ? adessoEl(ora) : finitaEl(),
    poi.length ? gruppo("Poi", "g-poi", poi) : null,
    fondo);
}
/* Da aperto, a destra in Oggi quando la sessione è finita. */
export function finitaAnteprima(el){
  const S = sessione();
  metti(el, h("div", {class: "verdetto-fine c-verdetto"}, h("p", {class: "verdetto-fine__numero"}, h("span", {class: "t-numero"}, String(S.length)), h("span", {class: "di"}, `di ${S.length}`)),
      h("p", {class: "t-titolo-2"}, "Sessione finita"), h("p", {class: "t-nota"}, tempoSuonato() ? tempoSuonato() + "." : "Il diario è già scritto.")),
    h("div", {class: "piede"}, azione("Com'è andata?", "fine", "primaria", {class: "c-azione largo"})));
}
/* Senza sessione: mentre arriva dalla rete «Carico…»; se non arriva, l'avviso e «Riprova». */
export function vistaVuota(el){
  if (!el) return;
  const carica = !!R.carica, es = R.modo === "esercizi"; // la sezione chiesta si apre da sola quando arriva la sessione
  metti(el, h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo", id: "titolo", tabindex: "-1"}, "Leggio del piano")),
    h("div", {class: "c-vuoto", role: "status"}, h("p", {class: "t-titolo-3"}, carica ? (es ? "Carico gli esercizi…" : "Carico la sessione di oggi…") : es ? "Gli esercizi non si sono caricati" : "La sessione non si è caricata"),
      h("p", null, "Serve la rete la prima volta: poi il Leggio funziona anche senza.", carica ? null : " Riprovo da solo quando torna la rete.")),
    carica ? null : azione("Riprova", "riprova", "primaria", {class: "c-azione largo"}),
    sezioni(es ? "esercizi" : "oggi"));
}

/* ---------- Per la lezione: le domande da chiarire e il messaggio per il maestro ----------
   Il messaggio compare quando tutte le valutazioni sono «Bene», come nella 2.9.3. o.largo: da aperto, nella metà destra. */
export function vistaLezione(el, o = {}){
  if (!el) return;
  const L = lezione(), P = st.PLAN, V = P.valuta || [], bene = V.length > 0 && V.every(v => st.S.val[v.id] === "bene");
  const n = L ? vociNumerate(L.testo) : 0;
  metti(el,
    o.largo ? null : cima(indietroOggi()),
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Per la lezione")),
    L ? tavola({class: "domande", "aria-labelledby": "dom-t"}, h("h2", {class: "tavola__titolo", id: "dom-t"}, n ? `Da chiarire: ${n === 1 ? "1 domanda" : n + " domande"}` : "Da chiarire"),
      L.testo ? testoEl(L.testo) : null,
      L.occhio ? h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), L.occhio) : null,
      L.rif ? rifEl(L.rif) : null) : null,
    P.messaggio ? tavola({class: "messaggio", "aria-labelledby": "msg-t"}, h("h2", {class: "tavola__titolo", id: "msg-t"}, "Il messaggio per il maestro"),
      bene ? [h("p", {class: "c-frase"}, h("span", {"aria-hidden": "true"}, "«"), h("span", {class: "c-frase__testo", id: "msgtext"}, P.messaggio), h("span", {"aria-hidden": "true"}, "»")),
          azione("Copia il messaggio", "copia")]
        : h("p", {class: "t-nota"}, "Compare qui quando a «Com'è andata?» rispondi «Bene» a tutto.")) : null);
}

/* ---------- Altro: suono e comandi, il tema, la sessione, il diario, i dati, come funziona ---------- */
export function vistaAltro(el, o = {}){
  if (!el) return;
  const P = st.PLAN;
  metti(el,
    o.largo ? null : cima(indietroOggi()),
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Altro")),
    tavola({"aria-labelledby": "alt-suono"}, h("h2", {class: "tavola__titolo", id: "alt-suono"}, "Suono e comandi"),
      h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"})),
      h("div", {class: "riga-comandi"}, azione("Prova il suono", "prova"), h("p", {class: "t-nota", id: "stato-suono", "aria-live": "polite"}, "Il suono parte al primo tocco.")),
      h("p", {class: "t-corpo"}, "Mentre suoni: un tocco dove vuoi, la barra spaziatrice, Invio, le frecce o un pedale (pagina su e giù) mettono in pausa; in pausa e prima del blocco gli stessi tasti fanno partire.")),
    tavola({"aria-labelledby": "alt-tema"}, h("h2", {class: "tavola__titolo", id: "alt-tema"}, "Tema"), sceltaTema()),
    P.fonte || P.quando || (P.valuta || []).length ? tavola({"aria-labelledby": "alt-sess"}, h("h2", {class: "tavola__titolo", id: "alt-sess"}, "Questa sessione"),
      P.quando ? h("p", {class: "t-nota"}, `${P.lezione || "La sessione"}: ${P.quando}.`) : null,
      P.fonte ? h("p", {class: "t-corpo"}, P.fonte) : null,
      (P.valuta || []).length ? h("p", {class: "t-corpo"}, h("strong", null, "Da portare a lezione: "), P.valuta.map(v => v.nome).join(" · ")) : null) : null,
    tavola({"aria-labelledby": "alt-diario"}, h("h2", {class: "tavola__titolo", id: "alt-diario"}, "Diario"),
      diarioEl(5), azione("Copia per Claude", "perclaude"), h("p", {class: "c-frase testo-copia", id: "pctext-oggi", hidden: true})),
    tavola({"aria-labelledby": "alt-dati"}, h("h2", {class: "tavola__titolo", id: "alt-dati"}, "I tuoi dati"),
      h("p", {class: "t-corpo"}, "Tutto ciò che il Leggio tiene su questo telefono: la giornata, il diario, le spunte del quaderno. La chiave del quaderno resta fuori."),
      h("div", {class: "filtri"}, azione("Salva una copia dei dati", "copia-dati"), azione("Azzera la sessione di oggi", "reset", "quieta")),
      h("p", {class: "t-nota", id: "stato-dati", "aria-live": "polite"}),
      h("p", {class: "t-nota"}, `Versione ${VERSIONE} · sessione ${P.versione || "di riserva"}.`)),
    tavola({"aria-labelledby": "alt-come"}, h("h2", {class: "tavola__titolo", id: "alt-come"}, "Come funziona il Leggio"),
      h("dl", {class: "sezioni-spiega"}, SEZIONI.map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t))))));
}

/* ---------- La fine: il conto, com'è andata, la nota, la copia per Claude; poi «Per la lezione», i blocchi fatti, i brani, il diario ---------- */
export function vistaFine(sx, dx){
  const S = st.S, P = st.PLAN, V = P.valuta || [], SS = sessione(), nd = fattiSessione(), tutti = nd === SS.length;
  const GI = SS.flatMap(b => isGiro(b) ? b.giri.filter(g => !g.esercizio) : []);
  const nota = h("textarea", {id: "nota", class: "c-cerca nota", rows: "3", "aria-labelledby": "nota-t", placeholder: "per esempio: nel moto contrario il pollice arriva tardi"});
  nota.value = S.nota || "";
  const salvato = S.savedAt ? `Salvato nel diario alle ${S.savedAt}.` : "Il diario si scrive da solo.";
  const min = Math.round(secondiSuonati() / 60), gg = giorniAlPiano(), lez = sottoLezione();
  const verdetto = tavola({class: "verdetto-fine c-verdetto", "aria-labelledby": "titolo-blocco"},
    h("p", {class: "verdetto-fine__numero", "aria-hidden": "true"}, h("span", {class: "t-numero"}, String(nd)), h("span", {class: "di"}, `di ${SS.length}`)),
    h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, tutti ? "Sessione finita" : nd === 1 ? "1 blocco fatto su " + SS.length : `${nd} blocchi fatti su ${SS.length}`),
    h("div", {class: "tasselli"},
      h("p", {class: "tassello"}, h("b", null, String(min)), h("span", null, min === 1 ? "minuto al piano oggi" : "minuti al piano oggi")),
      h("p", {class: "tassello"}, h("b", null, String(gg)), h("span", null, gg === 1 ? "giorno questa settimana" : "giorni questa settimana"))),
    h("p", {class: "t-nota", id: "dstat", "aria-live": "polite"}, salvato));
  const valuta = V.length ? tavola({class: "valuta-tavola", "aria-labelledby": "val-t"}, h("h2", {class: "tavola__titolo", id: "val-t"}, "Com'è andata?"),
    V.map(v => h("div", {class: "valuta"}, h("p", {class: "valuta__nome", id: "val-" + v.id}, v.nome),
      segmenti(null, [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]].map(([k, l]) => h("button", {type: "button", class: "segmento", "data-act": "rate", "data-id": v.id, "data-v": k, "aria-pressed": S.val[v.id] === k ? "true" : "false"}, l)),
        {"aria-labelledby": "val-" + v.id})))) : null;
  const resto = [
    tavola({class: "nota-tavola"}, h("h2", {class: "tavola__titolo", id: "nota-t"}, "Una nota per il diario"), nota),
    // il comando e la sua nota stanno insieme (8 px), staccati da ciò che viene dopo
    h("div", {class: "con-nota"}, azione("Copia per Claude", "perclaude", "secondaria", {class: "c-azione largo", id: "perclaude"}),
      h("p", {class: "t-nota"}, "Copia le sessioni nuove del diario, da incollare in chat."),
      h("p", {class: "c-frase testo-copia", id: "pctext", hidden: true})),
    lez ? rigaApri("Per la lezione", lez, "lezione") : null,
    dettaglio(`Blocchi fatti: ${nd} di ${SS.length} · togli o aggiungi`, {class: "c-dettaglio fatti-fine"},
      h("p", {class: "t-nota"}, "Con la partenza da sola un blocco saltato può risultare fatto: toccalo per toglierlo, o per segnarlo se l'hai suonato."),
      h("ol", {class: "voci"}, SS.map(b => h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "segna", "data-id": b.id, "aria-pressed": S.done[b.id] ? "true" : "false"},
        tondo(numero(b), S.done[b.id] ? "fatto" : "attesa", {"aria-hidden": "true"}), testoRiga(b.titolo, h("span", null, S.done[b.id] ? "fatto" : "non fatto"))))))),
    GI.length ? dettaglio(`Brani provati: ${GI.length}`, null, h("ul", {class: "diario"}, GI.map(g => h("li", null, h("p", null, g.titolo + (g.livello ? " · livello " + g.livello : "")),
      h("p", {class: "t-nota"}, [g.artista, S.gusto[g.id] ? "ti piace suonarlo: " + GUSTO[S.gusto[g.id]] : "non ancora provato"].filter(Boolean).join(" · ")))))) : null,
    dettaglio("Diario", null, diarioEl(5))];
  const testa = cima(indietroOggi());
  if (dx){ metti(sx, testa, verdetto, valuta); metti(dx, resto); }
  else metti(sx, testa, verdetto, valuta, resto);
}
