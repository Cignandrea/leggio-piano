/* zero.js — il modo «Da zero»: un percorso che parte da una canzone che vuoi cantare. Qui, senza disegnare niente: a che tappa sei,
   in che tonalità canti, gli esercizi di una tappa (costruiti dai gradi, nella tua tonalità) e l'ordine della seduta.
   I testi e gli accordi stanno in zero-dati.js, il calcolo delle note in armonia.js, le schermate in zero-viste.js.

   La seduta è sempre la stessa: canti la canzone come viene; il passaggio in cui inciampi, da solo; la cosa nuova della tappa; la
   canzone cantata e suonata; inventi qualcosa. Tutto resta sul telefono, in leggio-cenno-stato, sotto «zero»:
   {ton, tappa, dal, punto: {tappa, da}, bozze: {tappa: {gradi, ritmo}}, idee: [{gradi, ritmo, ton, giorno}]}.
   Gli esercizi si chiamano zero-<tappa>-<ruolo>: prova, punto, nuovo, prepara, canzone, inventa. */
import { st } from "./stato.js";
import { leggiStato, scriviStato } from "./dati.js";
import { ZERO } from "./zero-dati.js";
import { TONALITA, RITMI, accordo, leggi, passaggi, nudo } from "./armonia.js";
import { scala } from "./teoria.js";

const mio = () => leggiStato().zero || {};
const scrivi = o => scriviStato({zero: Object.assign({}, mio(), o)});
export const T = ZERO.tappe;
/* Come le vuole percorso.js: di una tappa contano la cosa nuova e la canzone. */
const passiDi = t => ["nuovo", ...(t.prepara ? ["prepara"] : []), "canzone"];
export const tappeZero = T.map(t => ({n: t.n, titolo: t.titolo, breve: t.breve, esercizi: passiDi(t).map(r => `zero-${t.id}-${r}`)}));
export const tappaZero = () => Math.max(1, Math.min(T.length, Math.round(+mio().tappa) || 1));
export const dalZero = () => mio().dal || null;
export const vaiZero = n => scrivi({tappa: n, dal: st.S ? st.S.day : null, punto: null});

/* ---------- La tonalità in cui canti ---------- */
export const tonScelta = () => TONALITA.includes(mio().ton);
export const ton = () => tonScelta() ? mio().ton : "A";
export const scegliTon = t => { if (TONALITA.includes(t)) scrivi({ton: t}); };
export const nomeTon = (t = ton()) => scala(t)[0].nome;
export const sposta = (t, d) => TONALITA[(TONALITA.indexOf(t) + d + TONALITA.length) % TONALITA.length];
/* «{vi}» in un testo diventa il nome dell'accordo nella tua tonalità, «[vi]» la sua sigla. */
export const riempi = t => t == null ? t : String(t).replace(/\{([^}]+)\}/g, (m, g) => { const a = accordo(g, ton()); return a ? `${a.base.nome} (${g})` : g; }).replace(/\[([^\]]+)\]/g, (m, g) => sigla(g) || g);
export const paroleDi = t => (t.parole || []).map(([p, s]) => [p, riempi(s)]);
export const sigla = g => { const a = accordo(g, ton()); return a ? a.sigla : ""; };

/* ---------- Le tue idee ---------- */
const buona = i => !!i && Array.isArray(i.gradi) && i.gradi.length > 0 && i.gradi.every(g => leggi(g)) && !!RITMI[i.ritmo];
export const idee = () => (Array.isArray(mio().idee) ? mio().idee : []).filter(buona);
export const tieni = i => scrivi({idee: [{gradi: i.gradi, ritmo: i.ritmo, ton: ton(), giorno: st.S.day}, ...idee().filter(x => x.gradi.join() !== i.gradi.join() || x.ritmo !== i.ritmo)].slice(0, 40)});
export const lascia = k => scrivi({idee: idee().filter((x, i) => i !== k)});
/* La bozza di una tappa resta com'era, da un giorno all'altro. */
export function bozza(id){
  const t = T.find(x => x.id === id), b = (mio().bozze || {})[id]; if (buona(b)) return {gradi: b.gradi.slice(), ritmo: b.ritmo};
  const base = t.inventa.base, N = t.nuovo.battute || base.length;
  return {gradi: Array.from({length: N}, (_, i) => base[i % base.length]), ritmo: t.inventa.ritmo};
}
export const salvaBozza = (id, b) => scrivi({bozze: Object.assign({}, mio().bozze, {[id]: b})});

/* ---------- Dove inciampi ---------- */
export const inciampo = () => { const p = mio().punto; return p && p.tappa === tappaZero() && typeof p.da === "string" ? p.da : null; };
export const segnaInciampo = da => scrivi({punto: {tappa: tappaZero(), da}});

