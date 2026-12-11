/* pausa.js — in pausa: il solo posto con i comandi del blocco, raccolti. In cima «In pausa» e «Riprendi», l'unico bottone pieno;
   poi la volta e la fase, il tempo, gli interruttori (Suono, Tastiera), la figura con i nomi delle note e le posizioni della mano;
   chiusi in fondo le fasi e «Come si fa»; poi «‹ Oggi» e «Blocco dopo ›».
   Da aperto a sinistra i comandi, a destra la figura. */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, groupOf, fasiOf, phaseNow, repsOf, isGiro, isScale, giroOf, chordsOf, giroWin, bpmOf, valOf } from "./blocchi.js";
import { posizioni, finestraSu, guida, seguente, inEsercizio } from "./flusso.js";
import { kbGrande } from "./tastiera.js";
import { wi, fromWi, keyInfo, grado, nomeDi } from "./teoria.js";
import { h, azione, scelta, metti } from "./dom.js";
import { comeSiFa, fasiEl, indietro } from "./blocco.js";
import { sceltaScala, giroSeq, giroInfo, gustoEl, filaEl } from "./palco.js";
import { nomeFase, conta } from "./leggio.js";
import { svgIn } from "./prima.js";

/* ---------- La figura: la posizione di adesso con i nomi, e tutte le posizioni con le dita ---------- */
function figura(b){
  const F = curFig(); if (!F) return [];
  const g = groupOf(b, F), NG = F.groups.length, due = F.hands.length > 1, out = [];
  if (NG > 1) out.push(h("div", {class: "riga gruppo-nav"}, azione("‹", "grp", "secondaria", {"data-d": "-1", "aria-label": "Gruppo prima"}),
    h("p", {class: "t-nota"}, `gruppo ${g + 1} di ${NG}`), azione("›", "grp", "secondaria", {"data-d": "1", "aria-label": "Gruppo dopo"})));
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), k = (dove[g] && dove[g][0]) || 0, mie = P.map((p, j) => ({p, j})).filter(x => x.p.g === g);
    const p = P[k]; if (!p) return;
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome}));
    const [lo, hi] = finestraSu(segni.map(x => x.m), 9), et = hd === "r" ? "destra" : "sinistra";
    out.push(h("div", {class: "kb-mano"},
      due ? h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), et) : null,
      svgIn("kb-box kb-pausa", kbGrande(lo, hi, segni, {nomi: true, tocca: true, H: 150, BH: 92,
        label: `La posizione da cui riparte la mano ${et}, con i nomi delle note. Tocca un tasto per sentirlo.`}))));
    if (mie.length > 1) out.push(h("ol", {class: "posizioni", "aria-label": `Le posizioni della mano ${et}`},
      mie.map(({p: q, j}, z) => { const ns = [...q.note.values()];
        return h("li", {"aria-current": j === k ? "step" : null}, h("span", {class: "n"}, `${z + 1}ª`),
          h("span", null, ns.map(n => n.nome || nomeDi(n.m)).join(" · ")), h("span", {class: "dita"}, ns.map(n => n.f).join(" "))); })));
  });
  if (F.missing.length) F.missing.forEach(hd => out.push(h("p", {class: "c-avviso", "data-tono": "attenzione"}, h("strong", null, "Manca: "),
    `la figura per la ${hd === "r" ? "destra" : "sinistra"} non è ancora nel quaderno; chiedila al maestro.`)));
  F.hands.forEach(hd => { const x = F.spec.mani[hd].incerto; if (x) out.push(h("p", {class: "t-nota"}, `${hd === "r" ? "Mano destra" : "Mano sinistra"}: ${x}.`)); });
  return out;
}
function giro(b){
  const g = giroOf(b), C = chordsOf(g), W = giroWin(C), K = keyInfo(g.ton), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
  const kb = (hd, ns, lo, et) => h("div", {class: "kb-mano"}, h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), et),
    svgIn("kb-box kb-pausa", kbGrande(lo, fromWi(wi(lo) + W.n - 1), ns.map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome})),
      {nomi: true, tocca: true, H: 110, BH: 68, label: `Mano ${et}: ${ns.map(n => n.nome).join(", ")}. Tocca un tasto per sentirlo.`})));
  return [
    h("p", {class: "t-nota"}, giroInfo(b)),
    h("p", {class: "accordo-pausa"}, h("b", null, ch.disp), ` ${ch.nome}${grado(ch, K) ? " · " + grado(ch, K) : ""}`),
    kb("r", ch.rh, W.r, "destra, l'accordo"), kb("l", ch.bass, W.l, "sinistra, il basso"),
    giroSeq(b), gustoEl(b)];
}

