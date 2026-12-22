/* pagine.js — aprire, chiudere e ridisegnare le pagine.
   Una sola fonte di verità per la storia del browser: la pila di Cenno (kit/cenno.js), che mette una voce per ogni pagina aperta e
   la toglie quando si chiude, anche col tasto Indietro del telefono. L'app non scrive mai nella storia: legge l'indirizzo una
   volta sola, all'apertura (#compiti, #esercizi, li usa il quaderno), e poi lo pulisce. Il quaderno è un'altra pagina
   (quaderno.html) e lì la fonte è l'indirizzo, perché i suoi #par-4.7 sono link che si salvano e si mandano.

   La Home sta sotto a tutto. Compiti ed Esercizi sono pagine sopra la Home: da una porta la porta diventa la pagina; dalla barra
   il contenuto cambia di netto e affiora, senza che si veda ciò che c'è sotto. Il tasto Indietro da qualunque parte riporta alla
   Home, dentro la sua porta. Le altre pagine si aprono sopra queste. */
import { $, $$ } from "./dom.js";

const VISTE = {}, PARTI = ["compiti", "esercizi"];
let aperte = [];                                             // gli id delle pagine aperte, dal basso
/* Registra chi disegna una pagina: disegna(contenitore) la riempie da capo con lo stato di adesso. */
export const vista = (id, disegna) => { VISTE[id] = disegna; };
const dentro = id => id === "home" ? $("#home") : $(`#${id} > .c-pagina`);
export const aperta = id => aperte.includes(id);
export const inCima = () => aperte[aperte.length - 1] || "home";

/* Una porta si ritrova dopo un ridisegno dai suoi dati, non dal nodo: chiudendosi, la pagina torna lì. */
const segno = el => el && el.dataset ? (el.id ? "#" + CSS.escape(el.id) : ["act", "id", "n", "parte", "v", "i", "k"].filter(k => el.dataset[k]).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join("")) : "";
const ritrova = () => aperte.forEach((id, i) => { const el = $("#" + id); if (el._segno) el._da = $(el._segno, dentro(aperte[i - 1] || "home")); });

export function disegna(id){ const p = dentro(id); if (p && VISTE[id]) VISTE[id](p); }
/* Ridisegna ciò che sta sotto la pagina in cima, che lo copre: così quando si chiude è già aggiornato. */
export function disegnaSotto(){ ["home", ...aperte].slice(0, -1).forEach(disegna); ritrova(); }
/* Il dato è cambiato nella pagina che stai guardando: cambia sul posto, senza rifare l'entrata, senza salti e senza chiudere ciò
   che era aperto. */
export function aggiorna(id = inCima()){
  const p = dentro(id), el = p.parentElement, y = el.scrollTop, attivo = p.contains(document.activeElement) ? segno(document.activeElement.closest("[data-act]")) : "";
  const chi = d => d.querySelector("summary").textContent, aperti = new Set($$("details[open]", p).map(chi));
  Cenno.aggiorna(p, () => { disegna(id); $$("details", p).forEach(d => { if (aperti.has(chi(d))) d.open = true; }); });
  el.scrollTop = y;                                          // kit: Cenno.aggiorna tiene ferma la pagina sotto, non quella che scorre dentro .c-pagina-sopra
  if (attivo) $(attivo, p)?.focus({preventScroll: true});
  ritrova();
}

function barra(n = aperte.length){
  const ora = aperte.slice(0, n).find(x => PARTI.includes(x)) || "home";
  $$("#barra [data-parte]").forEach(b => b.dataset.parte === ora ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
}
/* Il contenuto affiora su un fondo che c'è già: mai due pagine una sull'altra. */
export const affiora = id => { if (!Cenno.ridotto()) dentro(id).animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: "ease-out"}); };
/* da: ciò che hai toccato (la pagina cresce da lì); senza, il contenuto affiora. disegna: false se l'ha già disegnata chi chiama;
   porta: dove torna chiudendosi, se non è ciò che hai toccato. */
