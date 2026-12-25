"""Le spiegazioni delle tappe 2-13 (cenno/js/spiega.js), senza aprire la pagina: pochi secondi.

  python3 tests/cenno_spiega.py

Controlla che ogni esercizio del percorso sia spiegato in tre passi, che nessuna parola del mestiere arrivi prima di essere stata
spiegata, che i testi non parlino di lezioni, e che note, dita, accordi e rimandi alle tappe siano quelli veri: le note le calcola
music21, le dita e gli accordi vengono da esercizi.json. Serve node e music21.
"""
import json, re, subprocess, sys, tempfile
from pathlib import Path
from music21 import chord, interval, key, pitch, roman, scale

RAD = Path(__file__).resolve().parent.parent
ERR = []


def ok(c, nome, che=None):
    if not c:
        ERR.append(nome); print("  NO ", nome, "" if che is None else che)
    return c


LEGGI = """
globalThis.localStorage = {getItem: () => null, setItem(){}};
const S = await import(%s), B = await import(%s);
const E = JSON.parse((await import("node:fs")).readFileSync(%s)).esercizi, D = E.find(e => e.id === "scale-tutte").widget.dita;
const out = {};
for (const id of Object.keys(S.SPIEGA)){ const e = E.find(x => x.id === id); if (!e){ out[id] = null; continue; } const c = structuredClone(e); delete c.avviso; const b = S.spiega(c, id, D);   // percorso.js toglie gli avvisi della lezione
  const fig = (b.fasi || []).map(f => { if (!b.figuraMia) return null; const s = B.figSpecOf(b, f.variante), F = B.buildFig(s, f.mano); return F.groups[0].steps.map(p => p.map(n => [n.h, n.m, n.nome, n.f])); });
  out[id] = {b, fig, prima: (e.fasi || []).length}; }
const senza = S.spiega(structuredClone(E.find(e => e.id === "scala-sol")), "scala-sol", null);
console.log(JSON.stringify({out, breve: S.BREVE, gruppi: S.GRUPPI, senza}));
"""


def leggi():
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "leggi.mjs"
        f.write_text(LEGGI % tuple(json.dumps(str(RAD / x)) for x in ("cenno/js/spiega.js", "cenno/js/blocchi.js", "cenno/dati/esercizi.json")))
        return json.loads(subprocess.run(["node", str(f)], capture_output=True, text=True, check=True).stdout)


# ---------- le note, in italiano ----------
NOTE = {"do": "C", "re": "D", "mi": "E", "fa": "F", "sol": "G", "la": "A", "si": "B"}
RE_NOTA = r"(?:do|re|mi|fa|sol|la|si)[♯♭]?"


def p21(n):
    return NOTE[n.rstrip("♯♭")] + n[len(n.rstrip("♯♭")):].replace("♯", "#").replace("♭", "-")


def it(p):
    nomi = {v: k for k, v in NOTE.items()}
    return nomi[p.step] + {0: "", 1: "♯", -1: "♭"}[int(p.alter)]


def scala(t):
    return [it(p) for p in scale.MajorScale(p21(t)).getPitches()[:7]]


def chiama(simbolo):
    """«F#m» → («fa♯», «minore»): il nome che i testi danno all'accordo."""
    m = re.match(r"([A-G])([#b]?)(.*)$", simbolo.split("/")[0].split(":")[0])
    n = {v: k for k, v in NOTE.items()}[m[1]] + m[2].replace("#", "♯").replace("b", "♭")
    return n + {"": "", "m": " minore", "7": "7"}[m[3]]


DATI = leggi(); OUT = DATI["out"]
PER = json.loads((RAD / "cenno/dati/percorso.json").read_text()); LIB = {e["id"]: e for e in json.loads((RAD / "cenno/dati/esercizi.json").read_text())["esercizi"]}
TAPPE = [(t["n"] + 1, t["esercizi"]) for t in PER["tappe"]]; TAPPA = {i: n for n, E in TAPPE for i in E}
ORDINE = [i for _, E in TAPPE for i in E]
testi = lambda b: [b["titolo"], b["scopo"], *b["testo"], b["occhio"], b.get("avviso") or "", *[f["nome"] for f in b.get("fasi", [])]]
pulito = lambda t: t.replace("\u2060", "")

