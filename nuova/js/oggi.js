/* oggi.js — la Home, i blocchi di oggi, «Per la lezione», «Altro» e la fine, nella forma «Edizione» (dalla 3.2.0).
   La Home è la prima schermata e porta alle sezioni: in cima il nome; poi «Continua», cioè che cosa c'è da fare adesso (la tappa
   del percorso, o la sessione della lezione), la riga dei conti, il blocco da cui si parte e «Inizia» (il solo rosso) con la
   corona dei dieci secondi; sotto, «I blocchi di oggi»; poi le sezioni, una riga ciascuna con che cosa c'è; in basso la barra.
   I blocchi di oggi («Oggi al piano»): l'elenco dei blocchi col numero romano, per chi segue il percorso anche il ruolo (le dita,
   la tappa, il ripasso), e «Inizia dal blocco …». Da aperto la Home sta a sinistra e i blocchi di oggi a destra; i blocchi di oggi
   stanno a sinistra col blocco di adesso a destra.
   Per la lezione: il messaggio per il maestro con «Copia», le domande da chiarire una per riga con la spunta (salvata in
   «leggio-nuova»), quelle delle lezioni prima e i compiti dietro un tocco. Altro: suono, tema, i tuoi dati; dietro un tocco
   la guida e «Azzera»; in fondo il segno, il nome e la versione. La fine: com'è andata, la nota, «Chiudi»; dietro, il resto. */
import { st, R } from "./stato.js";
import { blocks, estMin, hasBeat, isGiro } from "./blocchi.js";
import { minutiDi, VERSIONE, leggiDoveEri, scriviDoveEri, sessioniDaCopiare } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { sessione, numero, lezione, fattiSessione, tuttiFatti } from "./flusso.js";
import { h, $, $$, azione, scelta, metti, tondo, segmenti, segmento, testoRiga, sceltaTema, intere, annuncia } from "./dom.js";
import { GUSTO } from "./palco.js";
import { gruppiDomande, frasi, testoEl, rifEl, cima } from "./blocco.js";
import { attaccoEl } from "./prima.js";
import { svg, romano, nomeLeggio, segnoPf } from "./segni.js";
import { inPercorso, conQuaderno, tappe, tappaN, tappaDiAdesso, gruppiVisibili, modo, seduteBene, SEDUTE_BENE, parolaSeduta } from "./percorso.js";

const VAL = {bene: "bene", cosi: "così così", no: "non ancora"};
/* La guida di Altro, nelle parole di chi la legge: col percorso niente lezioni né quaderno (che si apre solo con la chiave). */
const SEZIONI = () => { const p = inPercorso(); return [
  ["Home", p ? "la seduta di oggi, per la tappa di adesso. Parte con un tocco e va avanti da sola: fra un esercizio e l'altro hai 10 secondi; uno mai fatto aspetta «Inizia»."
    : "che cosa c'è da fare oggi: la sessione preparata dopo l'ultima lezione. Parte con un tocco e va avanti da sola: fra un blocco e l'altro hai 10 secondi; un blocco mai fatto aspetta «Inizia»."],
  ["Percorso", p ? "dodici tappe, una dopo l'altra. Si passa alla tappa dopo quando in tre sedute è andato tutto «Bene»."
    : "dodici tappe con gli esercizi del maestro, nell'ordine delle lezioni: per chi suona senza lezioni."],
  ["Al piano", "mentre suoni lo schermo mostra la fase, la volta, la posizione della mano, il battito e che cosa viene poi. Un tocco dove vuoi mette in pausa: lì riprendi, ricominci la volta, passi alla fase o all'esercizio dopo, cambi il tempo."],
  ["Esercizi", p ? "gli esercizi del percorso, raggruppati per tipo, ognuno coi suoi gradini: si ripetono quando servono."
    : "gli esercizi assegnati finora, raggruppati per tipo, ognuno coi suoi gradini: si ripetono quando servono."],
  conQuaderno() ? ["Quaderno", "il manuale delle lezioni: ogni argomento spiegato e verificato, con gli Schemi."] : null].filter(Boolean); };
