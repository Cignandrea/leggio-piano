/* palco.js — ciò che sta al centro del blocco: la tastiera con le dita, il giro di accordi, il quiz dei gradi,
   gli accordi sospesi, il metronomo libero e i comandi del tempo. Lo usano la sessione e, poi, gli esercizi.
   Logica dalla 2.9.3 (renderKb, renderGiro, gradi, sus); pagina nuova, costruita con dom.js. */
import { st, R } from "./stato.js";
import { curBlock, curFig, groupOf, bpmOf, valOf, giroOf, chordsOf, sameRh, giroWin, isFig, isGiro, isMetro, isScale,
  scSel, scTons, fasiOf, phaseNow, targetOf, countOf, qz, sk } from "./blocchi.js";
import { wi, fromWi, nomeDi, nomeLungo, scala, tonNome, scArmatura, keyInfo, grado, inScale, triade, GR_NOMI, GR_TIPI, ROM, ORD } from "./teoria.js";
import { paintKb, kbStatic, adatta } from "./tastiera.js";
import { h, $, $$, azione, scelta } from "./dom.js";
import { audio, chord } from "./suono.js";

const DITO = ["", "pollice", "indice", "medio", "anulare", "mignolo"];
const MANO = {r: "Mano destra", l: "Mano sinistra"};
export const GUSTO = {si: "sì", forse: "forse", no: "no"};

const nomeMano = (hd, extra) => h("p", {class: "mano-nome " + hd}, h("span", {class: "mano-segno", "aria-hidden": "true"}), MANO[hd] + (extra || ""));

/* ---------- Il palco del blocco ---------- */
export function palco(b){
  if (isFig(b)) return figura(b);
  if (isGiro(b)) return giroEl(b);
  if (b.widget && b.widget.tipo === "gradi") return gradi(b);
  if (b.widget && b.widget.tipo === "sus") return susEl();
  if (isMetro(b)) return metroEl(b);
  return null;
}
export function aggiornaPalco(){ aggiornaFigura(); aggiornaGiro(); }

