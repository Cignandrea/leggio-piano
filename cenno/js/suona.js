/* suona.js — la pagina «Suona», a tutto schermo e senza barra: dalla scheda (o dal conto) al leggio, alla pausa, a «Com'è andata?»,
   all'esercizio dopo, fino alla corona. Una pagina sola per la storia del browser: il tasto Indietro la chiude da qualunque punto,
   e chiudere non perde niente (la Home dice «Eri a metà» e riparte da lì).
   Una seduta va avanti quasi da sola: finito un esercizio si risponde, si vede che cosa cambia, e il prossimo parte dopo dieci
   secondi; uno mai suonato aspetta «Inizia». Le mani lasciano i tasti solo per la pausa e per la risposta. */
import { st, R } from "./stato.js";
import { blocks, curBlock, blockComplete, phaseNow, fasiOf, countOf, targetOf, hasBeat, repsOf } from "./blocchi.js";
import { salva } from "./dati.js";
import { ui, start, pause, metroStop, freeMetro, wake } from "./motore.js";
import { audio } from "./suono.js";
import { $, h, metti, azione, passi, annuncia, maiuscola } from "./dom.js";
import { curva, nome, componi, comincia, finisci, daSuonare, segna, voce, punto, aChePunto } from "./piano.js";
import { dopoDi, nuovo } from "./flusso.js";
import { vistaScheda, vistaConto, avviaConto, fermaConto, iniziato, nelTesto } from "./prima.js";
import { vistaLeggio, adattaLeggio, aggiornaLeggio, aggiornaConta, attaccoLeggio, colpo, contaTesto } from "./leggio.js";
import { vistaPausa } from "./pausa.js";
import { vistaMano, durata } from "./blocco.js";
import { vistaEsito, vistaRisposta, vistaFine } from "./esito.js";
import { battito, metroLibero } from "./palco.js";
import { scriviDiario } from "./diario.js";
import { smontaTutti } from "./schemi.js";
import { apri, disegnaSotto } from "./pagine.js";

const pagina = () => $("#suona > .c-pagina");
const base = b => b._lib || b.id;                              // l'id con cui lo conoscono la regola e il diario
let finita = null;                                            // la seduta appena finita, per la schermata della fine