/* I segni dell'Edizione, spiegati una volta qui (sulle schermate non si spiegano). */
const SEGNI = [
  ["I, II, III", "il numero del blocco nella sessione; quello di adesso sta nel riquadro."],
  ["A, B, C", "le fasi di un blocco, come le lettere di prova di una partitura."],
  ["♩ = 50", "il tempo: cinquanta battiti al minuto. Si tocca per cambiarlo."],
  ["‖: :‖ e ×3", "la fase si ripete: due volte, o quante dice il numero."],
  ["La corona e 10″", "dopo il tocco hai dieci secondi per appoggiare il telefono."],
  ["[Attenzione: …]", "fra parentesi quadre, come le note di chi cura un'edizione: una cosa da non sbagliare."]];
const TASTI = "Mentre suoni: un tocco dove vuoi, la barra spaziatrice, Invio, le frecce o un pedale (pagina su e giù) mettono in pausa; in pausa e prima del blocco gli stessi tasti fanno partire.";
const GIORNI = [["L", "lunedì"], ["M", "martedì"], ["M", "mercoledì"], ["G", "giovedì"], ["V", "venerdì"], ["S", "sabato"], ["D", "domenica"]];

const minuti = n => n === 1 ? "1 minuto" : n + " minuti";
const stimato = t => h("span", {class: "c-dato", "data-certezza": "stimato"}, t);
/* «≈ 4′»: i minuti brevi dell'indice, come le durate di un programma di sala; il lettore di schermo sente «4 minuti». */
const primi = n => h("span", {class: "c-dato", "data-certezza": "stimato"}, h("span", {"aria-hidden": "true"}, n + "′"), h("span", {class: "sr"}, minuti(n)));
const dettaglio = (titolo, attrs, ...corpo) => h("details", Object.assign({class: "c-dettaglio"}, attrs || {}), h("summary", null, titolo), ...corpo);
const sezione = (cls, id, titolo, ...corpo) => h("section", {class: "sezione " + cls, "aria-labelledby": id}, h("h2", {class: "sezione__titolo", id}, titolo), ...corpo);
export const restanti = () => sessione().filter(b => !st.S.done[b.id]).reduce((a, b) => a + estMin(b), 0);
export function tempoSuonato(){ const s = secondiSuonati(); return s >= 60 ? `${minuti(Math.round(s / 60))} al piano oggi` : ""; }
/* #suonato porta il tempo al piano dentro la riga sotto il titolo, con il suo « · » davanti quando c'è. */
export function aggiornaTempo(){ const el = $("#suonato"); if (el){ const t = tempoSuonato(); el.textContent = t ? " · " + t : ""; } }
const suonatoEl = () => { const t = tempoSuonato(); return h("span", {id: "suonato"}, t ? " · " + t : ""); };
const indietroHome = () => azione("Home", "home", "secondaria", {class: "c-azione indietro", "aria-label": "Torna alla Home"});
/* Il nome di una cosa da valutare: se è un blocco della sessione, il titolo del blocco (una cosa, un nome). */
const nomeValuta = v => { const b = (st.PLAN && st.PLAN.blocchi || []).find(x => x.id === v.id); return b ? b.titolo : v.nome; };

/* ---------- Le sezioni: in basso, quattro parole; la corrente in neretto col filetto spesso sopra.
   Col percorso: Home, Percorso, Esercizi, Altro; con le lezioni: Home, Esercizi, Quaderno, Altro. Quattro e non cinque perché
   col testo ingrandito al 200% cinque parole non stanno nella barra; l'altra sezione resta fra «Le sezioni» della Home. ---------- */
export function sezioni(cur = "home"){
  const voce = (t, act, k) => h("button", {type: "button", class: "c-barra__voce", "data-act": act, "aria-current": cur === k ? "page" : null}, h("span", null, t));
  const P = inPercorso();
  return h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
    voce("Home", "home", "home"), P ? voce("Percorso", "percorso", "percorso") : null, voce("Esercizi", "esercizi", "esercizi"),
    P ? null : h("a", {class: "c-barra__voce", href: "quaderno.html"}, h("span", null, "Quaderno")),
    voce("Altro", "altro", "altro"));
}

/* ---------- Le righe ---------- */
/* Un blocco nell'indice: il numero romano (nel riquadro se è quello di adesso), per chi segue il percorso il ruolo (le dita,
   la tappa, il ripasso), il titolo e i minuti, o «fatto». */
