/* q-stampa.js — la stampa: una lezione, il sommario con l'indice, o tutto; A4, in bianco e nero, con i caratteri fermi della carta.
   I fogli sono quelli dell'app in uso, uguali uno per uno (tests/cenno_quaderno.py li confronta): qui cambia solo come si scelgono.
   L'anteprima mette i fogli uno accanto all'altro e li conta; ciò che si vede è la carta vera, rimpicciolita. */
import { $, h, metti, azione, testata, voce, elenco, dettaglio, scheda, conta } from "./dom.js";
import { Q, str, arr, lezioni, capitolo, paragrafi, ultima, paragrafiDellArgomento, toDate, dLunga } from "./q-dati.js";
import { md, blocchi, disegnaAbc } from "./q-testo.js";
import { nomeLezione } from "./q-via.js";
import { vista } from "./q-pagine.js";

let cosa = "";

/* ---------- I fogli ---------- */
function corpoCapitolo(l){
  const C = {carta: true}, out = [h("header", {class: "q-c-testa"},
    h("p", {class: "q-c-corsa"}, h("span", {text: "Capitolo " + l._n}), h("span", {text: dLunga(l.data)})), h("h2", {class: "q-c-titolo", text: nomeLezione(l)}),
    l.cornice ? md(l.cornice, C, "q-cornice") : null)];
  if (arr(l.riassunto).length) out.push(h("section", {class: "q-riassunto"}, h("p", {class: "q-etichetta", text: "Riassunto"}),
    h("div", {class: "q-schede"}, arr(l.riassunto).map(r => h("section", {class: "q-scheda"}, h("h4", {text: str(r.titolo)}), md(r.md, C))))));
  for (const w of paragrafi().filter(x => x.l === l)) out.push(h("section", {class: "q-sez"}, h("h3", {class: "q-sez__titolo"}, h("span", {class: "q-num", text: w.num}), " " + str(w.s.titolo)), blocchi(w, C).nodi));
  return out;
}
function indiceAnalitico(){
  const L = new Map(); [...Q.argomenti].sort((a, b) => str(a.titolo).localeCompare(str(b.titolo), "it", {sensitivity: "base"})).forEach(a => { const x = (str(a.titolo).normalize("NFD").replace(/[\u0300-\u036f]/g, "")[0] || "#").toUpperCase(); if (!L.has(x)) L.set(x, []); L.get(x).push(a); });
  return h("div", {class: "q-analitico"}, [...L].map(([x, voci]) => h("section", {class: "q-lettera"}, h("h2", {class: "q-lettera__t", text: x}), voci.map(a => { const w = paragrafiDellArgomento(a._id);
    return h("div", {class: "q-voce"}, h("p", null, h("b", {text: str(a.titolo) || a._id}), a.area ? h("span", {class: "q-area", text: " · " + str(a.area).toLowerCase()}) : null), a.definizione ? h("p", {class: "q-def", text: str(a.definizione)}) : null,
      w.length ? h("p", {class: "q-refs"}, w.map(r => h("span", {class: "q-ref-carta", text: "§" + r.num + " " + str(r.s.titolo)}))) : null); }))));
}
function fogli(){
  const ls = lezioni(), agg = Q.info && toDate(Q.info.aggiornato) ? "aggiornato al " + dLunga(Q.info.aggiornato) : "", piedi = [], carta = h("div", {class: "q-carta"});
  const foglio = (nome, piede, ...k) => { piedi.push([nome, piede]); return h("div", {class: "q-foglio", style: "page:" + nome}, ...k); };
  const testa = (t, ...k) => h("header", {class: "q-c-testa"}, h("h2", {class: "q-c-titolo", text: t}), k);
  const sommario = () => foglio("somm", "Sommario · " + agg, h("section", {class: "q-somm"}, testa("Sommario", agg ? h("p", {class: "q-agg", text: `Capitoli 1–${ls.length} · ${agg}`}) : null),
    h("ol", null, ls.map(l => h("li", {class: "q-somm__cap"}, h("p", {class: "q-somm__t"}, h("span", {class: "q-num", text: String(l._n)}), " " + nomeLezione(l)), h("ul", null, arr(l.sezioni).map(s => h("li", null, h("span", {class: "q-num", text: str(s.num)}), " " + str(s.titolo)))))))));
  const indice = () => foglio("ind", "Indice analitico · " + agg, h("section", {class: "q-ind"}, testa("Indice analitico", h("p", {class: "q-agg", text: "Gli argomenti in ordine alfabetico, con i paragrafi in cui compaiono." + (agg ? " " + agg[0].toUpperCase() + agg.slice(1) + "." : "")})), indiceAnalitico()));
  const cap = l => foglio("cap" + l._n, "Capitolo " + l._n + " · " + nomeLezione(l), ...corpoCapitolo(l));
  if (cosa === "tutto"){
    carta.append(h("section", {class: "q-copertina", style: "page:copertina"}, h("h1", {class: "q-copertina__t", text: "Quaderno di pianoforte"}), h("p", {class: "q-copertina__s", text: "Manuale costruito lezione dopo lezione"})));
    if (Q.percorso && str(Q.percorso.md)) carta.append(foglio("pref", "Prefazione", testa(str(Q.percorso.titolo) || "Prefazione"), md(Q.percorso.md, {carta: true}, "q-cornice")));
    carta.append(sommario(), ...ls.map(cap), indice());
  } else if (cosa === "agg") carta.append(sommario(), indice()); else carta.append(cap(capitolo(+cosa.slice(4))));
  // a piè di pagina il nome del foglio
  const css = x => '"' + str(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ") + '"';
  $("#q-pagine").textContent = piedi.map(([n, p]) => `@page ${n}{@bottom-left{content:${css(p)};font:8.5pt "B Literata Carta",Georgia,serif;color:#555;vertical-align:middle}}`).join("\n");
  return carta;
}

/* ---------- L'anteprima: ogni foglio A4 è una colonna, coi margini fra l'una e l'altra; si conta quando caratteri e notazione ci sono ---------- */
const MM = 96 / 25.4, FOGLIO = 210 * MM, RIGA = 176 * MM, FRA = 34 * MM, MARGINE = 17 * MM;
const caratteri = () => Promise.all([...["400", "700"].flatMap(p => [`${p} 1em "B Literata Carta"`, `italic ${p} 1em "B Literata Carta"`]).map(f => document.fonts.load(f)), ...["400", "700"].map(p => document.fonts.load(`${p} 1em "B Segni"`, "♯♭"))]).catch(() => {});
let giro = 0;                                                // un'anteprima nuova ferma il conto di quella prima
async function anteprima(){
  const mia = ++giro, box = $(".q-anteprima"), n = $("#q-quanti"); n.textContent = "\u00a0"; delete n.dataset.fogli;
  await caratteri(); if (mia !== giro || !box.isConnected) return; // prima i caratteri: la notazione misura le scritte con quelli
  const carta = fogli(); metti(box, carta); box.scrollLeft = 0; scala(box);
  // la notazione si disegna subito: disegnata dopo, sulla carta già rimpicciolita, Chrome non la stampa più
  await disegnaAbc(carta, true); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (mia !== giro || !carta.isConnected) return;
  const f = Math.max(1, Math.round((carta.scrollWidth - 2 * MARGINE + FRA) / (RIGA + FRA)));
  carta.style.setProperty("--fogli", String(f)); n.dataset.fogli = String(f); n.textContent = conta(f, "foglio", "fogli");
}
/* Quanto rimpicciolire: un foglio e un pezzo del dopo, che dice che ce ne sono altri; e sotto, senza scorrere, «Stampa». */
function scala(box){ const w = box.clientWidth; if (w) box.style.setProperty("--z", Math.max(.2, Math.min(.42, (w - 48) / FOGLIO, (innerHeight - 290) / (297 * MM))).toFixed(3)); }
addEventListener("resize", () => { const b = $(".q-anteprima"); if (b) scala(b); });

/* ---------- La pagina ---------- */
const nomeCosa = () => cosa === "tutto" ? "Tutto il quaderno" : cosa === "agg" ? "Sommario e indice" : `Lezione ${cosa.slice(4)}`;
export function scegli(k){
  if (k === cosa) return; cosa = k; $("#q-cosa").textContent = nomeCosa();
  document.querySelectorAll("[data-cosa]").forEach(b => b.setAttribute("aria-pressed", b.dataset.cosa === k ? "true" : "false")); anteprima();
}
vista(/^stampa$/, el => {
  const ls = lezioni(), u = ultima(); if (!cosa || (/^cap-/.test(cosa) && !capitolo(+cosa.slice(4)))) cosa = u ? "cap-" + u._n : "tutto"; // di norma l'ultima lezione: il resto si è già stampato
  const riga = (k, titolo, breve) => voce({titolo, breve, meta: h("span", {"data-icona": "spunta"})}, {"data-act": "cosa", "data-cosa": k, "aria-pressed": k === cosa ? "true" : "false"}), cap = l => riga("cap-" + l._n, nomeLezione(l), `Lezione ${l._n}, ${dLunga(l.data)}`);
  metti(el, testata("Stampa", "In bianco e nero, su fogli A4", {indietro: true}), h("div", {class: "c-colonne"},
    h("section", {class: "c-scena q-stampa", "aria-labelledby": "q-cosa"}, h("div", {class: "q-anteprima", role: "img", tabindex: "0", "aria-label": "I fogli da stampare"}),
      h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "q-cosa"}, nomeCosa()), h("p", {class: "t-nota", id: "q-quanti", role: "status"})), azione("Stampa", "stampa-ora", "primaria"))),
    scheda("Che cosa stampare", elenco([u ? cap(u) : null, riga("agg", "Sommario e indice", "Da rimettere in testa e in fondo, aggiornati"), riga("tutto", "Tutto il quaderno", "Con la copertina")].filter(Boolean)),
      ls.length > 1 ? dettaglio("Un’altra lezione", {open: /^cap-/.test(cosa) && cosa !== "cap-" + u._n}, elenco([...ls].reverse().slice(1).map(cap))) : null,
      h("p", {class: "t-nota"}, "Fonti, compiti, domande per il maestro e Schemi restano nell’app."))));
  anteprima();
}, {titolo: () => "Quaderno di pianoforte"});                // è anche il nome del file, se si salva in PDF
export async function stampaOra(){ await caratteri(); window.print(); }
