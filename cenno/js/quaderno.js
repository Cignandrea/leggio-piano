/* quaderno.js — il Quaderno con Cenno. Tre motivi per aprirlo: riprendere a leggere, trovare un argomento, ripassare o stampare una
   lezione. Qui: l'apertura, i tocchi, gli indirizzi. Chi disegna che cosa: q-casa.js la prima schermata, q-lettura.js un paragrafo,
   q-lezione.js una lezione e il glossario, q-schemi.js, q-stampa.js; q-cerca.js trova, q-via.js sa dove sei, q-pagine.js apre e
   chiude; q-testo.js e schemi.js fanno i contenuti; q-dati.js apre il file cifrato.
   Indirizzi: #sommario (la prima schermata), #par-4.7, #cap-4, #parte-3, #indice, #schemi, #schema-<id>, #stampa, #chiave=… */
import { $, $$, annuncia } from "./dom.js";
import { VERSIONE } from "./dati.js";
import { Q, apri as apriFile, chiaveDaTesto, haManuale } from "./q-dati.js";
import { tabelleLarghe } from "./q-testo.js";
import * as SC from "./schemi.js";
import { iconaCompiti } from "./figure.js";
import { inPercorso } from "./percorso.js";
import { esiste, scegliOrdine, ordine, niente } from "./q-via.js";
import { apri, chiudi, chiudiTutte, inCima, sotto as paginaSotto, conosciuta, ritrova } from "./q-pagine.js";
import { disegna, chiuso, allinea, rigaPronta, apriArgomento, rifaiPorte, comeFatto, cambiaFila, cercaOra, scriviDomanda, campoInCima, campoLasciato } from "./q-casa.js";
import { gira } from "./q-lettura.js";
import { scegli, stampaOra } from "./q-stampa.js";
import "./q-lezione.js"; import "./q-schemi.js";
document.documentElement.dataset.versione = VERSIONE;

/* ---------- Andare ---------- */
/* Dopo che un paragrafo si è aperto o è cambiato, ciò che sta sotto si rimette in pari: la scena dice quello che stai leggendo e la
   riga da cui sei partito diventa la sua, così chiudendo ci torna. */
function dopoLettura(P){
  allinea(); if (P.daScena){ P.segno = "#q-scena [data-act=vai]"; return ritrova(P); }
  const s = P.segno && rigaPronta(P.vista, paginaSotto(P), P.y); if (s) P.segno = s; ritrova(P);
}
function vai(v, da){
  if (/^schema-/.test(v) && !SC.caricate()) v = "schemi";
  if (!conosciuta(v) || !esiste(v) || (/^schema-/.test(v) && !SC.tavola(v.slice(7)))) return Promise.resolve();
  const P = /^par-/.test(v) ? {via: da && da.dataset.via, daScena: !!(da && da.closest("#q-scena")), dopo: dopoLettura} : {};
  return apri(v, da, P);
}
/* Un indirizzo aperto da fuori (un link, un § da un esercizio): sotto resta la prima schermata. */
function daIndirizzo(v){
  const parte = /^parte-(\d+)$/.exec(v), sotto = () => { try { history.replaceState(history.state, "", location.pathname + location.search + "#sommario"); } catch(e){} };
  // l'argomento è già nella prima schermata: si apre lì. L'indirizzo si pulisce, se no a ogni ritorno il browser riporterebbe a quel punto
  if (parte){ if (haManuale() && ordine() !== "argomenti"){ scegliOrdine("argomenti"); disegna(); } apriArgomento(+parte[1]); sotto(); return; }
  if (conosciuta(v)){ if (!(history.state && history.state.cenno)) sotto(); vai(v); }
}
const vista = () => location.hash.slice(1);

/* Da un esercizio al suo paragrafo (§4.7) e ritorno: chi arriva dall'app con un indirizzo preciso, tornando indietro torna lì, senza
   passare dalla prima schermata del quaderno. Toccando «Quaderno» nella barra si resta. */
let daApp = false;
const arrivaDallApp = () => { try { const r = new URL(document.referrer), qui = location.pathname.replace(/[^/]*$/, ""); return r.origin === location.origin && r.pathname.startsWith(qui) && !/quaderno\.html$/.test(r.pathname); } catch(e){ return false; } };
addEventListener("popstate", () => { if (daApp && !(history.state && history.state.cenno)){ daApp = false; history.back(); } });

