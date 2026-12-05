# -*- coding: utf-8 -*-
"""Calcolo della teoria del capitolo 7 del quaderno (lezione del 05/12/2026): trasporto, rivolti e nota in cima,
collegamento per rivolti vicini, triade sopra un altro basso, slash chord, strofa di «Everybody's Got to Learn Sometime».
Uso: python3 fonti/2026-12-05-lezione-7-calcoli.py > fonti/2026-12-05-lezione-7-calcoli.txt"""
import itertools
import music21
from music21 import chord, interval, key, note, pitch, roman

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}


def it(p):
    p = pitch.Pitch(p) if isinstance(p, str) else p
    acc = {"": "", "#": "♯", "-": "♭", "##": "𝄪", "--": "𝄫"}[p.accidental.modifier if p.accidental else ""]
    return IT[p.step] + acc


def nomi(ps):
    return " ".join(it(p) for p in ps)


print("music21", music21.__version__)

# 1. TRASPORTO: «La canzone dell'amore perduto» da la maggiore a do maggiore
print("\n# 1. Trasporto da la maggiore a do maggiore")
iv = interval.Interval(note.Note("A3"), note.Note("C4"))
print("intervallo la → do:", iv.niceName, f"({iv.semitones} semitoni)")
sigle = ["A", "F#m", "Bm", "E", "D", "C#m", "E7"]
ka, kc = key.Key("A"), key.Key("C")
for s in sigle:
    from music21 import harmony
    h = harmony.ChordSymbol(s)
    rn = roman.romanNumeralFromChord(chord.Chord(h.pitches), ka)
    t = chord.Chord([p.transpose(iv) for p in h.pitches])
    rn2 = roman.romanNumeralFromChord(t, kc)
    print(f"  {s:5} {nomi(h.pitches):14} grado {rn.figure:5} →  {nomi(t.pitches):12} grado {rn2.figure:5} radice {it(t.root())}")

# 2. RIVOLTI E NOTA IN CIMA
print("\n# 2. Triade, rivolti e nota più alta")
for tonica in ["F", "C", "G"]:
    tr = chord.Chord([tonica + "4", pitch.Pitch(tonica + "4").transpose("M3"), pitch.Pitch(tonica + "4").transpose("P5")])
    ps = list(tr.pitches)
    for nome in ["fondamentale", "primo rivolto", "secondo rivolto"]:
        c = chord.Chord(ps)
        cima = c.pitches[-1]
        ruolo = {0: "fondamentale", 4: "terza", 7: "quinta"}[(cima.midi - tr.root().midi) % 12]
        print(f"  {it(tr.root())} maggiore, {nome:16}: {nomi(c.pitches):10} inversione {c.inversion()} · in cima {it(cima)} ({ruolo})")
        ps = ps[1:] + [ps[0].transpose("P8")]

# 3. I RIVOLTI DI TONICA LUNGO DUE OTTAVE, E LE DODICI TRIADI
print("\n# 3. Rivolti della triade di do lungo due ottave (dal do4 al sol6)")
ps = [pitch.Pitch("C4"), pitch.Pitch("E4"), pitch.Pitch("G4")]
for i in range(7):
    print("  ", " ".join(p.nameWithOctave for p in ps), "·", nomi(ps), "· inversione", chord.Chord(ps).inversion())
    ps = ps[1:] + [ps[0].transpose("P8")]
print("  Triadi di tonica delle dodici tonalità maggiori:")
for t in ["C", "G", "D", "A", "E", "B", "F", "B-", "E-", "A-", "D-", "G-"]:
    k = key.Key(t)
    tri = [k.pitchFromDegree(d) for d in (1, 3, 5)]
    neri = sum(1 for p in tri if p.accidental and p.accidental.alter != 0 and p.name not in ("E#", "B#", "C-", "F-"))
    print(f"    {it(k.tonic):4} maggiore: {nomi(tri):12} tasti neri: {neri}")

