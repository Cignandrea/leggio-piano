/* pausa.js — in pausa: il solo posto con i comandi dell'esercizio. In alto dov'eri, i comandi che portano avanti e
   il tempo; poi la figura da cui riparte la mano, coi nomi delle note; dietro un tocco le fasi, le posizioni e «Come si fa»; in
   basso «Riprendi». */
import { st, R } from "./stato.js";
import { curFig, groupOf, fasiOf, phaseNow, targetOf, countOf, repsOf, isGiro, isScale, giroOf, chordsOf, giroWin } from "./blocchi.js";
import { posizioni, finestraSu, guida } from "./flusso.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, keyInfo, grado, nomeDi } from "./teoria.js";
import { h, azione, leva, dettaglio, svg } from "./dom.js";
import { comeSiFa } from "./blocco.js";
import { sceltaScala, scalaDetta, giroSeq, giroInfo, gustoEl, tempoEl } from "./palco.js";
import { nomeFase, manoEt } from "./prima.js";

const kbPausa = (lo, hi, segni, label) => h("div", {class: "kb-box"}, svg(kbGrande(lo, hi, segni, {...VICINO, nomi: true, tocca: true, label: label + " Tocca un tasto per sentirlo."})));
/* La posizione di adesso con i nomi, e tutte le posizioni con le dita. */
function figura(b){
  const F = curFig(); if (!F) return {disegno: [], posti: null};
  const g = groupOf(b, F), NG = F.groups.length, due = F.hands.length > 1, disegno = [], posti = [];
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), k = (dove[g] && dove[g][0]) || 0, p = P[k]; if (!p) return;
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome})), [lo, hi] = finestraSu(segni.map(x => x.m), 7), et = hd === "r" ? "destra" : "sinistra";
    disegno.push(h("div", {class: "kb-mano"}, due ? manoEt(hd, et) : null, kbPausa(lo, hi, segni, `Da dove riparte la mano ${et}.`)));
    const mie = P.map((q, j) => ({q, j})).filter(x => x.q.g === g);
    if (mie.length > 1) posti.push(due ? h("p", {class: "etichetta"}, "Mano " + et) : null, h("ol", {class: "posizioni", "aria-label": `Le posizioni della mano ${et}`},
      mie.map(({q, j}) => { const ns = [...q.note.values()]; return h("li", {"aria-current": j === k ? "step" : null}, h("span", null, ns.map(n => n.nome || nomeDi(n.m)).join(", ")), h("span", {class: "valore"}, ns.map(n => n.f).join(" "))); })));
    const x = F.spec.mani[hd].incerto; if (x) posti.push(h("p", {class: "t-nota"}, `Mano ${et}: ${x}.`));
  });
  if (NG > 1) disegno.push(h("div", {class: "comandi comandi--fra"}, azione("Gruppo prima", "grp", "quieta", {"data-d": "-1"}), h("p", {class: "t-nota"}, `${g + 1} di ${NG}`), azione("Gruppo dopo", "grp", "quieta", {"data-d": "1"})));
  F.missing.forEach(hd => disegno.push(h("p", {class: "t-nota"}, `La figura per la ${hd === "r" ? "destra" : "sinistra"} manca ancora: chiedila al maestro.`)));
  return {disegno, posti: posti.filter(Boolean)};
}
function giro(b){
  const sola = fasiOf(b)[phaseNow(b)].mano, g = giroOf(b), C = chordsOf(g), W = giroWin(C), K = keyInfo(g.ton), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
  const kb = (hd, ns, lo, et) => h("div", {class: "kb-mano"}, manoEt(hd, et),
    kbPausa(lo, fromWi(wi(lo) + W.n - 1), ns.map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome})), `Mano ${et}: ${ns.map(n => n.nome).join(", ")}.`));
  return {disegno: [h("p", {class: "accordo-pausa"}, h("b", null, ch.disp), [ch.nome, grado(ch, K)].filter(Boolean).join(", ")), sola === "l" ? null : kb("r", ch.rh, W.r, "destra, l'accordo"), sola === "r" ? null : kb("l", ch.bass, W.l, "sinistra, il basso")],
    posti: [giroSeq(b), h("p", {class: "t-nota"}, "Sotto ogni accordo c'è il suo grado; «fuori» vuol dire fuori dalla scala."), h("p", {class: "t-nota"}, giroInfo(b)), gustoEl(b)]};
}
const riga = (nome, valore, ...corpo) => dettaglio([h("span", null, nome), h("span", {class: "valore"}, valore)], null, corpo);
function fasiEl(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  const i = phaseNow(b), fatte = F.filter((f, j) => countOf(b, j) >= targetOf(b, f)).length;
  return riga("Le fasi", `${fatte} di ${F.length} fatte`, h("ol", {class: "c-elenco fasi"}, F.map((f, j) => { const N = targetOf(b, f), c = Math.min(countOf(b, j), N);
    return h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "phase", "data-i": j, "aria-current": j === i ? "step" : null},
      h("span", {class: "c-voce__titolo"}, nomeFase(f, j)), h("span", {class: "c-voce__meta"}, c >= N ? "fatta" : N > 1 ? `${c} di ${N} volte` : ""))); })));
}

export function vistaPausa(b){
  const F = fasiOf(b), i = phaseNow(b), gi = isGiro(b), {disegno, posti} = gi ? giro(b) : figura(b);
  return [
    h("div", {class: "s-corpo"},
      h("div", {class: "comandi", role: "group", "aria-label": "Avanti"}, azione("Ricomincia la volta", "ricomincia"),
        i + 1 < F.length ? azione("Fase dopo", "phase", "secondaria", {"data-i": i + 1}) : null, azione("Finisci qui", "finisci-qui")),
      tempoEl(b, gi ? null : curFig())),
    h("div", {class: "s-figura"}, h("section", {class: "c-scheda s-figura", "aria-label": "Da dove riparti"}, disegno), h("section", {class: "c-scheda s-righe", "aria-label": "Il resto"}, h("div", {class: "c-elenco"},
      isScale(b) ? riga("Scala", scalaDetta(b), sceltaScala(b)) : null, fasiEl(b),
      posti && posti.length ? dettaglio(gi ? "Il giro intero" : "Tutte le posizioni", null, posti) : null,
      leva("Note accese a tempo", "guida", guida(b)), comeSiFa(b)),
      repsOf(b).some(x => x > 0) ? azione("Togli l'ultima volta", "undo", "quieta") : null)),
    h("div", {class: "s-piede"}, azione("Riprendi", "riprendi", "primaria"))];
}
