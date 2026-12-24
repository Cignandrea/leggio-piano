/* app.js — il Leggio con Cenno (prova 4.0). Tre motivi per aprirlo: suonare, sapere che cosa ha chiesto il maestro, capire.
   Qui: l'apertura, i tocchi (ogni comando ha un data-act), la tastiera e i pedali, gli aggiornamenti dalla rete.
   Chi disegna che cosa: casa.js la Home, compiti.js, esercizi.js, impostazioni.js le altre pagine, suona.js tutto ciò che si vede
   mentre si suona. pagine.js apre, chiude e ridisegna (e dice da dove viene la storia del browser). piano.js e regola.js decidono
   la seduta. */
import { st, R } from "./stato.js";
import { LS, caricaStato, salva, salvaSubito, pianoDallaCache, aggiornaPiano, leggiDiario, cambiataAltrove, testoPerClaude, segnaCopiato,
  copiaDeiDati, leggiStato, scriviStato, oggi, VERSIONE } from "./dati.js";
import { curBlock, curFig, groupOf, hasBeat, bpmOf, scSel, sk, qz, newRound, quizTime, phaseNow, repsOf, countOf, blockComplete } from "./blocchi.js";
import { start, pause, freeMetro, metroStop, onPhaseChange, blockEnded } from "./motore.js";
import { audio, chord, tone, prova, suStatoSuono } from "./suono.js";
import { triade, tonNome } from "./teoria.js";
import { $, $$, metti, annuncia } from "./dom.js";
import { tastoDa } from "./tastiera.js";
import { playSus, aggiornaTempoDetto } from "./palco.js";
import { cambiaGuida } from "./flusso.js";
import { modo as quale, cambiaModo, vaiAllaTappa, accolto, esercizio, tappaN, tappaDiAdesso, inPercorso, conQuaderno, daAccogliere, entraLezioni } from "./percorso.js";
import { iconaCompiti } from "./figure.js";
import { componi, daSuonare, finisci, voce, curva } from "./piano.js";
import { scriviDiario } from "./diario.js";
import { vistaHome, cambiaHome, vistaSeduta, aggiornaScena, aggiornaSeduta, suonaScena, foglioRegola } from "./casa.js";
import { vistaCompiti, testoDomande, contaDomande } from "./compiti.js";
import { vistaEsercizi, vistaGruppo, vistaPercorso, vistaTappa, scegliGruppo, scegliTappa } from "./esercizi.js";
import { vistaImpostazioni, spiegaModo } from "./impostazioni.js";
import { vista, affiora, apri, chiudi, aperta, inCima, aggiorna, disegna, disegnaSotto, vaiAllaParte } from "./pagine.js";
import { foglioUso } from "./ospite.js";
import { bilancio, rigaFine } from "./esito.js";
import { comandiZero } from "./zero-viste.js";
import { esercizioIdea } from "./zero.js";
import * as SU from "./suona.js";
document.documentElement.dataset.versione = VERSIONE; // la versione caricata, leggibile anche dalle prove

vista("home", vistaHome); vista("seduta", vistaSeduta); vista("compiti", vistaCompiti); vista("esercizi", vistaEsercizi);
vista("gruppo", vistaGruppo); vista("percorso", vistaPercorso); vista("tappa", vistaTappa); vista("impostazioni", vistaImpostazioni);
document.addEventListener("pagina-chiusa", e => { if (e.detail === "suona"){ SU.chiusa(); if (st.S.day !== oggi()) rileggi(); else aggiorna(); const b = $(`#${inCima() === "home" ? "scena" : inCima()} [data-act=inizia]`); if (inCima() === "home" && b) b.focus({preventScroll: true}); } });

/* La barra: le parti dell'app. Col percorso «Compiti» diventa «Tappa»; il quaderno c'è solo se si può aprire. */
function barra(){
  $("#barra [data-parte=compiti] span").textContent = inPercorso() ? "Tappa" : "Compiti";
  $("#barra [data-quaderno]").hidden = !conQuaderno();
  $("#barra").hidden = daAccogliere() && !conQuaderno(); // al benvenuto c'è una cosa sola da fare
}

/* ---------- Gli esercizi dalla rete ----------
   Se mancano (la prima apertura senza rete) si riprova con «Riprova», quando la rete torna e quando si torna sulla pagina. */
