#!/usr/bin/env python3
"""Rifà i caratteri «B Segni» (fonts/b-segni.woff2 e fonts/b-segni-forte.woff2): i segni che Literata del brand book non ha,
presi da DejaVu Serif e rinominati come chiede la sua licenza (fonts/LICENZA-segni.txt).

Perché: un carattere che Literata non ha (♯, →, φ, ő, ⁷…) il telefono lo disegna con un suo carattere, diverso sullo schermo
e a volte variabile sulla carta, dove la Pantum lo stampa vuoto. Con B Segni subito dopo Literata nella pila dei caratteri
(--f-testo in app.css e in quaderno.css) quei segni escono sempre da un file nostro, statico.

Quali segni: quelli che i dati dell'app usano oggi e non stanno in Literata, più le famiglie da cui vengono (lettere latine
accentate, greco, apici, frecce, segni di confronto, figure, note), così una lezione nuova non resta scoperta.
Nella @font-face la unicode-range dice esattamente questi caratteri: il telefono scarica B Segni solo se servono.

Uso: python3 strumenti/segni.py              rifà i due file e scrive la unicode-range in app.css
     python3 strumenti/segni.py --controlla  controlla che file e app.css dicano gli stessi caratteri (esce con 1 se no)
Serve fontTools (con brotli per il woff2) e DejaVu Serif installato (/usr/share/fonts/truetype/dejavu)."""
import re, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools import subset

QUI = pathlib.Path(__file__).resolve().parent.parent
FONTS = QUI / "fonts"
CSS = QUI / "app.css"
DEJAVU = pathlib.Path("/usr/share/fonts/truetype/dejavu")
FILE = [("DejaVuSerif.ttf", "b-segni.woff2", "Regular", "200 599"), ("DejaVuSerif-Bold.ttf", "b-segni-forte.woff2", "Bold", "600 900")]

def famiglie():
    cp = set(range(0x0100, 0x0180))                                   # latino esteso A (nomi: ő, ř, ł…)
    cp |= set(range(0x0391, 0x03AA)) - {0x03A2} | set(range(0x03B1, 0x03CA))   # greco (φ…)
    cp |= {0x2070} | set(range(0x2074, 0x207A))                      # apici ⁰ ⁴–⁹ (¹ ² ³ stanno in Literata)
    cp |= set(range(0x2190, 0x2196)) | {0x21D2, 0x21D4}              # frecce ← ↑ → ↓ ↔ ↕ ⇒ ⇔
    cp |= {0x2212, 0x221A, 0x221E, 0x2248, 0x2260, 0x2264, 0x2265}   # − √ ∞ ≈ ≠ ≤ ≥
    cp |= {0x25A0, 0x25B6, 0x25C0, 0x25CB, 0x25CF}                    # ■ ▶ ◀ ○ ●
    cp |= {0x2669, 0x266A, 0x266D, 0x266E, 0x266F}                    # ♩ ♪ ♭ ♮ ♯
    return cp

def caratteri():
    literata = set(TTFont(FONTS / "b-literata-tondo.woff2").getBestCmap())
    tutti = set(TTFont(DEJAVU / FILE[0][0]).getBestCmap()) & set(TTFont(DEJAVU / FILE[1][0]).getBestCmap())
    return sorted((famiglie() & tutti) - literata)

def intervalli(cps):
    out, i = [], 0
    while i < len(cps):
        j = i
        while j + 1 < len(cps) and cps[j + 1] == cps[j] + 1: j += 1
        out.append(f"U+{cps[i]:04X}" if i == j else f"U+{cps[i]:04X}-{cps[j]:04X}")
        i = j + 1
    return ",".join(out)

def fai(cps):
    for sorgente, nome, stile, _ in FILE:
        f = TTFont(DEJAVU / sorgente)
        o = subset.Options(); o.flavor = "woff2"; o.layout_features = []; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
        o.notdef_outline = True; o.recalc_bounds = True; o.drop_tables += ["FFTM"]
        s = subset.Subsetter(o); s.populate(unicodes=cps); s.subset(f)
        n = f["name"]; ps = "BSegni-" + stile
        for r in list(n.names):
            if r.nameID in (1, 16): r.string = "B Segni"
            elif r.nameID in (2, 17): r.string = stile
            elif r.nameID == 3: r.string = f"B Segni {stile}; derivato da DejaVu Serif"
            elif r.nameID == 4: r.string = "B Segni" if stile == "Regular" else "B Segni " + stile
            elif r.nameID == 6: r.string = ps
        f.flavor = "woff2"; f.save(FONTS / nome)

def css_range():
    t = CSS.read_text()
    trovati = re.findall(r'@font-face\{font-family:"B Segni";src:url\("fonts/(b-segni[^"]*)"\)[^}]*unicode-range:([^;}]+)', t)
    return t, dict(trovati)

def scrivi_css(rng):
    t, _ = css_range()
    nuovo = re.sub(r'(@font-face\{font-family:"B Segni";src:url\("fonts/b-segni[^"]*"\)[^}]*unicode-range:)[^;}]+', lambda m: m.group(1) + rng, t)
    CSS.write_text(nuovo)

def controlla():
    ok = True
    _, regole = css_range()
    for _, nome, _, _ in FILE:
        p = FONTS / nome
        if not p.exists(): print(f"manca fonts/{nome}"); ok = False; continue
        cmap = sorted(c for c in TTFont(p).getBestCmap() if c > 0x20)
        rng = intervalli(cmap)
        if regole.get(nome) != rng: print(f"fonts/{nome}: app.css dice {regole.get(nome)!r}, il file ha {rng!r}"); ok = False
        if TTFont(p)["name"].getDebugName(1) != "B Segni": print(f"fonts/{nome}: nome di famiglia sbagliato"); ok = False
    print("B Segni: file e app.css allineati." if ok else "B Segni: da rifare (python3 strumenti/segni.py).")
    return ok

if __name__ == "__main__":
    if "--controlla" in sys.argv: sys.exit(0 if controlla() else 1)
    cps = caratteri(); fai(cps); scrivi_css(intervalli(cps))
    print(f"B Segni: {len(cps)} caratteri, unicode-range {intervalli(cps)}")
    sys.exit(0 if controlla() else 1)
