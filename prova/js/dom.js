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
/* ---------- I pezzi della forma «Edizione» che il kit non ha (app.css) ----------
   Il numero di un blocco, di un passo o la lettera di una fase: in cifre quiete; la cosa di adesso in un riquadro di 2 px,
   come le lettere di prova di una partitura. Ciò che è fatto resta quieto, e accanto c'è sempre la parola («fatto»):
   qui per il lettore di schermo, nella riga anche scritta. Il nome resta «tondo» per i ganci di prima. */
export function tondo(n, stato, extra){
  const el = h("span", Object.assign({class: "tondo", "data-stato": stato || "attesa"}, extra || {}), String(n));
  if (stato === "fatto") el.append(h("span", {class: "sr"}, ", fatto"));
  return el;
}
/* Una tavola: ciò che va insieme, senza fondo (in Edizione i gruppi stanno insieme per spazio e filetti). titolo: la riga in cima. */
export const tavola = (attrs, titolo, ...kids) => h("section", Object.assign({}, attrs, {class: "tavola" + (attrs && attrs.class ? " " + attrs.class : "")}),
  titolo ? (typeof titolo === "string" ? h("h2", {class: "tavola__titolo"}, titolo) : titolo) : null, ...kids);
/* Le scelte fra poche cose: parole in fila; la scelta fatta in neretto, con la barra di 3 px sotto (app.css). */
export const segmenti = (etichetta, scelte, extra) => h("div", Object.assign({class: "segmenti", role: "group", "aria-label": etichetta}, extra || {}), scelte);
/* La scelta del tema (regola 2 della norma): Automatico, Chiaro, Scuro, Seppia; una sola vale. La legge, la applica e la scrive
   tema.js, caricato in testa alla pagina: qui c'è il comando, in «Altro» (un posto solo). */
const TEMI = [["auto", "Automatico"], ["chiaro", "Chiaro"], ["scuro", "Scuro"], ["seppia", "Seppia"]];
export function sceltaTema(){
  const ora = window.LeggioTema ? window.LeggioTema.scelto() : "auto";
  return segmenti("Tema", TEMI.map(([k, n]) => segmento(n, "tema", k === ora, {"data-valore": k})), {class: "segmenti scelta-tema"});
}
export function cambiaTema(v){
  if (!window.LeggioTema) return;
  const t = window.LeggioTema.scegli(v), n = TEMI.find(x => x[0] === t);
  annuncia("Tema: " + (n ? n[1] : "Automatico") + ".");
}
/* Il testo di una riga: il titolo a sinistra e, a destra, i minuti o lo stato. A 554 px stanno su una riga;
   dove non stanno, il titolo va a capo e i minuti restano a destra. */
export const testoRiga = (titolo, ...meta) => h("span", {class: "riga-voce__testo"}, h("span", {class: "c-voce__titolo"}, titolo), h("span", {class: "c-voce__meta"}, ...meta));
/* I dati di una cosa (il paragrafo, il capitolo, la durata), in corsivo come le indicazioni sopra il rigo, separati da « · ». */
export const pillole = testi => h("p", {class: "pillole"}, testi.filter(Boolean).map(t => h("span", {class: "c-etichetta"}, t)));
