"""Prova dei dati dell'esercizio «Tutte le scale» (widget «scale» di index.html).
Uso: python3 tests/scale_dati.py            → controlli sui dati veri
     python3 tests/scale_dati.py --spie     → in più guasta i dati apposta: ogni spia deve diventare rossa

Che cosa confronta, e con che cosa:
  A. le dita di un'ottava scritte nell'esercizio (esercizi.json)  ↔  la tavola «scale-dita» di Pattern (pattern/motori/scale-dita.js)
     e una tabella scritta a mano qui sotto (RIF1)
  B. le note calcolate dall'app (scala, scaleSpec)                ↔  music21, tonalità per tonalità
  C. le dita su due ottave calcolate dall'app (scDita)            ↔  una tabella scritta a mano qui sotto (RIF2), più le regole della mano
  D. le sequenze suonate (buildFig)                               ↔  la forma attesa: sale e scende, parallelo a un'ottava, contrario a specchio
  E. la riga dell'armatura (scArmatura)                           ↔  music21
Le funzioni dell'app sono estratte dal sorgente di index.html ed eseguite con node: si prova il codice pubblicato, non una copia."""
import copy, json, pathlib, subprocess, sys

REPO = pathlib.Path(__file__).resolve().parent.parent
TON = ["C", "G", "D", "A", "E", "B", "F", "Bb", "Eb", "Ab", "Db", "Gb"]
POSTO = {"C": 0, "G": 1, "D": 2, "A": 3, "E": 4, "B": 5, "F": -1, "Bb": -2, "Eb": -3, "Ab": -4, "Db": -5, "Gb": -6}
NERI = {1, 3, 6, 8, 10}

# Dita su due ottave, salendo. Scritte a mano, indipendenti dal calcolo dell'app.
# Fonti: quaderno §1.2 e §4.9 (do, sol, re, la, mi), §6.1 (fa destra e si sinistra, dettate a lezione su due ottave),
# lezione 6 min 10:55 (sinistra 5-4-3-2-1-3-2-1-4-3-2-1-3-2-1); scale dai tasti neri: quaderno §6.2 per l'ottava,
# proseguite con i pollici sugli stessi tasti (la destra attacca col 2 come a lezione; i manuali danno anche 3 o 4).
# Dita su un'ottava, salendo: anche queste scritte a mano (quaderno §1.2, §6.1, §6.2), non lette da esercizi.json né da Pattern.
_D1, _S1, _SN1 = "1-2-3-1-2-3-4-5", "5-4-3-2-1-3-2-1", "3-2-1-4-3-2-1-3"
RIF1 = {
    "C": (_D1, _S1), "G": (_D1, _S1), "D": (_D1, _S1), "A": (_D1, _S1), "E": (_D1, _S1),
    "B": (_D1, "4-3-2-1-4-3-2-1"), "F": ("1-2-3-4-1-2-3-4", _S1),
    "Bb": ("2-1-2-3-1-2-3-4", _SN1), "Eb": ("2-1-2-3-4-1-2-3", _SN1), "Ab": ("2-3-1-2-3-1-2-3", _SN1),
    "Db": ("2-3-1-2-3-4-1-2", _SN1), "Gb": ("2-3-4-1-2-3-1-2", "4-3-2-1-3-2-1-4"),
}
_D = "1-2-3-1-2-3-4-1-2-3-1-2-3-4-5"
_S = "5-4-3-2-1-3-2-1-4-3-2-1-3-2-1"
_SN = "3-2-1-4-3-2-1-3-2-1-4-3-2-1-3"
RIF2 = {
    "C": (_D, _S), "G": (_D, _S), "D": (_D, _S), "A": (_D, _S), "E": (_D, _S),
    "B": (_D, "4-3-2-1-4-3-2-1-3-2-1-4-3-2-1"),
    "F": ("1-2-3-4-1-2-3-1-2-3-4-1-2-3-4", _S),
    "Bb": ("2-1-2-3-1-2-3-4-1-2-3-1-2-3-4", _SN),
    "Eb": ("2-1-2-3-4-1-2-3-1-2-3-4-1-2-3", _SN),
    "Ab": ("2-3-1-2-3-1-2-3-4-1-2-3-1-2-3", _SN),
    "Db": ("2-3-1-2-3-4-1-2-3-1-2-3-4-1-2", _SN),
    "Gb": ("2-3-4-1-2-3-1-2-3-4-1-2-3-1-2", "4-3-2-1-3-2-1-4-3-2-1-3-2-1-4"),
}

