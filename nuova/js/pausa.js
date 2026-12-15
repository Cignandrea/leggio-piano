/* pausa.js — in pausa, nella forma «Edizione»: il solo posto con i comandi del blocco, raccolti.
   In cima «In pausa», il blocco col suo numero, la fase e la volta; «Riprendi», il solo rosso; poi i comandi che portano
   avanti, uguali e in una riga (ricomincia la volta, fase dopo, blocco dopo); il tempo con − e +; la figura da cui riparte
   la mano, con i nomi delle note. Dietro un tocco le fasi e «Come si fa». Suono e clic stanno in Altro (un posto solo);
   qui resta solo ciò che vale per questo blocco: le note accese a tempo. Da aperto a sinistra i comandi, a destra la figura. */
import { st, R } from "./stato.js";
import { curBlock, curFig, groupOf, fasiOf, phaseNow, repsOf, isGiro, isScale, giroOf, chordsOf, giroWin } from "./blocchi.js";
import { posizioni, finestraSu, guida, seguente, inEsercizio, numero } from "./flusso.js";
import { kbGrande, VICINO } from "./tastiera.js";
import { wi, fromWi, keyInfo, grado, nomeDi } from "./teoria.js";
import { h, azione, scelta, metti, tondo } from "./dom.js";
import { romano, lettera, letteraAccanto } from "./segni.js";
import { comeSiFa, fasiEl, indietro, cima } from "./blocco.js";
import { sceltaScala, giroSeq, giroInfo, gustoEl, filaEl, tempoEl } from "./palco.js";
import { nomeFase, conta } from "./leggio.js";
import { svgIn, attaccoEl } from "./prima.js";

/* ---------- La figura: la posizione di adesso con i nomi, e tutte le posizioni con le dita ---------- */
function figura(b){
  const F = curFig(); if (!F) return [];
  const g = groupOf(b, F), NG = F.groups.length, due = F.hands.length > 1, out = [];
  if (NG > 1) out.push(h("div", {class: "gruppo-nav"}, azione("Gruppo prima", "grp", "quieta", {"data-d": "-1"}),
    h("p", {class: "t-nota"}, `gruppo ${g + 1} di ${NG}`), azione("Gruppo dopo", "grp", "quieta", {"data-d": "1"})));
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
        return h("li", {"aria-current": j === k ? "step" : null}, tondo(z + 1, j === k ? "adesso" : "attesa", {"aria-hidden": "true"}),
          h("span", null, ns.map(n => n.nome || nomeDi(n.m)).join(" · ")), h("span", {class: "dita"}, ns.map(n => n.f).join(" "))); })));
  });
  if (F.missing.length) F.missing.forEach(hd => out.push(h("p", {class: "avvertenza"}, "[", h("span", {class: "avvertenza__parola"}, "Manca:"), " ",
    `la figura per la ${hd === "r" ? "destra" : "sinistra"} non è ancora nel quaderno; chiedila al maestro.]`)));
  F.hands.forEach(hd => { const x = F.spec.mani[hd].incerto; if (x) out.push(h("p", {class: "t-nota"}, `${hd === "r" ? "Mano destra" : "Mano sinistra"}: ${x}.`)); });
  return out;
}
function giro(b){
  const g = giroOf(b), C = chordsOf(g), W = giroWin(C), K = keyInfo(g.ton), ch = C[(st.S.giroPos[b.id] || 0) % C.length];
  const kb = (hd, ns, lo, et) => h("div", {class: "kb-mano"}, h("p", {class: "mano-et " + hd}, h("i", {"aria-hidden": "true"}), et),
    svgIn("kb-box kb-pausa", kbGrande(lo, fromWi(wi(lo) + W.n - 1), ns.map(n => ({m: n.m, f: n.f, h: hd, k: "pos", nome: n.nome})),
      {...VICINO, nomi: true, tocca: true, label: `Mano ${et}: ${ns.map(n => n.nome).join(", ")}. Tocca un tasto per sentirlo.`})));
  // prima l'accordo e le due mani (da dove si riparte); il giro intero e il brano (livello, autore, tonalità) vengono dopo
  return [
    h("p", {class: "accordo-pausa"}, h("b", null, ch.disp), ` ${ch.nome}${grado(ch, K) ? " · " + grado(ch, K) : ""}`),
    kb("r", ch.rh, W.r, "destra, l'accordo"), kb("l", ch.bass, W.l, "sinistra, il basso"),
    giroSeq(b), h("p", {class: "t-nota"}, giroInfo(b)), gustoEl(b)];
}

