"""Valori di riferimento per pattern/motori/giri.js: i due giri (armonico I–vi–ii–V, pop I–V–vi–IV) nelle 12 tonalità
maggiori, da music21 (numeri romani): sigla, note con il nome giusto e tasti.
Uso: python3 tests/pattern/giri.rif.py"""
import json, pathlib
from music21 import key, roman

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
def lettera(n): return n[0] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
GIRI = {"armonico": ["I", "vi", "ii", "V"], "pop": ["I", "V", "vi", "IV"]}
out = {}
for t, n in TONICHE.items():
    k = key.Key(n); out[str(t)] = {}
    for g, figure in GIRI.items():
        acc = []
        for f in figure:
            rn = roman.RomanNumeral(f, k)
            acc.append({"grado": f.upper(), "sigla": lettera(rn.root().name) + ("m" if rn.quality == "minor" else ""),
                        "note": [it(p.name) for p in rn.pitches], "pc": [p.pitchClass for p in rn.pitches]})
        out[str(t)][g] = acc
pathlib.Path(__file__).with_name("giri.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto giri.rif.json:", len(out), "tonalità")
