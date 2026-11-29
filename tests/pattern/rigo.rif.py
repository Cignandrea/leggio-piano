"""Valori di riferimento per pattern/motori/rigo.js, ricavati in modo indipendente con music21.
Per ogni chiave (violino, basso) e ogni posizione sul rigo dal secondo taglio sotto (p = −4) al secondo taglio sopra (p = 12):
la nota (nome e ottava) e il tasto MIDI, dal primo rigo della chiave di music21 (clef.lowestLine) contando i gradi.
Uso: python3 tests/pattern/rigo.rif.py  → riscrive tests/pattern/rigo.rif.json"""
import json, pathlib
from music21 import clef, pitch

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def nota(dnn):
    p = pitch.Pitch(); p.diatonicNoteNum = dnn
    return {"nome": IT[p.step], "ottava": p.octave, "midi": p.midi}
out = {}
for nome, c in (("violino", clef.TrebleClef()), ("basso", clef.BassClef())):
    out[nome] = {str(p): nota(c.lowestLine + p) for p in range(-4, 13)}
DO4 = pitch.Pitch("C4")
out["do_centrale"] = {k: [p for p, v in out[k].items() if v["midi"] == DO4.midi] for k in ("violino", "basso")}
out["prima_riga"] = {k: out[k]["0"]["nome"] + str(out[k]["0"]["ottava"]) for k in ("violino", "basso")}
pathlib.Path(__file__).with_name("rigo.rif.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto rigo.rif.json:", out["prima_riga"], out["do_centrale"])
