#!/usr/bin/env python3
"""marchio.py — il segno «pf» e il nome «Leggio» dell'Edizione, ricavati dai caratteri del Leggio (Literata, licenza OFL).

Scrive js/marchio.js (i tracciati, che la pagina colora col tema) e, con --icone, le icone in icone/ (PNG, con il Chromium
di Playwright). Non si scrive a mano né l'uno né le altre: si rilancia questo.

  python3 strumenti/marchio.py            # solo js/marchio.js
  python3 strumenti/marchio.py --icone    # anche le icone

- «pf»: p corsiva a peso 300 e f corsiva a peso 860, grandezza ottica 72, la f subito dopo la p (8 unità di meno):
  piano e forte, il nome dello strumento dal grado più sottile al più pieno. La f è nel rosso dell'Edizione.
  Nelle icone sta dentro la zona sicura delle icone mascherabili (raggio 204,8 su 512), come nella tela del segno.
- «Leggio»: sei lettere a sei pesi (300 400 460 580 700 860, cioè pp p mp mf f ff), tondo, una volta a grandezza
  ottica 20 (in cima a Oggi) e una a 40 (in fondo ad Altro). Le lettere stanno sui loro avanzamenti, senza crenatura:
  come sei parole di peso diverso una accanto all'altra.
"""
import json, math, os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

QUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # la cartella nuova/
TONDO, CORSIVO = os.path.join(QUI, "fonts/b-literata-tondo.woff2"), os.path.join(QUI, "fonts/b-literata-corsivo.woff2")
PESI = [300, 400, 460, 580, 700, 860]
# i colori delle icone: il fondo e i due inchiostri del tema scuro dell'Edizione (tema.css, kit/b.css)
FONDO, CARTA, ROSSO = "#141210", "#ece6d8", "#e5553c"

_cache = {}
def istanza(file, peso, opsz):
    k = (file, peso, opsz)
    if k not in _cache: _cache[k] = instancer.instantiateVariableFont(TTFont(file), {"wght": peso, "opsz": opsz})
    return _cache[k]

def lettera(file, car, peso, opsz, dx):
    """Il contorno di una lettera, con la y verso il basso e la linea di base a 0; l'avanzamento in unità del carattere."""
    f = istanza(file, peso, opsz)
    nome = f.getBestCmap()[ord(car)]
    gs = f.getGlyphSet()
    sp, bp = SVGPathPen(gs, ntos=lambda v: "%d" % round(v)), BoundsPen(gs)  # unità intere: 1/1000 di em basta
    gs[nome].draw(TransformPen(sp, (1, 0, 0, -1, dx, 0)))
    gs[nome].draw(TransformPen(bp, (1, 0, 0, -1, dx, 0)))
    return sp.getCommands(), list(bp.bounds), f["hmtx"][nome][0], f["head"].unitsPerEm

def unione(bb):
    return [min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb)]

def pf():
    p, bp, av, upm = lettera(CORSIVO, "p", 300, 72, 0)
    f, bf, _, _ = lettera(CORSIVO, "f", 860, 72, av - 8)
    return {"p": p, "f": f, "box": unione([bp, bf]), "upm": upm}

def nome(opsz):
    x, dd, bb, upm = 0, [], [], 1000
    for car, peso in zip("Leggio", PESI):
        d, b, av, upm = lettera(TONDO, car, peso, opsz, x)
        dd.append(d); bb.append(b); x += av
    box = unione(bb)
    return {"d": " ".join(dd), "box": box, "avanzo": x, "upm": upm}

def tondi(v): return [round(z, 1) for z in v]

