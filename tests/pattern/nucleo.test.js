// Prove del nucleo di Pattern contro i valori di riferimento calcolati con music21 (tests/pattern/nucleo.rif.py).
// Uso: node --test tests/pattern/
const test = require("node:test"), assert = require("node:assert/strict");
const PN = require("../../pattern/nucleo.js"), RIF = require("./nucleo.rif.json");

test("le dodici tonalità dei pulsanti: scala, armatura, relativa = music21", () => {
  assert.deepEqual(Object.keys(RIF.tonalita).map(Number).sort((a, b) => a - b), [...PN.TONALITA].sort((a, b) => a - b));
  for (const t of PN.TONALITA) {
    const r = RIF.tonalita[t];
    assert.equal(PN.nomeQ(t), r.tonica);
    const sc = PN.scalaMidi(t, 48);
    assert.deepEqual(sc.map((n) => n.nome), r.scala, "nomi della scala di " + r.tonica);
    assert.deepEqual(sc.map((n) => PN.mod(n.midi, 12)), r.pc, "tasti della scala di " + r.tonica);
    assert.deepEqual(sc.map((n) => n.nero), r.nero, "tasti neri della scala di " + r.tonica);
    assert.ok(sc.every((n, i) => i === 0 || n.midi > sc[i - 1].midi) && sc[7].midi - sc[0].midi === 12, "la scala sale e chiude all'ottava");
    const a = PN.armatura(t);
    assert.deepEqual(a.note.map(PN.nomeQ), r.armatura, "armatura di " + r.tonica);
    assert.equal(a.n, r.n); assert.equal(a.segno, r.segno);
    assert.equal(PN.nomeQ(PN.relativaQ(t)), r.relativa, "relativa di " + r.tonica);
    assert.equal(PN.abcTonalita(t), RIF.abc[t]);
  }
});
test("i sette accordi di ogni tonalità = numeri romani di music21", () => {
  for (const t of PN.TONALITA) RIF.tonalita[t].gradi.forEach((g, i) => {
    const a = PN.triade(t, i);
    assert.equal(a.tipo, g.tipo); assert.equal(a.sigla, g.sigla); assert.deepEqual(a.note, g.note);
    const m = PN.triadeMidi(t, i, 53);
    assert.deepEqual(m.map((x) => PN.mod(x, 12)), g.pc, "tasti dell'accordo " + g.sigla);
    assert.ok(m[0] >= 53 && m[0] < 65 && m[1] > m[0] && m[2] > m[1], "posizione fondamentale, dal fa3 in su");
  });
});
test("il circolo sale di quinta in quinta = intervalli di music21", () => {
  assert.deepEqual(PN.CIRCOLO.map(PN.pcQ), RIF.giro_quinte_pc);
  assert.deepEqual([...PN.CIRCOLO].sort((a, b) => a - b), [...PN.TONALITA].sort((a, b) => a - b), "stesse dodici tonalità dei pulsanti");
});
test("nomi giusti per tonalità: mai un diesis in una tonalità coi bemolle", () => {
  assert.equal(PN.nomeMidiIn(3, 61), "do♯");    // la maggiore
  assert.equal(PN.nomeMidiIn(-5, 66), "sol♭");  // re♭ maggiore: il tasto del fa♯ si chiama sol♭
  for (const t of PN.TONALITA) for (let m = 60; m < 72; m++) {
    const n = PN.nomeMidiIn(t, m);
    if (t < 0) assert.ok(!n.includes("♯"), `${PN.nomeQ(t)}: ${n}`);
    if (t > 0) assert.ok(!n.includes("♭"), `${PN.nomeQ(t)}: ${n}`);
  }
  assert.deepEqual(PN.PASSI_MAGGIORE, ["T", "T", "S", "T", "T", "T", "S"]);
  assert.equal(PN.fraseArmatura(3), "3 diesis: fa♯ do♯ sol♯"); assert.equal(PN.fraseArmatura(0), "nessuna alterazione");
  assert.equal(PN.nomeMidi(60), "do4"); assert.ok(Math.abs(PN.freqMidi(69) - 440) < 1e-9);
});
test("note scritte in ABC: l'alterazione solo se l'armatura non la dà", () => {
  assert.equal(PN.abcNota(6, 4, 3), "F");    // fa♯ in la maggiore: già in armatura
  assert.equal(PN.abcNota(0, 4, 3), "=C");   // do naturale in la maggiore
  assert.equal(PN.abcNota(-2, 3, 0), "_B,"); // si♭3 in do maggiore
  assert.equal(PN.abcNota(0, 5, 0), "c"); assert.equal(PN.abcNota(0, 6, 0), "c'");
});
