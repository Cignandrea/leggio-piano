/* q-pagine.js — le pagine del quaderno e i loro indirizzi.
   Sotto a tutto c'è la prima schermata (#pagina). Ogni altra cosa (un paragrafo, una lezione, gli Schemi, la stampa) è una pagina
   aperta sopra con Cenno.apri: nasce quando si apre e si toglie quando si chiude, così un § dentro un paragrafo può aprirne un altro
   e il tasto Indietro riporta alla riga che stavi leggendo.
   La storia del browser la tiene il kit, una voce per pagina aperta; qui a ogni voce si dà il suo indirizzo (#par-4.7), che si può
   salvare e mandare. «Avanti» e «Prima» cambiano il paragrafo nella stessa pagina e nella stessa voce: Indietro torna all'elenco,
   non ripercorre tutto ciò che hai letto. */
import { $, $$, h } from "./dom.js";
import { smontaIn } from "./schemi.js";

history.scrollRestoration = "manual";                        // chiudendo una pagina il browser rimetterebbe lo scorrimento di prima a metà del movimento
const VISTE = [];
/* re: quali indirizzi; disegna(contenitore, vista, pagina) riempie la pagina; o.tutto: a tutto schermo, senza la barra;
   o.titolo(vista): il titolo della finestra. */
export const vista = (re, disegna, o = {}) => VISTE.push({re, disegna, o});
const quale = v => VISTE.find(x => x.re.test(v));
export const conosciuta = v => !!quale(v);

const pile = [];                                             // le pagine aperte, dal basso: {el, vista, segno, dopo(pagina) quando si è aperta o è cambiata, …}
export const inCima = () => pile[pile.length - 1] || null;
export const sotto = P => { const i = pile.indexOf(P); return i > 0 ? pile[i - 1].el : $("#pagina"); };
const NOME = "Quaderno · Leggio del piano";
function intitola(){ const P = inCima(), t = P && quale(P.vista).o.titolo; document.title = t ? t(P.vista) : NOME; }
const barra = () => { $("#barra").inert = pile.some(P => P.el.hasAttribute("data-tutto")); };
const indirizzo = v => { try { history.replaceState(history.state, "", location.pathname + location.search + "#" + v); } catch(e){} };

/* Una pagina torna nella riga da cui è nata; se intanto la riga è stata ridisegnata si ritrova dal suo segno. */
export const ritrova = P => { if (P.segno) P.el._da = $(P.segno, sotto(P)); accorda(P); };

/* kit: il nome che vola dalla riga al titolo è largo quanto la riga ingrandita; un titolo su due righe uscirebbe dallo schermo e alla
   fine salterebbe a capo. Qui si dice quanto è largo il titolo vero (quaderno.css): così va a capo subito, come arriverà. Se nella
   riga, sotto il nome, c'è altro testo, le due righe gli finirebbero sopra: allora il nome non vola e il titolo compare con la
   pagina (il kit fa volare solo due testi uguali: lo spazio di larghezza zero li rende diversi). */
const righe = x => { const r = document.createRange(); r.selectNodeContents(x); return new Set([...r.getClientRects()].map(q => Math.round(q.bottom / 8))).size; };
function accorda(P){
  const t = $("h1", P.el), da = P.el._da; if (!t) return; P.el.style.setProperty("--titolo", t.getBoundingClientRect().width + "px");
  if (t.lastChild && t.lastChild.nodeValue === "\u200b") t.lastChild.remove();
  const nome = da && $(".c-voce__titolo", da); if (nome && nome.nextElementSibling && nome.nextElementSibling.matches(".c-voce__breve") && righe(t) > righe(nome)) t.append("\u200b");
}
addEventListener("resize", () => pile.forEach(accorda));

