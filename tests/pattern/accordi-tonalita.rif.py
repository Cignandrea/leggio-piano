"""Valori di riferimento per pattern/motori/accordi-tonalita.js: i sette accordi di ogni tonalità maggiore da music21
(numeri romani), e le famiglie dichiarate (tonica I III VI · sottodominante II IV · dominante V VII, quaderno §2.6).
Uso: python3 tests/pattern/accordi-tonalita.rif.py"""
import json, pathlib
from music21 import key, roman

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
NOME_TIPO = {"major": "maggiore", "minor": "minore", "diminished": "diminuito"}
FAMIGLIA = {"I": "tonica", "iii": "tonica", "vi": "tonica", "ii": "sottodominante", "IV": "sottodominante", "V": "dominante", "viio": "dominante"}
out = {}
for t, n in TONICHE.items():
    k = key.Key(n); acc = []
    for num in ("I", "ii", "iii", "IV", "V", "vi", "viio"):
        rn = roman.RomanNumeral(num, k)
        acc.append({"note": [it(p.name) for p in rn.pitches], "nomeTipo": NOME_TIPO[rn.quality], "famiglia": FAMIGLIA[num], "pc": [p.pitchClass for p in rn.pitches]})
    out[str(t)] = acc
pathlib.Path(__file__).with_name("accordi-tonalita.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto accordi-tonalita.rif.json:", len(out), "tonalità")
