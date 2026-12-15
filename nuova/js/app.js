/* app.js — il Leggio rifatto dalla scena d'uso: il telefono sul leggio, le mani sui tasti.
   Una sessione va avanti da sola: prima del blocco (10 secondi per mettere le mani), l'attacco, mentre suoni, il blocco dopo.
   Le mani lasciano i tasti solo per la pausa (un tocco dove vuoi, la barra spaziatrice o un pedale) e per i blocchi da leggere.
   Schermate (R.modo): home (la prima), oggi (i blocchi di oggi), prima, leggio, pausa, mano (un blocco da leggere), fine;
   le pagine: percorso, tappa, esercizi, gruppo (un esercizio coi gradini), lezione, altro, benvenuto (la prima volta).
   Dalla 3.2.0 la sessione è quella della lezione o, per chi suona senza lezioni, la seduta del percorso (percorso.js).
   Un esercizio aperto da Esercizi o da una tappa si suona con le stesse schermate (st.LIB_SEL, S.lib), come nella 2.9.3.
   Da chiuso una colonna; da aperto due metà, con la piega nello spazio fra le due.
   I dati restano quelli della 2.9.3: S.view vale «oggi», «esercizi», «blocco» o «fine» (alla riapertura «oggi» è la Home). */
import { st, R } from "./stato.js";
import { LS, caricaStato, salva, salvaSubito, pianoDallaCache, aggiornaPiano, leggiDiario, cambiataAltrove, testoPerClaude, segnaCopiato,
  copiaDeiDati, carry, leggiDoveEri, scriviDoveEri, oggi, libById, VERSIONE } from "./dati.js";
import { blocks, curBlock, curFig, blockComplete, phaseNow, fasiOf, targetOf, countOf, repsOf, hasBeat, isScale, scSel, sk, groupOf, bpmOf,
  qz, newRound, quizTime } from "./blocchi.js";
import { ui, start, pause, metroStop, freeMetro, onPhaseChange, blockEnded, wake } from "./motore.js";
import { audio, chord, tone, prova, suStatoSuono } from "./suono.js";
import { triade, tonNome } from "./teoria.js";
import { $, $$, h, azione, annuncia, metti, cambiaTema } from "./dom.js";
import { tastoDa } from "./tastiera.js";
import { playSus, battito, metroLibero, filaEl } from "./palco.js";
import { perLezione, sessione, numero, primoDaFare, dopoDi, seguente, nuovo, cambiaGuida, tuttiFatti } from "./flusso.js";
import { vistaEsercizi, vistaGruppo } from "./esercizi.js";
import { vistaPercorso, vistaTappa, vistaBenvenuto } from "./casa.js";
import { componi, esercizio, tappe, tappaDiAdesso, vaiAllaTappa, daAccogliere, accolto, cambiaModo, gruppoDi, tappaN, inPercorso } from "./percorso.js";
import { clone } from "./teoria.js";
import { vistaLeggio, aggiornaLeggio, adattaLeggio, aggiornaConta, attaccoLeggio, colpo } from "./leggio.js";
import { vistaPrima, avviaConto, fermaConto, adattaPrima, iniziato, aggiornaMisure } from "./prima.js";
import { vistaPausa } from "./pausa.js";
import { vistaMano } from "./blocco.js";
import { vistaHome, vistaSessione, vistaVuota, vistaFine, vistaLezione, vistaAltro, finitaAnteprima, aggiornaTempo, segnaChiarita } from "./oggi.js";
import { romano } from "./segni.js";
import { scriviDiario } from "./diario.js";
import { smontaTutti } from "./schemi.js";
document.documentElement.dataset.versione = VERSIONE; // la versione caricata, leggibile anche dalle prove

const largo = matchMedia("(min-width: 760px)");
const SX = () => $("#sx"), DX = () => $("#dx");
const PAGINE = {lezione: vistaLezione, altro: vistaAltro}; // da aperto stanno a destra della Home
/* Le schermate di un blocco; tutte le altre sono pagine, e aprendone una si chiude l'esercizio aperto fuori dalla sessione. */
const BLOCCO = new Set(["prima", "leggio", "pausa", "mano"]);
const LIBERE = new Set(["home", "oggi", "percorso", "tappa", "esercizi", "gruppo", "lezione", "altro", "benvenuto"]);
const vistaSalvata = () => R.modo === "fine" ? "fine" : BLOCCO.has(R.modo) ? "blocco" : (R.modo === "esercizi" || R.modo === "gruppo") && !st.LIB_SEL ? "esercizi" : "oggi";
/* Le pagine che non chiedono la sessione: bastano il percorso e la libreria. */
const senzaSessione = m => m === "altro" || ((m === "percorso" || m === "tappa") && tappe().length > 0) || ((m === "esercizi" || m === "gruppo") && !!st.LIB && tappe().length > 0);

