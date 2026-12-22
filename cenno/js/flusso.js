/* flusso.js — la seduta come percorso: che cosa viene dopo, se un esercizio è nuovo, se la guida è accesa, le posizioni della
   mano e la finestra ferma della tastiera. Legge lo stato (st) e il diario; non disegna niente. */
import { st } from "./stato.js";
import { blocks, soloTesto, sk } from "./blocchi.js";
import { wi, fromWi, isBlack } from "./teoria.js";
import { leggiStato, scriviStato } from "./dati.js";

/* ---------- La seduta ---------- */
/* «Da chiarire a lezione» (le domande per il maestro) non si suona: sta in Compiti. */
export const perLezione = b => !!b && soloTesto(b) && (b.id === "domande" || /^da chiarire/i.test(b.titolo || ""));
export const domandeLezione = () => ((st.PIANO && st.PIANO.blocchi) || []).find(perLezione) || null;
/* L'esercizio da suonare dopo l'indice i: il primo non ancora suonato più avanti, poi dall'inizio; -1 se non ce ne sono. */
export function dopoDi(i){
  const B = blocks(), n = B.length, daFare = j => !st.S.done[B[j].id] && !st.S.saltati[B[j].id];
  for (let j = i + 1; j < n; j++) if (daFare(j)) return j;
  for (let j = 0; j < i; j++) if (daFare(j)) return j;
  return -1;
}

/* ---------- Che cosa dice il diario ----------
   Un esercizio è nuovo se non risulta fatto in nessun giorno; la guida (la nota accesa a tempo) si ritira
   quando è fatto in due giorni diversi. In pausa si può riaccendere: la scelta resta nello stato della prova. */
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
export function guida(b){ const o = (leggiStato().guida || {})[sk(b)]; return typeof o === "boolean" ? o : giorniFatto(b) < 2; }
export function cambiaGuida(b){ const g = Object.assign({}, leggiStato().guida); g[sk(b)] = !guida(b); scriviStato({guida: g}); return g[sk(b)]; }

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
  // la mano ferma: si vede dove sta ogni dito, anche quelli che in questa fase non suonano
  if (F.spec.ferma) P.forEach(p => F.groups[p.g].per[h].forEach(n => { if (!p.note.has(n.m)) p.note.set(n.m, n); }));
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