function rigaBlocco(b, stato){
  const i = blocks().indexOf(b), fatto = stato === "fatto", adesso = stato === "adesso", iniziato = !fatto && (st.S.rep[b.id] || []).some(x => x > 0);
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "open", "data-i": i,
      "data-stato": fatto ? "chiuso" : adesso ? "tocca-a-te" : "in-attesa", "aria-current": adesso ? "step" : null},
    tondo(romano(numero(b)), fatto ? "fatto" : adesso ? "adesso" : "attesa", {"aria-hidden": "true"}),
    testoRiga(b.ruolo ? [h("span", {class: "c-voce__ruolo"}, b.ruolo, h("span", {class: "sr"}, ": ")), intere(b.titolo)] : intere(b.titolo),
      fatto ? h("span", null, "fatto") : iniziato ? h("span", null, "iniziato") : primi(estMin(b)))));
}
/* Un rimando a una pagina: il nome in neretto e, sotto, che cosa c'è; fra due filetti. extra: altri attributi (data-n…). */
const rimando = (titolo, sotto, act, corrente, extra) => h("li", null,
  h("button", Object.assign({type: "button", class: "c-voce riga-apri", "data-act": act, "aria-current": corrente ? "page" : null}, extra || {}),
    h("span", {class: "c-voce__titolo"}, titolo), sotto ? h("span", {class: "c-voce__breve"}, sotto) : null));
/* Lo stesso, per un'altra pagina (il quaderno). */
const rimandoA = (titolo, sotto, href) => h("li", null, h("a", {class: "c-voce riga-apri", href},
  h("span", {class: "c-voce__titolo"}, titolo), sotto ? h("span", {class: "c-voce__breve"}, sotto) : null));

/* ---------- Le domande chiarite: una spunta per domanda, in «leggio-nuova» (la vecchia app non le conosce) ---------- */
const chiarite = () => { const a = leggiDoveEri().chiarite; return new Set(Array.isArray(a) ? a.filter(x => typeof x === "string") : []); };
const domandeDi = L => { const G = L ? gruppiDomande(L.testo) : null; return G ? G.flatMap(g => g.voci) : []; };
export function segnaChiarita(k, si){
  const c = chiarite(); if (si) c.add(k); else c.delete(k);
  const L = lezione(), tutte = new Set(domandeDi(L).map(v => v.t));
  scriviDoveEri({chiarite: [...c].filter(x => tutte.has(x))}); // restano solo quelle della sessione di adesso
  const n = domandeDi(L).filter(v => !c.has(v.t)).length, el = $("#dom-conto");
  if (el) el.textContent = String(n);
  $$("input[data-act=chiarita]").forEach(x => { const d = x.closest(".domanda"); if (d) d.dataset.stato = x.checked ? "chiusa" : ""; });
  annuncia(si ? "Chiarita" : "Da chiarire");
}
function sottoLezione(){
  const L = lezione(), D = domandeDi(L), msg = !!(st.PLAN && st.PLAN.messaggio);
  if (!L && !msg) return null;
  const c = chiarite(), n = D.filter(v => !c.has(v.t)).length;
  const d = D.length ? (n ? `${n === 1 ? "1 domanda" : n + " domande"} da chiarire` : "domande chiarite") : L ? "le cose da chiarire" : "";
  return d && msg ? d + " e il messaggio" : d || "il messaggio per il maestro";
}

export function diarioEl(n){
  const D = st.DIARIO || [];
  if (!D.length) return h("p", {class: "t-nota"}, "Ancora nessuna sessione: il diario si scrive da solo quando finisci un blocco.");
  return h("ol", {class: "diario"}, D.slice(0, n).map(d => {
    let when = d.giorno || ""; try { when = new Date(d.data).toLocaleString("it-IT", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}); } catch(e){}
    const v = d.valutazioni || {}, vt = ((st.PLAN && st.PLAN.valuta) || []).filter(x => v[x.id]).map(x => `${nomeValuta(x)}: ${VAL[v[x.id]] || v[x.id]}`).join(" · ");
    const nb = (d.blocchi_fatti || []).length;
    return h("li", null, h("p", {class: "diario__quando"}, when), h("p", {class: "t-nota"}, `${minuti(minutiDi(d))} al piano · ${nb === 1 ? "1 blocco" : nb + " blocchi"}`),
      vt ? h("p", {class: "t-nota"}, vt) : null, d.nota ? h("p", {class: "t-nota"}, d.nota) : null);
  }));
}

