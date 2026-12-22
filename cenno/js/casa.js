/* casa.js — la Home: un'azione (Suona) e le porte alle altre parti, ognuna con lo stato vero; la seduta di oggi con il perché di
   ogni esercizio; il foglio che spiega chi la decide; il benvenuto su un telefono nuovo.
   La scena cambia con lo stato: da cominciare, a metà («Riprendi», col nome), finito per oggi (la corona, niente giallo). */
import { st, R } from "./stato.js";
import { h, $, metti, azione, testata, porta, voce, elenco, scelta, conta, minuti, maiuscola } from "./dom.js";
import { leggiStato, chiariteNellAppInUso } from "./dati.js";
import { durata } from "./blocco.js";
import { estMin } from "./blocchi.js";
import { domandeLezione } from "./flusso.js";
import { gruppiDomande } from "./blocco.js";
import { tastieraCasa, tastieraMini, corona, livelli, figura } from "./figure.js";
import { nome, compiti, riesce, aMeta, daSuonare, saliti, minutiAlPiano, tappaFatta } from "./piano.js";
import { iniziato } from "./prima.js";
import { PASSI, PIENO, FERMO } from "./regola.js";
import { inPercorso, conQuaderno, daAccogliere, tappe, tappaN, tappaDiAdesso } from "./percorso.js";

const largo = matchMedia("(min-width:860px)");

/* ---------- Le domande per il maestro: aperte finché non le spunti ---------- */
export function domande(){
  const L = domandeLezione(), G = L ? gruppiDomande(L.testo) : null, mie = leggiStato(), qui = mie.domande || {};
  const date = new Set([...(Array.isArray(mie.chiarite) ? mie.chiarite : []), ...chiariteNellAppInUso()]);
  return (G || []).map(g => ({titolo: g.titolo, voci: g.voci.map(v => ({n: v.n, t: v.t, chiarita: typeof qui[v.t] === "boolean" ? qui[v.t] : date.has(v.t)}))}));
}
export const aperteDomande = () => domande().flatMap(g => g.voci).filter(v => !v.chiarita);

/* ---------- La Home ---------- */
/* L'esercizio da cui parti: quello rimasto a metà, o il primo della fila. */
export const prossimo = () => { const D = daSuonare(); return D.find(x => iniziato(x.b)) || D[0] || null; };
function figuraScena(){ const p = prossimo(); return st.S.finita || !p ? corona("f-corona f-corona--casa") : tastieraCasa(p.b, largo.matches); }
function paroleScena(){
  const p = prossimo(), S = st.S;
  if (S.finita){ const n = saliti(), m = minutiAlPiano(); return ["Per oggi hai finito", [m ? `${minuti(m)} al piano` : null, n ? `${conta(n, "compito", "compiti")} avanti di un passo` : null].filter(Boolean).join(", ") || "Segnato nel diario"]; }
  if (!p) return ["Per oggi basta così", "Hai suonato tutto quello che serviva"];
  return aMeta() ? ["Eri a metà", ["Riparti da: ", h("span", {"data-nome": ""}, nome(p.b))]] : ["Suona", ["Parti da: ", h("span", {"data-nome": ""}, nome(p.b))]];
}
const qualiTesto = () => { const n = aMeta() ? daSuonare().length : st.FILA.length; return n === 1 ? "1 esercizio: quale e perché" : `${n} esercizi: quali e perché`; };
const MINUTI = extra => scelta("Quanti minuti hai", "min", [10, 20, 30].map(m => [String(m), `${m} min`, `${m} minuti`]), String(st.S.min), extra);
function scena(){
  const p = prossimo(), meta = aMeta(), finita = st.S.finita, [t, sotto] = paroleScena();
  return h("section", {class: "c-scena", id: "scena", "aria-labelledby": "scena-t"},
    h("div", {id: "scena-figura", class: "scena__figura"}, figuraScena()),
    h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "scena-t"}, t), h("p", {class: "t-nota", id: "scena-da"}, sotto)),
      p ? azione(finita ? "Ancora" : meta ? "Riprendi" : "Inizia", "inizia", finita ? "secondaria" : "primaria") : null),
    p ? h("div", {class: "c-scena__sotto"}, finita || meta ? null : MINUTI(), azione(qualiTesto(), "seduta", "quieta", {id: "scena-quali"})) : null);
}
/* Cambiati i minuti: la scelta scivola da sé (kit), il resto della scena cambia sul posto. */
export function aggiornaScena(){
  const f = $("#scena-figura"); if (!f) return;
  metti(f, figuraScena()); metti($("#scena-da"), paroleScena()[1]); $("#scena-quali").textContent = qualiTesto();
}
/* I tasti della scena si premono una volta nell'ordine in cui si suonano: mostrano da dove parte la mano. */
export function suonaScena(){
  if (Cenno.ridotto()) return;
  document.querySelectorAll("#scena-figura [data-ordine]").forEach(x => x.animate([{transform: "none"}, {transform: "translateY(5px)", offset: .2}, {transform: "none"}], {...Cenno.molla("media"), delay: 500 + +x.dataset.ordine * 240}));
}

