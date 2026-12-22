/* q-casa.js — la prima schermata del quaderno: da dove riprendere, la ricerca, gli argomenti con che cosa c'è dentro (o le lezioni),
   le porte per gli Schemi, il glossario e la stampa. E ciò che si vede quando il quaderno è chiuso: la chiave, la rete. */
import { $, $$, h, metti, azione, icona, testata, voce, elenco, dettaglio, scelta, freccia, passi, conta, intere, annuncia } from "./dom.js";
import { Q, str, lezioni, paragrafi, parti, haManuale, ultima, arr, dLunga } from "./q-dati.js";
import { md } from "./q-testo.js";
import * as SC from "./schemi.js";
import { nomePar, nomeLezione, breve, ordine, posizione, frasePosizione, daRiprendere, lezioneNuova, maiLetto } from "./q-via.js";
import { cerca, forse } from "./q-cerca.js";
import { figSchemi, figGlossario, figStampa } from "./q-figure.js";

const largo = matchMedia("(min-width:860px)");
const giorno = d => dLunga(d).replace(/ \d{4}$/, "");         // «5 dicembre»
export const frasePar = n => conta(n, "paragrafo", "paragrafi");

/* ---------- La scena: da dove riprendere ---------- */
/* La prima volta: da dove si comincia a leggere, e sotto l'ultima lezione per chi viene da lì. */
function scenaPrima(u){
  const w = haManuale() && parti().length ? parti()[0].sez[0] : paragrafi()[0], via = haManuale() ? "argomenti" : "lezioni"; if (!w) return null;
  return h("section", {class: "c-scena", id: "q-scena", "aria-labelledby": "q-scena-t"},
    h("div", {class: "c-scena__riga"}, h("div", null, h("p", {class: "t-nota"}, "Se è la prima volta, comincia da qui"), h("h2", {class: "t-titolo-2", id: "q-scena-t"}, intere(nomePar(w))), h("p", {class: "t-nota"}, `${frasePosizione(posizione(w.num, via))}`)),
      azione("Leggi", "vai", "primaria", {"data-vista": "par-" + w.num, "data-via": via})),
    u ? h("div", {class: "c-scena__sotto"}, azione("Vai all’ultima lezione", "vai", "quieta", {"data-vista": "cap-" + u._n})) : null);
}
function scena(){
  const r = daRiprendere(), u = ultima(), nuova = r && lezioneNuova(); if (!r && !u) return null;
  if (!r && maiLetto()) return scenaPrima(u);
  const apri = (v, testo, peso) => azione(testo, "vai", peso, {"data-vista": v, "data-via": r ? r.via : "lezioni"});
  return h("section", {class: "c-scena", id: "q-scena", "aria-labelledby": "q-scena-t"},
    h("div", {class: "c-scena__riga"},
      h("div", null, h("p", {class: "t-nota"}, r ? "Riprendi da" : "L’ultima lezione"),
        h("h2", {class: "t-titolo-2", id: "q-scena-t"}, intere(r ? r.titolo : nomeLezione(u))),
        h("p", {class: "t-nota"}, r ? frasePosizione(r.dove) : `${giorno(u.data)}, ${frasePar(arr(u.sezioni).length)}`)),
      r ? apri(r.vista, "Riprendi", "primaria") : apri("cap-" + u._n, "Apri", "secondaria")),
    r && r.dove.di > 1 ? passi(r.dove.n, r.dove.di) : null,
    nuova ? h("div", {class: "c-scena__sotto"}, azione(["Lezione nuova: ", nomeLezione(nuova)], "vai", "quieta", {"data-vista": "cap-" + nuova._n})) : null);
}

/* ---------- Gli argomenti e le lezioni ---------- */
/* Una riga che apre un paragrafo: il nome e, a destra, il numero con cui lo richiamano gli esercizi e il testo (§4.7). */
export const rigaPar = (w, via, extra) => voce(Object.assign({titolo: nomePar(w), meta: w.num}, extra), {"data-act": "vai", "data-vista": "par-" + w.num, "data-via": via});
/* Che cosa c'è dentro, coi nomi: quanti ne stanno in due righe scarse, poi quanti altri. */
function dentro(sez){
  const nomi = sez.map(w => breve(nomePar(w))); let k = 1; while (k < nomi.length && nomi.slice(0, k + 1).join(", ").length <= 74) k++;
  const altri = nomi.length - k; return nomi.slice(0, k).join(", ") + (altri ? ` e ${altri === 1 ? "un altro" : `altri\u00a0${altri}`}` : "");
}
const argomenti = () => parti().map(p => dettaglio(h("span", null, h("b", null, p.titolo), h("small", null, intere(dentro(p.sez)))), {"data-chiave": "parte-" + p.n, id: "parte-" + p.n},
  p.intro ? md(p.intro) : null, elenco(p.sez.map(w => rigaPar(w, "argomenti")))));
