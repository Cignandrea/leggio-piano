"""Calcolo per il §6.6: gli accordi di «Voglio vederti danzare» (Franco Battiato, Giusto Pio) nelle cinque tonalità.
Accordi presi dalla scheda di Accordi e Spartiti (letta il 5/12/2026), in sigla; nessun testo. music21."""
import music21 as m
from music21 import key, harmony, roman, pitch, interval
print("music21", m.VERSION_STR)
IT = {'C': 'do', 'D': 're', 'E': 'mi', 'F': 'fa', 'G': 'sol', 'A': 'la', 'B': 'si'}
def it(p):
    p = pitch.Pitch(p) if isinstance(p, str) else p
    alt = p.accidental.name if p.accidental else ''
    return IT[p.step] + {'': '', 'sharp': '♯', 'flat': '♭', 'natural': ''}.get(alt, '?')
def cs(s):  # sigla della scheda (italiana) -> ChordSymbol
    import re
    n = {'DO': 'C', 'RE': 'D', 'MI': 'E', 'FA': 'F', 'SOL': 'G', 'LA': 'A', 'SI': 'B'}
    x = re.match(r'(DO|RE|MI|FA|SOL|LA|SI)(#|b)?(m)?$', s)
    return harmony.ChordSymbol(n[x.group(1)] + (x.group(2) or '').replace('b', '-') + (x.group(3) or ''))
PARTI = [  # (tonalità, sezione, accordi nell'ordine della scheda)
    ('B-', 'giro', "SIb SOLm MIb SIb FA SOLm MIb"),
    ('B-', 'strofa', "SIb FA DOm SOLm SIb FA SIb MIb FA"),
    ('B-', 'ritornello', "SIb FA SOLm MIb SIb FA SOL"),
    ('C', 'giro', "DO LAm FA DO SOL LAm FA"),
    ('C', 'strofa ×2', "DO SOL REm LAm DO SOL DO FA SOL DO SOL REm LAm DO SOL LA"),
    ('D', 'giro', "RE SIm SOL RE LA SIm SOL"),
    ('D', 'ritornello', "RE LA SIm SOL RE LA SI"),
    ('E', 'strofa ×2', "MI SI FA#m DO#m MI SI MI LA SI MI SI FA#m DO#m MI SI DO#"),
    ('F#', 'coda (a tempo di valzer)', "FA# RE#m SI FA# DO# RE#m SI"),
]
print("\n1. Gradi di ogni accordo nella sua tonalità (maiuscolo = maggiore, minuscolo = minore)")
for t, sez, acc in PARTI:
    k = key.Key(t)
    print(f"  {it(t):4s} {sez:26s}", ' '.join(roman.romanNumeralFromChord(cs(a), k).figure for a in acc.split()))
print("\n2. Le tonalità salgono di un tono per volta")
ks = ['B-', 'C', 'D', 'E', 'F#']
for a, b in zip(ks, ks[1:]):
    i = interval.Interval(pitch.Pitch(a + '4'), pitch.Pitch(b + ('5' if b in ('C',) and a == 'B-' else '4')))
    print(f"  {it(a)} → {it(b)}: {i.niceName}, {i.semitones} semitoni")
tot = interval.Interval(pitch.Pitch('B-4'), pitch.Pitch('F#5'))
print(f"  da si♭ a fa♯: {tot.semitones} semitoni = {tot.semitones // 2} toni ({tot.niceName})")
print("\n3. L'accordo ponte: ultimo accordo di una parte, primo grado della successiva")
for vecchia, ponte, nuova in [('B-', 'SOL', 'C'), ('C', 'LA', 'D'), ('D', 'SI', 'E'), ('E', 'DO#', 'F#')]:
    c = cs(ponte); kv, kn = key.Key(vecchia), key.Key(nuova)
    fuori = [it(p) for p in c.pitches if p.name not in [q.name for q in kv.pitches]]
    diat = roman.RomanNumeral(roman.romanNumeralFromChord(c, kv).romanNumeral.lower(), kv)
    terza = c.third
    print(f"  {ponte:4s} = {' '.join(it(p) for p in c.pitches)} · in {it(vecchia)}: {roman.romanNumeralFromChord(c, kv).figure} maggiore"
          f" (la scala darebbe {' '.join(it(p) for p in diat.pitches)}, minore) · nota fuori scala: {fuori}"
          f" · in {it(nuova)}: {roman.romanNumeralFromChord(c, kn).figure} · la terza {it(terza)} è la sensibile di {it(nuova)}: {kn.getLeadingTone().name == terza.name}")
print("\n4. Il giro: la seconda metà è il giro pop I–V–VI–IV; la prima è I–VI–IV")
k = key.Key('B-')
print("  in si♭:", ' '.join(roman.romanNumeralFromChord(cs(a), k).figure for a in "SIb FA SOLm MIb".split()))
print("\n5. Tabella del paragrafo: I, II, IV, V, VI e ponte (= V della tonalità successiva)")
TON = ['B-', 'C', 'D', 'E', 'F#']
for i, t in enumerate(TON):
    k = key.Key(t)
    cel = [roman.RomanNumeral(g, k) for g in ('I', 'ii', 'IV', 'V', 'vi')]
    sig = [c.root().name.replace('#', '♯').replace('-', '♭') + ('m' if c.quality == 'minor' else '') for c in cel]
    ponte = key.Key(TON[i + 1]).pitchFromDegree(5).name.replace('#', '♯') if i + 1 < len(TON) else '—'
    print(f"  {it(t):4s}", ' | '.join(sig), '| ponte', ponte)
print("\n6. Do maggiore e la scala di si♭")
c = harmony.ChordSymbol('C'); sb = [p.name for p in key.Key('B-').pitches]
print("  do maggiore =", ' '.join(it(p) for p in c.pitches), "· note fuori dalla scala di si♭:", [it(p) for p in c.pitches if p.name not in sb],
      "· il II di si♭ è", roman.RomanNumeral('ii', key.Key('B-')).root().name.replace('-', '♭'), roman.RomanNumeral('ii', key.Key('B-')).quality)