/* ---------- Disegno ---------- */
function render(){
  smontaTutti(); // gli Schemi aperti nella schermata di prima si fermano (suoni compresi)
  document.body.dataset.vista = R.modo;
  const sx = SX(), dx = DX(), L = largo.matches;
  if (R.modo === "benvenuto"){ vistaBenvenuto(sx, dx, L); return; }
  if (!st.PLAN && !senzaSessione(R.modo)){ vistaVuota(sx); metti(dx); return; }
  switch (R.modo){
    case "home": {
      const j = riprendiDa();
      if (L){ vistaHome(sx, j, {largo: true}); vistaSessione(dx, j, {largo: true}); } else { vistaHome(sx, j); metti(dx); }
      break; }
    case "oggi": {
      const j = riprendiDa();
      vistaSessione(sx, j, {compatta: L});
      if (!L) metti(dx);
      else if (j < 0) finitaAnteprima(dx);
      else if (hasBeat(blocks()[j])) vistaPrima(dx, {anteprima: true});
      else vistaMano(dx, null, {anteprima: true});
      break; }
    case "lezione": case "altro": // da aperto la Home resta a sinistra, con la riga della pagina segnata; la pagina sta a destra
      if (L && st.PLAN){ vistaHome(sx, riprendiDa(), {pagina: R.modo}); PAGINE[R.modo](dx, {largo: true}); }
      else { PAGINE[R.modo](sx); metti(dx); }
      break;
    case "percorso": vistaPercorso(sx, dx, L); break;
    case "tappa": if (L){ vistaPercorso(sx, dx, L); } else { vistaTappa(sx, R.tappa || tappaDiAdesso()); metti(dx); } break;
    case "esercizi": vistaEsercizi(sx, dx, L); break;
    case "gruppo": if (L) vistaEsercizi(sx, dx, L); else { vistaGruppo(sx, R.gruppo); metti(dx); } break;
    case "prima": if (L) vistaPrima(sx, {dx}); else { vistaPrima(sx); metti(dx); } break;
    case "leggio": vistaLeggio(sx, dx, L); break;
    case "pausa": vistaPausa(sx, dx, L); break;
    case "mano": if (L) vistaMano(sx, dx); else { vistaMano(sx, null); metti(dx); } break;
    case "fine": if (L) vistaFine(sx, dx); else { vistaFine(sx, null); metti(dx); } break;
  }
}
/* Dov'eri: il blocco in mano se non è finito, altrimenti il primo da fare (-1 se sono tutti fatti). */
function riprendiDa(){ const b = curBlock(); return b && !perLezione(b) && !st.S.done[b.id] && !blockComplete(b) ? st.S.cur : primoDaFare(); }
function modoDelBlocco(b){ return !b ? "oggi" : hasBeat(b) ? (iniziato(b) && !blockComplete(b) ? "pausa" : "prima") : "mano"; }
/* Un esercizio di Esercizi si apre come nella 2.9.3: la sessione ricorda dove era (S.curOggi), l'esercizio diventa
   l'unico blocco (st.LIB_SEL, id «lib:…») e S.lib dice quale, così alla riapertura si torna lì. */
