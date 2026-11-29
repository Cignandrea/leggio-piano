"""Valori di riferimento per pattern/motori/rivolto-vicino.js, ricavati in modo indipendente.
- I sette accordi di ogni tonalità maggiore (note e tasti) vengono da music21 (numeri romani).
- Per ogni accordo di partenza, in ogni posizione stretta che sta sulla tastiera do3–do5, e per ogni accordo d'arrivo,
  una ricerca esaustiva prova tutte le posizioni strette dell'arrivo e, per ognuna, tutti i modi di abbinare le tre dita
  alle tre note nuove: il riferimento è il movimento totale più piccolo (in semitoni).
- Le note comuni ai due accordi vengono dagli insiemi di music21.
Uso: python3 tests/pattern/rivolto-vicino.rif.py  → riscrive tests/pattern/rivolto-vicino.rif.json"""
import json, pathlib
from itertools import permutations
from music21 import key, roman

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
DA, A = 48, 72

def strette(pcs):
    """Tutte le posizioni strette: tre tasti distinti, uno per nota, tutti dentro dodici semitoni, sulla tastiera."""
    out = []
    for a in range(DA, A + 1):
        for b in range(a + 1, A + 1):
            for c in range(b + 1, min(A, a + 11) + 1):
                if sorted(x % 12 for x in (a, b, c)) == sorted(pcs): out.append([a, b, c])
    return out
def minimo(da, pcs):
    return min(min(sum(abs(x - y) for x, y in zip(da, perm)) for perm in permutations(v)) for v in strette(pcs))

out = {}
for t, n in TONICHE.items():
    k = key.Key(n); acc = []
    for num in ("I", "ii", "iii", "IV", "V", "vi", "viio"):
        rn = roman.RomanNumeral(num, k)
        acc.append({"note": [it(p.name) for p in rn.pitches], "pc": [p.pitchClass for p in rn.pitches]})
    passi = []
    for i, ai in enumerate(acc):
        for da in strette(ai["pc"]):
            passi.append({"g": i, "da": da, "min": [minimo(da, aj["pc"]) for aj in acc]})
    comuni = [[sorted(set(ai["pc"]) & set(aj["pc"])) for aj in acc] for ai in acc]
    out[str(t)] = {"accordi": acc, "passi": passi, "comuni": comuni}
pathlib.Path(__file__).with_name("rivolto-vicino.rif.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("scritto rivolto-vicino.rif.json:", len(out), "tonalità,", sum(len(v["passi"]) for v in out.values()), "partenze")
