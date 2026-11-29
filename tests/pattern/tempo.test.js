// Prove del motore «tempo» contro music21: durata del battito e delle note per ogni divisione e velocità, note per battuta, sillabe.
const test = require("node:test"), assert = require("node:assert/strict");
const T = require("../../pattern/motori/tempo.js").calcola, RIF = require("./tempo.rif.json");
const DIV = T.DIVISIONI.map((d) => d.v);

test("durate = music21, per ogni velocità e divisione", () => {
  assert.deepEqual(T.VELOCITA.map(String), Object.keys(RIF.bpm));
  for (const b of T.VELOCITA) {
    const r = RIF.bpm[b];
    assert.ok(Math.abs(T.battito(b) - r.battito) < 1e-12, `battito a ${b}`);
    assert.equal(T.secondi(T.battito(b)), r.testo_battito, `scritta del battito a ${b}`);
    for (const v of DIV) {
      assert.ok(Math.abs(T.nota(b, v) - r.note[v]) < 1e-12, `${v} a ${b}`);
      assert.equal(T.secondi(T.nota(b, v)), r.testo_note[v], `scritta di ${v} a ${b}`);
    }
  }
});
test("note per battuta e sillabe", () => {
  assert.equal(T.BATTITI, RIF.battiti);
  for (const v of DIV) { assert.equal(T.perBattuta(v), RIF.per_battuta[v], v); assert.deepEqual(T.sillabe(v), RIF.sillabe[v], v); }
});
test("la riga di lettura", () => {
  const piana = (x) => x.replace(/\*\*/g, "").replace(/ /g, " ");
  assert.equal(piana(T.lettura(60, "crome")), "a 60 un battito dura 1 secondo · in crome: 2 note per battito, 0,5 s l'una · 8 in una battuta");
  assert.equal(piana(T.lettura(80, "semiminime")), "a 80 un battito dura 0,75 s · in semiminime: 1 nota per battito, lunga quanto il battito · 4 in una battuta");
  assert.equal(piana(T.lettura(70, "terzine")), "a 70 un battito dura 0,86 s · in terzine: 3 note per battito, 0,29 s l'una · 12 in una battuta");
  for (const b of T.VELOCITA) assert.equal(new Set(DIV.map((v) => T.lettura(b, v))).size, 4);
});
test("sillabe: solo numero, «e» sul mezzo battito e «·»", () => {
  assert.deepEqual(T.sillabe("terzine")[0], ["1", "·", "·"]);
  assert.deepEqual(T.sillabe("semicrome")[1], ["2", "·", "e", "·"]);
  for (const v of DIV) for (const b of T.sillabe(v)) assert.ok(b.slice(1).every((x) => x === "e" || x === "·"), v);
});