/* ---------- Disegno ---------- */
/* Dove sei nella seduta: niente passi per un esercizio aperto da solo. */
function posto(){
  if (st.SOLO || st.FILA.length < 2 || !st.S.coda) return null;
  return {n: st.S.cur + 1, di: st.FILA.length, fatto: i => { const x = st.FILA[i]; return !!(st.S.done[x.id] || st.S.saltati[x.id]); }};
}
const perche = b => { const x = !st.SOLO && st.FILA[st.S.cur]; if (x) return maiuscola(x.perche); const e = punto(base(b)); return e && voce(e.id).tipo === "compito" ? maiuscola(aChePunto(e)) : null; };
function testa(P){ return h("header", {class: "s-testa"}, azione("Chiudi", "chiudi", "quieta"), P ? [passi(P.n, P.di, P.fatto), h("p", {class: "t-nota"}, `${P.n} di ${P.di}`)] : null); }
const titolo = (b, cls, ...sotto) => h("div", {class: "s-titolo"}, h("h1", {class: cls, id: "titolo", tabindex: "-1"}, nome(b)), sotto);
function sottoTitolo(b){
  if (R.modo === "conto") return null;
  if (R.modo === "pausa"){ const F = fasiOf(b), i = phaseNow(b), c = contaTesto(b); return h("p", {class: "t-corpo"}, "In pausa" + (F.length > 1 || c ? ": " : "") + [F.length > 1 ? nelTesto(F[i], i) : null, c].filter(Boolean).join(", ")); }
  const p = perche(b);
  return [b.scopo ? h("p", {class: "t-corpo"}, curva(b.scopo)) : null, h("p", {class: "t-nota"}, p ? `${p}, ` : "", durata(b))];
}
export function disegna(){
  if (!R.modo) return;
  smontaTutti(); // gli Schemi aperti nella schermata di prima si fermano (suoni compresi)
  const p = pagina(), b = curBlock(), P = posto(), solo = !!st.SOLO;
  p.dataset.modo = R.modo; p.removeAttribute("data-stretto"); p.style.removeProperty("--l-zoom");
  switch (R.modo){
    case "scheda": metti(p, testa(P), titolo(b, "t-titolo", sottoTitolo(b)), vistaScheda(b, solo)); break;
    case "mano": metti(p, testa(P), titolo(b, "t-titolo", sottoTitolo(b)), vistaMano(b, !!st.S.done[b.id], solo)); break;
    case "pausa": metti(p, testa(P), titolo(b, "t-titolo", sottoTitolo(b)), vistaPausa(b)); break;
    case "conto": metti(p, testa(P), titolo(b, "l-titolo"), vistaConto(b)); break;
    case "leggio": metti(p, vistaLeggio(b, P)); break;
    case "esito": metti(p, testa(P), vistaEsito(b, solo)); break;
    case "risposta": metti(p, testa(P), vistaRisposta(R.risposta, avanti())); break;
    case "fine": metti(p, testa(null), vistaFine(finita)); break;
  }
  if (R.modo === "leggio") adattaLeggio();
}
/* Cambia schermata dentro la pagina. finito: l'esercizio è finito, anche se qualche fase è stata saltata. */
function vai(modo, o = {}){
  fermaConto();
  const suonava = R.running; R.modo = modo; if (suonava) pause(); metroStop(); freeMetro(false);
  if (typeof o.i === "number") st.S.cur = o.i;
  const b = curBlock(); R.ended = !!o.finito || blockComplete(b); R.phase = b ? phaseNow(b) : -1; R.step = -1; R.colpo = null;
  salva(); disegna();
  $("#suona").scrollTop = 0;
  if (o.apre) return;                                        // l'entrata la fa la pagina che si apre
  const t = $("#titolo") || $("#fase"); if (t) t.focus({preventScroll: true});
  // una schermata nuova del percorso arriva in fila; tornare alla scheda o in pausa no: sei già lì
  if (["esito", "risposta", "fine"].includes(modo) || o.nuova) Cenno.entra([...pagina().children].slice(1));
  const c = pagina().querySelector(".s-centro .f-corona"); if (c) Cenno.conferma(c);
}

/* ---------- Aprire ---------- */
function schermata(b, diretto){ return !hasBeat(b) ? "mano" : iniziato(b) && !blockComplete(b) ? "pausa" : diretto && !nuovo(b) ? "conto" : "scheda"; }
/* Apre l'esercizio i della seduta (o quello da solo). da: ciò che hai toccato; diretto: parte il conto, se non è nuovo. */
function mostra(i, da, diretto, tocco){
  st.S.cur = i; const b = curBlock(), modo = schermata(b, diretto), apre = !R.modo;
  vai(modo, {i, apre, nuova: true});
  if (apre) apri("suona", da, {disegna: false, porta: portaDi(da)}).then(() => { if (R.modo) disegnaSotto(); });
  if (modo === "conto"){ audio(); wake(); avviaConto(() => { if (R.modo === "conto") start(); }, tocco); }
}
/* Dalla Home la scena intera diventa la pagina: chiudendosi, torna lì. */
const portaDi = da => da && da.id === "scena" ? "#scena" : "";
/* Comincia la seduta, o riprende da dov'eri; i: da un esercizio scelto nell'elenco. */
export function suonaSeduta(da, i){
  st.SOLO = null; comincia();
  if (i == null){ const D = daSuonare(), x = D.find(y => iniziato(y.b)) || D[0]; if (!x) return; i = st.FILA.indexOf(x); mostra(i, da, true, true); }
  else { delete st.S.saltati[st.FILA[i].id]; mostra(i, da, false); }
}
/* Un esercizio da solo, da Compiti, Esercizi o una tappa: si apre sulla scheda. */
export function suonaSolo(b, da){ st.SOLO = b; mostra(0, da, false); }

