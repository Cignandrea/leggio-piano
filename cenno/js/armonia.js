/* armonia.js — gli accordi per grado, nella tonalità in cui canti: note, rivolto più vicino, dita, basso.
   Funzioni pure. Serve al modo «Da zero»: la canzone è scritta in gradi («I», «vi», «V7», «V/3», «vi:2» per due battiti) e qui
   diventa un giro nella forma che il motore già conosce (quella di parseChord in teoria.js).

   La destra suona sempre tre note vicine, ogni accordo sempre nello stesso posto. Nel V7 le tre note sono
   terza, quinta e settima: la fondamentale la mette la sinistra, così l'accordo c'è tutto e la mano non deve prenderne quattro.
   La sinistra suona una nota sola: la fondamentale, o quella scritta dopo la barra (V/3: la terza dell'accordo). */
import { parseChord, scala, pc, wi } from "./teoria.js";

const G = {I: [0, ""], ii: [1, "m"], iii: [2, "m"], IV: [3, ""], V: [4, ""], V7: [4, "7"], vi: [5, "m"]};
export const GRADI = Object.keys(G);
/* I semitoni della scala che si leggono col nome giusto: le lettere le decide scala(ton). */
const CHIAVE = {do: "C", re: "D", mi: "E", fa: "F", sol: "G", la: "A", si: "B"};
const sigla = nome => { const r = /^([a-z]+)([♯♭]*)$/.exec(nome); return CHIAVE[r[1]] + r[2].replace(/♯/g, "#").replace(/♭/g, "b"); };

/* Senza «:n» un accordo dura una battuta: quattro battiti, o quanti ne ha la canzone (tempo). */
export function leggi(voce, tempo = 4){
  const r = /^([iIvV]+7?)(?:\/([35]))?(?::([1-8]))?$/.exec(String(voce).trim());
  if (!r || !G[r[1]] || (r[1] === "V7" && r[2])) return null;
  return {grado: r[1], basso: r[2] ? +r[2] : 1, battiti: r[3] ? +r[3] : tempo};
}
/* L'accordo di un grado: nome, note per la destra (classi, senza ottava) e nota del basso. */
export function accordo(voce, ton){
  const v = leggi(voce); if (!v) return null;
  const [i, q] = G[v.grado], rad = sigla(scala(ton)[i].nome), base = parseChord(rad + q); if (!base) return null;
  const T = base.rh, destra = q === "7" ? T.slice(1, 4) : T.slice(0, 3), b = T[v.basso === 3 ? 1 : v.basso === 5 ? 2 : 0];
  return {...v, base, destra: destra.map(n => ({pc: pc(n.m), nome: n.nome})), sin: {pc: pc(b.m), nome: b.nome}, sigla: base.disp + (v.basso > 1 ? "/" + sigla(b.nome).replace("#", "♯").replace(/b$/, "♭") : "")};
}

/* ---------- La destra: il rivolto più vicino ---------- */
const LO = 55, HI = 77, CENTRO = 65; // dal sol sotto il do centrale al fa due ottave sopra
/* Tutte le posizioni strette di tre note dentro LO–HI. */
function posizioni(note){
  const out = [];
  for (let m = LO; m <= HI; m++){
    const i = note.findIndex(n => n.pc === pc(m)); if (i < 0) continue;
    const v = [{m, nome: note[i].nome}];
    for (let k = 1; k < note.length; k++){ const n = note[(i + k) % note.length]; let x = v[k - 1].m + 1; while (pc(x) !== n.pc) x++; v.push({m: x, nome: n.nome}); }
    if (v[v.length - 1].m <= HI) out.push(v);
  }
  return out;
}
export const passi = (a, b) => a.reduce((t, n, i) => t + Math.abs(n.m - b[i].m), 0);
const lontano = v => Math.abs((v[0].m + v[2].m) / 2 - CENTRO);
/* Dita della destra: in stato fondamentale e nel secondo rivolto 1-3-5, nel primo rivolto 1-2-5 (la quarta sta in alto). */
export const dita = v => v[2].m - v[1].m >= 5 ? [1, 2, 5] : [1, 3, 5];
/* ---------- Un posto solo per accordo ----------
   In una tonalità ogni grado ha una posizione sola per la destra e un tasto solo per la sinistra, in tutte le canzoni e in ciò che
   inventi: sette forme da imparare, non una per ogni passaggio. Si provano le combinazioni e si tiene quella in cui la mano si
   muove meno sul giro che la canzone fa davvero (MODELLO), restando vicino al centro. */
