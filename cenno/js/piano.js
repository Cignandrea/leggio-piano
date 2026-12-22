/* piano.js — dai dati veri alla regola della seduta (regola.js), e ritorno.

   Come sono mappati i campi. Alla regola arriva un esercizio per ogni voce qui sotto, con:
   - id    l'id del blocco della sessione, o dell'esercizio nella libreria (gli stessi del diario);
   - min   i minuti stimati dalle fasi, dalle volte e dal tempo scelto (blocchi.js, estMin);
   - tipo  «compito»: i blocchi della `sessione` di piano.json che si suonano (non «Da chiarire a lezione», che è l'elenco delle
             domande), tranne le dita e la scala; col percorso, gli esercizi della tappa di adesso;
           «dita»: l'area «Ginnastica delle dita» della libreria, a turno (se la sessione ne ha uno, vale la versione del maestro);
           «scala»: il blocco che ha tutte le scale (widget «scale»): la tonalità cambia dopo ogni volta che l'hai suonata;
           «ripasso»: gli esercizi delle lezioni prima (o delle tappe passate). Restano fuori quelli senza lezione, quelli da cui
             il maestro ha ricavato un compito di adesso, e i gradini della scala maggiore, già compresi nella scala del giorno;
   - arrivo il giorno della lezione: la data più recente fra gli esercizi della libreria richiamati dalla sessione;
   - bene, ultimo, esito, passo  non sono salvati da nessuna parte: si ricavano dal diario (leggio-diario), rileggendolo giorno
             per giorno e dando a ogni risposta la stessa regola che l'app applica quando rispondi. Così anche ciò che suoni
             nell'app in uso conta, e cambiare risposta nello stesso giorno non lascia tracce: vale l'ultima.
             Un esercizio fatto senza risposta cambia solo «ultimo».
   Un compito di una lezione passata che non ti riesce ancora resta fra i compiti: la prova si ricorda le sessioni che ha visto
   (leggio-cenno-lezioni). */
import { st } from "./stato.js";
import { estMin, isScale, hasBeat, bpmOf, sk, scSel, scTons } from "./blocchi.js";
import { clone, scala, tonNome } from "./teoria.js";
import { libById, resolvePlan, lezioniViste, segnaLezione, leggiStato } from "./dati.js";
import { secondiSuonati } from "./diario.js";
import { perLezione } from "./flusso.js";
import { inZero, modo, inPercorso, tappaN, tappaDiAdesso, tappe, esercizio, adatta, gruppoDi } from "./percorso.js";
import { ordineZero, percheZero, esercizioZero, dalZero, tonScelta, T as TAPPE_ZERO, tappaZero } from "./zero.js";
import { seduta, rispondi, ordina, scaduti, giorni, PASSI, PIENO } from "./regola.js";

const eDita = b => b.area === "Ginnastica delle dita";
export const giornoN = g => Math.floor(Date.parse(g + "T12:00:00Z") / 864e5);
const oggiN = () => giornoN(st.S.day);
/* Il riscaldamento e il ripasso sono esercizi già passati: una volta per fase. */
const unaVolta = b => { if (Array.isArray(b.fasi)) b.fasi = b.fasi.map(f => Object.assign({}, f, {rip: 1})); return b; };

/* ---------- Il nome di un esercizio: uno solo in tutta l'app ----------
   I titoli dei dati hanno due pezzi («Orecchio: che cosa fa questo accordo?»): in una frase i due punti diventano una virgola.
   Due titoli vengono dagli appunti delle lezioni e da soli non dicono che cosa sono: qui hanno il nome del loro gruppo. */
