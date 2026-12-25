/* schemi.js — gli Schemi dentro il quaderno e gli esercizi (scelta dell'11/12/2026: «Sì, Schemi dentro»).
   I disegni sono quelli della vecchia sezione, riusati così come sono: ../pattern.json (le 11 tavole), ../pattern/nucleo.js
   (il calcolo), ../pattern/grafico.js (i disegni comuni) e un motore per tavola in ../pattern/motori/.
   Qui si caricano alla prima apertura di un riquadro, si montano dentro e si smontano quando il riquadro (o la sua pagina) si chiude.
   Dove stanno:
   - nel quaderno, nei paragrafi elencati dalla tavola («par» in pattern.json, che le lezioni tengono aggiornato), più i due
     del capitolo 7 scelti nel progetto del 10/12 (PIU_PARAGRAFI);
   - negli esercizi, per area e per forma (schemiDiEsercizio): un esercizio nuovo ha il suo schema senza toccare questo file. */
import { VERSIONE } from "./dati.js";
import { h } from "./dom.js";

const V = "?v=" + encodeURIComponent(VERSIONE);
const PIU_PARAGRAFI = { giri: ["7.1"], "rivolto-vicino": ["7.5"] };
let dati = null, promessa = null, caricando = null;
const scripts = new Map();

export function script(src){
  if (!scripts.has(src)) scripts.set(src, new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = src; s.async = false;
    s.onload = () => ok(true); s.onerror = () => { scripts.delete(src); s.remove(); no(new Error(src)); };
    document.head.append(s);
  }));
  return scripts.get(src);
}

/* La notazione (abcjs, grande): si carica una volta sola, alla prima figura o al primo schema che la chiede. */
export const abcjs = () => window.ABCJS ? Promise.resolve(window.ABCJS) : script("../vendor/abcjs-basic-min.js" + V).then(() => { if (!window.ABCJS) throw new Error("abcjs"); return window.ABCJS; });

/* I disegni leggono l'inchiostro da --ink sulla radice: qui ha il colore vero del tema di adesso (light-dark non si legge da script).
   Il pentagramma degli Schemi (PG.rigo, in pattern/grafico.js) quel colore lo scrive dentro il disegno nel momento in cui lo fa:
   se il tema cambia con uno schema aperto, il colore di prima si riscrive lì dov'è, senza rifare lo schema (che perderebbe la
   tonalità scelta). */
export function allineaInchiostro(){
  const p = document.createElement("span"); p.style.cssText = "position:absolute;visibility:hidden;color:var(--c-testo)";
  document.body.append(p); const c = getComputedStyle(p).color; p.remove();
  const radice = document.documentElement, prima = radice.style.getPropertyValue("--ink").trim();
  radice.style.setProperty("--ink", c);
  if (prima && prima !== c) for (const e of document.querySelectorAll(".g-rigo svg, .g-rigo svg *"))
    for (const k of ["fill", "stroke"]) if (e.getAttribute(k) === prima) e.setAttribute(k, c);
  return c;
}
/* Il tema cambia (quello del telefono, o quello scelto a mano: tema.js lo dice con «leggio-tema»): gli schemi aperti, in ogni
   pagina che li usa, prendono il colore nuovo. */
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => allineaInchiostro()); } catch(e){}
document.addEventListener("leggio-tema", () => { if (document.body) allineaInchiostro(); });

/* Le tavole: dalla rete la prima volta, poi dalla copia del service worker. */
export function carica(){
  if (dati) return Promise.resolve(dati);
  return caricando || (caricando = (async () => {
    const r = await fetch("../pattern.json", {cache: "no-store"});
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    if (!d || !Array.isArray(d.tavole)) throw new Error("formato");
    dati = d; return d;
  })().finally(() => { caricando = null; }));
}
export const caricate = () => !!dati; // false finché pattern.json non è arrivato (la prima volta serve la rete)
export const tavole = () => (dati && Array.isArray(dati.tavole) ? dati.tavole : []);
export const gruppi = () => (dati && Array.isArray(dati.gruppi) ? dati.gruppi : []);
export const tavola = id => tavole().find(t => t.id === id) || null;
/* L'ordine è quello dei gruppi, poi quello del file. */
export const inOrdine = () => gruppi().flatMap(g => tavole().filter(t => t.gruppo === g.id));
export const paragrafiDi = t => [...new Set([...(Array.isArray(t.par) ? t.par : []), ...(PIU_PARAGRAFI[t.id] || [])].map(String))];
export const schemiDelParagrafo = num => inOrdine().filter(t => paragrafiDi(t).includes(String(num)));