/* ---------- Gli esercizi di una tappa ---------- */
/* Quante volte: i minuti scelti, divisi fra i momenti. Per venti minuti: 2 la canzone come viene, 4 il passaggio, 5 la cosa nuova,
   4 la canzone, 3 l'invenzione; con trenta, una volta e mezza. */
const MINUTI = {prova: 2, punto: 4, nuovo: 5, prepara: 2, canzone: 4, inventa: 3};
const minuti = ruolo => MINUTI[ruolo] * (st.S && st.S.min === 30 ? 1.5 : 1);
/* Quanti battiti ha una battuta: li dice la canzone della tappa. Ciò che inventi si conta in quattro. */
const tempo = t => (ZERO.canzoni[t.canzone.da] || {}).tempo || 4;
const volte = (ruolo, gradi, bpm, t) => Math.max(1, Math.round(minuti(ruolo) * 60 / ((gradi.reduce((n, g) => n + leggi(g, tempo(t)).battiti, 0) + tempo(t)) * 60 / bpm + 3)));
const gradiDi = (C, righe) => righe.flatMap(r => Array.isArray(r) ? r : C.righe[r]);
/* La canzone di una tappa: titolo, autore, gradi. L'ultima è la tua: le otto battute che hai scritto. */
export function canzoneDi(t){
  const c = t.canzone; if (c.da === "tua"){ const b = bozza(t.id); return {titolo: "La tua canzone", autore: null, gradi: b.gradi, ritmo: b.ritmo, tua: true}; }
  const C = ZERO.canzoni[c.da]; return {titolo: C.titolo, autore: C.autore, gradi: gradiDi(C, c.righe), righe: c.righe.map(r => gradiDi(C, [r])), ritmo: c.ritmo, fonte: C.fonte};
}
/* Le volte divise fra le fasi («Solo la destra», «Tutte e due le mani»). */
const fasiDi = (nomi, n) => (nomi || [""]).map((x, i, A) => [x, Math.max(1, Math.round(n / A.length))]);
const giro = (id, gradi, ritmo, c, battuta = 4) => ({id, tempo: battuta, titolo: c ? c.titolo : "", artista: c ? c.autore : null, ton: ton(), gradi, ritmo, esercizio: true});
/* Una fase per una mano sola mostra e suona solo quella. */
const MANI = {"Solo la destra": "r", "Solo la sinistra": "l"};
const base = (t, ruolo, o) => { const b = Object.assign({id: `zero-${t.id}-${ruolo}`, area: "Da zero", ruolo, tappa: t.id}, o); for (const k of ["testo", "occhio", "avviso"]) if (b[k]) b[k] = riempi(b[k]); return b; };
const conGiro = (t, ruolo, gradi, ritmo, c, fasi, o) => base(t, ruolo, Object.assign({widget: {tipo: "giro"}, giri: [giro("g", gradi, ritmo, c, tempo(t))], fasi: fasi.map(([nome, rip]) => ({nome, rip, giro: "g", mano: MANI[nome]}))}, o));

export const PASSO_TON = {id: "zero-ton", area: "Da zero", ruolo: "ton", titolo: "Dove canti comodo", scopo: "La tonalità in cui la tua voce sta bene.",
  testo: "Ascolta i quattro accordi e canta l’inizio di «La canzone dell’amore perduto». Se non ricordi le parole, va bene «la la». Se le note alte tirano, scendi; se quelle basse spariscono, sali.", widget: {tipo: "tonalita"}, fasi: [{rip: 2}]};