/* ---------- Andare avanti ---------- */
/* Che cosa viene dopo la risposta. */
function avanti(){
  if (st.SOLO) return {testo: "Fatto", act: "chiudi"};
  return {testo: `Poi: ${nome(blocks()[dopoDi(st.S.cur)])}`, act: "prossimo"}; // dopo l'ultimo si va dritti alla fine
}
export function prossimo(){
  const j = dopoDi(st.S.cur); if (j >= 0){ mostra(j, null, true); return; }
  finita = {coda: st.S.coda}; const cur = st.S.cur; finisci(); st.S.cur = cur; scriviDiario(); vai("fine"); disegnaSotto();
}
export function rispondi(v){
  const b = curBlock(), id = base(b), era = voce(id), S = st.S;
  S.done[b.id] = true; delete S.saltati[b.id];
  const compito = era && (punto(id) || {}).tipo === "compito";
  R.risposta = Object.assign(segna(id, v), {esito: v}); R.risposta.compito = compito || R.risposta.e.tipo === "compito";
  componi(); scriviDiario(); disegnaSotto();
  if (!st.SOLO && dopoDi(S.cur) < 0) prossimo(); else vai("risposta", {finito: true});
  annuncia(R.risposta.frase);
}
/* Senza risposta: un esercizio finito resta segnato come suonato, uno lasciato prima torna domani. */
export function salta(){
  const b = curBlock(), S = st.S;
  if (!S.done[b.id] && !st.SOLO) S.saltati[b.id] = true;
  scriviDiario(); componi();
  if (st.SOLO) return true;
  prossimo(); return false;
}
export const chiediEsito = () => { const b = curBlock(); if (blockComplete(b) || !hasBeat(b)) st.S.done[b.id] = true; salva(); vai("esito", {finito: true}); };
/* Il conto: dopo «Inizia» (tocco: il telefono è ancora in mano) o dal pedale. */
export function conto(tocco){ audio(); wake(); vai("conto"); avviaConto(() => { if (R.modo === "conto") start(); }, tocco); }
/* «Ferma il conto»: si torna alla scheda, con «Inizia» in basso. */
export function aspetta(){ if (R.modo !== "conto") return; vai("scheda"); annuncia("Conto fermato"); $(".s-piede .c-azione")?.focus({preventScroll: true}); }

/* ---------- La pagina si chiude ---------- */
export function chiusa(){
  fermaConto(); if (R.running){ R.modo = null; pause(); } metroStop(); freeMetro(false); smontaTutti();
  R.modo = null; R.risposta = null; st.SOLO = null; finita = null;
  scriviDiario(); componi(); salva(); pagina().replaceChildren();
}

/* ---------- I ganci del motore ---------- */
/* Il motore dice quando parte o si ferma: la schermata segue (si suona → al leggio; ci si ferma → in pausa). */
function sincronizza(){
  if (R.running && ["scheda", "conto", "pausa"].includes(R.modo)){ fermaConto(); R.modo = "leggio"; disegna(); $("#suona").scrollTop = 0; }
  else if (!R.running && R.modo === "leggio"){ R.modo = "pausa"; disegna(); $("#titolo")?.focus({preventScroll: true}); }
}
Object.assign(ui, {
  kb: aggiornaLeggio, giro: aggiornaLeggio, barra: sincronizza, palco(){ if (R.modo === "leggio") disegna(); }, blocco: disegna, conta: aggiornaConta,
  annuncia, attacco: attaccoLeggio, battito, metroLibero, colpo, bloccoFinito: chiediEsito,
});
export const togliUltima = () => { const b = curBlock(), r = repsOf(b); let i = phaseNow(b);
  if (!(r[i] > 0)){ let j = i - 1; while (j >= 0 && !(r[j] > 0)) j--; if (j < 0) return; i = j; }
  r[i]--; st.S.ph[b.id] = i; R.phase = i; R.ended = false; st.S.done[b.id] = false; salva(); };
export const cambiaFase = i => { const b = curBlock(), f = fasiOf(b)[i]; if (!f) return; if (countOf(b, i) >= targetOf(b, f)) repsOf(b)[i] = 0; st.S.ph[b.id] = i; st.S.group[b.id] = 0; st.S.giroPos[b.id] = 0; R.phase = i; R.ended = false; salva(); };
export const misura = () => { if (R.modo === "leggio") adattaLeggio(); };