# ---------- ci sono tutte, e in tre passi ----------
print("ogni esercizio del percorso")
ok(set(OUT) == set(ORDINE), "ha la sua spiegazione, e non ce ne sono di altri", set(OUT) ^ set(ORDINE))
for i in ORDINE:
    b = OUT[i]["b"]
    ok(len(b["testo"]) == 3 and all(20 < len(pulito(x)) <= 270 for x in b["testo"]), f"{i}: tre passi, nessuno troppo lungo", [len(x) for x in b["testo"]])
    ok(sum(len(pulito(x)) for x in b["testo"]) <= 560 and len(b["occhio"]) <= 230, f"{i}: sta in una schermata", (sum(map(len, b["testo"])), len(b["occhio"])))
    ok(b["spiegato"] and len(b["scopo"]) <= 95 and len(b["titolo"]) <= 60, f"{i}: titolo e scopo brevi", (len(b["titolo"]), len(b["scopo"])))
    ok(not re.search(r"'", " ".join(testi(b) + [y for x in b.get("parole", []) for y in x])), f"{i}: apostrofi curvi")

# ---------- le parole: spiegate prima di usarle, e nessun residuo della lezione ----------
print("le parole")
VIETATE = r"lezion|maestro|quaderno|§|moto parallelo|moto contrario|fondamental|triade|turnaround|tonica|dominante|sensibile|armatura|diteggiatur|in chiave|da confermare|quarti\b|2/4|1/4"
GERGO = {"clic": r"\bclic\b", "stesso verso": r"stesso verso", "a specchio": r"a specchio", "ottava": r"\bottav[ae]\b", "grado": r"\bgrad[oi]\b", "accordo": r"\baccord[oi]\b", "maggiore, minore, diminuito": r"\b(maggior[ei]|minor[ei]|diminuit[oi])\b",
         "semitono": r"\bsemiton[oi]\b", "diesis (♯)": r"♯|\bdiesis\b", "accordo sospeso (sus)": r"\bsus[24]\b|\bsospes[oi]\b", "sigle": r"\bsigl[ae]\b", "perno": r"\bperno\b", "quinta": r"\bquint[ae]\b", "passaggio del pollice": r"\bpassagg[io]o?\b",
         "basso": r"\bbasso\b", "giro": r"\bgir[oi]\b", "bemolle (♭)": r"♭|\bbemoll[ei]\b", "rigo": r"\brig(o|hi)\b", "tonalità": r"\btonalità\b", "giro pop": r"giro pop", "giro armonico": r"giro armonico", "settima (7)": r"\b(do|re|mi|fa|sol|la|si)7\b",
         "alterazioni": r"\balterazion[ei]\b", "sezione": r"\bsezion[ei]\b", "inganno": r"\binganno\b", "tono": r"\bton[oi]\b", "rivolto": r"\brivolt[oi]\b", "scala": r"\bscal[ae]\b"}
note_a_tutti = set(); prima_di = {}
for i in ORDINE:
    b = OUT[i]["b"]; P = b.get("parole", []); qui = {p.lower() for p, _ in P}
    ok(not qui & note_a_tutti, f"{i}: una parola si spiega una volta sola", qui & note_a_tutti)
    note_a_tutti |= qui
    tutto = pulito(" ".join(testi(b) + [s for _, s in P]))
    ok(not re.search(VIETATE, tutto, re.I), f"{i}: niente gergo né residui della lezione", re.findall(VIETATE, tutto, re.I))
    for g, r in GERGO.items():
        # in una scheda che viene prima «quinta», «settimo» come numeri d'ordine sono parole di tutti
        t = re.sub(r"quinta nota|alla quinta|dopo la quinta|quinto grado", "", tutto) if g == "quinta" else re.sub(r"il pollice che passa|porta il pollice", "", tutto)
        # «gira», «il polso non gira» non sono il giro di accordi; «andare al basso» non esiste nei testi
        if re.search(r, t if g != "maggiore, minore, diminuito" else t.replace("dal maggiore", ""), 0 if g in ("scala",) else re.I): ok(g in note_a_tutti, f"{i}: «{g}» è già spiegata")
