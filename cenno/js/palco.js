/* palco.js — gli strumenti di un esercizio: il quiz dei gradi, gli accordi sospesi, il metronomo libero, la scelta
   della scala, il tempo, il giro di accordi in pausa. Li usano gli esercizi da leggere, la scheda e la pausa. */
import { st, R } from "./stato.js";
import { bpmOf, valOf, giroOf, chordsOf, isMetro, scSel, scTons, qz, sk } from "./blocchi.js";
import { wi, fromWi, scala, tonNome, scArmatura, keyInfo, grado, inScale, triade, GR_NOMI, GR_TIPI, ROM, ORD } from "./teoria.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { h, $, $$, azione, scelta, svg, dettaglio } from "./dom.js";
import { nuovo } from "./flusso.js";
import { audio, chord } from "./suono.js";

/* ---------- Lo strumento di un esercizio da leggere ---------- */
export function palco(b){
  if (b.widget && b.widget.tipo === "gradi") return gradi(b);
  if (b.widget && b.widget.tipo === "sus") return susEl();
  if (b.widget && b.widget.tipo === "diesis") return daControllare(b.widget.scale.map(t => [nomeTon(t), null, scalaKb(t)]));
  if (b.widget && b.widget.tipo === "righi") return daControllare(b.widget.scale.map((t, i) => [`Rigo ${i + 1}`, rigo(i + 1), scalaKb(t, true)]));
  if (isMetro(b)) return metroEl(b);
  return null;
}
const kbEl = (lo, hi, segni, label, id) => h("div", {class: "kb-box", id}, svg(kbGrande(lo, hi, segni, {...VICINO, nomi: true, tocca: true, label})));

/* ---------- Prima lo dici, poi tocchi e controlli (spiega.js) ----------
   Una voce per scala: la risposta, coi tasti della scala, è dietro un tocco. */
const nomeTon = t => { const n = scala(t)[0].nome; return n.charAt(0).toUpperCase() + n.slice(1); };
const daControllare = V => h("div", {class: "c-elenco controlla"}, V.map(([nome, sopra, sotto]) => dettaglio([h("span", null, nome), sopra], sopra ? {class: "con-rigo"} : null, sotto)));
function scalaKb(t, conNome){
  const s = scala(t), note = s.concat({m: s[0].m + 12, nome: s[0].nome}), D = s.filter(n => n.nome.includes("♯")), arm = scArmatura(t).replace(/^.*?: /, "").replace(/ /g, ", ");
  return [h("p", {class: "t-corpo"}, conNome ? h("b", null, `${nomeTon(t)} maggiore. `) : null, D.length ? `${D.length} diesis: ${arm}.` : "Nessun diesis: solo tasti bianchi."),
    kbEl(note[0].m, note[7].m, note.map(n => ({m: n.m, f: "", h: "r", k: n.nome.includes("♯") ? "ora" : "pos", nome: n.nome})), `La scala di ${s[0].nome}: ${note.map(n => n.nome).join(", ")}`)];
}
/* Il rigo con la chiave di violino e i primi n diesis, ognuno sulla sua linea o nel suo spazio. I due segni sono di Noto Music
   (The Noto Project Authors, SIL Open Font License 1.1), qui come tracciati. */