NODE = r"""
const fs = require("fs"), path = require("path");
const REPO = process.argv[1];
const src = fs.readFileSync(path.join(REPO, "index.html"), "utf8").split("\n");
const riga = (re) => { const i = src.findIndex((l) => re.test(l)); if (i < 0) throw new Error("in index.html manca " + re); return src[i]; };
const blocco = (da, a) => { const i0 = src.findIndex((l) => da.test(l)), i1 = src.findIndex((l, i) => i > i0 && a.test(l)); if (i0 < 0 || i1 < 0) throw new Error("blocco non trovato " + da); return src.slice(i0, i1).join("\n"); };
const parti = [/^const pc = /, /^const WI = /, /^const wi = /, /^const fromWi = /, /^const wUp = /, /^const NAT = /, /^function midiOf\(/, /^const FIGC = /].map(riga);
const i0 = src.findIndex((l) => /^function buildFig\(/.test(l)); let i1 = i0; while (src[i1] !== "}") i1++;
parti.push(src.slice(i0, i1 + 1).join("\n"));
const j0 = src.findIndex((l) => /^function scala\(/.test(l)); let j1 = j0; while (src[j1] !== "}") j1++;
parti.push(src.slice(j0, j1 + 1).join("\n"));
parti.push(riga(/^const tonNome = /));
parti.push(blocco(/^const SC_TON = /, /^function scaleHTML\(/));
const app = new Function("S", "sk", parti.join("\n") + "\nreturn { buildFig, scala, scTons, isScale, scSel, scDita, scaleSpec, scArmatura, SC_TON };");
const S = { scala: {} }, sk = (b) => b._lib || b.id;
const A = app(S, sk);
const lib = JSON.parse(fs.readFileSync(path.join(REPO, "esercizi.json"), "utf8"));
const es = lib.esercizi.find((e) => e.id === "scale-tutte");
const PD = require(path.join(REPO, "pattern/motori/scale-dita.js")).calcola.DITA;
const out = { es, pattern: PD, ordine: A.SC_TON, tons: A.scTons(es), isScale: A.isScale(es), scale: {} };
for (const ton of out.tons) for (const ott of [1, 2]) {
  S.scala[es.id] = { ton, ott };
  const sel = A.scSel(es), rec = { sel, armatura: A.scArmatura(ton), varianti: {} };
  for (const v of ["su", "giu", "apre", "chiude"]) {
    const sp = A.scaleSpec(es, v), passi = {};
    for (const mano of ["r", "l", "rl"]) passi[mano] = A.buildFig(sp, mano).groups[0].steps.map((ns) => ns.map((n) => ({ m: n.m, nome: n.nome, f: n.f, h: n.h })));
    rec.varianti[v] = { volta: sp.volta, gruppi: A.buildFig(sp, "rl").groups.length, r: sp.mani.r, l: { note: sp.mani.l.note, dita: sp.mani.l.dita }, passi };
  }
  out.scale[ton + "/" + ott] = rec;
}
process.stdout.write(JSON.stringify(out));
"""

def dati():
    r = subprocess.run(["node", "-e", NODE, str(REPO)], capture_output=True, text=True, cwd=str(REPO))
    if r.returncode != 0:
        raise SystemExit("node: " + r.stderr[-800:])
    return json.loads(r.stdout)

IT = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
def nome_it(p):
    alt = int(p.alter)
    return IT[p.step] + ("♯" * alt if alt > 0 else "♭" * -alt)