function portaCompiti(){
  const C = compiti(), via = {"data-act": "parte", "data-parte": "compiti", "data-chiave": "compiti"};
  if (inPercorso()){ const T = tappaN(tappaDiAdesso()), f = tappaFatta(); return porta(figura("passi", [Math.min(6, Math.ceil(T.n / tappe().length * 6)), 6]), "Tappa", `${T.titolo}: ${f.n === f.di ? "ti riesce tutta" : `${f.n} ${f.di === 1 ? "esercizio" : "esercizi"} su ${f.di} ti ${f.n === 1 ? "riesce" : "riescono"}`}`, via); }
  const da = C.filter(c => !riesce(c.e)).length, D = aperteDomande().length;
  const stato = [C.length ? (da ? `${da} ancora da finire` : C.length === 1 ? "Finito" : `Finiti tutti e ${C.length}`) : "Nessun compito", D ? conta(D, "domanda per il maestro", "domande per il maestro") : null].filter(Boolean).join(", ");
  return porta(figura("livelli", livelli(C.map(c => c.e.bene / PIENO))), "Compiti", stato, via);
}
function portaQuaderno(){
  const q = leggiStato().quaderno || {}, m = /^par-(.+)$/.exec(q.vista || ""), c = /^cap-(\d+)$/.exec(q.vista || "");
  let chiave = false; try { chiave = !!localStorage.getItem("leggio-chiave"); } catch(e){}
  const stato = !chiave ? "Si apre con la chiave, una volta" : q.titolo ? `Riprendi da: ${q.titolo}` : m ? `Riprendi dal §${m[1]}` : c ? `Riprendi dal capitolo ${c[1]}` : "Il perché di ciò che suoni";
  return h("a", {class: "c-porta", href: "quaderno.html", "data-chiave": "quaderno", "data-quaderno": ""}, ...porta(figura("pagina"), "Quaderno", stato, {}).childNodes);
}
function portaEsercizi(){
  const area = new Map(); ((st.LIB && st.LIB.esercizi) || []).forEach(e => area.set(e.area, (area.get(e.area) || 0) + 1));
  return porta(figura("barre", [...area.values()].sort((a, b) => a - b)), "Esercizi", "Scegli tu che cosa suonare", {"data-act": "parte", "data-parte": "esercizi", "data-chiave": "esercizi"});
}
export const avvisoSessione = () => st.PLAN_ERR && !inPercorso() ? h("div", {class: "c-avviso", "data-tono": "attenzione", role: "status"}, h("span", {"data-icona": "attento"}), h("b", null, "La sessione nuova non si è caricata"), h("p", null, "Resta quella di prima, coi tuoi progressi."), h("div", null, azione("Riprova", "riprova"))) : null;