let inArrivo = false;
function riprova(){
  if (inArrivo) return; inArrivo = true;
  const aspetta = !st.PLAN, t = aspetta ? setTimeout(() => { R.carica = true; aggiorna("home"); }, 300) : 0; // sotto i 300 ms non si mostra niente
  aggiornaPiano().then(() => { inArrivo = false; clearTimeout(t); R.carica = false; if (R.modo) return; componi(); ridisegna(); });
}
/* Tutto ciò che si vede, sul posto: la Home sotto e la pagina in cima. */
function ridisegna(){ barra(); if (inCima() !== "home") disegna("home"); aggiorna(); }

/* ---------- Tocchi ---------- */
function copia(testo, bottone, fatto){
  const dopo = t => { Cenno.fatto(t); if (fatto) fatto(); }, seleziona = () => { const box = $("#copia-testo"); if (!box){ Cenno.fatto("Qui la copia non è permessa"); return; }
    box.textContent = testo; box.hidden = false; const r = document.createRange(), s = getSelection(); r.selectNodeContents(box); s.removeAllRanges(); s.addRange(r); Cenno.fatto("Il testo è selezionato: copialo da lì"); };
  try { navigator.clipboard.writeText(testo).then(() => dopo(bottone), seleziona); } catch(e){ seleziona(); }
}
const riscrivi = () => { salva(); SU.disegna(); if (!Cenno.ridotto()) $$("#palco .strumento>*+*").forEach(x => x.animate([{opacity: 0}, {opacity: 1}], {duration: 170})); };
/* Dopo un cambio nella pagina «Suona» che non cambia schermata: si ridisegna sul posto. */
const sulPosto = () => { salva(); aggiornaSuona(); };
function aggiornaSuona(){ const p = $("#suona > .c-pagina"), y = $("#suona").scrollTop, a = document.activeElement, chi = a && a.dataset.act ? [a.dataset.act, a.dataset.v, a.dataset.i, a.value] : null;
  const nomeDi = d => d.querySelector("summary").textContent.replace(/\d.*$/, "").slice(0, 8), aperti = new Set($$("details[open]", p).map(nomeDi));
  Cenno.aggiorna(p, () => { SU.disegna(); $$("details", p).forEach(d => { if (aperti.has(nomeDi(d))) d.open = true; }); }); $("#suona").scrollTop = y;
  if (chi) $$(`[data-act="${chi[0]}"]`, p).find(x => x.dataset.v === chi[1] && x.dataset.i === chi[2] && x.value === chi[3])?.focus({preventScroll: true}); }