# 4. COLLEGARE GLI ACCORDI PER RIVOLTI VICINI
print("\n# 4. Rivolto più vicino: quanti semitoni si muove la mano")


def forme(sigla_pitches, basso=52, alto=76):
    pcs = [p.pitchClass for p in sigla_pitches]
    out = []
    for combo in itertools.product(range(basso, alto + 1), repeat=3):
        if combo[0] < combo[1] < combo[2] and combo[2] - combo[0] < 12 and sorted(m % 12 for m in combo) == sorted(pcs):
            out.append(combo)
    return out


def scrivi(combo, k):
    return " ".join(it(pitch.Pitch(m).name if pitch.Pitch(m).name in [p.name for p in k.pitches] else pitch.Pitch(m).getEnharmonic().name) for m in combo)


def percorso(k, sigle, partenza):
    from music21 import harmony
    att = partenza
    tot = 0
    print(f"  in {it(k.tonic)} maggiore:", scrivi(att, k), end="")
    for s in sigle[1:]:
        cand = forme(harmony.ChordSymbol(s).pitches)
        best = min(cand, key=lambda c: (sum(abs(a - b) for a, b in zip(att, c)), c))
        mov = sum(abs(a - b) for a, b in zip(att, best))
        ferme = sum(1 for a, b in zip(att, best) if a == b)
        tot += mov
        print(f"  →  {s}: {scrivi(best, k)} (ferme {ferme}, movimento {mov})", end="")
        att = best
    print(f"\n    totale per rivolti vicini: {tot} semitoni")
    # confronto: tutte posizioni fondamentali
    from music21 import harmony as H
    tot2 = 0
    prev = None
    for s in sigle:
        r = H.ChordSymbol(s)
        c = sorted(p.midi for p in chord.Chord(r.pitches).closedPosition(forceOctave=4).pitches)
        if prev:
            tot2 += sum(abs(a - b) for a, b in zip(prev, c))
        prev = c
    print(f"    totale saltando tra posizioni fondamentali (stessa ottava): {tot2} semitoni")


percorso(key.Key("A"), ["A", "F#m", "Bm", "E", "A"], (57, 61, 64))
percorso(key.Key("C"), ["C", "Am", "Dm", "G", "C"], (60, 64, 67))

# 5. LA STESSA TRIADE SOPRA UN ALTRO BASSO
print("\n# 5. Triade sopra un altro basso")


def sopra(basso, triade, etichetta):
    c = chord.Chord([basso] + triade)
    b = pitch.Pitch(basso)
    ints = [interval.Interval(b, pitch.Pitch(p)).simpleName for p in triade]
    ints_c = [interval.Interval(b, pitch.Pitch(p)).name for p in triade]
    print(f"  {etichetta:9} basso {it(b):4} + {nomi([pitch.Pitch(p) for p in triade]):12} → intervalli dal basso {ints} (composti {ints_c}) · music21: {c.pitchedCommonName} · radice {it(c.root())}")


sopra("F#2", ["A3", "C#4", "E4"], "A/F♯")
sopra("A2", ["C4", "E4", "G4"], "C/A")
sopra("B2", ["D4", "F#4", "A4"], "D/B")
sopra("B2", ["C#4", "F#4", "A4"], "F♯m/B")
c = chord.Chord(["B2", "D4", "F#4", "A4", "C#5"])
print("  si + re fa♯ la do♯:", c.pitchedCommonName)
c = chord.Chord(["E2", "D4", "G#4"])
print("  mi + re sol♯ (settima senza quinta):", c.pitchedCommonName, "· intervalli dal mi:", [interval.Interval(pitch.Pitch('E2'), p).simpleName for p in c.pitches[1:]])
c = chord.Chord(["E2", "B3", "D4", "G#4"])
print("  mi + si re sol♯:", c.pitchedCommonName)
c = chord.Chord(["D3", "F#3", "A3", "C#4", "E4"])
print("  re fa♯ la do♯ mi:", c.pitchedCommonName, "· nona di re:", it(pitch.Pitch("D4").transpose("M9")))
print("  le quattro note sopra il re:", chord.Chord(["F#3", "A3", "C#4", "E4"]).pitchedCommonName, "· le tre più alte:", chord.Chord(["A3", "C#4", "E4"]).pitchedCommonName)
print("  relative: la maggiore ↔", it(key.Key("A").relative.tonic), "minore; do maggiore ↔", it(key.Key("C").relative.tonic), "minore; re maggiore ↔", it(key.Key("D").relative.tonic), "minore")