GERGO_SENZA = set(GERGO) - note_a_tutti
ok(not GERGO_SENZA, "l'elenco delle parole è quello di spiega.js", GERGO_SENZA)
for n, t in DATI["breve"].items():
    ok(not re.search(VIETATE, t, re.I), f"tappa {n}: la riga che la presenta", t)
for g, s in DATI["gruppi"].items():
    G = next((e for t in PER["tipi"] for e in t["esercizi"] if e["id"] == g), None)
    ok(G and len(G["gradini"]) == len(s["gradini"]), f"gruppo {g}: tanti gradini quanti in percorso.json"); ok(not re.search(VIETATE, " ".join([s["breve"], *s["gradini"]]), re.I), f"gruppo {g}: niente gergo")

# ---------- i rimandi alle tappe ----------
print("i rimandi")
RIMANDI = {"letitbe": {7: "basso"}, "giri-pop-5": {7: "basso"}, "giri-armonico-5": {7: "basso-extra"}, "amore-la": {12: "amore-ab"}}
for i in ORDINE:
    n = {int(x) for x in re.findall(r"tappa (\d+)", " ".join(testi(OUT[i]["b"])))}
    ok(n == set(RIMANDI.get(i, {})) and all(TAPPA[e] == k for k, e in RIMANDI.get(i, {}).items()), f"{i}: la tappa citata è quella giusta", n)

# ---------- le scale: note, dita, armature ----------
print("le scale")
TON = {"C": "do", "G": "sol", "D": "re", "A": "la", "E": "mi", "B": "si", "F": "fa", "Bb": "si♭", "Eb": "mi♭", "Ab": "la♭", "Db": "re♭", "Gb": "sol♭"}
DITA = LIB["scale-tutte"]["widget"]["dita"]
for i in ("scala-sol", "scala-sol-insieme", "scale-cinque", "scale-cinque-insieme", "scale-fa-si", "scale-neri"):
    b = OUT[i]["b"]
    for f, passi in zip(b["fasi"], OUT[i]["fig"]):
        t = TON[f["variante"]]; S = scala(t); ott = 2 if i == "scale-fa-si" else 1; nomi = [S[k % 7] for k in range(7 * ott + 1)]; nomi += nomi[-2::-1]
        for h in f["mano"]:
            mie = [n for p in passi for n in p if n[0] == h]
            ok([n[2] for n in mie] == nomi, f"{i}, {f['nome']}: le note della scala di {t}, su e giù", [n[2] for n in mie])
            ok(all(pitch.Pitch(p21(n[2])).pitchClass == n[1] % 12 for n in mie), f"{i}, {f['nome']}: il tasto acceso è quello della nota")
            altezze = [n[1] for n in mie][:7 * ott + 1]; ok(altezze == sorted(altezze) and altezze[-1] - altezze[0] == 12 * ott, f"{i}, {f['nome']}: sale di {ott} ottave")
            if ott == 1: ok("-".join(str(n[3]) for n in mie[:8]) == DITA[f["variante"]]["d" if h == "r" else "s"], f"{i}, {f['nome']}: le dita dell'esercizio")
            ok(not any(n[1] % 12 in (1, 3, 6, 8, 10) for n in mie if n[3] == 1), f"{i}, {f['nome']}: il pollice solo sui bianchi")
        ok(len(f["mano"]) == 1 or all(len(p) == 2 and p[0][1] - p[1][1] == 12 for p in passi), f"{i}, {f['nome']}: le mani a un'ottava")
    # volte: quante erano, per mano
    ok(sum(len(f["mano"]) * f["rip"] for f in b["fasi"]) >= OUT[i]["prima"], f"{i}: le volte")
due = {("F", "r"): "1-2-3-4-1-2-3-1-2-3-4-1-2-3-4", ("B", "l"): "4-3-2-1-4-3-2-1-3-2-1-4-3-2-1"}   # scritte per esteso in esercizi.json
for (t, h), d in due.items():
    ok(d in LIB["scale-fa-si"]["testo"], f"{TON[t]}: le dita su due ottave stanno nell'esercizio")
    k = next(k for k, f in enumerate(OUT["scale-fa-si"]["b"]["fasi"]) if f["variante"] == t and f["mano"] == h)
    ok("-".join(str(p[0][3]) for p in OUT["scale-fa-si"]["fig"][k][:15]) == d, f"{TON[t]}: e sono quelle accese")