const selDi = e => Object.assign(clone(e), {id: "lib:" + e.id, _lib: e.id});
function apriEsercizio(id){
  const e = esercizio(id), S = st.S; if (!e) return false;
  if (!st.LIB_SEL) S.curOggi = S.cur;
  st.LIB_SEL = selDi(e); S.lib = e.id; S.cur = 0;
  return true;
}
function chiudiEsercizio(){
  const S = st.S; st.LIB_SEL = null; S.lib = null;
  if (typeof S.curOggi === "number" && st.PLAN) S.cur = Math.min(S.curOggi, st.PLAN.blocchi.length - 1);
}
/* Mette d'accordo la schermata con la giornata salvata. tieni: resta sulla pagina aperta (dopo un aggiornamento dalla rete). */
function normalizza(tieni = false){
  const S = st.S, resta = tieni && LIBERE.has(R.modo) && R.modo !== "benvenuto";
  if (!st.PLAN){ R.modo = resta ? R.modo : S.view === "esercizi" ? "esercizi" : daAccogliere() ? "benvenuto" : "home"; return; } // la sezione chiesta resta: si apre quando la sessione arriva
  if (!S.lib && st.LIB_SEL) st.LIB_SEL = null; // l'ha chiuso un'altra pagina
  if (S.lib && (!st.LIB_SEL || st.LIB_SEL._lib !== S.lib)){ const e = esercizio(S.lib); if (e && S.view === "blocco"){ st.LIB_SEL = selDi(e); S.cur = 0; R.da = R.da || leggiDoveEri().da || null; } else chiudiEsercizio(); }
  if (S.view === "esercizi"){ if (st.LIB_SEL) chiudiEsercizio(); R.modo = resta ? R.modo : "esercizi"; R.phase = -1; R.ended = false; R.step = -1; return; }
  if (!(S.cur >= 0 && S.cur < blocks().length)) S.cur = 0;
  if (S.view === "blocco" && (!curBlock() || perLezione(curBlock()))) S.view = "oggi";
  if (S.view === "oggi"){ const j = riprendiDa(); if (j >= 0) S.cur = j; }
  const b = curBlock();
  R.modo = S.view === "fine" ? "fine" : S.view === "blocco" ? modoDelBlocco(b) : resta ? R.modo : daAccogliere() ? "benvenuto" : "home";
  R.phase = b ? phaseNow(b) : -1; R.ended = blockComplete(b); R.step = -1;
}
/* Cambia schermata. modo: una schermata di R.modo; i: il blocco (indice in blocks()).
   o.finito: il blocco è appena finito, anche se qualche fase è stata saltata (resta «Fatto», con «Ancora»). */
function go(modo, i, o = {}){
  if (modo === "lezione" && inPercorso()) modo = "home";   // «Per la lezione» non c'è per chi segue il percorso
  fermaConto();
  const suonava = R.running; R.modo = modo; if (suonava) pause(); metroStop(); freeMetro(false);
  const S = st.S;
  if (!BLOCCO.has(modo) && st.LIB_SEL) chiudiEsercizio();
  if (typeof i === "number") S.cur = Math.max(0, Math.min(blocks().length - 1, i));
  if ((modo === "oggi" || modo === "home") && st.PLAN){ const j = riprendiDa(); if (j >= 0) S.cur = j; }
  S.view = vistaSalvata();
  const b = curBlock(); R.ended = !!o.finito || blockComplete(b); R.phase = b ? phaseNow(b) : -1; R.step = -1; R.colpo = null; R.ripresa = null;
  salva(); render();
  window.scrollTo({top: 0}); $$(".meta").forEach(x => { x.scrollTop = 0; });
  const t = $("#titolo") || $("#titolo-blocco"); if (t){ try { t.focus({preventScroll: true}); } catch(e){} }
}
/* Apre un blocco: quelli a tempo da «prima del blocco» (con il conto, se richiesto), quelli da leggere sulla loro schermata. */
function apri(i, conto){
  const b = blocks()[i]; if (!b){ go("oggi"); return; }
  if (!hasBeat(b)){ go("mano", i); return; }
  go("prima", i);
  if (conto) contoAllaRovescia();
}
function contoAllaRovescia(tocco = false){
  if (R.modo !== "prima") go("prima", st.S.cur);
  audio(); wake();
  avviaConto(() => { if (R.modo === "prima") start(); }, tocco);
  render();
}
/* Finito un blocco: il diario, poi il blocco dopo. Se non è nuovo parte da solo dopo 10 secondi; se è nuovo aspetta «Inizia». */
function avanti(){
  const b = curBlock(); R.dopo = b ? b.id : null;
  if (st.LIB_SEL){ go(hasBeat(b) ? "prima" : "mano", 0, {finito: hasBeat(b)}); return; } // un esercizio finito resta lì, con «Ancora» e «‹ Esercizi»
  const j = dopoDi(st.S.cur);
  if (j < 0){ go("fine"); return; }
  const nb = blocks()[j];
  apri(j, hasBeat(nb) && !nuovo(nb));
}
/* «Aspetta» o un tocco dove vuoi: il conto si ferma e il blocco aspetta «Inizia»: la schermata torna da leggere, con «Inizia» in basso. */
function aspetta(){
  fermaConto(); render(); annuncia("In attesa");
  const t = $(".piede [data-act=inizia]"); if (t){ try { t.focus({preventScroll: true}); } catch(e){} }
}
function diario(){ const t = scriviDiario(); if (t){ const s = $("#dstat"); if (s) s.textContent = ` · nel diario alle ${t}`; } }
/* La sessione dalla rete. Se manca (la prima apertura senza rete) si riprova con «Riprova», toccando una sezione, quando la rete
   torna e quando si torna sulla pagina: senza ricaricare. Mentre arriva, la schermata lo dice. */
