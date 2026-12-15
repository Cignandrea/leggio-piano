/* oggi.js — Oggi, le sue due pagine («Per la lezione», «Altro») e la fine, nella forma «Edizione».
   Oggi è un frontespizio: in cima il nome, il titolo della lezione, una riga (quanti blocchi, quanti minuti, ♩ = 1′) e la sessione
   in note sul rigo; poi il blocco di adesso, col suo numero romano nel riquadro, lo scopo, da dove viene e «Inizia» (il solo
   rosso) con la corona dei dieci secondi quando parte il conto; sotto «poi», l'indice dei blocchi che mancano, e i fatti dietro
   un tocco; in fondo la settimana in lettere, i due rimandi («Per la lezione», «Altro») e le tre sezioni.
   Da aperto Oggi è la metà sinistra, con l'indice di tutta la sessione; a destra il blocco di adesso o la pagina aperta da un rimando.
   Per la lezione: il messaggio per il maestro con «Copia», le domande da chiarire una per riga con la spunta (salvata in
   «leggio-nuova»), quelle delle lezioni prima e i compiti dietro un tocco. Altro: suono, tema, i tuoi dati; dietro un tocco
   la guida e «Azzera»; in fondo il segno, il nome e la versione. La fine: com'è andata, la nota, «Chiudi»; dietro, il resto. */
import { st, R } from "./stato.js";
import { blocks, estMin, hasBeat, isGiro } from "./blocchi.js";
import { minutiDi, studyNow, ymd, VERSIONE, leggiDoveEri, scriviDoveEri, sessioniDaCopiare } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { sessione, numero, lezione, fattiSessione, tuttiFatti } from "./flusso.js";
import { h, $, $$, azione, scelta, metti, tondo, segmenti, segmento, testoRiga, sceltaTema, intere, annuncia } from "./dom.js";
import { GUSTO } from "./palco.js";
import { gruppiDomande, frasi, testoEl, rifEl, cima } from "./blocco.js";
import { attaccoEl } from "./prima.js";
import { svg, romano, semiminima, rigoSessione, nomeLeggio, segnoPf } from "./segni.js";

const VAL = {bene: "bene", cosi: "così così", no: "non ancora"};
const SEZIONI = [
  ["Oggi", "la sessione preparata dopo l'ultima lezione. Parte con un tocco e va avanti da sola: fra un blocco e l'altro hai 10 secondi; un blocco mai fatto aspetta «Inizia»."],
  ["Al piano", "mentre suoni lo schermo mostra la fase, la volta, la posizione della mano, il battito e che cosa viene poi. Un tocco dove vuoi mette in pausa: lì riprendi, ricominci la volta, passi alla fase o al blocco dopo, cambi il tempo."],
  ["Esercizi", "tutti gli esercizi assegnati finora, per argomento: si ripetono quando servono."],
  ["Quaderno", "il manuale delle lezioni: ogni argomento spiegato e verificato, con gli Schemi."]];
/* I segni dell'Edizione, spiegati una volta qui (sulle schermate non si spiegano). */
const SEGNI = [
  ["I, II, III", "il numero del blocco nella sessione; quello di adesso sta nel riquadro."],
  ["A, B, C", "le fasi di un blocco, come le lettere di prova di una partitura."],
  ["♩ = 50", "il tempo: cinquanta battiti al minuto. Si tocca per cambiarlo."],
  ["‖: :‖ e ×3", "la fase si ripete: due volte, o quante dice il numero."],
  ["La corona e 10″", "dopo il tocco hai dieci secondi per appoggiare il telefono."],
  ["♩ = 1′", "nel rigo di Oggi ogni blocco è una battuta e una semiminima vale un minuto: la minima due, la semibreve quattro."],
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
const indietroOggi = () => azione("Oggi", "home", "secondaria", {class: "c-azione indietro", "aria-label": "Torna a Oggi"});
/* Il nome di una cosa da valutare: se è un blocco della sessione, il titolo del blocco (una cosa, un nome). */
const nomeValuta = v => { const b = (st.PLAN && st.PLAN.blocchi || []).find(x => x.id === v.id); return b ? b.titolo : v.nome; };

/* ---------- Le tre sezioni: in basso, tre parole; la corrente in neretto col filetto spesso sopra ---------- */
export function sezioni(cur = "oggi"){
  const voce = (t, act, k) => h("button", {type: "button", class: "c-barra__voce", "data-act": act, "aria-current": cur === k ? "page" : null}, h("span", null, t));
  return h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
    voce("Oggi", "home", "oggi"), voce("Esercizi", "esercizi", "esercizi"),
    h("a", {class: "c-barra__voce", href: "quaderno.html"}, h("span", null, "Quaderno")));
}

