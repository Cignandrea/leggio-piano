/* blocco.js — il blocco al piano: in grande la fase e le volte, poi la tastiera, sotto i comandi del tempo,
   chiusi «Le fasi» e «Come si fa». Lo usano la sessione e, poi, gli esercizi. */
import { st, R } from "./stato.js";
import { blocks, curBlock, curFig, fasiOf, phaseNow, targetOf, countOf, repsOf, hasBeat, isQuiz, isFig, isGiro, isMetro, soloTesto, qz } from "./blocchi.js";
import { h, $, azione, metti } from "./dom.js";
import { palco, aggiornaPalco, tempoEl, filaEl } from "./palco.js";

let ripresa = null; // «dov'eri»: si mostra una volta, alla riapertura
export const mostraRipresa = t => { ripresa = t; };
const volteDi = N => N === 1 ? "volta" : "volte";

export function vistaBlocco(){
  const el = $("#blocco"); if (!el) return;
  const b = curBlock(); if (!b){ el.replaceChildren(); return; }
  const n = blocks().length, beat = hasBeat(b) || isQuiz(b);
  if (R.phase < 0) R.phase = phaseNow(b);
  const stage = h("section", {class: "palco", id: "palco", "aria-label": "Al piano"});
  const p = palco(b); if (p) stage.append(p);
  metti(el,
    h("div", {class: "cima"}, azione("‹ Oggi", "home", "quieta", {class: "c-azione solo-stretto"}), h("p", {class: "t-nota"}, `Blocco ${st.S.cur + 1} di ${n}`)),
    h("h2", {class: "t-titolo-3 titolo-blocco", id: "titolo-blocco", tabindex: "-1"}, b.titolo),
    ripresa ? h("p", {class: "c-ripresa"}, ripresa) : null,
    beat ? verdetto(b) : null,
    R.ended ? fatto(b) : null,
    soloTesto(b) ? comeSiFa(b, true) : null,
    p ? stage : null,
    isFig(b) || isGiro(b) || isMetro(b) ? tempoEl(b, isFig(b) ? curFig() : null, !isMetro(b)) : null,
    b.fila ? filaEl(b) : null,
    fasiEl(b),
    soloTesto(b) ? null : comeSiFa(b, false));
  aggiornaPalco(); aggiornaConta();
}
function verdetto(b){
  const F = fasiOf(b);
  const fase = F.length > 1 || !!F[0].nome;
  return h("div", {class: "c-verdetto ora" + (fase ? "" : " senza-fase")},
    fase ? h("p", {class: "c-verdetto__frase", id: "fase-ora"}) : null,
    h("p", {class: "volte", id: "volte"}, h("span", {class: "t-numero", id: "volte-n"}), h("span", {class: "volte__di", id: "volte-di"}),
      h("span", {class: "c-attacco", id: "attacco", role: "status", hidden: true})),
    F.length > 1 ? h("p", {class: "t-nota", id: "fase-poi"}) : null,
    hasBeat(b) ? azione("Togli l'ultima volta", "undo", "quieta", {id: "undo", hidden: true}) : null);
}
function fatto(b){
  const n = blocks().length, nx = st.S.cur + 1 < n ? blocks()[st.S.cur + 1] : null;
  return h("div", {class: "c-fatto", role: "status"}, h("span", null, nx ? `Fatto. Dopo: ${nx.titolo}` : "Fatto: era l'ultimo blocco."), hasBeat(b) ? azione("Annulla", "undo", "secondaria") : null);
}
function comeSiFa(b, aperto){
  const corpo = [
    b.scopo ? h("p", {class: "t-corpo come__scopo"}, b.scopo) : null,
    b.testo ? testoEl(b.testo) : null,
    b.occhio ? h("p", {class: "t-corpo"}, h("strong", null, "Occhio: "), b.occhio) : null,
    isGiro(b) ? h("p", {class: "t-nota"}, "Sotto ogni accordo c'è il suo grado nella tonalità; «fuori» vuol dire fuori dalla scala.") : null,
    b.avviso ? h("p", {class: "c-avviso", "data-tono": "attenzione"}, h("strong", null, "Attenzione: "), b.avviso) : null,
    b.rif ? h("p", {class: "t-nota"}, b.rif) : null];
  return aperto ? h("div", {class: "come aperto"}, corpo) : h("details", {class: "c-dettaglio come"}, h("summary", null, "Come si fa"), corpo);
}
/* Un testo con dentro un elenco numerato («1. … 2. … 3. …») si presenta come elenco: le stesse parole, una voce per riga.
   Una frase breve dopo l'ultima domanda di una voce («Dalle lezioni prima.») è il titolo del gruppo che segue. */
