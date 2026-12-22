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
import { rispostaA, tolta } from "./risposte.js";
import { tastieraCasa, tastieraMini, corona, livelli, figura } from "./figure.js";
import { nome, compiti, riesce, aMeta, daSuonare, giaFatti, tappaFatta, tappaDopo } from "./piano.js";
import { bilancio } from "./esito.js";
import { iniziato } from "./prima.js";
import { PASSI, PIENO, FERMO } from "./regola.js";
import { figuraUso, comeSiUsa, CHE_COSE } from "./ospite.js";
import { inZero, modo, inPercorso, conQuaderno, daAccogliere, tappe, tappaN, tappaDiAdesso } from "./percorso.js";

const largo = matchMedia("(min-width:860px)");

/* ---------- Le domande per il maestro: aperte finché non le spunti, o finché non hanno una risposta (risposte.js) ---------- */
export function domande(){
  const L = domandeLezione(), G = L ? gruppiDomande(L.testo) : null, mie = leggiStato(), qui = mie.domande || {};
  const date = new Set([...(Array.isArray(mie.chiarite) ? mie.chiarite : []), ...chiariteNellAppInUso()]);
  return (G || []).map(g => ({titolo: g.titolo, voci: g.voci.filter(v => !tolta(v.t)).map(v => ({n: v.n, t: v.t, risposta: rispostaA(v.t), chiarita: typeof qui[v.t] === "boolean" ? qui[v.t] : date.has(v.t)}))})).filter(g => g.voci.length);
}
export const risolta = v => !!v.risposta;
export const aperteDomande = () => domande().flatMap(g => g.voci).filter(v => !v.chiarita && !risolta(v));

/* ---------- La Home ---------- */
/* L'esercizio da cui parti: quello rimasto a metà, o il primo della fila. */
export const prossimo = () => { const D = daSuonare(); return D.find(x => iniziato(x.b)) || D[0] || null; };
function figuraScena(){ const p = prossimo(); return st.S.finita || !p || daPassare() ? corona("f-corona f-corona--casa") : tastieraCasa(p.b, largo.matches); }
/* Tappa fatta e niente da finire: la cosa da fare è passare alla dopo, e si fa da qui. */
const daPassare = () => { const D = tappaDopo(); return D && !aMeta() && (st.S.finita || !prossimo() || (tappaN(D.n - 1) || {}).basta) ? D : null; };
function paroleScena(){
  const p = prossimo(), S = st.S, D = daPassare();
  if (D) return [`Tappa ${D.n - 1} fatta`, `Poi, quando vuoi: ${D.titolo}`];
  if (S.finita) return ["Per oggi hai finito", bilancio()];
  if (!p) return ["Per oggi basta così", oggiGia()];
  return aMeta() ? ["Eri a metà", ["Riparti da: ", h("span", {"data-nome": ""}, nome(p.b))]] : ["Suona", ["Parti da: ", h("span", {"data-nome": ""}, nome(p.b))]];
}
/* Nessun esercizio da proporre: oggi hai già suonato (qui o nell'app in uso) quanto i minuti scelti. */
const oggiGia = () => { const m = giaFatti(); return m ? `Oggi hai già suonato circa ${minuti(m)}` : "Niente da suonare, per ora"; };
const qualiTesto = () => { const n = aMeta() ? daSuonare().length : st.FILA.length; return n === 1 ? "1 esercizio: quale e perché" : `${n} esercizi: quali e perché`; };
/* La prima tappa dura due minuti in tutto: scegliere quanti ne hai non cambierebbe niente. */
const breve = () => inPercorso() && !inZero() && !!tappaN(tappaDiAdesso())?.basta;
const MINUTI = extra => scelta("Quanti minuti hai", "min", [10, 20, 30].map(m => [String(m), `${m} min`]), String(st.S.min), extra);
function scena(){
  const p = prossimo(), meta = aMeta(), finita = st.S.finita, [t, sotto] = paroleScena(), D = daPassare();
  return h("section", {class: "c-scena", id: "scena", "aria-labelledby": "scena-t"},
    h("div", {id: "scena-figura", class: "scena__figura"}, figuraScena()),
    h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "scena-t"}, t), h("p", {class: "t-nota", id: "scena-da"}, sotto)),
      D ? azione(`Passa alla tappa ${D.n}`, "vai-tappa", "primaria", {"data-n": D.n}) : azione(finita ? "Ancora" : meta ? "Riprendi" : "Inizia", "inizia", finita ? "secondaria" : "primaria", {hidden: !p})),
    h("div", {class: "c-scena__sotto"}, finita || meta || D || breve() ? null : MINUTI(), D ? null : azione(qualiTesto(), "seduta", "quieta", {id: "scena-quali", hidden: !p})));
}
/* Cambiati i minuti: la scelta scivola da sé (kit), il resto della scena cambia sul posto. */
export function aggiornaScena(){
  const f = $("#scena-figura"), p = prossimo(), [t, sotto] = paroleScena(); if (!f || daPassare()) return;
  metti(f, figuraScena()); $("#scena-t").textContent = t; metti($("#scena-da"), sotto); $("#scena-quali").textContent = qualiTesto();
  $("#scena [data-act=inizia]").hidden = $("#scena-quali").hidden = !p;
}
/* I tasti della scena si premono una volta nell'ordine in cui si suonano: mostrano da dove parte la mano. */
export function suonaScena(){
  if (Cenno.ridotto()) return;
  document.querySelectorAll("#scena-figura [data-ordine]").forEach(x => x.animate([{transform: "none"}, {transform: "translateY(5px)", offset: .2}, {transform: "none"}], {...Cenno.molla("media"), delay: 500 + +x.dataset.ordine * 240}));
}

