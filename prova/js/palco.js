/* palco.js — gli strumenti dei blocchi: il quiz dei gradi, gli accordi sospesi, il metronomo libero, le giuste di fila,
   la scelta della scala, il tempo e il suono, il giro di accordi in pausa. Lo usano i blocchi da leggere, la pausa
   e «prima del blocco». Logica dalla 2.9.3 (gradi, sus, metronomo libero); la figura al leggio sta in leggio.js. */
import { st, R } from "./stato.js";
import { curBlock, bpmOf, valOf, giroOf, chordsOf, isMetro, isScale, scSel, scTons, qz, sk } from "./blocchi.js";
import { wi, fromWi, scala, tonNome, scArmatura, keyInfo, grado, inScale, triade, GR_NOMI, GR_TIPI, ROM, ORD } from "./teoria.js";
import { kbStatic } from "./tastiera.js";
import { h, $, $$, azione, scelta, segmenti, segmento } from "./dom.js";
import { svg, semiminima } from "./segni.js";
import { audio, chord } from "./suono.js";

export const GUSTO = {si: "sì", forse: "forse", no: "no"};

/* ---------- Lo strumento di un blocco da leggere ---------- */
export function palco(b){
  if (b.widget && b.widget.tipo === "gradi") return gradi(b);
  if (b.widget && b.widget.tipo === "sus") return susEl();
  if (isMetro(b)) return metroEl(b);
  return null;
}
export function aggiornaPalco(){}

/* ---------- La scala del giorno: si sceglie prima del blocco o in pausa ----------
   aperta: le dodici tonalità in una griglia di scelte e le ottave, sotto «Oggi: si♭ maggiore»;
   chiusa: una riga sola, «si♭ maggiore · 2♭ · 2 ottave», sottolineata: toccandola si apre la scelta. */