/* ---------- Figure e scale ---------- */
function sceltaScala(b){
  const sel = scSel(b), fatte = (st.S.scalaFatte || {})[sk(b)] || [];
  const d = h("details", {class: "c-dettaglio scelta-scala"});
  d.append(h("summary", null, h("span", {class: "scelta-scala__nome"}, tonNome(sel.ton)), h("span", {class: "t-nota"}, `${scArmatura(sel.ton)} · ${sel.ott === 1 ? "1 ottava" : "2 ottave"} · cambia`)));
  d.append(h("div", {class: "filtri", role: "group", "aria-label": "Scala"}, scTons(b).map(t => scelta(scala(t)[0].nome, "scton", t === sel.ton, {"data-v": t, "aria-label": `${scala(t)[0].nome} maggiore${fatte.includes(t) ? ", fatta oggi" : ""}`}))));
  d.append(h("div", {class: "filtri", role: "group", "aria-label": "Ottave"}, [1, 2].map(o => scelta(o === 1 ? "1 ottava" : "2 ottave", "scott", o === sel.ott, {"data-v": o}))));
  d.append(h("p", {class: "t-nota"}, fatte.length ? "Fatte oggi: " + fatte.map(t => scala(t)[0].nome).join(", ") + "." : "Nessuna scala fatta oggi."));
  return d;
}
function figura(b){
  const F = curFig(), gi = groupOf(b, F), NG = F.groups.length, out = h("div", {class: "palco-figura"});
  if (isScale(b)) out.append(sceltaScala(b));
  if (F.hands.length) out.append(h("p", {class: "spunto", id: "spunto", "aria-live": "polite"}));
  let first = true;
  ["r", "l"].forEach(hd => {
    if (F.hands.includes(hd)){
      const H = F.spec.mani[hd];
      const grp = first && NG > 1 ? h("span", {class: "gruppo-nav"}, azione("‹", "grp", "quieta", {"data-d": "-1", "aria-label": "Gruppo prima"}), h("span", {id: "glbl", class: "t-nota"}, `gruppo ${gi + 1} di ${NG}`), azione("›", "grp", "quieta", {"data-d": "1", "aria-label": "Gruppo dopo"})) : null;
      out.append(h("div", {class: "mano-riga"}, nomeMano(hd), H.incerto ? h("span", {class: "c-etichetta"}, H.incerto) : null, grp), h("div", {class: "kb", id: "kb-" + hd}));
      first = false;
    } else if (F.missing.includes(hd)) out.append(h("p", {class: "c-avviso", "data-tono": "attenzione"}, h("strong", null, "Manca: "), `la figura per la ${hd === "r" ? "destra" : "sinistra"} non è ancora nel quaderno; chiedila al maestro.`));
  });
  if (F.hands.length && !F.spec.scala) out.append(h("ol", {class: "seq", id: "seq", "aria-label": "Le note del gruppo"}));
  return out;
}
export function aggiornaFigura(){
  const b = curBlock(); if (!b || !isFig(b) || !$("#spunto")) return;
  const F = curFig(); if (!F.hands.length) return;
  const NG = F.groups.length, gi = groupOf(b, F), G = F.groups[gi], L = G.steps.length, NX = F.groups[(gi + 1) % NG];
  const lastStep = R.step === L - 1, wrap = NG > 1 && gi === NG - 1;
  // Sull'ultimo battito del gruppo la tastiera mostra già la posizione nuova; al ritorno da capo resta quella attuale.
  const shift = NG > 1 && lastStep && !wrap ? NX : null;
  const nextNotes = R.step < 0 ? G.steps[0] : (!lastStep ? G.steps[R.step + 1] : NX.steps[0]);
  const small = F.hands.length > 1, liscio = !(R.metro && 60 / bpmOf(b) < .45);
  F.hands.forEach(hd => {
    const box = $("#kb-" + hd); if (!box) return;
    const marks = new Map(), put = (n, k) => marks.set(n.m, {f: n.f, h: hd, k, nome: n.nome});
    (shift ? shift.per[hd] : G.per[hd]).forEach(n => put(n, "on"));
    if (!(lastStep && wrap)) nextNotes.filter(n => n.h === hd).forEach(n => put(n, "next"));
    if (R.step >= 0) G.steps[R.step].filter(n => n.h === hd).forEach(n => put(n, "hot"));
    const w = G.per[hd].concat(shift ? shift.per[hd] : []).map(n => wi(n.m)), lo = Math.min(...w) - 1;
    const size = Math.max(F.win[hd], Math.max(...w) - lo + 1), loM = fromWi(lo), hiM = fromWi(lo + size - 1);
    paintKb(box, loM, hiM, marks, hd === "r" ? "Tastiera, mano destra" : "Tastiera, mano sinistra", small);
    const hot = R.step >= 0 ? G.steps[R.step].find(n => n.h === hd) : G.steps[0].find(n => n.h === hd);
    adatta(box, loM, hiM, hot ? hot.m : null, liscio);
  });
  const cue = $("#spunto");
  if (cue){
    const two = F.hands.length > 1, up = (F.spec.passo || 1) > 0;
    const what = ns => ns.map(n => `${two ? (n.h === "r" ? "destra " : "sinistra ") : ""}${DITO[n.f]} su ${n.nome && n.m !== 60 ? n.nome : nomeLungo(n.m)}`).join(" · ");
    const mani = two ? "le mani" : "la mano";
    const FS = fasiOf(b), pi = phaseNow(b), N = targetOf(b, FS[pi]), done = countOf(b, pi), lastRep = done + 1 >= N;
    let txt, on = false;
    if (R.step < 0) txt = `Parti con: ${what(G.steps[0])}`;
    else if (F.spec.scala && R.step === F.spec.volta){ on = true; txt = "Giro di boa: si torna indietro con le stesse dita, al contrario"; }
    else if (lastStep && (NG === 1 || wrap)){ on = true;
      txt = !lastRep ? `Ultima nota: poi riporti ${mani} all'inizio, ${what(F.groups[0].steps[0])}`
        : pi + 1 < FS.length ? `Ultima nota: poi tocca a «${FS[pi + 1].nome}»` : "Ultima nota: poi il blocco è finito"; }
    else if (wrap) txt = `Ultimo gruppo: all'ottava finisce la volta ${done + 1} di ${N}`;
    else if (NG === 1) txt = `In corso la volta ${done + 1} di ${N}`;
    else if (shift){ txt = `Sposta ${mani} ora, un tasto ${up ? "più su" : "più giù"}: ${what(NX.steps[0])}`; on = true; }
    else txt = `A fine gruppo, un tasto ${up ? "più su" : "più giù"}: ${what(NX.steps[0])}`;
    if (cue.textContent !== txt) cue.textContent = txt;
    cue.classList.toggle("acceso", on);
  }
  const sq = $("#seq");
  if (sq){
    const lab = ns => ns.map(n => n.nome || nomeDi(n.m)).filter((x, i, a) => a.indexOf(x) === i).join("+");
    const dita = ns => ns.map(n => h("span", {class: "dito " + (n.h === "l" ? "l" : "r")}, String(n.f)));
    const items = G.steps.map((ns, i) => h("li", {class: "passo", "aria-current": i === R.step ? "true" : null}, h("b", null, lab(ns)), h("span", {class: "dita"}, dita(ns))));
    if (NG > 1) items.push(h("li", {class: "passo dopo" + (lastStep ? " acceso" : "")}, wrap ? [h("b", null, "fine"), h("span", {class: "dita"}, "volta")] : [h("b", null, "poi " + lab(NX.steps[0])), h("span", {class: "dita"}, dita(NX.steps[0]))]));
    sq.replaceChildren(...items);
  }
  const gl = $("#glbl"); if (gl) gl.textContent = `gruppo ${gi + 1} di ${NG}`;
}