let inArrivo = false;
function riprova(){
  if (inArrivo) return; inArrivo = true;
  R.carica = !st.PLAN; if (R.carica) render();
  aggiornaPiano().then(() => { inArrivo = false; R.carica = false; componi(); if (R.running || R.conto) return; normalizza(true); render(); });
}

/* ---------- I ganci del motore ---------- */
/* Il motore dice quando parte o si ferma: la schermata segue (si suona → al leggio; ci si ferma → in pausa). */
function sincronizza(){
  if (R.running && (R.modo === "prima" || R.modo === "pausa" || R.modo === "oggi")){ fermaConto(); R.modo = "leggio"; st.S.view = "blocco"; R.ripresa = null; salva(); render(); }
  else if (!R.running && R.modo === "leggio"){ R.modo = "pausa"; render(); }
}
Object.assign(ui, {
  kb: aggiornaLeggio, giro: aggiornaLeggio, barra: sincronizza, fasi(){},
  palco(){ if (R.modo === "leggio" || R.modo === "pausa") render(); },
  blocco: render,
  conta(){ aggiornaConta(); aggiornaTempo(); },
  annuncia, attacco: attaccoLeggio, battito, metroLibero, tempoSuonato: aggiornaTempo, colpo,
  bloccoFinito(){ diario(); if (hasBeat(curBlock())) avanti(); },
});
// in Altro, accanto a «Prova il suono», si scrive solo quando il suono non può partire: se parte, basta sentirlo
suStatoSuono(s => { const el = $("#stato-suono"); if (el) el.textContent = s === "no" ? "Questo browser non riproduce suoni." : ""; });

