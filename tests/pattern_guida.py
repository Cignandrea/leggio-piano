"""Prova della guida passo passo di Pattern, nel browser, per ogni tavola: a 390×844 in chiaro e in scuro e a 360×780.
Apre la guida con il pulsante «Guida», percorre tutti i passi avanti e indietro e in ogni passo misura:
la scheda tutta dentro lo schermo; la zona di cui parla il passo esiste, è visibile, ha il riflettore e la scheda non la copre;
nessun testo esce dalla scheda; ogni etichetta tra «…» esiste davvero nella tavola; nei passi «prova» il gesto sul comando
indicato (fatto con tocchi veri) fa scattare il segno di riuscita. Poi Chiudi, riapertura dal passo 1, Esc; e a parte
l'apertura automatica alla prima visita, che non si ripete. Nessun errore in console.
Uso: python3 tests/pattern_guida.py [--solo=id,id] [--foto]   Esce con 1 se trova difetti. Le foto vanno in /tmp."""
import sys, socket, subprocess, time, pathlib, re, tempfile, json
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
opt = dict(a[2:].split("=", 1) if "=" in a else (a[2:], "1") for a in sys.argv[1:] if a.startswith("--"))
solo = opt.get("solo", "").split(",") if opt.get("solo") else None
GUIDA_FERMA = "try { if (!localStorage.getItem('leggio-pattern-guida')) localStorage.setItem('leggio-pattern-guida', JSON.stringify({ auto: false })); } catch (e) {}"
DATI = json.loads((REPO / "pattern.json").read_text(encoding="utf-8"))
TAV = [t for t in DATI["tavole"] if not solo or t["id"] in solo]

MISURA = r"""
(p) => {
  const W = innerWidth, H = innerHeight, f = document.querySelector('.gd-foglio'), r = { difetti: [] };
  if (!f || document.querySelector('.gd').hidden) { r.difetti.push('guida chiusa'); return r; }
  const F = f.getBoundingClientRect();
  if (F.left < -0.5 || F.top < -0.5 || F.right > W + 0.5 || F.bottom > H + 0.5) r.difetti.push(`scheda fuori dallo schermo [${F.left|0},${F.top|0},${F.right|0},${F.bottom|0}]`);
  if (f.scrollHeight > f.clientHeight + 1) r.difetti.push(`la scheda scorre dentro di sé (${f.scrollHeight} > ${f.clientHeight})`);
  for (const e of f.querySelectorAll('*')) {
    const b = e.getBoundingClientRect(); if (!b.width) continue;
    if (b.right > F.right + 0.5 || b.left < F.left - 0.5) r.difetti.push(`«${(e.textContent || e.className).slice(0, 30)}» esce dalla scheda`);
    if (/gd-(titolo|testo|esito)/.test(e.className) && e.scrollWidth > e.clientWidth + 1) r.difetti.push(`testo che sfora: «${e.textContent.slice(0, 30)}»`);
  }
  const et = p.comando || (p.prova && p.prova.comando);
  if (et && !Guida.comando(et)) r.difetti.push(`il comando «${et}» non esiste nella tavola`);
  const z = Guida.zona(p.zona, et);
  if (!z) r.difetti.push(`zona «${p.zona}» assente`);
  else {
    const b = z.getBoundingClientRect(), vt = Math.max(0, b.top), vb = Math.min(H, b.bottom), vis = vb - vt;
    if (vis < Math.min(b.height, 80) - 1) r.difetti.push(`zona «${p.zona}» poco visibile (${Math.round(vis)} px di ${Math.round(b.height)})`);
    const ox = Math.min(F.right, b.right) - Math.max(F.left, b.left), oy = Math.min(F.bottom, vb) - Math.max(F.top, vt);
    if (ox > 1 && oy > 1) r.difetti.push(`la scheda copre la zona «${p.zona}» per ${Math.round(oy)} px`);
    const l = document.querySelector('.gd-luce'), L = l.getBoundingClientRect();
    if (l.hidden || L.width < 10) r.difetti.push('riflettore spento');
    else if (Math.abs(L.left - Math.max(3, b.left - 5)) > 2 || (b.top > 0 && Math.abs(L.top - (b.top - 5)) > 2)) r.difetti.push('il riflettore non sta sulla zona');
  }
  // ogni etichetta tra «…» nel testo del passo esiste sullo schermo della tavola
  const pt = document.querySelector('.pt'), testoPt = pt.textContent + ' ' + [...pt.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' ');
  for (const m of (p.testo || '').matchAll(/«([^«»]+)»/g)) if (!testoPt.includes(m[1])) r.difetti.push(`etichetta «${m[1]}» non trovata nella tavola`);
  r.passo = Guida.passo(); r.vista = Math.round(F.top) < H / 2 ? 'alto' : 'basso';
  return r;
}"""
# Segna con data-prova il comando del passo (o il pulsante nominato nel testo) e dice come muoverlo
BERSAGLIO = r"""
(p) => {
  document.querySelectorAll('[data-prova]').forEach(e => e.removeAttribute('data-prova'));
  if (p.prova.punto) { const g = document.querySelector('.pt-graf .g-premi'); if (!g) return null; g.setAttribute('data-prova', '1'); return { modo: 'tocca' }; }
  // un pulsante citato nel testo («70 BPM») è il gesto che la guida chiede: si tocca quello
  if (p.zona === 'comandi') for (const m of (p.testo || '').matchAll(/«([^«»]+)»/g)) { const b = Guida.comando(m[1]); if (b && b.tagName === 'BUTTON' && !b.classList.contains('tog') && m[1] !== p.prova.comando) { b.setAttribute('data-prova', '1'); return { modo: 'tocca' }; } }
  const c = Guida.comando(p.prova.comando); if (!c) return null;
  const v = p.prova.valore, s = Guida.stato(c);
  if (typeof v === 'number') { const piu = v > s; const b = c.querySelectorAll('.pt-cur-r .btn')[piu ? 1 : 0]; b.setAttribute('data-prova', '1'); return { modo: 'cursore', fatto: Math.abs(s - v) < 1e-9 }; }
  if (typeof v === 'string') { const b = [...c.querySelectorAll('button')].find(x => x.textContent === v); if (!b) return null; b.setAttribute('data-prova', '1'); return { modo: 'tocca' }; }
  c.setAttribute('data-prova', '1');
  if (typeof v === 'boolean') return { modo: 'tocca', fatto: s === v };
  return { modo: 'tocca' };
}"""


