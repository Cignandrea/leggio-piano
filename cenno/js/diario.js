/* diario.js — il diario si scrive da solo: ogni esercizio fatto, ogni risposta e la nota aggiornano la voce di oggi.
   La voce ha lo schema 3 dell'app in uso, che la legge come le sue; in più «prova: "cenno"» dice da dove viene, e l'id finisce
   con «-cenno», così le due app non scrivono mai la stessa voce. In «valutazioni» qui c'è la risposta di ogni esercizio
   (nell'app in uso solo dei tre di «valuta»): è da lì che la regola ricava a che punto è ciascuno (piano.js). */
import { st } from "./stato.js";
import { hasBeat, isMetro, bpmOf, sk, fasiOf, targetOf, isQuiz, countOf } from "./blocchi.js";
import { ROM, tonNome } from "./teoria.js";
import { scriviSessione, leggiDiario, salvaSubito, ora } from "./dati.js";

export const secondiSuonati = () => Math.round(Object.values(st.S.played || {}).reduce((a, x) => a + (+x || 0), 0));

export function docSessione(){
  const S = st.S, PLAN = st.PLAN;
  /* Gli esercizi che la regola conosce (compiti, dita, scala, ripassi: piano.js), suonati nella seduta o da soli: ciò che è
     fatto va in blocchi_fatti. Quelli aperti dalla libreria senza risposta vanno in «libero». */
  const noti = new Map([...st.VOCI].map(([id, v]) => [id, v.b]));
  const done = [...noti.values()].filter(b => S.done[b.id]), bpm = {}, durata = {}, quiz = {}, ripetizioni = {};
  noti.forEach(b => {
    const r = S.rep[b.id], suonato = r && r.some(x => x > 0);
    if ((suonato || S.done[b.id]) && (hasBeat(b) || isMetro(b))) bpm[b.id] = bpmOf(b);
    if ((suonato || S.done[b.id]) && hasBeat(b) && S.vsel[sk(b)]) durata[b.id] = S.vsel[sk(b)];
    if (suonato) ripetizioni[b.id] = fasiOf(b).map((f, i) => `${f.nome || "giro"}: ${r[i] || 0}/${targetOf(b, f)}`);
    if (isQuiz(b)){ const e = S.qerr[b.id] || []; const errs = e.map((x, i) => x ? `${ROM[i]}×${x}` : "").filter(Boolean); if (countOf(b, 0) || errs.length) quiz[b.id] = {giri: countOf(b, 0), errori: errs}; }
  });
  const secondi = secondiSuonati(), fatti = new Set(done.map(b => b.id));
  const libero = [...new Set(Object.keys(S.rep || {}).filter(k => k.startsWith("lib:") && (S.rep[k] || []).some(x => x > 0))
    .concat(Object.keys(S.done || {}).filter(k => k.startsWith("lib:") && S.done[k])))].map(k => k.slice(4)).filter(k => !fatti.has(k));
  const scale = {}; Object.keys(S.scalaFatte || {}).forEach(k => { if ((S.scalaFatte[k] || []).length) scale[k] = S.scalaFatte[k].map(tonNome); });
  return {schema:3, prova:"cenno", libero, scale, data:new Date().toISOString(), giorno:S.day, piano:PLAN.versione || "", blocchi_fatti:[...fatti], minuti:Math.round(secondi / 60), secondi, ripetizioni, valutazioni:Object.assign({}, S.val), brani:Object.assign({}, S.gusto), bpm, durata_nota:durata, quiz, nota:(S.nota || "").trim()};
}
/* C'è qualcosa da scrivere: un blocco fatto, una valutazione, una nota o almeno un minuto al piano. */
export function daScrivere(){
  const S = st.S;
  return Object.values(S.done || {}).some(Boolean) || Object.keys(S.val || {}).length > 0 || !!(S.nota || "").trim() || secondiSuonati() >= 60;
}
/* Scrive (o riscrive) la voce di oggi. Ritorna l'ora del salvataggio, o null se non c'era niente da scrivere o non si è potuto. */
export function scriviDiario(){
  const S = st.S; if (!st.PLAN || !daScrivere()) return null;
  if (!S.sessionId) S.sessionId = `${S.day}-${ora()}-cenno`;
  // se non è cambiato niente la voce resta com'è: una data nuova la farebbe tornare fra quelle da copiare per Claude
  const doc = Object.assign({id: S.sessionId}, docSessione()), senza = d => JSON.stringify(Object.assign({}, d, {data: ""})), c = leggiDiario().find(d => d.id === doc.id);
  if (c && senza(c) === senza(doc)) return S.savedAt;
  try { scriviSessione(doc); S.savedAt = ora(":"); salvaSubito(); return S.savedAt; }
  catch(e){ return null; }
}
