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
/* Un comando: peso "primaria", "secondaria" o "quieta"; act e gli altri data- dicono che cosa fa. */
export const azione = (testo, act, peso, extra) => h("button", Object.assign({type: "button", class: "c-azione", "data-peso": peso || "secondaria", "data-act": act}, extra || {}), testo);
/* Una scelta che resta premuta (filtro, interruttore). */
export const scelta = (testo, act, premuto, extra) => h("button", Object.assign({type: "button", class: "c-filtro", "data-act": act, "aria-pressed": premuto ? "true" : "false"}, extra || {}), testo);
export function annuncia(t){ const el = $("#annuncio"); if (el){ el.textContent = ""; setTimeout(() => { el.textContent = t; }, 30); } }
/* Sostituisce il contenuto di el con le parti date, saltando quelle vuote. */
export const metti = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false && k !== "").map(k => k instanceof Node ? k : document.createTextNode(String(k))));