/* ---------- Tocchi ---------- */
function vaiAlPunto(id){ const e = document.getElementById(id); if (!e) return; e.scrollIntoView({block: "start", behavior: Cenno.ridotto() ? "auto" : "smooth"}); e.focus({preventScroll: true}); }
const COMANDI = {
  vai: t => vai(t.dataset.vista, t),
  casa: () => { daApp = false; $("#pagina").style.visibility = ""; if (inCima()) chiudiTutte(); else scrollTo({top: 0, behavior: Cenno.ridotto() ? "auto" : "smooth"}); },
  indietro: () => chiudi(),
  prima: t => gira(inCima(), t.dataset.par, -1),
  avanti: t => gira(inCima(), t.dataset.par, 1),
  finito: () => { niente(); allinea(); const P = inCima(); P.segno = ""; P.el._da = null; chiudi(P); Cenno.fatto("Hai finito il quaderno"); },
  punto: t => vaiAlPunto(t.dataset.punto),
  svuota: t => { scriviDomanda(""); $("#q-cerca").focus({preventScroll: true}); if (!t.closest(".q-cerca")) $("#q-cerca").blur(); },
  prova: t => scriviDomanda(t.dataset.q),
  cosa: t => scegli(t.dataset.cosa),
  "stampa-ora": stampaOra,
  "come-fatto": comeFatto, "chiudi-foglio": () => Cenno.chiudiFoglio($("#foglio")),
  riprova: () => { Q.stato = "loading"; chiuso(); avvia(); },
  "riprova-schemi": t => { t.setAttribute("aria-busy", "true"); portaSchemi().then(ok => { if (!t.isConnected) return; t.removeAttribute("aria-busy"); if (!ok) $("#q-schemi-esito").textContent = "Ancora niente: manca la rete."; }); },
};
/* Il secondo tocco di un doppio tocco cade dove ora c'è un'altra pagina: per un attimo non vale. */
let ultimo = 0, pagina = null;
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act]"); if (!t) return;
  if (t.matches("a")){ if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); }
  if (e.detail > 0 && performance.now() - ultimo < 350 && pagina !== inCima()) return;
  const f = COMANDI[t.dataset.act]; if (!f) return; ultimo = performance.now(); pagina = inCima(); f(t);
});
document.addEventListener("scelta", e => { if (e.target.querySelector("[data-act=ordine]")){ scegliOrdine(e.detail); cambiaFila(); annuncia(e.detail === "lezioni" ? "In fila per lezione" : "In fila per argomento"); } });
document.addEventListener("input", e => { if (e.target.id === "q-cerca") cercaOra(e.target.value); });
document.addEventListener("focusin", e => { if (e.target.id === "q-cerca") campoInCima(); });
document.addEventListener("focusout", e => { if (e.target.id === "q-cerca") campoLasciato(); });
document.addEventListener("keydown", e => { if (e.target.id === "q-cerca" && e.key === "Enter") e.target.blur(); }); // «Cerca» sulla tastiera del telefono: la tastiera scende e si vedono i risultati
document.addEventListener("submit", e => { if (e.target.id !== "q-porta") return; e.preventDefault();
  const campo = $("#q-chiave"), k = chiaveDaTesto(campo.value); if (!k) return campo.focus(); $("button", e.target).setAttribute("aria-busy", "true"); avvia(k, campo.value); });

/* ---------- Ciò che cambia da fuori ---------- */
addEventListener("resize", () => $$(".c-pagina-sopra, #pagina").forEach(tabelleLarghe));
addEventListener("hashchange", () => { const v = vista(); if (/chiave=/.test(v)) avvia(); else if (Q.stato === "ready" && v !== (inCima() ? inCima().vista : "sommario") && !(history.state && history.state.cenno)) daIndirizzo(v); });
const portaSchemi = () => SC.caricate() ? Promise.resolve(true) : SC.carica().then(() => { rifaiPorte(); const P = inCima(); if (P && P.vista === "schemi"){ chiudi(P); vai("schemi"); } return true; }, () => false);
addEventListener("online", () => { if (Q.stato === "rete") COMANDI.riprova(); else if (Q.stato === "ready") portaSchemi(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Q.stato === "ready") portaSchemi(); });

/* ---------- Apertura ---------- */
async function avvia(chiave, scritta){
  const v = vista(), attesa = setTimeout(() => { if (Q.stato === "loading") chiuso(); }, 300); // sotto i 300 ms non si mostra niente
  await apriFile(chiave); clearTimeout(attesa);
  if (Q.stato !== "ready"){ chiuso(scritta); if (Q.stato !== "rete" && scritta != null) $("#q-chiave").focus(); return; }
  await SC.carica().catch(() => {});                          // senza gli Schemi il quaderno si legge lo stesso
  disegna(); const primo = !inCima();
  if (conosciuta(v) && esiste(v) || /^parte-/.test(v)){ daApp = !/^parte-/.test(v) && arrivaDallApp(); if (daApp) $("#pagina").style.visibility = "hidden"; daIndirizzo(v); }
  else if (primo) Cenno.entra($$("#pagina .q-casa > *"));
  (window.requestIdleCallback || setTimeout)(() => SC.abcjs().catch(() => {})); // la notazione pronta prima di aprire un paragrafo: arrivando dopo farebbe saltare il testo
}
$("#barra [data-parte=compiti] svg").replaceWith(iconaCompiti());
if (inPercorso()) $("#barra [data-parte=compiti] span").textContent = "Tappa";
avvia();
if ("serviceWorker" in navigator && (/\.github\.io$/.test(location.hostname) || ["localhost", "127.0.0.1"].includes(location.hostname)))
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
