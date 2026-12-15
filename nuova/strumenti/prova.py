"""Mette la versione di nuova/ in una cartella accanto, da provare sul telefono accanto all'app di adesso.

Uso, dalla radice di una copia del repository in cui pubblicare (di solito main):
    python3 <copia con la versione nuova>/nuova/strumenti/prova.py prova
La cartella di destinazione (qui «prova», accanto a nuova/) si svuota e si riempie da capo. La copia è uguale a nuova/ tranne
il service worker: le sue cache si chiamano «<cartella>-leggio-…» e tiene in cache solo ciò che sta sotto /<cartella>/ (o ha
la versione nell'indirizzo). Così nessuno cancella le cache dell'altro: l'app di adesso tocca solo le «nuova-leggio-», la
radice solo le «leggio-». Restano fuori strumenti/ e __pycache__. I dati (piano, esercizi, Schemi, quaderno) e il telefono
(localStorage) sono gli stessi dell'app di adesso: la prova li legge e li scrive come lei.
Allo scambio la cartella si toglie (git rm -r), e il service worker di prova/ resta senza pagine: il browser lo lascia cadere."""
import pathlib, shutil, sys

SRC = pathlib.Path(__file__).resolve().parents[1]        # nuova/ della copia con la versione nuova


def fai(dest):
    dest = pathlib.Path(dest).resolve()
    nome = dest.name
    if dest == SRC or nome in ("nuova", "") or not nome.isidentifier():
        sys.exit(f"cartella di destinazione non valida: {dest}")
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(SRC, dest, ignore=shutil.ignore_patterns("strumenti", "__pycache__"))
    sw = dest / "sw.js"
    t = sw.read_text(encoding="utf-8")
    cambi = [
        ("// Service worker del Leggio nuovo (cartella nuova/): una copia per l'uso senza rete.",
         f"// Service worker della prova del Leggio (cartella {nome}/, copia di nuova/ fatta da strumenti/prova.py): una copia per l'uso senza rete."),
        ("questo tocca solo le sue cache «nuova-leggio-»,", f"questo tocca solo le sue cache «{nome}-leggio-»,"),
        ("const CACHE = `nuova-leggio-${VERSION}`;", f"const CACHE = `{nome}-leggio-${{VERSION}}`;"),
        ("k.startsWith('nuova-leggio-')", f"k.startsWith('{nome}-leggio-')"),
        ("url.pathname.includes('/nuova/')", f"url.pathname.includes('/{nome}/')"),
    ]
    for vecchio, nuovo in cambi:
        if t.count(vecchio) != 1:
            sys.exit(f"sw.js: non trovo una volta sola «{vecchio}»: la copia non vale")
        t = t.replace(vecchio, nuovo)
    sw.write_text(t, encoding="utf-8")
    resti = [l for l in t.splitlines() if "nuova" in l and not l.startswith("//")]
    if resti:
        sys.exit("sw.js: restano riferimenti a nuova/: " + " | ".join(resti))
    print(f"{dest}: copia di {SRC} pronta, cache «{nome}-leggio-»")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    fai(sys.argv[1])
