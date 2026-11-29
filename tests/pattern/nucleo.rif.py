"""Valori di riferimento per pattern/nucleo.js, calcolati in modo indipendente con music21.
Uso: python3 tests/pattern/nucleo.rif.py  → riscrive tests/pattern/nucleo.rif.json"""
import json, pathlib
from music21 import key, roman, pitch

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(nome): return IT[nome[0]] + nome[1:].replace("#", "♯").replace("-", "♭")
def sigla(nome): return nome.replace("#", "♯").replace("-", "♭")

# Le dodici tonalità dei pulsanti (posto sul giro delle quinte → nome per music21)
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
QUAL = {"major": "magg", "minor": "min", "diminished": "dim", "augmented": "aum"}
SUFF = {"magg": "", "min": "m", "dim": "°", "aum": "+"}
ton = {}
for t, nome in TONICHE.items():
    k = key.Key(nome)
    gradi = []
    for num in ("I", "ii", "iii", "IV", "V", "vi", "viio"):
        rn = roman.RomanNumeral(num, k); q = QUAL[rn.quality]
        gradi.append({"note": [it(p.name) for p in rn.pitches], "tipo": q, "sigla": sigla(rn.root().name) + SUFF[q],
                      "pc": [p.pitchClass for p in rn.pitches]})
    sc = k.getScale().getPitches(nome + "3", nome + "4")
    ton[str(t)] = {
        "tonica": it(k.tonic.name), "scala": [it(p.name) for p in sc], "pc": [p.pitchClass for p in sc],
        "nero": [p.pitchClass in (1, 3, 6, 8, 10) for p in sc],
        "armatura": [it(p.name) for p in k.alteredPitches], "n": abs(k.sharps), "segno": "♯" if k.sharps > 0 else "♭" if k.sharps < 0 else "",
        "relativa": it(k.relative.tonic.name), "gradi": gradi,
    }
# Quinte giuste salendo: il circolo in senso orario (do sol re la mi si fa♯/sol♭ …), controllato con gli intervalli
from music21 import interval
p = pitch.Pitch("C"); giro = []
for _ in range(12):
    giro.append(p.pitchClass); p = interval.Interval("P5").transposePitch(p)
out = {"tonalita": ton, "giro_quinte_pc": giro, "abc": {str(t): n.replace("-", "b") for t, n in TONICHE.items()}}
pathlib.Path(__file__).with_name("nucleo.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto nucleo.rif.json:", len(ton), "tonalità")
