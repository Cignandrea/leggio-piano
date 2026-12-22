/* q-lettura.js — leggere un paragrafo. In alto il nome e a che punto sei dell'argomento; in basso, dove arriva il pollice, «Prima» e
   «Avanti», con il nome di ciò che viene. «Avanti» prende il giallo quando sei arrivato in fondo: prima c'è da leggere.
   Da chiuso una colonna. Da aperto due: a sinistra il testo, a destra ciò che lo sostiene (figure, esempi, schemi, fonti), ognuna
   all'altezza del testo che accompagna; la piega cade fra le due. L'ordine nella pagina resta quello della lettura: a spostare le
   cose è affianca(), così aprendo o chiudendo il telefono non si ridisegna niente e non perdi il segno. */
import { $, $$, h, metti, azione, testata, passi, intere } from "./dom.js";
import { str, arr, paragrafo, domandeAperte, paragrafoDellaDomanda } from "./q-dati.js";
import { blocchi, verifiche, disegnaAbc, tabelleLarghe } from "./q-testo.js";
import { schemiDelParagrafo, riquadro, pronto } from "./schemi.js";
import { nomePar, posizione, frasePosizione, ricorda } from "./q-via.js";
import { vista, cambia } from "./q-pagine.js";

const largo = matchMedia("(min-width:860px)");

/* Nei paragrafi lunghi le parti (A.1, A.2…) cominciano con un grassetto in testa a un capoverso: qui il grassetto diventa un
   titoletto e, in cima, un elenco per andarci. Solo dove sono almeno due; la carta resta com'è. */
const PARTE = /^([A-Z]\.\d+)\s+(.+?)\.?$/;
function partiDi(nodi, num){
  const trovate = nodi.filter(n => n && n.matches(".q-md")).flatMap(n => $$(":scope > p", n)).map(p => {
    const b = p.firstChild; if (!b || !/^(STRONG|B)$/.test(b.nodeName)) return null;
    const m = PARTE.exec(b.textContent.trim()); return m && {p, b, n: m[1], t: m[2]}; }).filter(Boolean);
  return trovate.length < 2 ? [] : trovate.map(({p, b, n, t}) => {
    const id = `q-${num}-${n}`.replace(/\./g, "-"); b.remove();
    if (p.firstChild && p.firstChild.nodeType === 3) p.firstChild.nodeValue = p.firstChild.nodeValue.trimStart();
    p.before(h("h2", {class: "t-titolo-2", id, tabindex: "-1"}, t)); return {id, t}; });
}

function corpo(w){
  const {nodi, usati} = blocchi(w), indice = partiDi(nodi, w.num), schemi = schemiDelParagrafo(w.num).filter(t => !usati.has(t));
  const chiedere = domandeAperte().filter(q => paragrafoDellaDomanda(q) === w);
  const lato = (cls, ...k) => h("section", {class: "c-scheda " + cls}, k);
  return h("div", {class: "q-testo"},
    indice.length ? h("nav", {class: "c-scheda q-indice", "aria-labelledby": "q-indice-t"}, h("h2", {class: "t-titolo-3", id: "q-indice-t"}, "In questo paragrafo"),
      h("ol", {class: "c-elenco", role: "list"}, indice.map(x => h("li", null, h("button", {type: "button", class: "c-voce", "data-cede": "poco", "data-act": "punto", "data-punto": x.id}, h("span", {class: "c-voce__titolo"}, x.t)))))) : null,
    nodi,
    chiedere.length ? lato("q-chiedere", h("h2", {class: "t-titolo-3"}, "Da chiedere al maestro"), chiedere.map(q => h("p", null, str(q.testo)))) : null,
    lato("q-fondo", schemi.map(t => riquadro(t)), verifiche(w.s)));
}

/* Da aperto: ogni blocco al suo posto. Il testo scende a sinistra; ciò che lo sostiene sta a destra, accanto al testo appena letto.
   Finito il testo, il resto va dove c'è posto prima. */
const sostegno = x => !x.matches(".q-md");
function affianca(box){
  const F = [...box.children]; if (!F.length) return;
  if (!largo.matches){ if (box.dataset.due != null){ delete box.dataset.due; box.style.height = ""; F.forEach(x => { x.style.top = ""; delete x.dataset.lato; }); } return; }
  box.dataset.due = "";
  const ultimo = F.findLastIndex(x => !sostegno(x)); let S = 0, D = 0, qui = 0;
  const alti = F.map(x => x.offsetHeight);
  F.forEach((x, i) => {
    const s = sostegno(x), y = Math.max(D, qui), destra = s && (i <= ultimo || y <= S), top = destra ? y : S;
    x.dataset.lato = destra ? "d" : "s"; x.style.top = top + "px";
    if (destra) D = top + alti[i] + 20; else { if (!s) qui = top; S = top + alti[i] + (s ? 20 : 16); }
  });
  box.style.height = Math.max(S, D) + "px";
}

