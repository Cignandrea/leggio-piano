// Prove del motore «triadi-rivolti» contro music21: nomi, tasti, rivolto, fondamentale e intervalli di ogni triade.
const test = require("node:test"), assert = require("node:assert/strict");
const T = require("../../pattern/motori/triadi-rivolti.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./triadi-rivolti.rif.json");

test("le 48 triadi (12 tasti × 4 tipi) e i loro rivolti = music21", () => {
  for (let pc = 0; pc < 12; pc++) for (const tipo of T.TIPI) {
    const r = RIF[`${pc}-${tipo}`], q = `${r.radice} ${tipo}`;
    assert.deepEqual(T.note(pc, tipo), r.note, "note di " + q);
    for (const inv of [0, 1, 2]) {
      const rv = r.rivolti[inv], v = T.voci(pc, tipo, inv), m = T.midi(pc, tipo, inv);
      assert.deepEqual(v.map((x) => x.nome), rv.note, `${q}, rivolto ${inv}: note dal basso`);
      assert.deepEqual(m.map((x) => PN.mod(x, 12)), rv.pc, `${q}, rivolto ${inv}: tasti`);
      assert.ok(m[0] < m[1] && m[1] < m[2] && m[2] - m[0] < 12, "posizione stretta, dal basso in su");
      assert.ok(m[0] >= 48 && m[2] <= 72, "sulla tastiera do3–do5");
      assert.equal(rv.rivolto, inv, "music21 riconosce il rivolto");
      assert.equal(v.find((x) => x.k === 0).nome, rv.fondamentale, "la fondamentale (l'anello) è quella di music21");
      const s = T.salti(pc, tipo, inv);
      assert.deepEqual(s.map((x) => x.t), rv.salti, `${q}, rivolto ${inv}: intervalli`);
      assert.deepEqual(s.map((x) => x.a - x.da), rv.semitoni);
    }
  }
});
test("i nomi giusti nei casi da manuale", () => {
  assert.deepEqual(T.note(1, "min"), ["do♯", "mi", "sol♯"]);
  assert.deepEqual(T.note(1, "magg"), ["re♭", "fa", "la♭"]);
  assert.deepEqual(T.note(0, "aum"), ["do", "mi", "sol♯"]);
  assert.equal(T.sigla(0, "magg", 1), "C/E"); assert.equal(T.sigla(9, "min", 2), "Am/E"); assert.equal(T.sigla(11, "dim", 0), "B°");
});
test("la riga di lettura", () => {
  const piana = (x) => x.replace(/\*\*/g, "");
  assert.equal(piana(T.lettura(0, "magg", 1)), "do maggiore, primo rivolto: mi – sol – do · al basso la terza · sigla C/E");
  assert.equal(piana(T.lettura(1, "min", 0)), "do♯ minore, stato fondamentale: do♯ – mi – sol♯ · al basso la fondamentale · sigla C♯m");
  for (let pc = 0; pc < 12; pc++) for (const tipo of T.TIPI) for (const inv of [0, 1, 2]) assert.ok(!/undefined|NaN|null/.test(T.lettura(pc, tipo, inv)));
});