def passata(W, H, scuro, lento):
    tag = f"{W}x{H}" + ("-scuro" if scuro else "")
    out = pathlib.Path(tempfile.gettempdir()) / "leggio-pattern-guida" / tag; out.mkdir(parents=True, exist_ok=True)
    so = socket.socket(); so.bind(("127.0.0.1", 0)); port = so.getsockname()[1]; so.close()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "-d", str(REPO)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8); difetti = []
    attesa = 700 if lento else 220
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(executable_path="/usr/bin/google-chrome")
            def contesto(ferma):
                c = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark" if scuro else "light",
                                  service_workers="block", reduced_motion="no-preference" if lento else "reduce")
                if ferma: c.add_init_script(GUIDA_FERMA)
                c.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=""))
                c.route("https://fonts.gstatic.com/**", lambda r: r.fulfill(status=200, content_type="font/woff2", body=b""))
                return c
            U = f"http://127.0.0.1:{port}/pattern.html"
            errs = []
            def ascolta(pg):
                pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
                pg.on("console", lambda m: errs.append("CONSOLE " + m.text) if m.type == "error" else None)

            # 1. la prima visita apre la guida da sola; dopo Esc non si riapre più da sola
            c0 = contesto(False); p0 = c0.new_page(); ascolta(p0)
            t0 = TAV[0]["id"]; p0.goto(U + "#t-" + t0); p0.wait_for_timeout(1500)
            if not (p0.evaluate("Guida.aperta()") and p0.evaluate("Guida.passo()") == 1): difetti.append(f"{t0}: alla prima visita la guida non si apre da sola")
            p0.keyboard.press("Escape"); p0.wait_for_timeout(200)
            if p0.evaluate("Guida.aperta()"): difetti.append(f"{t0}: Esc non chiude la guida")
            p0.reload(); p0.wait_for_timeout(1500)
            if p0.evaluate("Guida.aperta()"): difetti.append(f"{t0}: la guida si riapre da sola a ogni visita")
            if len(TAV) > 1:   # «Salta» al primo passo chiude
                p0.goto(U + "#t-" + TAV[1]["id"]); p0.wait_for_timeout(1500)
                if p0.evaluate("Guida.aperta()"): p0.click(".gd-ind"); p0.wait_for_timeout(200)
                else: difetti.append(f"{TAV[1]['id']}: alla prima visita la guida non si apre da sola")
                if p0.evaluate("Guida.aperta()"): difetti.append(f"{TAV[1]['id']}: «Salta» non chiude la guida")
            c0.close()

            # 2. ogni tavola, ogni passo, avanti e indietro
            c = contesto(True); pg = c.new_page(); ascolta(pg)
            for t in TAV:
                tid, passi = t["id"], t["guida"]["passi"]; e0 = len(errs)
                pg.goto(U + "#t-" + tid); pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(1000 if t["motore"] != "esercizi-grafico" else 1500)
                if pg.evaluate("Guida.aperta()"): difetti.append(f"{tid}: guida aperta da sola nonostante la memoria")
                pg.click(".gd-apri"); pg.wait_for_timeout(attesa + 300)
                if pg.evaluate("Guida.passo()") != 1: difetti.append(f"{tid}: «Guida» non apre al passo 1"); continue
                giri = [("avanti", k) for k in range(len(passi))] + [("indietro", k) for k in range(len(passi) - 2, -1, -1)]
                for verso, k in giri:
                    p = passi[k]
                    if verso == "indietro": pg.click(".gd-ind"); pg.wait_for_timeout(attesa)
                    if pg.evaluate("Guida.passo()") != k + 1: difetti.append(f"{tid}: atteso il passo {k + 1}, c'è il {pg.evaluate('Guida.passo()')}"); break
                    m = pg.evaluate(MISURA, p)
                    for d in m["difetti"]: difetti.append(f"{tid} {tag} passo {k + 1} ({verso}): {d}")
                    if verso == "avanti" or "foto" in opt: pg.screenshot(path=str(out / f"{tid}-{k + 1}{'' if verso == 'avanti' else '-ind'}.png"))
                    if verso == "avanti" and p.get("prova"):
                        ok = False
                        for _ in range(120):
                            bz = pg.evaluate(BERSAGLIO, p)
                            if bz is None: difetti.append(f"{tid} passo {k + 1}: il comando da muovere non c'è"); break
                            if bz.get("fatto"): break
                            try: pg.locator("[data-prova]").first.click(timeout=2000)
                            except Exception as e: difetti.append(f"{tid} {tag} passo {k + 1}: il comando non si tocca ({str(e).splitlines()[0][:120]})"); break
                            pg.wait_for_timeout(60)
                            if bz["modo"] != "cursore" or pg.evaluate("Guida.riuscito()"): break
                        pg.wait_for_timeout(150)
                        ok = pg.evaluate("Guida.riuscito()") and pg.locator(".gd-esito.ok").is_visible()
                        if not ok: difetti.append(f"{tid} {tag} passo {k + 1}: il gesto su «{p['prova'].get('comando', 'un punto')}» non fa scattare «Fatto»")
                        m2 = pg.evaluate(MISURA, p)
                        for d in m2["difetti"]: difetti.append(f"{tid} {tag} passo {k + 1} (dopo il gesto): {d}")
                        pg.screenshot(path=str(out / f"{tid}-{k + 1}-fatto.png"))
                    if verso == "avanti" and k == len(passi) - 1:
                        if pg.locator(".gd-av").inner_text().strip() != "Fine ✓": difetti.append(f"{tid}: l'ultimo passo non chiude con «Fine»")
                        continue
                    if verso == "avanti": pg.click(".gd-av"); pg.wait_for_timeout(attesa)
                # Chiudi, focus di ritorno, riapertura dal passo 1, Esc
                pg.click(".gd-x"); pg.wait_for_timeout(200)
                if pg.evaluate("Guida.aperta()"): difetti.append(f"{tid}: Chiudi non chiude")
                if not pg.evaluate("document.activeElement && document.activeElement.classList.contains('gd-apri')"): difetti.append(f"{tid}: dopo Chiudi il focus non torna su «Guida»")
                pg.click(".gd-apri"); pg.wait_for_timeout(attesa + 200)
                if pg.evaluate("Guida.passo()") != 1: difetti.append(f"{tid}: la riapertura non riparte dal passo 1")
                pg.keyboard.press("Escape"); pg.wait_for_timeout(150)
                if pg.evaluate("Guida.aperta()"): difetti.append(f"{tid}: Esc non chiude")
                nuovi = errs[e0:]
                if nuovi: difetti.append(f"{tid} {tag}: errori in console {nuovi[:3]}")
                print(("OK  " if not [d for d in difetti if d.startswith(tid)] else "ERR ") + f"{tid}: {len(passi)} passi a {tag}", flush=True)
            b.close()
    finally:
        srv.terminate()
    return difetti

if __name__ == "__main__":
    tutti = []
    for W, H, scuro, lento in ((390, 844, False, False), (390, 844, True, True), (360, 780, False, False)):
        d = passata(W, H, scuro, lento); tutti += d
    for d in tutti[:40]: print("   ", d)
    print(f"foto in {pathlib.Path(tempfile.gettempdir()) / 'leggio-pattern-guida'}")
    print("TUTTO OK" if not tutti else f"CI SONO ERRORI: {len(tutti)}"); sys.exit(1 if tutti else 0)
