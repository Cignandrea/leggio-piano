/* ospite.js — per chi apre il Leggio senza fare lezione: che cos'è, come si usa, e la prima volta al piano.
   La porta delle lezioni resta com'è (telefoni con dati loro, o il link #lezioni); questa è la porta di tutti gli altri, ed è la
   prima tappa del percorso «Senza lezioni». Qui stanno i suoi due esercizi: non vengono da nessuna lezione e non toccano
   esercizi.json né percorso.json, che sono in comune con l'app in uso.
   «Inno alla gioia»: tema di Beethoven (Sinfonia n. 9, op. 125), pubblico dominio; le ultime tre note (croma e minima) qui sono
   due minime, e il testo lo dice. */
import { h, svg, azione } from "./dom.js";

/* ---------- La prima tappa ---------- */
const destra = {base: "C4", tasti: [0, 1, 2, 3, 4], dita: [1, 2, 3, 4, 5]};
const fig = seq => ({seq, ferma: true, gruppi: 1, valori: [1], mani: {r: destra}});
const FRASE = [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, [], 1, []];   // mi mi fa sol, sol fa mi re, do do re mi, mi – re –
const ESERCIZI = {
  "ospite-mano": {id: "ospite-mano", titolo: "La mano al suo posto", scopo: "Trovi il do e suoni un dito alla volta.", area: "La prima volta", guidato: true, bpm: 60,
    testo: "Il do è il tasto bianco subito a sinistra di due tasti neri vicini. Scegline uno verso il centro e mettici il pollice destro. Le altre dita vanno sui tasti accanto, una per tasto.",
    varianti: [{id: "do", nome: "Il do", figura: fig([0, 0, 0, 0])}, {id: "cinque", nome: "Cinque dita", figura: fig([0, 1, 2, 3, 4, 3, 2, 1])}],
    fasi: [{nome: "Solo il pollice", mano: "r", variante: "do", rip: 1}, {nome: "Un dito alla volta", mano: "r", variante: "cinque", rip: 2}]},
  "ospite-inno": {id: "ospite-inno", titolo: "Inno alla gioia", scopo: "La melodia di Beethoven, con le stesse cinque dita.", area: "La prima volta", guidato: true, bpm: 60,
    testo: "Il pollice resta sul do e la mano non si sposta mai. Si comincia dal medio, il dito 3. Le ultime note qui sono un po’ più semplici dell’originale.",
    varianti: [{id: "inizio", nome: "L’inizio", figura: fig(FRASE.slice(0, 8))}, {id: "tutta", nome: "Tutta la frase", figura: fig(FRASE)}],
    fasi: [{nome: "Le prime otto note", mano: "r", variante: "inizio", rip: 2}, {nome: "Tutta la frase", mano: "r", variante: "tutta", rip: 2}]},
};
export const esercizioOspite = id => ESERCIZI[id] ? structuredClone(ESERCIZI[id]) : null;
/* basta: in quanti giorni deve andare bene per passare. Qui uno: serve a cominciare, non a perfezionarsi. */
export const TAPPA_OSPITE = {n: 1, titolo: "La prima volta", breve: "Trovi il do e suoni l’inizio dell’Inno alla gioia.", esercizi: ["ospite-mano", "ospite-inno"], basta: 1};

/* ---------- La figura: il telefono sul piano, e lo stesso tasto acceso qui e lì ----------
   Si accende un dito alla volta, due giri in cinque secondi, poi resta fermo sul primo (app.css, .o-acceso). */