def attese_m21():
    """Per ogni tonalità: note di due ottave dalla tonica sopra il do centrale (midi, nome) e armatura, da music21."""
    from music21 import key, pitch
    out = {}
    for t in TON:
        k = key.Key(t.replace("b", "-"))
        tonica = pitch.Pitch(t.replace("b", "-") + "4")
        sc = k.getScale("major")
        ps = sc.getPitches(tonica, tonica.transpose(24))
        alt = [nome_it(p) for p in k.alteredPitches]   # Key è anche l'armatura: alterazioni nell'ordine in cui si scrivono
        arm = "nessuna alterazione" if not alt else f"{len(alt)} {'bemolle' if k.sharps < 0 else 'diesis'}: {' '.join(alt)}"
        out[t] = {"note": [(int(p.midi), nome_it(p)) for p in ps], "armatura": arm}
    return out

# ---------- i controlli: ognuno restituisce la lista dei problemi trovati ----------
def prob_tabella(D):
    P, dita = [], D["es"]["widget"]["dita"]
    if D["tons"] != TON or D["ordine"] != TON: P.append(f"tonalità dell'esercizio {D['tons']} diverse dalle 12 attese")
    if not D["isScale"]: P.append("l'app non riconosce l'esercizio come scala")
    for t in TON:
        pat = D["pattern"].get(str(POSTO[t]))
        if not pat or dita.get(t) != {"d": pat["d"], "s": pat["s"]}:
            P.append(f"{t}: dita dell'esercizio {dita.get(t)} diverse da Pattern {pat}")
    return P

def prob_note(D, M):
    P = []
    for t in TON:
        for ott in (1, 2):
            n = 7 * ott + 1; att = M[t]["note"][:n]; rec = D["scale"][f"{t}/{ott}"]
            for v, V in rec["varianti"].items():
                r = [(x["m"], x["nome"]) for x in V["r"]["note"]]
                if r != att: P.append(f"{t}/{ott}/{v}: note della destra {r[:3]}… diverse da music21 {att[:3]}…")
                giu = 12 * (ott + 1) if v in ("apre", "chiude") else 12
                l = [(x["m"], x["nome"]) for x in V["l"]["note"]]
                if l != [(m - giu, nm) for m, nm in att]: P.append(f"{t}/{ott}/{v}: note della sinistra non sono la stessa scala {giu} semitoni sotto")
                if min(m for m, _ in l) < 21 or max(m for m, _ in r) > 108: P.append(f"{t}/{ott}/{v}: note fuori dalla tastiera")
    return P

def prob_dita(D):
    P, dita = [], D["es"]["widget"]["dita"]
    for t in TON:
        for ott in (1, 2):
            V = D["scale"][f"{t}/{ott}"]["varianti"]["su"]
            for mano, chiave, col in (("r", "d", 0), ("l", "s", 1)):
                f = V[mano]["dita"]; note = [x["m"] for x in V[mano]["note"]]; dove = f"{t}/{ott}/{'destra' if mano == 'r' else 'sinistra'}"
                att = RIF1[t][col] if ott == 1 else RIF2[t][col]
                if "-".join(map(str, f)) != att: P.append(f"{dove}: dita {'-'.join(map(str, f))}, attese {att}")
                if len(f) != len(note): P.append(f"{dove}: {len(f)} dita per {len(note)} note"); continue
                if any(x not in (1, 2, 3, 4, 5) for x in f): P.append(f"{dove}: dito inesistente")
                if any(x == 1 and m % 12 in NERI for x, m in zip(f, note)): P.append(f"{dove}: pollice su un tasto nero")
                if any(x == 5 and m % 12 in NERI for x, m in zip(f, note)): P.append(f"{dove}: mignolo su un tasto nero")
                if note[0] % 12 in NERI and (f[0] in (1, 5) or f[-1] in (1, 5)): P.append(f"{dove}: scala da un tasto nero che parte o arriva con pollice o mignolo")
                if any(x == 5 for x in f[1:-1]): P.append(f"{dove}: mignolo in mezzo alla scala")
                for i, (a, b) in enumerate(zip(f, f[1:])):
                    # salendo: la destra va al dito dopo oppure passa il pollice (da 3 o 4 a 1; da 2 solo all'attacco, come in si♭ e mi♭);
                    # la sinistra va al dito prima oppure scavalca il pollice (da 1 a 3 o 4)
                    ok = (b == a + 1 or (b == 1 and (a in (3, 4) or (a == 2 and i == 0)))) if mano == "r" else (b == a - 1 or (a == 1 and b in (3, 4)))
                    if not ok: P.append(f"{dove}: passaggio impossibile {a}→{b}"); break
    return P