export function vistaHome(el){
  if (daAccogliere() && !R.carica && tappe().length){ vistaBenvenuto(el); return; }
  const ingranaggio = h("button", {type: "button", class: "c-azione", "data-peso": "icona", "data-act": "impostazioni", "aria-label": "Impostazioni"}, h("span", {"data-icona": "regola"}));
  if (!st.PLAN){ metti(el, testata("Leggio", R.carica ? "Carico gli esercizi" : "Senza rete", {dopo: ingranaggio}), vuota()); return; }
  const T = inPercorso() ? tappaN(tappaDiAdesso()) : null;
  metti(el,
    testata(T ? T.titolo : st.PLAN.lezione || "Oggi", T ? `Tappa ${T.n} di ${tappe().length}` : maiuscola(st.PLAN.quando), {dopo: ingranaggio}),
    avvisoSessione(),
    h("div", {class: "c-colonne"}, scena(), h("div", {class: "pila"}, portaCompiti(), conQuaderno() ? portaQuaderno() : null, portaEsercizi())));
}
/* Senza sessione: mentre arriva dalla rete la forma di ciò che arriva; se non arriva, che cosa serve e «Riprova». */
export const vuota = () => R.carica
  ? h("div", {class: "pila", role: "status", "aria-label": "Carico gli esercizi"}, [11, 5, 5, 5].map(x => h("div", {class: "c-attesa attesa", style: `height:${x}rem`})))
  : h("section", {class: "c-vuoto", role: "status"}, h("h2", {class: "t-titolo-2"}, "Gli esercizi non sono arrivati"), h("p", null, "La prima volta serve la rete; poi il Leggio funziona anche senza."), azione("Riprova", "riprova", "primaria"));

/* ---------- La seduta di oggi: quali esercizi e perché ---------- */
function listaSeduta(){
  const S = st.S, D = S.coda || [];
  return elenco(st.FILA.map((x, i) => { const fatto = D.length && S.done[x.id], saltato = S.saltati[x.id];
    return voce({prima: tastieraMini(x.b), titolo: nome(x.b), breve: fatto ? S.frasi[x.id] || "Suonato" : saltato ? "Saltato" : maiuscola(x.perche), meta: fatto ? "fatto" : durata(x.b)},
      {"data-act": "apri", "data-i": i, "data-chiave": x.id, "data-stato": fatto ? "fatto" : null}); }), {class: "c-elenco con-figura", id: "seduta-lista"});
}
const riassunto = () => { const D = aMeta() ? daSuonare() : st.FILA; return `${conta(D.length, "esercizio", "esercizi")}${aMeta() ? (D.length === 1 ? " ancora" : " ancora") : ""}, circa ${minuti(D.reduce((a, x) => a + estMin(x.b), 0))}`; };
export function vistaSeduta(el){
  const p = prossimo(), meta = aMeta(), finita = st.S.finita;
  metti(el, testata(finita ? "Ancora dieci minuti" : "La seduta di oggi", riassunto(), {indietro: true, idSotto: "seduta-sotto"}),
    h("div", {class: "c-colonne"},
      h("section", {class: "c-scena", "aria-labelledby": "seduta-t"}, h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "seduta-t"}, meta ? "Eri a metà" : finita ? "Se ti va" : "Quanto tempo hai"), p ? h("p", {class: "t-nota", id: "seduta-da"}, `${meta ? "Riparti" : "Parti"} da: ${nome(p.b)}`) : null),
          p ? azione(meta ? "Riprendi" : finita ? "Ancora" : "Inizia", "inizia", finita ? "secondaria" : "primaria") : null),
        meta || finita ? null : MINUTI({class: "c-scelta c-scelta--larga"})),
      h("section", {class: "c-scheda", "aria-label": "Gli esercizi e il perché"}, listaSeduta(), azione("Chi l’ha deciso?", "chi", "quieta"))));
}
export function aggiornaSeduta(){
  const sotto = $("#seduta-sotto"); if (!sotto) return;
  sotto.textContent = riassunto(); const p = prossimo(), da = $("#seduta-da"); if (p && da) da.textContent = `Parti da: ${nome(p.b)}`;
  const box = $("#seduta-lista").parentElement; Cenno.aggiorna(box, () => $("#seduta-lista").replaceWith(listaSeduta()));
}