# 6. SLASH CHORD
print("\n# 6. Slash chord")
for sig, basso, tri in [("E/G♯", "G#2", ["B3", "E4", "G#4"]), ("C/E", "E2", ["G3", "C4", "E4"]), ("G♯/B♯", "B#2", ["D#4", "G#4", "B#4"]), ("A/C♯", "C#3", ["E4", "A4", "C#5"]),
                        ("G/A", "A2", ["G3", "B3", "D4"]), ("A/B", "B2", ["A3", "C#4", "E4"]), ("D/E", "E2", ["D4", "F#4", "A4"]), ("F/G", "G2", ["F3", "A3", "C4"])]:
    b = pitch.Pitch(basso)
    radice = pitch.Pitch(tri[0]) if sig in ("G/A", "A/B", "D/E", "F/G") else chord.Chord(tri).root()
    c = chord.Chord(tri)
    nel = b.pitchClass in [p.pitchClass for p in c.pitches]
    ints = [interval.Interval(b, pitch.Pitch(p)).name for p in tri]
    ruolo = {0: "fondamentale", 3: "terza minore", 4: "terza maggiore", 7: "quinta"}.get((b.midi - c.root().midi) % 12, "nota estranea")
    print(f"  {sig:6} triade {nomi(c.pitches):12} (radice {it(c.root())}) · basso {it(b):4} = {ruolo} · nota della triade: {nel} · intervalli dal basso: {ints}")
print("  si♯ e do: stesso tasto?", pitch.Pitch("B#3").midi == pitch.Pitch("C4").midi, "· la terza di sol♯ maggiore è", it(pitch.Pitch("G#3").transpose("M3")))
print("  gradi in re maggiore: G =", roman.romanNumeralFromChord(chord.Chord(["G3", "B3", "D4"]), key.Key("D")).figure, "· la =", key.Key("D").getScaleDegreeFromPitch(pitch.Pitch("A")), "(V) · in mi maggiore: A =", roman.romanNumeralFromChord(chord.Chord(["A3", "C#4", "E4"]), key.Key("E")).figure, "· si =", key.Key("E").getScaleDegreeFromPitch(pitch.Pitch("B")))

# 7. «EVERYBODY'S GOT TO LEARN SOMETIME» / «INDACO DAGLI OCCHI DEL CIELO»
print("\n# 7. Strofa: do♯m – do♯m/si – la♯m7♭5 – la6; ritornello sol♯m – la – la/do♯ – re♯m7♭5 → mi")
kE = key.Key("E")
print("  scala di mi maggiore:", nomi(kE.pitches[:7]), "· relativa minore:", it(kE.relative.tonic), "minore")
for sig, ps in [("C♯m", ["C#3", "E4", "G#4", "C#5"]), ("C♯m/B", ["B2", "E4", "G#4", "C#5"]), ("A♯m7♭5", ["A#2", "E4", "G#4", "C#5"]), ("A6", ["A2", "E4", "F#4", "C#5"]),
                ("G♯7/B♯", ["B#2", "D#4", "F#4", "G#4"]), ("F♯m7 (A/F♯)", ["F#2", "A3", "C#4", "E4"]), ("G♯m", ["G#2", "B3", "D#4", "G#4"]), ("A", ["A2", "A3", "C#4", "E4"]),
                ("A/C♯", ["C#3", "A3", "C#4", "E4"]), ("D♯m7♭5", ["D#3", "F#3", "A3", "C#4"]), ("E", ["E2", "G#3", "B3", "E4"])]:
    c = chord.Chord(ps)
    b = c.bass()
    grado = kE.getScaleDegreeFromPitch(b)
    in_scala = b.name in [p.name for p in kE.pitches]
    print(f"  {sig:13} {nomi(c.pitches):16} · {c.pitchedCommonName:38} · basso {it(b):4} grado {grado if in_scala else '— (fuori scala)'}")
