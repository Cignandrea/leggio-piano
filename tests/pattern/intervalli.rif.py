"""Valori di riferimento per pattern/motori/intervalli.js, calcolati con music21: per ogni nota di partenza (i sette tasti
bianchi) e ogni intervallo, la nota d'arrivo con il nome giusto, i semitoni, e il rivolto (dall'arrivo all'ottava della
partenza) con il suo nome e i suoi semitoni. Il tritono è la quarta aumentata, o la quinta diminuita quando così la nota
d'arrivo ha meno alterazioni (da si: si – fa, non si – mi♯).
Uso: python3 tests/pattern/intervalli.rif.py  → riscrive tests/pattern/intervalli.rif.json"""
import json, pathlib
from music21 import pitch, interval

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
NUM = {1: "unisono", 2: "seconda", 3: "terza", 4: "quarta", 5: "quinta", 6: "sesta", 7: "settima", 8: "ottava"}
SPECIE = {"M": "maggiore", "m": "minore", "P": "giusta", "A": "aumentata", "d": "diminuita"}
def nome(i):
    if i.name == "A4" or i.name == "d5": return "tritono"
    if i.name == "P8": return "ottava"
    if i.name == "P1": return "unisono"
    return NUM[i.generic.undirected] + " " + SPECIE[i.name[0]]
CHIAVI = {"2m": "m2", "2M": "M2", "3m": "m3", "3M": "M3", "4": "P4", "T": "A4", "5": "P5", "6m": "m6", "6M": "M6", "7m": "m7", "7M": "M7", "8": "P8"}
PARTENZE = {0: "C", 2: "D", 4: "E", -1: "F", 1: "G", 3: "A", 5: "B"}
out = {}
for q, n in PARTENZE.items():
    p = pitch.Pitch(n + "3")
    for k, nm in CHIAVI.items():
        i = interval.Interval(nm); a = i.transposePitch(p); ott = pitch.Pitch(n + "4")
        if k == "T":
            d5 = interval.Interval("d5"); b = d5.transposePitch(p)
            if abs(b.alter) < abs(a.alter): i, a = d5, b
        riv = interval.Interval(a, ott)
        out[f"{q}|{k}"] = {"da": it(p.name), "arrivo": it(a.name), "nome": nome(i), "semitoni": int(i.semitones),
                           "rivolto": nome(riv), "semitoni_rivolto": int(riv.semitones), "pc": [p.pitchClass, a.pitchClass]}
pathlib.Path(__file__).with_name("intervalli.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto intervalli.rif.json:", len(out), "intervalli")
