/* esito.js — com'è andata: la domanda alla fine di ogni esercizio, che cosa cambia dopo la risposta, la fine della seduta.
   La risposta alimenta la regola (piano.js, segna): qui si vede subito che cosa ne segue («Domani torna fra i primi»).
   Il segno di conferma è la corona, il segno musicale della pausa: piccola a ogni passo, grande solo alla fine di tutto. */
import { st } from "./stato.js";
import { h, azione, pallini, elenco, minuti, conta } from "./dom.js";
import { corona } from "./figure.js";
import { nome, saliti, minutiAlPiano, voce } from "./piano.js";
import { PIENO } from "./regola.js";

export const RISPOSTE = [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]];
const DETTA = Object.fromEntries(RISPOSTE);

/* La domanda: tre risposte alla pari, nessuna in evidenza. */
export function vistaEsito(b, solo){
  return h("div", {class: "s-centro"}, h("p", {class: "l-secondo"}, nome(b)), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Com’è andata?"),
    h("div", {class: "risposte", role: "group", "aria-label": "Com’è andata?"}, RISPOSTE.map(([k, t]) => azione(t, "esito", "secondaria", {"data-v": k}))),
    azione(solo ? "Chiudi senza rispondere" : "Salta senza rispondere", "salta", "quieta"));
}
/* Che cosa cambia. avanti: il testo del comando e che cosa fa. */
export function vistaRisposta({esito, frase, e, compito}, avanti){
  return h("div", {class: "s-centro"}, corona(), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, DETTA[esito]), h("p", {class: "l-secondo"}, frase),
    compito ? h("p", {class: "conta-bene"}, pallini(Math.min(e.bene, PIENO), PIENO), h("span", null, `Bene in ${conta(Math.min(e.bene, PIENO), "giorno", "giorni")} su ${PIENO}`)) : null,
    azione(avanti.testo, avanti.act, "primaria"));
}
/* La fine: quanto hai suonato, che cosa cambia da domani, una riga per il diario. F: la seduta appena finita. */
export function vistaFine(F){
  const S = st.S, m = minutiAlPiano(), n = saliti(), fatte = F.coda.filter(x => S.done[x.id] && voce(x.id)), restano = F.coda.length - fatte.length;
  const nota = h("textarea", {id: "nota", rows: "3", placeholder: "Per esempio: nel moto contrario il pollice arriva tardi"}); nota.value = S.nota || "";
  return [
    h("div", {class: "s-centro s-fine"}, corona("f-corona f-corona--grande"), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Per oggi hai finito"),
      h("p", {class: "l-secondo"}, [m ? `${minuti(m)} al piano` : null, n ? `${conta(n, "compito", "compiti")} avanti di un passo` : null].filter(Boolean).join(", ") || "Segnato nel diario"),
      azione("Torna alla Home", "chiudi", "primaria")),
    h("div", {class: "s-lato"},
      fatte.length ? h("section", {class: "c-scheda"}, h("h2", {class: "t-titolo-2"}, "Che cosa cambia"),
        elenco(fatte.map(x => h("li", {class: "c-voce"}, h("span", {class: "c-voce__titolo"}, nome(voce(x.id).b)), h("span", {class: "c-voce__breve"}, S.frasi[x.id] || "Suonato, senza risposta."),
          S.val[x.id] ? h("span", {class: "c-voce__meta"}, DETTA[S.val[x.id]]) : null))),
        restano ? h("p", {class: "t-nota"}, restano === 1 ? "1 saltato: torna domani." : `${restano} saltati: tornano domani.`) : null) : null,
      h("label", {class: "c-campo"}, h("span", null, "Una riga per il diario"), nota))];
}