export function apri(id, da, o = {}){
  const el = $("#" + id); if (aperte.includes(id)) return Promise.resolve();
  if (o.disegna !== false) disegna(id);
  el._segno = o.porta || segno(da);
  aperte.push(id); barra(); copri(id === "suona");
  el.inert = false;                                          // kit: aprendo una pagina, Cenno.apri rende inerti anche le sorelle nascoste; aperta poi sopra, una di quelle resterebbe morta al tocco
  /* kit: una pagina aperta da un'icona in testata sale in trasparenza sopra quella di sotto (due testi uno sull'altro), e così si
     chiude. Qui il cambio è di netto e affiora solo il contenuto, nei due versi. */
  el._netta = !!da && !da.closest(".c-scena,.c-scheda,.c-avviso,.c-porta"); if (el._netta) el.animate = () => ({finished: Promise.resolve(), cancel(){}}); else delete el.animate;
  const p = Cenno.apri(el, da);
  if (!da || el._netta) affiora(id);
  if (!da) ritrova();
  return p;
}
export function chiudi(id = inCima()){ if (!aperte.includes(id)) return; copri(false); Cenno.chiudi($("#" + id)); aperte = aperte.filter(x => x !== id); barra(); }
/* Via di netto: la pagina non si vede più da subito, il kit fa il resto (la storia, il fuoco, l'evento «chiusa»). */
function togli(id){ const el = $("#" + id); el._da = null; el._netta = false; chiudi(id); el.hidden = true; }
/* kit: un percorso a tutto schermo copre la barra, ma la tastiera del computer la raggiungerebbe ancora */
const copri = si => { $("#barra").inert = si; };

/* Una parte dalla barra o da una porta. Toccare quella dove sei riporta in cima. */
export function vaiAllaParte(k, da){
  const ora = aperte.find(x => PARTI.includes(x)) || "home", sopra = aperte.filter(x => !PARTI.includes(x));
  if (k === ora && !sopra.length){ (k === "home" ? window : $("#" + k)).scrollTo({top: 0, behavior: Cenno.ridotto() ? "auto" : "smooth"}); return; }
  sopra.reverse().forEach(togli);
  if (k === ora){ affiora(k); $("h1", dentro(k))?.focus({preventScroll: true}); return; }
  if (k === "home" && !sopra.length){ disegna("home"); ritrova(); chiudi(ora); return; }   // la parte torna nella sua porta
  if (ora !== "home") togli(ora);
  if (k === "home"){ disegna("home"); affiora("home"); $("h1", dentro("home"))?.focus({preventScroll: true}); return; }
  if (da && !da.closest("#barra")) apri(k, da); else apri(k, null, {porta: `.c-porta[data-parte="${k}"]`});
}
addEventListener("chiusa", e => {
  const id = e.target.id; if (!e.target.hidden) return;
  aperte = aperte.filter(x => x !== id); barra(); copri(aperte.includes("suona"));
  if (e.target._netta) affiora(inCima());
  if (id !== "suona") dentro(id).replaceChildren();          // una pagina chiusa non tiene niente (né id doppi)
  document.dispatchEvent(new CustomEvent("pagina-chiusa", {detail: id}));
});
addEventListener("popstate", () => barra(history.state?.cenno || 0)); // la barra segue subito, senza aspettare la fine del movimento
/* kit: aprendo un dettaglio il kit segue la crescita solo nella pagina che scorre con la finestra; qui scorre .c-pagina-sopra, e in
   fondo può esserci un comando fisso. Si smette appena la persona scorre da sé. */
addEventListener("toggle", e => {
  const x = e.target, p = x.closest?.(".c-pagina-sopra"); if (!p || !x.matches(".c-dettaglio[open]") || !x.contains(document.activeElement)) return;
  let vivo = true; const t0 = performance.now(), basta = () => { vivo = false; }; for (const k of ["wheel", "touchmove", "keydown"]) addEventListener(k, basta, {once: true, passive: true});
  const piede = $(".s-piede", p), segui = () => { if (!vivo || !x.open || !x.isConnected) return;
    const b = x.getBoundingClientRect(), sotto = b.bottom - (p.getBoundingClientRect().bottom - (piede ? piede.offsetHeight : 0) - 12);
    if (sotto > 0 && b.top > 16) p.scrollBy(0, Math.min(sotto, b.top - 16));
    if (performance.now() - t0 < 650) requestAnimationFrame(segui); };
  segui();
}, true);
