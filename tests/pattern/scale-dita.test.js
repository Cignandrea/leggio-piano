// Prove del motore «scale-dita» contro i riferimenti (diteggiature del quaderno, note da music21).
const test = require("node:test"), assert = require("node:assert/strict");
const D = require("../../pattern/motori/scale-dita.js").calcola, PN = require("../../pattern/nucleo.js"), RIF = require("./scale-dita.rif.json");

test("note, tasti e dita di ogni scala = riferimento", () => {
  for (const t of PN.TONALITA) {
    const r = RIF[t], n = D.note(t);
    assert.deepEqual(n.map((x) => x.nome), r.note, "note di " + r.note[0]);
    assert.deepEqual(n.map((x) => PN.mod(x.midi, 12)), r.pc);
    assert.ok(n[0].midi >= 48 && n[7].midi <= 72, "la scala sta sulla tastiera do3–do5");
    const f = D.finestra(t), bianchi = (a, b) => { let k = 0; for (let m = a; m <= b; m++) if (!PN.nero(m)) k++; return k; };
    assert.ok(!PN.nero(f.da) && !PN.nero(f.a) && f.da < n[0].midi && f.a > n[7].midi && bianchi(f.da, f.a) === 10, "la tastiera mostrata: dieci tasti bianchi, la scala dentro con margine");
    assert.deepEqual(D.dita(t, "d"), r.d, "destra di " + r.note[0]);
    assert.deepEqual(D.dita(t, "s"), r.s, "sinistra di " + r.note[0]);
  }
});
test("il pollice non cade mai su un tasto nero", () => {
  for (const t of PN.TONALITA) {
    assert.deepEqual(RIF[t].pollice_su_nero, [], "riferimento, " + RIF[t].note[0]);
    assert.deepEqual(D.polliciSuNeri(t, "d"), []); assert.deepEqual(D.polliciSuNeri(t, "s"), []);
  }
});
test("passaggi del pollice e stesso dito = confronto nota per nota", () => {
  for (const t of PN.TONALITA) {
    assert.deepEqual(D.pollicePassa(t), RIF[t].pollice_passa);
    assert.deepEqual(D.scavalca(t), RIF[t].scavalca);
    assert.deepEqual(D.stessoDito(t), RIF[t].stesso_dito);
  }
});
test("la riga di lettura", () => {
  const piana = (x) => x.replace(/\*\*/g, "");
  assert.equal(piana(D.lettura(3, "d")), "la maggiore · 3 diesis: fa♯ do♯ sol♯ · destra: il pollice passa su re");
  assert.equal(piana(D.lettura(0, "i")), "do maggiore · nessuna alterazione · insieme: stesso dito su mi e la (3)");
  assert.equal(piana(D.lettura(-2, "d")), "si♭ maggiore · 2 bemolle: si♭ mi♭ · destra: parte col 2, il pollice passa su do e fa");
  for (const t of PN.TONALITA) for (const m of ["d", "s", "i"]) assert.ok(!/undefined|NaN|null/.test(D.lettura(t, m)));
});