/* Arrivati in fondo «Avanti» si accende. Un paragrafo che sta tutto nello schermo è già in fondo. */
function accendi(P){
  const b = $(".q-avanti", P.el); if (!b) return;
  if (P.el.scrollTop + P.el.clientHeight >= P.el.scrollHeight - 96) b.dataset.peso = "primaria";
}

function piede(p){
  const verso = (w, testo, act, n) => w ? azione(testo, act, "secondaria", {class: "c-azione q-" + act, "data-par": w.num, "aria-label": `${testo}: ${nomePar(w)}`}) : null;
  const poi = p.dopo ? [h("span", null, p.nuovoGruppo ? "Poi comincia " : "Poi "), h("b", null, intere(p.nuovoGruppo || nomePar(p.dopo)))] : "Qui il quaderno finisce";
  return h("nav", {class: "q-piede", "aria-label": "Altri paragrafi"},
    h("div", null, verso(p.prima, "Prima", "prima"), p.prima ? h("p", {class: "t-nota q-piede__prima"}, intere(nomePar(p.prima))) : null),
    h("div", null, h("p", {class: "t-nota"}, poi), p.dopo ? verso(p.dopo, "Avanti", "avanti") : azione("Finito", "finito", "secondaria", {class: "c-azione q-avanti"})));
}

export function disegna(el, v, P){
  const w = paragrafo(v.slice(4)), via = P.via === "lezioni" ? "lezioni" : "argomenti", p = posizione(w.num, via);
  const box = corpo(w);
  metti(el, testata(intere(nomePar(w)), frasePosizione(p), {indietro: true}),
    p.di > 1 ? h("div", {class: "q-passi", "aria-hidden": "true"}, passi(p.n, p.di)) : null, box);
  $(".q-piede", P.el)?.remove(); P.el.append(piede(p));       // fuori dalla pagina che compare e sparisce: il testo non gli passa mai sotto in trasparenza
  ricorda(w, via);
  const sistema = () => { tabelleLarghe(box); affianca(box); accendi(P); };
  if (P.osserva) P.osserva.disconnect();
  P.osserva = new ResizeObserver(() => { affianca(box); accendi(P); }); [box.parentElement, ...box.children].forEach(x => P.osserva.observe(x));
  P.el.onscroll = () => accendi(P);
  disegnaAbc(box).then(sistema); sistema();
  if (box.querySelector(".schema")) setTimeout(() => pronto().catch(() => {}), 700); // gli Schemi pronti prima del tocco: aprendosi non fanno aspettare
}
vista(/^par-\d+\.\d+$/, disegna, {tutto: true, titolo: v => nomePar(paragrafo(v.slice(4))) + " · Quaderno"});
largo.addEventListener("change", () => $$(".q-testo").forEach(b => { tabelleLarghe(b); affianca(b); }));
document.fonts.ready.then(() => $$(".q-testo").forEach(b => { tabelleLarghe(b); affianca(b); }));

export const gira = (P, num, verso) => cambia(P, "par-" + num, verso);

/* Col dito si gira pagina, come su un libro. Non dove il dito fa già altro: una tabella o una tastiera che scorre, uno schema, i bordi
   dello schermo (lì il telefono torna indietro). */
let giu = null;
document.addEventListener("touchstart", e => { const t = e.touches[0], el = e.target.closest(".c-pagina-sopra"); giu = e.touches.length === 1 && el && $(".q-piede", el) && !e.target.closest(".scorre,.schema,.q-piede") && t.clientX > 28 && t.clientX < innerWidth - 28 ? {x: t.clientX, y: t.clientY, t: e.timeStamp, el} : null; }, {passive: true});
document.addEventListener("touchend", e => {
  if (!giu) return; const g = giu, t = e.changedTouches[0], dx = t.clientX - g.x, dy = t.clientY - g.y; giu = null;
  if (Math.abs(dx) < 70 || Math.abs(dx) < 2.5 * Math.abs(dy) || e.timeStamp - g.t > 600 || String(getSelection())) return;
  $(dx < 0 ? ".q-avanti[data-par]" : ".q-prima", g.el)?.click();
}, {passive: true});