const CHIAVE = "M314 -801Q300 -854 291 -906Q282 -958 282 -1012Q282 -1059 288 -1100Q295 -1142 307 -1177Q320 -1217 341 -1252Q362 -1288 386 -1311Q409 -1334 427 -1334Q451 -1334 493 -1249Q514 -1206 524 -1156Q534 -1106 534 -1049Q534 -978 515 -908Q496 -837 460 -775Q423 -713 372 -666L407 -498Q422 -500 432 -501Q442 -502 447 -502Q508 -502 556 -468Q604 -433 632 -377Q661 -321 661 -254Q661 -177 622 -116Q582 -54 503 -25Q508 -8 532 117Q538 147 541 164Q544 182 545 195Q546 208 546 225Q546 275 522 314Q497 354 456 376Q414 398 363 398Q311 398 271 378Q231 359 208 324Q185 290 185 245Q185 197 212 165Q238 133 287 133Q329 133 356 164Q382 194 382 236Q382 272 357 299Q332 326 292 326H282Q308 365 364 365Q433 365 472 320Q511 275 511 205Q511 188 507 160Q503 131 493 91Q483 51 478 25Q472 -1 470 -12Q436 -2 390 -2Q304 -2 222 -52Q142 -102 96 -184Q50 -266 50 -361Q50 -451 91 -530Q132 -609 192 -675Q253 -741 314 -801ZM341 -826Q364 -838 390 -870Q416 -903 440 -945Q464 -987 479 -1030Q494 -1072 494 -1106Q494 -1142 483 -1163Q472 -1184 445 -1184Q421 -1184 398 -1162Q376 -1140 358 -1104Q341 -1067 331 -1022Q321 -977 321 -930Q321 -898 328 -872Q334 -846 341 -826ZM495 -55Q593 -97 593 -227Q593 -270 571 -306Q549 -341 512 -362Q475 -383 429 -383ZM398 -379Q371 -373 347 -354Q323 -334 308 -306Q294 -279 294 -248Q294 -223 307 -196Q320 -170 339 -154Q352 -142 365 -136Q380 -129 380 -123Q380 -120 370 -117Q332 -126 302 -151Q271 -176 254 -212Q236 -247 236 -287Q236 -330 254 -370Q271 -410 302 -442Q334 -474 374 -490L345 -641Q229 -547 174 -456Q120 -366 120 -277Q120 -212 154 -156Q188 -100 247 -66Q306 -31 380 -31Q400 -31 420 -35Q441 -39 464 -45Z", DIESIS = "M97 -46V-189L50 -177V-277L97 -290V-486H128V-298L195 -314V-509H226V-322L275 -333V-234L226 -220V-77L275 -89V14L226 26V214H195V34L128 52V247H97V59L50 71V-32ZM195 -70V-214L128 -197V-54Z";
export const QUOTE_DIESIS = [["fa♯", 8], ["do♯", 5], ["sol♯", 9], ["re♯", 6]]; // quanti mezzi spazi sopra la prima linea (mi)
function rigo(n){
  const S = 10, y = q => 68 - q * S / 2, D = QUOTE_DIESIS.slice(0, n);
  return svg(`<svg class="rigo" viewBox="0 0 146 84" role="img" aria-label="Chiave di violino con ${n} diesis: ${D.map(d => d[0]).join(", ")}">`
    + [0, 2, 4, 6, 8].map(q => `<path class="rigo__linea" d="M4 ${y(q)}H142"/>`).join("")
    + `<path class="rigo__segno" transform="translate(8 ${y(2)}) scale(.04)" d="${CHIAVE}"/>`
    + D.map(([, q], i) => `<path class="rigo__segno" transform="translate(${46 + i * 14} ${y(q)}) scale(.04)" d="${DIESIS}"/>`).join("") + "</svg>");
}

/* ---------- La scala: le dodici tonalità e le ottave ---------- */
export const scalaDetta = b => { const s = scSel(b); return `${scArmatura(s.ton)}, ${s.ott === 1 ? "1 ottava" : "2 ottave"}`; };
export function sceltaScala(b){
  const sel = scSel(b), fatte = (st.S.scalaFatte || {})[sk(b)] || [];
  return [h("div", {class: "c-filtri tonalita", role: "group", "aria-label": "Tonalità"}, scTons(b).map(t =>
      h("button", {type: "button", class: "c-filtro", "data-act": "scton", "data-v": t, "aria-pressed": t === sel.ton ? "true" : "false", "aria-label": tonNome(t) + (fatte.includes(t) ? ", già suonata oggi" : "")}, scala(t)[0].nome))),
    scelta("Ottave", "scott", [["1", "1 ottava"], ["2", "2 ottave"]], String(sel.ott)),
    fatte.length ? h("p", {class: "t-nota"}, "Oggi hai già suonato: " + fatte.map(t => scala(t)[0].nome).join(", ")) : null];
}
/* ---------- Il giro in pausa: la sequenza con i gradi e «Ti piace suonarlo?» ---------- */
export function giroSeq(b){
  const g = giroOf(b), C = chordsOf(g), K = keyInfo(g.ton), i = (st.S.giroPos[b.id] || 0) % C.length;
  return h("ol", {class: "giro", "aria-label": "Il giro, coi gradi"}, C.map((c, j) => h("li", {"aria-current": j === i ? "true" : null},
    h("b", null, c.disp), h("span", null, (inScale(c, K) && grado(c, K)) || "fuori"))));
}
export function giroInfo(b){
  const g = giroOf(b), K = keyInfo(g.ton);
  return [g.artista, K.nome, g.livello ? `livello ${g.livello}` : ""].filter(Boolean).join(", ");
}
export function gustoEl(b){
  const g = giroOf(b); if (g.esercizio) return null;
  return h("div", {class: "campo-scelta"}, h("p", {class: "etichetta"}, "Ti piace suonarlo?"),
    scelta("Ti piace suonarlo?", "gusto", [["si", "Sì"], ["forse", "Forse"], ["no", "No"]], st.S.gusto[g.id], {"data-id": g.id}));
}