export function figuraUso(){
  const N = 9, W = 40, Y = 150, H = 76, primo = 2, neri = [0, 1, 3, 4, 5, 7, 8]; // da la a si: due neri vicini subito a destra del do
  const mw = 13, mx = 148 - 5, my = 74, mh = 40;
  let s = "", acceso = "";
  s += `<rect class="o-telefono" x="136" y="6" width="88" height="134" rx="14"/><rect class="o-schermo" x="142" y="12" width="76" height="122" rx="9"/>`;
  s += `<rect class="o-riga" x="150" y="24" width="38" height="7" rx="3.5"/><rect class="o-riga o-riga--quieta" x="150" y="38" width="24" height="5" rx="2.5"/>`;
  const x0 = 147.5; for (let i = 0; i < 5; i++) s += `<rect class="o-bianco" x="${x0 + i * mw}" y="${my - 14}" width="${mw}" height="${mh}" rx="2" stroke-width="1"/>`;
  for (let i = 0; i < 5; i++) acceso += `<rect class="o-acceso" style="--i:${i}" x="${x0 + i * mw}" y="${my - 14}" width="${mw}" height="${mh}" rx="2"/>`;
  let miniNeri = ""; for (const i of [0, 1, 3]) miniNeri += `<rect class="o-nero" x="${x0 + (i + 1) * mw - 4}" y="${my - 14}" width="8" height="${mh * .58}" rx="1.5"/>`;
  s += `<rect class="o-leggio" x="96" y="138" width="168" height="7" rx="3.5"/>`;
  for (let i = 0; i < N; i++) s += `<rect class="o-bianco" x="${i * W + .8}" y="${Y}" width="${W}" height="${H}" rx="5" stroke-width="1.600"/>`;
  for (let i = 0; i < 5; i++) acceso += `<rect class="o-acceso" style="--i:${i}" x="${(primo + i) * W + .8}" y="${Y}" width="${W}" height="${H}" rx="5"/>`;
  let grandi = ""; for (const i of neri) if (i < N - 1) grandi += `<rect class="o-nero" x="${(i + 1) * W - 11}" y="${Y}" width="24" height="${H * .56}" rx="4"/>`;
  let dita = ""; for (let i = 0; i < 5; i++) dita += `<g class="o-dito" style="--i:${i}"><circle cx="${(primo + i + .5) * W + .8}" cy="${Y + H - 16}" r="11"/><text x="${(primo + i + .5) * W + .8}" y="${Y + H - 15.5}">${i + 1}</text></g>`;
  return svg(`<svg class="o-figura" viewBox="0 0 ${N * W + 1.6} ${Y + H + 1.6}" role="img" aria-label="Un telefono appoggiato sul pianoforte: il tasto che si accende sullo schermo è quello da suonare, col numero del dito.">${s}${acceso}${miniNeri}${grandi}${dita}</svg>`);
}

/* ---------- Come si usa: tre gesti ---------- */
const PASSI = [["Appoggia il telefono sul piano", "Dove metteresti lo spartito. Va bene anche una tastiera."],
  ["Suona i tasti che si accendono", "Uno a ogni clic del metronomo. Il numero è il dito: 1 è il pollice, 5 il mignolo."],
  ["Dopo ogni esercizio rispondi", "Com’è andata lo dici tu, il telefono non ti ascolta. Da lì sceglie gli esercizi di domani."]];
export const comeSiUsa = () => h("ol", {class: "regola o-passi"}, PASSI.map(([t, s]) => h("li", null, h("h3", {class: "t-titolo-3"}, t), h("p", null, s))));
export const CHE_COSE = "L’app per esercitarsi al pianoforte";
/* La stessa spiegazione, a richiesta, da Impostazioni: per chi il benvenuto l'ha già passato. */
export function foglioUso(){
  const d = document.querySelector("#foglio");
  d.replaceChildren(h("div", {class: "c-foglio__testa"}, h("h2", {class: "t-titolo-2", id: "foglio-t"}, "Come si usa il Leggio"), azione("Chiudi", "chiudi-foglio", "quieta")),
    h("div", {class: "foglio__corpo"}, h("p", {class: "t-corpo"}, CHE_COSE), figuraUso(), comeSiUsa()));
  d.setAttribute("aria-labelledby", "foglio-t"); Cenno.foglio(d);
}