const NOMI = {hanon: "La mano a onda", perno: "Il dito perno"};
export const curva = t => String(t ?? "").replace(/([\p{L}\d])'(?=[\p{L}\d«])/gu, "$1’");
export const titolo = b => curva(NOMI[b._lib || b.id] || b.titolo).replace(/: /g, ", ");
export const nome = b => isScale(b) ? "Scala di " + scala(scSel(b).ton)[0].nome : titolo(b);

/* ---------- Le voci: che cosa si può suonare e con che ruolo ---------- */
/* Il giorno della lezione da cui viene la sessione. */
function arrivoDi(P){
  const d = P.blocchi.map(b => (libById(b._da || b.id) || {}).data).filter(x => /^\d{4}-\d\d-\d\d$/.test(x || "")).sort();
  return d.length ? giornoN(d[d.length - 1]) : null;
}
export function ricordaLezione(){
  const P = st.PIANO; if (!P || lezioniViste().some(x => x.versione === P.versione)) return;
  // le voci come stanno in piano.json: con la libreria bastano a rifare il blocco quando la sessione sarà cambiata
  const voci = P._voci.filter((x, i) => { const b = P.blocchi[i]; return b && !perLezione(b) && !eDita(b) && !isScale(b); });
  segnaLezione({versione: P.versione || "", lezione: P.lezione || "", arrivo: arrivoDi(P), voci});
}
/* «Verso la lezione 8» è la sessione data alla lezione 7. */
const daQuale = t => { const m = /(\d+)/.exec(t || ""); return m ? `lezione ${m[1] - 1}` : "lezione di prima"; };
function dellaLezione(R){
  const P = st.PIANO, arrivo = arrivoDi(P), usati = new Set();
  P.blocchi.filter(b => !perLezione(b)).forEach(b => { usati.add(b._da || b.id);
    R.set(b.id, {id: b.id, b, tipo: isScale(b) ? "scala" : eDita(b) ? "dita" : "compito", arrivo, dal: arrivo, attuale: true}); });
  for (const L of lezioniViste().reverse()) if (L.versione !== P.versione)
    resolvePlan({schema: 3, sessione: L.voci}).piano.blocchi.forEach(b => { usati.add(b._da || b.id); if (!R.has(b.id)) R.set(b.id, {id: b.id, b, tipo: "compito", arrivo: L.arrivo, dal: L.arrivo, da: daQuale(L.lezione)}); });
  const lib = st.LIB.esercizi, conScala = [...R.values()].some(x => x.tipo === "scala") || lib.some(isScale), gradini = gruppoDi("scala-maggiore");
  const nellaScala = new Set(conScala && gradini ? gradini.gradini.flatMap(g => g.esercizi) : []);
  for (const e of lib){
    if (R.has(e.id)) continue;
    if (eDita(e)) R.set(e.id, {id: e.id, b: unaVolta(clone(e)), tipo: "dita"});
    else if (isScale(e)){ if (![...R.values()].some(x => x.tipo === "scala")) R.set(e.id, {id: e.id, b: clone(e), tipo: "scala"}); }
    else if (Number.isInteger(e.lezione) && e.data && !usati.has(e.id) && !nellaScala.has(e.id)) R.set(e.id, {id: e.id, b: unaVolta(clone(e)), tipo: "ripasso", visto: giornoN(e.data), da: `lezione ${e.lezione}`});
  }
}
function delPercorso(R){
  const n = tappaDiAdesso(), T = tappaN(n), dal = giornoN((leggiStato().percorso || {}).dal || leggiStato().accolto || st.S.day) || oggiN();
  T.esercizi.map(esercizio).filter(Boolean).forEach(b => R.set(b.id, {id: b.id, b, tipo: "compito", arrivo: dal, attuale: true}));
  const passate = tappe().filter(t => t.n < n), conScala = passate.some(t => t.esercizi.some(id => isScale(libById(id)))), gradini = gruppoDi("scala-maggiore");
  const nellaScala = new Set(conScala && gradini ? gradini.gradini.flatMap(g => g.esercizi) : []);
  for (const t of passate) for (const b of t.esercizi.map(esercizio).filter(Boolean)){
    const c = Object.assign(b, {rif: `Dalla tappa ${t.n} · ${t.titolo}`});
    if (eDita(b)) R.set(b.id, {id: b.id, b: unaVolta(c), tipo: "dita"});
    else if (isScale(b)) R.set(b.id, {id: b.id, b: c, tipo: "scala"});
    else if (!nellaScala.has(b.id)) R.set(b.id, {id: b.id, b: unaVolta(c), tipo: "ripasso", visto: dal - PASSI[0], da: `tappa ${t.n}`});
  }
}

/* «Da zero»: gli esercizi della tappa (valgono per passare la cosa nuova e la canzone) e, sotto, i compiti del maestro, che si
   possono suonare dalla Tappa e contano come sempre. */
const VALGONO = ["nuovo", "prepara", "canzone"];
function delloZero(R){
  const t = TAPPE_ZERO[tappaZero() - 1], dal = giornoN(dalZero() || st.S.day);
  ["zero-ton", ...["prova", "punto", "nuovo", "prepara", "canzone", "inventa"].map(r => `zero-${t.id}-${r}`)].forEach(id => { const b = esercizioZero(id); if (!b) return;
    const vale = VALGONO.includes(b.ruolo); R.set(id, {id, b, tipo: vale ? "compito" : "libero", arrivo: dal, attuale: vale}); });
  if (st.PIANO) st.PIANO.blocchi.filter(b => !perLezione(b)).forEach(b => R.set(b.id, {id: b.id, b, tipo: isScale(b) ? "scala" : eDita(b) ? "dita" : "compito", arrivo: arrivoDi(st.PIANO), dal: arrivoDi(st.PIANO), lezione: true}));
}
/* I compiti del maestro non ancora suonati da quando sono arrivati. */
export const dellaLezioneOggi = () => [...st.VOCI.values()].filter(v => v.lezione);
export const mai = v => (PUNTI.get(v.id) || {}).ultimo == null;

/* ---------- A che punto è ogni esercizio: il diario riletto con la regola ---------- */
let PUNTI = new Map();
/* Le risposte e gli esercizi fatti, giorno per giorno. La voce di oggi della prova la dà la giornata, che è sempre aggiornata. */
function perGiorno(){
  const G = new Map(), g = n => { if (!G.has(n)) G.set(n, {val: {}, fatti: new Set()}); return G.get(n); };
  (st.DIARIO || []).filter(d => d.giorno && d.id !== st.S.sessionId).sort((a, b) => String(a.data).localeCompare(String(b.data))).forEach(d => {
    const n = giornoN(d.giorno); if (!Number.isFinite(n)) return;
    const x = g(n); Object.assign(x.val, d.valutazioni || {});
    [...(d.blocchi_fatti || []), ...(d.libero || [])].forEach(id => x.fatti.add(id)); });
  const x = g(oggiN()); Object.assign(x.val, st.S.val);
  Object.keys(st.S.done).filter(id => st.S.done[id]).forEach(id => x.fatti.add(id.replace(/^lib:/, "")));
  return [...G].sort((a, b) => a[0] - b[0]);
}
function rileggi(){
  const E = new Map(), esiti = {bene: 1, cosi: 1, no: 1};
  st.VOCI.forEach(v => E.set(v.id, {id: v.id, min: estMin(v.b), tipo: v.tipo, passo: 0, bene: v.tipo === "ripasso" ? PIENO : 0, ultimo: v.visto ?? null, esito: null, arrivo: v.arrivo, maiSuonato: v.visto != null, primaDiOggi: 0}));
  for (const [n, x] of perGiorno()){
    if (n > oggiN()) continue;
    if (n === oggiN()) E.forEach(e => { e.primaDiOggi = e.bene; });
    for (const id of new Set([...x.fatti, ...Object.keys(x.val)])){
      const e = E.get(id), v = st.VOCI.get(id); if (!e || (v.dal != null && n < v.dal)) continue;
      if (esiti[x.val[id]]) rispondi(e, x.val[id], n); else e.ultimo = Math.max(e.ultimo ?? n, n);
      e.maiSuonato = false;
    }
  }
  PUNTI = E;
}

/* ---------- La seduta di oggi ---------- */
export const punto = id => PUNTI.get(id) || null;
export const voce = id => st.VOCI.get(id) || null;
/* I minuti già suonati oggi, contati come li conta la regola (la stima di ogni esercizio fatto). */
export const giaFatti = () => [...PUNTI.values()].filter(e => e.ultimo === oggiN()).reduce((a, e) => a + e.min, 0);
export const minutiAlPiano = () => Math.round(secondiSuonati() / 60);
/* Due frasi della regola danno per noto qualcosa che qui può mancare: chi non ha ancora una risposta, e un ripasso che non è mai
   passato di qui (di quello si sa solo la lezione da cui viene). */
function percheDi(x){
  const e = x.e;
  if (e.tipo === "compito" && e.ultimo != null && !e.esito && !e.bene) return `provato ${giorni(oggiN() - e.ultimo)}`;
  if (e.tipo === "ripasso" && e.maiSuonato) return `ripasso, dalla ${voce(e.id).da}`;
  return x.perche;
}
/* Col maestro: la lista della lezione, nel suo ordine. Si riparte dal primo dopo quelli suonati l'ultima volta; quando il
   prossimo non sta più nei minuti ci si ferma lì. Nessuno passa davanti e niente si aggiunge. */
function sedutaMaestro(minuti){
  const L = st.PIANO.blocchi.map(b => PUNTI.get(b.id)).filter(Boolean), n = oggiN(), N = L.length, out = []; if (!N) return out;
  const ultimo = Math.max(...L.map(e => e.ultimo ?? -1)), fatto = e => ultimo >= 0 && e.ultimo === ultimo;
  const da = Math.max(0, L.findIndex((e, i) => !fatto(e) && fatto(L[(i + N - 1) % N])));
  let restano = minuti - giaFatti();
  for (let k = 0; k < N && restano > 0; k++){ const e = L[(da + k) % N]; if (e.ultimo === n) continue; if (out.length && e.min > restano) break; out.push(e); restano -= e.min; }
  return out;
}
/* Da dove viene: «compito della lezione 7», «riscaldamento», «ripasso». */
const origine = b => { const r = String(b.rif || "").split(" · ")[0].replace(/\s*\(.*$/, "").toLowerCase(); return /^lezion/.test(r) ? "dalla " + r : r || "dalla lista del maestro"; };
function proposta(minuti){
  if (inZero()) return ordineZero(st.S.finita ? 20 : minuti).filter(id => st.VOCI.has(id) && !(st.S.finita && st.S.done[id])).map(id => ({id, perche: percheZero(voce(id).b.ruolo)}));
  if (!inPercorso()) return sedutaMaestro(minuti).map(e => ({id: e.id, perche: origine(voce(e.id).b)}));
  return seduta([...PUNTI.values()], oggiN(), minuti).map(x => ({id: x.e.id, perche: percheDi(x)}));
}
/* Compone la seduta: quella cominciata resta com'è (S.coda), altrimenti la propone la regola. Finita quella di oggi, «Ancora»
   propone altri dieci minuti. */
export function componi(){
  st.PLAN = null; st.FILA = []; st.VOCI = new Map(); PUNTI = new Map();
  const base = inZero() ? {versione: `zero-${tappaDiAdesso()}`, percorso: tappaDiAdesso(), valuta: [], messaggio: ""} : inPercorso() ? (tappe().length ? {versione: `percorso-tappa-${tappaDiAdesso()}`, percorso: tappaDiAdesso(), valuta: [], messaggio: ""} : null) : st.PIANO;
  if (!base || !st.LIB) return;
  if (inZero()) delloZero(st.VOCI); else if (inPercorso()) delPercorso(st.VOCI); else { ricordaLezione(); dellaLezione(st.VOCI); }
  giraScala(); rileggi();
  const S = st.S, coda = S.coda || proposta(S.finita ? giaFatti() + 10 : S.min);
  st.FILA = coda.map(c => ({id: c.id, perche: c.perche, b: (st.VOCI.get(c.id) || {}).b, e: PUNTI.get(c.id)})).filter(x => x.b);
  st.PLAN = Object.assign({}, base, {blocchi: st.FILA.map(x => x.b)});
}
/* Le voci della seduta ancora da suonare. */
export const daSuonare = () => st.FILA.filter(x => !st.S.done[x.id] && !st.S.saltati[x.id]);
export const aMeta = () => !!st.S.coda && !st.S.finita && daSuonare().length > 0;
/* Comincia: da qui la seduta di oggi non cambia più sotto le mani. */
export function comincia(){ const S = st.S; if (S.coda && !S.finita) return; S.finita = false; S.coda = st.FILA.map(x => ({id: x.id, perche: x.perche})); }
export function finisci(){ const S = st.S; S.finita = true; S.coda = null; S.saltati = {}; componi(); }

/* La scala del giorno: la tonalità dopo l'ultima suonata, nell'ordine delle lezioni (do, sol, re, la, mi…). */
function giraScala(){
  const v = [...st.VOCI.values()].find(x => x.tipo === "scala"), S = st.S; if (!v) return;
  const k = sk(v.b); if (S.scalaDel === S.day) return;
  S.scalaDel = S.day;
  const d = (st.DIARIO || []).filter(x => x.giorno < S.day && x.scale && (x.scale[k] || []).length).sort((a, b) => String(b.data).localeCompare(String(a.data)))[0];
  if (!d) return;
  const T = scTons(v.b), ultima = d.scale[k][d.scale[k].length - 1], i = T.findIndex(t => tonNome(t) === ultima);
  if (i >= 0) S.scala[k] = {ton: T[(i + 1) % T.length], ott: scSel(v.b).ott};
}

/* ---------- La risposta ---------- */
/* La regola dice che cosa cambia nel percorso; negli altri due modi l'ordine non cambia mai, e la frase non lo promette. */
function frasePer(frase, e, esito, b, conTempo){
  if (b && b.guidato && esito === "bene") return "Ti riesce.";       // serve a cominciare: una volta basta
  if (modo() === "percorso" || !b) return frase;
  const piano = esito === "no" && conTempo && e.tipo === "compito" ? ", un po’ più lento" : "";
  if (inZero() && !(voce(b.id) || {}).lezione){
    if (e.tipo === "libero") return "Segnato nel diario.";
    return esito !== "bene" ? `Domani la rifai${piano}.` : e.bene >= PIENO ? "Ti riesce." : frase;
  }
  if (e.tipo === "scala") return "La prossima volta la scala cambia.";
  return esito !== "bene" || e.tipo === "dita" ? `Torna al prossimo giro della lista${piano}.` : e.bene >= PIENO ? "Ti riesce." : frase;
}
/* Segna la risposta a un esercizio (id senza «lib:») e dice che cosa cambia. */
export function segna(id, esito){
  const S = st.S, prima = Object.assign({tipo: "libero", bene: 0, ultimo: null}, PUNTI.get(id));
  // la frase si calcola come se oggi non ci fosse stata un'altra risposta: vale l'ultima
  delete S.val[id]; const era = S.done[id]; delete S.done[id]; rileggi();
  const e = Object.assign({}, PUNTI.get(id) || prima); if (e.ultimo === oggiN()) e.ultimo = oggiN() - 1; // fatto altrove senza risposta
  const r = rispondi(e, esito, oggiN());
  S.val[id] = esito; S.done[id] = era || PUNTI.has(id) || undefined; if (!S.done[id]) delete S.done[id];
  // «Domani torna per primo, più lento»: domani il tempo parte un decimo sotto; chi non ha un tempo torna e basta
  const b = (st.VOCI.get(id) || {}).b, conTempo = b && hasBeat(b); if (b) delete S.domani[sk(b)];
  if (esito === "no" && e.tipo === "compito"){ if (!conTempo) r.frase = r.frase.replace(", più lento", ""); else if (/più lento/.test(r.frase)) S.domani[sk(b)] = Math.max(40, Math.floor(bpmOf(b) * .45) * 2); }
  r.frase = frasePer(r.frase, e, esito, b, conTempo); S.frasi[id] = r.frase; rileggi();
  return Object.assign(r, {e: PUNTI.get(id) || e});
}
/* I compiti saliti di un passo oggi. */
export const saliti = () => compiti().filter(c => c.e.ultimo === oggiN() && c.e.bene > c.e.primaDiOggi).length;

/* ---------- I compiti, come li mostrano la Home e la pagina Compiti ----------
   Quelli della sessione di adesso (o della tappa) e quelli delle lezioni prima che non riescono ancora; prima ciò che va ancora
   preso, nell'ordine della regola, poi quelli che ti riescono. */
export const riesce = e => e.tipo === "ripasso";
export function compiti(){
  const C = [...st.VOCI.values()].filter(v => (v.tipo === "compito" && v.attuale) || (!inZero() && (PUNTI.get(v.id) || {}).tipo === "compito")).map(v => PUNTI.get(v.id));
  if (modo() !== "percorso") return C.map(e => ({e, v: st.VOCI.get(e.id), b: st.VOCI.get(e.id).b})); // nell'ordine del maestro, o della tappa
  return [...ordina(C.filter(e => !riesce(e)), oggiN()), ...C.filter(riesce)].map(e => ({e, v: st.VOCI.get(e.id), b: st.VOCI.get(e.id).b}));
}
export const ogniGiorno = () => [...st.VOCI.values()].filter(v => v.attuale && (v.tipo === "dita" || v.tipo === "scala"));
export function aChePunto(e){
  const n = oggiN();
  if (riesce(e) && modo() !== "percorso") return "ti riesce";
  if (riesce(e)){ const fra = PASSI[e.passo] - (n - e.ultimo); return fra > 0 ? `ti riesce, torna ${fra === 1 ? "domani" : `fra ${fra} giorni`}` : "ti riesce, oggi si ripassa"; }
  if (e.ultimo == null) return "mai provato";
  const quando = giorni(n - e.ultimo), come = e.esito === "no" ? `, ${quando}: non ancora` : e.esito === "cosi" ? `, ${quando}: così così` : "";
  if (!e.bene) return come ? come.slice(2) : `provato ${quando}`;
  return `bene in ${e.bene === 1 ? "1 giorno" : `${e.bene} giorni`} su ${PIENO}${come}`;
}
/* I ripassi arrivati alla loro data, per la pagina Esercizi. */
export const daRipassare = () => scaduti([...PUNTI.values()].filter(e => e.ultimo !== oggiN()), oggiN()).map(e => ({e, v: st.VOCI.get(e.id), b: st.VOCI.get(e.id).b, quando: e.maiSuonato ? `dalla ${st.VOCI.get(e.id).da}` : giorni(oggiN() - e.ultimo)}));
/* Col percorso: quanti esercizi della tappa di adesso ti riescono (si passa alla dopo quando sono tutti). */
/* La tappa di adesso è fatta e ce n'è un'altra: quale. */
export function tappaDopo(){ if (modo() !== "percorso") return null; const f = tappaFatta(); return f.di && f.n === f.di ? tappaN(tappaDiAdesso() + 1) : null; }
export function tappaFatta(){ const C = compiti().filter(c => c.v.attuale); const basta = (tappaN(tappaDiAdesso()) || {}).basta; return {n: C.filter(c => riesce(c.e) || (basta && c.e.bene >= basta)).length, di: C.length}; }
