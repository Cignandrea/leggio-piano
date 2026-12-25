// Prove del motore «forma-canzone» contro music21: ogni sigla scritta nei dati corrisponde al suo grado in la maggiore,
// le note di ogni accordo (E7 = mi sol♯ si re); la struttura dei dati e la riga di lettura.
const test = require("node:test"), assert = require("node:assert/strict");
const F = require("../../pattern/motori/forma-canzone.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./forma-canzone.rif.json");
const P = require(require("node:path").resolve(process.env.LEGGIO_DATI || require("node:path").join(__dirname, "../../cenno/dati"), "pattern.json")).tavole.find((t) => t.id === "forma-canzone").param;

test("la struttura dei dati", () => {
  assert.equal(P.t, RIF.t); assert.ok(PN.TONALITA.includes(P.t));
  assert.ok(P.forma.length >= 2 && P.forma.every((x) => P.sezioni[x]), "ogni lettera della forma ha la sua sezione");
  for (const [nome, S] of Object.entries(P.sezioni)) {
    assert.ok(S.battute.length > 0);
    S.battute.forEach((b, i) => {
      assert.ok(b.length === 1 || b.length === 2, `sezione ${nome}, battuta ${i + 1}: uno o due accordi`);
      b.forEach(([sigla, gr]) => { assert.ok(sigla); assert.ok(F.leggiGrado(gr), `grado «${gr}» leggibile`); });
    });
    for (const e of S.etichette) {
      assert.ok(Number.isInteger(e.da) && Number.isInteger(e.a) && e.da >= 1 && e.da <= e.a && e.a <= S.battute.length, `etichetta «${e.t}» su battute che esistono`);
      assert.ok(e.t && e.t.length <= 30, "etichetta breve");
    }
    // le etichette non si sovrappongono
    const prese = S.etichette.flatMap((e) => PN.intervallo(e.da, e.a));
    assert.equal(new Set(prese).size, prese.length);
  }
});
test("ogni accordo = music21 (sigla scritta, sigla calcolata, note, tasti)", () => {
  for (const nome of Object.keys(P.sezioni)) F.sezione(P, nome).battute.forEach((b, i) => b.accordi.forEach((a, j) => {
    const r = RIF.sezioni[nome][i][j], dove = `sezione ${nome}, battuta ${i + 1}, accordo ${j + 1}`;
    assert.equal(a.scritta, r.sigla, dove + ": la sigla scritta nei dati corrisponde al grado");
    assert.equal(a.sigla, r.sigla, dove);
    assert.deepEqual(a.note, r.note, dove);
    assert.deepEqual(a.destra.map((m) => PN.mod(m, 12)), r.pc, dove);
    assert.equal(a.sinistra, a.destra[0] - 12);
    assert.ok(a.sinistra >= F.TAST.da && a.destra[a.destra.length - 1] <= F.TAST.a, dove + ": sulla tastiera");
  }));
  assert.deepEqual(F.accordo(3, "V7").note, ["mi", "sol♯", "si", "re"]);
});
test("le tre cose da vedere nella sezione A", () => {
  const A = F.sezione(P, "A"), gradi = (da, a) => A.battute.slice(da - 1, a).flatMap((b) => b.accordi.map((x) => x.grado.replace("7", "")));
  const et = (t) => A.etichette.find((e) => e.t.startsWith(t));
  assert.deepEqual(gradi(et("giro").da, et("giro").a), ["I", "VI", "II", "V"]);
  assert.deepEqual(gradi(et("cadenza").da, et("cadenza").a), ["V", "VI"]);
  assert.deepEqual(gradi(et("II – V").da, et("II – V").a), ["II", "V"]);
  assert.equal(A.battute[0].accordi[0].grado, "I", "dopo il II – V si torna al I della prima battuta");
});
test("la riga di lettura", () => {
  const piana = (x) => x.replace(/\*\*/g, "").replace(/\u00a0/g, " ");
  assert.equal(piana(F.lettura(P, 0, 7)), "sezione A, battuta 8: E → F♯m (V → VI) · cadenza d'inganno: dopo il V arriva il VI invece del I");
  assert.equal(piana(F.lettura(P, 2, 3)), "sezione B (musica nuova), battuta 4: C♯m (III)");
  const blocchi = P.forma.map((_, i) => F.lettura(P, i, 0));
  assert.equal(new Set(blocchi).size, P.forma.length, "ogni blocco della forma ha la sua lettura");
});
test("il gesto «Alla tastiera» dice le battute con due accordi", () => {
  const g = require(require("node:path").resolve(process.env.LEGGIO_DATI || require("node:path").join(__dirname, "../../cenno/dati"), "pattern.json")).tavole.find((t) => t.id === "forma-canzone").tastiera, sez = F.sezione(P, "A");
  for (const b of sez.battute.filter((x) => x.accordi.length > 1)) assert.match(g, new RegExp(`battuta ${b.n}\\b`), `il gesto non può dire «quattro battiti l'una» senza la battuta ${b.n}`);
  assert.match(g, /\*\*mi\*\*.*\*\*fa♯\*\*.*\*\*la\*\*/, "battuta 8: dopo mi (V) il fa♯ (VI) invece del la (I)");
});
