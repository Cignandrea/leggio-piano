// Prove del motore «esercizi»: le note di ogni fase sono confrontate (1) con buildFig di index.html, estratta dal sorgente,
// e (2) con un'espansione indipendente in Python (music21); i fatti della riga di lettura sono confrontati con il riferimento.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const E = require("../../pattern/motori/esercizi.js").calcola, RIF = require("./esercizi.rif.json");
const LIB = JSON.parse(fs.readFileSync(path.join(__dirname, "../../esercizi.json"), "utf8"));

function buildFigDellApp() {
  const src = fs.readFileSync(path.join(__dirname, "../../index.html"), "utf8").split("\n");
  const riga = (re) => { const i = src.findIndex((l) => re.test(l)); assert.ok(i >= 0, "in index.html manca " + re); return src[i]; };
  const parti = [/^const pc = /, /^const WI = /, /^const wi = /, /^const fromWi = /, /^const wUp = /, /^const NAT = /, /^function midiOf\(/, /^const FIGC = /].map(riga);
  const i0 = src.findIndex((l) => /^function buildFig\(/.test(l)); assert.ok(i0 >= 0, "buildFig non trovata");
  let i1 = i0; while (src[i1] !== "}") i1++;
  parti.push(src.slice(i0, i1 + 1).join("\n"));
  return new Function(parti.join("\n") + "\nreturn { buildFig };")();
}
const casi = () => E.elenco(LIB).flatMap((es) => es.fasi.map((f, n) => ({ chiave: es.id + "/" + n, es, f })));

test("l'elenco: tutti gli esercizi a figura della ginnastica delle dita, con le loro fasi", () => {
  assert.deepEqual(casi().map((c) => c.chiave), Object.keys(RIF.casi));
  assert.ok(casi().length >= 10);
  for (const { chiave, f } of casi()) { assert.equal(f.nome, RIF.casi[chiave].fase); assert.equal(f.mano, RIF.casi[chiave].mano); }
});
test("note e dita = buildFig dell'app, nota per nota", () => {
  const APP = buildFigDellApp();
  for (const { chiave, f } of casi()) for (const h of f.mano === "rl" ? ["r", "l"] : [f.mano]) {
    const F = APP.buildFig(f.figura, h), L = f.figura.seq.length;
    const loro = F.groups.flatMap((G, g) => G.steps.flatMap((st, k) => st.map((n) => ({ i: g * L + k, midi: n.m, dito: n.f }))));
    assert.deepEqual(E.note(f.figura, h).map((n) => ({ i: n.i, midi: n.midi, dito: n.dito })), loro, chiave + " " + h);
  }
});
test("note, dita e fatti = riferimento indipendente (music21)", () => {
  for (const { chiave, f } of casi()) {
    const r = RIF.casi[chiave];
    for (const h in r.note) {
      assert.deepEqual(E.note(f.figura, h).map((n) => ({ i: n.i, midi: n.midi, dito: n.dito })), r.note[h], chiave + " " + h);
      const m = E.forma(f.figura, h), q = r.forma[h];
      assert.deepEqual(m.fermo && { midi: m.fermo.midi, nome: m.fermo.nome, dito: m.fermo.dito, allontana: m.fermo.allontana, coppie: m.fermo.coppie }, q.fermo, chiave + " " + h + ": dito fermo");
      assert.deepEqual(m.salti.map((s) => s.dito), q.salti, chiave + " " + h + ": salti");
      assert.equal(m.vicini, q.vicini, chiave + ": un dito per tasto");
      assert.deepEqual([m.parte, m.primo, m.lontano, m.dita], [q.parte, q.primo, q.lontano, q.dita], chiave + " " + h);
      if (q.ripete) { assert.ok(q.ripete.esatta, chiave + ": la figura si ripete davvero spostata"); assert.deepEqual(m.ripete, { volte: q.ripete.volte, passo: q.ripete.passo, da: q.ripete.da, a: q.ripete.a }); }
      else assert.equal(m.ripete, null);
    }
    if (r.relazione) assert.deepEqual(E.relazione(f.figura), r.relazione, chiave + ": le due mani");
  }
});
test("la riga di lettura dice cose vere", () => {
  const piana = (x) => x.replace(/\*\*/g, "");
  for (const { chiave, es, f } of casi()) {
    const l = piana(E.lettura(es, f)), r = RIF.casi[chiave];
    assert.ok(!/undefined|NaN|null|\[object/.test(l), l);
    const fr = r.forma[f.mano === "rl" ? "r" : f.mano];
    if (/si ripete|stessa figura/.test(l)) assert.ok(fr.ripete && fr.ripete.esatta, chiave);
    if (/un tasto più su/.test(l)) assert.equal(fr.ripete.passo, 1); if (/un tasto più giù/.test(l)) assert.equal(fr.ripete.passo, -1);
    if (/resta fermo|restano fermi/.test(l)) assert.ok(fr.fermo, chiave);
    if (/si allontanano di un tasto per volta/.test(l)) assert.ok(fr.fermo.allontana, chiave);
    if (/un'ottava di distanza/.test(l)) assert.deepEqual(r.relazione, { tipo: "parallelo", tasti: 7 });
    if (/la sinistra scende|direzioni opposte/.test(l)) assert.equal(r.relazione.tipo, "specchio");
    if (/salta un tasto/.test(l)) assert.ok(fr.salti.length);
  }
  const t = (id, n) => { const es = E.elenco(LIB).find((x) => x.id === id); return piana(E.lettura(es, es.fasi[n])); };
  assert.equal(t("perno", 0), "Il dito perno · destra, sale: il do centrale resta fermo sotto il pollice, le altre dita si allontanano di un tasto per volta e tornano · dita 1-2 · 1-3 · 1-4 · 1-5");
  assert.equal(t("perno", 2), "Il dito perno · sinistra, sale: il do resta fermo sotto il mignolo, le altre dita si allontanano di un tasto per volta e tornano · dita 5-4 · 5-3 · 5-2 · 5-1 · sinistra: aggiunta su richiesta, non assegnata a lezione");
  assert.equal(t("perno", 4), "Il dito perno · insieme, sale: le due mani fanno le stesse note a un'ottava di distanza, dal do centrale al sol e ritorno · destra 1-2 · 1-3 · 1-4 · 1-5, sinistra 5-4 · 5-3 · 5-2 · 5-1 · sinistra: aggiunta su richiesta, non assegnata a lezione");
  assert.equal(t("perno", 5), "Il dito perno · insieme, scende: le due mani fanno le stesse note a due ottave di distanza, dal do al fa e ritorno · destra 5-4 · 5-3 · 5-2 · 5-1, sinistra 1-2 · 1-3 · 1-4 · 1-5 · sinistra: aggiunta su richiesta, non assegnata a lezione");
  assert.equal(t("perno", 6), "Il dito perno · specchio, dai pollici: i due pollici restano fermi sui do, le altre dita si allontanano in direzioni opposte, verso l'esterno · dita 1-2 · 1-3 · 1-4 · 1-5, uguali alle due mani · sinistra: ricostruita, da confermare");
  assert.equal(t("perno", 7), "Il dito perno · specchio, dai mignoli: i due mignoli restano fermi sui do, le altre dita si allontanano in direzioni opposte, verso il centro · dita 5-4 · 5-3 · 5-2 · 5-1, uguali alle due mani · sinistra: aggiunta su richiesta, non assegnata a lezione");
  assert.equal(t("hanon", 0), "«13456» · destra: il 2 salta un tasto, poi un dito per tasto · la stessa figura 8 volte, ogni volta un tasto più su (dal do al do) · dita 1-2-3-4-5-4-3-2");
  assert.equal(t("cinque", 2), "Cinque dita · insieme, parallelo: le due mani fanno le stesse note a un'ottava di distanza, dal do centrale al sol e ritorno · destra 1-2-3-4-5-4-3-2, sinistra 5-4-3-2-1-2-3-4");
});
test("le colonne del rullo: una per passo, con le note delle mani della fase", () => {
  for (const { chiave, f } of casi()) {
    const c = E.colonne(f), mani = f.mano === "rl" ? 2 : 1;
    assert.equal(c.length, f.figura.seq.length * Math.max(1, f.figura.gruppi || 1), chiave);
    assert.ok(c.every((x) => x.length === mani), chiave + ": ogni colonna ha una nota per mano");
  }
});
