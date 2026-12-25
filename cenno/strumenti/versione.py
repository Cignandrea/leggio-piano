"""Tiene allineata la versione della prova «Cenno» dovunque serve, e gli indirizzi del codice con la versione dentro.

Uso, dalla cartella cenno/:
  python3 strumenti/versione.py 4.0.0-prova.2   scrive la versione nuova dappertutto
  python3 strumenti/versione.py                 riscrive con la versione di adesso (dopo aver aggiunto un file js o css)
  python3 strumenti/versione.py --controlla     non scrive niente; esce con 1 e dice che cosa non torna

Perché (11/12/2026): la pagina arriva sempre dalla rete, codice e stili dalla cache del service worker.
Con indirizzi sempre uguali, alla prima apertura dopo un aggiornamento la pagina nuova partiva col codice
vecchio della cache, e sul telefono che aveva la prova.1 restava bianca. Con la versione negli indirizzi
(?v=…, anche per i moduli importati, attraverso la mappa degli import in ogni pagina) il codice vecchio non
può più essere preso per quello nuovo, qualunque service worker stia rispondendo.

Dove scrive:
  js/dati.js     export const VERSIONE = "…"   (la versione mostrata nell'app; è la fonte)
  sw.js          const VERSION = '…' e l'elenco ASSETS fra «// versione: inizio» e «// versione: fine»
                 (pagine, stili, caratteri, il codice in testa alla pagina, moduli, il codice della radice che si usa
                 così com'è, i dati)
  *.html         ogni href/src locale con ?v=…, e la mappa degli import (<script type="importmap">)
"""
import json, re, sys
from pathlib import Path

QUI = Path(__file__).resolve().parent.parent          # la cartella cenno/
DATI, SW = QUI / "js" / "dati.js", QUI / "sw.js"
# file che servono senza rete e non hanno ?v=: i dati di dati/ (sempre dalla rete, se c'è), il manifest e le icone della prova
# (icone/, fatte da strumenti/icone.py)
FUORI = ["./dati/piano.json", "./dati/esercizi.json", "./dati/percorso.json", "./dati/pattern.json", "./dati/quaderno.cifrato.json",
         "./manifest.webmanifest", "./icone/favicon-64.png", "./icone/apple-touch-icon.png", "./icone/icon-192.png"]
# codice della radice che la prova usa così com'è, chiesto con ?v= (le pagine o js/schemi.js e js/q-testo.js)
def esterni():
    rad = QUI.parent
    fissi = ["../vendor/marked.min.js", "../vendor/purify.min.js", "../vendor/abcjs-basic-min.js", "../pattern/nucleo.js", "../pattern/grafico.js"]
    return fissi + sorted(f"../pattern/motori/{f.name}" for f in (rad / "pattern" / "motori").glob("*.js"))
RE_VERS_DATI = re.compile(r'export const VERSIONE = "([^"]+)";')
RE_VERS_SW = re.compile(r"const VERSION = '([^']+)';")
RE_ASSETS = re.compile(r"(// versione: inizio[^\n]*\n)(.*?)(\n// versione: fine)", re.S)
RE_V = re.compile(r'((?:href|src)="(?![a-z]+:|//)[^"?]+)\?v=[^"]*"')
RE_MAPPA = re.compile(r'(<script type="importmap">)(.*?)(</script>)', re.S)
RE_IMPORT = re.compile(r'\bfrom\s+"(\./[^"]+)"|\bimport\s+"(\./[^"]+)"')


def moduli():
    return sorted(p.name for p in (QUI / "js").glob("*.js"))


def testa():
    """Il codice caricato in testa alla pagina, fuori dai moduli (tema.js: il tema va messo prima del primo disegno)."""
    return sorted(p.name for p in QUI.glob("*.js") if p.name != "sw.js")


def stili():
    return sorted(str(p.relative_to(QUI)) for p in QUI.rglob("*.css"))


def pagine():
    return sorted(p for p in QUI.glob("*.html"))


def mappa(v):
    voci = {f"./js/{m}": f"./js/{m}?v={v}" for m in moduli()}
    return "\n" + json.dumps({"imports": voci}, indent=1, ensure_ascii=False) + "\n"


