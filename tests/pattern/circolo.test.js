// Prove del motore «circolo» contro music21: vicine (una quinta sotto e una sopra), alterazioni, relativa, tasti.
const test = require("node:test"), assert = require("node:assert/strict");
const C = require("../../pattern/motori/circolo.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./circolo.rif.json");

test("vicine, alterazioni, relativa e tasti di ogni tonalità = music21", () => {
  for (const t of C.C) {
    const r = RIF[t];
    assert.deepEqual(C.vicine(t), r.vicine, "vicine di " + r.tonica);
    assert.equal(PN.armatura(t).n, r.conta);
    assert.deepEqual(PN.armatura(t).note.map(PN.nomeQ), r.alterazioni);
    assert.equal(PN.nomeQ(PN.relativaQ(t)), r.relativa);
    assert.deepEqual(C.tasti(t).map((x) => x.midi).sort((a, b) => a - b).map((m) => m % 12), r.scala_pc, "tasti di " + r.tonica);
    assert.ok(C.tasti(t).every((x) => x.midi >= 60 && x.midi <= 71));
    assert.equal(C.tasti(t).filter((x) => x.tonica).length, 1);
  }
});
test("gli spicchi: uno scelto, due vicini, dodici in tutto", () => {
  for (const t of C.C) {
    const s = C.spicchi(t);
    assert.equal(s.length, 12);
    assert.deepEqual(s.filter((x) => x.stato === "scelto").map((x) => x.id), [t]);
    assert.deepEqual(s.filter((x) => x.stato === "vicino").map((x) => x.id).sort(), [...C.vicine(t)].sort());
  }
  assert.equal(C.lettura(3).replace(/\*\*/g, ""), "la maggiore · 3 diesis: fa♯ do♯ sol♯ · relativa: fa♯ minore · vicine: re e mi maggiore");
});