/* ---------- Giri di accordi ---------- */
function giroEl(b){
  const g = giroOf(b), K = keyInfo(g.ton), v = st.S.gusto[g.id];
  const info = [g.livello ? `Livello ${g.livello}` : "", [g.artista, `${g.esercizio ? "in" : "scheda in"} ${K.nome}`].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");
  const out = h("div", {class: "palco-giro"}, h("p", {class: "t-nota"}, info));
  out.append(h("div", {class: "accordo", id: "cnow"},
    h("p", {class: "accordo__ora"}, h("span", {class: "accordo__sigla", id: "csym"}), h("span", {class: "accordo__nome", id: "cname"})),
    h("p", {class: "accordo__poi"}, h("span", {class: "battiti", id: "beats", "aria-hidden": "true"}), h("span", {id: "cnext"}))));
  out.append(h("div", {class: "mano-riga"}, nomeMano("r", ", l'accordo")), h("div", {class: "kb", id: "kb-r"}));
  out.append(h("div", {class: "mano-riga"}, nomeMano("l", ", il basso")), h("div", {class: "kb", id: "kb-l"}));
  out.append(h("ol", {class: "seq", id: "chips", "aria-label": "Il giro"}));
  if (!g.esercizio) out.append(h("div", {class: "filtri", role: "group", "aria-label": "Ti piace suonarlo?"}, h("span", {class: "t-nota"}, "Ti piace suonarlo?"),
    [["si", "Sì"], ["forse", "Forse"], ["no", "No"]].map(([k, l]) => scelta(l, "gusto", v === k, {"data-id": g.id, "data-v": k}))));
  return out;
}
export function aggiornaGiro(){
  const b = curBlock(); if (!b || !isGiro(b) || !$("#cnow")) return;
  const g = giroOf(b), C = chordsOf(g); if (!C.length) return;
  const K = keyInfo(g.ton), i = (st.S.giroPos[b.id] || 0) % C.length, ch = C[i], nx = C[(i + 1) % C.length], BAR = ch.beats;
  const running = R.step >= 0, lastBeat = running && R.step === BAR - 1, atEnd = i === C.length - 1;
  const W = giroWin(C);
  [["r", W.r, W.n], ["l", W.l, W.n]].forEach(([hd, lo, n]) => {
    const box = $("#kb-" + hd); if (!box) return; const hi = fromWi(wi(lo) + n - 1);
    const marks = new Map(), cur = hd === "r" ? ch.rh : ch.bass, nxt = hd === "r" ? nx.rh : nx.bass;
    if (lastBeat && !atEnd) nxt.forEach(n => marks.set(n.m, {f: n.f, h: hd, k: "next", nome: n.nome}));
    cur.forEach(n => marks.set(n.m, {f: n.f, h: hd, k: running ? "hot" : "on", nome: n.nome}));
    paintKb(box, lo, hi, marks, hd === "r" ? "Mano destra, accordo" : "Mano sinistra, basso", true);
    adatta(box, lo, hi, cur.length ? cur[0].m : null, true);
  });
  const held = ch.slash && i > 0 && sameRh(C[i - 1], ch);
  $("#csym").textContent = ch.disp;
  $("#cname").textContent = held ? `solo il basso: ${ch.bass[0].nome} · la destra tiene ${ch.rh.map(n => n.nome).join(" – ")}` : `${ch.nome} · ${ch.rh.map(n => n.nome).join(" – ")}${grado(ch, K) ? " · " + grado(ch, K) : ""}`;
  const bt = $("#beats"); if (bt.children.length !== BAR) bt.replaceChildren(...Array.from({length: BAR}, () => h("i"))); [...bt.children].forEach((x, j) => x.classList.toggle("acceso", running && j === R.step));
  $("#cnow").classList.toggle("cambia", lastBeat);
  $("#cnext").textContent = atEnd ? (lastBeat ? "fine del giro" : "ultimo accordo") : (lastBeat ? "cambia: " : "poi ") + nx.disp;
  const chips = $("#chips");
  if (chips) chips.replaceChildren(...C.map((c, j) => h("li", {class: "passo" + (inScale(c, K) ? "" : " fuori"), "aria-current": j === i ? "true" : null}, h("b", null, c.disp), h("span", {class: "dita"}, grado(c, K) || "fuori"))));
}

/* ---------- Gradi della scala: quiz e tabella ---------- */
function gradi(b){
  const ton = b.widget.ton, q = qz(b.id), v = st.S.gview[b.id] || "quiz";
  const out = h("div", {class: "palco-gradi"}, h("div", {class: "filtri", role: "group", "aria-label": "Vista"}, [["quiz", "Quiz"], ["tab", "Tabella"]].map(([k, l]) => scelta(l, "gview", v === k, {"data-v": k}))));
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
        h("div", {class: "filtri"}, azione("Riascolta", "tri", "quieta", {"data-i": i})),
        h("div", {class: "filtri", role: "group", "aria-label": "Com'è andata?"}, azione("Da ripassare", "quiz", "secondaria", {"data-v": "0"}), azione("Sapevo", "quiz", "secondaria", {"data-v": "1"})));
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
  return h("div", {class: "palco-sus"}, h("div", {class: "filtri"}, azione("Csus4, poi C", "sus", "secondaria", {"data-k": "4"}), azione("Csus2, poi C", "sus", "secondaria", {"data-k": "2"}), azione("sus4, sus2, poi C", "sus", "secondaria", {"data-k": "42"})),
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
    P.length ? h("div", {class: "filtri", id: "passi", role: "group", "aria-label": "Velocità da raggiungere"}, h("span", {class: "t-nota"}, "Velocità da raggiungere:"), P.map(x => scelta(String(+x), "bpmset", +x === v, {"data-v": +x}))) : null,
    h("div", {class: "metro"}, azione("Metronomo", "metro", "secondaria", {id: "mplay", "aria-pressed": "false"}), h("span", {class: "battiti", id: "mbeats", "aria-hidden": "true"}, h("i"), h("i"), h("i"), h("i"))));
}
export function battito(k){ $$("#mbeats i").forEach((x, j) => x.classList.toggle("acceso", j === k)); }
export function metroLibero(acceso){ const btn = $("#mplay"); if (btn){ btn.textContent = acceso ? "Ferma il metronomo" : "Metronomo"; btn.setAttribute("aria-pressed", String(acceso)); } }

