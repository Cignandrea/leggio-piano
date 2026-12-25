/* percorso.js — il percorso per chi suona senza lezioni: una prima tappa per chi comincia, le 12 e gli 11 esercizi raggruppati di percorso.json.
   Il modo dice da dove vengono gli esercizi di ogni giorno: «lezioni» (la sessione preparata dopo ogni lezione, piano.json) o
   «percorso» (la tappa di adesso), o «zero» (sette tappe costruite intorno a una canzone che vuoi cantare: zero.js).
   La seduta la compone piano.js, per ogni modo la sua.
   La prima volta il modo si sceglie dal telefono: dove qualcuno ha già suonato col Leggio (il diario non è vuoto) o ha aperto il
   quaderno (c'è la chiave) vale «lezioni», altrove «percorso»; poi resta scritto e si cambia in Impostazioni.
   Per chi segue il percorso gli esercizi perdono ciò che parla della lezione: le frasi elencate in «adatta» di percorso.json,
   l'avvertenza (sono note sulle lezioni) e il rimando al quaderno, al cui posto c'è la tappa. Poi spiega.js li riscrive per chi
   parte da zero: tre passi, le parole nuove, le scale da seguire sui tasti. */
import { st } from "./stato.js";
import { leggiStato, scriviStato, libById } from "./dati.js";
import { clone } from "./teoria.js";
import { tappeZero, tappaZero, vaiZero, esercizioZero } from "./zero.js";
import { TAPPA_OSPITE, esercizioOspite } from "./ospite.js";
import { spiega, spiegaGruppo, BREVE } from "./spiega.js";

/* st.PERCORSO c'è solo se è leggibile (dati.js lo controlla quando arriva). */
/* Senza lezioni prima delle dodici ce n'è una per chi non ha mai suonato (ospite.js), e i numeri scalano di uno. */
let conPrima = null, da = null;
function tappeOspite(){ if (da !== st.PERCORSO){ da = st.PERCORSO; conPrima = [TAPPA_OSPITE, ...da.tappe.map(t => Object.assign({}, t, {n: t.n + 1}, BREVE[t.n + 1] ? {breve: BREVE[t.n + 1]} : null))]; } return conPrima; }
export const tappe = () => inZero() ? tappeZero : !st.PERCORSO ? [] : senzaLezioni() ? tappeOspite() : st.PERCORSO.tappe;
export const tipi = () => (st.PERCORSO ? st.PERCORSO.tipi : []);

/* ---------- Il modo ---------- */
function giaUsato(soloChiave){
  try {
    if (localStorage.getItem("leggio-chiave")) return true;
    if (soloChiave) return false;
    const d = localStorage.getItem("leggio-diario");
    return d != null && d.trim() !== "" && d.trim() !== "[]";   // un diario che non si legge conta: qualcuno ci ha suonato
  } catch(e){ return false; }
}
const MODI = ["lezioni", "zero", "percorso"];
export function modo(){
  const d = leggiStato();
  if (MODI.includes(d.modo)) return d.modo;
  const m = giaUsato() ? "lezioni" : "percorso";
  scriviStato({modo: m});
  return m;
}
export const inZero = () => modo() === "zero";
/* A tappe: il percorso per chi suona senza lezioni, o «Da zero». */
export const inPercorso = () => modo() !== "lezioni";
const senzaLezioni = () => modo() === "percorso";
/* Il Leggio di chi fa lezione: ci si entra da un telefono che ha già dati suoi o dal link #lezioni, e resta anche provando gli altri
   modi. Chi è arrivato da fuori non vede né la lista della lezione né le scelte che la riguardano. */
export const conLezioni = () => { const d = leggiStato(); return modo() !== "percorso" || d.conLezioni === true || giaUsato(true); };
export const entraLezioni = () => { scriviStato({conLezioni: true}); cambiaModo("lezioni"); };
/* Scelto a mano (in Impostazioni): il benvenuto non torna. */
export function cambiaModo(m){ if (MODI.includes(m)) scriviStato({modo: m, conLezioni: conLezioni(), accolto: leggiStato().accolto || (st.S ? st.S.day : true)}); }
/* Il quaderno si legge con la chiave: chi segue il percorso senza chiave non lo vede fra le sezioni. */
export function conQuaderno(){
  if (!senzaLezioni()) return true;
  try { return !!localStorage.getItem("leggio-chiave"); } catch(e){ return false; }
}
/* La prima apertura su un telefono nuovo: il benvenuto, una volta. */
export const daAccogliere = () => senzaLezioni() && !leggiStato().accolto;
export const accolto = () => scriviStato({accolto: st.S ? st.S.day : true});