vol = lambda t: [x for x in DITA[t].values()]
ok(all(d[0] not in "15" and d[-1] not in "15" for t in ("Bb", "Eb", "Ab", "Db", "Gb") for d in vol(t)), "dai tasti neri non si comincia né si finisce col pollice o col mignolo")
ok(len({(DITA[t]["d"], DITA[t]["s"]) for t in "CGDAE"}) == 1, "le dita sono uguali per le cinque scale")
ok(DITA["F"]["s"] == DITA["B"]["d"].replace(DITA["B"]["d"], DITA["C"]["s"]) and DITA["B"]["d"] == DITA["C"]["d"], "in fa la sinistra, in si la destra fanno come sempre")
ok([key.Key(p21(t)).sharps for t in ("si♭", "mi♭", "la♭", "re♭", "sol♭")] == [-2, -3, -4, -5, -6], "i bemolle sono 2, 3, 4, 5, 6")
ok(len([n for n in scala("si") if "♯" in n]) == 5 and [n for n in scala("fa") if "♭" in n] == ["si♭"], "si usa i cinque neri, fa uno")
# il passaggio in la e in mi: le note e le dita dette nel testo
P = OUT["passaggio-neri"]
attese = [["si", "do♯", "re"], ["fa♯", "sol♯", "la"], ["re", "mi", "fa♯"], ["la", "si", "do♯"]]
for f, passi, a in zip(P["b"]["fasi"], P["fig"], attese):
    ok([p[0][2] for p in passi] == a + a[1::-1] and [p[0][3] for p in passi[:3]] == ([2, 3, 1] if f["mano"] == "r" else [2, 1, 3]), f"passaggio-neri, {f['nome']}: note e dita", passi)
    ok(", ".join(a) in " ".join(P["b"]["testo"]), f"passaggio-neri: {', '.join(a)} nel testo")

# ---------- ciò che i testi dicono ----------
print("note e accordi detti nei testi")
T = {i: pulito(" ".join(OUT[i]["b"]["testo"] + [OUT[i]["b"]["occhio"], OUT[i]["b"].get("avviso") or ""] + [s for _, s in OUT[i]["b"].get("parole", [])])) for i in ORDINE}
def dice(i, frase): return ok(frase in T[i], f"{i}: dice «{frase}»")
def tre(t, g): s = scala(t); return [s[(g + k) % 7] for k in (0, 2, 4)]
dice("scala-sol", ", ".join(scala("sol") + ["sol"])); dice("gradi-re", ", ".join(scala("re")))
dice("gradi-do", f"sul primo {', '.join(tre('do', 0))}; sul secondo {', '.join(tre('do', 1))}"); dice("gradi-re", f"sul primo grado {', '.join(tre('re', 0))}"); dice("gradi-re", f"sul quinto grado l’accordo è {', '.join(tre('re', 4))}")
qual = {g: roman.RomanNumeral(r, key.Key("C")).quality for g, r in enumerate(["I", "ii", "iii", "IV", "V", "vi", "viio"], 1)}
for t in TON.values():
    q = [chord.Chord([p21(x) for x in tre(t, g)]).quality for g in range(7)]
    ok(q == ["major", "minor", "minor", "major", "major", "minor", "diminished"], f"{t}: I, IV, V maggiori, II, III, VI minori, VII diminuito", q)