a = chord.Chord(["A#2", "C#3", "E3", "G#3"])
b = pitch.Pitch("A#2")
print("  la♯m7♭5 dal la♯:", [(it(p), interval.Interval(b, p).niceName) for p in a.pitches[1:]])
print("  le tre note sopra il la♯:", chord.Chord(["C#3", "E3", "G#3"]).pitchedCommonName, "· do♯m6 =", nomi(chord.Chord(["C#3", "E3", "G#3", "A#3"]).pitches))
print("  la6:", nomi(chord.Chord(["A2", "C#3", "E3", "F#3"]).pitches), "· fa♯m7:", nomi(chord.Chord(["F#2", "A2", "C#3", "E3"]).pitches), "· stesse note:", sorted(p.pitchClass for p in chord.Chord(["A2", "C#3", "E3", "F#3"]).pitches) == sorted(p.pitchClass for p in chord.Chord(["F#2", "A2", "C#3", "E3"]).pitches))
print("  passi del basso nella strofa:", [interval.Interval(pitch.Pitch(x), pitch.Pitch(y)).semitones for x, y in [("C#3", "B2"), ("B2", "A#2"), ("A#2", "A2")]], "semitoni")
print("  re♯m7♭5:", nomi(chord.Chord(["D#3", "F#3", "A3", "C#4"]).pitches), "· si9 (si re♯ fa♯ la do♯) senza il si:", nomi(chord.Chord(["B2", "D#3", "F#3", "A3", "C#4"]).pitches[1:]), "· grado di re♯ in mi:", kE.getScaleDegreeFromPitch(pitch.Pitch("D#")))
print("  terza maggiore sopra la♯:", it(pitch.Pitch("A#3").transpose("M3")), "(enarmonico di", it(pitch.Pitch("A#3").transpose("M3").getEnharmonic()) + ")", "· terza minore:", it(pitch.Pitch("A#3").transpose("m3")), "· quinta giusta:", it(pitch.Pitch("A#3").transpose("P5")), "· quinta diminuita:", it(pitch.Pitch("A#3").transpose("d5")), "· settima minore:", it(pitch.Pitch("A#3").transpose("m7")))

# 8. RELATIVA MAGGIORE E II–V–I
print("\n# 8. Relativa maggiore e II–V–I")
print("  la minore → relativa:", it(key.Key("a").relative.tonic), "maggiore · V7 di do:", nomi(roman.RomanNumeral("V7", key.Key("C")).pitches))
for t in ["A", "D-", "G"]:
    k = key.Key(t)
    print(f"  II–V–I in {it(k.tonic)} maggiore:", " – ".join(nomi(roman.RomanNumeral(f, k).pitches) for f in ["ii", "V7", "I"]))
print("  I–VI–II–V in sol maggiore:", " – ".join(it(roman.RomanNumeral(f, key.Key('G')).root()) + ("m" if f.islower() else "") for f in ["I", "vi", "ii", "V"]))
print("  IV di la maggiore:", it(roman.RomanNumeral("IV", key.Key("A")).root()), "· re♭ sta", interval.Interval(pitch.Pitch("C4"), pitch.Pitch("D-4")).niceName, "sopra do")