const COMANDI = {
  /* andare in giro */
  parte: (t, da) => { vaiAllaParte(t.dataset.parte, da); },
  indietro: () => chiudi(),
  impostazioni: (t, da) => apri("impostazioni", da),
  seduta: (t, da) => apri("seduta", da),
  pagina: (t, da) => { if (t.dataset.id === "gruppo") scegliGruppo(t.dataset.v); if (t.dataset.id === "tappa") scegliTappa(+t.dataset.n); apri(t.dataset.id, da); },
  ...comandiZero,
  "idea-apri": (t, da) => { const b = esercizioIdea(+t.dataset.i); if (b) SU.suonaSolo(b, da); },
  "alle-domande": () => { const x = $("#domande-conto"), s = x.closest(".c-scheda"); s.scrollIntoView({block: "start", behavior: Cenno.ridotto() ? "auto" : "smooth"}); x.focus({preventScroll: true}); },
  chi: () => foglioRegola(),
  "chiudi-foglio": () => Cenno.chiudiFoglio($("#foglio")),
  riprova,
  /* suonare */
  inizia: (t, da) => SU.suonaSeduta(inCima() === "home" ? $("#scena") : da),
  apri: (t, da) => SU.suonaSeduta(da, +t.dataset.i),
  compito: (t, da) => { const v = voce(t.dataset.id); if (v) SU.suonaSolo(v.b, da); },
  lib: (t, da) => { const e = esercizio(t.dataset.id); if (e) SU.suonaSolo(Object.assign(e, {id: "lib:" + e.id, _lib: e.id}), da); },
  "inizia-conto": () => SU.conto(true),
  "inizia-ora": () => { audio(); start(); },
  aspetta: () => SU.aspetta(),
  pausa: () => pause(),
  riprendi: () => { audio(); start(); },
  ricomincia: () => { const S = st.S, b = curBlock(); S.group[b.id] = 0; S.giroPos[b.id] = 0; salva(); audio(); start(); },
  fatto: () => SU.chiediEsito(),
  "finisci-qui": () => SU.chiediEsito(),
  esito: t => SU.rispondi(t.dataset.v),
  "esito-dopo": t => { const id = t.parentElement.dataset.id; SU.rispondiDopo(id, t.value); Cenno.aggiorna(t.closest(".c-elenco"), () => t.closest(".c-voce").replaceWith(rigaFine(id))); metti($("#bilancio"), bilancio()); },
  salta: () => { if (SU.salta()) chiudi("suona"); },
  prossimo: () => SU.prossimo(),
  chiudi: () => chiudi("suona"),
  phase: t => { SU.cambiaFase(+t.dataset.i); if (R.modo === "pausa"){ SU.disegna(); $("#titolo")?.focus({preventScroll: true}); } else aggiornaSuona(); annuncia("Fase: " + (t.textContent || "")); },
  undo: () => { SU.togliUltima(); sulPosto(); scriviDiario(); annuncia("Tolta l'ultima volta"); },
  grp: t => { const F = curFig(), S = st.S, b = curBlock(); S.group[b.id] = (groupOf(b, F) + (+t.dataset.d) + F.groups.length) % F.groups.length; sulPosto(); },
  guida: () => { cambiaGuida(curBlock()); },
  /* la scala, il tempo, il suono */
  scton: t => scala({ton: t.dataset.v}), scott: t => scala({ott: +t.value}),
  bpm: t => tempo(bpmOf(curBlock()) + (+t.dataset.d)), bpmset: t => tempo(+t.dataset.v),
  valore: t => { st.S.vsel[sk(curBlock())] = +t.value; salva(); },
  metro: () => freeMetro(!(R.metro && R.metro.free)),
  snd: t => { const k = t.dataset.k; st.S.snd[k] = !st.S.snd[k]; salva(); },
  prova,
  /* gli strumenti degli esercizi da leggere */
  sus: t => playSus(t.dataset.k),
  gusto: t => { st.S.gusto[t.parentElement.dataset.id] = t.value; salva(); },
  gview: t => { st.S.gview[curBlock().id] = t.value; riscrivi(); },
  mostra: () => { const b = curBlock(), q = qz(b.id); q.rev = true; quizTime(b, q); suonaTriade(b, q.queue[0]); riscrivi(); },
  tri: t => suonaTriade(curBlock(), +t.dataset.i),
  quiz: t => { const S = st.S, b = curBlock(), q = qz(b.id), i = q.queue[0]; quizTime(b, q);
    if (t.dataset.v === "1"){ q.queue.shift(); q.done.push(i); } else { q.err[i] = (q.err[i] || 0) + 1; (S.qerr[b.id] || (S.qerr[b.id] = [0, 0, 0, 0, 0, 0, 0]))[i]++; q.queue.push(q.queue.shift()); }
    q.rev = false; if (!q.queue.length){ const pi = phaseNow(b); repsOf(b)[pi] = countOf(b, pi) + 1; newRound(q); salva(); if (blockComplete(b)){ blockEnded(); return; } }
    riscrivi(); },
  "ancora-quiz": () => { const b = curBlock(); newRound(qz(b.id)); st.S.rep[b.id] = []; R.ended = false; riscrivi(); },
  /* la Home e le altre pagine: il dato cambia sul posto */
  min: t => { st.S.min = +t.value; salva(); componi(); aggiornaSeduta(); aggiornaScena(); },
  "copia-domande": () => copia(testoDomande(), "Domande copiate"),
  "copia-messaggio": () => copia(curva(st.PLAN.messaggio), "Messaggio copiato"),
  perclaude: () => { scriviDiario(); const {txt, last} = testoPerClaude(); copia(txt, "Copiato: incollalo a Claude", () => { segnaCopiato(last); aggiorna(); }); },
  /* dal benvenuto: dritti al primo esercizio, con la Home già pronta sotto; o soltanto a guardarsi intorno */
  accogli: () => { accolto(); componi(); barra(); SU.suonaSeduta($("#scena")); },
  guarda: () => { accolto(); componi(); ridisegna(); affiora("home"); $("#home h1").focus({preventScroll: true}); },
  uso: () => foglioUso(),
  modo: t => modo(t.dataset.v || t.value),
  "vai-tappa": t => { const prima = tappaDiAdesso(), n = +t.dataset.n; if (!vaiAllaTappa(n)) return; nuovaSeduta();
    if (aperta("tappa")) chiudi("tappa"); Cenno.fatto(`Sei alla tappa ${n}: ${tappaN(n).titolo}`, () => { vaiAllaTappa(prima); nuovaSeduta(); }); },
  tema: t => { // come Cenno.tema, una dissolvenza sola per tutta la pagina; qui le scelte sono quattro e le tiene tema.js
    const d = document.documentElement; d.classList.add("fermo"); const fai = () => { window.LeggioTema.scegli(t.value); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove("fermo"))); };
    if (!Cenno.ridotto() && document.startViewTransition) document.startViewTransition(fai); else fai(); },
  "copia-dati": () => { const blob = new Blob([JSON.stringify(copiaDeiDati(), null, 2)], {type: "application/json"}), a = document.createElement("a"), nomeFile = `leggio-dati-${oggi()}.json`;
    a.href = URL.createObjectURL(blob); a.download = nomeFile; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); Cenno.fatto(`Salvata nei download: ${nomeFile}`); },
  azzera: () => { const era = JSON.stringify(st.S); nuovaSeduta(); Cenno.fatto("Seduta ricomposta", () => { st.S = JSON.parse(era); salvaSubito(); componi(); scriviDiario(); ridisegna(); }); },
};
/* La seduta di oggi si compone di nuovo: ciò che hai già suonato resta nel diario e conta. */
/* Cambia tutto ciò che c'è nella pagina (un'altra tappa): si ridisegna e affiora, senza far scorrere righe che non c'entrano. */
function nuovaSeduta(){ Object.assign(st.S, {coda: null, finita: false, saltati: {}, cur: 0, rep: {}, ph: {}, group: {}, giroPos: {}}); salvaSubito(); componi(); barra(); if (inCima() !== "home") disegna("home"); disegna(inCima()); affiora(inCima()); }
/* Ogni modo tiene la sua seduta: cambiando, quella lasciata a metà resta dov'era. */
function modo(m){ const S = st.S, era = quale(); if (m === era) return; S.code = Object.assign({}, S.code, {[era]: S.finita ? null : S.coda}); cambiaModo(m);
  S.coda = Array.isArray(S.code[m]) && S.code[m].length ? S.code[m] : null; S.finita = false; S.cur = 0; salva(); componi(); barra();
  if (inCima() === "impostazioni"){ const s = $("#modo-spiega"); if (s) s.textContent = spiegaModo(m); disegna("home"); } else if (inCima() === "home") cambiaHome($("#home")); else { ridisegna(); }
  if (!st.PLAN) riprova(); }
