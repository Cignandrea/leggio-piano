/* dom.js — piccoli attrezzi per costruire la pagina: i testi entrano sempre come testo, mai come HTML. */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(tag, attrs, ...kids){
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)){
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false && c !== "") el.append(c instanceof Node ? c : String(c));
  return el;
}
/* Da una stringa SVG (numeri e testi già protetti) a un nodo. */
export function svg(s){ const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstElementChild; }
/* Sostituisce il contenuto di el con le parti date, saltando quelle vuote. */
export const metti = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== "").map(k => k instanceof Node ? k : document.createTextNode(String(k))));
export const conta = (n, uno, molti) => n === 1 ? `1 ${uno}` : `${n} ${molti}`;
export const minuti = n => conta(n, "minuto", "minuti");
export const maiuscola = t => t ? t.charAt(0).toLocaleUpperCase("it-IT") + t.slice(1) : t;
export function annuncia(t){ const el = $("#annuncio"); if (el){ el.textContent = ""; setTimeout(() => { el.textContent = t; }, 30); } }
/* Una sequenza di gradi («II–V», «IV–V–I») non va a capo sul trattino. */
export function intere(t){
  const s = String(t ?? ""), out = []; let i = 0;
  for (const m of s.matchAll(/\b[IVX]+(?:–[IVX]+)+\b/g)){ out.push(s.slice(i, m.index), h("span", {class: "intero", text: m[0]})); i = m.index + m[0].length; }
  out.push(s.slice(i)); return out;
}

/* ---------- I pezzi di Cenno (kit/cenno.css), detti una volta ---------- */
/* Un comando: peso "primaria", "secondaria", "quieta" o "icona"; act e gli altri data- dicono che cosa fa. */
export const azione = (testo, act, peso, extra) => h("button", Object.assign({type: "button", class: "c-azione", "data-peso": peso || "secondaria", "data-act": act}, extra || {}), testo);
export const icona = n => svg(Cenno.icona(n));
export const freccia = () => svg('<svg class="c-freccia" viewBox="0 0 10 18" aria-hidden="true"><path d="M1.500 1.500L8.500 9l-7 7.500"/></svg>');
export const testata = (titolo, sotto, o = {}) => h("header", {class: "c-testata"},
  o.indietro ? h("button", {type: "button", class: "c-azione", "data-peso": "icona", "data-act": "indietro", "aria-label": "Indietro"}, icona("indietro")) : null,
  h("div", null, h("h1", {class: "t-titolo", tabindex: "-1"}, titolo), sotto ? h("p", {id: o.idSotto}, sotto) : null), o.dopo || null);
export const scheda = (titolo, ...corpo) => h("section", {class: "c-scheda"}, titolo ? h("h2", {class: "t-titolo-2"}, titolo) : null, corpo);
export const porta = (figura, nome, stato, extra) => h("button", Object.assign({type: "button", class: "c-porta"}, extra), figura, h("span", null, h("b", null, nome), h("small", null, stato)), freccia());
/* Una riga di un elenco che si tocca: il titolo, sotto una riga, a destra una cosa sola. */
export const voce = (o, extra) => h("li", null, h("button", Object.assign({type: "button", class: "c-voce", "data-cede": "poco"}, extra),
  o.prima || null, h("span", {class: "c-voce__titolo"}, intere(o.titolo)), o.breve ? h("span", {class: "c-voce__breve"}, o.breve) : null, o.meta ? h("span", {class: "c-voce__meta"}, o.meta) : null));
export const elenco = (voci, extra) => h("ul", Object.assign({class: "c-elenco", role: "list"}, extra), voci);
export const dettaglio = (titolo, attrs, ...corpo) => h("details", Object.assign({}, attrs, {class: "c-dettaglio" + (attrs && attrs.class ? " " + attrs.class : "")}), h("summary", null, typeof titolo === "string" ? h("span", null, titolo) : titolo), h("div", {class: "dettaglio__corpo"}, corpo));
/* Una scelta fra poche cose, tutte a vista: il fondo scivola sulla voce scelta (kit). voci: [[valore, testo, etichetta?]]. */
export const scelta = (etichetta, act, voci, ora, extra) => h("div", Object.assign({class: "c-scelta", role: "group", "aria-label": etichetta}, extra),
  voci.map(([v, t, et]) => h("button", {type: "button", "data-act": act, value: v, "aria-pressed": v === ora ? "true" : "false", "aria-label": et}, t)));
export const leva = (testo, act, acceso, extra) => h("div", {class: "riga-leva"}, h("span", {id: "leva-" + act + ((extra && extra["data-k"]) || "")}, testo),
  h("button", Object.assign({type: "button", class: "c-leva", role: "switch", "data-act": act, "aria-checked": acceso ? "true" : "false", "aria-labelledby": "leva-" + act + ((extra && extra["data-k"]) || "")}, extra)));
/* Le volte andate bene, su quante ne servono: i pallini non si leggono ad alta voce, accanto c'è la frase. */
export const pallini = (n, di) => h("span", {class: "c-pallini", "aria-hidden": "true"}, Array.from({length: di}, (_, i) => h("i", {"data-fatto": i < n})));
/* A che punto sei in un percorso: sempre insieme alle parole («2 di 7»). fatto(i): se quel passo è già fatto. */
export const passi = (n, di, fatto = i => i < n - 1) => h("div", {class: "c-passi", role: "img", "aria-label": `${n} di ${di}`}, Array.from({length: di}, (_, i) => h("i", {"data-fatto": i !== n - 1 && fatto(i), "data-ora": i === n - 1})));