/* ---------- La schermata ---------- */
export function vistaPausa(sx, dx, largo){
  const b = curBlock(); if (!b) return;
  const S = st.S, F = fasiOf(b), i = phaseNow(b), c = conta(b), gi = isGiro(b), fig = gi ? null : curFig();
  const j = seguente(S.cur), fine = R.ended, es = inEsercizio();
  const dove = F.length > 1 || c ? h("p", {class: "pausa-dove"}, F.length > 1 ? [letteraAccanto(i, F[i].nome) ? tondo(lettera(i), "scelto", {"aria-hidden": "true"}) : null, h("span", null, nomeFase(b))] : null,
    c ? h("span", {class: "pausa-dove__volta"}, `${c.cosa} ${c.n} di ${c.di}`) : null) : null;
  const avanti = [
    fine ? null : azione("Ricomincia la volta", "ricomincia"),
    !fine && F.length > 1 && i + 1 < F.length ? azione("Fase dopo", "phase", "secondaria", {"data-i": i + 1}) : null,
    es ? null : azione(j < 0 ? "Fine" : "Blocco dopo", j < 0 ? "fine" : "seguente")].filter(Boolean);
  const comandi = [
    cima(indietro()),
    R.ripresa ? h("p", {class: "c-ripresa"}, R.ripresa) : null,
    h("header", {class: "testa-pausa c-verdetto"},
      h("h1", {class: "t-titolo-2", id: "titolo-blocco", tabindex: "-1"}, fine ? (es ? "Esercizio finito" : "Blocco finito") : "In pausa"),
      h("p", {class: "pausa-blocco"}, es ? null : tondo(romano(numero(b)), "adesso", {"aria-hidden": "true"}), h("span", null, b.titolo)), dove),
    attaccoEl(fine ? (es ? "Ancora" : "Rifai il blocco") : "Riprendi", "riprendi-blocco", false),
    avanti.length ? h("div", {class: "comandi-uguali", role: "group", "aria-label": "Avanti"}, avanti) : null,
    h("section", {class: "tempo-pausa", "aria-label": "Tempo"}, tempoEl(b, fig, false))];
  // la figura parla da sola: il suo titolo resta per chi legge con la voce
  const figuraEl = h("section", {class: "figura", "aria-labelledby": "fig-t"}, h("h2", {class: "sr", id: "fig-t"}, gi ? "L'accordo" : "Da dove riparti"), gi ? giro(b) : figura(b),
    repsOf(b).some(x => x > 0) ? azione("Togli l'ultima volta", "undo", "quieta", {class: "c-azione sinistra"}) : null);
  // «Note accese a tempo» vale per questo esercizio: sta dietro, dopo le fasi (contratto della Pausa: al più 7 comandi in vista)
  const resto = [isScale(b) ? sceltaScala(b, false) : null, b.fila ? filaEl(b) : null, fasiEl(b),
    h("div", {class: "filtri"}, scelta("Note accese a tempo", "guida", guida(b), {id: "guida"})), comeSiFa(b, false)];
  if (largo){ metti(sx, comandi); metti(dx, figuraEl, resto); }
  // sul telefono chiuso la prima schermata tiene solo ciò che serve adesso (app.css: .tutta-prima); il resto comincia sotto
  else { metti(sx, h("div", {class: "tutta-prima"}, comandi, figuraEl), resto); metti(dx); }
}