/* ---------- La schermata ---------- */
export function vistaPausa(sx, dx, largo){
  const b = curBlock(); if (!b) return;
  const S = st.S, F = fasiOf(b), i = phaseNow(b), c = conta(b), gi = isGiro(b), fig = gi ? null : curFig();
  const dove = [b.titolo, nomeFase(b) !== b.titolo ? nomeFase(b) : null, c ? `${c.cosa} ${c.n} di ${c.di}` : null].filter(Boolean).join(" · ");
  const V = fig && fig.spec.valori, v = valOf(b, fig), j = seguente(S.cur);
  const comandi = [
    h("div", {class: "c-verdetto"}, h("p", {class: "c-verdetto__frase", id: "titolo-blocco", tabindex: "-1"}, R.ended ? (inEsercizio() ? "Esercizio finito" : "Blocco finito") : "In pausa"), h("p", {class: "t-nota"}, dove)),
    R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    azione(R.ended ? (inEsercizio() ? "Ancora" : "Rifai il blocco") : "Riprendi", "riprendi-blocco", "primaria", {class: "c-azione largo"}),
    R.ended ? null : h("div", {class: "comandi comandi--larghi"}, azione("Ricomincia la volta", "ricomincia"),
      F.length > 1 ? azione("Fase dopo", "phase", "secondaria", {"data-i": i + 1, disabled: i + 1 >= F.length ? true : null}) : null),
    repsOf(b).some(x => x > 0) ? azione("Togli l'ultima volta", "undo", "quieta", {class: "c-azione sinistra"}) : null,
    h("div", {class: "tempo", role: "group", "aria-label": "Velocità del metronomo"},
      azione("−", "bpm", "secondaria", {"data-d": "-5", "aria-label": "Più lento"}),
      h("p", {class: "tempo__valore"}, h("span", {class: "tempo__v", id: "bpmv"}, String(bpmOf(b))), h("span", {class: "t-nota"}, " al minuto")),
      azione("+", "bpm", "secondaria", {"data-d": "5", "aria-label": "Più veloce"})),
    V && V.length > 1 ? h("div", {class: "filtri", role: "group", "aria-label": "Quanto dura ogni nota"}, h("span", {class: "t-nota"}, "Ogni nota:"),
      V.map(x => scelta(x === 1 ? "1 quarto" : x + " quarti", "valore", x === v, {"data-v": x}))) : null,
    h("div", {class: "interruttori"},
      h("p", {id: "et-suono"}, "Suono"), h("div", {class: "filtri", role: "group", "aria-labelledby": "et-suono"},
        scelta("Note guida", "snd", !!S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!S.snd.clic, {"data-k": "clic"})),
      h("p", {id: "et-tastiera"}, "Tastiera"), h("div", {class: "filtri", role: "group", "aria-labelledby": "et-tastiera"},
        scelta("Note accese a tempo", "guida", guida(b), {id: "guida"}))),
    isScale(b) ? sceltaScala(b) : null];
  const figuraEl = gi ? giro(b) : figura(b);
  const chiusi = [b.fila ? filaEl(b) : null, h("div", {class: "chiusi"}, fasiEl(b), comeSiFa(b, false)),
    h("div", {class: "riga"}, indietro(), inEsercizio() ? null : azione(j < 0 ? "Fine ›" : "Blocco dopo ›", j < 0 ? "fine" : "seguente", "quieta"))];
  if (largo){ metti(sx, comandi, chiusi); metti(dx, figuraEl); }
  else { metti(sx, comandi, figuraEl, chiusi); metti(dx); }
}