/* ---------- La riga dei conti: quanti blocchi e quanti minuti, o quanti fatti e quanti ne restano ---------- */
function conti(){
  const S = sessione(), nd = fattiSessione();
  return tuttiFatti() ? `${S.length} di ${S.length} fatti` : nd ? [`${nd} di ${S.length} fatti · restano `, stimato(minuti(restanti()))]
    : [`${S.length} ${inPercorso() ? (S.length === 1 ? "esercizio" : "esercizi") : (S.length === 1 ? "blocco" : "blocchi")} · `, stimato(minuti(restanti()))];
}
/* «Dov'eri» alla riapertura e, per chi fa lezione, la sessione nuova che non è arrivata. */
const avvisiEl = () => [
  R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
  st.PLAN_ERR && !inPercorso() ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("p", null, h("strong", null, "Attenzione: "), "la sessione nuova non si è caricata, resta quella di prima."), azione("Riprova", "riprova")) : null];
/* «Copia per Claude» sta nella Fine: se oggi non si è ancora suonato e nel diario ci sono sessioni da copiare, ci si arriva dalla Home.
   Chi segue il percorso non lo usa. */
const daCopiare = () => inPercorso() || fattiSessione() > 0 ? 0 : sessioniDaCopiare();

/* ---------- La Home ----------
   adesso: il blocco da cui si riparte (indice in blocks()), -1 se sono tutti fatti; o.pagina: da aperto, la pagina aperta a destra. */
export function vistaHome(el, adesso, o = {}){
  if (!el) return;
  const P = st.PLAN, perc = inPercorso(), nd = fattiSessione(), ora = adesso >= 0 ? blocks()[adesso] : null;
  const N = tappe().length, T = perc ? tappaN(tappaDiAdesso()) : null, G = gruppiVisibili(), nG = G.reduce((a, x) => a + x.es.length, 0);
  const ripresa = !!ora && (nd > 0 || (st.S.rep[ora.id] || []).some(x => x > 0)), dc = daCopiare(), lez = perc ? null : sottoLezione();
  metti(el,
    h("header", {class: "frontespizio c-verdetto continua"},
      nomeLeggio(20, "marchio"),
      h("p", {class: "continua__etichetta"}, T ? `Il tuo percorso · tappa ${T.n} di ${N}` : ["La sessione", P.quando].filter(Boolean).join(" · ")),
      h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, T ? T.titolo : (P.lezione || "La sessione di oggi")),
      T && T.breve ? h("p", {class: "continua__breve"}, T.breve) : null,
      h("p", {class: "frontespizio__conti", id: "riassunto"}, conti(), suonatoEl())),
    avvisiEl(),
    h("section", {class: "continua__adesso", "aria-label": ora ? "Da dove parti" : "Sessione finita"},
      ora ? h("p", {class: "continua__blocco"}, tondo(romano(numero(ora)), "adesso", {"aria-hidden": "true"}),
        h("span", null, h("span", {class: "sr"}, `Si parte dal blocco ${romano(numero(ora))}: `),
          perc && ora.ruolo ? h("span", {class: "continua__ruolo"}, ora.ruolo + ": ") : null, intere(ora.titolo))) : null,
      ora ? attaccoEl(ripresa ? "Riprendi" : "Inizia", "inizia", hasBeat(ora)) : attaccoEl("Com'è andata?", "fine", false),
      o.largo ? null : azione(perc ? "Gli esercizi di oggi" : "I blocchi di oggi", "oggi", "quieta", {class: "c-azione blocchi-oggi"})),
    h("section", {class: "sezione casa-sezioni", "aria-labelledby": "casa-sez"}, h("h2", {class: "sezione__titolo", id: "casa-sez"}, "Le sezioni"),
      // prima ciò che serve a chi usa la Home in quel modo: col percorso le tappe; con le lezioni le domande e il diario
      h("ul", {class: "voci rimandi"},
        perc && N ? rimando("Percorso", `${N} tappe: sei alla ${T ? T.n : 1}.`, "percorso") : null,
        lez ? rimando("Per la lezione", lez, "lezione", o.pagina === "lezione") : null,
        dc ? rimando("Diario", dc === 1 ? "1 sessione da copiare per Claude" : `${dc} sessioni da copiare per Claude`, "fine") : null,
        nG ? rimando("Esercizi", `${nG} esercizi in ${G.length} tipi, coi loro gradini.`, "esercizi") : null,
        conQuaderno() ? rimandoA("Quaderno", "Il manuale delle lezioni.", "quaderno.html") : null,
        !perc && N ? rimando("Percorso", `${N} tappe, nell'ordine delle lezioni.`, "percorso") : null,
        rimando("Altro", "Tema, suono, i tuoi dati.", "altro", o.pagina === "altro"))),
    sezioni("home"));
}

