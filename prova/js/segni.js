/* segni.js — i segni d'incisione di «Edizione» (scelta del 15/12/2026), disegnati in SVG a pixel interi.
   Portati da strumenti/segni.py della proposta (leggio-nuova/identita/d2-edizione). Proporzioni dalle regole dell'incisione,
   in spazi di rigo (sp): linea del rigo 0,13 sp; testa di nota 1,18 × 1 sp, inclinata; gambo 3,5 sp; punti di ripresa negli
   spazi 2 e 3. Lo spazio orizzontale cresce di radice di 2 quando la durata raddoppia.
   Regola comune dei colori: adesso = inchiostro pieno (o rosso, al leggio), fatto = quieto, dopo = matita.
   Ogni funzione rende una stringa SVG (solo numeri e testi dati qui, passati da esc); svg() la fa diventare un nodo. */
import { esc } from "./teoria.js";
import { PF, NOME } from "./marchio.js";

const r = x => Math.round(x);
const f2 = x => (Math.round(x * 100) / 100).toString();
const rect = (x, y, w, hh, cls) => `<rect class="${cls}" x="${r(x)}" y="${r(y)}" width="${Math.max(1, r(w))}" height="${Math.max(1, r(hh))}"/>`;
function avvolgi(w, hh, body, cls, label){
  const aria = label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true" focusable="false"';
  return `<svg class="${cls}" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}"${aria} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}
/* Da stringa a nodo. */
export function svg(s){ const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstElementChild; }

/* ---------- numeri romani e lettere di prova ---------- */
const ROM = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
export function romano(n){ n = Math.floor(Number(n) || 0); if (n <= 0) return String(n); let s = ""; for (const [v, c] of ROM) while (n >= v){ s += c; n -= v; } return s; }
export const LETTERE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const lettera = i => LETTERE[i] || String(i + 1);
/* La lettera di una fase accanto al suo nome, se il nome non finisce già con lei («Sezione A»): altrimenti niente. */
export const letteraAccanto = (i, nome) => { const L = lettera(i); return new RegExp("\\s" + L + "$").test(nome || "") ? "" : L; };

/* ---------- segni in riga di testo ---------- */
function testa(cx, cy, sp, cls){
  const rx = 0.59 * sp * 1.04, ry = 0.40 * sp * 1.04;
  return `<ellipse class="${cls}" cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(rx)}" ry="${f2(ry)}" transform="rotate(-20 ${f2(cx)} ${f2(cy)})"/>`;
}
/* ♩ disegnata: testa inclinata e gambo in su, alta hh px. */
export function semiminima(hh = 22, cls = "segno"){
  const sp = hh / 3.9, w = r(sp * 1.35) + 1, cx = sp * 0.62, cy = hh - sp * 0.5, gx = cx + 0.59 * sp * 1.04 * 0.92 - 1.2;
  return avvolgi(w, hh, testa(cx, cy, sp, "pieno") + `<rect class="pieno" x="${f2(gx)}" y="0.5" width="1.5" height="${f2(cy - 0.5)}"/>`, cls);
}
/* Stanghette di ripresa ‖: e :‖ per una riga di testo (spessa 4, sottile 1, punti di 4,6). */
export function ripresa(verso = "inizio", hh = 24, cls = "segno ripresa"){
  const spessa = 4, sottile = 1, gap = 2, rp = 2.3, w = spessa + gap + sottile + 3 + 2 * rp + 1, y1 = hh * 0.35, y2 = hh * 0.65;
  let body;
  if (verso === "inizio"){
    const xd = spessa + gap + sottile + 3 + rp;
    body = rect(0, 0, spessa, hh, "pieno") + rect(spessa + gap, 0, sottile, hh, "pieno") +
      `<circle class="pieno" cx="${xd.toFixed(1)}" cy="${y1.toFixed(1)}" r="${rp}"/><circle class="pieno" cx="${xd.toFixed(1)}" cy="${y2.toFixed(1)}" r="${rp}"/>`;
  } else {
    const x0 = 2 * rp + 3;
    body = `<circle class="pieno" cx="${(rp + 0.5).toFixed(1)}" cy="${y1.toFixed(1)}" r="${rp}"/><circle class="pieno" cx="${(rp + 0.5).toFixed(1)}" cy="${y2.toFixed(1)}" r="${rp}"/>` +
      rect(x0, 0, sottile, hh, "pieno") + rect(x0 + sottile + gap, 0, spessa, hh, "pieno");
  }
  return avvolgi(r(w), hh, body, cls);
}
/* La corona (fermata): arco a mezzaluna, spesso in cima e sottile alle punte, col punto grosso al centro. */
export function corona(w = 30, cls = "segno corona"){
  const hh = r(w * 0.58), cx = w / 2, base = hh - 0.6, rox = w / 2 - 0.3, roy = hh - 1.0, rix = rox - 1.3, riy = roy - 4.6;
  const d = `M${f2(cx - rox)},${f2(base)} A${f2(rox)},${f2(roy)} 0 0 1 ${f2(cx + rox)},${f2(base)} L${f2(cx + rix)},${f2(base)} A${f2(rix)},${f2(riy)} 0 0 0 ${f2(cx - rix)},${f2(base)} Z`;
  return avvolgi(w, hh, `<path class="pieno" d="${d}"/><circle class="pieno" cx="${f2(cx)}" cy="${f2(base - 2.9)}" r="2.8"/>`, cls);
}