def scrivi_js(PF, N20, N40):
    def vb(box, pad=0): return f"{box[0] - pad:.1f} {box[1] - pad:.1f} {box[2] - box[0] + 2 * pad:.1f} {box[3] - box[1] + 2 * pad:.1f}"
    def misura(box, upm):  # larghezza e altezza in em: la pagina le moltiplica per il corpo
        return round((box[2] - box[0]) / upm, 4), round((box[3] - box[1]) / upm, 4)
    righe = ["/* marchio.js — scritto da strumenti/marchio.py dai caratteri del Leggio (Literata, licenza OFL): non si modifica a mano.",
             "   PF: il segno «pf» (p corsiva 300, f corsiva 860, grandezza ottica 72). NOME: «Leggio» a sei pesi, grandezza ottica 20 e 40.",
             "   vb è il viewBox; w e h la misura in em (per un corpo di 20 px: w × 20, h × 20); base: dove sta la linea di base, in em dall'alto. */"]
    w, h_ = misura(PF["box"], PF["upm"])
    righe.append("export const PF = " + json.dumps({"vb": vb(PF["box"]), "w": w, "h": h_, "p": PF["p"], "f": PF["f"]}, ensure_ascii=False) + ";")
    nomi = {}
    for k, N in ((20, N20), (40, N40)):
        w, h_ = misura(N["box"], N["upm"])
        nomi[k] = {"vb": vb(N["box"]), "w": w, "h": h_, "base": round(-N["box"][1] / N["upm"], 4), "d": N["d"]}
    righe.append("export const NOME = " + json.dumps(nomi, ensure_ascii=False) + ";")
    open(os.path.join(QUI, "js/marchio.js"), "w").write("\n".join(righe) + "\n")

def svg_icona(PF, lato=512, scala=0.27, dx=-4, dy=6):
    x0, y0, x1, y1 = PF["box"]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    k = lato / 512
    tx, ty = (256 - cx * scala + dx) * k, (256 - cy * scala + dy) * k
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lato} {lato}" width="{lato}" height="{lato}">'
            f'<rect width="{lato}" height="{lato}" fill="{FONDO}"/>'
            f'<g transform="translate({tx:.2f} {ty:.2f}) scale({scala * k:.5f})">'
            f'<path d="{PF["p"]}" fill="{CARTA}"/><path d="{PF["f"]}" fill="{ROSSO}"/></g></svg>')

def raggio_inchiostro(png):
    from PIL import Image
    im = Image.open(png).convert("RGB"); W, H = im.size; px = im.load()
    fondo = tuple(int(FONDO[i:i + 2], 16) for i in (1, 3, 5)); r = 0
    for y in range(H):
        for x in range(W):
            if sum(abs(a - b) for a, b in zip(px[x, y], fondo)) > 30: r = max(r, math.hypot(x + .5 - W / 2, y + .5 - H / 2))
    return r * 512 / W

def icone(PF):
    from playwright.sync_api import sync_playwright
    cartella = os.path.join(QUI, "icone"); os.makedirs(cartella, exist_ok=True)
    uscite = [("icon-maskable-512.png", 512), ("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-64.png", 64)]
    with sync_playwright() as pw:
        # il Chromium di Playwright; se manca, quello indicato da LEGGIO_CHROME (per esempio /usr/bin/google-chrome)
        chrome = os.environ.get("LEGGIO_CHROME")
        b = pw.chromium.launch(executable_path=chrome) if chrome else pw.chromium.launch()
        pg = b.new_page(device_scale_factor=1)
        for nomefile, lato in uscite:
            pg.set_viewport_size({"width": lato, "height": lato})
            pg.set_content(f'<html><body style="margin:0;background:{FONDO}">{svg_icona(PF, lato)}</body></html>')
            pg.screenshot(path=os.path.join(cartella, nomefile), clip={"x": 0, "y": 0, "width": lato, "height": lato})
        b.close()
    r = raggio_inchiostro(os.path.join(cartella, "icon-maskable-512.png"))
    print(f"inchiostro fino a {r:.1f} px dal centro su 512 (zona sicura 204,8): {'OK' if r <= 204.8 else 'FUORI'}")
    return r <= 204.8

if __name__ == "__main__":
    PF = pf()
    scrivi_js(PF, nome(20), nome(40))
    print("scritto js/marchio.js")
    if "--icone" in sys.argv and not icone(PF): sys.exit(1)