function testoEl(t){
  const parti = t.split(/\s+(?=\d{1,2}\.\s)/), testa = /^\d{1,2}\.\s/.test(parti[0]) ? null : parti.shift();
  const voci = parti.map(x => ({n: parseInt(x, 10), t: x.replace(/^\d{1,2}\.\s+/, "")}));
  if (voci.length < 3 || voci.some((v, i) => v.n !== i + 1)) return h("p", {class: "t-corpo"}, t);
  const gruppi = [{titolo: testa, voci: []}];
  voci.forEach((v, i) => {
    const q = v.t.lastIndexOf("?"), coda = q >= 0 ? v.t.slice(q + 1).trim() : "";
    if (i < voci.length - 1 && coda && coda.length <= 40 && !coda.includes("?")){ gruppi[gruppi.length - 1].voci.push({n: v.n, t: v.t.slice(0, q + 1)}); gruppi.push({titolo: coda, voci: []}); }
    else gruppi[gruppi.length - 1].voci.push(v);
  });
  const titolo = x => x ? h("p", {class: "elenco__gruppo"}, x.replace(/[.:]\s*$/, "")) : null;
  return h("div", {class: "elenco"}, gruppi.map(g => [titolo(g.titolo),
    h("ol", {class: "elenco__voci", start: g.voci[0].n}, g.voci.map(v => h("li", {class: "t-corpo"}, v.t)))]).flat());
}
function fasiEl(b){
  const F = fasiOf(b); if (F.length < 2) return null;
  return h("details", {class: "c-dettaglio fasi", id: "fasi"}, h("summary", {id: "fasi-sommario"}), h("ol", {class: "fasi__lista", id: "fasi-lista"}));
}
export function aggiornaFasi(){
  const b = curBlock(), ol = $("#fasi-lista"); if (!b || !ol) return;
  const F = fasiOf(b), i = phaseNow(b), fatte = F.filter((f, j) => countOf(b, j) >= targetOf(b, f)).length;
  $("#fasi-sommario").textContent = `Le fasi: ${fatte} di ${F.length} fatte`;
  ol.replaceChildren(...F.map((f, j) => { const N = targetOf(b, f), c = Math.min(countOf(b, j), N);
    return h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "phase", "data-i": j, "data-stato": c >= N ? "chiuso" : j === i ? null : "in-attesa", "aria-current": j === i ? "step" : null},
      h("span", {class: "c-voce__titolo"}, f.nome || `Fase ${j + 1}`), h("span", {class: "c-voce__meta"}, h("span", null, `${c} di ${N} ${volteDi(N)}`)))); }));
}
/* Le volte contate, la fase di adesso e quella dopo (era updCounter). */
export function aggiornaConta(){
  const b = curBlock(); if (!b) return;
  const F = fasiOf(b), i = phaseNow(b), nEl = $("#volte-n"), dEl = $("#volte-di");
  if (nEl && dEl){
    if (isQuiz(b)){ const q = qz(b.id), n = R.ended ? 7 : q.done.length; nEl.textContent = n; dEl.textContent = " di 7 gradi giusti"; }
    else { const N = targetOf(b, F[i]), n = Math.min(countOf(b, i), N); nEl.textContent = n; dEl.textContent = ` di ${N} ${volteDi(N)}`; }
  }
  const fo = $("#fase-ora"); if (fo) fo.textContent = F[i].nome || "";
  const fp = $("#fase-poi"); if (fp) fp.textContent = i + 1 < F.length ? "poi: " + (F[i + 1].nome || `fase ${i + 2}`) : "è l'ultima fase";
  const u = $("#undo"); if (u) u.hidden = !repsOf(b).some(x => x > 0);
  aggiornaFasi();
}
/* Rifà solo il palco (cambio di fase, di vista del quiz). */
export function rifaiPalco(){
  const b = curBlock(), stage = $("#palco"); if (!b || !stage) return;
  const p = palco(b);
  stage.replaceChildren(...[p].filter(Boolean)); aggiornaPalco(); aggiornaConta();
}
/* Il conteggio d'attacco copre le volte (la tastiera resta libera); una volta finita o una fase nuova
   fanno lampeggiare, per un attimo, il numero o la fase che sono appena cambiati. */
export function attacco(text, tipo, ms){
  const ov = $("#attacco"); clearTimeout(R.pillT);
  const spegni = () => { if (ov) ov.hidden = true; document.querySelectorAll(".lampo").forEach(x => x.classList.remove("lampo")); };
  spegni(); if (text == null) return;
  if (tipo === "conto"){ if (ov){ ov.textContent = text; ov.hidden = false; } }
  else { const t = $(tipo === "fase" ? "#fase-ora" : "#volte"); if (t) t.classList.add("lampo"); }
  if (ms) R.pillT = setTimeout(spegni, ms);
}