function scala(x){ const S = st.S, b = curBlock(), k = sk(b); if (R.running) pause(); metroStop(); S.scala[k] = Object.assign(scSel(b), x); S.rep[b.id] = []; S.ph[b.id] = 0; S.group[b.id] = 0; R.ended = false; R.phase = 0;
  sulPosto(); const s = scSel(b); annuncia(`${tonNome(s.ton)}, ${s.ott === 1 ? "una ottava" : "due ottave"}`); }
function tempo(v){ const b = curBlock(); st.S.bpm[sk(b)] = Math.max(30, Math.min(176, v || 60)); aggiornaTempoDetto(b); salva(); }
function suonaTriade(b, i){ const a = audio(); if (a) chord(triade(b.widget.ton, i).map(x => x.m), a.currentTime + 0.05); }

function tocco(ev){
  if (R.modo === "leggio"){ ev.preventDefault(); pause(); return; }              // al leggio ogni tocco mette in pausa
  const t = ev.target.closest("[data-act]");
  if (R.modo === "conto" && !t){ if (R.conto && !R.conto.tocco) SU.aspetta(); return; } // dal leggio un tocco dove vuoi ferma il conto
  if (!t) SU.fermaDaSola();                                                          // e ciò che dopo la risposta va avanti da sé
  const kb = ev.target.closest("svg.kb-tocca");
  if (kb){ const m = tastoDa(kb, ev.clientX, ev.clientY), a = m == null ? null : audio(); if (a) tone(m, a.currentTime + 0.02, 1.3); return; }
  if (!t || t.disabled || t.type === "checkbox") return;
  if (["parte", "modo", "inizia", "apri", "compito", "lib", "pagina", "seduta", "indietro"].includes(t.dataset.act)) $(".c-fatto")?.remove(); // il messaggio vale per la pagina in cui è nato
  const f = COMANDI[t.dataset.act]; if (f) f(t, t);
}
/* Il secondo tocco di un doppio tocco cade nello stesso punto, dove ora può esserci un altro comando (una risposta, l'esercizio
   dopo). Per mezzo secondo, nello stesso punto, vale solo lo stesso comando sulla stessa schermata: così «−» e «+» si ripetono in
   fretta. Vale per il dito e per il mouse (detail > 0); i comandi dati dalla tastiera passano sempre. */
