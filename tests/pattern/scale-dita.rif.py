"""Valori di riferimento per pattern/motori/scale-dita.js, ricavati in modo indipendente.
Le diteggiature sono quelle del quaderno (§1.2, §6.1, §6.2) copiate a mano; note e tasti neri vengono da music21;
pollice sui neri, passaggi del pollice e stesso dito si trovano confrontando gli elenchi nota per nota.
Uso: python3 tests/pattern/scale-dita.rif.py  → riscrive tests/pattern/scale-dita.rif.json"""
import json, pathlib
from music21 import key

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
TONICHE = {0: "C", 1: "G", 2: "D", 3: "A", 4: "E", 5: "B", -1: "F", -2: "B-", -3: "E-", -4: "A-", -5: "D-", -6: "G-"}
DITA = {  # destra, sinistra: un'ottava salendo
    "C": ("1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1"), "G": ("1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1"), "D": ("1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1"),
    "A": ("1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1"), "E": ("1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1"), "B": ("1-2-3-1-2-3-4-5", "4-3-2-1-4-3-2-1"),
    "F": ("1-2-3-4-1-2-3-4", "5-4-3-2-1-3-2-1"), "B-": ("2-1-2-3-1-2-3-4", "3-2-1-4-3-2-1-3"), "E-": ("2-1-2-3-4-1-2-3", "3-2-1-4-3-2-1-3"),
    "A-": ("2-3-1-2-3-1-2-3", "3-2-1-4-3-2-1-3"), "D-": ("2-3-1-2-3-4-1-2", "3-2-1-4-3-2-1-3"), "G-": ("2-3-4-1-2-3-1-2", "4-3-2-1-3-2-1-4"),
}
out = {}
for t, n in TONICHE.items():
    sc = key.Key(n).getScale().getPitches(n + "3", n + "4")
    nomi = [it(p.name) for p in sc]; nero = [p.pitchClass in (1, 3, 6, 8, 10) for p in sc]
    d, s = ([int(x) for x in f.split("-")] for f in DITA[n])
    out[str(t)] = {
        "note": nomi, "pc": [p.pitchClass for p in sc], "d": d, "s": s,
        "pollice_su_nero": [nomi[i] for i in range(8) if nero[i] and (d[i] == 1 or s[i] == 1)],
        "pollice_passa": [nomi[i] for i in range(1, 8) if d[i] == 1 and d[i - 1] > 1],
        "scavalca": [{"dito": s[i], "nome": nomi[i]} for i in range(1, 8) if s[i - 1] == 1 and s[i] > 1],
        "stesso_dito": [{"dito": d[i], "nome": nomi[i]} for i in range(8) if d[i] == s[i]],
    }
pathlib.Path(__file__).with_name("scale-dita.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto scale-dita.rif.json:", len(out), "scale")