/* ---------- Gradi della scala: quiz e tabella ---------- */
function gradi(b){
  const ton = b.widget.ton, q = qz(b.id), facile = !!b.widget.facile, v = st.S.gview[b.id] || (b.widget.vista && nuovo(b) ? b.widget.vista : "quiz"), out = [scelta("Quiz o tabella", "gview", [["quiz", "Quiz"], ["tab", "Tabella"]], v)];
  // «facile» (spiega.js): al posto dei nomi dei gradi, che nessuno ha spiegato, le tre note dell'accordo
  if (v === "tab" && facile) out.push(h("div", {class: "tab tab--facile"}, h("table", {class: "c-tabella"}, h("thead", null, h("tr", null, ["Grado", "Note", "Accordo"].map(x => h("th", {scope: "col"}, x)), h("th", {scope: "col"}, h("span", {class: "sr"}, "Ascolta")))),
    h("tbody", null, [0, 1, 2, 3, 4, 5, 6].map(i => h("tr", null, h("td", null, ROM[i]), h("td", null, triade(ton, i).map(x => x.nome).join(" ")), h("td", null, GR_TIPI[i]),
      h("td", null, azione("Ascolta", "tri", "quieta", {"data-i": i, "aria-label": `Ascolta l'accordo sul ${ORD[i]} grado`}))))))));
  else if (v === "tab") out.push(h("div", {class: "tab"}, h("table", {class: "c-tabella"}, h("thead", null, h("tr", null, ["Grado", "Nota", "Nome", "Accordo"].map(x => h("th", {scope: "col"}, x)), h("th", {scope: "col"}, h("span", {class: "sr"}, "Ascolta")))),
    h("tbody", null, [0, 1, 2, 3, 4, 5, 6].map(i => h("tr", null, h("td", null, ROM[i]), h("td", null, triade(ton, i)[0].nome), h("td", null, GR_NOMI[i]), h("td", null, GR_TIPI[i]),
      h("td", null, azione("Suona", "tri", "quieta", {"data-i": i, "aria-label": `Suona l'accordo sul ${ORD[i]} grado`}))))))));
  else if (R.ended){
    const errs = (st.S.qerr[b.id] || []).map((x, i) => x ? `${ROM[i]} ×${x}` : "").filter(Boolean);
    out.push(h("p", {class: "t-titolo-3"}, "Fatti tutti e 7 i gradi"), h("p", {class: "t-nota"}, errs.length ? "Sbagliati oggi: " + errs.join(", ") : "Nessun errore oggi"), azione("Un altro giro", "ancora-quiz"));
  } else {
    const i = q.queue[0], tri = triade(ton, i);
    out.push(h("p", {class: "t-numero"}, ROM[i]), h("p", {class: "t-nota"}, `${ORD[i]} grado di ${tonNome(ton)}`));
    if (!q.rev) out.push(h("p", {class: "t-corpo"}, facile ? "Di’ ad alta voce la nota, e se l’accordo è maggiore, minore o diminuito. Poi suonalo." : "Dillo ad alta voce: nota, nome del grado, tipo di accordo. Poi suonalo."), azione("Mostra", "mostra", "primaria"));
    else out.push(h("p", {class: "t-titolo-3"}, facile ? `${tri[0].nome} ${GR_TIPI[i]}` : `${tri[0].nome}, ${GR_NOMI[i]}, ${GR_TIPI[i]}`),
      kbEl(fromWi(wi(tri[0].m) - 1), fromWi(wi(tri[0].m) + 6), tri.map((x, j) => ({m: x.m, f: ["1", "3", "5"][j], h: "r", k: "pos", nome: x.nome})), "L'accordo: " + tri.map(x => x.nome).join(", ")),
      h("div", {class: "comandi"}, azione("Riascolta", "tri", "quieta", {"data-i": i}), azione("Da ripassare", "quiz", "secondaria", {"data-v": "0"}), azione("Sapevo", "quiz", "secondaria", {"data-v": "1"})));
  }
  return h("div", {class: "strumento"}, out);
}