/* ---------- Tocchi ---------- */
let azzerato = null;
function copia(testo, bottone, riserva, fatto){
  const seleziona = () => { const box = $(riserva); if (box){ box.textContent = testo; box.hidden = false; const r = document.createRange(); r.selectNodeContents(box); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } if (bottone) bottone.textContent = "Selezionato: copialo"; };
  try { navigator.clipboard.writeText(testo).then(() => { if (bottone) bottone.textContent = "Copiato"; if (fatto) fatto(); }, seleziona); } catch(e){ seleziona(); }
}
function tocco(ev){
  if (R.modo === "leggio"){ ev.preventDefault(); pause(); return; } // al leggio ogni tocco mette in pausa, anche sul bottone
  const t = ev.target.closest("[data-act]");
  if (R.modo === "prima" && R.conto && !t){ if (R.conto.tocco) return; aspetta(); if (ev.target.closest("svg.kb-tocca, a")) return; } // dal leggio un tocco dove vuoi ferma il conto
  const kb = ev.target.closest("svg.kb-tocca");
  if (kb){ const m = tastoDa(kb, ev.clientX, ev.clientY), a = m == null ? null : audio(); if (a) tone(m, a.currentTime + 0.02, 1.3); return; }
  if (!t || t.disabled) return;
  const act = t.dataset.act, b = curBlock(), S = st.S;
  switch (act){
    case "inizia": R.dopo = null; { const j = st.PLAN ? (BLOCCO.has(R.modo) && !st.LIB_SEL ? S.cur : riprendiDa()) : -1; if (j < 0){ go("fine"); break; }
      if (!hasBeat(blocks()[j])){ go("mano", j); break; } if (R.modo !== "prima") go("prima", j); contoAllaRovescia(true); } break;
    case "inizia-ora": fermaConto(); audio(); start(); break;
    case "aspetta": aspetta(); break;
    case "open": R.dopo = null; audio(); apri(+t.dataset.i, false); break;
    case "home": case "oggi": R.dopo = null; go(act); if (!st.PLAN) riprova(); break;
    case "lezione": case "altro": case "percorso": R.dopo = null; go(act); break;
    case "tappa": R.dopo = null; R.tappa = +t.dataset.n || tappaDiAdesso(); go(largo.matches && R.modo === "percorso" ? "percorso" : "tappa"); break;
    case "gruppo": R.dopo = null; if (!gruppoDi(t.dataset.id)) break; R.gruppo = t.dataset.id; go(largo.matches ? "esercizi" : "gruppo"); break;
    case "esercizi": R.dopo = null; if (st.LIB_SEL) chiudiEsercizio(); go("esercizi"); if (!st.LIB) riprova(); break;
    case "lib": R.dopo = null; { const da = t.dataset.da || "esercizi"; if (!apriEsercizio(t.dataset.id)) break;
      R.da = {modo: da, tappa: R.tappa || tappaDiAdesso(), gruppo: R.gruppo}; scriviDoveEri({da: R.da}); audio(); apri(0, false); } break;
    case "torna": { const da = R.da || {modo: "esercizi"}; R.dopo = null; if (st.LIB_SEL) chiudiEsercizio(); scriviDoveEri({da: null});
      if (da.modo === "tappa"){ R.tappa = da.tappa; go("tappa"); } else if (da.modo === "gruppo" && da.gruppo){ R.gruppo = da.gruppo; go(largo.matches ? "esercizi" : "gruppo"); } else go("esercizi"); } break;
    case "vai-tappa": { const n = +t.dataset.n; if (!vaiAllaTappa(n)) break; R.tappa = n;
      // la seduta della tappa nuova parte da capo (il diario di oggi resta): niente «fatto» portati dalla tappa di prima
      fermaConto(); pause(); st.S = carry(S); salvaSubito(); componi(); normalizza(true); render();
      const T = tappaN(n), s = $("#stato-tappa-" + n); annuncia(`Adesso sei alla tappa ${n}: ${T.titolo}.`); if (s) s.textContent = `Adesso sei alla tappa ${n}.`;
      { const f = $("#titolo"); if (f) f.focus(); } break; }
    case "accogli": accolto(); R.tappa = tappaDiAdesso(); go(tappe().length ? "tappa" : "home"); if (!st.PLAN) riprova(); break;
    case "modo": { const m = t.dataset.v, daBenvenuto = R.modo === "benvenuto"; cambiaModo(m); componi(); normalizza(true); R.modo = daBenvenuto ? "home" : "altro"; render();
      annuncia(m === "percorso" ? "La Home propone la seduta del percorso." : "La Home propone la sessione della lezione.");
      if (daBenvenuto){ if (!st.PLAN) riprova(); const f = $("#titolo"); if (f) f.focus(); break; }
      const d = $(".scelta-modo-dett"); if (d) d.open = true; const f = $(`[data-act=modo][data-v="${m}"]`); if (f) f.focus(); break; }
    case "fine": R.dopo = null; go("fine"); break;
    case "seguente": R.dopo = null; { const j = seguente(S.cur); j < 0 ? go("fine") : apri(j, false); } break;
    case "pausa": pause(); break;
    case "tempo": { const p = $("#tempo-pannello"); if (!p) break; p.hidden = !p.hidden; t.setAttribute("aria-expanded", String(!p.hidden)); adattaPrima(); break; }
    case "riprendi-blocco": audio(); start(); break;
    case "ricomincia": S.group[b.id] = 0; S.giroPos[b.id] = 0; salva(); audio(); start(); break;
    case "fatto": S.done[b.id] = true; salva(); diario(); if (st.LIB_SEL){ render(); annuncia("Fatto"); } else avanti(); break;
    case "segna": S.done[t.dataset.id] = !S.done[t.dataset.id]; salva(); diario(); render(); break;
    case "guida": { const v = cambiaGuida(b); t.setAttribute("aria-pressed", String(v)); annuncia(v ? "Le note si accendono a tempo" : "Le note non si accendono: restano posizione e dita"); break; }
    case "phase": { const i = +t.dataset.i, f = fasiOf(b)[i]; if (!f) break; if (countOf(b, i) >= targetOf(b, f)) repsOf(b)[i] = 0; S.ph[b.id] = i; R.ended = false; salva();
      if (R.phase !== i){ R.phase = i; onPhaseChange(false); } render(); annuncia("Fase: " + (f.nome || i + 1)); break; }
    case "scton": case "scott": { if (!isScale(b)) break; if (R.running) pause(); metroStop();
      const cur = scSel(b); S.scala[sk(b)] = act === "scton" ? {ton: t.dataset.v, ott: cur.ott} : {ton: cur.ton, ott: +t.dataset.v === 1 ? 1 : 2};
      S.rep[b.id] = []; S.ph[b.id] = 0; S.group[b.id] = 0; R.ended = false; R.phase = 0; salva(); render();
      { const now = scSel(b); annuncia(`${tonNome(now.ton)}, ${now.ott === 1 ? "una ottava" : "due ottave"}`); const d = $(".scelta-scala"); if (d) d.open = true; } break; }
    case "grp": { const F = curFig(); S.group[b.id] = (groupOf(b, F) + (+t.dataset.d) + F.groups.length) % F.groups.length; salva(); render(); break; }
    case "bpm": case "bpmset": S.bpm[sk(b)] = Math.max(30, Math.min(176, act === "bpm" ? bpmOf(b) + (+t.dataset.d) : (+t.dataset.v || 60)));
      { const v = $("#bpmv"); if (v) v.textContent = S.bpm[sk(b)]; $$("#passi [data-act=bpmset]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.v === S.bpm[sk(b)]))); } aggiornaMisure(b); salva(); break;
    case "metro": freeMetro(!(R.metro && R.metro.free)); break;
    case "valore": S.vsel[sk(b)] = +t.dataset.v; t.parentNode.querySelectorAll("[data-act=valore]").forEach(x => x.setAttribute("aria-pressed", String(x === t))); aggiornaMisure(b); salva(); break;
    case "snd": { const k = t.dataset.k; S.snd[k] = !S.snd[k]; $$(`[data-act="snd"][data-k="${k}"]`).forEach(x => x.setAttribute("aria-pressed", String(S.snd[k]))); salva(); break; }
    case "prova": prova(); break;
    case "fila": if (t.dataset.v === "1"){ S.fila[b.id] = (S.fila[b.id] || 0) + 1; S.best[b.id] = Math.max(S.best[b.id] || 0, S.fila[b.id]); } else S.fila[b.id] = 0; salva(); { const f = $("#fila"); if (f) f.replaceWith(filaEl(b)); } break;
    case "gview": S.gview[b.id] = t.dataset.v; salva(); render(); break;
    case "mostra": { const q = qz(b.id); q.rev = true; quizTime(b, q); const a = audio(); if (a) chord(triade(b.widget.ton, q.queue[0]).map(x => x.m), a.currentTime + 0.05); salva(); render(); break; }
    case "tri": { const a = audio(); if (a) chord(triade(b.widget.ton, +t.dataset.i).map(x => x.m), a.currentTime + 0.05); break; }
    case "quiz": { const q = qz(b.id), i = q.queue[0]; quizTime(b, q);
      if (t.dataset.v === "1"){ q.queue.shift(); q.done.push(i); }
      else { q.err[i] = (q.err[i] || 0) + 1; const e = S.qerr[b.id] || (S.qerr[b.id] = [0,0,0,0,0,0,0]); e[i]++; q.queue.push(q.queue.shift()); }
      q.rev = false;
      if (!q.queue.length){ const pi = phaseNow(b); repsOf(b)[pi] = countOf(b, pi) + 1; newRound(q); salva(); if (blockComplete(b)){ blockEnded(); break; } }
      salva(); render(); break; }
    case "ancora": { const q = qz(b.id); newRound(q); S.rep[b.id] = []; R.ended = false; salva(); render(); break; }
    case "undo": { let i = phaseNow(b); const r = repsOf(b);
      if (!(r[i] > 0)){ let j = i - 1; while (j >= 0 && !(r[j] > 0)) j--; if (j < 0) break; i = j; }
      r[i]--; const eraFinito = R.ended; R.ended = false; if (eraFinito) S.done[b.id] = false; salva();
      if (phaseNow(b) !== i){ S.ph[b.id] = i; R.phase = i; onPhaseChange(false); }
      render(); if (eraFinito) diario(); annuncia("Tolta l'ultima volta"); break; }
    case "sus": playSus(t.dataset.k); break;
    case "gusto": S.gusto[t.dataset.id] = t.dataset.v; t.parentNode.querySelectorAll("[data-act=gusto]").forEach(x => x.setAttribute("aria-pressed", String(x === t))); salva(); break;
    case "rate": { const nt = $("#nota"); if (nt) S.nota = nt.value; S.val[t.dataset.id] = t.dataset.v; salva(); diario(); render();
      const f = $(`[data-act=rate][data-id="${t.dataset.id}"][data-v="${t.dataset.v}"]`); if (f) f.focus(); break; }
    case "perclaude": { diario(); const {txt, last} = testoPerClaude(); copia(txt, t, "#pctext", () => segnaCopiato(last)); break; }
    case "copia": copia(st.PLAN.messaggio, t, "#msgtext"); break;
    case "tema": cambiaTema(t.dataset.valore); break;
    case "copia-dati": {
      const blob = new Blob([JSON.stringify(copiaDeiDati(), null, 2)], {type: "application/json"}), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `leggio-dati-${oggi()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      const s = $("#stato-dati"); if (s) s.textContent = `Copia salvata nei download: leggio-dati-${oggi()}.json.`; break; }
    case "reset": { azzerato = JSON.stringify(S); fermaConto(); pause(); st.S = carry(S); salvaSubito(); componi(); normalizza(true); render();
      const s = $("#stato-azzera"); if (s){ s.replaceChildren("La sessione di oggi è azzerata. ", azione("Annulla", "annulla-reset", "quieta")); const d = s.closest("details"); if (d) d.open = true; } break; }
    case "annulla-reset": if (azzerato){ st.S = JSON.parse(azzerato); azzerato = null; salvaSubito(); componi(); normalizza(true); render();
      const s = $("#stato-azzera"); if (s){ s.textContent = "Ripristinata la sessione di oggi."; const d = s.closest("details"); if (d) d.open = true; } } break;
    case "riprova": riprova(); break;
  }
}
/* Il secondo tocco di un doppio tocco cade nello stesso punto, dove ora può esserci un altro comando: «Fatto» del blocco dopo,
   un voto della fine, la risposta di una domanda, «Riprendi» appena messa la pausa. Per mezzo secondo, nello stesso punto, vale
   solo lo stesso comando sulla stessa schermata: così «›», «+» e i tasti della tastiera si ripetono in fretta come prima.
   Vale per il dito e per il mouse (detail > 0); i comandi dati dalla tastiera non hanno un punto e passano sempre. */
const DOPPIO_MS = 500, DOPPIO_PX = 40;
let ultimoTocco = null;
const schermata = () => `${R.modo}|${st.S.cur}|${st.LIB_SEL ? st.LIB_SEL.id : ""}`;
const comandoDi = el => { const c = el && el.closest ? el.closest("[data-act], a[href], summary") : null; return c ? `${c.tagName}|${c.getAttribute("href") || ""}|${JSON.stringify(c.dataset)}` : ""; };
document.addEventListener("click", ev => {
  if (!(ev.detail > 0)){ tocco(ev); return; }
  const u = ultimoTocco, ora = performance.now(), cmd = comandoDi(ev.target);
  if (u && ora - u.t < DOPPIO_MS && Math.hypot(ev.clientX - u.x, ev.clientY - u.y) < DOPPIO_PX && (u.schermata !== schermata() || u.cmd !== cmd)){
    ev.preventDefault(); ev.stopPropagation(); return; }
  const prima = schermata();
  tocco(ev);
  ultimoTocco = {t: ora, x: ev.clientX, y: ev.clientY, schermata: prima, cmd};
});
document.addEventListener("change", ev => { const t = ev.target; if (t && t.dataset && t.dataset.act === "chiarita") segnaChiarita(t.dataset.k, t.checked); });
let notaT = null;
document.addEventListener("input", ev => { if (ev.target && ev.target.id === "nota"){ st.S.nota = ev.target.value; salva(); clearTimeout(notaT); notaT = setTimeout(diario, 900); } });

/* Tastiera e pedali: al leggio ogni tasto del pedale mette in pausa; in pausa e prima del blocco fa il bottone principale.
   I pedali per girare pagina mandano di solito pagina giù e su, o le frecce. */
const PEDALE = new Set([" ", "Enter", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "MediaPlayPause"]);
document.addEventListener("keydown", ev => {
  const tg = (ev.target && ev.target.tagName) || "";
  if (/^(TEXTAREA|INPUT|SELECT)$/.test(tg) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.key === "Escape" && R.modo === "prima" && R.conto){ aspetta(); return; }
  if (!PEDALE.has(ev.key) || !st.PLAN) return;
  const comando = /^(BUTTON|A|SUMMARY)$/.test(tg) && (ev.key === " " || ev.key === "Enter"); // sul comando col fuoco, spazio e Invio fanno il suo lavoro
  const b = curBlock();
  if (R.modo === "leggio"){ ev.preventDefault(); pause(); return; }
  if (comando || ev.key === "ArrowUp" || ev.key === "ArrowDown") return; // in pausa le frecce su e giù scorrono la pagina
  if (R.modo === "pausa" && b && hasBeat(b)){ ev.preventDefault(); audio(); start(); }
  else if (R.modo === "prima" && b && hasBeat(b)){ ev.preventDefault(); if (R.conto){ fermaConto(); audio(); start(); } else contoAllaRovescia(); }
});
largo.addEventListener("change", render);
let rid = null;
window.addEventListener("resize", () => { clearTimeout(rid); rid = setTimeout(() => { if (R.modo === "leggio") adattaLeggio(); else adattaPrima(); }, 150); });
document.addEventListener("toggle", () => { if (R.modo === "prima" || R.modo === "oggi") adattaPrima(); }, true); // aperta la scelta della scala: il conto resta in vista

/* ---------- Un'altra pagina (la vecchia app) ha scritto la giornata: si rilegge ---------- */
function rileggi(){ if (R.running || R.conto || !cambiataAltrove()) return; caricaStato(); st.DIARIO = leggiDiario(); componi(); normalizza(true); render(); }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden"){ if (R.conto) aspetta(); return; }
  rileggi(); // prima la giornata: un'altra pagina può averla scritta mentre questa era nascosta, anche senza l'evento «storage»
  if (!st.PLAN) riprova(); // poi la sessione, se manca ancora
});
window.addEventListener("online", () => { if (!st.PLAN) riprova(); });
window.addEventListener("storage", e => { if (e.key === LS) rileggi(); });
window.addEventListener("pagehide", () => { salvaSubito(); scriviDoveEri({visto: new Date().toISOString(), giorno: st.S.day, vista: R.modo, blocco: st.S.cur}); });

/* ---------- Apertura ---------- */
caricaStato();
pianoDallaCache();
st.DIARIO = leggiDiario();
componi(); // il modo si sceglie qui la prima volta, prima di ogni scrittura (percorso.js)
normalizza();
/* Gli indirizzi #home, #oggi, #percorso, #esercizi (li usa il quaderno), #lezione e #altro aprono quella pagina, come nella 2.9.3. */
const INDIRIZZI = new Set(["home", "oggi", "percorso", "esercizi", "lezione", "altro"]);
{
  const H = location.hash.slice(1);
  if (INDIRIZZI.has(H)){ const S = st.S; S.view = H === "esercizi" ? "esercizi" : "oggi"; if (S.lib && typeof S.curOggi === "number") S.cur = S.curOggi; S.lib = null; st.LIB_SEL = null;
    try { history.replaceState(null, "", location.pathname); } catch(e){} normalizza(); if (H !== "esercizi" && (st.PLAN || senzaSessione(H))) R.modo = H; }
}
window.addEventListener("hashchange", () => { // gli stessi indirizzi scritti a pagina aperta
  const H = location.hash.slice(1); if (!INDIRIZZI.has(H)) return;
  try { history.replaceState(null, "", location.pathname); } catch(e){}
  R.dopo = null; if (st.LIB_SEL) chiudiEsercizio(); go(H);
});
{ // «dov'eri»: si dice una volta, alla riapertura, se oggi c'è già qualcosa di fatto
  const d = leggiDoveEri(), b = st.PLAN && (BLOCCO.has(R.modo) || R.modo === "home" || R.modo === "oggi" || R.modo === "fine") ? curBlock() : null, S = st.S;
  const fatto = Object.values(S.done || {}).some(Boolean) || Object.values(S.rep || {}).some(r => (r || []).some(x => x > 0));
  if (st.PLAN && b && fatto && !((R.modo === "home" || R.modo === "oggi") && tuttiFatti())){
    const quando = d.giorno === S.day && d.visto ? ` alle ${new Date(d.visto).toLocaleTimeString("it-IT", {hour: "2-digit", minute: "2-digit"})}` : "";
    R.ripresa = st.LIB_SEL ? `Eri qui${quando}: l'esercizio «${b.titolo}».` : R.modo === "home" || R.modo === "oggi" ? `Dov'eri${quando}: blocco ${romano(numero(b))}, «${b.titolo}».` : `Eri qui${quando}: blocco ${romano(numero(b))}, «${b.titolo}».`;
  }
}
render();
if (!st.PLAN) riprova(); // la prima volta la sessione arriva dalla rete
else { inArrivo = true; aggiornaPiano().then(({cambiato}) => { inArrivo = false; if (cambiato) componi(); if (R.running || R.conto) return; if (cambiato || st.PLAN_ERR){ normalizza(true); render(); } }); }
if ("serviceWorker" in navigator && (/\.github\.io$/.test(location.hostname) || ["localhost", "127.0.0.1"].includes(location.hostname))){
  // il secondo è quello della radice: tiene per l'uso senza rete le tre pagine dei vecchi indirizzi, che portano qui (../sw.js)
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); navigator.serviceWorker.register("../sw.js").catch(() => {}); });
}