/* ---------- I blocchi di oggi ----------
   o.largo: da aperto, a destra della Home (senza ritorno, «Inizia» e barra: stanno a sinistra);
   o.compatta: da aperto, a sinistra, col blocco di adesso a destra (senza «Inizia», che sta nel blocco). */
export function vistaSessione(el, adesso, o = {}){
  if (!el) return;
  const P = st.PLAN, S = sessione(), nd = fattiSessione(), tutti = tuttiFatti(), ora = adesso >= 0 ? blocks()[adesso] : null, destra = !!o.largo;
  metti(el,
    destra ? null : cima(indietroHome()),
    h("header", {class: "testa c-verdetto"},
      h("p", {class: "t-nota"}, P.percorso ? P.lezione : [P.lezione, P.quando].filter(Boolean).join(" · ")),
      h(destra ? "h2" : "h1", {class: "t-titolo-2", id: destra ? "oggi-t" : "titolo", tabindex: "-1"}, "Oggi al piano"),
      h("p", {class: "t-nota"}, conti())),
    destra ? null : avvisiEl(),
    h("ol", {class: "voci indice blocchi", "aria-label": "I blocchi di oggi"}, S.map(b => rigaBlocco(b, st.S.done[b.id] ? "fatto" : b === ora ? "adesso" : "attesa"))),
    destra || o.compatta ? null : h("div", {class: "oggi-attacco"}, ora
      ? attaccoEl(`${nd > 0 ? "Riprendi" : "Inizia"} dal blocco ${romano(numero(ora))}`, "inizia", hasBeat(ora)) : attaccoEl("Com'è andata?", "fine", false)),
    nd > 0 && !tutti && !destra ? azione("Finisci qui: com'è andata?", "fine", "quieta", {class: "c-azione finisci"}) : null,
    destra ? null : sezioni("home"));
}
/* Da aperto, a destra in Oggi quando la sessione è finita. */
export function finitaAnteprima(el){
  const S = sessione(), t = tempoSuonato();
  metti(el, h("header", {class: "testa c-verdetto"}, h("p", {class: "t-titolo-2"}, "Sessione finita"),
      h("p", {class: "t-nota"}, `${S.length} di ${S.length} fatti`, t ? " · " + t : "")),
    h("div", {class: "piede"}, attaccoEl("Com'è andata?", "fine", false)));
}
/* Senza sessione: mentre arriva dalla rete «Carico…»; se non arriva, l'avviso e «Riprova». */
export function vistaVuota(el){
  if (!el) return;
  const carica = !!R.carica, es = R.modo === "esercizi" || R.modo === "gruppo"; // la sezione chiesta si apre da sola quando arriva la sessione
  const cur = es ? "esercizi" : R.modo === "percorso" || R.modo === "tappa" ? "percorso" : R.modo === "altro" ? "altro" : "home";
  metti(el, h("header", {class: "frontespizio c-verdetto"}, nomeLeggio(20, "marchio"), h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, "Leggio del piano")),
    h("div", {class: "c-vuoto", role: "status"}, h("p", {class: "t-titolo-3"}, carica ? (es ? "Carico gli esercizi…" : `Carico la ${parolaSeduta()} di oggi…`) : es ? "Gli esercizi non si sono caricati" : `La ${parolaSeduta()} non si è caricata`),
      h("p", null, "Serve la rete la prima volta: poi il Leggio funziona anche senza.", carica ? null : " Riprovo da solo quando torna la rete.")),
    carica ? null : attaccoEl("Riprova", "riprova", false),
    sezioni(cur));
}