function portaCompiti(){
  const C = compiti(), via = {"data-act": "parte", "data-parte": "compiti", "data-chiave": "compiti"};
  if (inPercorso()){ const T = tappaN(tappaDiAdesso()), f = tappaFatta(); return porta(figura("passi", [Math.min(6, Math.ceil(T.n / tappe().length * 6)), 6]), "Tappa", `${T.titolo}: ${f.n === f.di ? (tappaN(T.n + 1) ? `puoi passare alla ${T.n + 1}` : "ti riesce tutta") : f.n ? `${f.n} ${f.di === 1 ? "esercizio" : "esercizi"} su ${f.di} ti ${f.n === 1 ? "riesce" : "riescono"}` : conta(f.di, "esercizio da imparare", "esercizi da imparare")}`, via); }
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

/* Due modi di studiare, sempre a vista: si cambia con un tocco e ognuno ricorda dov'era. Chi suona senza lezioni non li vede. */
const sceltaModo = () => modo() === "percorso" ? null : scelta("Come studi", "modo", [["lezioni", "Col maestro"], ["zero", "Da zero"]], modo(), {class: "c-scelta c-scelta--larga", id: "modo-casa"});
/* «Verso la lezione 8» è la lista della lezione 7. */
const lezioneDellaLista = () => { const m = /(\d+)/.exec((st.PIANO && st.PIANO.lezione) || ""); return m ? `lezione ${m[1] - 1}` : "ultima lezione"; };
/* Cambiato modo: la scelta scivola da sé (kit), tutto il resto cambia e affiora; niente resta a metà. */
export function cambiaHome(el){
  const nuova = document.createElement("div"); vistaHome(nuova); const scelta0 = $("#modo-casa", el), posto = $("#modo-casa", nuova); if (!scelta0 || !posto){ vistaHome(el); return; }
  const su = [], dopo = [...nuova.children], i = dopo.indexOf(posto);
  [...el.children].forEach(x => { if (x !== scelta0) x.remove(); });
  dopo.forEach((x, k) => { if (k === i) return; if (k < i) scelta0.before(x); else el.append(x); su.push(x); });
  if (!Cenno.ridotto()) su.forEach(x => x.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: "ease-out"}));
}
export function vistaHome(el){
  if (daAccogliere() && !R.carica && tappe().length){ vistaBenvenuto(el); return; }
  const ingranaggio = h("button", {type: "button", class: "c-azione", "data-peso": "icona", "data-act": "impostazioni", "aria-label": "Impostazioni"}, h("span", {"data-icona": "regola"}));
  if (!st.PLAN){ metti(el, testata("Leggio", R.carica ? "Carico gli esercizi" : "Senza rete", {dopo: ingranaggio}), vuota()); return; }
  const T = inPercorso() ? tappaN(tappaDiAdesso()) : null;
  metti(el,
    testata(T ? T.titolo : st.PLAN.lezione || "Oggi", T ? `Tappa ${T.n} di ${tappe().length}${inZero() ? "" : " per suonare il piano"}` : maiuscola(String(st.PLAN.quando || "").replace(/^da /i, "ultima lezione: ")), {dopo: ingranaggio}),
    avvisoSessione(), sceltaModo(), modo() === "percorso" ? null : h("p", {class: "t-nota modo-dice"}, inZero() ? "Una canzone da cantare: ogni tappa ti insegna ciò che le serve." : `La lista della ${lezioneDellaLista()}, nel suo ordine.`),
    h("div", {class: "c-colonne"}, scena(), h("div", {class: "pila"}, portaCompiti(), conQuaderno() ? portaQuaderno() : null, portaEsercizi())));
}
/* Senza sessione: mentre arriva dalla rete la forma di ciò che arriva; se non arriva, che cosa serve e «Riprova». */
export const vuota = () => R.carica
  ? h("div", {class: "pila", role: "status", "aria-label": "Carico gli esercizi"}, [11, 5, 5, 5].map(x => h("div", {class: "c-attesa attesa", style: `height:${x}rem`})))
  : h("section", {class: "c-vuoto", role: "status"}, h("h2", {class: "t-titolo-2"}, "Gli esercizi non sono arrivati"), h("p", null, "La prima volta serve la rete; poi il Leggio funziona anche senza."), azione("Riprova", "riprova", "primaria"));