# 9. STATI FONDAMENTALI: spostamento minimo (ogni salto muove tutte e tre le note dell'intervallo più breve tra le fondamentali)
print("\n# 9. Giro I–VI–II–V–I in stati fondamentali, salto più breve a ogni cambio")
for nome, radici in [("la maggiore", ["A", "F#", "B", "E", "A"]), ("do maggiore", ["C", "A", "D", "G", "C"])]:
    passi = [min((pitch.Pitch(b).pitchClass - pitch.Pitch(a).pitchClass) % 12, (pitch.Pitch(a).pitchClass - pitch.Pitch(b).pitchClass) % 12) for a, b in zip(radici, radici[1:])]
    print(f"  {nome}: passi delle fondamentali {passi} semitoni · tre note per accordo: {3 * sum(passi)} semitoni in tutto")


# ---- Seconda parte: controlli aggiunti durante la stesura del capitolo ----
from music21 import chord as _ch, pitch as _p, key as _k, harmony as _h, interval as _iv

def _nomi(ps):
    return " ".join(x.name.replace("#", "♯").replace("-", "♭") for x in ps)

print("\n== Tasti neri nella triade di tonica, e quale nota dell'accordo sono ==")
for t in ["C", "G", "F", "D", "A", "E", "B-", "B", "E-", "A-", "D-", "G-"]:
    c = _ch.Chord([_k.Key(t).pitchFromDegree(g) for g in (1, 3, 5)])
    ruoli = ["fondamentale", "terza", "quinta"]
    neri = [ruoli[i] for i, x in enumerate(c.pitches) if x.pitchClass in (1, 3, 6, 8, 10)]
    print(f"{t:3} {_nomi(c.pitches):12} neri: {len(neri)} {neri}")

# music21 scrive M9 la nona maggiore con settima maggiore, M7 la settima maggiore, ø7 il semidiminuito
_M21 = {"Dmaj9": "DM9", "Amaj7": "AM7", "A#m7b5": "A#ø7", "D#m7b5": "D#ø7"}
print("\n== Sigle con la nona ==")
for s in ["Dadd9", "D9", "Dmaj9", "Bm9", "Bm7", "E7", "F#m7", "Am7", "A6", "C#m7", "C#m6", "A#m7b5", "D#m7b5", "B11", "Amaj7", "G#7", "G#m", "B9"]:
    cs = _h.ChordSymbol(_M21.get(s, s))
    print(f"{s:8} {_nomi(cs.pitches)}")

def _pc(s): return {x.pitchClass for x in _h.ChordSymbol(_M21.get(s, s)).pitches}
print("Dmaj9 contiene la triade di la maggiore:", _pc("A") <= _pc("Dmaj9"))
print("F#m7 contiene la triade di la maggiore:", _pc("A") <= _pc("F#m7"))
print("Am7 contiene la triade di do maggiore:", _pc("C") <= _pc("Am7"))
print("Bm7 contiene la triade di re maggiore:", _pc("D") <= _pc("Bm7"))
print("A#m7b5 e C#m6 stesse note:", _pc("A#m7b5") == _pc("C#m6"))
print("A6 e F#m7 stesse note:", _pc("A6") == _pc("F#m7"))
print("C#m sopra si = C#m7:", (_pc("C#m") | {_p.Pitch('B').pitchClass}) == _pc("C#m7"))
print("C#m sopra la# = A#m7b5:", (_pc("C#m") | {_p.Pitch('A#').pitchClass}) == _pc("A#m7b5"))
print("C#m sopra la = Amaj7:", (_pc("C#m") | {_p.Pitch('A').pitchClass}) == _pc("Amaj7"))
print("la maggiore sopra si dentro B11:", (_pc("A") | {_p.Pitch('B').pitchClass}) <= _pc("B11"))
print("D#m7b5 = B9 senza fondamentale:", _pc("D#m7b5") == _pc("B9") - {_p.Pitch('B').pitchClass})

