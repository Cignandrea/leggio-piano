/* dati.js — ciò che il Leggio tiene sul telefono: le stesse chiavi e gli stessi formati del Leggio 2.9.3,
   così la vecchia app e la nuova leggono e scrivono gli stessi dati e si può passare dall'una all'altra.
   Chiavi: leggio-v2 (la giornata e le preferenze), leggio-diario (le sessioni, al più 300),
   leggio-copiato-fino (fin dove è stato copiato per Claude), leggio-piano-cache e leggio-esercizi-cache (le copie di riserva).
   Nuove: leggio-nuova, per «dov'eri», il modo e la tappa (solo la nuova app la usa); leggio-percorso-cache, la copia del percorso. */
import { st } from "./stato.js";
import { clone } from "./teoria.js";

export const VERSIONE = "3.2.0-prova.1";
export const LS = "leggio-v2", LS_PLAN = "leggio-piano-cache", LS_DIARY = "leggio-diario", LS_COPIED = "leggio-copiato-fino",
  LS_LIB = "leggio-esercizi-cache", LS_NUOVA = "leggio-nuova", LS_PERCORSO = "leggio-percorso-cache";

/* ---------- Tempo: il giorno di studio cambia alle 4 del mattino ---------- */
export const pad = n => String(n).padStart(2, "0");
export function ymd(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
export const CUTOFF_H = 4;
export const studyNow = () => new Date(Date.now() - CUTOFF_H * 3600e3);
export const oggi = () => ymd(studyNow());
export const ora = sep => { const d = new Date(); return pad(d.getHours()) + (sep || "") + pad(d.getMinutes()); };

/* ---------- La giornata (leggio-v2): stessi campi della 2.9.3 ---------- */
export function fresh(){ return {day:oggi(), view:"oggi", cur:0, el:{}, done:{}, fila:{}, best:{}, bpm:{}, vsel:{}, played:{}, ph:{}, rep:{}, qerr:{}, giroPos:{}, gusto:{}, group:{}, quiz:{}, gview:{}, val:{}, scala:{}, scalaFatte:{}, nota:"", sessionId:null, savedAt:null, snd:{note:true, clic:true}}; }
export function carry(o){ // ciò che resta da un giorno all'altro: tempi, durate, suono, gusti, scala scelta e pesi del quiz
  const s = fresh();
  if (o.bpm) s.bpm = o.bpm; if (o.vsel) s.vsel = o.vsel; if (o.snd) s.snd = o.snd; if (o.gusto) s.gusto = o.gusto; if (o.scala) s.scala = o.scala;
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
  if (!testo(S.view)) S.view = "oggi";
  if (!testo(S.nota)) S.nota = "";
  const c = testo(S.cur) && S.cur.trim() !== "" ? Number(S.cur) : S.cur; S.cur = intero(c) ? c : 0;
  if ("curOggi" in S && !intero(S.curOggi)) delete S.curOggi;
  if (S.lib != null && !testo(S.lib)) S.lib = null;
  for (const k of ["sessionId", "savedAt"]) if (S[k] != null && !testo(S[k])) S[k] = null;
  return S;
}
let saveT = null, scritto = null;
/* Legge la giornata. Un campo che la nuova app non conosce resta com'è e torna sul telefono a ogni salvataggio. */
export function caricaStato(){
  let S = fresh(), raw = null;
  try {
    raw = localStorage.getItem(LS);
    const o = JSON.parse(raw || "null");
    if (oggetto(o)){
      if (o.day === oggi() || o.day === ymd(new Date())){ S = Object.assign(fresh(), o); S.day = oggi(); } else S = carry(o);
      sana(S);
    }
  } catch(e){ S = fresh(); }
  st.S = S; scritto = raw;
  return S;
}
export function salvaSubito(){ clearTimeout(saveT); try { const t = JSON.stringify(st.S); localStorage.setItem(LS, t); scritto = t; } catch(e){} }
export function salva(){ clearTimeout(saveT); saveT = setTimeout(salvaSubito, 120); }
/* Vero se un'altra pagina (per esempio la vecchia app) ha scritto la giornata dopo di noi. */
export function cambiataAltrove(){ try { const t = localStorage.getItem(LS); return t !== null && t !== scritto; } catch(e){ return false; } }

/* ---------- Dov'eri (chiave nuova) ---------- */
export function leggiDoveEri(){ try { const o = JSON.parse(localStorage.getItem(LS_NUOVA) || "null"); return oggetto(o) ? o : {}; } catch(e){ return {}; } }
export function scriviDoveEri(o){ try { localStorage.setItem(LS_NUOVA, JSON.stringify(Object.assign(leggiDoveEri(), o))); } catch(e){} }

/* ---------- La sessione: piano.json richiama gli esercizi di esercizi.json ---------- */
export const vociPlan = d => d ? (d.schema >= 3 ? d.sessione : d.blocchi) : null;
export const validPlan = d => { const v = vociPlan(d); return !!(d && d.schema >= 2 && Array.isArray(v) && v.length); };
export const libById = id => (st.LIB && Array.isArray(st.LIB.esercizi) ? st.LIB.esercizi : []).find(e => e.id === id) || null;
export function resolvePlan(d){
  const out = [], mancanti = [];
  (vociPlan(d) || []).forEach(it => {
    if (typeof it === "string"){ const e = libById(it); if (e) out.push(clone(e)); else mancanti.push(it); }
    else if (it && it.da){ const e = libById(it.da); if (e){ const b = Object.assign(clone(e), clone(it)); delete b.da; if (it.titolo && !it.scopo) delete b.scopo; out.push(b); } else mancanti.push(it.da); }
    else if (it && it.id) out.push(clone(it));
  });
  const r = Object.assign({}, clone(d), {blocchi: out}); delete r.sessione;
  return {piano: r, mancanti};
}
/* La sessione della lezione va in st.PIANO; quale sessione l'app usa (st.PLAN) lo decide componi() di percorso.js. */
export function usePlan(d){ const {piano, mancanti} = resolvePlan(d); if (mancanti.length || !piano.blocchi.length) return false; st.PIANO = Object.assign({valuta: [], messaggio: ""}, piano); return true; }
const percorsoOk = P => !!P && P.schema >= 1 && Array.isArray(P.tappe) && P.tappe.length > 0 && Array.isArray(P.tipi);
export function pianoDallaCache(){
  try { st.LIB = JSON.parse(localStorage.getItem(LS_LIB) || "null"); const c = JSON.parse(localStorage.getItem(LS_PLAN) || "null"); if (validPlan(c)) usePlan(c); } catch(e){}
  try { const P = JSON.parse(localStorage.getItem(LS_PERCORSO) || "null"); if (percorsoOk(P)) st.PERCORSO = P; } catch(e){}
}
async function fetchJson(u){ const r = await fetch(u, {cache: "no-store"}); if (!r.ok) throw new Error(u + " " + r.status); return r.json(); }
/* Come la 2.9.3: esercizi e sessione dalla rete; se la sessione nuova richiama esercizi che non ci sono, resta quella di prima. */
export async function aggiornaPiano(){
  let cambiato = false;
  try {
    // il percorso arriva per conto suo: se manca, la sessione della lezione non ne risente
    const [lib, d, per] = await Promise.all([fetchJson("../esercizi.json").catch(() => null), fetchJson("../piano.json").catch(() => null), fetchJson("../percorso.json").catch(() => null)]);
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
/* Testo da incollare in chat: le sessioni non ancora copiate (o l'ultima), una riga JSON per sessione, come la 2.9.3. */
export function testoPerClaude(){
  const all = leggiDiario(); let since = ""; try { since = localStorage.getItem(LS_COPIED) || ""; } catch(e){}
  let list = all.filter(x => String(x.data) > since); if (!list.length) list = all.slice(0, 1);
  list = list.slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  return {txt: `Leggio del piano, ${list.length === 1 ? "1 sessione" : list.length + " sessioni"} da registrare:\n` + list.map(x => JSON.stringify(x)).join("\n"), last: list.length ? String(list[list.length - 1].data) : ""};
}
export function segnaCopiato(last){ try { if (last) localStorage.setItem(LS_COPIED, last); } catch(e){} }
/* Quante sessioni del diario non sono ancora state copiate per Claude: Oggi le ricorda anche nei giorni in cui non si suona,
   perché «Copia per Claude» sta solo nella Fine. */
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
