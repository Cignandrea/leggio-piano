/* diario.js — il diario si scrive da solo: ogni blocco fatto, ogni valutazione e la nota aggiornano la voce di oggi.
   La voce ha lo schema 3 della 2.9.3, così «Copia per Claude» e la vecchia app la leggono come prima. */
import { st } from "./stato.js";
import { hasBeat, isMetro, bpmOf, sk, fasiOf, targetOf, isQuiz, countOf } from "./blocchi.js";
import { ROM, tonNome } from "./teoria.js";
import { scriviSessione, salvaSubito, ora } from "./dati.js";

export const secondiSuonati = () => Math.round(Object.values(st.S.played || {}).reduce((a, x) => a + (+x || 0), 0));

export function docSessione(){
  const S = st.S, PLAN = st.PLAN;
  /* Sempre i blocchi della sessione, anche con un esercizio aperto da Esercizi: come la 2.9.3, che salvava solo dalla fine
     della sessione. Gli esercizi presi da Esercizi vanno in «libero». */
  const sessione = (PLAN && PLAN.blocchi) || [];
  const done = sessione.filter(b => S.done[b.id]), bpm = {}, durata = {}, quiz = {}, ripetizioni = {};
  sessione.forEach(b => {
    if (hasBeat(b)){ bpm[b.id] = bpmOf(b); if (S.vsel[sk(b)]) durata[b.id] = S.vsel[sk(b)]; } else if (isMetro(b)) bpm[b.id] = bpmOf(b);
    const r = S.rep[b.id]; if (r && r.some(x => x > 0)) ripetizioni[b.id] = fasiOf(b).map((f, i) => `${f.nome || "giro"}: ${r[i] || 0}/${targetOf(b, f)}`);
    if (isQuiz(b)){ const e = S.qerr[b.id] || []; const errs = e.map((x, i) => x ? `${ROM[i]}×${x}` : "").filter(Boolean); if (countOf(b, 0) || errs.length) quiz[b.id] = {giri: countOf(b, 0), errori: errs}; }
  });
  const secondi = secondiSuonati();
  const libero = [...new Set(Object.keys(S.rep || {}).filter(k => k.startsWith("lib:") && (S.rep[k] || []).some(x => x > 0))
    .concat(Object.keys(S.done || {}).filter(k => k.startsWith("lib:") && S.done[k])))].map(k => k.slice(4));
  const scale = {}; Object.keys(S.scalaFatte || {}).forEach(k => { if ((S.scalaFatte[k] || []).length) scale[k] = S.scalaFatte[k].map(tonNome); });
  return {schema:3, libero, scale, data:new Date().toISOString(), giorno:S.day, piano:PLAN.versione || "", blocchi_fatti:done.map(b => b.id), minuti:Math.round(secondi / 60), secondi, ripetizioni, valutazioni:Object.assign({}, S.val), brani:Object.assign({}, S.gusto), bpm, durata_nota:durata, quiz, nota:(S.nota || "").trim()};
}
/* C'è qualcosa da scrivere: un blocco fatto, una valutazione, una nota o almeno un minuto al piano. */
export function daScrivere(){
  const S = st.S;
  return Object.values(S.done || {}).some(Boolean) || Object.keys(S.val || {}).length > 0 || !!(S.nota || "").trim() || secondiSuonati() >= 60;
}
/* Scrive (o riscrive) la voce di oggi. Ritorna l'ora del salvataggio, o null se non c'era niente da scrivere o non si è potuto. */
export function scriviDiario(){
  const S = st.S; if (!st.PLAN || !daScrivere()) return null;
  if (!S.sessionId) S.sessionId = S.day + "-" + ora();
  try { scriviSessione(Object.assign({id: S.sessionId}, docSessione())); S.savedAt = ora(":"); salvaSubito(); return S.savedAt; }
  catch(e){ return null; }
}