export function sceltaScala(b, aperta){
  const sel = scSel(b), fatte = (st.S.scalaFatte || {})[sk(b)] || [];
  const nota = `${scArmatura(sel.ton)} · ` + (fatte.length ? "fatte oggi: " + fatte.map(t => scala(t)[0].nome).join(", ") : "nessuna scala fatta oggi");
  const griglia = segmenti("Scala", scTons(b).map(t => segmento(scala(t)[0].nome, "scton", t === sel.ton,
    {"data-v": t, "data-fatta": fatte.includes(t) ? "si" : null, "aria-label": `${scala(t)[0].nome} maggiore${fatte.includes(t) ? ", fatta oggi" : ""}`})), {class: "segmenti griglia-scelte"});
  const ottave = segmenti("Ottave", [1, 2].map(o => h("button", {type: "button", class: "segmento", "data-act": "scott", "data-v": o, "aria-pressed": o === sel.ott ? "true" : "false"}, o === 1 ? "1 ottava" : "2 ottave")));
  if (aperta) return h("section", {class: "scelta-scala", "aria-labelledby": "scala-t"},
    h("h3", {class: "scelta-scala__nome", id: "scala-t"}, `Oggi: ${tonNome(sel.ton)}`), h("p", {class: "t-nota"}, nota), griglia, ottave);
  return h("details", {class: "c-dettaglio scelta-scala"},
    h("summary", {"aria-label": `${tonNome(sel.ton)}, ${sel.ott === 1 ? "una ottava" : "due ottave"}: cambia la scala`},
      h("span", {class: "scelta-scala__nome"}, tonNome(sel.ton)), h("span", {class: "t-nota"}, `${scArmatura(sel.ton)} · ${sel.ott === 1 ? "1 ottava" : "2 ottave"}`)),
    griglia, ottave, h("p", {class: "t-nota"}, nota));
}
/* ---------- Il giro in pausa: la sequenza con i gradi e «Ti piace suonarlo?» ---------- */
export function giroSeq(b){
  const g = giroOf(b), C = chordsOf(g), K = keyInfo(g.ton), i = (st.S.giroPos[b.id] || 0) % C.length;
  return h("ol", {class: "seq", "aria-label": "Il giro"}, C.map((c, j) => h("li", {class: "passo" + (inScale(c, K) ? "" : " fuori"), "aria-current": j === i ? "true" : null},
    h("b", null, c.disp), h("span", {class: "dita"}, grado(c, K) || "fuori"))));
}
export function giroInfo(b){
  const g = giroOf(b), K = keyInfo(g.ton);
  return [g.livello ? `Livello ${g.livello}` : "", [g.artista, `${g.esercizio ? "in" : "scheda in"} ${K.nome}`].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");
}
export function gustoEl(b){
  const g = giroOf(b), v = st.S.gusto[g.id]; if (g.esercizio) return null;
  return h("div", {class: "gusto"}, h("p", {class: "valuta__nome", id: "gusto-" + g.id}, "Ti piace suonarlo?"),
    segmenti(null, [["si", "Sì"], ["forse", "Forse"], ["no", "No"]].map(([k, l]) => h("button", {type: "button", class: "segmento", "data-act": "gusto", "data-id": g.id, "data-v": k, "aria-pressed": v === k ? "true" : "false"}, l)),
      {"aria-labelledby": "gusto-" + g.id}));
}

/* ---------- Gradi della scala: quiz e tabella ---------- */
function gradi(b){
  const ton = b.widget.ton, q = qz(b.id), v = st.S.gview[b.id] || "quiz";
  const out = h("div", {class: "palco-gradi"}, segmenti("Vista", [["quiz", "Quiz"], ["tab", "Tabella"]].map(([k, l]) => h("button", {type: "button", class: "segmento", "data-act": "gview", "data-v": k, "aria-pressed": v === k ? "true" : "false"}, l))));
  if (v === "quiz" && R.ended){
    const e = st.S.qerr[b.id] || [], errs = e.map((x, i) => x ? `${ROM[i]} ×${x}` : "").filter(Boolean);
    out.append(h("div", {class: "quiz"}, h("p", {class: "t-titolo-3"}, "Fatto: tutti e 7 i gradi."), h("p", {class: "t-nota"}, errs.length ? "Sbagliati oggi: " + errs.join(" · ") : "Nessun errore oggi."), azione("Un altro giro dei gradi", "ancora")));
  } else if (v === "quiz"){
    const i = q.queue[0], tri = triade(ton, i), card = h("div", {class: "quiz"}, h("p", {class: "quiz__grado"}, ROM[i]), h("p", {class: "t-nota"}, `${ORD[i]} grado di ${tonNome(ton)}`));
    if (!q.rev) card.append(h("p", {class: "t-corpo"}, "Dillo ad alta voce: nota, nome del grado, tipo di accordo. Poi suonalo."), azione("Mostra", "mostra"));
    else {
      const lo = fromWi(wi(tri[0].m) - 2), hi = fromWi(wi(tri[0].m) + 6);
      const kb = h("div", {class: "kb"}); kb.innerHTML = kbStatic(lo, hi, new Map(tri.map((x, j) => [x.m, {k: "hot", h: "r", nome: x.nome, f: ["1", "3", "5"][j]}])), "L'accordo sulla tastiera");
      card.append(h("p", {class: "t-titolo-3"}, `${tri[0].nome} · ${GR_NOMI[i]} · ${GR_TIPI[i]}`), h("p", {class: "t-nota"}, tri.map(x => x.nome).join(" – ") + " · i numeri sono prima, terza e quinta"), kb,
        azione("Riascolta", "tri", "quieta", {"data-i": i, class: "c-azione sinistra"}),
        h("div", {class: "comandi", role: "group", "aria-label": "Com'è andata?"}, azione("Da ripassare", "quiz", "secondaria", {"data-v": "0"}), azione("Sapevo", "quiz", "secondaria", {"data-v": "1"})));
    }
    out.append(card);
  } else {
    const rows = [0, 1, 2, 3, 4, 5, 6].map(i => { const tri = triade(ton, i); return h("tr", null, h("td", null, ROM[i]), h("td", null, tri[0].nome), h("td", null, GR_NOMI[i]), h("td", null, GR_TIPI[i]), h("td", null, azione("Suona", "tri", "quieta", {"data-i": i, "aria-label": `Suona l'accordo sul ${ORD[i]} grado`}))); });
    out.append(h("div", {class: "tabella"}, h("table", null, h("thead", null, h("tr", null, ["Grado", "Nota", "Nome", "Accordo"].map(x => h("th", {scope: "col"}, x)), h("th", {scope: "col"}, h("span", {class: "sr"}, "Ascolta")))), h("tbody", null, rows))),
      h("p", {class: "t-nota"}, "Gli accordi usano solo le note della scala."));
  }
  return out;
}

/* ---------- Accordi sospesi ---------- */
let SUS = {chord: [60, 65, 67], hot: [65], cap: "Tocca un passaggio per sentirlo."};
const susKb = () => kbStatic(59, 71, new Map(SUS.chord.map(m => [m, {k: SUS.hot.includes(m) ? "hot" : "on", h: "r"}])), "Accordo sospeso");
function susEl(){
  const kb = h("div", {class: "kb", id: "kb-sus"}); kb.innerHTML = susKb();
  return h("div", {class: "palco-sus"}, h("div", {class: "comandi"}, azione("Csus4, poi C", "sus", "secondaria", {"data-k": "4"}), azione("Csus2, poi C", "sus", "secondaria", {"data-k": "2"}), azione("sus4, sus2, poi C", "sus", "secondaria", {"data-k": "42"})),
    kb, h("p", {class: "t-corpo", id: "suscap", "aria-live": "polite"}, SUS.cap));
}
export function playSus(k){
  const a = audio(); if (!a) return;
  const C = [60, 64, 67], s4 = [60, 65, 67], s2 = [60, 62, 67];
  const seq = {"4": [[s4, [65], "Csus4: do – fa – sol. Il fa è sospeso…"], [C, [64], "…e scende sul mi: C, do – mi – sol."]],
               "2": [[s2, [62], "Csus2: do – re – sol. Il re è sospeso…"], [C, [64], "…e sale sul mi: C, do – mi – sol."]],
               "42": [[s4, [65], "Csus4: do – fa – sol"], [s2, [62], "Csus2: do – re – sol"], [C, [64], "C: la terza, mi, risolve."]]}[k];
  const t0 = a.currentTime + 0.05;
  seq.forEach(([ch, hot, cap], j) => { chord(ch, t0 + j * 1.1, 1.6); setTimeout(() => { SUS = {chord: ch, hot, cap}; const kb = $("#kb-sus"), c = $("#suscap"); if (kb) kb.innerHTML = susKb(); if (c) c.textContent = cap; }, j * 1100 + 50); });
}

/* ---------- Metronomo libero ---------- */
function metroEl(b){
  const P = Array.isArray(b.passi) ? b.passi : [], v = bpmOf(b);
  return h("div", {class: "palco-metro"},
    P.length ? h("div", {class: "passi"}, h("p", {class: "valuta__nome", id: "passi-t"}, "Velocità da raggiungere"),
      segmenti(null, P.map(x => segmento(String(+x), "bpmset", +x === v, {"data-v": +x})), {id: "passi", "aria-labelledby": "passi-t"})) : null,
    h("div", {class: "metro"}, azione("Metronomo", "metro", "secondaria", {id: "mplay", "aria-pressed": "false"}),
      h("span", {class: "battiti battiti--piccoli", id: "mbeats", "aria-hidden": "true"}, [1, 2, 3, 4].map(n => h("i", null, String(n))))));
}
export function battito(k){ $$("#mbeats i").forEach((x, j) => x.classList.toggle("acceso", j === k)); }
export function metroLibero(acceso){ const btn = $("#mplay"); if (btn){ btn.textContent = acceso ? "Ferma il metronomo" : "Metronomo"; btn.setAttribute("aria-pressed", String(acceso)); } }

/* ---------- Tempo: la velocità con − e +, quanto dura ogni nota, e (fuori dalla pausa) il suono ---------- */
export function tempoEl(b, F, conSuono = true){
  const V = F && F.spec.valori, v = valOf(b, F);
  return h("div", {class: "tempo"},
    h("div", {class: "passo-tempo", role: "group", "aria-label": "Velocità del metronomo"},
      azione("−", "bpm", "secondaria", {"data-d": "-5", "aria-label": "Più lento"}),
      h("p", {class: "passo-tempo__valore"}, svg(semiminima(21)), h("span", {"aria-hidden": "true"}, "="), h("span", {class: "passo-tempo__v", id: "bpmv"}, String(bpmOf(b))), h("span", {class: "sr"}, "al minuto")),
      azione("+", "bpm", "secondaria", {"data-d": "5", "aria-label": "Più veloce"})),
    V && V.length > 1 ? h("div", {class: "tempo__note"}, h("p", {class: "valuta__nome", id: "ogni-nota"}, "Ogni nota"),
      segmenti(null, V.map(x => h("button", {type: "button", class: "segmento", "data-act": "valore", "data-v": x, "aria-pressed": x === v ? "true" : "false"}, x === 1 ? "1 quarto" : x + " quarti")), {"aria-labelledby": "ogni-nota"})) : null,
    conSuono ? h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"})) : null);
}

/* ---------- Giuste di fila (blocchi con «fila») ---------- */
export function filaEl(b){
  const n = st.S.fila[b.id] || 0, best = st.S.best[b.id] || 0;
  return h("section", {class: "fila", id: "fila", "aria-labelledby": "fila-t"},
    h("div", {class: "fila__testa"}, h("h2", {class: "fila__titolo", id: "fila-t"}, "Giuste di fila"), h("p", {class: "fila__n"}, String(n))),
    h("div", {class: "comandi"}, azione("Giusta", "fila", "secondaria", {"data-v": "1"}), azione("Sbagliata", "fila", "secondaria", {"data-v": "0"})),
    h("p", {class: "t-nota"}, n >= 3 ? "Fissato: puoi alzare di 5 al minuto." : best ? `Record di oggi: ${best} di fila.` : "Quando sbagli, rallenta e riparti da zero."));
}