/* ---------- Per la lezione ---------- */
/* Una domanda: la spunta, il numero e il tema (ciò che sta prima dei due punti); sotto, le sue domande, una per riga. */
const maiuscola = t => t ? t.charAt(0).toLocaleUpperCase("it-IT") + t.slice(1) : t;
function domandaEl(v, c){
  const m = /^([^:?]{2,80}):\s+(.+)$/s.exec(v.t), tema = m ? m[1] : null, D = frasi(m ? m[2] : v.t), fatta = c.has(v.t);
  const testa = tema || D.shift();
  return h("div", {class: "domanda", "data-stato": fatta ? "chiusa" : null},
    h("label", {class: "spunta"}, h("input", {type: "checkbox", "data-act": "chiarita", "data-k": v.t, checked: fatta || null}),
      h("span", {class: "domanda__n", "aria-hidden": "true"}, String(v.n)),
      h("span", {class: "domanda__tema"}, h("span", {class: "sr"}, v.n + ". "), testa)),
    D.length ? h("ul", {class: "domande-col"}, D.map(d => h("li", null, maiuscola(d)))) : null);
}
/* I compiti della lezione, dalla riga «Compiti della lezione 7 (5 dic): …; …; …» della sessione: dietro un tocco. */
function compitiEl(P){
  if (!P.fonte) return null;
  const m = /^([^:]{3,80}):\s*(.+)$/s.exec(P.fonte);
  if (!m) return dettaglio("Da dove viene questa sessione", {class: "c-dettaglio compiti"}, h("p", {class: "t-corpo"}, P.fonte));
  return dettaglio(m[1], {class: "c-dettaglio compiti"}, h("ol", {class: "compiti-elenco"}, m[2].replace(/\.\s*$/, "").split(/;\s+/).map(x => h("li", null, maiuscola(x)))));
}
/* o.largo: da aperto, nella metà destra. */
export function vistaLezione(el, o = {}){
  if (!el) return;
  const L = lezione(), P = st.PLAN, G = L ? gruppiDomande(L.testo) : null, c = chiarite();
  const n = G ? G.flatMap(g => g.voci).filter(v => !c.has(v.t)).length : 0;
  const elenco = g => h("div", {class: "domande-elenco"}, g.voci.map(v => domandaEl(v, c)));
  const [prime, ...altre] = G || [];
  // il messaggio dice che cosa è pronto per la lezione: come nella 3.0.0, compare solo quando a «Com'è andata?» è tutto «Bene»;
  // pronto, sta in cima con «Copia»; non ancora, una riga dopo le domande dice quando compare
  const V = P.valuta || [], bene = V.length > 0 && V.every(v => st.S.val[v.id] === "bene");
  const msg = P.messaggio ? sezione("messaggio", "msg-t", "Il messaggio per il maestro",
    bene ? [h("p", {class: "c-frase"}, h("span", {"aria-hidden": "true"}, "«"), h("span", {class: "c-frase__testo", id: "msgtext"}, P.messaggio), h("span", {"aria-hidden": "true"}, "»")),
            azione("Copia il messaggio", "copia")]
      : h("p", {class: "t-nota"}, "Compare qui quando a «Com'è andata?» rispondi «Bene» a tutto.")) : null;
  metti(el,
    o.largo ? null : cima(indietroHome()),
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Per la lezione")),
    bene ? msg : null,
    L ? sezione("domande", "dom-t", ["Da chiarire", G ? h("span", {class: "c-conteggio", id: "dom-conto"}, String(n)) : null],
      G ? [prime.titolo ? h("p", {class: "c-gruppo__titolo"}, prime.titolo) : null, elenco(prime),
           altre.map(g => h("details", {class: "c-dettaglio domande-prima"}, h("summary", null, h("span", null, g.titolo || "Altre domande"), h("span", {class: "c-conteggio"}, String(g.voci.length))), elenco(g)))]
        : testoEl(L.testo),
      L.occhio ? h("p", {class: "t-corpo occhio"}, h("strong", null, "Occhio: "), L.occhio) : null,
      L.rif ? rifEl(L.rif) : null) : null,
    bene ? null : msg,
    compitiEl(P));
}