export function apri(v, da, o = {}){
  const T = quale(v); if (!T) return Promise.resolve();
  const el = h("section", {class: "c-pagina-sopra", "data-tutto": T.o.tutto}, h("div", {class: "c-pagina"})), P = Object.assign({el, vista: v}, o);
  if (da) P.y = da.getBoundingClientRect().top;              // a che altezza era la riga: chiudendo la ritrovi lì
  $("#barra").before(el);
  // un § dentro una frase non ha una superficie da far crescere: la pagina nasce dal capoverso che lo contiene e ci torna
  const link = da && da.matches("a.q-ref") ? da : null; if (link) da = link.closest("p,li,td") || link;
  P.segno = da && !link && da.dataset.vista ? `[data-vista="${CSS.escape(da.dataset.vista)}"]` : "";
  if (link) el.addEventListener("chiusa", () => link.isConnected && link.focus({preventScroll: true}));
  pile.push(P); T.disegna(el.firstChild, v, P); el._da = da; accorda(P); intitola(); barra();
  const fine = Cenno.apri(el, da); $("#annuncio").inert = false; // kit: Cenno.apri rende inerti tutte le sorelle, anche la riga che parla al lettore di schermo
  indirizzo(v);
  // kit: il nome arriva in cima da sotto, e un titolo su due righe passerebbe sopra la riga che gli sta sotto mentre compare: quella aspetta che sia arrivato
  if (da && !Cenno.ridotto()) for (const x of $$(".c-testata p, .q-passi", el)) x.animate([{opacity: 0}, {opacity: 1}], {delay: 340, duration: 140, fill: "backwards"});
  return fine.then(() => { if (P.dopo && pile.includes(P)) P.dopo(P); });
}
/* Lo stesso posto, un'altra cosa: «Avanti» e «Prima». Il vecchio testo se ne va prima che arrivi il nuovo, dal lato verso cui vai. */
export async function cambia(P, v, verso){
  if (P.cambio) return; P.cambio = true;
  const p = P.el.firstChild, fermo = Cenno.ridotto();
  if (!fermo) await Promise.all([...p.children].map(x => x.animate([{opacity: 1}, {opacity: 0}], {duration: 80, easing: "linear", fill: "forwards"}).finished)).catch(() => {});
  P.cambio = false; if (!pile.includes(P)) return;
  smontaIn(P.el); P.vista = v; P.el.scrollTop = 0; quale(v).disegna(p, v, P); accorda(P); intitola(); indirizzo(v);
  if (!fermo) for (const x of p.children) x.animate([{opacity: 0, translate: `${24 * verso}px 0`}, {opacity: 1, offset: .3}, {opacity: 1, translate: "0 0"}], Cenno.molla("media"));
  const t = $("h1", p); if (t){ t.tabIndex = -1; t.style.outline = "0"; t.focus({preventScroll: true}); }
  if (P.dopo) P.dopo(P);
}

/* Una pagina che non torna in una riga svanisce: prima se ne va il suo testo, poi il fondo, se no si leggerebbe sopra quello di sotto. */
const svuota = P => { if (!P.el._da && !Cenno.ridotto()) for (const x of P.el.children) x.animate([{opacity: 1}, {opacity: 0}], {duration: 70, easing: "linear", fill: "forwards"}); };
export function chiudi(P = inCima()){ if (!P || !pile.includes(P)) return; pile.splice(pile.indexOf(P), 1); barra(); intitola(); svuota(P); Cenno.chiudi(P.el); }
/* Tutte insieme: si vede chiudere solo quella in cima, le altre spariscono sotto di lei. */
export function chiudiTutte(){ const cima = inCima(); [...pile].reverse().forEach(P => { if (P !== cima) P.el.style.visibility = "hidden"; P.el._da = null; chiudi(P); }); }
addEventListener("chiusa", e => { if (e.target.matches(".c-pagina-sopra")){ smontaIn(e.target); e.target.remove(); } });
/* Il tasto Indietro: il kit ha già chiuso le sue pagine (ascolta prima di noi); qui si segue. */
addEventListener("popstate", () => {
  const n = (history.state && history.state.cenno) || 0;
  if (pile.length > n){ pile.splice(n).forEach(svuota); barra(); intitola(); }
  if (n && n === pile.length) indirizzo(inCima().vista);     // dopo una ricarica la voce di sotto può avere l'indirizzo di un'altra pagina
});

/* kit: aprendo un dettaglio in fondo allo schermo il kit scorre la finestra; dentro una pagina sopra a scorrere è la pagina. */
document.addEventListener("toggle", e => {
  const d = e.target, el = d.matches && d.matches(".c-dettaglio[open]") && d.closest(".c-pagina-sopra"); if (!el || !d.contains(document.activeElement)) return;
  let vivo = true; const t0 = performance.now(), basta = () => { vivo = false; }; for (const k of ["wheel", "touchmove", "keydown"]) addEventListener(k, basta, {once: true, passive: true});
  const segui = () => {
    if (!vivo || !d.open || !d.isConnected) return;
    const b = d.getBoundingClientRect(), piede = $(".q-piede", el), fondo = piede ? piede.getBoundingClientRect().top : el.getBoundingClientRect().bottom, manca = b.bottom - (fondo - 12);
    if (manca > 0 && b.top > 16) el.scrollBy(0, Math.min(manca, b.top - 16));
    if (performance.now() - t0 < 650) requestAnimationFrame(segui);
  }; segui();
}, true);