print("\n== Slash chord con basso estraneo: intervalli dal basso ==")
for sopra, basso in [("G", "A"), ("A", "B"), ("D", "E"), ("F", "G")]:
    b = _p.Pitch(basso + "2")
    ints = []
    for x in _h.ChordSymbol(sopra).pitches:
        y = _p.Pitch(x.name + "4")
        ints.append(_iv.Interval(b, y).semiSimpleName)
    print(f"{sopra}/{basso}: note {_nomi(_h.ChordSymbol(sopra).pitches)} sopra {basso}: {ints}")
for ton, sopra, basso in [("D", "G", "A"), ("A", "D", "E"), ("E", "A", "B"), ("C", "F", "G")]:
    k = _k.Key(ton)
    sens = k.pitchFromDegree(7)
    print(f"in {ton}: {sopra} = grado {k.getScaleDegreeFromPitch(_p.Pitch(sopra))}, {basso} = grado {k.getScaleDegreeFromPitch(_p.Pitch(basso))}; sensibile {sens.name} presente: {sens.pitchClass in (_pc(sopra) | {_p.Pitch(basso).pitchClass})}")

print("\n== Mano quasi ferma: F#m -> Bm7 -> E7 (senza quinta) ==")
print("do♯ fa♯ la sopra fa♯:", [_iv.Interval(_p.Pitch('F#2'), _p.Pitch(n)).semiSimpleName for n in ('C#4', 'F#4', 'A4')])
print("re fa♯ la sopra si:", [_iv.Interval(_p.Pitch('B2'), _p.Pitch(n)).semiSimpleName for n in ('D4', 'F#4', 'A4')])
print("do♯ fa♯ la sopra si:", [_iv.Interval(_p.Pitch('B2'), _p.Pitch(n)).semiSimpleName for n in ('C#4', 'F#4', 'A4')])
print("re sol♯ sopra mi:", [_iv.Interval(_p.Pitch('E2'), _p.Pitch(n)).semiSimpleName for n in ('D4', 'G#4')])

print("\n== Ritornello: bassi sol♯ la do♯ re♯ mi, passi in semitoni ==")
bs = [_p.Pitch(x) for x in ("G#2", "A2", "C#3", "D#3", "E3")]
print([int(bs[i + 1].ps - bs[i].ps) for i in range(4)])
kE = _k.Key("E")
for n in ("G#", "A", "C#", "D#", "B"):
    print(n, "grado", kE.getScaleDegreeFromPitch(_p.Pitch(n)), "di mi maggiore")
print("la♯ nella scala di mi maggiore:", _p.Pitch("A#").pitchClass in {x.pitchClass for x in kE.pitches})
print("relativa minore di mi maggiore:", kE.relative)

print("\n== Trasporto la -> do ==")
t = _iv.Interval(_p.Pitch("A3"), _p.Pitch("C4"))
print(t.niceName, t.semitones, "semitoni")
for s in ["A", "F#m", "Bm", "E", "E7", "D", "C#m"]:
    cs = _h.ChordSymbol(s); r = cs.root().transpose(t)
    print(f"{s:4} -> {r.name}{s.lstrip('ABCDEFG#-')}")

print("\n== Posizioni della triade di do tra do4 e do6 ==")
_n = [_p.Pitch(x) for x in ("C4", "E4", "G4", "C5", "E5", "G5", "C6")]
print([" ".join(y.nameWithOctave for y in _n[i:i + 3]) for i in range(len(_n) - 2)])
print("sol♯ maggiore -> la maggiore, passi delle tre voci:", [int(_p.Pitch(b).ps - _p.Pitch(a).ps) for a, b in (("G#4", "A4"), ("B#4", "C#5"), ("D#5", "E5"))])
print("Amaj7 sopra si: la è il grado", _k.Key("E").getScaleDegreeFromPitch(_p.Pitch("A")), "e si il grado", _k.Key("E").getScaleDegreeFromPitch(_p.Pitch("B")), "di mi maggiore")
