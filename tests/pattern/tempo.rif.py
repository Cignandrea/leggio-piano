"""Valori di riferimento per pattern/motori/tempo.js: con music21 (indicazione di metronomo sulla semiminima) la durata in secondi
del battito e di una nota per ogni divisione e ogni velocità; le note in una battuta di 4/4; le sillabe (numero sul battito, «e» sul mezzo battito, «·» sulle altre note).
Uso: python3 tests/pattern/tempo.rif.py"""
import json, pathlib
from fractions import Fraction
from decimal import Decimal, ROUND_HALF_UP
from music21 import tempo, duration, meter

VELOCITA = [60, 70, 80, 100, 120]
# quarterLength di una nota della divisione: semiminima 1, croma 1/2, nota di terzina di crome 1/3, semicroma 1/4
DIV = {"semiminime": ("quarter", 0), "crome": ("eighth", 0), "terzine": ("eighth", 3), "semicrome": ("16th", 0)}
# Sillabe: solo ciò che è sicuro. Il numero sul battito; «e» sul mezzo battito, cioè dove l'offset dentro il battito è 1/2
# (lo calcola music21 dalle durate); «·» su ogni altra nota.
battuta = meter.TimeSignature("4/4").barDuration.quarterLength
out = {"battiti": int(battuta), "bpm": {}, "per_battuta": {}, "sillabe": {}}
for v, (tipo, terz) in DIV.items():
    d = duration.Duration(tipo)
    if terz: d.appendTuplet(duration.Tuplet(3, 2))
    out["per_battuta"][v] = int(Fraction(battuta) / Fraction(d.quarterLength))
    n = int(Fraction(1) / Fraction(d.quarterLength))
    sil = ["e" if Fraction(k) * Fraction(d.quarterLength) == Fraction(1, 2) else "·" for k in range(1, n)]
    out["sillabe"][v] = [[str(b + 1)] + sil for b in range(int(battuta))]
for b in VELOCITA:
    mm = tempo.MetronomeMark(number=b, referent=duration.Duration("quarter"))
    out["bpm"][str(b)] = {"battito": mm.durationToSeconds(duration.Duration("quarter")), "note": {}}
    for v, (tipo, terz) in DIV.items():
        d = duration.Duration(tipo)
        if terz: d.appendTuplet(duration.Tuplet(3, 2))
        out["bpm"][str(b)]["note"][v] = mm.durationToSeconds(d)
# come si scrive a schermo: al centesimo (mezzo centesimo in su), con la virgola; «1 secondo» se è esattamente uno
def testo(x):
    d = Decimal(repr(x)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP).normalize()
    return "1 secondo" if d == 1 else format(d, "f").replace(".", ",") + "\u00a0s"
for b, r in out["bpm"].items():
    r["testo_battito"] = testo(r["battito"]); r["testo_note"] = {v: testo(x) for v, x in r["note"].items()}
pathlib.Path(__file__).with_name("tempo.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto tempo.rif.json:", len(VELOCITA), "velocità ×", len(DIV), "divisioni")
