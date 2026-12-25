/* dati.js — ciò che il Leggio tiene sul telefono. La prova «Cenno» vive accanto all'app in uso, nella stessa memoria del browser:
   legge tutte le sue chiavi, ma scrive la giornata, lo stato e le copie di riserva in chiavi sue (prefisso «leggio-cenno-»).
   Sue: leggio-cenno-giornata (la giornata; la prima volta prende tempi, gusti e suono da leggio-v2, che non si tocca),
   leggio-cenno-stato (tema, modo, tappa, domande chiarite, dov'eri nel quaderno; la prima volta copiato da leggio-nuova),
   leggio-cenno-lezioni (le sessioni viste, così un compito non finito resta anche dopo la lezione nuova),
   leggio-cenno-piano-cache, -esercizi-cache, -percorso-cache (le copie per quando manca la rete).
   Condivise, nello stesso formato: leggio-diario (qui le voci hanno in più «prova»), leggio-copiato-fino, leggio-chiave,
   leggio-spunte, leggio-ordine. */
import { st } from "./stato.js";
import { clone } from "./teoria.js";

export const VERSIONE = "4.2.1";
const V2 = "leggio-v2", NUOVA = "leggio-nuova";                       // dell'app in uso: solo lettura
export const LS = "leggio-cenno-giornata", LS_STATO = "leggio-cenno-stato", LS_LEZIONI = "leggio-cenno-lezioni";
const LS_PLAN = "leggio-cenno-piano-cache", LS_LIB = "leggio-cenno-esercizi-cache", LS_PERCORSO = "leggio-cenno-percorso-cache";
const LS_DIARY = "leggio-diario", LS_COPIED = "leggio-copiato-fino"; // condivise
const leggi = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };

