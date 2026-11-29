// Prove del motore «rivolto-vicino» contro una ricerca esaustiva indipendente (python) e music21:
// la posizione scelta muove la mano il meno possibile, le note che restano sono quelle comuni, i nomi sono giusti.
const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../../pattern/motori/rivolto-vicino.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./rivolto-vicino.rif.json");

test("ogni passaggio, da ogni posizione, nelle 12 tonalità: movimento minimo = ricerca esaustiva", () => {
  for (const t of PN.TONALITA) {
    const r = RIF[t];
    for (const p of r.passi) for (let g = 0; g < 7; g++) {
      const v = R.vicina(t, p.da, g), q = `${PN.nomeQ(t)} maggiore, da ${p.da} a ${r.accordi[g].note.join("-")}`;
      assert.equal(v.mov, p.min[g], q + ": movimento totale");
      assert.equal(R.movimento(p.da, v.midi), v.mov);
      assert.deepEqual(v.midi.map((m) => PN.mod(m, 12)).sort((a, b) => a - b), [...r.accordi[g].pc].sort((a, b) => a - b), q + ": note dell'accordo");
      assert.ok(v.midi[0] < v.midi[1] && v.midi[1] < v.midi[2] && v.midi[2] - v.midi[0] < 12 && v.midi[0] >= 48 && v.midi[2] <= 72, q + ": posizione stretta sulla tastiera");
      // le note che restano ferme sono proprio quelle comuni ai due accordi
      const s = R.passo(t, p.g, p.da, g);
      assert.deepEqual(s.restano.map((x) => PN.mod(x.midi, 12)).sort((a, b) => a - b), r.comuni[p.g][g], q + ": note comuni");
      assert.equal(s.restano.length + s.vanno.length, 3);
      assert.equal(s.vanno.reduce((a, x) => a + Math.abs(x.passi), 0), p.min[g], q + ": le frecce sommano il movimento minimo");
    }
  }
});
test("i nomi delle note = music21", () => {
  for (const t of PN.TONALITA) for (let g = 0; g < 7; g++) {
    const a = RIF[t].accordi[g];
    a.pc.forEach((pc, i) => assert.equal(R.nome(t, g, 60 + PN.mod(pc - 60, 12)), a.note[i]));
    assert.deepEqual(R.posizioni(t, g).length > 0, true);
  }
});
test("la riga di lettura", () => {
  const piana = (x) => x.replace(/\*\*/g, ""), i = R.inizio(0).midi;
  assert.equal(piana(R.lettura(0, 0, i, 5)), "da do maggiore (do – mi – sol) a la minore: restano do e mi, sol sale a la · la minore in primo rivolto");
  assert.equal(piana(R.lettura(0, 0, i, 4)), "da do maggiore (do – mi – sol) a sol maggiore: resta sol, do scende a si e mi scende a re · sol maggiore in primo rivolto");
  for (const t of PN.TONALITA) { let m = R.inizio(t).midi, g0 = 0; for (const g of [5, 1, 4, 0, 3, 6, 2]) { assert.ok(!/undefined|NaN|null/.test(R.lettura(t, g0, m, g))); m = R.vicina(t, m, g).midi; g0 = g; } }
});
