"""icone.py — le icone della prova: la corona (il segno del Leggio) in bianco sull'inchiostro. Scrive icone/*.png con Chrome.
Uso, dalla cartella cenno/:  python3 strumenti/icone.py   (serve playwright)
Nelle icone mascherabili il segno sta nella zona sicura (un cerchio largo l'80% del lato)."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ICONE = Path(__file__).resolve().parent.parent / "icone"
# nome, lato, quanto è largo il segno rispetto al lato, raggio degli angoli (0: il telefono li taglia da sé)
FATTE = [("favicon-64", 64, .74, 14), ("apple-touch-icon", 180, .62, 0), ("icon-192", 192, .66, 42), ("icon-512", 512, .66, 112), ("icon-maskable-512", 512, .5, 0)]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    for nome, lato, k, r in FATTE:
        g = b.new_page(viewport={"width": lato, "height": lato})
        w = lato * k
        g.set_content(f'<body style="margin:0;background:transparent"><div style="width:{lato}px;height:{lato}px;border-radius:{r}px;background:#151514;display:grid;place-items:center">'
                      f'<svg width="{w}" viewBox="8 16 104 66" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"><path d="M14 72A46 46 0 0 1 106 72"/><circle cx="60" cy="66" r="3.5"/></svg></div>')
        g.screenshot(path=str(ICONE / f"{nome}.png"), omit_background=True)
        g.close()
    b.close()
print("icone scritte:", ", ".join(f[0] for f in FATTE))