/* ---------- La seduta di oggi: quali esercizi e perché ---------- */
function listaSeduta(){
  const S = st.S, D = S.coda || [];
  if (!st.FILA.length) return h("p", {class: "t-corpo", id: "seduta-lista"}, `${oggiGia()}. Se ne vuoi ancora, scegli più minuti.`);
  return elenco(st.FILA.map((x, i) => { const fatto = D.length && S.done[x.id], saltato = S.saltati[x.id];
    return voce({prima: tastieraMini(x.b), titolo: nome(x.b), breve: fatto ? S.frasi[x.id] || "Suonato" : saltato ? "Saltato" : maiuscola(x.perche), meta: fatto ? "fatto" : durata(x.b)},
      {"data-act": "apri", "data-i": i, "data-chiave": x.id, "data-stato": fatto ? "fatto" : null}); }), {id: "seduta-lista"});
}
const riassunto = () => { const D = aMeta() ? daSuonare() : st.FILA; return !D.length ? "Per oggi basta così" : `${conta(D.length, "esercizio", "esercizi")}${aMeta() ? " ancora" : ""}, circa ${minuti(D.reduce((a, x) => a + estMin(x.b), 0))}`; };
export function vistaSeduta(el){
  const p = prossimo(), meta = aMeta(), finita = st.S.finita;
  metti(el, testata(finita ? "Ancora dieci minuti" : "La seduta di oggi", riassunto(), {indietro: true, idSotto: "seduta-sotto"}),
    h("div", {class: "c-colonne"},
      h("section", {class: "c-scena", "aria-labelledby": "seduta-t"}, h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "seduta-t"}, meta ? "Eri a metà" : finita ? "Se ti va" : "Quanto tempo hai?"), h("p", {class: "t-nota", id: "seduta-da"}, p ? `${meta ? "Riparti" : "Parti"} da: ${nome(p.b)}` : null)),
          azione(meta ? "Riprendi" : finita ? "Ancora" : "Inizia", "inizia", finita ? "secondaria" : "primaria", {hidden: !p})),
        meta || finita ? null : MINUTI({class: "c-scelta c-scelta--larga"})),
      h("section", {class: "c-scheda con-figura", "aria-label": "Gli esercizi e il perché"}, listaSeduta(), azione("Chi l’ha deciso?", "chi", "quieta", {"data-chiave": "chi"}))));
}
export function aggiornaSeduta(){
  const sotto = $("#seduta-sotto"); if (!sotto) return;
  sotto.textContent = riassunto(); const p = prossimo(); $("#seduta-da").textContent = p ? `Parti da: ${nome(p.b)}` : ""; $("#seduta [data-act=inizia]").hidden = !p;
  const box = $("#seduta-lista").parentElement; Cenno.aggiorna(box, () => $("#seduta-lista").replaceWith(listaSeduta()));
}

