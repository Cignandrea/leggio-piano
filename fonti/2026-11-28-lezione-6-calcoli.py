"""Calcolo della teoria del capitolo 6 (lezione del 28/11/2026). music21."""
import music21 as m
from music21 import key, scale, chord, roman, pitch, interval
print("music21", m.VERSION_STR)
IT={'C':'do','D':'re','E':'mi','F':'fa','G':'sol','A':'la','B':'si'}
def it(p):
    p=pitch.Pitch(p) if isinstance(p,str) else p
    return IT[p.step]+{'#':'♯','-':'♭','':''}.get(p.accidental.modifier if p.accidental else '','?')
print("\n1. Armature e note delle scale")
for t in ['F','B','B-','E-','A-','D-','G-']:
    k=key.Key(t); ps=k.getScale().getPitches(t+'4',t+'5')
    print(f"  {it(t)} maggiore: {k.sharps:+d} ·", ' '.join(it(p) for p in ps), '· alterazioni:', ' '.join(it(p) for p in k.alteredPitches))
print("\n2. Bemolle per quarte: da do, sei quarte giuste in su")
p=pitch.Pitch('C4'); r=[]
for i in range(6):
    p=interval.Interval('P4').transposePitch(p); r.append(f"{it(p)} ({key.Key(p.name).sharps:+d})")
print("  ", ' → '.join(r), "· sol♭ e fa♯ enarmonici:", pitch.Pitch('G-4').ps==pitch.Pitch('F#4').ps)
print("\n3. Diteggiature (un'ottava salendo): il pollice cade sempre su un tasto bianco? primo e ultimo dito")
D={'fa':('F',"12341234","54321321"),'si':('B',"12312345","43214321"),'si♭':('B-',"21231234","32143213"),
   'mi♭':('E-',"21234123","32143213"),'la♭':('A-',"23123123","32143213"),'re♭':('D-',"23123412","32143213"),'sol♭':('G-',"23412312","43213214")}
for n,(t,rh,lh) in D.items():
    ps=key.Key(t).getScale().getPitches(t+'4',t+'5')
    for mano,dita in (('destra',rh),('sinistra',lh)):
        neri_pollice=[it(p) for p,d in zip(ps,dita) if d=='1' and p.accidental and p.accidental.alter!=0 and p.ps%12 in (1,3,6,8,10)]
        quarto=[it(p) for p,d in zip(ps,dita) if d=='4']
        # validità: salendo, a destra le dita crescono di 1 oppure tornano a 1 (pollice sotto); a sinistra calano di 1 oppure da 1 passano a 3 o 4 (dito sopra)
        ok=all((int(b)==int(a)+1 or b=='1') for a,b in zip(dita,dita[1:])) if mano=='destra' else all((int(b)==int(a)-1 or (a=='1' and b in '34')) for a,b in zip(dita,dita[1:]))
        print(f"  {n:5s} {mano:8s} {'-'.join(dita)} · pollice su nero: {neri_pollice or 'mai'} · 4º dito su: {quarto} · sequenza valida: {ok} · estremi: {dita[0]},{dita[-1]}")
print("\n4. Gradi di la maggiore")
k=key.Key('A')
for g in ['I','vi','ii','V7','IV','V','iii']:
    rn=roman.RomanNumeral(g,k); print(f"  {g:3s} {rn.figure:3s} → {rn.root().name.replace('-','b')}{'m' if rn.quality=='minor' else ''}{'7' if '7' in g else ''}: ", ' '.join(it(p) for p in rn.pitches))
e7=roman.RomanNumeral('V7',k); t=interval.Interval(e7.third,e7.seventh)
print("  mi7: terza–settima =",t.name, t.semitones,"semitoni (tritono) · la terza sol♯ è la sensibile di la:", e7.third.name=='G#')
print("  settima minore sopra mi:", it(interval.Interval('m7').transposePitch(pitch.Pitch('E4'))), "· settima maggiore:", it(interval.Interval('M7').transposePitch(pitch.Pitch('E4'))))
def pc(l): return {pitch.Pitch(x).pitchClass for x in l}
A=['A','C#','E']; Fm=['F#','A','C#']; Bm=['B','D','F#']; Dd=['D','F#','A']; Cm=['C#','E','G#']; E=['E','G#','B']
print("  note comuni la/fa♯m:",len(pc(A)&pc(Fm)),"· si m/re:",len(pc(Bm)&pc(Dd)),"· la/do♯m:",len(pc(A)&pc(Cm)),"· mi/do♯m:",len(pc(E)&pc(Cm)))
print("  fa♯m7 e la6 stesse note:", pc(['F#','A','C#','E'])==pc(['A','C#','E','F#']))
print("  fa♯m7 senza la terza con la nona (fa♯7sus2):", ' '.join(it(p) for p in ['F#','G#','C#','E']))
print("\n5. Lo stesso giro I–VI–II–V salito di un tono, quattro volte, da si♭")
t0=pitch.Pitch('B-3')
for i in range(5):
    kk=key.Key(t0.transpose(2*i).name); print("  ", it(kk.tonic), "maggiore:", ' '.join(roman.RomanNumeral(g,kk).root().name.replace('-','♭').replace('#','♯')+('m' if g.islower() else '') for g in ['I','vi','ii','V']))