const perLezione = () => { const nuova = lezioneNuova(); return elenco([...lezioni()].reverse().map(l =>
  voce({titolo: nomeLezione(l), breve: `Lezione ${l._n}, ${giorno(l.data)}, ${frasePar(arr(l.sezioni).length)}`, meta: [l === nuova ? h("span", {class: "c-etichetta"}, "Nuova") : null, freccia()]},
    {"data-act": "vai", "data-vista": "cap-" + l._n, "data-chiave": "cap-" + l._n}))); };
const comeOrdinati = () => scelta("Come sono in fila", "ordine", [["argomenti", "Per argomento"], ["lezioni", "Per lezione"]], ordine(), {class: "c-scelta c-scelta--larga"});
const fila = () => ordine() === "lezioni" ? perLezione() : argomenti();
const indice = () => [haManuale() ? h("div", {"data-chiave": "ordine"}, comeOrdinati()) : h("h2", {class: "t-titolo-2"}, "Le lezioni"), h("div", {class: "q-fila"}, fila())];
/* Cambiato l'ordine cambia solo la fila: la scelta sopra scivola da sé (kit). */
export function cambiaFila(){ Cenno.aggiorna($("#pagina"), () => metti($(".q-fila"), fila())); segnaDoveSei(); }

/* ---------- La ricerca: le porte, da chiuso, lasciano il posto ai risultati ---------- */
let domanda = "";
const lente = () => h("span", {class: "q-lente", "aria-hidden": "true"}, icona("cerca"));
const campo = () => h("div", {class: "q-cerca", role: "search"}, lente(),
  h("input", {type: "search", class: "c-cerca", id: "q-cerca", placeholder: "Cerca un argomento o una parola", "aria-label": "Cerca nel quaderno", autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search"}),
  h("button", {type: "button", class: "c-azione", "data-peso": "icona", "data-act": "svuota", "aria-label": "Togli la ricerca", hidden: true}, icona("chiudi")));
function risultati(){
  const R = cerca(domanda), T = R ? R.trovati : [], n = T.length, simile = R && !n && !R.voci.length ? forse(domanda) : "";
  if (R && !n && !R.voci.length) return [h("div", {class: "q-zero", "data-chiave": "zero"}, h("h2", {class: "t-titolo-2"}, "Niente con queste parole"),
    h("p", null, simile ? "Forse cercavi questa:" : "Prova con una parola sola, o guarda fra gli argomenti."),
    h("div", {class: "comandi"}, simile ? azione(simile, "prova", "secondaria", {"data-q": simile}) : null, azione("Torna agli argomenti", "svuota", simile ? "quieta" : "secondaria")))];
  return [R ? R.voci.map(a => h("div", {class: "q-definizione", "data-chiave": "voce-" + a._id}, h("h2", {class: "t-titolo-3"}, str(a.titolo)), h("p", null, str(a.definizione)))) : null,
    h("h2", {class: "t-nota q-quanti", "data-chiave": "quanti"}, h("span", null, `In ${frasePar(n)}`)),
    elenco(T.map(x => { const r = rigaPar(x.w, "argomenti", {breve: [x.pezzo[0], x.pezzo[1] ? h("b", null, x.pezzo[1]) : "", x.pezzo[2]]}); r.dataset.chiave = "par-" + x.w.num; return r; }))];
}
let detto = 0;
function scriviFila(){ const cerco = !!cerca(domanda), el = $("#q-elenco"); $(".q-casa").toggleAttribute("data-cerco", cerco); metti(el, cerco ? risultati() : indice()); $("[data-act=svuota]", $(".q-cerca")).hidden = !domanda; segnaDoveSei(); }
export function cercaOra(t){
  if (!largo.matches && t && !domanda) campoInCima(true);    // chi scrive subito trova il campo già al suo posto
  domanda = t; Cenno.aggiorna($("#pagina"), scriviFila);
  clearTimeout(detto); if (cerca(t)) detto = setTimeout(() => annuncia(`${frasePar(cerca(t).trovati.length)}`), 700);
}
export const scriviDomanda = t => { const i = $("#q-cerca"); i.value = t; cercaOra(t); };
/* Quando il campo prende il fuoco sale in cima: sotto restano i risultati, e la tastiera del telefono non li copre. Da aperto i
   risultati sono accanto: basta che si veda l'inizio. */
export function campoInCima(subito){
  const y = largo.matches ? 0 : $(".q-cerca").getBoundingClientRect().top + scrollY - 12;
  if (y) $("#pagina").style.minHeight = y + innerHeight + "px"; scrollTo({top: y, behavior: subito || Cenno.ridotto() ? "auto" : "smooth"});
}
export function campoLasciato(){ if (!domanda) $("#pagina").style.minHeight = ""; }

/* ---------- Tutta la schermata ---------- */
const porta = (v, fig, nome, stato) => h("button", {type: "button", class: "c-porta", "data-act": "vai", "data-vista": v}, fig, h("span", null, h("b", null, nome), h("small", null, stato)), freccia());
function porte(){
  const T = SC.tavole().length;
  return h("div", {class: "pila", id: "q-porte"},
    porta("schemi", figSchemi(), "Schemi", T ? `${T} disegni da toccare e ascoltare` : "Disegni da toccare e ascoltare"),
    Q.argomenti.length ? porta("indice", figGlossario(), "Glossario", conta(Q.argomenti.length, "parola, con che cosa vuol dire", "parole, con che cosa vogliono dire")) : null,
    porta("stampa", figStampa(), "Stampa", "Una lezione o tutto, su fogli A4"),
    Q.percorso && str(Q.percorso.md) ? azione("Com’è fatto questo quaderno", "come-fatto", "quieta") : null);
}
const testa = sotto => testata("Quaderno", sotto);
export function disegna(){
  const u = ultima();
  if (!u) return metti($("#pagina"), testa("Ancora vuoto"), h("section", {class: "c-vuoto"}, h("h2", {class: "t-titolo-2"}, "Il primo capitolo arriva dopo la lezione")));
  metti($("#pagina"), testa(maiLetto() ? "Un manuale di piano, lezione dopo lezione" : `Aggiornato alla lezione del ${giorno(u.data)}`),
    h("div", {class: "c-colonne q-casa"}, scena(), campo(), h("section", {class: "c-scheda", id: "q-elenco", "aria-label": "Il quaderno"}), porte()));
  $("#q-cerca").value = domanda; scriviFila();
}
/* La riga del paragrafo a cui sei rimasto è segnata: la ritrovi nell'elenco. */
function segnaDoveSei(){ const r = daRiprendere(); $$("#pagina .c-voce[data-vista]").forEach(b => b.dataset.vista === (r && r.vista) ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")); }
/* Sotto una pagina aperta la prima schermata si rimette in pari: chiudendo trovi la scena e la riga di ciò che hai appena letto. */
export function allinea(){
  const s = $("#q-scena"); if (s) s.replaceWith(scena());
  if ($(".q-fila") && ordine() === "lezioni") metti($(".q-fila"), fila()); segnaDoveSei();
}
/* La riga di un paragrafo, pronta a riceverlo: il suo argomento aperto, all'altezza da cui eri partito (y). Se in questa vista non
   c'è, niente. */
export function rigaPronta(v, dove, y = innerHeight / 2){
  const b = $(`.c-voce[data-vista="${v}"]`, dove); if (!b) return "";
  const d = b.closest("details"); if (d) d.open = true;
  (dove.id === "pagina" ? window : dove).scrollBy(0, b.getBoundingClientRect().top - y); return `.c-voce[data-vista="${v}"]`;
}
/* Un link a un argomento (#parte-3): l'elenco per argomento, con quello aperto. */
export function apriArgomento(n){ const d = $("#parte-" + n); if (d){ d.open = true; d.scrollIntoView({block: "start"}); $("summary", d).focus({preventScroll: true}); } }
export function rifaiPorte(){ const p = $("#q-porte"); if (p) p.replaceWith(porte()); }
export function comeFatto(){
  const d = $("#foglio"); metti(d, h("div", {class: "c-foglio__testa"}, h("h2", {class: "t-titolo-2", id: "foglio-t"}, "Com’è fatto questo quaderno"), azione("Chiudi", "chiudi-foglio", "quieta")), md(Q.percorso.md));
  d.setAttribute("aria-labelledby", "foglio-t"); Cenno.foglio(d);
}

/* ---------- Il quaderno chiuso ---------- */
const attesa = () => h("div", {class: "pila", role: "status", "aria-label": "Apro il quaderno"}, [8, 3.3, 26].map(x => h("div", {class: "c-attesa attesa", style: `height:${x}rem`})));
export function chiuso(scritta = ""){
  const el = $("#pagina"), s = Q.stato;
  if (s === "loading") return metti(el, testa("Apro il quaderno"), attesa());
  if (s === "rete") return metti(el, testa("Senza rete"), h("section", {class: "c-vuoto"}, h("h2", {class: "t-titolo-2"}, "Il quaderno non è arrivato"), h("p", null, "La prima volta serve la rete; poi si apre anche senza."), azione("Riprova", "riprova", "primaria")));
  const errata = s === "errata";
  metti(el, testa("Chiuso a chiave"),
    h("form", {class: "c-scena", id: "q-porta", novalidate: true},
      h("div", null, h("h2", {class: "t-titolo-2"}, "Serve la chiave, una volta sola"),
        h("p", {class: "q-perche"}, "Il quaderno sta su una pagina pubblica: la chiave fa sì che lo legga solo chi ha il link. Poi resta su questo telefono.")),
      h("label", {class: "c-campo", "data-tono": errata ? "errore" : null}, h("span", null, "Il link del quaderno, o la sola chiave"),
        h("input", {id: "q-chiave", type: "text", value: scritta, autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "go", "aria-invalid": errata ? "true" : null, "aria-describedby": "q-chiave-a"}),
        h("span", {class: "c-campo__aiuto", id: "q-chiave-a", role: errata ? "alert" : null}, errata ? "Questa chiave non apre il quaderno. Copia di nuovo il link per intero: la chiave è tutto ciò che viene dopo «chiave=»." : "Incollalo com’è, anche insieme al resto del messaggio.")),
      h("button", {type: "submit", class: "c-azione", "data-peso": "primaria"}, "Apri il quaderno")));
}
