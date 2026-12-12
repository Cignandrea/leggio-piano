/* pausa.js — in pausa: il solo posto con i comandi del blocco, raccolti. In cima «In pausa», dove sei e «Riprendi», l'unico bottone pieno;
   poi i comandi della volta, la tavola del tempo, quella del suono e della tastiera, la figura con i nomi delle note e le posizioni
   della mano; le fasi da toccare, «Come si fa» chiuso. «Blocco dopo ›» sta coi comandi, nella riga dei comandi quieti, a destra.
   Da aperto a sinistra i comandi, a destra la figura. */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, groupOf, fasiOf, phaseNow, repsOf, isGiro, isScale, giroOf, chordsOf, giroWin, bpmOf, valOf } from "./blocchi.js";
import { posizioni, finestraSu, guida, seguente, inEsercizio, posto } from "./flusso.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, keyInfo, grado, nomeDi } from "./teoria.js";
import { h, azione, scelta, metti, tavola } from "./dom.js";
import { comeSiFa, fasiEl, indietro, cima } from "./blocco.js";
import { sceltaScala, giroSeq, giroInfo, gustoEl, filaEl, tempoEl } from "./palco.js";
import { nomeFase, conta } from "./leggio.js";
import { svgIn } from "./prima.js";

/* ---------- La figura: la posizione di adesso con i nomi, e tutte le posizioni con le dita ---------- */
function figura(b){
  const F = curFig(); if (!F) return [];
  const g = groupOf(b, F), NG = F.groups.length, due = F.hands.length > 1, out = [];
  if (NG > 1) out.push(h("div", {class: "gruppo-nav"}, azione("‹", "grp", "secondaria", {"data-d": "-1", "aria-label": "Gruppo prima"}),
    h("p", {class: "t-nota"}, `gruppo ${g + 1} di ${NG}`), azione("›", "grp", "secondaria", {"data-d": "1", "aria-label": "Gruppo dopo"})));
  F.hands.forEach(hd => {
    const {P, dove} = posizioni(F, hd), k = (dove[g] && dove[g][0]) || 0, mie = P.map((p, j) => ({p, j})).filter(x => x.p.g === g);
    const p = P[k]; if (!p) return;
    const segni = [...p.note.values()].map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome}));
    const [lo, hi] = finestraSu(segni.map(x => x.m), 7), et = hd === "r" ? "destra" : "sinistra";
    out.push(h("div", {class: "kb-mano"},
      due ? h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), et) : null,
      svgIn("kb-box kb-pausa", kbGrande(lo, hi, segni, {...VICINO, nomi: true, tocca: true,
        label: `La posizione da cui riparte la mano ${et}, con i nomi delle note. Tocca un tasto per sentirlo.`}))));
    if (mie.length > 1) out.push(h("ol", {class: "posizioni", "aria-label": `Le posizioni della mano ${et}`},
      mie.map(({p: q, j}, z) => { const ns = [...q.note.values()];
        return h("li", {"aria-current": j === k ? "step" : null}, h("span", {class: "tondo", "data-stato": j === k ? "adesso" : "attesa", "aria-hidden": "true"}, String(z + 1)),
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
      {...VICINO, nomi: true, tocca: true, label: `Mano ${et}: ${ns.map(n => n.nome).join(", ")}. Tocca un tasto per sentirlo.`})));
  return [
    h("p", {class: "t-nota"}, giroInfo(b)),
    h("p", {class: "accordo-pausa"}, h("b", null, ch.disp), ` ${ch.nome}${grado(ch, K) ? " · " + grado(ch, K) : ""}`),
    kb("r", ch.rh, W.r, "destra, l'accordo"), kb("l", ch.bass, W.l, "sinistra, il basso"),
    giroSeq(b), gustoEl(b)];
}

const rigaQuieta = (...xs) => xs.some(Boolean) ? h("div", {class: "riga-quieta"}, xs) : null;

/* ---------- La schermata ---------- */
export function vistaPausa(sx, dx, largo){
  const b = curBlock(); if (!b) return;
  const S = st.S, F = fasiOf(b), i = phaseNow(b), c = conta(b), gi = isGiro(b), fig = gi ? null : curFig();
  const dove = [nomeFase(b) !== b.titolo ? nomeFase(b) : null, c ? `${c.cosa} ${c.n} di ${c.di}` : null].filter(Boolean).join(" · ");
  const j = seguente(S.cur), fine = R.ended;
  const comandi = [
    cima(indietro(), posto(b) ? h("p", {class: "t-nota"}, posto(b)) : null),
    R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    h("header", {class: "testa-blocco c-verdetto"}, h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, fine ? (inEsercizio() ? "Esercizio finito" : "Blocco finito") : "In pausa"),
      h("p", {class: "t-corpo"}, b.titolo), dove ? h("p", {class: "t-nota"}, dove) : null),
    azione(fine ? (inEsercizio() ? "Ancora" : "Rifai il blocco") : "Riprendi", "riprendi-blocco", "primaria", {class: "c-azione largo"}),
    fine ? null : h("div", {class: "comandi"}, azione("Ricomincia la volta", "ricomincia"),
      F.length > 1 ? azione("Fase dopo", "phase", "secondaria", {"data-i": i + 1, disabled: i + 1 >= F.length ? true : null}) : null),
    // i comandi quieti in una riga: a sinistra togli l'ultima volta, a destra il blocco dopo (a blocco finito pesa di più)
    rigaQuieta(repsOf(b).some(x => x > 0) ? azione("Togli l'ultima volta", "undo", "quieta", {class: "c-azione sinistra"}) : null,
      inEsercizio() ? null : azione(j < 0 ? "Fine ›" : "Blocco dopo ›", j < 0 ? "fine" : "seguente", fine ? "secondaria" : "quieta", {class: "c-azione avanti"})),
    tavola({class: "tempo-tavola", "aria-labelledby": "tempo-t"}, h("h2", {class: "tavola__titolo", id: "tempo-t"}, "Tempo"), tempoEl(b, fig, false)),
    tavola({class: "interruttori", "aria-labelledby": "int-t"}, h("h2", {class: "tavola__titolo", id: "int-t"}, "Suono e tastiera"),
      h("p", {class: "valuta__nome", id: "et-suono"}, "Suono"), h("div", {class: "filtri", role: "group", "aria-labelledby": "et-suono"},
        scelta("Note guida", "snd", !!S.snd.note, {"data-k": "note"}), scelta("Clic", "snd", !!S.snd.clic, {"data-k": "clic"})),
      h("p", {class: "valuta__nome", id: "et-tastiera"}, "Tastiera"), h("div", {class: "filtri", role: "group", "aria-labelledby": "et-tastiera"},
        scelta("Note accese a tempo", "guida", guida(b), {id: "guida"}))),
    isScale(b) ? sceltaScala(b, true) : null];
  const figuraEl = tavola({class: "figura", "aria-labelledby": "fig-t"}, h("h2", {class: "tavola__titolo", id: "fig-t"}, gi ? "L'accordo" : "Da dove riparti"), gi ? giro(b) : figura(b));
  const resto = [b.fila ? filaEl(b) : null, fasiEl(b), comeSiFa(b, false)];
  if (largo){ metti(sx, comandi); metti(dx, figuraEl, resto); }
  else { metti(sx, comandi, figuraEl, resto); metti(dx); }
}