def prob_testo(D):
    """Le frasi dell'esercizio che il codice può controllare: a mani unite i pollici suonano sempre insieme solo in re♭ e sol♭."""
    P, occhio = [], D["es"].get("occhio", "")
    if "in re♭ e in sol♭ i due pollici suonano sempre insieme; nelle altre scale no, o solo ogni tanto" not in occhio:
        P.append("la frase sui pollici a mani unite non è più quella controllata da questa prova: aggiornare la prova insieme al testo")
    for t in TON:
        for ott in (1, 2):
            V = D["scale"][f"{t}/{ott}"]["varianti"]["su"]; r, l = V["r"]["dita"], V["l"]["dita"]
            sempre = all((a == 1) == (b == 1) for a, b in zip(r, l))
            if sempre != (t in ("Db", "Gb")): P.append(f"{t}/{ott}: pollici sempre insieme = {sempre}, il testo dice il contrario")
    return P

def prob_sequenze(D):
    P = []
    for t in TON:
        for ott in (1, 2):
            n = 7 * ott + 1; V = D["scale"][f"{t}/{ott}"]["varianti"]
            for v, X in V.items():
                dove = f"{t}/{ott}/{v}"; R = X["r"]["note"]; L = X["l"]["note"]
                if X["gruppi"] != 1 or X["volta"] != n - 1: P.append(f"{dove}: gruppi o giro di boa sbagliati")
                su = list(range(n)) + list(range(n - 2, -1, -1)); giu = [n - 1 - i for i in su]
                sr = giu if v in ("giu", "chiude") else su
                sl = {"su": su, "giu": giu, "apre": giu, "chiude": su}[v]
                for mano, att in (("r", [[R[i]] for i in sr]), ("l", [[L[i]] for i in sl]), ("rl", [[R[i], L[j]] for i, j in zip(sr, sl)])):
                    got = [[(x["m"], x["f"], x["h"]) for x in ns] for ns in X["passi"][mano]]
                    dr, dl = X["r"]["dita"], X["l"]["dita"]
                    if mano == "r": exp = [[(R[i]["m"], dr[i], "r")] for i in sr]
                    elif mano == "l": exp = [[(L[i]["m"], dl[i], "l")] for i in sl]
                    else: exp = [[(R[i]["m"], dr[i], "r"), (L[j]["m"], dl[j], "l")] for i, j in zip(sr, sl)]
                    if got != exp: P.append(f"{dove}/{mano}: la sequenza suonata non è quella attesa"); continue
                    if len(got) != 2 * n - 1 or got[0] != got[-1]: P.append(f"{dove}/{mano}: non torna alla nota di partenza")
                if v in ("su", "giu"):
                    if any(a["m"] - b["m"] != 12 for a, b in ((R[i], L[i]) for i in range(n))): P.append(f"{dove}: le mani non sono a un'ottava")
                else:
                    # contrario: quando sono vicine le mani sono a un'ottava (tonica e tonica), poi a ogni passo la destra sale di un grado e la sinistra ne scende uno
                    if R[0]["m"] - L[n - 1]["m"] != 12: P.append(f"{dove}: da vicine le mani non sono a un'ottava")
                    if any(i + j != n - 1 for i, j in zip(sr, sl)): P.append(f"{dove}: il moto non è a specchio")
                    parte = X["passi"]["rl"][0]
                    larghe = abs(parte[0]["m"] - parte[1]["m"]) > 12
                    if larghe != (v == "chiude"): P.append(f"{dove}: parte dal lato sbagliato")
    return P

def prob_armatura(D, M):
    return [f"{t}: armatura «{D['scale'][t + '/1']['armatura']}», attesa «{M[t]['armatura']}»" for t in TON if D["scale"][t + "/1"]["armatura"] != M[t]["armatura"]]