/* ---------- Altro: suono, tema, che cosa propone la Home, i tuoi dati; dietro un tocco la guida e «Azzera»;
   in fondo il segno, il nome, la versione. È una sezione: da chiuso ha la barra in basso ---------- */
const MODI = [["lezioni", "Con le lezioni"], ["percorso", "Il percorso"]];
export function vistaAltro(el, o = {}){
  if (!el) return;
  const P = st.PLAN, m = modo();
  metti(el,
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Altro")),
    sezione("suono", "alt-suono", "Suono",
      h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"})),
      h("div", {class: "riga-comandi"}, azione("Prova il suono", "prova", "quieta"), h("p", {class: "t-nota", id: "stato-suono", "aria-live": "polite"}))),
    sezione("tema", "alt-tema", "Tema", sceltaTema()),
    sezione("dati", "alt-dati", "I tuoi dati",
      h("p", {class: "t-corpo"}, m === "percorso" ? "La giornata, il diario e la tappa stanno su questo telefono." : "La giornata, il diario e le spunte stanno su questo telefono; la chiave del quaderno resta fuori."),
      azione("Salva una copia", "copia-dati", "quieta"),
      h("p", {class: "t-nota", id: "stato-dati", "aria-live": "polite"})),
    dettaglio("Come funziona il Leggio", {class: "c-dettaglio guida"},
      h("dl", {class: "sezioni-spiega"}, SEZIONI().map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t)))),
      h("p", {class: "t-corpo"}, TASTI),
      h("h3", {class: "guida__titolo"}, "I segni"),
      h("dl", {class: "sezioni-spiega segni-spiega"}, SEGNI.map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t))))),
    // che cosa propone la Home: si cambia di rado, ed è dietro un tocco (con le lezioni compaiono le domande per il maestro)
    dettaglio(m === "percorso" ? "Fai lezione con un maestro?" : "Suoni senza lezioni?", {class: "c-dettaglio scelta-modo-dett"},
      h("p", {class: "t-corpo"}, "Con le lezioni la Home propone la sessione preparata dopo ogni lezione, con le domande per il maestro. Il percorso è per chi suona senza lezioni: dodici tappe, una per volta."),
      segmenti("La Home propone", MODI.map(([k, n]) => segmento(n, "modo", k === m, {"data-v": k})), {class: "segmenti scelta-modo"}),
      h("p", {class: "t-nota", id: "stato-modo", "aria-live": "polite"}, m === "percorso" ? "Adesso la Home propone la seduta della tappa." : "Adesso la Home propone la sessione della lezione.")),
    dettaglio(`Azzera la ${parolaSeduta()} di oggi`, {class: "c-dettaglio azzera"},
      h("p", {class: "t-corpo"}, `${m === "percorso" ? "Gli esercizi" : "I blocchi"} e le volte di oggi ripartono da capo; il diario resta.`),
      azione("Azzera", "reset", "quieta"),
      h("p", {class: "t-nota", id: "stato-azzera", "aria-live": "polite"})),
    h("footer", {class: "colofone"}, segnoPf(56), nomeLeggio(40, "marchio marchio--grande"),
      h("p", {class: "t-nota"}, `del piano · versione ${VERSIONE}` + (m === "percorso" ? (P && P.percorso ? ` · tappa ${P.percorso}` : "") : ` · sessione ${(P && P.versione) || "di riserva"}`))),
    o.largo ? null : sezioni("altro"));
}

