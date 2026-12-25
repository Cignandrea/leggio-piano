// Prove del motore «rigo» contro music21: nota e tasto di ogni posizione nelle due chiavi, do centrale, stessa posizione nell'altra chiave.
const test = require("node:test"), assert = require("node:assert/strict");
const R = require("../../pattern/motori/rigo.js").calcola, RIF = require("./rigo.rif.json");
const CHIAVI = ["violino", "basso"], ALTRA = { violino: "basso", basso: "violino" };

test("ogni posizione delle due chiavi: nome, ottava e tasto = music21", () => {
  for (const c of CHIAVI) for (let p = R.P_MIN; p <= R.P_MAX; p++) {
    const r = RIF[c][p], d = R.nota(c, p);
    assert.equal(R.nome(d), r.nome, `${c} ${p}`);
    assert.equal(R.nomeOttava(d), r.nome + r.ottava, `${c} ${p}`);
    assert.equal(R.midi(d), r.midi, `${c} ${p}: tasto`);
  }
});
test("i fatti del §2.3", () => {
  assert.equal(RIF.prima_riga.violino, "mi4"); assert.equal(RIF.prima_riga.basso, "sol2");
  assert.equal(R.nomeOttava(R.nota("violino", 0)), "mi4"); assert.equal(R.nomeOttava(R.nota("basso", 0)), "sol2");
  // do centrale: primo taglio sotto il violino, primo taglio sopra il basso
  assert.deepEqual(RIF.do_centrale, { violino: ["-2"], basso: ["10"] });
  assert.equal(R.midi(R.nota("violino", -2)), 60); assert.equal(R.midi(R.nota("basso", 10)), 60);
  assert.equal(R.posizione(-2), "primo taglio sotto"); assert.equal(R.posizione(10), "primo taglio sopra");
  assert.equal(R.posizione(2), "seconda riga"); assert.equal(R.posizione(7), "quarto spazio");
});
test("stessa posizione, altra chiave: la nota che dice la riga di lettura", () => {
  for (const c of CHIAVI) for (let p = R.P_MIN; p <= R.P_MAX; p++) {
    const l = R.lettura(c, p).replace(/\*\*/g, ""), altra = RIF[ALTRA[c]][p].nome;
    assert.ok(l.startsWith(RIF[c][p].nome + " · chiave di " + c + ", " + R.posizione(p) + " · "), l);
    assert.ok(l.endsWith(`in chiave di ${ALTRA[c]}, c'è ${altra}`), l);
    assert.ok(!/undefined|NaN|null/.test(l));
  }
  assert.equal(R.lettura("violino", 2).replace(/\*\*/g, ""), "sol · chiave di violino, seconda riga · sulla tastiera è il sol sopra il do centrale · nella stessa posizione, in chiave di basso, c'è si");
});
test("le frecce: un posto per volta, dal do2 al do6, senza buchi né salti", () => {
  // si parte dal do2 e si sale fino al do6: ogni passo è la nota successiva, e la posizione è quella giusta della chiave
  let s = { chiave: "basso", p: -4 }, visti = [R.midi(R.nota(s.chiave, s.p))];
  assert.equal(visti[0], 36);
  assert.equal(R.sposta(s.chiave, s.p, -1), null, "sotto il do2 non si scende");
  for (;;) {
    const n = R.sposta(s.chiave, s.p, 1); if (!n) break;
    assert.equal(R.nota(n.chiave, n.p), R.nota(s.chiave, s.p) + 1);
    assert.ok(n.p >= R.P_MIN && n.p <= R.P_MAX);
    assert.equal(R.midi(R.nota(n.chiave, n.p)), RIF[n.chiave][n.p].midi);
    s = n; visti.push(R.midi(R.nota(s.chiave, s.p)));
  }
  assert.equal(visti[visti.length - 1], 84); assert.equal(visti.length, 29);
  // e scendendo dal do6 si torna al do2
  s = { chiave: "violino", p: 12 }; let k = 0;
  for (let n; (n = R.sposta(s.chiave, s.p, -1)); k++) s = n;
  assert.equal(k, 28); assert.equal(R.midi(R.nota(s.chiave, s.p)), 36);
  // la tastiera detta a parole torna con il tasto
  for (let d = -14; d <= 14; d++) assert.ok(R.tastiera(d).includes(" " + R.nome(d) + " ") || R.tastiera(d) === "è il do centrale", R.tastiera(d));
});
test("il gesto «Alla tastiera»: sol e si sulla seconda riga", () => {
  const g = require(require("node:path").resolve(process.env.LEGGIO_DATI || require("node:path").join(__dirname, "../../cenno/dati"), "pattern.json")).tavole.find((t) => t.id === "rigo").tastiera;
  assert.equal(R.nomeOttava(R.nota("violino", 2)), "sol4", "seconda riga in chiave di violino: il sol sopra il do centrale");
  assert.equal(R.nomeOttava(R.nota("basso", 2)), "si2", "seconda riga in chiave di basso: il si un'ottava sotto quello vicino al do centrale (si3)");
  assert.match(g, /\*\*sol\*\* sopra il do centrale/); assert.match(g, /\*\*si\*\* un'ottava sotto quello vicino al do centrale/);
});
