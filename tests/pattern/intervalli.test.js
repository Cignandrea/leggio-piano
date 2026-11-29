// Prove del motore «intervalli» contro music21: nome, semitoni, nota d'arrivo col nome giusto, rivolto.
const test = require("node:test"), assert = require("node:assert/strict");
const I = require("../../pattern/motori/intervalli.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./intervalli.rif.json");

test("12 intervalli da ognuna delle 7 note bianche = music21", () => {
  assert.equal(Object.keys(RIF).length, I.PARTENZE.length * I.INTERVALLI.length);
  for (const da of I.PARTENZE) for (const x of I.INTERVALLI) {
    const r = RIF[`${da}|${x.v}`], m = I.midi(da, x.v), q = `${x.nome} da ${r.da}`;
    assert.equal(PN.nomeQ(da), r.da);
    assert.equal(x.nome, r.nome, q);
    assert.equal(x.s, r.semitoni, q + ": semitoni");
    assert.equal(m.a - m.da, r.semitoni, q + ": tasti");
    assert.equal(PN.nomeQ(I.arrivoQ(da, x.v)), r.arrivo, q + ": nome dell'arrivo");
    assert.deepEqual([PN.mod(m.da, 12), PN.mod(m.a, 12)], r.pc, q + ": tasti");
    assert.equal(I.rivolto(x.v).nome, r.rivolto, q + ": rivolto");
    assert.equal(I.rivolto(x.v).s, r.semitoni_rivolto, q + ": semitoni del rivolto");
    assert.equal(x.s + I.rivolto(x.v).s, 12, "intervallo + rivolto = un'ottava");
    assert.ok(m.da >= 48 && m.ottava <= 72);
  }
});
test("i casi da manuale e la riga di lettura", () => {
  assert.equal(PN.nomeQ(I.arrivoQ(2, "3M")), "fa♯");
  assert.equal(PN.nomeQ(I.arrivoQ(-1, "4")), "si♭");
  assert.equal(PN.nomeQ(I.arrivoQ(-1, "T")), "si");
  assert.equal(PN.nomeQ(I.arrivoQ(5, "T")), "fa", "da si il tritono si scrive si – fa (quinta diminuita), non si – mi♯");
  assert.deepEqual([1, 2, 3, 4, 5, 12].map(I.toni), ["1 semitono", "1 tono", "1 tono e ½", "2 toni", "2 toni e ½", "6 toni"]);
  const piana = (x) => x.replace(/\*\*/g, "");
  assert.equal(piana(I.lettura(0, "3M")), "terza maggiore da do: do – mi · 2 toni · il suo rivolto è la sesta minore (mi – do)");
  assert.equal(piana(I.lettura(-1, "T")), "tritono da fa: fa – si · 3 toni · il suo rivolto è ancora un tritono (si – fa)");
  for (const da of I.PARTENZE) for (const x of I.INTERVALLI) assert.ok(!/undefined|NaN|null/.test(I.lettura(da, x.v)));
});