/* Gli schemi di un esercizio della libreria: [{tavola, param}]. Per area, con poche eccezioni dette per nome. */
// la tonalità scelta nell'esercizio delle scale (chiavi di esercizi.json) → il numero di alterazioni dello schema
const TON_Q = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
export function schemiDiEsercizio(e, o = {}){
  if (!e) return [];
  const out = [], metti = (id, param) => { const t = tavola(id); if (t && !out.some(x => x.tavola === t)) out.push({tavola: t, param: Object.assign({}, t.param || {}, param || {})}); };
  const id = String(e.id || ""), area = String(e.area || "");
  if (id === "rivolto-vicino") metti("rivolto-vicino");
  else if (/^(armature|armature-rigo|quinte)$/.test(id)) metti("circolo");
  else if (/^gradi-/.test(id)) metti("accordi-tonalita");
  else if (/rivolt/.test(id)) metti("triadi-rivolti");
  else if (/^amore/.test(id)) metti("forma-canzone");
  else if (area === "Scale") metti("scale-dita", o.ton in TON_Q ? {t: TON_Q[o.ton]} : null);
  else if (area === "Basso e giri" || area === "Brani") metti("giri");
  // la forma della mano: per ogni esercizio che ne ha una (il rullo legge esercizi.json)
  if (!e.figuraMia && (e.figura || e.figuraDa || (Array.isArray(e.varianti) && e.varianti.some(v => v && v.figura)))) metti("esercizi", {id: e.id, area: e.area});
  return out;
}

/* Carica il necessario per disegnare: il calcolo, i disegni, la notazione (il rigo la chiede accanto alla pagina: qui sta un piano
   sopra, quindi si carica prima) e il motore della tavola. */
export function pronto(motore){
  if (!promessa) promessa = (async () => {
    // il motore degli esercizi legge «esercizi.json» accanto alla pagina; la nuova app sta un piano sotto
    if (!window.__leggioFetch){
      const f0 = window.fetch.bind(window); window.__leggioFetch = f0;
      window.fetch = (u, o) => f0(u === "esercizi.json" ? "../esercizi.json" : u, o);
    }
    window.Pattern = window.Pattern || { motori: {}, motore(nome, def){ this.motori[nome] = def; } };
    await carica();
    await script("../pattern/nucleo.js" + V);
    await script("../pattern/grafico.js" + V);
    await abcjs();
  })().catch(e => { promessa = null; throw e; });
  return promessa.then(async () => {
    if (motore && !window.Pattern.motori[motore]){
      if (!/^[a-z0-9-]+$/.test(motore)) throw new Error("motore");
      await script("../pattern/motori/" + motore + ".js" + V);
    }
    return window.Pattern.motori[motore];
  });
}

// Testo delle tavole: solo **grassetto**, costruito con nodi.
export function ricco(t){
  const out = [], re = /\*\*([^*]+)\*\*/g; let i = 0, m; t = String(t || "");
  while ((m = re.exec(t))){ if (m.index > i) out.push(t.slice(i, m.index)); out.push(h("b", {text: m[1]})); i = re.lastIndex; }
  if (i < t.length) out.push(t.slice(i));
  return out;
}

const montati = new Set();
export function smontaTutti(){ smontaIn(document); }
/* Solo gli schemi di una pagina: quelli delle pagine sotto restano come sono. */
export function smontaIn(radice){ for (const m of [...montati]) if (radice.contains(m.el)) m.smonta(); zitto(); }
const zitto = () => { try { if (window.PG) window.PG.zitto(); } catch(e){} };

/* Monta una tavola in el (il disegno, i comandi, la riga di lettura); ritorna { smonta }.
   o.comandiSotto: i comandi subito sotto il primo disegno, e il resto (legenda, altri disegni) dopo i comandi, anche nell'ordine
   del documento (la vista di uno schema: «Ascolta» si vede sotto il cerchio, senza scorrere). */