/* ---------- Tempo: il giorno di studio cambia alle 4 del mattino ---------- */
export const pad = n => String(n).padStart(2, "0");
export function ymd(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
export const CUTOFF_H = 4;
export const studyNow = () => new Date(Date.now() - CUTOFF_H * 3600e3);
export const oggi = () => ymd(studyNow());
export const ora = sep => { const d = new Date(); return pad(d.getHours()) + (sep || "") + pad(d.getMinutes()); };

/* ---------- La giornata: i campi della 3.2, più quelli della seduta ----------
   min: quanti minuti hai (10, 20, 30); coda: la seduta cominciata, [{id, perche}]; finita: per oggi hai finito;
   saltati: gli esercizi passati senza risposta; frasi: che cosa cambia dopo ogni risposta; domani: il tempo più lento con cui
   ricomincia domani un esercizio andato «Non ancora» (piano.js, segna). */
export function fresh(){ return {day:oggi(), cur:0, min:20, coda:null, finita:false, saltati:{}, frasi:{}, domani:{}, el:{}, done:{}, fila:{}, best:{}, bpm:{}, vsel:{}, played:{}, ph:{}, rep:{}, qerr:{}, giroPos:{}, gusto:{}, group:{}, quiz:{}, gview:{}, val:{}, scala:{}, scalaFatte:{}, nota:"", sessionId:null, savedAt:null, snd:{note:true, clic:true}}; }
export function carry(o){ // ciò che resta da un giorno all'altro: tempi, durate, suono, gusti, scala scelta, pesi del quiz e i minuti
  const s = fresh();
  if ([10, 20, 30].includes(o.min)) s.min = o.min;
  if (o.bpm || o.domani) s.bpm = Object.assign({}, o.bpm, o.domani); if (o.vsel) s.vsel = o.vsel; if (o.snd) s.snd = o.snd; if (o.gusto) s.gusto = o.gusto; if (o.scala) s.scala = o.scala;
  if (o.quiz) Object.keys(o.quiz).forEach(k => { const q = o.quiz[k]; if (q && Array.isArray(q.err)) s.quiz[k] = {err:q.err}; });
  return s;
}
/* ---------- Dati rovinati ----------
   Un campo conosciuto col tipo sbagliato (una scrittura interrotta, un valore messo a mano) fermerebbe l'app all'apertura.
   Quel campo riparte dal suo valore di base e, dentro le tabelle, esce solo la voce che non si legge: il resto della giornata
   resta, e resta com'è ogni campo che la nuova app non conosce. */
const oggetto = x => !!x && typeof x === "object" && !Array.isArray(x);
const numero = x => typeof x === "number" && Number.isFinite(x);
const testo = x => typeof x === "string";
const intero = x => Number.isInteger(x) && x >= 0;
const FORMA = { // per ogni tabella della giornata: quando una sua voce si legge
  el: numero, fila: numero, best: numero, bpm: x => numero(x) && x >= 20 && x <= 300, vsel: numero, played: numero, ph: intero, giroPos: intero, group: intero,
  rep: Array.isArray, qerr: Array.isArray, scalaFatte: Array.isArray, gusto: testo, gview: testo, val: testo, scala: oggetto, done: () => true,
  saltati: () => true, frasi: testo, domani: x => numero(x) && x >= 20 && x <= 300,
  quiz: q => oggetto(q) && Array.isArray(q.err) && (q.queue == null || (Array.isArray(q.queue) && q.queue.every(intero))) && (q.done == null || Array.isArray(q.done)),
};
export function sana(S){
  const base = fresh();
  for (const k of Object.keys(FORMA)){
    if (!oggetto(S[k])){ S[k] = base[k]; continue; }
    for (const id of Object.keys(S[k])) if (!FORMA[k](S[k][id])) delete S[k][id];
  }
  for (const k of ["rep", "qerr"]) for (const id of Object.keys(S[k])) S[k][id] = S[k][id].map(x => numero(x) && x > 0 ? x : 0);
  for (const id of Object.keys(S.scalaFatte)) S.scalaFatte[id] = S.scalaFatte[id].filter(testo);
  for (const id of Object.keys(S.quiz)) S.quiz[id].err = S.quiz[id].err.map(x => numero(x) && x > 0 ? x : 0);
  if (!oggetto(S.snd)) S.snd = base.snd;
  if (![10, 20, 30].includes(S.min)) S.min = base.min;
  if (S.coda != null) S.coda = Array.isArray(S.coda) ? S.coda.filter(x => oggetto(x) && testo(x.id)) : null;
  if (S.coda && !S.coda.length) S.coda = null;
  S.finita = S.finita === true;
  if (!testo(S.nota)) S.nota = "";
  const c = testo(S.cur) && S.cur.trim() !== "" ? Number(S.cur) : S.cur; S.cur = intero(c) ? c : 0;
  for (const k of ["sessionId", "savedAt"]) if (S[k] != null && !testo(S[k])) S[k] = null;
  return S;
}
let saveT = null, scritto = null;
/* Legge la giornata. La prima volta non c'è ancora: si parte da quella dell'app in uso, tenendo solo ciò che dura da un giorno
   all'altro (carry). Quello che lì hai già suonato oggi lo dice il diario, che è in comune: così niente si conta due volte. */
export function caricaStato(){
  let S = fresh();
  const raw = leggi(LS);
  try {
    if (raw == null){ const o = JSON.parse(leggi(V2) || "null"); if (oggetto(o)) S = sana(carry(o)); }
    else { const o = JSON.parse(raw);
      if (oggetto(o)){ S = sana(o.day === oggi() || o.day === ymd(new Date()) ? Object.assign(fresh(), o, {day: oggi()}) : carry(o)); } }
  } catch(e){ S = fresh(); }
  st.S = S; scritto = raw;
  return S;
}
export function salvaSubito(){ clearTimeout(saveT); try { const t = JSON.stringify(st.S); localStorage.setItem(LS, t); scritto = t; } catch(e){} }
export function salva(){ clearTimeout(saveT); saveT = setTimeout(salvaSubito, 120); }
/* Vero se un'altra scheda della prova ha scritto la giornata dopo di noi. */
export function cambiataAltrove(){ const t = leggi(LS); return t !== null && t !== scritto; }

/* ---------- Lo stato della prova: tema, modo, tappa, domande chiarite, dov'eri nel quaderno ---------- */
export function leggiStato(){
  try { const o = JSON.parse(leggi(LS_STATO) ?? leggi(NUOVA) ?? "null"); return oggetto(o) ? o : {}; } catch(e){ return {}; }
}
export function scriviStato(o){ try { localStorage.setItem(LS_STATO, JSON.stringify(Object.assign(leggiStato(), o))); } catch(e){} }
/* Le domande spuntate nell'app in uso (solo lettura): valgono anche qui, finché qui non si decide altro. */
export function chiariteNellAppInUso(){ try { const a = JSON.parse(leggi(NUOVA) || "{}").chiarite; return Array.isArray(a) ? a.filter(testo) : []; } catch(e){ return []; } }

/* ---------- Le lezioni viste: [{versione, lezione, arrivo, voci}], la più recente per ultima ---------- */
export function lezioniViste(){ try { const a = JSON.parse(leggi(LS_LEZIONI) || "[]"); return Array.isArray(a) ? a.filter(x => oggetto(x) && testo(x.versione) && Array.isArray(x.voci)) : []; } catch(e){ return []; } }
export function segnaLezione(x){
  const a = lezioniViste().filter(y => y.versione !== x.versione); a.push(x);
  try { localStorage.setItem(LS_LEZIONI, JSON.stringify(a.slice(-8))); } catch(e){}
}

/* ---------- La sessione: piano.json richiama gli esercizi di esercizi.json (in cenno/dati/, solo di questa app) ---------- */
export const vociPlan = d => d ? (d.schema >= 3 ? d.sessione : d.blocchi) : null;
export const validPlan = d => { const v = vociPlan(d); return !!(d && d.schema >= 2 && Array.isArray(v) && v.length); };
export const libById = id => (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []).find(e => e.id === id) || null;
export function resolvePlan(d){
  const out = [], mancanti = [];
  (vociPlan(d) || []).forEach(it => {
    if (typeof it === "string"){ const e = libById(it); if (e) out.push(clone(e)); else mancanti.push(it); }
    else if (it && it.da){ const e = libById(it.da); if (e){ const b = Object.assign(clone(e), clone(it)); b._da = it.da; delete b.da; if (it.titolo && !it.scopo) delete b.scopo; out.push(b); } else mancanti.push(it.da); }
    else if (it && it.id) out.push(clone(it));
  });
  const r = Object.assign({}, clone(d), {blocchi: out}); delete r.sessione;
  return {piano: r, mancanti};
}
/* La sessione della lezione va in st.PIANO; la seduta di oggi (st.PLAN) la compone piano.js. */
export function usePlan(d){ const {piano, mancanti} = resolvePlan(d); if (mancanti.length || !piano.blocchi.length) return false; st.PIANO = Object.assign({valuta: [], messaggio: ""}, piano, {_voci: vociPlan(d)}); return true; }
const percorsoOk = P => !!P && P.schema >= 1 && Array.isArray(P.tappe) && P.tappe.length > 0 && Array.isArray(P.tipi);
/* Senza rete: le copie della prova o, la prima volta, quelle dell'app in uso. */
const copia = (mia, sua, va) => { for (const k of [mia, sua]){ try { const o = JSON.parse(leggi(k) || "null"); if (va(o)) return o; } catch(e){} } return null; };
export function pianoDallaCache(){
  st.LIB = copia(LS_LIB, "leggio-esercizi-cache", o => !!o && Array.isArray(o.esercizi));
  const d = copia(LS_PLAN, "leggio-piano-cache", validPlan); if (d && st.LIB) usePlan(d);
  st.PERCORSO = copia(LS_PERCORSO, "leggio-percorso-cache", percorsoOk);
}
async function fetchJson(u){ const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }
/* Esercizi e sessione dalla rete; se la sessione nuova richiama esercizi che non ci sono, resta quella di prima. */
export async function aggiornaPiano(){
  let cambiato = false;
  try {
    // il percorso arriva per conto suo: se manca, la sessione della lezione non ne risente
    const [lib, d, per] = await Promise.all([fetchJson("./dati/esercizi.json").catch(() => null), fetchJson("./dati/piano.json").catch(() => null), fetchJson("./dati/percorso.json").catch(() => null)]);
    if (lib && Array.isArray(lib.esercizi)){
      const t = JSON.stringify(lib); let o = null; try { o = localStorage.getItem(LS_LIB); } catch(e){}
      if (t !== o || !st.LIB){ st.LIB = lib; cambiato = true; try { localStorage.setItem(LS_LIB, t); } catch(e){} }
    }
    if (percorsoOk(per)){
      const t = JSON.stringify(per); let o = null; try { o = localStorage.getItem(LS_PERCORSO); } catch(e){}
      if (t !== o || !st.PERCORSO){ st.PERCORSO = per; cambiato = true; try { localStorage.setItem(LS_PERCORSO, t); } catch(e){} }
    }
    if (d === null){ if (!st.PIANO) st.PLAN_ERR = true; return {cambiato, errore: !st.PIANO}; } // la rete non ha risposto
    if (!validPlan(d)) return {cambiato, errore: !st.PIANO};
    const txt = JSON.stringify(d); let old = null; try { old = localStorage.getItem(LS_PLAN); } catch(e){}
    if (resolvePlan(d).mancanti.length){ st.PLAN_ERR = true; return {cambiato, errore: true}; }
    st.PLAN_ERR = false;
    try { localStorage.setItem(LS_PLAN, txt); } catch(e){}
    if (txt !== old || !st.PIANO || cambiato){ usePlan(d); cambiato = true; }
    return {cambiato, errore: false};
  } catch(e){ if (!st.PIANO) st.PLAN_ERR = true; return {cambiato, errore: !st.PIANO}; }
}

/* ---------- Il diario (leggio-diario): una voce per sessione, la più recente prima, al più 300 ---------- */
export function leggiDiario(){ try { const a = JSON.parse(localStorage.getItem(LS_DIARY) || "[]"); return Array.isArray(a) ? a.filter(oggetto) : []; } catch(e){ return []; } } // una voce che non si legge non conta
export function scriviSessione(doc){
  const a = leggiDiario().filter(x => x.id !== doc.id); a.push(doc);
  a.sort((x, y) => String(y.data).localeCompare(String(x.data)));
  const keep = a.slice(0, 300); localStorage.setItem(LS_DIARY, JSON.stringify(keep)); st.DIARIO = keep;
}
export const minutiDi = d => d.secondi != null ? Math.round(d.secondi / 60) : (Number(d.minuti) || 0);
/* Testo da incollare in chat: le sessioni non ancora copiate (o l'ultima), una riga JSON per sessione. */
export function testoPerClaude(){
  const all = leggiDiario(); let since = ""; try { since = localStorage.getItem(LS_COPIED) || ""; } catch(e){}
  let list = all.filter(x => String(x.data) > since); if (!list.length) list = all.slice(0, 1);
  list = list.slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  return {txt: `Leggio del piano, ${list.length === 1 ? "1 sessione" : list.length + " sessioni"} da registrare:\n` + list.map(x => JSON.stringify(x)).join("\n"), last: list.length ? String(list[list.length - 1].data) : ""};
}
export function segnaCopiato(last){ try { if (last) localStorage.setItem(LS_COPIED, last); } catch(e){} }
/* Quante sessioni del diario non sono ancora state copiate per Claude. */
export function sessioniDaCopiare(){
  let since = ""; try { since = localStorage.getItem(LS_COPIED) || ""; } catch(e){}
  return leggiDiario().filter(x => String(x.data) > since).length;
}

/* ---------- Copia di tutti i dati, prima di ogni cambio importante ----------
   Tutto ciò che comincia con «leggio-», tranne la chiave del quaderno: un file scaricato si può condividere per sbaglio,
   e la chiave ne ha già una copia al sicuro, altrove. */
export function copiaDeiDati(){
  const dati = {};
  for (let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i); if (!/^leggio-/.test(k) || k === "leggio-chiave") continue;
    const v = localStorage.getItem(k); try { dati[k] = JSON.parse(v); } catch(e){ dati[k] = v; }
  }
  return {app: "Leggio del piano", versione: VERSIONE, salvata: new Date().toISOString(), senza: ["leggio-chiave"], dati};
}
