"""Calcoli del 25/12/2026: i pollici a mani unite nelle dodici scale maggiori e le note citate nelle righe
«Alla tastiera» ed «Errore tipico» aggiunte ai capitoli 1-7. Uscita in 2026-12-25-pollici-e-prove-calcoli.txt."""
from music21 import scale, pitch, interval, chord, key
IT = dict(C="do", D="re", E="mi", F="fa", G="sol", A="la", B="si")
def it(p): return IT[p.step] + {0: "", 1: "♯", -1: "♭"}[int(p.alter)]
nero = lambda p: p.pitchClass in (1, 3, 6, 8, 10)
# --- 1. pollici: diteggiature salendo su due ottave (15 note); la prima ottava è quella dei §1.2, §6.1 e §6.2
D = "123123412312345"; S = "543213214321321"
DITA = {"C": (D, S), "G": (D, S), "D": (D, S), "A": (D, S), "E": (D, S),
        "F": ("123412312341234", S), "B": (D, "432143213214321"),
        "B-": ("212312341231234", "321432132143213"), "E-": ("212341231234123", "321432132143213"),
        "A-": ("231231234123123", "321432132143213"), "D-": ("231234123123412", "321432132143213"),
        "G-": ("234123123412312", "432132143213214")}
print("1. Pollici a mani unite, moto parallelo, due ottave salendo")
for t, (d, s) in DITA.items():
    n = scale.MajorScale(t).getPitches(t + "3", t + "5")
    assert len(n) == len(d) == len(s) == 15, t
    for m, x in (("destra", d), ("sinistra", s)):
        assert not any(c == "1" and nero(p) for c, p in zip(x, n)), (t, m, "pollice su un tasto nero")
    pd = [i for i, c in enumerate(d) if c == "1"]; ps = [i for i, c in enumerate(s) if c == "1"]
    ins = [i for i in pd if i in ps]
    nd, ns = sorted({i % 7 for i in pd}), sorted({i % 7 for i in ps})
    print(f"  {it(pitch.Pitch(t)):4} destra: {[it(n[i]) for i in nd]}  sinistra: {[it(n[i]) for i in ns]}  insieme su: {[it(n[i]) for i in ins]} (posti {[i + 1 for i in ins]})")
# --- 2. accordi e intervalli citati
print("2. Accordi citati nelle righe nuove")
for nomi, atteso in [("E G C", "do in primo rivolto"), ("C F A-", "fa minore, secondo rivolto"), ("G B D F", "G7"), ("G B D F#", "Gmaj7"),
                     ("C D G", "Csus2"), ("C E G D", "Cadd9"), ("C F G", "Csus4"), ("C E G#", "aumentata"), ("C E- G-", "diminuita"), ("G B D", "sol, IV di re"),
                     ("G B- D", "sol minore"), ("F# A C# E", "F#m7"), ("A C E G", "Am7"), ("C# E G", "VII di re"), ("B D F#", "V minore di mi minore"), ("B D# F#", "V maggiore di mi minore")]:
    note = []  # ogni nota sopra la precedente, così il rivolto è quello scritto
    for x in nomi.split():
        q = pitch.Pitch(x + "3")
        while note and q <= note[-1]: q.octave += 1
        note.append(q)
    c = chord.Chord(note); print(f"  {nomi:10} -> {c.root().name:3} {c.commonName:32} rivolto {c.inversion()}   [{atteso}]")
print("3. Intervalli citati (semitoni)")
for a, b in [("C4", "E-4"), ("C4", "E4"), ("C4", "F4"), ("C4", "G4"), ("B3", "F4"), ("B3", "F#4"), ("F4", "B4"), ("B4", "F5"), ("E4", "F#4"), ("B4", "F#5"), ("A-4", "A4")]:
    i = interval.Interval(pitch.Pitch(a), pitch.Pitch(b)); print(f"  {a}-{b}: {i.semitones} {i.niceName}")
print("4. Quinte dai tasti: colore diverso da quello della fondamentale")
for pc in ["C", "D-", "D", "E-", "E", "F", "F#", "G", "A-", "A", "B-", "B"]:
    p = pitch.Pitch(pc + "4"); q = p.transpose("P5")
    if nero(p) != nero(q): print("  ", it(p), "->", it(q))
print("5. Armature:", {it(pitch.Pitch(k)): [it(x) for x in key.Key(k).alteredPitches] for k in ["C", "G", "D", "A", "E-", "F#", "G-"]}, "mi minore:", [it(x) for x in key.Key("e").alteredPitches], "la minore:", key.Key("a").alteredPitches)
print("6. Posizione a cinque dita, stessa nota, somma delle dita:", [a + b for a, b in zip((1, 2, 3, 4, 5), (5, 4, 3, 2, 1))], "· 3/2*4/3 =", 3 / 2 * 4 / 3)
w = [pitch.Pitch(x) for x in "G4 A4 B4 C5 D5 E5 F5 G5".split()]
print("7. Sol-sol sui soli tasti bianchi, semitoni:", [int(b.ps - a.ps) for a, b in zip(w, w[1:])], "· re-re:", [int(b.ps - a.ps) for a, b in zip([pitch.Pitch(x) for x in "D4 E4 F4 G4 A4 B4 C5 D5".split()], [pitch.Pitch(x) for x in "E4 F4 G4 A4 B4 C5 D5".split()])])
g = "G"; print("8. Triadi sui gradi di sol:", [f"{it(chord.Chord([key.Key(g).pitchFromDegree((n + k) % 7 + 1) for k in (0, 2, 4)]).root())} {chord.Chord([key.Key(g).pitchFromDegree((n + k) % 7 + 1) for k in (0, 2, 4)]).quality}" for n in range(7)])
print("9. Il re come grado:", {it(pitch.Pitch(t)): scale.MajorScale(t).getScaleDegreeFromPitch("D") for t in ["D", "A", "G"]})