export async function monta(el, t, param, o = {}){
  const graf = h("div", {class: "pt-graf"}), comandi = h("div", {class: "pt-comandi"}), lettura = h("p", {class: "pt-lettura", "aria-live": "polite"});
  const dopo = o.comandiSotto ? h("div", {class: "pt-graf pt-dopo"}) : null;
  el.replaceChildren(h("div", {class: "pt"}, graf, comandi, dopo, lettura));
  graf.append(h("div", {class: "c-attesa schema__attesa", role: "status", "aria-label": "Apro lo schema"}));
  let attiva = null, chiuso = false;
  const io = { el, smonta(){ chiuso = true; montati.delete(io); if (attiva && typeof attiva.smonta === "function"){ try { attiva.smonta(); } catch(e){} } attiva = null; zitto(); } };
  montati.add(io);
  try {
    const def = await pronto(t.motore);
    if (chiuso) return io;
    if (!def) throw new Error("motore");
    allineaInchiostro();
    // dopo un ridisegno chi usa la tastiera ritrova il punto su cui era
    const metti = graf.replaceChildren.bind(graf);
    graf.replaceChildren = (...n) => {
      const a = document.activeElement, k = a && (graf.contains(a) || (dopo && dopo.contains(a))) ? a.getAttribute("aria-label") : null;
      metti(...n.filter(x => x != null && x !== false));
      if (dopo){ const F = [...graf.children]; dopo.replaceChildren(...F.slice(F.findIndex(x => !x.matches(".pt-pezzo-t")) + 1)); } // il primo disegno resta sopra i comandi, col suo titolo
      if (k){ const e = [...el.querySelectorAll(".pt-graf [aria-label]")].find(x => x.getAttribute("aria-label") === k); if (e && e.focus) e.focus({preventScroll: true}); }
    };
    const ctx = { graf, comandi, lettura: testo => lettura.replaceChildren(...ricco(testo)), tavola: t };
    attiva = def.disegna(ctx, param || t.param || {}) || {};
  } catch(e){
    if (chiuso) return io;
    const di = h("button", {type: "button", class: "c-azione", text: "Riprova"});
    di.addEventListener("click", () => { io.smonta(); monta(el, t, param, o); });
    graf.replaceChildren(h("p", null, "Lo schema non è arrivato: la prima volta serve la rete."), di);
  }
  return io;
}

const allaTastiera = t => t.tastiera ? h("p", {class: "schema__alla"}, h("b", null, "Alla tastiera. "), ricco(t.tastiera)) : null;
/* Il riquadro chiuso che si apre: titolo, a che cosa serve, lo schema e «Alla tastiera». Si monta quando si apre. */
export function riquadro(t, o = {}){
  const corpo = h("div", {class: "schema__corpo"});
  const det = h("details", {class: "c-dettaglio schema", "data-tavola": t.id},
    h("summary", null, h("span", null, "Schema: " + t.titolo, t.serve ? h("small", null, t.serve) : null)),
    corpo, allaTastiera(t));
  let io = null;
  det.addEventListener("toggle", () => {
    if (det.open && !io) monta(corpo, t, o.param).then(x => { io = x; if (!det.open && io){ io.smonta(); io = null; } });
    else if (!det.open && io){ io.smonta(); io = null; }
  });
  return det;
}

/* Gli Schemi di un esercizio, chiusi sotto «Come si fa»: il suo disegno, da aprire quando serve (progetto del 10/12).
   Il contenitore si riempie quando le tavole sono arrivate; se non ce ne sono, resta vuoto e non si vede. */
export function nelEsercizio(e, o = {}){
  const box = h("div", {class: "schemi-esercizio"});
  carica().then(() => { for (const x of schemiDiEsercizio(e, o)) box.append(riquadro(x.tavola, {param: x.param})); }).catch(() => {});
  return box;
}

/* Lo schema già aperto: al posto di una figura (il circolo delle quinte nel testo «diventa da toccare») o, con o.vista, nella sua
   pagina, dove «Alla tastiera» sta accanto (q-schemi.js). Si disegna quando arriva sullo schermo. */
export function inFigura(t, param, o = {}){
  const corpo = h("div", {class: "schema__corpo"}), box = h("div", {class: "schema", "data-tavola": t.id}, corpo, o.vista ? null : allaTastiera(t));
  const os = new IntersectionObserver(v => { if (v.some(x => x.isIntersecting)){ os.disconnect(); monta(corpo, t, param, {comandiSotto: !!o.vista}); } }, {rootMargin: "200px"});
  queueMicrotask(() => os.observe(box));
  return box;
}
