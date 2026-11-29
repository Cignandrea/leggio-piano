// Prove del motore «giri» contro music21: i due giri nelle 12 tonalità (sigle, note, tasti), mani e riga di lettura.
const test = require("node:test"), assert = require("node:assert/strict");
const G = require("../../pattern/motori/giri.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./giri.rif.json");

test("i due giri in ogni tonalità = music21", () => {
  for (const t of PN.TONALITA) for (const g of ["armonico", "pop"]) G.accordi(t, g).forEach((a, i) => {
    const r = RIF[t][g][i], dove = `${g} in ${PN.nomeQ(t)}, accordo ${i + 1}`;
    assert.equal(a.grado, r.grado, dove); assert.equal(a.sigla, r.sigla, dove);
    assert.deepEqual(a.note, r.note, dove);
    assert.deepEqual(a.destra.map((m) => PN.mod(m, 12)), r.pc, dove);
  });
});
test("gli esempi del quaderno", () => {
  const sigle = (t, g) => G.accordi(t, g).map((a) => a.sigla).join(" ");
  assert.equal(sigle(0, "armonico"), "C Am Dm G"); assert.equal(sigle(0, "pop"), "C G Am F");
  assert.equal(sigle(3, "armonico"), "A F♯m Bm E"); assert.equal(sigle(3, "pop"), "A E F♯m D");
  assert.equal(sigle(4, "armonico"), "E C♯m F♯m B"); assert.equal(sigle(4, "pop"), "E B C♯m A");
});
test("le mani: la sinistra suona la fondamentale un'ottava sotto, tutto sta sulla tastiera", () => {
  for (const t of PN.TONALITA) for (const g of ["armonico", "pop"]) for (const a of G.accordi(t, g)) {
    assert.equal(a.sinistra, a.destra[0] - 12);
    assert.ok(a.sinistra >= G.TAST.da && a.destra[2] <= G.TAST.a, "sulla tastiera");
    assert.ok(a.destra[0] < a.destra[1] && a.destra[1] < a.destra[2], "posizione fondamentale");
  }
});
test("la riga di lettura", () => {
  assert.equal(G.lettura(3, "armonico").replace(/\*\*/g, "").replace(/\u00a0/g, " "), "giro armonico in la: A – F♯m – Bm – E · gradi I VI II V");
  assert.equal(G.lettura(-2, "pop").replace(/\*\*/g, "").replace(/\u00a0/g, " "), "giro pop in si♭: B♭ – F – Gm – E♭ · gradi I V VI IV");
  const tutte = new Set(PN.TONALITA.map((t) => G.lettura(t, "armonico")));
  assert.equal(tutte.size, 12);
});
