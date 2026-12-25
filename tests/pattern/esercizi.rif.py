"""Valori di riferimento per pattern/motori/esercizi.js: ogni fase di ogni esercizio «a figura» della ginnastica delle dita
(esercizi.json), espansa in note con un'implementazione indipendente. I tasti bianchi si contano con music21 (diatonicNoteNum),
nomi e tasti MIDI li dà music21. Dai passi si ricavano i fatti che la riga di lettura dice:
- dito fermo: lo stesso tasto a ogni nota pari del gruppo, mai a quelle dispari; le altre dita si allontanano di un tasto per volta;
- la figura si ripete: ogni gruppo è il primo spostato di «passo» tasti bianchi, nota per nota;
- un dito per tasto / salti: tasti delle dita vicine (1-2, 2-3 …);
- le due mani: regressione esatta destra = a·sinistra + b, su frazioni (a = 1 parallele, a = −1 a specchio).
Uso: python3 tests/pattern/esercizi.rif.py  → riscrive tests/pattern/esercizi.rif.json"""
import json, pathlib
from fractions import Fraction as F
from music21 import pitch

ROOT = pathlib.Path(__file__).resolve().parents[2]
IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
AREA = "Ginnastica delle dita"

def da_dnn(d):
    p = pitch.Pitch(); p.diatonicNoteNum = d
    return p
def nome(p): return "do centrale" if p.midi == 60 else IT[p.step]

def mano(fig, h):
    H = fig["mani"][h]; seq = H.get("seq") or fig["seq"]
    L, G, passo = len(fig["seq"]), max(1, fig.get("gruppi") or 1), fig.get("passo") or 1
    d0 = pitch.Pitch(H["base"]).diatonicNoteNum
    out = []
    for g in range(G):
        for k in range(L):
            for j in (seq[k] if isinstance(seq[k], list) else [seq[k]]):
                if not (0 <= j < len(H["tasti"])): continue
                p = da_dnn(d0 + g * passo + H["tasti"][j])
                out.append({"i": g * L + k, "g": g, "k": k, "j": j, "dnn": p.diatonicNoteNum, "midi": p.midi, "nome": nome(p), "dito": H["dita"][j]})
    return out

def forma(fig, h):
    H = fig["mani"][h]; n = mano(fig, h); L, G, passo = len(fig["seq"]), max(1, fig.get("gruppi") or 1), fig.get("passo") or 1
    g0 = {}
    for x in n:
        if x["g"] == 0: g0.setdefault(x["k"], x)
    g0 = [g0[k] for k in sorted(g0)]
    fermo = None
    pari, disp = g0[0::2], g0[1::2]
    if L >= 5 and len({x["midi"] for x in pari}) == 1 and all(x["midi"] != pari[0]["midi"] for x in disp):
        dist = [abs(x["dnn"] - pari[0]["dnn"]) for x in disp]; top = dist.index(max(dist))
        su = dist[:top + 1] == list(range(1, max(dist) + 1)); giu = dist[top:] == list(range(max(dist), max(dist) - len(dist[top:]), -1))
        fermo = {"midi": pari[0]["midi"], "nome": pari[0]["nome"], "dito": pari[0]["dito"], "allontana": su and giu,
                 "coppie": [f"{pari[0]['dito']}-{x['dito']}" for x in disp[:top + 1]]}
    # dita vicine su tasti non vicini
    per_dito = sorted(zip(H["dita"], H["tasti"]))
    salti = []
    for (d1, t1), (d2, t2) in zip(per_dito, per_dito[1:]):
        if abs(t2 - t1) == 2: salti.append(d1 if d2 == g0[0]["dito"] else d2)
    usati = sorted({H["tasti"][x["j"]] for x in g0})
    vicini = all(b - a == 1 for a, b in zip(usati, usati[1:]))
    # ripetizione: ogni gruppo = il primo spostato di g·passo tasti bianchi
    ripete = None
    if G > 1:
        base = [x for x in n if x["g"] == 0]
        ok = all([y["dnn"] for y in n if y["g"] == g] == [x["dnn"] + g * passo for x in base] for g in range(G))
        ultimo = next(x for x in n if x["g"] == G - 1)
        ripete = {"volte": G, "passo": passo, "esatta": ok, "da": IT[da_dnn(g0[0]["dnn"]).step], "a": IT[da_dnn(ultimo["dnn"]).step]}
    lontano = max(g0, key=lambda x: (abs(x["dnn"] - g0[0]["dnn"]), -x["k"]))
    return {"fermo": fermo, "salti": salti, "vicini": vicini, "ripete": ripete, "parte": g0[0]["dito"], "primo": g0[0]["nome"],
            "lontano": lontano["nome"], "dita": [x["dito"] for x in g0]}

def relazione(fig):
    if not all(h in fig["mani"] for h in "rl"): return {"tipo": "una mano"}
    r, l = {}, {}
    for x in mano(fig, "r"): r.setdefault(x["i"], x["dnn"])
    for x in mano(fig, "l"): l.setdefault(x["i"], x["dnn"])
    if set(r) != set(l): return {"tipo": "altro"}
    xs = [F(l[i]) for i in sorted(r)]; ys = [F(r[i]) for i in sorted(r)]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    sxx = sum((x - mx) ** 2 for x in xs)
    if sxx == 0: return {"tipo": "altro"}
    a = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx; b = my - a * mx
    esatta = all(y == a * x + b for x, y in zip(xs, ys))
    if esatta and a == 1: return {"tipo": "parallelo", "tasti": int(b)}
    if esatta and a == -1: return {"tipo": "specchio"}
    return {"tipo": "altro"}

lib = json.loads((ROOT / "cenno" / "dati" / "esercizi.json").read_text(encoding="utf-8"))
casi = {}
for e in lib["esercizi"]:
    if e.get("area") != AREA: continue
    V = {v["id"]: v["figura"] for v in e.get("varianti", []) if v.get("figura")} or ({"": e["figura"]} if e.get("figura") else {})
    if not V: continue
    for n_f, ph in enumerate(e.get("fasi", [])):
        fig = V.get(ph.get("variante"), next(iter(V.values())))
        mani = ["r", "l"] if ph["mano"] == "rl" else [ph["mano"]]
        if not all(h in fig["mani"] for h in mani): continue
        casi[f"{e['id']}/{n_f}"] = {"fase": ph["nome"], "mano": ph["mano"],
            "note": {h: [{"i": x["i"], "midi": x["midi"], "dito": x["dito"]} for x in mano(fig, h)] for h in mani},
            "forma": {h: forma(fig, h) for h in mani}, "relazione": relazione(fig) if ph["mano"] == "rl" else None}
pathlib.Path(__file__).with_name("esercizi.rif.json").write_text(json.dumps({"casi": casi}, ensure_ascii=False, indent=1), encoding="utf-8")
print("scritto esercizi.rif.json:", len(casi), "fasi:", ", ".join(casi))
