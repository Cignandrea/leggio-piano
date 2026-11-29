// Prove del motore «accordi-tonalita» contro music21 (numeri romani) e le famiglie dichiarate.
const test = require("node:test"), assert = require("node:assert/strict");
const A = require("../../pattern/motori/accordi-tonalita.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./accordi-tonalita.rif.json");

test("i sette accordi di ogni tonalità = music21", () => {
  for (const t of PN.TONALITA) A.accordi(t).forEach((a, i) => {
    const r = RIF[t][i];
    assert.deepEqual(a.note, r.note); assert.equal(a.nomeTipo, r.nomeTipo); assert.equal(a.famiglia, r.famiglia);
    assert.deepEqual(a.midi.map((m) => m % 12), r.pc);
    assert.ok(a.midi[0] >= 48 && a.midi[2] <= 72, "l'accordo sta sulla tastiera do3–do5");
  });
});
test("la riga di lettura", () => {
  assert.equal(A.lettura(3, 4).replace(/\*\*/g, ""), "V di la maggiore: mi – sol♯ – si · maggiore · famiglia di dominante");
  assert.deepEqual(A.accordi(3).map((a) => a.sigla), ["A", "Bm", "C♯m", "D", "E", "F♯m", "G♯°"]);
});
