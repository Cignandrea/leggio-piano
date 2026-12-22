/* palco.js — gli strumenti di un esercizio: il quiz dei gradi, gli accordi sospesi, il metronomo libero, la scelta
   della scala, il tempo, il giro di accordi in pausa. Li usano gli esercizi da leggere, la scheda e la pausa. */
import { st, R } from "./stato.js";
import { bpmOf, valOf, giroOf, chordsOf, isMetro, scSel, scTons, qz, sk } from "./blocchi.js";
import { wi, fromWi, scala, tonNome, scArmatura, keyInfo, grado, inScale, triade, GR_NOMI, GR_TIPI, ROM, ORD } from "./teoria.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { h, $, $$, azione, scelta, svg } from "./dom.js";
import { audio, chord } from "./suono.js";

/* ---------- Lo strumento di un esercizio da leggere ---------- */
export function palco(b){
  if (b.widget && b.widget.tipo === "gradi") return gradi(b);
  if (b.widget && b.widget.tipo === "sus") return susEl();
  if (isMetro(b)) return metroEl(b);
  return null;
}
const kbEl = (lo, hi, segni, label, id) => h("div", {class: "kb-box", id}, svg(kbGrande(lo, hi, segni, {...VICINO, nomi: true, tocca: true, label})));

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
  const ton = b.widget.ton, q = qz(b.id), v = st.S.gview[b.id] || "quiz", out = [scelta("Quiz o tabella", "gview", [["quiz", "Quiz"], ["tab", "Tabella"]], v)];
  if (v === "tab") out.push(h("div", {class: "tab"}, h("table", {class: "c-tabella"}, h("thead", null, h("tr", null, ["Grado", "Nota", "Nome", "Accordo"].map(x => h("th", {scope: "col"}, x)), h("th", {scope: "col"}, h("span", {class: "sr"}, "Ascolta")))),
    h("tbody", null, [0, 1, 2, 3, 4, 5, 6].map(i => h("tr", null, h("td", null, ROM[i]), h("td", null, triade(ton, i)[0].nome), h("td", null, GR_NOMI[i]), h("td", null, GR_TIPI[i]),
      h("td", null, azione("Suona", "tri", "quieta", {"data-i": i, "aria-label": `Suona l'accordo sul ${ORD[i]} grado`}))))))));
  else if (R.ended){
    const errs = (st.S.qerr[b.id] || []).map((x, i) => x ? `${ROM[i]} ×${x}` : "").filter(Boolean);
    out.push(h("p", {class: "t-titolo-3"}, "Fatti tutti e 7 i gradi"), h("p", {class: "t-nota"}, errs.length ? "Sbagliati oggi: " + errs.join(", ") : "Nessun errore oggi"), azione("Un altro giro", "ancora-quiz"));
  } else {
    const i = q.queue[0], tri = triade(ton, i);
    out.push(h("p", {class: "t-numero"}, ROM[i]), h("p", {class: "t-nota"}, `${ORD[i]} grado di ${tonNome(ton)}`));
    if (!q.rev) out.push(h("p", {class: "t-corpo"}, "Dillo ad alta voce: nota, nome del grado, tipo di accordo. Poi suonalo."), azione("Mostra", "mostra", "primaria"));
    else out.push(h("p", {class: "t-titolo-3"}, `${tri[0].nome}, ${GR_NOMI[i]}, ${GR_TIPI[i]}`),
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
function metroEl(b){
  const P = Array.isArray(b.passi) ? b.passi : [], v = bpmOf(b);
  return h("div", {class: "strumento"},
    P.length ? h("div", {class: "campo-scelta"}, h("p", {class: "etichetta"}, "Velocità da raggiungere"),
      h("div", {class: "c-filtri", id: "passi-tempo", role: "group", "aria-label": "Velocità da raggiungere"}, P.map(x => h("button", {type: "button", class: "c-filtro", "data-act": "bpmset", "data-v": +x, "aria-pressed": +x === v ? "true" : "false"}, String(+x))))) : null,
    tempoEl(b, null),
    h("div", {class: "metro"}, azione("Metronomo", "metro", "secondaria", {id: "mplay", "aria-pressed": "false"}), battitiEl(4, "mbeats", "battiti--piccoli")));
}
/* I battiti di una battuta: una casella per battito, col suo numero; quella di adesso è piena. Gli stessi al leggio, più grandi. */
export const battitiEl = (n, id, cls) => h("div", {class: "battiti" + (cls ? " " + cls : ""), id, "aria-hidden": "true"}, Array.from({length: n}, (_, i) => h("i", null, String(i + 1))));
export const accendi = (el, k) => { if (el) [...el.children].forEach((x, j) => { x.toggleAttribute("data-ora", j === k); x.toggleAttribute("data-fatto", j < k); }); };
export const battito = k => accendi($("#mbeats"), k);
export function metroLibero(acceso){ const btn = $("#mplay"); if (btn){ btn.textContent = acceso ? "Ferma il metronomo" : "Metronomo"; btn.setAttribute("aria-pressed", String(acceso)); } }

/* ---------- Il tempo: la velocità con − e + e quanto dura ogni nota ---------- */
export const tempoDetto = b => `♩ = ${bpmOf(b)}`;
export function tempoEl(b, F){
  const V = F && F.spec.valori, v = valOf(b, F);
  return h("div", {class: "tempo"},
    h("div", {class: "passo-tempo", role: "group", "aria-label": "Velocità del metronomo"},
      azione("−", "bpm", "secondaria", {"data-d": "-5", "aria-label": "Più lento"}),
      h("p", {class: "passo-tempo__v"}, h("span", {"aria-hidden": "true"}, "♩ = "), h("span", {id: "bpmv"}, String(bpmOf(b))), h("span", {class: "sr"}, " al minuto")),
      azione("+", "bpm", "secondaria", {"data-d": "5", "aria-label": "Più veloce"})),
    V && V.length > 1 ? h("div", {class: "campo-scelta"}, h("p", {class: "etichetta"}, "Quanto dura ogni nota"), scelta("Quanto dura ogni nota", "valore", V.map(x => [String(x), x === 1 ? "1 quarto" : x + " quarti"]), String(v))) : null);
}
/* Cambiata la velocità, i numeri seguono senza ridisegnare: il fuoco resta su «−» e «+». */
export function aggiornaTempoDetto(b){
  const v = $("#bpmv"), t = $("#tempo-detto"); if (v) v.textContent = bpmOf(b); if (t) t.textContent = tempoDetto(b);
  $$("#passi-tempo [data-act=bpmset]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.v === bpmOf(b))));
}