/* ---------- le note del rigo ---------- */
function ellisse(cx, cy, rx, ry, gradi){
  const t = gradi * Math.PI / 180, dx = rx * Math.cos(t), dy = rx * Math.sin(t);
  return `M${f2(cx - dx)},${f2(cy - dy)} A${f2(rx)},${f2(ry)} ${gradi.toFixed(1)} 1 0 ${f2(cx + dx)},${f2(cy + dy)} A${f2(rx)},${f2(ry)} ${gradi.toFixed(1)} 1 0 ${f2(cx - dx)},${f2(cy - dy)} Z`;
}
/* Una nota: "semibreve", "minima" o "semiminima", testa centrata in (cx, cy); gambo in giù (rigo della sessione e battiti). */
function nota(valore, cx, cy, sp, cls, extra = ""){
  const out = [];
  if (valore === "semibreve"){
    const rx = 0.84 * sp, ry = 0.52 * sp;
    out.push(`<path class="${cls}" fill-rule="evenodd"${extra} d="${ellisse(cx, cy, rx, ry, 0)} ${ellisse(cx, cy, 0.40 * sp, 0.30 * sp, 58)}"/>`);
    return {s: out.join(""), rx};
  }
  const rx = 0.59 * sp, ry = 0.47 * sp;
  if (valore === "minima") out.push(`<path class="${cls}" fill-rule="evenodd"${extra} d="${ellisse(cx, cy, rx, ry, -22)} ${ellisse(cx, cy, 0.46 * sp, 0.18 * sp, -36)}"/>`);
  else out.push(`<path class="${cls}"${extra} d="${ellisse(cx, cy, rx, ry, -22)}"/>`);
  const stw = Math.max(1, Math.round(0.12 * sp * 2) / 2), lung = 3.5 * sp, gx = cx - rx + 0.35;
  out.push(`<rect class="${cls}"${extra} x="${f2(gx)}" y="${f2(cy + 0.15 * sp)}" width="${stw}" height="${f2(lung - 0.15 * sp)}"/>`);
  return {s: out.join(""), rx};
}
const punto = (cx, cy, sp, cls) => `<circle class="${cls}" cx="${f2(cx)}" cy="${f2(cy - 0.5 * sp)}" r="${f2(0.17 * sp + 0.4)}"/>`;
/* La legatura fra due teste, sotto (i gambi vanno in giù, quindi la legatura sta dalla parte delle teste: sopra). */
const legatura = (x1, x2, y, sp, cls) => `<path class="${cls}" d="M${f2(x1)},${f2(y)} Q${f2((x1 + x2) / 2)},${f2(y - 1.1 * sp)} ${f2(x2)},${f2(y)} Q${f2((x1 + x2) / 2)},${f2(y - 0.8 * sp)} ${f2(x1)},${f2(y)} Z"/>`;
/* I minuti di un blocco in valori: la semiminima vale un minuto. 1 ♩ · 2 minima · 3 minima col punto · 4 semibreve ·
   6 semibreve col punto; gli altri sono due note legate (5 = 4 + 1, 7 = 6 + 1, 8 = 4 + 4); oltre 8 restano 8, e l'etichetta dice i minuti. */
function valori(m){
  m = Math.max(1, Math.round(m));
  const uno = {1: [["semiminima", 0]], 2: [["minima", 0]], 3: [["minima", 1]], 4: [["semibreve", 0]], 6: [["semibreve", 1]]};
  if (uno[m]) return uno[m];
  if (m === 5) return [["semibreve", 0], ["semiminima", 0]];
  if (m === 7) return [["semibreve", 1], ["semiminima", 0]];
  return [["semibreve", 0], ["semibreve", 0]];
}

/* ---------- il rigo della sessione ----------
   Una battuta per blocco, una nota per battuta (o due legate), la semiminima vale un minuto. La battuta di adesso ha le linee
   in inchiostro pieno e la lettera di prova (il numero romano del blocco) sopra la sua stanghetta; ciò che è fatto è quieto,
   ciò che viene dopo è a matita. o: {minuti: [..], stati: ["fatto"|"adesso"|"dopo"], numero, w, sp, etichetta}. */