/* ---------- Questa settimana: le sette lettere; i giorni al piano col punto, oggi in neretto sottolineato ---------- */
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
  return h("section", {class: "settimana", "aria-labelledby": "sett-t"},
    h("h2", {class: "settimana__titolo", id: "sett-t"}, "Questa settimana"),
    h("p", {class: "settimana__conto"}, n === 0 ? "ancora nessun giorno al piano" : `${n === 1 ? "1 giorno" : n + " giorni"} al piano`),
    h("ol", {class: "giorni"}, G.map(g => h("li", {"data-stato": g.fatto ? "fatto" : null, "aria-current": g.oggi ? "date" : null},
      h("span", {"aria-hidden": "true"}, GIORNI[g.i][0]), h("span", {class: "sr"}, GIORNI[g.i][1] + (g.oggi ? ", oggi" : "") + (g.fatto ? ": al piano" : ""))))));
}

/* ---------- Le righe ---------- */
/* Un blocco nell'indice: il numero romano (nel riquadro se è quello di adesso), il titolo e i minuti, o «fatto». */
function rigaBlocco(b, stato){
  const i = blocks().indexOf(b), fatto = stato === "fatto", adesso = stato === "adesso", iniziato = !fatto && (st.S.rep[b.id] || []).some(x => x > 0);
  return h("li", null, h("button", {type: "button", class: "c-voce riga-voce", "data-act": "open", "data-i": i,
      "data-stato": fatto ? "chiuso" : adesso ? "tocca-a-te" : "in-attesa", "aria-current": adesso ? "step" : null},
    tondo(romano(numero(b)), fatto ? "fatto" : adesso ? "adesso" : "attesa", {"aria-hidden": "true"}),
    testoRiga(intere(b.titolo), fatto ? h("span", null, "fatto") : iniziato ? h("span", null, "iniziato") : primi(estMin(b)))));
}
/* Un rimando a una pagina: il nome in neretto e, sotto, che cosa c'è; fra due filetti. */
const rimando = (titolo, sotto, act, corrente) => h("li", null,
  h("button", {type: "button", class: "c-voce riga-apri", "data-act": act, "aria-current": corrente ? "page" : null},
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

/* ---------- Il frontespizio: il nome, il titolo della lezione, la riga dei conti e la sessione in note ---------- */
function frontespizio(ora){
  const P = st.PLAN, S = sessione(), nd = fattiSessione(), tutti = tuttiFatti();
  const conti = tutti ? `${S.length} di ${S.length} fatti` : nd ? [`${nd} di ${S.length} fatti · restano `, stimato(minuti(restanti()))]
    : [`${S.length === 1 ? "1 blocco" : S.length + " blocchi"} · `, stimato(minuti(restanti()))];
  const stati = S.map(b => st.S.done[b.id] ? "fatto" : b === ora ? "adesso" : "dopo");
  const etichetta = `La sessione in note, una semiminima vale un minuto: ${S.length === 1 ? "un blocco" : S.length + " blocchi"}` +
    (nd ? `, ${nd === 1 ? "uno fatto" : nd + " fatti"}` : "") + (ora ? `; adesso il ${romano(numero(ora))}.` : ".");
  const chiave = h("span", {class: "chiave", "aria-hidden": "true"}, " · ", svg(semiminima(15, "segno")), " = 1′");
  return h("header", {class: "frontespizio c-verdetto"},
    nomeLeggio(20, "marchio"),
    h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, P.lezione || "La sessione di oggi"),
    h("p", {class: "frontespizio__conti", id: "riassunto"}, conti, chiave, suonatoEl()),
    S.length ? h("div", {class: "rigo-box"}, svg(rigoSessione({minuti: S.map(estMin), stati, numero: ora ? romano(numero(ora)) : "", w: 498, etichetta}))) : null);
}

/* ---------- Il blocco di adesso: il numero nel riquadro, il titolo (si tocca per leggerlo senza far partire il conto),
   lo scopo, da dove viene e quanto dura, «Inizia» ---------- */
function adessoEl(b){
  const ripresa = fattiSessione() > 0 || (st.S.rep[b.id] || []).some(x => x > 0);
  return h("section", {class: "adesso", "aria-labelledby": "adesso-t"},
    tondo(romano(numero(b)), "adesso", {class: "tondo tondo--grande", "aria-hidden": "true"}),
    h("div", {class: "adesso__testo"},
      h("h2", {class: "adesso__titolo", id: "adesso-t"}, h("button", {type: "button", class: "adesso__apri", "data-act": "open", "data-i": blocks().indexOf(b)}, intere(b.titolo))),
      b.scopo ? h("p", {class: "adesso__scopo"}, b.scopo) : null,
      h("p", {class: "adesso__dati"}, b.rif ? b.rif + " · " : "", stimato(minuti(estMin(b)))),
      attaccoEl(ripresa ? "Riprendi" : "Inizia", "inizia", hasBeat(b))));
}
/* Sessione finita: al posto del blocco di adesso, il titolo, il conto e «Com'è andata?». */
function finitaEl(){
  const S = sessione();
  return h("section", {class: "adesso finita", "aria-labelledby": "adesso-t"},
    h("div", {class: "adesso__testo"},
      h("h2", {class: "adesso__titolo", id: "adesso-t"}, "Sessione finita"),
      h("p", {class: "adesso__dati"}, `${S.length} di ${S.length} fatti`, suonatoEl()),
      attaccoEl("Com'è andata?", "fine", false)));
}

/* ---------- La sessione ----------
   o.compatta: da aperto, la metà sinistra (il blocco di adesso sta a destra); o.pagina: la pagina aperta a destra («lezione», «altro»). */
export function vistaSessione(el, adesso, o = {}){
  if (!el) return;
  const S = sessione(), nd = fattiSessione(), tutti = tuttiFatti();
  const ora = adesso >= 0 ? blocks()[adesso] : null;
  const lez = sottoLezione();
  const avvisi = [
    R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    st.PLAN_ERR ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("p", null, h("strong", null, "Attenzione: "), "la sessione nuova non si è caricata, resta quella di prima."), azione("Riprova", "riprova")) : null];
  // «Copia per Claude» sta nella Fine: se oggi non si è ancora suonato e nel diario ci sono sessioni da copiare, ci si arriva da qui
  const dc = nd > 0 ? 0 : sessioniDaCopiare();
  const fondo = [
    settimanaEl(),
    h("ul", {class: "voci rimandi", "aria-label": "Le pagine di Oggi"},
      lez ? rimando("Per la lezione", lez, "lezione", o.pagina === "lezione") : null,
      dc ? rimando("Diario", dc === 1 ? "1 sessione da copiare per Claude" : `${dc} sessioni da copiare per Claude`, "fine") : null,
      rimando("Altro", "Suono, tema, i tuoi dati", "altro", o.pagina === "altro")),
    sezioni()];
  if (o.compatta){
    metti(el, frontespizio(ora), avvisi,
      h("ol", {class: "voci indice", "aria-label": "I blocchi di oggi"}, S.map(b => rigaBlocco(b, st.S.done[b.id] ? "fatto" : b === ora ? "adesso" : "attesa"))),
      nd > 0 && !tutti ? azione("Finisci qui: com'è andata?", "fine", "quieta", {class: "c-azione finisci"}) : null,
      fondo);
    return;
  }
  const poi = S.filter(b => !st.S.done[b.id] && b !== ora), fatti = S.filter(b => st.S.done[b.id]);
  metti(el,
    h("div", {class: "prima-pagina"}, frontespizio(ora), avvisi, ora ? adessoEl(ora) : finitaEl()),
    poi.length ? h("section", {class: "poi", "aria-labelledby": "g-poi"}, h("h2", {class: "c-gruppo__titolo", id: "g-poi"}, "poi"),
      h("ol", {class: "voci indice"}, poi.map(b => rigaBlocco(b, "attesa")))) : null,
    nd > 0 && !tutti ? h("div", {class: "fatti-e-fine"},
      fatti.length ? h("details", {class: "c-dettaglio fatti-oggi"},
        h("summary", null, h("span", null, "Fatti oggi"), h("span", {class: "c-conteggio"}, String(fatti.length))),
        h("ol", {class: "voci indice", "aria-label": "I blocchi fatti oggi"}, fatti.map(b => rigaBlocco(b, "fatto")))) : null,
      azione("Finisci qui: com'è andata?", "fine", "quieta", {class: "c-azione finisci"})) : null,
    fondo);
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
  const carica = !!R.carica, es = R.modo === "esercizi"; // la sezione chiesta si apre da sola quando arriva la sessione
  metti(el, h("header", {class: "frontespizio c-verdetto"}, nomeLeggio(20, "marchio"), h("h1", {class: "frontespizio__titolo", id: "titolo", tabindex: "-1"}, "Leggio del piano")),
    h("div", {class: "c-vuoto", role: "status"}, h("p", {class: "t-titolo-3"}, carica ? (es ? "Carico gli esercizi…" : "Carico la sessione di oggi…") : es ? "Gli esercizi non si sono caricati" : "La sessione non si è caricata"),
      h("p", null, "Serve la rete la prima volta: poi il Leggio funziona anche senza.", carica ? null : " Riprovo da solo quando torna la rete.")),
    carica ? null : attaccoEl("Riprova", "riprova", false),
    sezioni(es ? "esercizi" : "oggi"));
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
    o.largo ? null : cima(indietroOggi()),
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

/* ---------- Altro: suono, tema, i tuoi dati; dietro un tocco la guida e «Azzera»; in fondo il segno, il nome, la versione ---------- */
export function vistaAltro(el, o = {}){
  if (!el) return;
  const P = st.PLAN;
  metti(el,
    o.largo ? null : cima(indietroOggi()),
    h("header", {class: "testa c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, "Altro")),
    sezione("suono", "alt-suono", "Suono",
      h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"})),
      h("div", {class: "riga-comandi"}, azione("Prova il suono", "prova", "quieta"), h("p", {class: "t-nota", id: "stato-suono", "aria-live": "polite"}))),
    sezione("tema", "alt-tema", "Tema", sceltaTema()),
    sezione("dati", "alt-dati", "I tuoi dati",
      h("p", {class: "t-corpo"}, "La giornata, il diario e le spunte stanno su questo telefono; la chiave del quaderno resta fuori."),
      azione("Salva una copia", "copia-dati", "quieta"),
      h("p", {class: "t-nota", id: "stato-dati", "aria-live": "polite"})),
    dettaglio("Come funziona il Leggio", {class: "c-dettaglio guida"},
      h("dl", {class: "sezioni-spiega"}, SEZIONI.map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t)))),
      h("p", {class: "t-corpo"}, TASTI),
      h("h3", {class: "guida__titolo"}, "I segni"),
      h("dl", {class: "sezioni-spiega segni-spiega"}, SEGNI.map(([n, t]) => h("div", null, h("dt", null, n), h("dd", null, t))))),
    dettaglio("Azzera la sessione di oggi", {class: "c-dettaglio azzera"},
      h("p", {class: "t-corpo"}, "I blocchi e le volte di oggi ripartono da capo; il diario resta."),
      azione("Azzera", "reset", "quieta"),
      h("p", {class: "t-nota", id: "stato-azzera", "aria-live": "polite"})),
    h("footer", {class: "colofone"}, segnoPf(56), nomeLeggio(40, "marchio marchio--grande"),
      h("p", {class: "t-nota"}, `del piano · versione ${VERSIONE} · sessione ${(P && P.versione) || "di riserva"}`)));
}