const DOPPIO_MS = 500, DOPPIO_PX = 40;
let ultimo = null;
const schermata = () => `${inCima()}|${R.modo}|${st.S.cur}`;
const comandoDi = el => { const c = el && el.closest ? el.closest("[data-act], a[href], summary") : null; return c ? `${c.tagName}|${c.getAttribute("href") || ""}|${JSON.stringify(c.dataset)}` : ""; };
/* Al leggio la pausa scatta quando il dito arriva, non quando si alza: con le mani sui tasti si tocca in fretta, di lato, con due
   dita o col palmo, e di quei tocchi il browser non fa un clic. Il clic che può seguire lo stesso tocco non fa altro: sotto il dito
   adesso ci sono i comandi della pausa. */
let ingoia = false;
document.addEventListener("pointerdown", ev => {
  if (!ev.isPrimary) return;
  ingoia = R.modo === "leggio" && ev.button === 0; if (!ingoia) return;
  ultimo = {t: performance.now(), x: ev.clientX, y: ev.clientY, schermata: "leggio", cmd: ""}; pause();
}, true);
document.addEventListener("click", ev => {
  if (!(ev.detail > 0)){ tocco(ev); return; }
  if (ingoia){ ingoia = false; ev.preventDefault(); ev.stopPropagation(); ultimo.t = performance.now(); return; }
  const u = ultimo, ora = performance.now(), cmd = comandoDi(ev.target);
  if (u && ora - u.t < DOPPIO_MS && Math.hypot(ev.clientX - u.x, ev.clientY - u.y) < DOPPIO_PX && (u.schermata !== schermata() || u.cmd !== cmd)){ ev.preventDefault(); ev.stopPropagation(); return; }
  const prima = schermata();
  tocco(ev);
  ultimo = {t: ora, x: ev.clientX, y: ev.clientY, schermata: prima, cmd};
});
document.addEventListener("change", ev => { const t = ev.target; if (t.dataset && t.dataset.act === "domanda"){
  scriviStato({domande: Object.assign({}, leggiStato().domande, {[t.dataset.k]: t.checked})}); contaDomande(); disegnaSotto(); annuncia(t.checked ? "Chiarita" : "Da chiarire"); } });
let notaT = null;
document.addEventListener("input", ev => { if (ev.target && ev.target.id === "nota"){ st.S.nota = ev.target.value; salva(); clearTimeout(notaT); notaT = setTimeout(scriviDiario, 900); } });
suStatoSuono(s => { const el = $("#stato-suono"); if (el) el.textContent = s === "no" ? "Questo browser non riproduce suoni." : "";
  if (s === "off" && R.running) pause(); }); // il telefono si è preso il suono (una chiamata): meglio la pausa che ripartire da soli a metà battuta

/* Tastiera e pedali: al leggio ogni tasto del pedale mette in pausa; in pausa, prima di suonare e dopo la risposta fa il comando
   principale. I pedali per girare pagina mandano di solito pagina giù e su, o le frecce. */