/* ---------- La fine: com'è andata, la nota, «Chiudi»; dietro, «Copia per Claude», i blocchi fatti, i brani, il diario ---------- */
export function vistaFine(sx, dx){
  const S = st.S, P = st.PLAN, V = P.valuta || [], SS = sessione(), nd = fattiSessione(), tutti = nd === SS.length;
  const GI = SS.flatMap(b => isGiro(b) ? b.giri.filter(g => !g.esercizio) : []);
  const nota = h("textarea", {id: "nota", class: "c-cerca nota", rows: "3", "aria-labelledby": "nota-t", placeholder: "per esempio: nel moto contrario il pollice arriva tardi"});
  nota.value = S.nota || "";
  const min = Math.round(secondiSuonati() / 60), lez = sottoLezione();
  const verdetto = h("header", {class: "testa c-verdetto"},
    h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, tutti ? (inPercorso() ? "Seduta finita" : "Sessione finita") : nd === 0 ? "Oggi nessun blocco fatto" : nd === 1 ? "1 blocco fatto su " + SS.length : `${nd} blocchi fatti su ${SS.length}`),
    h("p", {class: "t-nota"}, `${minuti(min)} al piano`, h("span", {id: "dstat", "aria-live": "polite"}, S.savedAt ? ` · nel diario alle ${S.savedAt}` : "")));
  const valuta = V.length ? sezione("valuta-tavola", "val-t", "Com'è andata?",
    V.map(v => h("div", {class: "valuta"}, h("p", {class: "valuta__nome", id: "val-" + v.id}, nomeValuta(v)),
      segmenti(null, [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]].map(([k, l]) => segmento(l, "rate", S.val[v.id] === k, {"data-id": v.id, "data-v": k})),
        {"aria-labelledby": "val-" + v.id})))) : null;
  const notaEl = h("section", {class: "sezione nota-tavola", "aria-labelledby": "nota-t"}, h("h2", {class: "sezione__titolo", id: "nota-t"}, "Nota per il diario"), nota);
  const chiudi = h("div", {class: "piede"}, attaccoEl("Chiudi", "home", false, {"aria-label": "Chiudi: torna alla Home"}));
  // chi segue il percorso: se a «Com'è andata?» la tappa è andata bene tutta, quante sedute così e la tappa a un tocco (lì si passa)
  const n = P.percorso, tappaBene = n && V.length > 0 && V.every(v => S.val[v.id] === "bene"), kb = tappaBene ? Math.min(seduteBene(n), SEDUTE_BENE) : 0;
  const resto = [
    tappaBene ? h("ul", {class: "voci rimandi"}, rimando(kb >= SEDUTE_BENE ? `Tappa ${n}: puoi passare alla dopo` : `Tappa ${n}: tutto «Bene» in ${kb} sedute su ${SEDUTE_BENE}`,
      kb >= SEDUTE_BENE ? "Si passa dalla pagina della tappa." : "Ne servono tre per passare alla tappa dopo.", "tappa", false, {"data-n": n})) : null,
    inPercorso() ? null : h("div", {class: "con-nota"}, azione("Copia per Claude", "perclaude", "quieta", {id: "perclaude"}),
      h("p", {class: "c-frase testo-copia", id: "pctext", hidden: true})),
    lez ? h("ul", {class: "voci rimandi"}, rimando("Per la lezione", lez, "lezione")) : null,
    dettaglio([h("span", null, "Blocchi fatti"), h("span", {class: "c-conteggio"}, `${nd} di ${SS.length}`)], {class: "c-dettaglio fatti-fine"},
      h("ol", {class: "voci indice"}, SS.map(b => h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "segna", "data-id": b.id, "aria-pressed": S.done[b.id] ? "true" : "false"},
        tondo(romano(numero(b)), S.done[b.id] ? "fatto" : "attesa", {"aria-hidden": "true"}), testoRiga(intere(b.titolo), h("span", null, S.done[b.id] ? "fatto" : "non fatto"))))))),
    GI.length ? dettaglio([h("span", null, "Brani provati"), h("span", {class: "c-conteggio"}, String(GI.length))], null, h("ul", {class: "diario"}, GI.map(g => h("li", null, h("p", {class: "diario__quando"}, g.titolo + (g.livello ? " · livello " + g.livello : "")),
      h("p", {class: "t-nota"}, [g.artista, S.gusto[g.id] ? "ti piace suonarlo: " + GUSTO[S.gusto[g.id]] : "non ancora provato"].filter(Boolean).join(" · ")))))) : null,
    dettaglio("Diario", null, diarioEl(5))];
  // in cima niente ritorno a Oggi: «Chiudi» fa la stessa cosa (una cosa, un posto)
  if (dx){ metti(sx, verdetto, valuta, notaEl, chiudi); metti(dx, resto); }
  else metti(sx, h("div", {class: "tutta-prima"}, verdetto, valuta, notaEl, chiudi), resto);
}