/* ---------- Tempo e suono: sotto il palco ---------- */
export function tempoEl(b, F, conSuono = true){
  const V = F && F.spec.valori, v = valOf(b, F);
  return h("div", {class: "tempo"},
    h("div", {class: "tempo__bpm", role: "group", "aria-label": "Velocità del metronomo"},
      azione("−", "bpm", "secondaria", {"data-d": "-5", "aria-label": "Più lento"}),
      h("p", {class: "tempo__valore"}, h("span", {id: "bpmv", class: "t-titolo-3"}, String(bpmOf(b))), h("span", {class: "t-nota"}, " al minuto")),
      azione("+", "bpm", "secondaria", {"data-d": "5", "aria-label": "Più veloce"})),
    V && V.length > 1 ? h("div", {class: "filtri", role: "group", "aria-label": "Quanto dura ogni nota"}, h("span", {class: "t-nota"}, "Ogni nota:"), V.map(x => scelta(x === 1 ? "1 quarto" : x + " quarti", "valore", x === v, {"data-v": x}))) : null,
    conSuono ? h("div", {class: "filtri", role: "group", "aria-label": "Suono"}, scelta("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!st.S.snd.clic, {"data-k": "clic"})) : null);
}

/* ---------- Giuste di fila (blocchi con «fila») ---------- */
export function filaEl(b){
  const n = st.S.fila[b.id] || 0, best = st.S.best[b.id] || 0;
  return h("div", {class: "fila", id: "fila"},
    h("p", {class: "t-titolo-3"}, `Giuste di fila: ${n}`),
    h("div", {class: "filtri"}, azione("Giusta", "fila", "secondaria", {"data-v": "1"}), azione("Sbagliata", "fila", "secondaria", {"data-v": "0"})),
    h("p", {class: "t-nota"}, n >= 3 ? "Fissato: puoi alzare di 5 al minuto." : best ? `Record di oggi: ${best} di fila.` : "Quando sbagli, rallenta e riparti da zero."));
}