/* ---------- Chi l'ha deciso? I numeri vengono dalla regola ---------- */
export function foglioRegola(){
  const P = inPercorso(), d = $("#foglio"), punti = [
    ["Le dita, a turno", "Quello che non fai da più tempo."],
    ["La scala del giorno", P ? "Dai 20 minuti in su, quando hai passato la tappa delle scale. Ogni volta un’altra tonalità." : "Dai 20 minuti in su. Ogni volta un’altra tonalità."],
    [P ? "Gli esercizi della tappa" : "I compiti del maestro", `Prima ciò che non è andato bene, poi i nuovi, al massimo due, poi il resto. Chi aspetta da ${FERMO} giorni passa davanti.`],
    ["Un ripasso", `Ciò che ti riesce torna dopo ${PASSI.slice(0, -1).join(", ")} e ${PASSI[PASSI.length - 1]} giorni. Serve una seduta da almeno 20 minuti.`],
    ["Finiti i minuti, basta", "Il resto passa a domani, senza arretrati da recuperare."]];
  const link = (t, u) => h("a", {href: u, target: "_blank", rel: "noopener noreferrer"}, t);
  metti(d, h("div", {class: "c-foglio__testa"}, h("h2", {class: "t-titolo-2", id: "foglio-t"}, "Chi decide la seduta"), azione("Chiudi", "chiudi-foglio", "quieta")),
    h("div", {class: "foglio__corpo"},
      h("p", {class: "t-corpo"}, P ? "Il percorso decide gli esercizi. Questa regola decide l’ordine. Tu puoi sempre suonare altro: in Tappa e in Esercizi tocchi ciò che vuoi." : "Il maestro decide i compiti. Questa regola decide l’ordine. Tu puoi sempre suonare altro: in Compiti e in Esercizi tocchi ciò che vuoi."),
      h("ol", {class: "regola"}, punti.map(([t, s]) => h("li", null, h("h3", {class: "t-titolo-3"}, t), h("p", null, s)))),
      h("section", {class: "c-scheda"}, h("h3", {class: "t-titolo-3"}, "«Ti riesce» vuol dire"), h("p", null, `È andato bene in ${PIENO} giorni diversi. Se in un ripasso non va più, torna fra ${P ? "gli esercizi della tappa" : "i compiti"}.`),
        P ? null : [h("h3", {class: "t-titolo-3"}, "Dopo ogni lezione"), h("p", null, "Arrivano i compiti nuovi. Quelli che non ti riescono ancora restano.")]),
      h("section", {class: "c-scheda"}, h("h3", {class: "t-titolo-3"}, "Quanto è sicura"),
        h("p", null, "Alternare esercizi diversi aiuta a ricordare: ", link("prova su 10 clarinettisti, 2016", "https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2016.01251/full"), ". Piccola."),
        h("p", null, "Suonare in giorni diversi batte tutto in una volta: ", link("prova su una canzone, 2021", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8665960"), ". Lì 2 giorni o una settimana davano lo stesso risultato."),
        h("p", null, `I numeri (${PIENO} giorni, poi ${PASSI.join(", ")}) li ha scelti Claude: nessuno studio dice quali siano giusti. Si cambiano.`))));
  d.setAttribute("aria-labelledby", "foglio-t"); Cenno.foglio(d);
}

/* ---------- Il benvenuto: la prima apertura su un telefono nuovo ---------- */
function vistaBenvenuto(el){
  const N = tappe().length;
  metti(el, testata("Una tappa per volta", "Il pianoforte, anche senza lezioni"),
    h("div", {class: "c-colonne"},
      h("section", {class: "c-scena", "aria-labelledby": "benv"}, h("div", {class: "scena__figura"}, tastieraCasa(null, largo.matches)),
        h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "benv"}, tappe()[0].titolo), h("p", {class: "t-nota"}, `Tappa 1 di ${N}`)), azione("Comincia", "accogli", "primaria"))),
      h("section", {class: "c-scheda"}, h("h2", {class: "t-titolo-2"}, "Come funziona"),
        h("ul", {class: "punti-titolo"}, [[`${N} tappe`, "Gli esercizi che un maestro ha dato, lezione dopo lezione."], ["Ogni giorno una seduta", "Le dita, la tappa e un ripasso, nei minuti che hai."], ["Quando passi", `Alla tappa dopo, quando ogni esercizio ti è andato bene in ${PIENO} giorni.`]]
          .map(([t, s]) => h("li", null, h("b", null, t), h("span", null, s)))),
        azione("Faccio lezione con un maestro", "modo", "quieta", {"data-v": "lezioni"}))));
}
