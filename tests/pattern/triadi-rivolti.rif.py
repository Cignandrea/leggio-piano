"""Valori di riferimento per pattern/motori/triadi-rivolti.js, calcolati con music21 in modo indipendente.
Per ogni tasto (12) e tipo (maggiore, minore, diminuito, aumentato): il nome della fondamentale (sui tasti bianchi quello
naturale; sui neri, fra diesis e bemolle, quello che dà meno alterazioni all'accordo, a pari merito il bemolle), le tre note
costruite con gli intervalli di music21, e per ogni rivolto l'ordine dal basso, il rivolto e la fondamentale riconosciuti
da music21 sull'accordo suonato, e gli intervalli tra due note vicine.
Uso: python3 tests/pattern/triadi-rivolti.rif.py  → riscrive tests/pattern/triadi-rivolti.rif.json"""
import json, pathlib
from music21 import pitch, interval, chord

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def it(n): return IT[n[0]] + n[1:].replace("#", "♯").replace("-", "♭")
NATURALI = {0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B"}
NERI = {1: ("C#", "D-"), 3: ("D#", "E-"), 6: ("F#", "G-"), 8: ("G#", "A-"), 10: ("A#", "B-")}
TIPI = {"magg": ("M3", "P5"), "min": ("m3", "P5"), "dim": ("m3", "d5"), "aum": ("M3", "A5")}
CORTO = {"M": "magg.", "m": "min.", "d": "dim.", "A": "aum.", "P": ""}

def triade(radice, tipo):
    r = pitch.Pitch(radice + "4")
    return [r, interval.Interval(TIPI[tipo][0]).transposePitch(r), interval.Interval(TIPI[tipo][1]).transposePitch(r)]
def alterazioni(ps): return sum(abs(p.accidental.alter) if p.accidental else 0 for p in ps)
def etichetta(i):
    n = i.generic.undirected; q = i.name[0]
    return f"{n}ª" + (" " + CORTO[q] if CORTO[q] else "")

out = {}
for pc in range(12):
    for tipo in TIPI:
        if pc in NATURALI: radice = NATURALI[pc]
        else:
            d, b = NERI[pc]; ad, ab = alterazioni(triade(d, tipo)), alterazioni(triade(b, tipo))
            radice = d if ad < ab else b
        tri = triade(radice, tipo)
        voci = {}
        for inv in range(3):
            # il rivolto suonato: la nota al basso, poi le altre salendo (chi era sotto va un'ottava sopra)
            ps = [pitch.Pitch(p.nameWithOctave) for p in tri]
            for k in range(inv): ps[k].octave += 1
            ps.sort(key=lambda p: p.ps)
            c = chord.Chord(ps)
            voci[str(inv)] = {"note": [it(p.name) for p in ps], "pc": [p.pitchClass for p in ps], "rivolto": c.inversion(),
                              "fondamentale": it(c.root().name), "salti": [etichetta(interval.Interval(ps[i], ps[i + 1])) for i in range(2)],
                              "semitoni": [int(ps[i + 1].ps - ps[i].ps) for i in range(2)]}
        out[f"{pc}-{tipo}"] = {"radice": it(radice), "note": [it(p.name) for p in tri], "rivolti": voci}
pathlib.Path(__file__).with_name("triadi-rivolti.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto triadi-rivolti.rif.json:", len(out), "triadi")
