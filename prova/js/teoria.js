/* teoria.js — note, accordi, scale e gradi: funzioni pure, senza stato né pagina.
   Portate senza cambiamenti dal Leggio 2.9.3 (accordi e ortografia verificati con music21). */
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const pc = m => ((m % 12) + 12) % 12;
export const isBlack = m => [1,3,6,8,10].includes(pc(m));
export const WI = [0,0,1,1,2,3,3,4,4,5,5,6];
export const wi = m => Math.floor(m / 12) * 7 + WI[pc(m)];
export const fromWi = i => Math.floor(i / 7) * 12 + [0,2,4,5,7,9,11][((i % 7) + 7) % 7];
export const wUp = (m, n) => fromWi(wi(m) + n);
export const NAT = {C:0,D:2,E:4,F:5,G:7,A:9,B:11}, IT = {C:"do",D:"re",E:"mi",F:"fa",G:"sol",A:"la",B:"si"}, LET = ["C","D","E","F","G","A","B"];
export const SHARP = ["do","do♯","re","re♯","mi","fa","fa♯","sol","sol♯","la","la♯","si"];
export const nomeDi = m => SHARP[pc(m)];
export const nomeLungo = m => m === 60 ? "do centrale" : nomeDi(m);
export function midiOf(s){ const r = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!r) return 60; return (+r[3] + 1) * 12 + NAT[r[1]] + (r[2] === "#" ? 1 : r[2] === "b" ? -1 : 0); }
export const QUAL = [
  ["m7b5", [[0,0],[3,2],[6,4],[10,6]], "semidiminuito"], ["dim7", [[0,0],[3,2],[6,4],[9,6]], "diminuito settima"],
  ["maj7", [[0,0],[4,2],[7,4],[11,6]], "settima maggiore"], ["m7", [[0,0],[3,2],[7,4],[10,6]], "minore settima"],
  ["m6", [[0,0],[3,2],[7,4],[9,5]], "minore sesta"], ["add9", [[0,0],[4,2],[7,4],[14,1]], "add9"],
  ["sus4", [[0,0],[5,3],[7,4]], "sus4"], ["sus2", [[0,0],[2,1],[7,4]], "sus2"],
  ["dim", [[0,0],[3,2],[6,4]], "diminuito"], ["aug", [[0,0],[4,2],[8,4]], "aumentato"],
  ["7", [[0,0],[4,2],[7,4],[10,6]], "settima"], ["6", [[0,0],[4,2],[7,4],[9,5]], "sesta"],
  ["m", [[0,0],[3,2],[7,4]], "minore"], ["", [[0,0],[4,2],[7,4]], "maggiore"]
];
export const ALIAS = {"°":"dim", "o":"dim", "+":"aug", "min":"m", "-":"m", "M7":"maj7", "ø":"m7b5"};
export function spellNote(letterIdx, p){ const L = LET[((letterIdx % 7) + 7) % 7]; let a = (p - NAT[L] + 12) % 12; if (a > 6) a -= 12; const acc = a > 0 ? "♯".repeat(a) : a < 0 ? "♭".repeat(-a) : ""; return {L, a, it: IT[L] + acc, en: L + acc}; }
export function parseChord(sym){
  const r = /^([A-G])([#b♯♭]?)([^/]*)(?:\/([A-G])([#b♯♭]?))?$/.exec(String(sym).trim()); if (!r) return null;
  const acc = x => x === "#" || x === "♯" ? 1 : x === "b" || x === "♭" ? -1 : 0;
  let q = r[3]; if (ALIAS[q] != null) q = ALIAS[q];
  const Q = QUAL.find(x => x[0] === q); if (!Q) return null;
  const li = LET.indexOf(r[1]), rootPc = pc(NAT[r[1]] + acc(r[2]));
  const tones = Q[1].map(([st, step]) => Object.assign({st}, spellNote(li + step, pc(rootPc + st))));
  const bass = r[4] ? spellNote(LET.indexOf(r[4]), pc(NAT[r[4]] + acc(r[5]))) : null;
  const rootM = 60 + rootPc, three = Q[1].length === 3;
  const rh = tones.map((t, i) => ({m: rootM + t.st, nome: t.it, f: three ? [1,3,5][i] : [1,2,3,5][i], h:"r"}));
  const bp = bass ? pc(NAT[bass.L] + bass.a) : rootPc;
  const lh = {m: 48 + bp, nome: (bass || tones[0]).it, f: 5, h:"l"};
  const bassN = bass ? [{m: 48 + bp, nome: bass.it, f: "", h:"l"}]
    : [{m: 48 + rootPc, nome: tones[0].it, f: 5, h:"l"}, {m: 55 + rootPc, nome: spellNote(li + 4, pc(rootPc + 7)).it, f: "", h:"l"}, {m: 60 + rootPc, nome: tones[0].it, f: 1, h:"l"}];
  const disp = tones[0].en + (q === "dim" ? "°" : q === "aug" ? "+" : q) + (bass ? "/" + bass.en : "");
  return {sym, disp, nome: tones[0].it + " " + Q[2] + (bass ? ", basso " + bass.it : ""), q, rootPc, rh, lh, bass: bassN, slash: !!bass, pcs: rh.map(n => pc(n.m)).concat([bp])};
}
export const ROMAN = ["I","II","III","IV","V","VI","VII"];
export function keyInfo(ton){
  const minor = /m$/.test(ton), k = parseChord(ton) || {rootPc:0}, t = k.rootPc;
  const steps = minor ? [0,2,3,5,7,8,10] : [0,2,4,5,7,9,11];
  const scale = new Set(steps.map(x => pc(t + x))); if (minor) scale.add(pc(t + 11));
  return {t, minor, steps, scale, nome: spellNote(LET.indexOf(ton[0]), t).it + (minor ? " minore" : " maggiore")};
}
export function grado(c, K){
  const d = pc(c.rootPc - K.t); let i = K.steps.indexOf(d); if (i < 0 && K.minor && d === 11) i = 6;
  if (i < 0) return "";
  let r = ROMAN[i]; if (/^(m|m7|m6|dim|m7b5|dim7)$/.test(c.q)) r = r.toLowerCase();
  if (c.q === "dim") r += "°"; else if (c.q === "m7b5") r += "ø"; else if (/7/.test(c.q)) r += "7";
  return r;
}
export const inScale = (c, K) => c.pcs.every(p => K.scale.has(p));
export function scala(ton){
  const L = ton[0], acc = ton[1] === "#" ? 1 : ton[1] === "b" ? -1 : 0, li = LET.indexOf(L), base = 60 + pc(NAT[L] + acc);
  return [0,2,4,5,7,9,11].map((s, i) => { const letter = LET[(li + i) % 7], m = base + s; let a = (pc(m) - NAT[letter] + 12) % 12; if (a > 6) a -= 12; return {m, nome: IT[letter] + (a > 0 ? "♯".repeat(a) : a < 0 ? "♭".repeat(-a) : "")}; });
}
export const tonNome = ton => scala(ton)[0].nome + " maggiore";

/* ---------- Tutte le scale (widget «scale») ----------
   Le note vengono da scala(); le dita di un'ottava stanno nell'esercizio (esercizi.json: sono quelle delle lezioni,
   le stesse della tavola «scale-dita» di Pattern: lo controlla tests/scale_dati.py). Su due ottave i pollici cadono
   sugli stessi gradi: cambia solo il dito degli estremi. */
export const SC_TON = ["C","G","D","A","E","B","F","Bb","Eb","Ab","Db","Gb"];
export const scOk = x => typeof x === "string" && /^[1-5](-[1-5]){7}$/.test(x);
export function scDita(str, mano, ott){
  const f = String(str).split("-").map(Number);
  if (ott === 1) return f;
  const th = []; for (let d = 0; d < 7; d++) if (f[d] === 1 || (d === 0 && f[7] === 1)) th.push(d);
  const cyc = d => { for (let k = 0; k < 7; k++){ const e = mano === "r" ? (d - k + 7) % 7 : (d + k) % 7; if (th.includes(e)) return k + 1; } return f[d]; };
  const N = 7 * ott + 1, out = Array.from({length:N}, (_, i) => cyc(i % 7));
  const primo = f.indexOf(1), ultimo = f.lastIndexOf(1);
  for (let i = 0; i < primo; i++) out[i] = f[i];
  for (let j = ultimo + 1; j < 8; j++) out[7 * (ott - 1) + j] = f[j];
  return out;
}
export const SC_DIESIS = ["fa","do","sol","re","la","mi","si"];
export function scArmatura(ton){
  const alt = scala(ton).map(n => n.nome).filter(x => /[♯♭]/.test(x)); if (!alt.length) return "nessuna alterazione";
  const bem = alt[0].includes("♭"), ord = bem ? SC_DIESIS.slice().reverse() : SC_DIESIS, nudo = x => x.replace(/[♯♭]/g, "");
  alt.sort((x, y) => ord.indexOf(nudo(x)) - ord.indexOf(nudo(y)));
  return `${alt.length} ${bem ? "bemolle" : "diesis"}: ${alt.join(" ")}`;
}
export function triade(ton, i){ const s = scala(ton), ext = s.concat(s.map(x => ({m:x.m + 12, nome:x.nome}))); return [ext[i], ext[i+2], ext[i+4]]; }
export const GR_NOMI = ["tonica","sopratonica","modale","sottodominante","dominante","sopradominante","sensibile"];
export const GR_TIPI = ["maggiore","minore","minore","maggiore","maggiore","minore","diminuito"];
export const ROM = ["I","II","III","IV","V","VI","VII"], ORD = ["primo","secondo","terzo","quarto","quinto","sesto","settimo"];
export const clone = x => JSON.parse(JSON.stringify(x));