export function rigoSessione(o){
  const minuti = o.minuti, stati = o.stati, w = Math.max(160, r(o.w || 498)), sp = o.sp || 12, box = 26, altBox = 24;
  const adesso = stati.indexOf("adesso");
  const top = altBox + 9, hRigo = 4 * sp + 1, mid = top + 2 * sp, H = r(mid + 3.5 * sp + 2), finale = 9, utile = w - 1 - finale;
  const pesi = minuti.map(m => Math.sqrt(Math.max(1, Math.min(8, m)))), tot = pesi.reduce((a, b) => a + b, 0) || 1;
  let xs = [1]; for (const p of pesi) xs.push(xs[xs.length - 1] + utile * p / tot);
  xs = xs.map(r); xs[xs.length - 1] = w - finale;
  const b = [];
  for (let i = 0; i < minuti.length; i++){
    const c = i === adesso ? "pieno" : "rigo";
    for (let k = 0; k < 5; k++) b.push(rect(xs[i], top + k * sp, xs[i + 1] - xs[i], 1, c));
  }
  for (let i = 0; i < minuti.length; i++) b.push(rect(i ? xs[i] : 0, top, 1, hRigo, adesso >= 0 && (i === adesso || i === adesso + 1) ? "pieno" : "rigo"));
  const cFin = adesso === minuti.length - 1 ? "pieno" : "rigo", xf = w - finale;
  b.push(rect(xf, top, 1, hRigo, cFin), rect(xf + 3, top, 6, hRigo, cFin));
  minuti.forEach((m, i) => {
    const c = stati[i] === "adesso" ? "pieno" : stati[i] === "fatto" ? "fatto" : "dopo", V = valori(m), largo = xs[i + 1] - xs[i];
    const passo = V.length > 1 ? Math.min(largo * 0.45, 2.6 * sp) : 0;
    let x = xs[i] + 1.3 * sp + (V[0][0] === "semibreve" ? 0.84 * sp : 0.62 * sp), prima = null;
    V.forEach(([v, pt], j) => {
      const n = nota(v, x, mid + 0.5, sp, c);
      b.push(n.s);
      if (pt) b.push(punto(x + n.rx + 0.55 * sp, mid + 0.5, sp, c));
      if (prima) b.push(legatura(prima.x + prima.rx * 0.6, x - n.rx * 0.6, mid - 0.45 * sp, sp, c));
      prima = {x, rx: n.rx};
      x += passo;
    });
  });
  if (adesso >= 0){
    const bx = xs[adesso];
    b.push(`<rect class="filo-pieno" x="${bx + 1}" y="1" width="${box - 2}" height="${altBox - 2}" stroke-width="2" fill="none"/>`);
    b.push(`<text class="prova-t" x="${(bx + box / 2).toFixed(1)}" y="${(altBox - 6.5).toFixed(1)}" text-anchor="middle">${esc(o.numero || "")}</text>`);
  }
  return avvolgi(w, H, b.join(""), "rigo-sessione", o.etichetta);
}

/* ---------- il rigo dei battiti, al leggio ----------
   Una battuta in ripresa con la casella di volta sopra e una semiminima per battito: i suonati quieti, quello di adesso
   rosso con l'accento (>), quelli dopo a matita. Le note hanno data-k: segnaBattito() cambia solo le classi.
   Nel preavviso (o.giu: l'ultima battuta prima di una fase nuova) al posto dell'accento ogni nota porta il suo numero, 4 3 2 1,
   come i tempi scritti sopra il rigo nei libri per lo studio: quello di adesso rosso e pieno.
   o: {w, sp, battiti, adesso, volta (il numero dopo la parola, o null), parola («volta» o «fase»), fVolta, ripresa (true se la volta si ripete), giu}. */