/* ---------- La fine: com'è andata, la nota, «Chiudi»; dietro, «Copia per Claude», i blocchi fatti, i brani, il diario ---------- */
export function vistaFine(sx, dx){
  const S = st.S, P = st.PLAN, V = P.valuta || [], SS = sessione(), nd = fattiSessione(), tutti = nd === SS.length;
  const GI = SS.flatMap(b => isGiro(b) ? b.giri.filter(g => !g.esercizio) : []);
  const nota = h("textarea", {id: "nota", class: "c-cerca nota", rows: "3", "aria-labelledby": "nota-t", placeholder: "per esempio: nel moto contrario il pollice arriva tardi"});
  nota.value = S.nota || "";
  const min = Math.round(secondiSuonati() / 60), lez = sottoLezione();
  const verdetto = h("header", {class: "testa c-verdetto"},
    h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, tutti ? "Sessione finita" : nd === 0 ? "Oggi nessun blocco fatto" : nd === 1 ? "1 blocco fatto su " + SS.length : `${nd} blocchi fatti su ${SS.length}`),
    h("p", {class: "t-nota"}, `${minuti(min)} al piano`, h("span", {id: "dstat", "aria-live": "polite"}, S.savedAt ? ` · nel diario alle ${S.savedAt}` : "")));
  const valuta = V.length ? sezione("valuta-tavola", "val-t", "Com'è andata?",
    V.map(v => h("div", {class: "valuta"}, h("p", {class: "valuta__nome", id: "val-" + v.id}, nomeValuta(v)),
      segmenti(null, [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]].map(([k, l]) => segmento(l, "rate", S.val[v.id] === k, {"data-id": v.id, "data-v": k})),
        {"aria-labelledby": "val-" + v.id})))) : null;
  const notaEl = h("section", {class: "sezione nota-tavola", "aria-labelledby": "nota-t"}, h("h2", {class: "sezione__titolo", id: "nota-t"}, "Nota per il diario"), nota);
  const chiudi = h("div", {class: "piede"}, attaccoEl("Chiudi", "home", false, {"aria-label": "Chiudi: torna a Oggi"}));
  const resto = [
    h("div", {class: "con-nota"}, azione("Copia per Claude", "perclaude", "quieta", {id: "perclaude"}),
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
