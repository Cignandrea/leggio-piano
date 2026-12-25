"""Valori di riferimento per pattern/motori/forma-canzone.js: per ogni battuta dello schema in pattern.json, l'accordo che
music21 costruisce dal grado nella tonalità della tavola (numeri romani, «V7» = settima di dominante): sigla e note.
I dati da controllare (sigle scritte e gradi) vengono da pattern.json; il calcolo è di music21.
Uso: python3 tests/pattern/forma-canzone.rif.py"""
import json, pathlib
from music21 import key, roman

REPO = pathlib.Path(__file__).resolve().parents[2]
IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
def lettera(n): return n[0] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
MINORI = {"II", "III", "VI"}            # in maggiore: ii, iii, vi minori; vii° diminuito
tav = next(t for t in json.loads((REPO / "cenno" / "dati" / "pattern.json").read_text(encoding="utf-8"))["tavole"] if t["id"] == "forma-canzone")
P = tav["param"]; k = key.Key(TONICHE[P["t"]])
def sigla(rn):
    s = lettera(rn.root().name)
    if rn.seventh is not None:
        assert rn.isDominantSeventh(), rn.figure
        return s + "7"
    return s + {"major": "", "minor": "m", "diminished": "°"}[rn.quality]
out = {"t": P["t"], "sezioni": {}}
for nome, S in P["sezioni"].items():
    righe = []
    for b in S["battute"]:
        acc = []
        for _, gr in b:
            base = gr.rstrip("7"); fig = (base.lower() if base in MINORI else "viio" if base == "VII" else base) + ("7" if gr.endswith("7") else "")
            rn = roman.RomanNumeral(fig, k)
            acc.append({"grado": gr, "sigla": sigla(rn), "note": [it(p.name) for p in rn.pitches], "pc": [p.pitchClass for p in rn.pitches]})
        righe.append(acc)
    out["sezioni"][nome] = righe
pathlib.Path(__file__).with_name("forma-canzone.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto forma-canzone.rif.json:", {n: len(v) for n, v in out["sezioni"].items()}, "battute")
