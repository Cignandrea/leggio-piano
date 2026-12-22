/* impostazioni.js — ciò che si regola di rado: il tema, il suono, da dove vengono gli esercizi, i tuoi dati. */
import { st } from "./stato.js";
import { VERSIONE } from "./dati.js";
import { h, metti, azione, testata, scheda, scelta, leva } from "./dom.js";
import { modo, conLezioni } from "./percorso.js";

const TEMI = [["auto", "Automatico"], ["chiaro", "Chiaro"], ["scuro", "Scuro"], ["seppia", "Seppia"]];
export function vistaImpostazioni(el){
  const m = modo(), mio = conLezioni();   // chi è arrivato da fuori non vede ciò che riguarda le lezioni
  metti(el, testata("Impostazioni", "Tema, suono, i tuoi dati", {indietro: true}),
    h("div", {class: "c-colonne"},
      h("div", {class: "pila"},
        scheda("Tema", scelta("Tema", "tema", TEMI, window.LeggioTema.scelto(), {class: "c-scelta c-scelta--larga"})),
        scheda("Suono", h("div", {class: "c-elenco"}, leva("Note guida", "snd", !!st.S.snd.note, {"data-k": "note"}), leva("Clic del metronomo", "snd", !!st.S.snd.clic, {"data-k": "clic"})),
          azione("Prova il suono", "prova"), h("p", {class: "t-nota", id: "stato-suono", role: "status"})),
        !mio ? null : scheda("Che cosa propone la Home", scelta("Che cosa propone la Home", "modo", MODI, m, {class: "c-scelta c-scelta--larga"}),
          h("p", {class: "t-corpo", id: "modo-spiega"}, spiegaModo(m)))),
      h("div", {class: "pila"},
        scheda("Come si usa", h("p", {class: "t-corpo"}, "Che cosa fa il Leggio, in tre gesti."), azione("Rivedi", "uso")),
        scheda("I tuoi dati", h("p", {class: "t-corpo"}, "La giornata, il diario e le spunte stanno su questo telefono."), h("div", {class: "comandi"}, azione("Salva una copia", "copia-dati"), azione("Ricomponi la seduta di oggi", "azzera", "quieta"))),
        scheda("Mentre suoni", h("p", {class: "t-corpo"}, "Un tocco dove vuoi mette in pausa. Vanno bene anche la barra spaziatrice, le frecce e un pedale: in pausa gli stessi tasti fanno ripartire.")),
        !mio ? h("p", {class: "t-nota"}, `Versione ${VERSIONE}`) : scheda("Il Leggio di prima", h("p", {class: "t-corpo"}, "È sempre al suo posto, coi suoi dati. Il diario è in comune: ciò che suoni qui vale anche là."), h("p", null, h("a", {class: "c-azione", href: "../nuova/"}, "Apri il Leggio di prima")),
          h("p", {class: "t-nota"}, `Versione ${VERSIONE}${st.PIANO && m === "lezioni" ? `, sessione ${st.PIANO.versione || ""}` : ""}`)))));
}
const MODI = [["lezioni", "Col maestro"], ["zero", "Da zero"], ["percorso", "Senza lezioni"]];
export const spiegaModo = m => ({lezioni: "La lista della lezione, nel suo ordine. I compiti li ha dati il maestro, il riscaldamento e il ripasso li ha messi Claude.",
  zero: "Sette tappe intorno a una canzone: la suoni e la canti, capisci che cosa fanno gli accordi, inventi.",
  percorso: "Tappe, una per volta: per chi suona senza un maestro, anche dalla prima volta."})[m];