export function esercizioZero(id){
  if (id === PASSO_TON.id) return Object.assign({}, PASSO_TON);
  const m = /^zero-(\w+)-(\w+)$/.exec(id || ""), t = m && T.find(x => x.id === m[1]); if (!t) return null;
  const c = canzoneDi(t), K = t.canzone, N = t.nuovo, ruolo = m[2];
  if (ruolo === "prova") return conGiro(t, "prova", c.gradi, c.ritmo, c, [["Suona e canta", volte("prova", c.gradi, K.bpm, t)]], {titolo: "La canzone, come viene", scopo: `«${c.titolo}» così com’è, per sentire dove inciampi.`, testo: K.testo, parole: t.n === 1 ? paroleDi(t) : null, bpm: K.bpm, chiede: "inciampo"});
  if (ruolo === "canzone") return conGiro(t, "canzone", c.gradi, c.ritmo, c, [["Solo le mani", 1], ["Suona e canta", Math.max(1, volte("canzone", c.gradi, K.bpm, t) - 1)]], {titolo: c.titolo, scopo: c.tua ? "Le tue otto battute, suonate e cantate." : "Prima le mani, poi anche la voce.", testo: K.testo, avviso: K.righe && K.righe.includes("a1") && !K.righe.includes("a2") ? null : c.fonte, bpm: K.bpm});
  if (ruolo === "punto"){
    const da = inciampo(), prima = c.righe ? c.righe[0] : c.gradi.slice(0, 4), lento = Math.max(40, K.bpm - 10);
    if (da === "voce") return conGiro(t, "punto", prima, c.ritmo, c, [["Suona e parla", 3], ["Suona e canta", 4]], {titolo: "La voce insieme alle mani", scopo: "Prima le parole parlate, poi cantate.", bpm: lento, libero: true,
      testo: "Suona e di' le parole parlando, a tempo, senza cantarle. Quando le mani vanno da sole, cantale."});
    const [a, b] = /^[^>]+>[^>]+$/.test(da || "") && da.split(">").every(g => leggi(g)) ? da.split(">") : passaggi(c.gradi)[0] || ["I", "V7"];
    return conGiro(t, "punto", [a, b, a, b], "lungo", c, [[`${sigla(a)}–${sigla(b)}`, volte("punto", [a, b, a, b], lento, t)]], {titolo: `Il passaggio ${sigla(a)}–${sigla(b)}`, scopo: "Solo questi due accordi, finché ti viene giusto tre volte di fila.", bpm: lento, libero: true, chiede: "tre", conta: "fermati a tre giuste di fila",
      testo: "Avanti e indietro, lento. Se una nota resta ferma, tieni il dito sul tasto. Tre volte giuste di fila bastano: tocca lo schermo e scegli «Finisci qui»."});
  }
  if (ruolo === "nuovo"){
    const o = {titolo: N.titolo, scopo: N.scopo, testo: N.testo, occhio: N.occhio, parole: paroleDi(t)};
    if (N.tipo === "giro") return conGiro(t, "nuovo", gradiDi(ZERO.canzoni[K.da], N.righe), N.ritmo, null, fasiDi(N.fasi, volte("nuovo", gradiDi(ZERO.canzoni[K.da], N.righe), N.bpm, t)), Object.assign(o, {bpm: N.bpm}));
    return base(t, "nuovo", Object.assign(o, {widget: {tipo: N.tipo, gradi: N.gradi, giri: N.giri, chiede: N.chiede, sequenze: N.sequenze}, fasi: [{rip: minuti("nuovo")}], bozza: N.tipo === "componi" ? t.id : null}));
  }
  if (ruolo === "prepara" && t.prepara) return conGiro(t, "prepara", gradiDi(ZERO.canzoni[K.da], t.prepara.righe), t.prepara.ritmo, null, [["Le due righe", volte("prepara", gradiDi(ZERO.canzoni[K.da], t.prepara.righe), t.prepara.bpm, t)]], {titolo: t.prepara.titolo, scopo: "Le mani da sole, prima della canzone.", testo: t.prepara.testo, bpm: t.prepara.bpm});
  if (ruolo === "inventa") return base(t, "inventa", {titolo: "Inventa", scopo: "Un giro tuo: non si valuta.", testo: t.inventa.testo, widget: {tipo: "inventa"}, bozza: t.id, tavolozza: t.inventa.tavolozza, fasi: [{rip: minuti("inventa")}], chiede: "idea", libero: true});
  return null;
}
/* Un'idea (o la bozza) come giro da suonare al leggio. */
export const giroDaIdea = (b, i, volte) => Object.assign(b, {widget: {tipo: "giro"}, giri: [giro("g", i.gradi, i.ritmo, null)], fasi: [{nome: "Suona e canta", rip: volte, giro: "g"}], bpm: 60});
export const esercizioIdea = k => { const i = idee()[k]; return i ? giroDaIdea({id: "zero-idea", area: "Da zero", ruolo: "idea", titolo: nomeIdea(i), scopo: "Una tua idea.", libero: true}, i, 4) : null; };
export const nomeIdea = i => i.gradi.map(g => (accordo(g, ton()) || {}).sigla || "").join(" ");

/* ---------- La seduta ----------
   L'ordine è fisso; i minuti dicono quanto se ne fa. La prima volta di tutte si sceglie la tonalità. */
const PERCHE = {ton: "una volta sola", prova: "per sentire dove inciampi", punto: "il passaggio di oggi, da solo", nuovo: "la cosa nuova della tappa", prepara: "prepara la canzone", canzone: "suonata e cantata", inventa: "alla fine, qualcosa di tuo"};
export const percheZero = ruolo => PERCHE[ruolo] || "";
export function ordineZero(minuti){
  const t = T[tappaZero() - 1], tua = t.canzone.da === "tua";
  const R = tua ? (minuti <= 10 ? ["nuovo", "canzone"] : ["nuovo", "prova", "punto", "canzone", "inventa"]) : minuti <= 10 ? ["prova", "punto", "inventa"] : ["prova", "punto", ...passiDi(t), "inventa"];
  return [...(tonScelta() ? [] : [PASSO_TON.id]), ...R.map(r => `zero-${t.id}-${r}`)];
}
export { nudo };
