/* dom.js — piccoli attrezzi per costruire la pagina: i testi entrano sempre come testo, mai come HTML. */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs, ...kids){
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)){
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "data") Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false && c !== "") el.append(c instanceof Node ? c : String(c));
  return el;
}
/* Una sequenza di gradi («II–V», «IV–V–I») non va a capo sul trattino: resta intera in uno span che non si spezza
   (il testo resta lo stesso, carattere per carattere). Per i titoli sullo schermo; la carta ha i suoi. */
export function intere(t){
  const s = String(t ?? ""), out = []; let i = 0;
  for (const m of s.matchAll(/\b[IVX]+(?:–[IVX]+)+\b/g)){
    if (m.index > i) out.push(s.slice(i, m.index));
    out.push(h("span", {class: "intero", text: m[0]})); i = m.index + m[0].length;
  }
  if (!out.length) return s;
  if (i < s.length) out.push(s.slice(i));
  return out;
}
/* Un comando: peso "primaria", "secondaria" o "quieta"; act e gli altri data- dicono che cosa fa. */
export const azione = (testo, act, peso, extra) => h("button", Object.assign({type: "button", class: "c-azione", "data-peso": peso || "secondaria", "data-act": act}, extra || {}), testo);
/* Una scelta che resta premuta (filtro, interruttore). */
export const scelta = (testo, act, premuto, extra) => h("button", Object.assign({type: "button", class: "c-filtro", "data-act": act, "aria-pressed": premuto ? "true" : "false"}, extra || {}), testo);
/* Una scelta fra tante (una sola vale): un segmento dentro .segmenti. Le pillole c-filtro restano per ciò che si accende e si spegne. */
export const segmento = (testo, act, premuto, extra) => h("button", Object.assign({type: "button", class: "segmento", "data-act": act, "aria-pressed": premuto ? "true" : "false"}, extra || {}), testo);
export function annuncia(t){ const el = $("#annuncio"); if (el){ el.textContent = ""; setTimeout(() => { el.textContent = t; }, 30); } }
/* Sostituisce il contenuto di el con le parti date, saltando quelle vuote. */
export const metti = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== "").map(k => k instanceof Node ? k : document.createTextNode(String(k))));
/* ---------- I pezzi della forma «Strumento» che il kit non ha (app.css) ----------
   Il tondo: pieno con il numero per la cosa di adesso, vuoto con il numero per quelle in attesa, con la spunta per quelle fatte;
   la spunta è un disegno, e accanto c'è sempre la parola «fatto» (qui per il lettore di schermo, nella riga anche scritta). */
const SPUNTA = '<svg viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M2.5 7.4 5.6 10.3 11.5 3.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export function tondo(n, stato, extra){
  const el = h("span", Object.assign({class: "tondo", "data-stato": stato || "attesa"}, extra || {}));
  if (stato === "fatto"){ el.innerHTML = SPUNTA; el.append(h("span", {class: "sr"}, "fatto")); }
  else el.textContent = String(n);
  return el;
}
/* Una tavola: ciò che va insieme, su c-superficie con gli angoli r-2. titolo: la riga in cima (t-corpo, mezzoforte). */
export const tavola = (attrs, titolo, ...kids) => h("section", Object.assign({}, attrs, {class: "tavola" + (attrs && attrs.class ? " " + attrs.class : "")}),
  titolo ? (typeof titolo === "string" ? h("h2", {class: "tavola__titolo"}, titolo) : titolo) : null, ...kids);
/* Le scelte segmentate: una fila di scelte su un fondo c-superficie-2; la scelta fatta è inchiostro rovesciato. */
export const segmenti = (etichetta, scelte, extra) => h("div", Object.assign({class: "segmenti", role: "group", "aria-label": etichetta}, extra || {}), scelte);
/* La scelta del tema (regola 2 della norma): Automatico, Chiaro, Scuro, Seppia; una sola vale. La legge, la applica e la scrive
   tema.js, caricato in testa alla pagina: qui c'è il comando, uguale in Oggi sotto «Altro» e nell'indice del quaderno. */
const TEMI = [["auto", "Automatico"], ["chiaro", "Chiaro"], ["scuro", "Scuro"], ["seppia", "Seppia"]];
export function sceltaTema(){
  const ora = window.LeggioTema ? window.LeggioTema.scelto() : "auto";
  return [segmenti("Tema", TEMI.map(([k, n]) => segmento(n, "tema", k === ora, {"data-valore": k})), {class: "segmenti scelta-tema"}),
    h("p", {class: "t-nota"}, "Automatico segue il telefono. Seppia è il fondo giallino, come la carta.")];
}
export function cambiaTema(v){
  if (!window.LeggioTema) return;
  const t = window.LeggioTema.scegli(v), n = TEMI.find(x => x[0] === t);
  annuncia("Tema: " + (n ? n[1] : "Automatico") + ".");
}
/* Le pillole che non si toccano (c-etichetta): i fatti di un esercizio, il paragrafo e il capitolo. */
/* Il testo di una riga col tondo: il titolo a sinistra e, a destra, i minuti o lo stato. A 554 px stanno su una riga
   (titolo a 17 px, t-voce); dove non stanno, il titolo va a capo e i minuti restano a destra, centrati sulla riga. */
export const testoRiga = (titolo, ...meta) => h("span", {class: "riga-voce__testo"}, h("span", {class: "c-voce__titolo"}, titolo), h("span", {class: "c-voce__meta"}, ...meta));
export const pillole = testi => h("p", {class: "pillole"}, testi.filter(Boolean).map(t => h("span", {class: "c-etichetta"}, t)));
