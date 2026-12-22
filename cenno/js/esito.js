/* esito.js — com'è andata: la domanda alla fine di ogni esercizio, che cosa cambia dopo la risposta, la fine della seduta.
   La risposta alimenta la regola (piano.js, segna): qui si vede subito che cosa ne segue («Domani torna fra i primi»).
   Il segno di conferma è la corona, il segno musicale della pausa: piccola a ogni passo, grande solo alla fine di tutto. */
import { st } from "./stato.js";
import { h, azione, pallini, elenco, minuti, conta, scelta } from "./dom.js";
import { corona } from "./figure.js";
import { nome, saliti, minutiAlPiano, voce } from "./piano.js";
import { PIENO } from "./regola.js";
import { inPercorso, modo } from "./percorso.js";

export const RISPOSTE = [["bene", "Bene"], ["cosi", "Così così"], ["no", "Non ancora"]];
const DETTA = Object.fromEntries(RISPOSTE);

const daSola = () => h("p", {class: "da-sola", id: "da-sola", "aria-hidden": "true"}); // «fra 6 secondi»: la scrive suona.js
/* La domanda: tre risposte alla pari, nessuna in evidenza. */
export function vistaEsito(b, solo){
  return h("div", {class: "s-centro"}, h("p", {class: "l-secondo"}, nome(b)), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Com’è andata?"),
    h("div", {class: "risposte", role: "group", "aria-label": "Com’è andata?"}, RISPOSTE.map(([k, t]) => azione(t, "esito", "secondaria", {"data-v": k}))),
    azione(solo ? "Chiudi senza rispondere" : st.S.done[b.id] ? "Rispondi alla fine" : "Salta per oggi", "salta", "quieta"), solo ? null : daSola());
}
/* Che cosa cambia. avanti: il testo del comando e che cosa fa. */
export function vistaRisposta({esito, titolo, frase, e, compito}, avanti){
  return h("div", {class: "s-centro"}, corona(), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, titolo || DETTA[esito]), h("p", {class: "l-secondo"}, frase),
    compito && e.bene ? h("p", {class: "conta-bene"}, pallini(Math.min(e.bene, PIENO), PIENO), h("span", null, `Bene in ${conta(Math.min(e.bene, PIENO), "giorno", "giorni")} su ${PIENO}`)) : null,
    azione(avanti.testo, avanti.act, "primaria"), avanti.act === "prossimo" ? daSola() : null);
}
/* «19 minuti al piano, 2 compiti avanti di un passo»: ognuna delle due cose resta intera su una riga. */
export function bilancio(){
  const m = minutiAlPiano(), n = saliti(), v = [m ? `${minuti(m)} al piano` : null, n ? `${conta(n, inPercorso() ? "esercizio" : "compito", inPercorso() ? "esercizi" : "compiti")} avanti di un passo` : null].filter(Boolean);
  return v.length ? v.map((t, i) => [h("span", {class: "insieme"}, t + (i < v.length - 1 ? "," : "")), " "]) : "Segnato nel diario";
}
/* Una riga di «Che cosa cambia». Chi è passato senza risposta la può dare qui. */
export function rigaFine(id){
  const S = st.S, v = S.val[id], b = voce(id).b;
  return h("li", {class: "c-voce", "data-chiave": "fine-" + id}, h("span", {class: "c-voce__titolo"}, nome(b)), h("span", {class: "c-voce__breve"}, S.frasi[id] || "Com’è andata?"),
    v ? h("span", {class: "c-voce__meta"}, DETTA[v]) : S.frasi[id] ? null : h("div", {class: "risposta-dopo"}, scelta(`${nome(b)}: com’è andata?`, "esito-dopo", RISPOSTE, null, {class: "c-scelta c-scelta--larga", "data-id": id})));
}
/* La fine: la corona, quanto hai suonato, che cosa cambia da domani, una riga per il diario. Niente giallo: per oggi l'app non ha
   altro da consigliare. F: la seduta appena finita. */
export function vistaFine(F){
  const S = st.S, fatte = F.coda.filter(x => S.done[x.id] && voce(x.id)), restano = F.coda.length - fatte.length;
  const nota = h("textarea", {id: "nota", rows: "3", placeholder: modo() === "percorso" ? "Per esempio: il mignolo suona più piano" : "Per esempio: nel moto contrario il pollice arriva tardi"}); nota.value = S.nota || "";
  return [
    h("div", {class: "s-centro s-fine"}, corona("f-corona f-corona--grande"), h("h1", {class: "l-fase", id: "titolo", tabindex: "-1"}, "Per oggi hai finito"),
      h("p", {class: "l-secondo", id: "bilancio"}, bilancio()), azione("Torna alla Home", "chiudi")),
    h("div", {class: "s-lato"},
      fatte.length ? h("section", {class: "c-scheda"}, h("h2", {class: "t-titolo-2"}, "Che cosa cambia"),
        elenco(fatte.map(x => rigaFine(x.id))),
        restano ? h("p", {class: "t-nota"}, restano === 1 ? "1 saltato: torna domani." : `${restano} saltati: tornano domani.`) : null) : null,
      h("label", {class: "c-campo"}, h("span", null, "Una riga per il diario"), nota))];
}
