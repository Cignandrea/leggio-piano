/* percorso.js — il percorso per chi suona senza lezioni (dalla 3.2.0): le 12 tappe e gli 11 esercizi raggruppati di percorso.json.
   Il modo dice che cosa propone la Home: «lezioni» (la sessione preparata dopo ogni lezione, piano.json) o «percorso» (la seduta
   di oggi, composta qui: le dita per scaldare le mani, gli esercizi della tappa di adesso, un ripasso di una tappa passata).
   La prima volta il modo si sceglie dal telefono: dove qualcuno ha già suonato col Leggio (il diario non è vuoto) o ha aperto il
   quaderno (c'è la chiave) vale «lezioni», altrove «percorso» (anche dove il Leggio è stato solo aperto: la giornata e la copia
   della sessione si scrivono da sole); poi resta scritto in leggio-nuova e si cambia in Altro o dal benvenuto.
   Per chi segue il percorso gli esercizi perdono ciò che parla della lezione: le frasi elencate in «adatta» di percorso.json,
   l'avvertenza (sono note sulle lezioni) e il rimando al quaderno, al cui posto c'è la tappa. */
import { st } from "./stato.js";
import { leggiDoveEri, scriviDoveEri, libById, resolvePlan } from "./dati.js";
import { clone } from "./teoria.js";

const valido = P => !!P && P.schema >= 1 && Array.isArray(P.tappe) && P.tappe.length > 0 && Array.isArray(P.tipi);
export const percorsoValido = valido;
export const tappe = () => (valido(st.PERCORSO) ? st.PERCORSO.tappe : []);
export const tipi = () => (valido(st.PERCORSO) ? st.PERCORSO.tipi : []);
export const criterio = () => (valido(st.PERCORSO) && st.PERCORSO.criterio) || "";

/* ---------- Il modo ---------- */
function giaUsato(){
  try {
    if (localStorage.getItem("leggio-chiave")) return true;
    const d = localStorage.getItem("leggio-diario");
    return d != null && d.trim() !== "" && d.trim() !== "[]";   // un diario che non si legge conta: qualcuno ci ha suonato
  } catch(e){ return false; }
}
export function modo(){
  const d = leggiDoveEri();
  if (d.modo === "percorso" || d.modo === "lezioni") return d.modo;
  const m = giaUsato() ? "lezioni" : "percorso";
  scriviDoveEri({modo: m});
  return m;
}
export const inPercorso = () => modo() === "percorso";
/* Scelto a mano (in Altro o dal benvenuto): il benvenuto non torna. */
export function cambiaModo(m){ if (m === "percorso" || m === "lezioni") scriviDoveEri({modo: m, accolto: leggiDoveEri().accolto || (st.S ? st.S.day : true)}); }
/* Il quaderno si legge con la chiave: chi segue il percorso senza chiave non lo vede fra le sezioni. */
export function conQuaderno(){
  if (!inPercorso()) return true;
  try { return !!localStorage.getItem("leggio-chiave"); } catch(e){ return false; }
}
/* La prima apertura su un telefono nuovo: il benvenuto, una volta. */
export const daAccogliere = () => inPercorso() && !leggiDoveEri().accolto;
export const accolto = () => scriviDoveEri({accolto: st.S ? st.S.day : true});

/* ---------- Le tappe ---------- */
export const tappaN = n => tappe().find(t => t.n === n) || null;
export function tappaDiAdesso(){
  const T = tappe(), n = Math.round(+((leggiDoveEri().percorso || {}).tappa) || 1);
  return T.length ? Math.max(T[0].n, Math.min(T[T.length - 1].n, n)) : 1;
}
/* Si passa a una tappa (la dopo, o una qualsiasi per ricominciare da lì): da subito, anche per la seduta di oggi. */
export function vaiAllaTappa(n){
  if (!tappaN(n)) return false;
  scriviDoveEri({percorso: Object.assign({}, leggiDoveEri().percorso, {tappa: n, dal: st.S ? st.S.day : null})});
  return true;
}
/* Le sedute della tappa n andate «Bene» in tutto, a «Com'è andata?» (dal diario, una per giorno): con SEDUTE_BENE si passa. */
export const SEDUTE_BENE = 3;
export function seduteBene(n){
  const T = tappaN(n), ids = T ? T.esercizi.filter(id => libById(id)) : [], giorni = new Set();
  if (!ids.length) return 0;
  (st.DIARIO || []).forEach(d => { const v = (d && d.valutazioni) || {};
    if (d && d.giorno && d.piano === `percorso-tappa-${n}` && ids.every(id => v[id] === "bene")) giorni.add(d.giorno); });
  return giorni.size;
}
/* La parola per la giornata al piano: «seduta» nel percorso, «sessione» con le lezioni. */
export const parolaSeduta = () => (inPercorso() ? "seduta" : "sessione");
export const tappaDi = id => tappe().find(t => t.esercizi.includes(id)) || null;
export const nelPercorso = id => !!tappaDi(id);

