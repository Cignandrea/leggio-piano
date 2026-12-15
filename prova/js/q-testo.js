/* q-testo.js — il testo del quaderno: markdown, rimandi §, figure (tastiera, notazione, circolo), esempi, approfondimenti,
   griglie di battute, fonti e verifiche. Gli stessi blocchi della 2.9.3, con l'aspetto di «Piano e forte».
   o.carta è vero nella stampa: in bianco e nero il rosso delle figure diventa grigio pieno e il blu un tratteggio, e le parole
   del testo lo seguono («in rosso» → «in grigio», «in blu» → «a tratteggio», «rossi» → «grigi»). */
import { h } from "./dom.js";
import { str, arr, paragrafo, numeri, domanda } from "./q-dati.js";
import { schemiDelParagrafo, inFigura, abcjs } from "./schemi.js";

const METODO = { calcolo: "calcolo", fonte: "fonte", registrazione: "registrazione" };
const ESITO = { verificato: "verificato", precisazione: "precisazione", da_chiedere: "da chiedere", incerto: "poco chiaro" };

export function perCarta(t, o){
  if (!o || !o.carta) return str(t);
  return str(t).replace(/\b([Ii])n rosso\b/g, "$1n grigio").replace(/\b(I|i)n blu\b/g, (m, i) => (i === "I" ? "A" : "a") + " tratteggio").replace(/\brossi\b/g, "grigi");
}
const esc = s => str(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
function mdHTML(t){
  try { if (window.marked && window.DOMPurify) return window.DOMPurify.sanitize(window.marked.parse(str(t), {gfm: true, breaks: false})); } catch(e){}
  return str(t).split(/\n{2,}/).map(p => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join("");
}
/* Un pezzo di markdown: le tabelle in un contenitore che scorre (e, se sorelle, con le colonne allineate), i link fuori, i § cliccabili. */
export function md(t, o = {}, cls){
  const el = h("div", {class: "q-md" + (cls ? " " + cls : "")});
  el.innerHTML = mdHTML(perCarta(t, o));
  el.querySelectorAll("table").forEach(tb => { const w = h("div", {class: "q-tab"}); tb.replaceWith(w); w.append(tb); });
  const gruppi = new Map();
  el.querySelectorAll("table").forEach(tb => { const n = tb.rows[0] ? tb.rows[0].cells.length : 0; if (!gruppi.has(n)) gruppi.set(n, []); gruppi.get(n).push(tb); });
  gruppi.forEach(g => { if (g.length > 1) g.forEach(tb => tb.classList.add("allineate")); });
  el.querySelectorAll("table").forEach(inColonna);
  // una riga che fa da titolo (tutta in grassetto, o che finisce con i due punti) resta sulla pagina di ciò che introduce
  el.querySelectorAll("p").forEach(p => {
    const dopo = p.nextElementSibling; if (!dopo || !dopo.matches(".q-tab, ul, ol, pre")) return;
    const t = p.textContent.trim(), b = p.querySelector(":scope > strong, :scope > b");
    if (/:$/.test(t) || (b && b.textContent.trim().replace(/:$/, "") === t.replace(/:$/, "").trim())) p.classList.add("q-capo");
  });
  el.querySelectorAll("a[href]").forEach(a => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
  if (!o.carta) rimandi(el);
  interi(el);
  return el;
}
/* Una colonna di soli numeri (1200 · 702,0 · −2,0) si allinea alla virgola: la parte intera in una casella larga quanto la più lunga,
   allineata a destra. Il testo resta lo stesso; le colonne già in fila, o con altro che numeri, non si toccano. */
const NUMERO = /^[+\-−–]?\d+(?:,\d+)?$/;
function inColonna(tb){
  const righe = [...tb.tBodies].flatMap(b => [...b.rows]); if (righe.length < 2) return;
  const n = Math.max(...righe.map(r => r.cells.length));
  for (let c = 0; c < n; c++){
    const celle = righe.map(r => r.cells[c]).filter(Boolean), testi = celle.map(x => x.textContent.trim());
    if (celle.length < 2 || celle.some(x => x.children.length) || !testi.every(t => NUMERO.test(t))) continue;
    const interi = testi.map(t => t.split(",")[0]), L = Math.max(...interi.map(x => x.length));
    if (interi.every(x => x.length === L) && new Set(testi.map(t => t.includes(","))).size === 1) continue;
    celle.forEach((x, i) => { const k = testi[i].indexOf(","); x.textContent = ""; x.classList.add("q-numero");
      x.append(h("span", {class: "q-int", style: `min-width:${L}ch`, text: k < 0 ? testi[i] : testi[i].slice(0, k)}), k < 0 ? "" : testi[i].slice(k)); });
  }
}
/* Una diteggiatura (1-2-3-1-2-3-4-5), una successione di gradi (IV–V–I) o di note (la-do♯-mi) non si spezza a fine riga:
   resta intera in uno span, sullo schermo e sulla carta. Il testo resta lo stesso, carattere per carattere. */
const INTERO = /[^\s()«»"“”,;:|]+(?:[-–][^\s()«»"“”,;:|.]+)+/g;
const DITA = /^[1-5](?:-[1-5])+$/; // una diteggiatura: solo dita e trattini
function interi(el){
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodi = [];
  for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/[-–]/.test(n.nodeValue) && !n.parentElement.closest("a,code,pre,.intero")) nodi.push(n);
  for (const n of nodi){
    const txt = n.nodeValue, fr = document.createDocumentFragment(); let i = 0;
    for (const m of txt.matchAll(INTERO)){
      if (m[0].length > 31) continue;
      fr.append(txt.slice(i, m.index), h("span", {class: DITA.test(m[0]) ? "intero dita" : "intero", text: m[0]})); i = m.index + m[0].length;
    }
    if (i){ fr.append(txt.slice(i)); n.replaceWith(fr); }
  }
}
/* Dopo il disegno: una tabella più larga della pagina scorre di lato, con la prima colonna ferma (quaderno.css, .scorre). */
const aFine = w => w.toggleAttribute("data-fine", w.scrollLeft + w.clientWidth >= w.scrollWidth - 2);
export function tabelleLarghe(radice){
  (radice || document).querySelectorAll(".q-tab").forEach(w => {
    w.classList.remove("scorre", "primo");
    // la prima colonna (il nome della riga) resta su una riga, se la tabella ci sta lo stesso e non diventa più alta
    const alto = w.offsetHeight; w.classList.add("primo");
    if (w.scrollWidth > w.clientWidth + 1 || w.offsetHeight > alto) w.classList.remove("primo");
    const scorre = w.scrollWidth > w.clientWidth + 1;
    w.classList.toggle("scorre", scorre);
    if (scorre){
      w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", "Tabella larga: scorre di lato"); aFine(w);
      if (!w.dataset.ascolta){ w.dataset.ascolta = "1"; w.addEventListener("scroll", () => aFine(w), {passive: true}); }
    } else { w.removeAttribute("tabindex"); w.removeAttribute("role"); w.removeAttribute("aria-label"); w.removeAttribute("data-fine"); }
  });
}
/* «§2.6» nel testo diventa un collegamento a quel paragrafo (dentro la frase, come un rimando di un libro). */
function rimandi(el){
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodi = [];
  for (let n = tw.nextNode(); n; n = tw.nextNode()) if (/§\s?\d+\.\d+/.test(n.nodeValue) && !n.parentElement.closest("a,button,code")) nodi.push(n);
  for (const n of nodi){
    const fr = document.createDocumentFragment(), txt = n.nodeValue, re = /§\s?(\d+\.\d+)/g; let i = 0;
    for (let m = re.exec(txt); m; m = re.exec(txt)){
      if (!paragrafo(m[1])) continue;
      fr.append(txt.slice(i, m.index), h("a", {class: "q-ref", href: "#par-" + m[1], "data-act": "vai", "data-vista": "par-" + m[1]}, "§" + m[1]));
      i = m.index + m[0].length;
    }
    fr.append(txt.slice(i)); n.replaceWith(fr);
  }
}
const ricco = t => { const out = [], re = /\*\*([^*]+)\*\*/g; let i = 0, m; t = str(t); while ((m = re.exec(t))){ if (m.index > i) out.push(t.slice(i, m.index)); out.push(h("b", {text: m[1]})); i = re.lastIndex; } if (i < t.length) out.push(t.slice(i)); return out; };

/* ---------- figure ---------- */
const SVGNS = "http://www.w3.org/2000/svg";
function s(tag, attrs, text){ const n = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) n.setAttribute(k, v); if (text != null) n.textContent = text; return n; }
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(name){ const m = /^([A-G])([#b]?)(-?\d)$/.exec(str(name).trim()); return m ? (Number(m[3]) + 1) * 12 + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) : null; }
/* La tastiera di una figura: «note» in rosso (pieno), «note_b» in blu (tratteggiato); «passi» scrive T e S sopra i tasti. */
export function tastiera(fig){
  let lo = midi(fig.da), hi = midi(fig.a);
  if (lo == null || hi == null || hi <= lo) return null;
  const nero = m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
  if (nero(lo)) lo -= 1; if (nero(hi)) hi += 1;
  const W = 24, H = 96, BW = 14, BH = 60, TOP = fig.passi ? 20 : 4;
  const a = new Map(), b = new Map();
  for (const [k, v] of Object.entries(fig.note || {})){ const m = midi(k); if (m != null) a.set(m, str(v)); }
  for (const [k, v] of Object.entries(fig.note_b || {})){ const m = midi(k); if (m != null) b.set(m, str(v)); }
  const bianchi = [], centri = new Map();
  for (let m = lo; m <= hi; m++) if (!nero(m)) bianchi.push(m);
  // il tratteggio della mano «in blu» è uno solo per la pagina (#q-tratteggio, in quaderno.html): i colori li dà il foglio di stile
  // un tasto bianco non supera i 2,4rem: una figura di poche note non diventa enorme sul telefono aperto
  const svg = s("svg", {class: "q-kb", viewBox: `0 0 ${bianchi.length * W + 2} ${TOP + H + 2}`, role: "img", style: `max-width:${(bianchi.length * 2.4).toFixed(1)}rem`});
  const etichetta = (x, y, cls, txt, fondo) => {
    const w = Math.max(11, str(txt).length * 7 + 4);
    return [fondo ? s("rect", {x: x - w / 2, y: y - 11, width: w, height: 14, rx: 2, class: "q-kb-fondo"}) : null, s("text", {x, y, class: cls}, txt)].filter(Boolean);
  };
  bianchi.forEach((m, i) => {
    const x = 1 + i * W, cls = "q-kw" + (a.has(m) ? " a" : b.has(m) ? " b" : "");
    svg.append(s("rect", {x, y: TOP, width: W, height: H, rx: 2, class: cls}));
    centri.set(m, x + W / 2);
    const lab = a.get(m) ?? b.get(m);
    if (lab != null) svg.append(...etichetta(x + W / 2, TOP + H - 9, a.has(m) ? "q-lab a" : "q-lab b", lab, !a.has(m)));
  });
  bianchi.forEach((m, i) => {
    const n = m + 1;
    if (n > hi || !nero(n)) return;
    const x = 1 + (i + 1) * W - BW / 2, cls = "q-kn" + (a.has(n) ? " a" : b.has(n) ? " b" : "");
    svg.append(s("rect", {x, y: TOP, width: BW, height: BH, rx: 1.5, class: cls}));
    centri.set(n, x + BW / 2);
    const lab = a.get(n) ?? b.get(n);
    if (lab != null) svg.append(...etichetta(x + BW / 2, TOP + BH - 8, "q-labn" + (a.has(n) ? " a" : " b"), lab, !a.has(n)));
  });
  if (fig.passi){
    const ms = [...a.keys()].sort((x, y) => x - y);
    for (let i = 1; i < ms.length; i++){
      const d = ms[i] - ms[i - 1], x = (centri.get(ms[i]) + centri.get(ms[i - 1])) / 2;
      svg.append(s("text", {x, y: 14, class: "q-passo"}, d === 2 ? "T" : d === 1 ? "S" : String(d)));
    }
  }
  const nomi = [...a.values(), ...b.values()].join(", ");
  svg.setAttribute("aria-label", "Tastiera" + (nomi ? ": " + nomi : ""));
  return svg;
}
/* Il circolo delle quinte fermo (la stampa, o dove manca lo schema): 12 righe [maggiore, minore, alterazioni], « / » va a capo. */
export function circolo(fig){
  const v = arr(fig.voci);
  if (v.length !== 12) return null;
  const svg = s("svg", {class: "q-circ", viewBox: "-172 -172 344 344", role: "img", "aria-label": "Circolo delle quinte: " + v.map(x => str(arr(x)[0])).join(", ")});
  const scrivi = (x, y, txt, cls) => {
    const righe = str(txt).split(" / "), el = s("text", {x, y, class: cls});
    if (righe.length === 1) el.textContent = righe[0];
    else righe.forEach((r, i) => el.append(s("tspan", {x, dy: i === 0 ? "-0.55em" : "1.1em"}, r)));
    return el;
  };
  [128, 92, 56].forEach(r => svg.append(s("circle", {cx: 0, cy: 0, r, class: r === 128 ? "q-c-bordo" : "q-c-linea"})));
  for (let i = 0; i < 12; i++){
    const g = (i * 30 - 105) * Math.PI / 180;
    svg.append(s("line", {x1: (56 * Math.cos(g)).toFixed(1), y1: (56 * Math.sin(g)).toFixed(1), x2: (128 * Math.cos(g)).toFixed(1), y2: (128 * Math.sin(g)).toFixed(1), class: "q-c-linea"}));
  }
  v.forEach((r, i) => {
    const g = (i * 30 - 90) * Math.PI / 180, c = Math.cos(g), sn = Math.sin(g), [mag, min, alt] = arr(r);
    svg.append(scrivi((110 * c).toFixed(1), (110 * sn).toFixed(1), mag, "q-c-mag"), scrivi((74 * c).toFixed(1), (74 * sn).toFixed(1), min, "q-c-min"), scrivi((152 * c).toFixed(1), (152 * sn).toFixed(1), alt, "q-c-alt"));
  });
  return svg;
}
/* La notazione si disegna con abcjs, che si carica alla prima figura (è grande): disegnaAbc la ridisegna anche al cambio di tema. */
const abcBox = abc => h("div", {class: "q-abc", "data-abc": str(abc), role: "img", "aria-label": "Notazione musicale"});
/* abcjs scriverebbe accordi, diteggiature e sillabe in Helvetica e Times: le direttive in testa gli danno il carattere del
   testo (sulla carta quello statico), con B Segni per ♯ e °, e misura le scritte con quello. Le misure restano le sue.
   Il titolo (T:) non si disegna: lo dicono già il titolo dell'esempio o la didascalia, e una riga lunga uscirebbe dal margine. */
const SCRITTE = ["gchordfont", "annotationfont", "vocalfont", "wordsfont", "textfont", "tempofont", "titlefont", "subtitlefont",
  "composerfont", "partsfont", "measurefont", "voicefont", "infofont", "historyfont", "repeatfont"];
const conCaratteri = (abc, nero) => SCRITTE.map(k => `%%${k} "${nero ? "B Literata Carta" : "B Literata"}, B Segni, serif"`).join("\n") + "\n"
  + String(abc || "").split("\n").filter(r => !/^T:/.test(r.trim())).join("\n");
export function disegnaAbc(radice, nero){
  const boxes = [...(radice || document).querySelectorAll(".q-abc[data-abc]")];
  if (!boxes.length) return Promise.resolve();
  return abcjs().then(A => {
    let ink = "#111111";
    if (!nero){ const p = h("span", {style: "position:absolute;visibility:hidden;color:var(--c-testo)"}); document.body.append(p); ink = getComputedStyle(p).color; p.remove(); }
    boxes.forEach(el => {
      try { A.renderAbc(el, conCaratteri(el.getAttribute("data-abc"), nero || !!el.closest(".q-carta")), {responsive: "resize", staffwidth: 460, scale: 1, foregroundColor: ink, paddingleft: 0, paddingright: 0, paddingtop: 4, paddingbottom: 4}); }
      catch(e){ el.replaceChildren(h("p", {class: "t-nota", text: "Questa notazione non è leggibile."})); }
    });
  }, () => boxes.forEach(el => el.replaceChildren(h("p", {class: "t-nota", text: "La notazione non si è caricata: serve la rete almeno la prima volta."}))));
}

/* ---------- blocchi ---------- */
function nota(b, o){
  const q = b.domanda ? domanda(b.domanda) : null;
  const corpo = md(b.md, o);
  const primo = corpo.querySelector("p");
  const tipo = h("b", {class: "q-nota__tipo"}, (ESITO[str(b.esito)] || "precisazione") + ". ");
  if (primo) primo.prepend(tipo); else corpo.prepend(h("p", null, tipo));
  return h("div", {class: "q-nota"}, corpo,
    q && str(q.stato) === "risolta" && str(q.risposta) ? h("p", null, h("b", null, "Risposta: "), str(q.risposta)) : q ? h("p", {class: "t-nota", text: "Nell'elenco dei punti da chiarire."}) : null,
    b.fonte ? h("p", {class: "t-nota", text: "Fonte: " + str(b.fonte)}) : null);
}
/* Griglia di battute: una casella per battuta (numero, grado, sigla); una battuta con due accordi è divisa a metà. */
function griglia(b){
  let n = 1;
  const righe = arr(b.righe).map(r => {
    const batt = arr(r.battute), volte = Number(r.volte) > 1 ? Number(r.volte) : 1, da = n;
    n += batt.length * volte;
    return h("div", {class: "q-g-riga"},
      (r.etichetta || volte > 1) ? h("p", {class: "q-g-et"}, h("span", {text: str(r.etichetta)}), volte > 1 ? h("span", {class: "q-g-volte", text: "× " + volte}) : null) : null,
      h("div", {class: "q-g-batt", role: "list"}, ...batt.map((m, i) =>
        h("div", {class: "q-g-b" + (arr(m).length > 1 ? " due" : ""), role: "listitem"},
          h("span", {class: "q-g-n", text: String(da + i)}),
          ...arr(m).map(x => h("span", {class: "q-g-acc"}, h("span", {class: "q-g-gr", text: str(arr(x)[0])}), h("b", {text: str(arr(x)[1])})))))));
  });
  return h("div", {class: "q-griglia"}, h("p", {class: "q-g-tit"}, h("b", {text: str(b.titolo)}), b.sotto ? h("span", {text: " " + str(b.sotto)}) : null), ...righe);
}
/* I blocchi di un paragrafo. Sullo schermo il circolo delle quinte che ha il suo schema diventa lo schema da toccare. */
export function blocchi(w, o = {}){
  const num = numeri(), sch = o.carta ? [] : schemiDelParagrafo(w.num);
  const usati = new Set();
  const out = arr(w.s.blocchi).map(b => {
    if (!b || typeof b !== "object") return null;
    const t = str(b.tipo);
    if (t === "testo") return md(b.md, o);
    if (t === "nota") return nota(b, o);
    if (t === "figura"){
      const f = b.figura || {}, ft = str(f.tipo);
      const cap = h("figcaption", null, h("b", null, `Figura ${num.get(b) || ""}. `), perCarta(b.didascalia, o));
      const schemaCircolo = ft === "circolo" ? sch.find(x => x.motore === "circolo") : null;
      if (schemaCircolo){ usati.add(schemaCircolo); return h("figure", {class: "q-fig q-fig--schema"}, inFigura(schemaCircolo), cap); }
      const dentro = ft === "tastiera" ? tastiera(f) : ft === "abc" ? abcBox(f.abc) : ft === "circolo" ? circolo(f) : null;
      return h("figure", {class: "q-fig"}, dentro ? h("div", {class: "q-fig__disegno"}, dentro) : null, cap);
    }
    if (t === "esempio") return h("div", {class: "q-esempio"},
      h("p", {class: "q-esempio__titolo"}, h("b", null, `Esempio ${num.get(b) || ""}. `), h("em", {text: str(b.titolo)})),
      md(b.md, o), b.abc ? h("figure", {class: "q-fig"}, h("div", {class: "q-fig__disegno"}, abcBox(b.abc))) : null);
    if (t === "oltre") return h("aside", {class: "q-oltre"}, h("p", {class: "q-oltre__titolo", text: "Approfondimento"}), md(b.md, o),
      b.abc ? h("figure", {class: "q-fig"}, h("div", {class: "q-fig__disegno"}, abcBox(b.abc))) : null);
    if (t === "griglia") return griglia(b);
    return b.md ? md(b.md, o) : null;
  });
  return {nodi: out, usati};
}
export function verifiche(sez, o = {}){
  const vs = arr(sez.verifiche).filter(v => v && str(v.md));
  if (!vs.length || o.carta) return null;
  return h("details", {class: "c-dettaglio q-verifiche"},
    h("summary", null, "Fonti e verifiche", h("span", {class: "c-conteggio", text: " " + vs.length})),
    h("ul", {class: "q-verifiche__lista"}, vs.map(v => h("li", null, h("span", {class: "q-metodo", text: METODO[str(v.metodo)] || "verifica"}), md(v.md, o)))));
}
export { ricco };