def semitoni(a): p = [pitch.Pitch(p21(x)) for x in a]; return [(p[k + 1].pitchClass - p[k].pitchClass) % 12 for k in range(2)]
ok([semitoni(tre("do", g)) for g in (0, 1, 6)] == [[4, 3], [3, 4], [3, 3]], "maggiore 4 e 3, minore 3 e 4, diminuito 3 e 3")
# le quinte e i diesis
cerchio = ["do"]
while len(cerchio) < 13: cerchio.append(it(pitch.Pitch(p21(cerchio[-1])).transpose("P5")) if cerchio[-1] != "fa♯" else "re♭")
dice("quinte", ", ".join(cerchio[:12])); ok(cerchio[12] == "do" and pitch.Pitch("C#").pitchClass == pitch.Pitch("D-").pitchClass, "dopo dodici quinte si torna a do")
ok([chiama(a) for a in LIB["quinte"]["giri"][0]["accordi"]] == cerchio[:12], "le quinte sono gli accordi dell'esercizio")
ordine = ["fa♯", "do♯", "sol♯", "re♯"]
for k, t in enumerate(["do", "sol", "re", "la", "mi"]):
    d = [it(p) for p in key.Key(p21(t)).alteredPitches]; ok(d == ordine[:k], f"{t}: i diesis, nell'ordine", d)
    if k: ok(interval.Interval(pitch.Pitch(p21(d[-1]) + "4"), pitch.Pitch(p21(t) + "4")).semitones in (1, -11), f"{t}: il diesis nuovo è il tasto a sinistra della partenza")
dice("armature-rigo", ", ".join(ordine)); dice("amore-la", "tre: fa♯, do♯ e sol♯")
A = T["scale-cinque"]; ok(all(x in A for x in ("sol fa♯ ·", "re fa♯, do♯ ·", "la fa♯, do♯, sol♯ ·", "mi fa♯, do♯, sol♯, re♯.")), "le soluzioni di scale-cinque")
# gli accordi dei giri, nell'ordine in cui il testo li dice
G = {i: {g["id"]: [chiama(a) for a in g["accordi"]] for g in LIB[i].get("giri", [])} for i in ORDINE}
ok(G["basso"]["quattro"] == ["do", "sol", "la minore", "fa"], "i quattro accordi"); dice("basso", "do, sol, la minore e fa"); dice("giri-pop-5", "do, sol, la minore, fa"); dice("basso-extra", "do, sol, la minore, fa")
ok(LIB["basso"]["giri"][1]["accordi"] == ["C", "G", "Am", "F:2", "F/E:1", "F/D:1", "C"], "la discesa: fa per due clic, mi, re, do")
dice("basso-extra", ", ".join(G["basso-extra"]["girodo"])); dice("giri-armonico-5", ", ".join(G["giri-armonico-5"]["arm-C"])); dice("giri-pop-5", "in sol diventano " + ", ".join(G["giri-pop-5"]["pop-G"]))
ok(G["letitbe"]["letitbe"] == ["do", "sol", "la minore", "fa", "do", "sol", "fa", "fa", "fa", "do", "la minore", "sol", "fa", "do", "do", "sol", "fa", "fa", "fa", "do"], "Let It Be, come nel testo")
ok(G["amore-la"]["amore-la"][:4] == ["la", "fa♯ minore", "si minore", "mi7"], "amore-la: il giro armonico in la")
ok(LIB["amore-ab"]["giri"][0]["accordi"] == ["A", "F#m", "Bm", "E7", "D", "E", "A", "E:2", "F#m:2", "Bm", "E7"] and G["amore-ab"]["amore-B"] == ["re", "mi7", "la", "do♯ minore"] * 2 + ["re", "mi7"], "amore-ab, sezione A e B, come nel testo")
ok(len(set(tre("la", 0)) & set(tre("la", 5))) == 2, "la e fa♯ minore: due note su tre in comune")
ok(G["danzare-giro"]["dz-Bb"] == ["si♭", "sol minore", "mi♭", "si♭", "fa", "sol minore", "mi♭"] and [g["ton"] for g in LIB["danzare-giro"]["giri"]] == ["Bb", "C", "D", "E"], "danzare-giro, come nel testo")
ok(all((pitch.Pitch(b).pitchClass - pitch.Pitch(a).pitchClass) % 12 == 2 for a, b in (("B-", "C"), ("C", "D"), ("D", "E"), ("G", "A"), ("E-", "F"))), "ogni tonalità un tono sopra")
sett = [it(p) for p in chord.Chord(["E3", "G#3", "B3", "D4"]).pitches]; dice("amore-la", "mi7 è " + ", ".join(sett)); ok(sett[-1] in scala("la"), "la settima di mi7 è nella scala di la")
dice("danzare-giro", "si♭, sol minore, mi♭; poi si♭, fa, sol minore, mi♭"); ok(all(" " not in c and "7" not in c for c in G["quinte"]["cerchio"]), "le quinte sono tutte maggiori")
P5 = LIB["perno"]["varianti"]; ok(all(next(v for v in P5 if v["id"] == k)["figura"]["mani"]["l"]["dita"][next(v for v in P5 if v["id"] == k)["figura"]["mani"]["l"]["seq"][0]] == d for k, d in (("mignolo", 5), ("pollice", 1))), "il perno della sinistra: salendo il mignolo, scendendo il pollice")
ok([f["variante"] for f in LIB["perno"]["fasi"] if f["mano"] == "l"] == ["mignolo", "pollice"], "e le fasi sono in quest'ordine: sale, scende")
# le figure rimaste com'erano, raccontate dal testo
def suona(i, var, h, n=None):
    s = next(v for v in LIB[i]["varianti"] if v["id"] == var)["figura"] if var else LIB[i]["figura"]; H = s["mani"][h]
    BI = "CDEFGAB"; L, o = H["base"][0], int(H["base"][-1]); seq = H.get("seq") or s["seq"]
    return [it(pitch.Pitch(BI[(BI.index(L) + H["tasti"][k]) % 7])) for k in seq][:n]