/* ---------- Gli esercizi raggruppati: 11 in 5 tipi, ognuno con i suoi gradini ---------- */
export const raggruppati = () => tipi().flatMap(t => (t.esercizi || []).map(e => Object.assign({}, e, {tipo: t})));
export const gruppoDi = id => raggruppati().find(e => e.id === id) || null;
/* Gli esercizi che si vedono: chi segue il percorso vede solo quelli del percorso (i brani scelti a lezione restano fuori). */
export const visibile = id => !!libById(id) && (!inPercorso() || nelPercorso(id));
export function gradiniDi(g){
  return (g.gradini || []).map((x, i) => ({n: i + 1, testo: x.testo, esercizi: (x.esercizi || []).filter(visibile)})).filter(x => x.esercizi.length);
}
/* I tipi con i loro esercizi che si vedono (un esercizio raggruppato si vede se almeno un suo gradino ha esercizi). */
export const gruppiVisibili = () => tipi().map(t => ({t, es: (t.esercizi || []).map(e => Object.assign({}, e, {tipo: t})).filter(g => gradiniDi(g).length)})).filter(x => x.es.length);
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
  if (!inPercorso()) return b;
  const A = (st.PERCORSO && st.PERCORSO.adatta && st.PERCORSO.adatta[id]) || [];
  A.forEach(([k, da, a]) => { if (typeof k !== "string" || typeof da !== "string") return;
    campi(b, k.split("."), (o, c) => { if (typeof o[c] !== "string" || !o[c].includes(da)) return; if (a === null) delete o[c]; else o[c] = o[c].split(da).join(a); }); });
  delete b.avviso;
  const t = tappaDi(id);
  if (t) b.rif = `Tappa ${t.n} · ${t.titolo}`; else delete b.rif;
  return b;
}
/* L'esercizio della libreria, pronto per chi lo apre da Esercizi o da una tappa. */
export const esercizio = id => { const e = libById(id); return e ? adatta(clone(e), id) : null; };

/* ---------- La seduta di oggi ----------
   Le dita (una delle tappe passate, a giro), gli esercizi della tappa di adesso, un ripasso di una tappa passata (a giro).
   Il giro cambia col giorno di studio, così la seduta resta la stessa per tutto il giorno. */
const giornoN = () => Math.floor(Date.parse(((st.S && st.S.day) || "2026-01-01") + "T12:00:00Z") / 864e5) || 0;
const DITA = () => { const t = tipi().find(x => x.id === "dita"); return new Set(t ? t.esercizi.flatMap(e => e.gradini.flatMap(g => g.esercizi)) : []); };
export function seduta(){
  if (!valido(st.PERCORSO) || !st.LIB) return null;
  const n = tappaDiAdesso(), T = tappaN(n); if (!T) return null;
  const dita = DITA(), g = giornoN(), voci = [], passate = tappe().filter(t => t.n < n);
  const scalda = passate.flatMap(t => t.esercizi.filter(id => dita.has(id)).map(id => [id, t]));
  if (scalda.length && !T.esercizi.some(id => dita.has(id))){
    const [id, t] = scalda[g % scalda.length]; voci.push({da: id, ruolo: "Per scaldare le mani", rif: `dalla tappa ${t.n} · ${t.titolo}`, unaVolta: true}); }
  T.esercizi.forEach(id => voci.push({da: id, ruolo: `Tappa ${T.n}`, rif: `tappa ${T.n} · ${T.titolo}`}));
  const ripasso = passate.flatMap(t => t.esercizi.filter(id => !dita.has(id)).map(id => [id, t]));
  if (ripasso.length){ const [id, t] = ripasso[g % ripasso.length]; voci.push({da: id, ruolo: `Ripasso della tappa ${t.n}`, rif: `dalla tappa ${t.n} · ${t.titolo}`, unaVolta: true}); }
  const d = {schema: 3, versione: `percorso-tappa-${n}`, lezione: `Tappa ${n} · ${T.titolo}`, quando: "", sessione: voci,
    valuta: T.esercizi.filter(id => libById(id)).map(id => ({id, nome: libById(id).titolo})), messaggio: ""};
  const {piano, mancanti} = resolvePlan(d);
  if (mancanti.length || !piano.blocchi.length) return null;
  // il riscaldamento e il ripasso sono esercizi già passati: una volta per fase, così la seduta resta sulla tappa
  piano.blocchi = piano.blocchi.map((b, i) => { const x = Object.assign(adatta(b), {rif: voci[i].rif, ruolo: voci[i].ruolo}); delete x.unaVolta;
    if (voci[i].unaVolta && Array.isArray(x.fasi)) x.fasi = x.fasi.map(f => Object.assign({}, f, {rip: 1})); return x; });
  return Object.assign(piano, {percorso: n});
}

/* La sessione che l'app usa: la seduta per chi segue il percorso, la sessione della lezione per gli altri. */
export function componi(){ st.PLAN = inPercorso() ? seduta() : st.PIANO; }
