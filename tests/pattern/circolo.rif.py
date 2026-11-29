"""Valori di riferimento per pattern/motori/circolo.js, calcolati con music21: tonalità vicine sul circolo
(una quinta sopra e una sotto), alterazioni, relativa minore. Uso: python3 tests/pattern/circolo.rif.py"""
import json, pathlib
from music21 import key, interval, pitch

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
PC = {pitch.Pitch(n).pitchClass: t for t, n in TONICHE.items()}
out = {}
for t, n in TONICHE.items():
    k = key.Key(n)
    su = interval.Interval("P5").transposePitch(pitch.Pitch(n)).pitchClass
    giu = interval.Interval("P-5").transposePitch(pitch.Pitch(n)).pitchClass
    out[str(t)] = {"tonica": it(n), "vicine": [PC[giu], PC[su]], "conta": abs(k.sharps), "alterazioni": [it(p.name) for p in k.alteredPitches],
                   "relativa": it(k.relative.tonic.name), "scala_pc": sorted({p.pitchClass for p in k.getScale().getPitches(n + "3", n + "4")})}
pathlib.Path(__file__).with_name("circolo.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto circolo.rif.json:", len(out), "tonalità")