/* ---------- Accordi sospesi ---------- */
let SUS = {chord: [60, 65, 67], hot: [65], cap: "Tocca un passaggio per sentirlo."};
const susKb = () => kbEl(59, 71, SUS.chord.map(m => ({m, f: "", h: "r", k: SUS.hot.includes(m) ? "ora" : "pos"})), "Accordo sospeso", "kb-sus");
function susEl(){
  return h("div", {class: "strumento"}, h("div", {class: "comandi"}, [["4", "sus4, poi do"], ["2", "sus2, poi do"], ["42", "sus4, sus2, poi do"]].map(([k, t]) => azione(t, "sus", "secondaria", {"data-k": k}))),
    susKb(), h("p", {class: "t-corpo", id: "suscap", "aria-live": "polite"}, SUS.cap));
}
export function playSus(k){
  const a = audio(); if (!a) return;
  const C = [60, 64, 67], s4 = [60, 65, 67], s2 = [60, 62, 67];
  const seq = {"4": [[s4, [65], "Csus4: do – fa – sol. Il fa è sospeso…"], [C, [64], "…e scende sul mi: C, do – mi – sol."]],
               "2": [[s2, [62], "Csus2: do – re – sol. Il re è sospeso…"], [C, [64], "…e sale sul mi: C, do – mi – sol."]],
               "42": [[s4, [65], "Csus4: do – fa – sol"], [s2, [62], "Csus2: do – re – sol"], [C, [64], "C: la terza, mi, risolve."]]}[k];
  const t0 = a.currentTime + 0.05;
  seq.forEach(([ch, hot, cap], j) => { chord(ch, t0 + j * 1.1, 1.6); setTimeout(() => { SUS = {chord: ch, hot, cap}; const kb = $("#kb-sus"), c = $("#suscap"); if (kb) kb.replaceWith(susKb()); if (c) c.textContent = cap; }, j * 1100 + 50); });
}

/* ---------- Metronomo libero ---------- */
const passiEl = (P, b) => P.length ? h("div", {class: "c-filtri", id: "passi-tempo", role: "group", "aria-label": "Velocità da raggiungere"}, P.map(x => h("button", {type: "button", class: "c-filtro", "data-act": "bpmset", "data-v": +x, "aria-pressed": +x === bpmOf(b) ? "true" : "false"}, String(+x)))) : null;
function metroEl(b){
  const P = Array.isArray(b.passi) ? b.passi : [];
  return h("div", {class: "strumento"},
    P.length ? h("div", {class: "campo-scelta"}, h("p", {class: "etichetta"}, "Velocità da raggiungere"), passiEl(P, b)) : null,
    tempoEl(b, null),
    h("div", {class: "metro"}, azione("Metronomo", "metro", "secondaria", {id: "mplay", "aria-pressed": "false"}), battitiEl(4, "mbeats", "battiti--piccoli")));
}
/* I battiti di una battuta: una casella per battito, col suo numero; quella di adesso è piena. Gli stessi al leggio, più grandi. */
export const battitiEl = (n, id, cls) => h("div", {class: "battiti" + (cls ? " " + cls : ""), id, "aria-hidden": "true"}, Array.from({length: n}, (_, i) => h("i", null, String(i + 1))));
export const accendi = (el, k) => { if (el) [...el.children].forEach((x, j) => { x.toggleAttribute("data-ora", j === k); x.toggleAttribute("data-fatto", j < k); }); };
export const battito = k => accendi($("#mbeats"), k);
export function metroLibero(acceso){ const btn = $("#mplay"); if (btn){ btn.textContent = acceso ? "Ferma il metronomo" : "Metronomo"; btn.setAttribute("aria-pressed", String(acceso)); } }

/* ---------- Il tempo: la velocità con − e + e quanto dura ogni nota ---------- */
export const tempoDetto = b => b.spiegato ? `${bpmOf(b)} clic al minuto` : `♩ = ${bpmOf(b)}`;
export function tempoEl(b, F){
  const V = F && F.spec.valori, v = valOf(b, F), piano = !!b.spiegato, P = piano && Array.isArray(b.passi) ? b.passi : [];
  return h("div", {class: "tempo"}, piano ? h("p", {class: "etichetta"}, "Clic al minuto") : null, passiEl(P, b),
    h("div", {class: "passo-tempo", role: "group", "aria-label": "Velocità del metronomo"},
      azione("−", "bpm", "secondaria", {"data-d": "-5", "aria-label": "Più lento"}),
      h("p", {class: "passo-tempo__v"}, piano ? null : h("span", {"aria-hidden": "true"}, "♩ = "), h("span", {id: "bpmv"}, String(bpmOf(b))), h("span", {class: "sr"}, " al minuto")),
      azione("+", "bpm", "secondaria", {"data-d": "5", "aria-label": "Più veloce"})),
    V && V.length > 1 ? h("div", {class: "campo-scelta"}, h("p", {class: "etichetta"}, "Quanto dura ogni nota"), scelta("Quanto dura ogni nota", "valore", V.map(x => [String(x), piano ? x + " clic" : x === 1 ? "1 quarto" : x + " quarti"]), String(v))) : null);
}
/* Cambiata la velocità, i numeri seguono senza ridisegnare: il fuoco resta su «−» e «+». */
export function aggiornaTempoDetto(b){
  const v = $("#bpmv"), t = $("#tempo-detto"); if (v) v.textContent = bpmOf(b); if (t) t.textContent = tempoDetto(b);
  $$("#passi-tempo [data-act=bpmset]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.v === bpmOf(b))));
}