const PEDALE = new Set([" ", "Enter", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "MediaPlayPause"]);
document.addEventListener("keydown", ev => {
  if (!R.modo) return;
  const tg = (ev.target && ev.target.tagName) || "";
  if (/^(TEXTAREA|INPUT|SELECT)$/.test(tg) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
  if (ev.key === "Escape"){ // Esc ferma ciò che va da sé; altrove chiude la pagina (lo fa il kit)
    if (R.modo === "leggio"){ ev.preventDefault(); ev.stopPropagation(); pause(); } else if (R.modo === "conto"){ ev.preventDefault(); ev.stopPropagation(); SU.aspetta(); } return; }
  if (!PEDALE.has(ev.key)) return;
  if (R.modo === "leggio"){ ev.preventDefault(); pause(); return; }
  if ((/^(BUTTON|A|SUMMARY)$/.test(tg) && (ev.key === " " || ev.key === "Enter")) || ev.key === "ArrowUp" || ev.key === "ArrowDown") return; // sul comando col fuoco fanno il suo lavoro; le frecce su e giù scorrono
  const b = curBlock(), via = {pausa: () => { audio(); start(); }, scheda: () => SU.conto(false), conto: () => { audio(); start(); }, esito: () => { if (!st.SOLO && st.S.done[b.id]) SU.salta(); }, risposta: () => st.SOLO ? chiudi("suona") : SU.prossimo()}[R.modo];
  if (via && (["esito", "risposta"].includes(R.modo) || (b && hasBeat(b)))){ ev.preventDefault(); via(); }
});
let rid = null;
window.addEventListener("resize", () => { clearTimeout(rid); rid = setTimeout(SU.misura, 150); });
matchMedia("(min-width:860px)").addEventListener("change", () => { if (R.modo) SU.disegna(); else disegna("home"); });

/* ---------- La giornata cambia mentre l'app è aperta: un'altra scheda, un altro giorno, l'app in uso che scrive il diario ---------- */
function rileggi(){
  if (R.modo) return;
  if (cambiataAltrove() || st.S.day !== oggi()){ salvaGiorno(); caricaStato(); }
  st.DIARIO = leggiDiario(); componi(); ridisegna();
}
const salvaGiorno = () => { if (st.S.day !== oggi() && !cambiataAltrove()) salvaSubito(); };
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden"){ SU.aspetta(); return; }
  // lasciata in pausa la sera e ripresa un altro giorno: si riparte dalla Home di oggi, o ciò che suoni finirebbe nel diario di ieri
  if (R.modo && !R.running && st.S.day !== oggi()){ chiudi("suona"); return; }
  rileggi(); if (!st.PLAN) riprova();
});
window.addEventListener("online", () => { if (!st.PLAN) riprova(); });
window.addEventListener("storage", e => { if (e.key === LS || e.key === "leggio-diario") rileggi(); });
window.addEventListener("pagehide", salvaSubito);
window.addEventListener("pageshow", e => { if (e.persisted) rileggi(); }); // tornando dal quaderno col tasto Indietro

/* ---------- Apertura ---------- */
if (location.hash === "#lezioni") entraLezioni();              // la porta di chi fa lezione, su un telefono nuovo
caricaStato(); pianoDallaCache(); st.DIARIO = leggiDiario();
componi();
if (st.S.coda && !daSuonare().length) finisci();              // chiusa sulla schermata della fine: per oggi hai finito
$("#barra [data-parte=compiti] svg").replaceWith(iconaCompiti());
barra(); disegna("home");
{ // l'indirizzo dice solo da dove si comincia, poi si pulisce
  const H = location.hash.slice(1), parte = {compiti: "compiti", lezione: "compiti", esercizi: "esercizi", percorso: "esercizi"}[H];
  if (H) history.replaceState(history.state, "", location.pathname);
  if (parte) vaiAllaParte(parte); else { Cenno.entra($$("#home > .c-testata, #home .c-scena, #home .pila > *")); suonaScena(); }
}
if (!st.PLAN) riprova();                                      // la prima volta arriva dalla rete
else { inArrivo = true; aggiornaPiano().then(({cambiato}) => { inArrivo = false; if (R.modo || !(cambiato || st.PLAN_ERR)) return; componi(); ridisegna(); }); }
if ("serviceWorker" in navigator && (/\.github\.io$/.test(location.hostname) || ["localhost", "127.0.0.1"].includes(location.hostname)))
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); }); // solo il suo: quelli dell'app in uso non si toccano