export function rigoBattiti(o){
  const w = Math.max(200, r(o.w || 498)), sp = o.sp || 18, n = Math.max(1, o.battiti || 4), lin = 2, sottile = 2, spessa = 8, gap = 4;
  const rp = 0.25 * sp, fV = o.fVolta || 30, conVolta = !!o.volta, gancio = conVolta ? r(fV * 1.6) : 0;
  const top = conVolta ? 1 + gancio + r(fV) : r(1.4 * sp), hRigo = 4 * sp + lin, mid = top + 2 * sp + lin / 2, H = r(mid + 3.5 * sp + 2);
  const b = [], rip = o.ripresa !== false;
  if (conVolta){
    const vx1 = w - spessa - gap - sottile;
    b.push(rect(0, 1, 2, gancio, "pieno"), rect(0, 1, vx1, 2, "pieno"), rect(vx1 - 2, 1, 2, gancio, "pieno"));
    b.push(`<text class="volta-t" x="${r(fV * 0.53)}" y="${r(1 + gancio * 0.78)}" font-size="${fV}">${esc(o.parola || "volta")} <tspan class="forte">${esc(o.volta)}</tspan></text>`);
  }
  for (let k = 0; k < 5; k++) b.push(rect(0, top + k * sp, w, lin, "rigo"));
  const yp = [top + 1.5 * sp + lin / 2, top + 2.5 * sp + lin / 2];
  let xd = spessa + gap + sottile + 5 + rp, xd2 = w - spessa - gap - sottile - 5 - rp;
  if (rip){
    b.push(rect(0, top, spessa, hRigo, "pieno"), rect(spessa + gap, top, sottile, hRigo, "pieno"));
    for (const y of yp) b.push(`<circle class="pieno" cx="${xd.toFixed(1)}" cy="${y.toFixed(1)}" r="${rp.toFixed(1)}"/>`);
    const xe = w - spessa;
    b.push(rect(xe, top, spessa, hRigo, "pieno"), rect(xe - gap - sottile, top, sottile, hRigo, "pieno"));
    for (const y of yp) b.push(`<circle class="pieno" cx="${xd2.toFixed(1)}" cy="${y.toFixed(1)}" r="${rp.toFixed(1)}"/>`);
  } else {
    b.push(rect(0, top, sottile, hRigo, "pieno"), rect(w - sottile, top, sottile, hRigo, "pieno"));
    xd = sottile; xd2 = w - sottile;
  }
  const xIn = xd + 2.2 * sp, xFi = xd2 - 2.4 * sp, passo = n > 1 ? (xFi - xIn) / (n - 1) : 0;
  for (let k = 0; k < n; k++){
    const cx = n > 1 ? xIn + k * passo : (xIn + xFi) / 2;
    b.push(`<g class="battito" data-k="${k}" data-stato="${k === o.adesso ? "adesso" : k < o.adesso ? "fatto" : "dopo"}">`);
    b.push(nota("semiminima", cx, mid, sp, "nota").s);
    const ay = top - 0.9 * sp, aw = 1.35 * sp, ah = 0.38 * sp;
    if (o.giu) b.push(`<text class="giu-t" x="${cx.toFixed(1)}" y="${(top - 0.15 * sp).toFixed(1)}" text-anchor="middle" font-size="${Math.max(24, r(0.8 * fV))}">${n - k}</text>`);
    else b.push(`<path class="accento-l" d="M${(cx - aw / 2).toFixed(1)},${(ay - ah).toFixed(1)} L${(cx + aw / 2).toFixed(1)},${ay.toFixed(1)} L${(cx - aw / 2).toFixed(1)},${(ay + ah).toFixed(1)}" fill="none" stroke-width="${(0.2 * sp).toFixed(1)}" stroke-linecap="butt" stroke-linejoin="miter"/>`);
    b.push("</g>");
  }
  return avvolgi(w, H, b.join(""), "rigo-battiti", o.etichetta);
}
/* Il battito di adesso cambia senza ridisegnare: solo lo stato di ogni nota. */
export function segnaBattito(el, adesso){
  if (!el) return;
  for (const g of el.querySelectorAll(".battito")){
    const k = +g.dataset.k;
    g.dataset.stato = k === adesso ? "adesso" : k < adesso ? "fatto" : "dopo";
  }
}

/* ---------- il nome e il segno ----------
   «Leggio» a sei pesi (pp … ff) e «pf» (p corsiva sottile, f corsiva piena, la f nel rosso): disegnati, non scritti, perché
   sono un marchio; i tracciati li scrive strumenti/marchio.py in marchio.js. Prendono il colore del testo (currentColor). */
export function nomeLeggio(corpo = 20, cls = "marchio"){
  const N = NOME[corpo >= 30 ? 40 : 20], w = (N.w * corpo).toFixed(1), hh = (N.h * corpo).toFixed(1);
  return svg(`<svg class="${cls}" width="${w}" height="${hh}" viewBox="${N.vb}" role="img" aria-label="Leggio" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="${N.d}"/></svg>`);
}
export function segnoPf(alto = 48, cls = "segno-pf"){
  const w = (PF.w / PF.h * alto).toFixed(1);
  return svg(`<svg class="${cls}" width="${w}" height="${alto}" viewBox="${PF.vb}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path class="pf-p" fill="currentColor" d="${PF.p}"/><path class="pf-f" d="${PF.f}"/></svg>`);
}