/* ---------- Le tappe ---------- */
export const tappaN = n => tappe().find(t => t.n === n) || null;
export function tappaDiAdesso(){
  if (inZero()) return tappaZero();
  const T = tappe(), P = leggiStato().percorso || {}, n = Math.round(+P.tappa || (P.prima ? 1 : 0)) + (P.prima ? 0 : 1); // senza «prima» il numero è quello di quando le tappe erano dodici
  return T.length ? Math.max(T[0].n, Math.min(T[T.length - 1].n, n)) : 1;
}
/* Si passa a una tappa (la dopo, o una qualsiasi per ricominciare da lì): da subito, anche per la seduta di oggi. */
export function vaiAllaTappa(n){
  if (!tappaN(n)) return false;
  if (inZero()){ vaiZero(n); return true; }
  scriviStato({percorso: Object.assign({}, leggiStato().percorso, {tappa: n, prima: true, dal: st.S ? st.S.day : null})});
  return true;
}
export const tappaDi = id => tappe().find(t => t.esercizi.includes(id)) || null;
export const nelPercorso = id => !!tappaDi(id);

/* ---------- Gli esercizi raggruppati: 11 in 5 tipi, ognuno con i suoi gradini ---------- */
const gruppiDi = t => (t.esercizi || []).map(e => Object.assign({}, senzaLezioni() ? spiegaGruppo(e) : e, {tipo: t}));
export const raggruppati = () => tipi().flatMap(gruppiDi);
export const gruppoDi = id => raggruppati().find(e => e.id === id) || null;
/* Gli esercizi che si vedono: chi segue il percorso vede solo quelli del percorso (i brani scelti a lezione restano fuori). */
export const visibile = id => !!libById(id) && (!senzaLezioni() || nelPercorso(id));
export function gradiniDi(g){
  return (g.gradini || []).map((x, i) => ({n: i + 1, testo: x.testo, esercizi: (x.esercizi || []).filter(visibile)})).filter(x => x.esercizi.length);
}
/* I tipi con i loro esercizi che si vedono (un esercizio raggruppato si vede se almeno un suo gradino ha esercizi). */
export const gruppiVisibili = () => tipi().map(t => ({t, es: gruppiDi(t).filter(g => gradiniDi(g).length)})).filter(x => x.es.length);
/* La lezione da cui viene un gradino: la prima delle lezioni dei suoi esercizi. */
export function lezioneDi(ids){ const L = ids.map(id => (libById(id) || {}).lezione).filter(n => Number.isInteger(n)); return L.length ? Math.min(...L) : null; }

/* ---------- Un esercizio per chi segue il percorso ---------- */
/* Un adattamento è [campo, testo di prima, testo nuovo]. Il campo può stare dentro l'esercizio, coi punti e «*» per ogni voce di
   un elenco o di un oggetto («giri.*.artista», «varianti.*.figura.mani.*.incerto»); col testo nuovo null il campo si toglie. */
function campi(o, parti, fn){
  if (!o || typeof o !== "object" || !parti.length) return;
  const [k, ...resto] = parti, chiavi = k === "*" ? Object.keys(o) : [k];
  chiavi.forEach(c => { if (!(c in o)) return; if (resto.length) campi(o[c], resto, fn); else fn(o, c); });
}
export function adatta(b, id = b.id){
  if (!senzaLezioni()) return b;
  const A = (st.PERCORSO && st.PERCORSO.adatta && st.PERCORSO.adatta[id]) || [];
  A.forEach(([k, da, a]) => { if (typeof k !== "string" || typeof da !== "string") return;
    campi(b, k.split("."), (o, c) => { if (typeof o[c] !== "string" || !o[c].includes(da)) return; if (a === null) delete o[c]; else o[c] = o[c].split(da).join(a); }); });
  delete b.avviso;
  const t = tappaDi(id);
  if (t) b.rif = `Tappa ${t.n} · ${t.titolo}`; else delete b.rif;
  const S = libById("scale-tutte");
  return spiega(b, id, S && S.widget && S.widget.dita);
}
/* L'esercizio della libreria, pronto per chi lo apre da Esercizi o da una tappa. */
export const esercizio = id => { const z = esercizioZero(id); if (z) return z; const e = esercizioOspite(id) || libById(id); return e ? adatta(clone(e), id) : null; };