ok(suona("hanon", None, "r", 5) == ["do", "mi", "fa", "sol", "la"] and LIB["hanon"]["figura"]["gruppi"] == 8 and LIB["hanon"]["figura"]["mani"]["l"]["dita"] == [5, 4, 3, 2, 1], "la mano a onda, come nel testo")
ok(suona("medio", "dritto", "r") == "fa sol la sol fa re mi".split() and suona("medio", "contrario", "r") == "do si la si do mi re".split() == suona("medio", "contrario", "l"), "la partenza dal medio, come nel testo")
ok(suona("perno", "pollice", "r", 9) == "do re do mi do fa do sol do".split() and suona("perno", "mignolo", "r", 9) == "do si do la do sol do fa do".split(), "il dito perno, come nel testo")
ok(suona("cinque", "parallelo", "r") == "do re mi fa sol fa mi re".split() and suona("cinque", "contrario", "l", 5) == "sol fa mi re do".split(), "le cinque dita, come nel testo")
RV = LIB["rivolto-vicino"]["figura"]["mani"]["r"]["note"]; R = [[RV[k]["m"] for k in g] for g in LIB["rivolto-vicino"]["figura"]["seq"]]
ok([sum(x != y for x, y in zip(sorted(a), sorted(b))) for a, b in zip(R, R[1:])][0] == 1 and all(abs(x - y) <= 2 for a, b in zip(R, R[1:]) for x, y in zip(sorted(a), sorted(b))), "il rivolto più vicino: un dito solo, poi al più due tasti", R)
nomi = [v["id"] for v in LIB["rivolti-arpeggio"]["varianti"]]; ok([t for t in nomi if not any("♯" in n or "♭" in n for n in tre(TON[t], 0))] == ["C", "G", "F"], "gli accordi senza tasti neri: do, sol, fa")

# ---------- se le dita non ci sono, si torna ai dati; e i nomi delle fasi non slittano ----------
ok(not DATI["senza"].get("figuraMia") and DATI["senza"]["fasi"] == LIB["scala-sol"]["fasi"] and DATI["senza"]["spiegato"], "senza le dita resta l'esercizio com'era, spiegato")
for i in ORDINE:
    if not OUT[i]["b"].get("figuraMia"): ok(len(OUT[i]["b"]["fasi"]) == OUT[i]["prima"] and [{k: v for k, v in f.items() if k != "nome"} for f in OUT[i]["b"]["fasi"]] == [{k: v for k, v in f.items() if k != "nome"} for f in LIB[i]["fasi"]], f"{i}: le fasi sono quelle di esercizi.json, cambia solo il nome")

print("TUTTO OK" if not ERR else f"\n{len(ERR)} controlli non passati")
sys.exit(1 if ERR else 0)