const MODELLO = "I vi ii V7 IV V I V vi ii V7 IV V7 I iii IV V7 I iii IV V7 I V vi IV I V IV I vi ii V7 I".split(" ");
const MODELLO_BASSO = "I V/3 vi V7 I V/3 vi V7 I V/3 vi ii V7 IV V I V vi ii V7 IV V7 I iii IV I/3 ii V7 I".split(" ");
const TIRA = 1.2;
function unPosto(accordi, chiave, posti, distanza, tira){
  const K = [...new Set(accordi.map(chiave))], seq = accordi.map(a => K.indexOf(chiave(a))), W = {};
  const P = K.map(k => posti(accordi.find(a => chiave(a) === k))), volte = K.map((_, i) => seq.filter(x => x === i).length);
  for (let i = 1; i < seq.length; i++) if (seq[i] !== seq[i - 1]){ const k = Math.min(seq[i], seq[i - 1]) + "," + Math.max(seq[i], seq[i - 1]); W[k] = (W[k] || 0) + 1; }
  let meglio = null, minimo = Infinity; const ora = [];
  const prova = (i, costo) => {
    if (costo >= minimo - 1e-9) return;
    if (i === K.length){ minimo = costo; meglio = ora.slice(); return; }
    for (const v of P[i]){
      let c = costo + volte[i] * tira(v);
      for (let j = 0; j < i; j++) c += (W[j + "," + i] || 0) * distanza(ora[j], v);
      ora[i] = v; prova(i + 1, c);
    }
  };
  prova(0, 0); return new Map(K.map((k, i) => [k, meglio[i]]));
}
const chiaveD = a => a.destra.map(n => n.pc).join(), chiaveS = a => String(a.sin.pc);
const BLO = 36, BHI = 54; // dal do grave al fa♯ sotto il do centrale
/* Due note vicine di scala non si suonano a un'ottava di distanza: il basso che cammina deve camminare. */
const salto = (x, y) => { const d = Math.abs(x.m - y.m); return d + (d > 2 && [1, 2, 10, 11].includes(d % 12) ? 40 : 0); };
const POSTI = new Map();
export function posti(ton){
  if (POSTI.has(ton)) return POSTI.get(ton);
  const p = {
    destra: unPosto(MODELLO.map(g => accordo(g, ton)), chiaveD, a => posizioni(a.destra), passi, v => TIRA * Math.max(0, lontano(v) - 1.5)),
    basso: unPosto(MODELLO_BASSO.map(g => accordo(g, ton)), chiaveS, a => { const C = []; for (let m = BLO; m <= BHI; m++) if (pc(m) === a.sin.pc) C.push({m, nome: a.sin.nome}); return C; }, salto, x => .2 * Math.abs(x.m - 46)),
  };
  POSTI.set(ton, p); return p;
}

/* ---------- Il giro, come lo vuole il motore ---------- */
const MEMO = new Map();
export function giroIn(gradi, ton, tempo = 4){
  const k = ton + "|" + tempo + "|" + gradi.join(" "); if (MEMO.has(k)) return MEMO.get(k);
  const ko = gradi.find(g => !leggi(g)); if (ko || !TONALITA.includes(ton)) throw new Error(`accordo o tonalità che non conosco: ${ko || ton}`);
  const P = posti(ton);
  const out = gradi.map(g => {
    const a = accordo(g, ton), v = P.destra.get(chiaveD(a)), s0 = P.basso.get(chiaveS(a)), d = dita(v);
    const rh = v.map((n, j) => ({m: n.m, nome: n.nome, f: d[j], h: "r"})), lh = {m: s0.m, nome: a.sin.nome, f: "", h: "l"};
    return {...a.base, disp: a.sigla, nome: a.base.nome + (a.basso > 1 ? ", basso " + a.sin.nome : ""), grado: a.grado + (a.basso > 1 ? "/" + a.basso : ""), rh, lh, bass: [lh], slash: false, pcs: [...new Set([...rh.map(n => pc(n.m)), pc(lh.m)])], beats: leggi(g, tempo).battiti};
  });
  MEMO.set(k, out); return out;
}
/* Quante dita si muovono fra due accordi vicini, e quali note restano: serve alle frasi («si muove un dito solo»). */
export const restano = (a, b) => a.rh.filter(n => b.rh.some(x => x.m === n.m)).map(n => n.nome);
/* I passaggi di una canzone, senza ripetizioni: sono i punti in cui si può inciampare. */
export function passaggi(gradi){
  const out = [], visti = new Set();
  for (let i = 1; i < gradi.length; i++){ const a = nudo(gradi[i - 1]), b = nudo(gradi[i]), k = a + ">" + b; if (a !== b && !visti.has(k)){ visti.add(k); out.push([a, b]); } }
  return out;
}
/* Che cosa fa l'accordo i di un giro, con le parole della lezione 7. Chiude: sei a casa, potresti fermarti. Passa: porta da uno
   all'altro. Chiede: resta in sospeso e vuole casa. Riapre: comincia un tratto nuovo. */
export function cheFa(gradi, i){
  const v = leggi(gradi[i]); if (!v) return "";
  if (v.basso > 1) return "passa";
  if (v.grado === "I") return i ? "chiude" : "casa";
  if (v.grado[0] === "V") return "chiede";
  return v.grado === "IV" && !i ? "riapre" : "passa";
}
/* Le stesse parole, spiegate in mezza riga. */
export const VUOL_DIRE = {casa: "qui la canzone riposa", chiude: "sei tornato a casa", passa: "porta avanti", chiede: "vuole tornare a casa", riapre: "comincia un tratto nuovo"};
/* Gli accompagnamenti: per ogni battito, «b» il basso e «a» l'accordo. Un accordo più corto ne prende i primi: due, o tre in una
   canzone che si conta in tre. Se dura un battito solo, basso e accordo insieme. */
export const RITMI = {
  lungo: {nome: "Lungo", dice: "un accordo tenuto per tutta la battuta", colpi: ["ba", "", "", ""]},
  ballata: {nome: "Ballata", dice: "il basso sull’uno, poi tre accordi", colpi: ["b", "a", "a", "a"]},
  passo: {nome: "A passo", dice: "basso e accordo, a turno", colpi: ["b", "a", "b", "a"]},
};
export const colpo = (ritmo, j, battiti) => battiti === 1 ? "ba" : RITMI[ritmo].colpi[j % 4];
export const nudo = g => String(g).replace(/:\d$/, "");
export const TONALITA = ["G", "Ab", "A", "Bb", "B", "C", "Db", "D", "Eb", "E", "F", "Gb"];