/* ---------- Chi l'ha deciso? I numeri vengono dalla regola ---------- */
const link = (t, u) => h("a", {href: u, target: "_blank", rel: "noopener noreferrer"}, t);
const DIECI = `I numeri (${PIENO} giorni, poi ${PASSI.join(", ")}) li ha scelti Claude: nessuno studio dice quali siano giusti. Si cambiano.`;
/* Per ogni modo: chi decide, come, e quanto è sicura. */
const REGOLA = {
  lezioni: () => ({chi: "La lista dell’ultima lezione. L’app non la sposta.",
    punti: [["Nell’ordine della lezione", "Gli esercizi arrivano come sono nella lista, dal primo all’ultimo."], ["Riparti da dov’eri", "Finiti i minuti ci si ferma. La volta dopo cominci dal primo che non hai suonato."], ["Finita la lista, da capo", "Quando arriva una lezione nuova, la lista cambia."]],
    note: ["Accanto a ogni esercizio c’è da dove viene: i compiti li ha dati il maestro, riscaldamento e ripasso li ha messi Claude dalle lezioni prima."],
    sicura: ["È l’ordine della lezione: qui l’app non ha un parere."]}),
  zero: () => ({chi: "Il percorso «Da zero»: ogni giorno gli stessi momenti, intorno a una canzone.",
    punti: [["La canzone, come viene", "Alla fine dici dove hai inciampato."], ["Quel passaggio, da solo", "Lento, finché viene giusto tre volte di fila."], ["La cosa nuova della tappa", "Una sola, e serve subito alla canzone."], ["La canzone, suonata e cantata", "Prima le mani, poi anche la voce."], ["Inventa", "Un giro tuo, che non si valuta."]],
    note: ["Con 10 minuti: la canzone, il passaggio e l’invenzione.", `Si passa alla tappa dopo quando la cosa nuova e la canzone sono andate bene in ${PIENO} giorni diversi.`],
    sicura: [["Conta suonarla giusta, più che a lungo: ", link("17 pianisti, 2009", "https://www.structural-learning.com/research-briefings/practise-the-hard-bit"), ". È uno studio solo, e mostra un legame, non una causa."], "L’ordine dei momenti e delle tappe l’ha scelto Claude partendo da ciò che vuoi saper fare. Non è un metodo già provato."]}),
  percorso: () => ({chi: "Il percorso decide gli esercizi. Questa regola decide l’ordine.",
    punti: [["Le dita, a turno", "Quello che non fai da più tempo."], ["La scala del giorno", "Dai 20 minuti in su, quando hai passato la tappa delle scale. Ogni volta un’altra tonalità."], ["Gli esercizi della tappa", `Prima ciò che non è andato bene, poi i nuovi, al massimo due, poi il resto. Chi aspetta da ${FERMO} giorni passa davanti.`],
      ["Un ripasso", `Ciò che ti riesce torna dopo ${PASSI.slice(0, -1).join(", ")} e ${PASSI[PASSI.length - 1]} giorni. Serve una seduta da almeno 20 minuti.`], ["Finiti i minuti, basta", "Il resto passa a domani, senza arretrati da recuperare."]],
    note: [`«Ti riesce» vuol dire che è andato bene in ${PIENO} giorni diversi. Se in un ripasso non va più, torna fra gli esercizi della tappa.`],
    sicura: [["Alternare esercizi diversi aiuta a ricordare in laboratorio, quasi niente nella pratica vera: ", link("raccolta di studi, 2024", "https://pmc.ncbi.nlm.nih.gov/articles/PMC11237090/"), "."],
      ["Suonare in giorni diversi batte tutto in una volta: ", link("prova su una canzone, 2021", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8665960"), ". Lì 2 giorni o una settimana davano lo stesso risultato."], DIECI]})};
export function foglioRegola(){
  const X = REGOLA[modo()](), d = $("#foglio");
  metti(d, h("div", {class: "c-foglio__testa"}, h("h2", {class: "t-titolo-2", id: "foglio-t"}, "Chi decide la seduta"), azione("Chiudi", "chiudi-foglio", "quieta")),
    h("div", {class: "foglio__corpo"},
      h("p", {class: "t-corpo"}, `${X.chi} Tu puoi sempre suonare altro: in ${inPercorso() ? "Tappa" : "Compiti"} e in Esercizi tocchi ciò che vuoi.`),
      h("ol", {class: "regola"}, X.punti.map(([t, s]) => h("li", null, h("h3", {class: "t-titolo-3"}, t), h("p", null, s)))),
      h("section", {class: "c-scheda"}, X.note.map(t => h("p", null, t))),
      h("section", {class: "c-scheda"}, h("h3", {class: "t-titolo-3"}, "Quanto è sicura"), X.sicura.map(t => h("p", null, t)))));
  d.setAttribute("aria-labelledby", "foglio-t"); Cenno.foglio(d);
}

/* ---------- Il benvenuto: la prima apertura su un telefono nuovo ----------
   Chi arriva non sa che cosa guarda: qui trova che cos'è, a che cosa serve e che cosa fare, e «Comincia» lo porta dritto alla
   prima volta al piano. Chi non ha un piano davanti può guardarsi intorno. */
function vistaBenvenuto(el){
  metti(el, testata("Leggio del piano", CHE_COSE),
    h("div", {class: "c-colonne"},
      h("section", {class: "c-scena", id: "scena", "aria-labelledby": "benv"}, h("div", {class: "scena__figura"}, figuraUso()),
        h("div", {class: "c-scena__riga"}, h("div", null, h("h2", {class: "t-titolo-2", id: "benv"}, "Suona l’Inno alla gioia"), h("p", {class: "t-nota"}, "Le prime note, anche se non hai mai suonato")), azione("Comincia", "accogli", "primaria"))),
      h("section", {class: "c-scheda", "aria-labelledby": "uso"}, h("h2", {class: "t-titolo-2", id: "uso"}, "Come si usa"), comeSiUsa(),
        h("p", {class: "o-senza"}, azione("Non ho un piano qui: do solo un’occhiata", "guarda", "quieta")))));
}