def assets(v):
    righe = ["'./'"] + [f"'./{p.name}'" for p in pagine()]
    righe += [f"'./{s}?v={v}'" for s in stili()]
    righe += [f"'./{f.relative_to(QUI)}'" for f in sorted((QUI / "fonts").glob("*.woff2"))]
    righe += [f"'./{t}?v={v}'" for t in testa() + ["kit/cenno.js"]]
    righe += [f"'./js/{m}?v={v}'" for m in moduli()]
    righe += [f"'{f}?v={v}'" for f in esterni()]
    righe += [f"'{f}'" for f in FUORI]
    corpo, riga = [], "const ASSETS = ["
    for r in righe:
        if len(riga) + len(r) + 2 > 118:
            corpo.append(riga.rstrip())
            riga = "  "
        riga += r + ", "
    corpo.append(riga.rstrip().rstrip(",") + "];")
    return "\n".join(corpo)


def scrivi(v):
    """Ritorna {file: testo nuovo} per la versione v."""
    out = {}
    t = DATI.read_text()
    out[DATI] = RE_VERS_DATI.sub(f'export const VERSIONE = "{v}";', t)
    t = SW.read_text()
    t = RE_VERS_SW.sub(f"const VERSION = '{v}';", t)
    out[SW] = RE_ASSETS.sub(lambda m: m.group(1) + assets(v) + m.group(3), t)
    for p in pagine():
        t = p.read_text()
        t = RE_V.sub(lambda m: f'{m.group(1)}?v={v}"', t)
        t = RE_MAPPA.sub(lambda m: m.group(1) + mappa(v) + m.group(3), t)
        out[p] = t
    return out


def controlla():
    problemi = []
    v = RE_VERS_DATI.search(DATI.read_text()).group(1)
    m = RE_VERS_SW.search(SW.read_text())
    if not m or m.group(1) != v:
        problemi.append(f"sw.js ha la versione {m and m.group(1)}, js/dati.js {v}")
    if not RE_ASSETS.search(SW.read_text()):
        problemi.append("sw.js: mancano i segni «// versione: inizio» e «// versione: fine» attorno ad ASSETS")
    for p in pagine():
        t = p.read_text()
        if '<script type="module"' in t and not RE_MAPPA.search(t):
            problemi.append(f"{p.name}: c'è un modulo ma non la mappa degli import")
        if '<script type="module"' in t and t.index('<script type="importmap">') > t.index('<script type="module"'):
            problemi.append(f"{p.name}: la mappa degli import deve venire prima del primo modulo")
        for attr in re.findall(r'(?:href|src)="((?![a-z]+:|//|#)[^"]+\.(?:css|js)(?:\?[^"]*)?)"', t):
            if not attr.endswith(f"?v={v}"):
                problemi.append(f"{p.name}: {attr} senza ?v={v}")
    for f in FUORI + esterni():
        if not (QUI / f).resolve().exists():
            problemi.append(f"{f} non esiste: il service worker non si installerebbe")
    for m_ in moduli():
        for a, b in RE_IMPORT.findall((QUI / "js" / m_).read_text()):
            dest = (a or b)[2:]
            if not (QUI / "js" / dest).exists():
                problemi.append(f"js/{m_} importa ./{dest}, che non esiste")
    for f, nuovo in scrivi(v).items():
        if f.read_text() != nuovo:
            problemi.append(f"{f.relative_to(QUI)} non è allineato: lancia python3 strumenti/versione.py")
    return v, problemi


if __name__ == "__main__":
    if sys.argv[1:] == ["--controlla"]:
        v, problemi = controlla()
        print("\n".join(problemi) if problemi else f"Versione {v}: tutto allineato.")
        sys.exit(1 if problemi else 0)
    v = sys.argv[1] if len(sys.argv) > 1 else RE_VERS_DATI.search(DATI.read_text()).group(1)
    for f, t in scrivi(v).items():
        if f.read_text() != t:
            f.write_text(t)
            print("scritto", f.relative_to(QUI))
    v, problemi = controlla()
    print("\n".join(problemi) if problemi else f"Versione {v}: tutto allineato.")
    sys.exit(1 if problemi else 0)
