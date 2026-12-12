/* flusso.js — la sessione come percorso: quali blocchi si suonano e in che ordine, se un blocco è nuovo,
   se la guida è accesa, le posizioni della mano e la finestra ferma della tastiera.
   Legge lo stato (st) e il diario; non disegna niente. */
import { st } from "./stato.js";
import { blocks, soloTesto, sk } from "./blocchi.js";
import { wi, fromWi, isBlack } from "./teoria.js";
import { leggiDoveEri, scriviDoveEri } from "./dati.js";

/* ---------- La sessione ----------
   «Per la lezione» (le domande da chiarire) non si suona: esce dalla sessione e sta in Oggi e alla fine.
   Gli indici restano quelli di blocks(), che la vecchia app condivide (S.cur). */
export const perLezione = b => !!b && soloTesto(b) && (b.id === "domande" || /^da chiarire/i.test(b.titolo || ""));
export const sessione = () => blocks().filter(b => !perLezione(b));
export const lezione = () => blocks().find(perLezione) || null;
export const numero = b => sessione().indexOf(b) + 1;
/* Un esercizio aperto da Esercizi (st.LIB_SEL) sta fuori dalla sessione: niente «n di N», e da lì si torna a Esercizi. */
export const inEsercizio = () => !!st.LIB_SEL;
export const posto = b => inEsercizio() ? "" : `${numero(b)} di ${sessione().length}`;
export const fattiSessione = () => sessione().filter(b => st.S.done[b.id]).length;
export const tuttiFatti = () => sessione().every(b => st.S.done[b.id]);
const daFare = j => { const b = blocks()[j]; return !!b && !perLezione(b) && !st.S.done[b.id]; };
/* Il primo blocco da fare (indice in blocks()), o -1 se sono tutti fatti. */
export function primoDaFare(){ for (let j = 0; j < blocks().length; j++) if (daFare(j)) return j; return -1; }
/* Il blocco da fare dopo l'indice i: il primo non fatto più avanti, poi il primo non fatto dall'inizio; -1 se non ce ne sono. */
export function dopoDi(i){
  const n = blocks().length;
  for (let j = i + 1; j < n; j++) if (daFare(j)) return j;
  for (let j = 0; j < i; j++) if (daFare(j)) return j;
  return -1;
}
/* Il blocco dopo nell'ordine della sessione, fatto o no (per «Blocco dopo ›» in pausa); -1 dopo l'ultimo. */
export function seguente(i){ for (let j = i + 1; j < blocks().length; j++) if (!perLezione(blocks()[j])) return j; return -1; }

/* ---------- Che cosa dice il diario ----------
   Un blocco è nuovo se non risulta fatto in nessun giorno; la guida (la nota accesa a tempo) si ritira
   quando il blocco è fatto in due giorni diversi. In pausa si può riaccendere: la scelta resta in leggio-nuova. */
/* Lo stesso esercizio conta se fatto nella sessione (blocchi_fatti) o da Esercizi (libero, con il suo id di libreria). */
export function giorniDi(id){
  const g = new Set();
  (st.DIARIO || []).forEach(d => { if (d && d.giorno && ((d.blocchi_fatti || []).includes(id) || (d.libero || []).includes(id))) g.add(d.giorno); });
  return g;
}
export function giorniFatto(b){
  const g = giorniDi(sk(b));
  if (st.S.done[b.id]) g.add(st.S.day);
  return g.size;
}
export const nuovo = b => giorniFatto(b) === 0;
export function guida(b){ const o = (leggiDoveEri().guida || {})[sk(b)]; return typeof o === "boolean" ? o : giorniFatto(b) < 2; }
export function cambiaGuida(b){ const g = Object.assign({}, leggiDoveEri().guida); g[sk(b)] = !guida(b); scriviDoveEri({guida: g}); return g[sk(b)]; }

/* ---------- Le posizioni della mano ----------
   Una posizione nuova comincia quando un dito già usato va su un altro tasto, un tasto già usato passa a un altro dito,
   o le dita non seguono più l'ordine dei tasti (il passaggio del pollice): nella destra il dito più alto sta sul tasto
   più alto, nella sinistra al contrario. Ritorna le posizioni in ordine (di tutti i gruppi) e, per ogni passo, la sua. */
const POSC = new WeakMap();
function entra(note, ns, h){
  const tutte = [...note.values(), ...ns];
  for (const n of ns) for (const o of tutte){
    if (o === n) continue;
    if (o.m === n.m){ if (o.f && n.f && o.f !== n.f) return false; continue; }
    if (!o.f || !n.f) continue;
    if (o.f === n.f) return false;
    const verso = (n.f - o.f) * (n.m - o.m);
    if (h === "l" ? verso > 0 : verso < 0) return false;
  }
  return true;
}
export function posizioni(F, h){
  let c = POSC.get(F); if (!c){ c = {}; POSC.set(F, c); }
  if (c[h]) return c[h];
  const P = [], dove = [];
  F.groups.forEach((G, g) => {
    dove[g] = []; let cur = null;
    G.steps.forEach((ns, k) => {
      const mie = ns.filter(n => n.h === h);
      if (mie.length && (!cur || !entra(cur.note, mie, h))){ cur = {note: new Map(), g, da: k}; P.push(cur); }
      if (cur) mie.forEach(n => { if (!cur.note.has(n.m)) cur.note.set(n.m, n); });
      dove[g][k] = Math.max(0, P.length - 1);
    });
  });
  return (c[h] = {P, dove});
}
/* Le note con cui comincia una posizione (il suo primo passo), per mostrarle prima che la mano ci arrivi. */
export const primeNote = (F, p, h) => F.groups[p.g].steps[p.da].filter(n => n.h === h);

/* ---------- La finestra ferma ----------
   Se tutte le posizioni della fase stanno in max tasti bianchi (con un tasto d'aria per lato), la finestra le abbraccia
   tutte, centrata, e non si muove per tutta la fase: almeno n tasti, così i segni restano grandi.
   Altrimenti n tasti; parte dalla prima posizione della fase e si sposta solo quando una posizione,
   con le note da cui comincia la posizione dopo, non ci sta più. gruppi: per ogni posizione, i suoi tasti (midi). */
export const bordi = ms => [Math.min(...ms.map(wi)), Math.max(...ms.map(m => wi(m) + (isBlack(m) ? 1 : 0)))];
export function finestraFase(gruppi, k, n = 7, max = 10){
  const tutti = gruppi.flat(), [l0, h0] = bordi(tutti);
  if (h0 - l0 + 3 <= max) return finestraSu(tutti, n);
  n = Math.max(n, ...gruppi.map(ms => { const [l, h] = bordi(ms); return h - l + 3; }));
  let a = bordi(gruppi[0])[0] - 1;
  for (let i = 1; i <= Math.min(k, gruppi.length - 1); i++){
    const [l, h] = bordi(gruppi[i]);
    if (l < a || h > a + n - 1) a = Math.max(Math.min(l - 1, h - n + 2), h - n + 1);
  }
  return [fromWi(a), fromWi(a + n - 1)];
}
/* La finestra centrata su un gruppo di tasti (per la posizione da cui partire, prima del blocco). */
export function finestraSu(ms, n = 8){
  const [l, h] = bordi(ms), N = Math.max(n, h - l + 3), a = l - Math.floor((N - (h - l + 1)) / 2);
  return [fromWi(a), fromWi(a + N - 1)];
}