def tutti(D, M):
    return {"tabella": prob_tabella(D), "note": prob_note(D, M), "dita": prob_dita(D), "sequenze": prob_sequenze(D), "armatura": prob_armatura(D, M), "testo": prob_testo(D)}

def main(argv):
    D, M = dati(), attese_m21()
    ok = True
    def check(c, msg):
        nonlocal ok
        print(("OK  " if c else "ERR ") + msg); ok &= bool(c)
    R = tutti(D, M)
    n_var = sum(len(x["varianti"]) for x in D["scale"].values())
    check(not R["tabella"], f"scale: dita di un'ottava uguali a Pattern «scale-dita», 12 tonalità {R['tabella'][:2]}")
    check(not R["note"], f"scale: note uguali a music21 in {n_var} combinazioni di tonalità, ottave e verso {R['note'][:2]}")
    check(not R["dita"], f"scale: dita su una e due ottave come attese, pollice mai su un tasto nero {R['dita'][:2]}")
    check(not R["sequenze"], f"scale: sequenze suonate (sale e scende, parallelo, contrario a specchio) {R['sequenze'][:2]}")
    check(not R["armatura"], f"scale: armature come music21 {R['armatura'][:2]}")
    check(not R["testo"], f"scale: la frase sui pollici a mani unite è vera per tutte e 12 le scale {R['testo'][:2]}")
    if "--spie" in argv:
        def guasto(f, quale):
            d = copy.deepcopy(D); f(d); return tutti(d, M)[quale]
        v = lambda d, k="C/2", w="su": d["scale"][k]["varianti"][w]
        check(guasto(lambda d: d["es"]["widget"]["dita"]["Eb"].update(d="3-1-2-3-4-1-2-3"), "tabella"), "spia: dita dell'esercizio diverse da Pattern → rosso")
        check(guasto(lambda d: v(d, "A/1")["r"]["note"][2].update(m=v(d, "A/1")["r"]["note"][2]["m"] - 1), "note"), "spia: una nota sbagliata di un semitono → rosso")
        check(guasto(lambda d: v(d, "Bb/1")["r"]["note"][3].update(nome="re♯"), "note"), "spia: una nota col nome sbagliato (re♯ per mi♭) → rosso")
        check(guasto(lambda d: v(d, "Ab/2")["r"]["dita"].__setitem__(8, 3), "dita"), "spia: un dito sbagliato su due ottave → rosso")
        check(any("pollice su un tasto nero" in x for x in guasto(lambda d: v(d, "Bb/1")["r"]["dita"].__setitem__(0, 1), "dita")), "spia: pollice su un tasto nero → rosso")
        check(any("passaggio impossibile" in x for x in guasto(lambda d: v(d, "C/1")["r"]["dita"].__setitem__(3, 2), "dita")), "spia: due note di fila con lo stesso dito → rosso")
        check(guasto(lambda d: v(d, "D/2", "apre")["passi"]["rl"].reverse() or v(d, "D/2", "apre")["passi"]["rl"][3].reverse(), "sequenze"), "spia: sequenza del contrario alterata → rosso")
        check(guasto(lambda d: v(d, "G/1", "su")["passi"]["r"].pop(), "sequenze"), "spia: scala che non torna alla partenza → rosso")
        check(guasto(lambda d: d["scale"]["F/1"].update(armatura="1 diesis: fa♯"), "armatura"), "spia: armatura sbagliata → rosso")
        check(any("attese" in x for x in guasto(lambda d: (d["es"]["widget"]["dita"]["F"].update(d="1-2-3-1-2-3-4-5"), v(d, "F/1")["r"].update(dita=[1, 2, 3, 1, 2, 3, 4, 5])), "dita")), "spia: dita di un'ottava cambiate insieme nell'esercizio e nell'app (fa come do) → rosso")
        check(guasto(lambda d: d["es"].update(occhio=d["es"]["occhio"].replace("in re♭ e in sol♭", "in si♭ e in mi♭")), "testo"), "spia: frase sui pollici cambiata → rosso")
    print("SCALE OK" if ok else "SCALE: CI SONO ERRORI")
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
