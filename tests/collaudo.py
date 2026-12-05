"""Collaudo del Leggio in Chrome vero (headless), telefono 390 px, chiaro e scuro.
Uso: LEGGIO_CHIAVE=<chiave del quaderno> python3 tests/collaudo.py
Senza LEGGIO_CHIAVE le prove che aprono il quaderno vengono saltate (e il collaudo non è completo)."""
import copy, json, os, re, shutil, socket, subprocess, sys, tempfile, time, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent
REPO = ROOT.parent
CHIAVE = os.environ.get("LEGGIO_CHIAVE", "").strip()
def porta_libera():
    with socket.socket() as so:
        so.bind(("127.0.0.1", 0)); return so.getsockname()[1]
def servi(cartella):
    port = porta_libera()
    pr = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "-d", str(cartella)],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return pr, f"http://127.0.0.1:{port}/"
srv, URL = servi(REPO)
# l'app 1.0.1 (ultima pubblicata prima della 2.0) con i dati nuovi: chi non ha ancora aggiornato non deve vedere righe vuote
VECCHIA = pathlib.Path(tempfile.mkdtemp(prefix="leggio-vecchia-"))
(VECCHIA / "index.html").write_bytes(subprocess.run(["git", "-C", str(REPO), "show", "57c8531:index.html"], capture_output=True, check=True).stdout)
for f in ("piano.json", "esercizi.json"): shutil.copy(REPO / f, VECCHIA / f)
srv_v, URL_V = servi(VECCHIA)
time.sleep(1)
ok = True
def check(c, msg):
    global ok
    print(("OK  " if c else "ERR ") + msg); ok &= bool(c)
def font_finti(c):
    """I caratteri di Google non fanno parte dell'app: nel collaudo si simulano, così la prova non dipende dalla rete esterna."""
    c.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=""))
    c.route("https://fonts.gstatic.com/**", lambda r: r.fulfill(status=200, content_type="font/woff2", body=b""))
    return c

sys.path.insert(0, str(REPO / "tools"))
import quaderno as QT
QUADERNO = QT.decifra() if CHIAVE else {"lezioni": []}
PIANO = json.loads((REPO / "piano.json").read_text(encoding="utf-8"))
LIB = json.loads((REPO / "esercizi.json").read_text(encoding="utf-8"))
NB, NL, VER = len(PIANO["sessione"]), len(LIB["esercizi"]), PIANO["versione"]
# le foto del collaudo mostrano il quaderno in chiaro: fuori dal repository
shots = pathlib.Path(tempfile.gettempdir()) / "leggio-collaudo"; shots.mkdir(exist_ok=True)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True,
                            color_scheme="light", permissions=["clipboard-read", "clipboard-write"])
        font_finti(ctx)
        pg = ctx.new_page()
        pg.add_init_script("window.print = () => { window.__stampe = (window.__stampe || 0) + 1; }")
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(URL); pg.wait_for_timeout(1500)

        # 1. Oggi: piano risolto dalla libreria
        n = pg.locator("ol.blocks > li").count()
        check(n == NB, f"Oggi: {n} blocchi (attesi {NB})")
        check(f"piano {VER}" in pg.locator(".settings").inner_text(), "versione del piano visibile")
        check(pg.locator(".tabs [aria-current='page']").inner_text() == "Oggi", "sezioni in alto, attiva «Oggi»")
        pg.locator("ol.blocks > li button").first.click(); pg.wait_for_timeout(400)
        check("2×" in pg.locator(".ph").first.inner_text(), "il ritocco della sessione vale (perno 2 giri)")
        pg.locator('[data-act="home"]').click(); pg.wait_for_timeout(400)
        check(pg.locator(".hero h1").inner_text().strip() == PIANO["lezione"] and all(v["nome"] in pg.locator(".settings").text_content() for v in PIANO.get("valuta", [])), "Oggi: in cima la lezione; cosa portare a lezione resta, chiuso in fondo")
        check(pg.locator("details.intro dt").count() == 4, "Oggi: «Come funziona il Leggio» spiega le quattro sezioni")
        pg.screenshot(path=str(shots / "1-oggi.png"), full_page=True)

        # 2. Manifest e service worker
        man = pg.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
        check(man["display"] == "standalone" and man["start_url"] == "./", "manifest standalone")
        pg.wait_for_timeout(1500)
        check(pg.evaluate("navigator.serviceWorker.getRegistration().then(r => !!(r && (r.active || r.waiting || r.installing)))"), "service worker registrato")

        # 3. Esercizi: libreria completa, esercizio libero che non tocca la sessione di oggi
        pg.locator('[data-act="tab"][data-v="esercizi"]').click(); pg.wait_for_timeout(400)
        ne = pg.locator('[data-act="lib"]').count()
        check(ne == NL, f"Esercizi: {ne} esercizi in libreria (attesi {NL})")
        check(pg.locator(".app h2").count() == len(LIB["aree"]), "un gruppo per area")
        pg.screenshot(path=str(shots / "2-esercizi.png"), full_page=True)
        pg.locator('[data-act="lib"][data-id="hanon"]').click(); pg.wait_for_timeout(500)
        check(pg.locator(".back").inner_text().strip() == "‹ Esercizi" and pg.locator(".pos").inner_text() == "", "esercizio libero aperto")
        check(pg.locator(".ph").count() == 3 and "3×" in pg.locator(".ph").first.inner_text(), "nella libreria i giri completi (3 fasi, 3 giri)")
        pg.locator('[data-act="play"]').click(); pg.wait_for_timeout(3000); pg.locator('[data-act="play"]').click()
        pg.locator('[data-act="next"]').click(); pg.wait_for_timeout(400)
        check(pg.locator('[data-act="lib"]').count() == NL, "«Chiudi» torna agli esercizi")
        pg.locator('.tabs [data-act="tab"][data-v="oggi"]').click(); pg.wait_for_timeout(400)
        check(f"0 di {NB} fatti" in pg.locator(".app").inner_text(), "la sessione di oggi non è cambiata")

        # 4. Basso a tre note e discesa (dalla libreria: non dipende dalla sessione del giorno)
        pg.locator('[data-act="tab"][data-v="esercizi"]').click(); pg.wait_for_timeout(400)
        pg.locator('[data-act="lib"][data-id="basso"]').click(); pg.wait_for_timeout(500)
        check(pg.locator("#kb-l .mk circle").count() == 3, "basso a tre note")
        pg.locator('[data-act="phase"][data-i="1"]').click(); pg.wait_for_timeout(300)
        for _ in range(24): pg.locator('[data-act="bpm"][data-d="5"]').click()
        pg.locator('[data-act="play"]').click()
        seen = False
        for _ in range(60):
            pg.wait_for_timeout(250)
            if pg.locator("#cname").inner_text().startswith("solo il basso: mi"):
                seen = pg.locator("#kb-l .mk circle[class^='hot']").count() == 1 and pg.locator("#beats i").count() == 1; break
        check(seen, "discesa: sul mi solo il basso, la destra tiene")
        pg.locator('[data-act="play"]').click()
        for _ in range(24): pg.locator('[data-act="bpm"][data-d="-5"]').click()
        pg.locator('[data-act="libclose"]').click(); pg.wait_for_timeout(300)
        # 4b. Scale col metronomo: blocco di testo con «bpm» e passi 60-70-80
        pg.locator('[data-act="lib"][data-id="scale-cinque"]').click(); pg.wait_for_timeout(500)
        check(pg.locator("#mplay").count() == 1 and pg.locator("#passi button").count() == 3, "scale: metronomo e passi 60-70-80")
        pg.locator('#passi button[data-v="80"]').click(); pg.wait_for_timeout(200)
        check(pg.locator("#bpmv").inner_text() == "80" and pg.locator('#passi button[aria-pressed="true"]').inner_text() == "80", "scale: il passo scelto diventa la velocità")
        pg.locator("#mplay").click(); pg.wait_for_timeout(1800)
        check(pg.locator("#mplay").get_attribute("aria-pressed") == "true" and pg.locator("#mbeats i.on").count() == 1, "scale: il metronomo parte e segna il battito")
        pg.locator("#mplay").click(); pg.wait_for_timeout(900)
        check(pg.locator("#mplay").get_attribute("aria-pressed") == "false" and pg.locator("#mbeats i.on").count() == 0, "scale: il metronomo si ferma")
        pg.locator('#passi button[data-v="60"]').click()
        pg.screenshot(path=str(shots / "2b-scale.png"), full_page=True)
        pg.locator('[data-act="libclose"]').click(); pg.wait_for_timeout(300)
        # 4c. Giro in una tonalità con i diesis: in la il sesto grado è fa♯ minore
        pg.locator('[data-act="lib"][data-id="giri-pop-5"]').click(); pg.wait_for_timeout(500)
        pg.locator('[data-act="phase"][data-i="3"]').click(); pg.wait_for_timeout(400)
        chips = pg.locator("#chips").inner_text()
        check("F♯m" in chips or "F#m" in chips, "giro pop in la: c'è fa♯ minore")
        pg.screenshot(path=str(shots / "2c-giro-la.png"), full_page=True)
        pg.locator('[data-act="libclose"]').click(); pg.wait_for_timeout(300)
        pg.locator('.tabs [data-act="tab"][data-v="oggi"]').click(); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.removeItem('leggio-v2')"); pg.reload(); pg.wait_for_timeout(1200)

        # 5. Sessione intera, diario e «Copia per Claude»
        pg.locator('[data-act="start"]').click(); pg.wait_for_timeout(500)
        # il primo blocco è «perno» a 50 BPM: i quattro battiti di conteggio durano 4,8 s, quindi la prima nota arriva dopo circa 4,95 s
        pg.locator('[data-act="play"]').click(); pg.wait_for_timeout(6500)
        check(pg.locator("#kb-r .mk circle[class^='hot']").count() >= 1, "il metronomo fa avanzare la nota rossa")
        pg.locator('[data-act="play"]').click()
        titles = []
        for _ in range(NB + 2):
            titles.append(pg.locator(".bhead h1").inner_text())
            pg.locator('[data-act="next"]').click(); pg.wait_for_timeout(300)
            if pg.locator('[data-act="salva"]').count(): break
        check(len(titles) == NB, f"percorsi {len(titles)} blocchi")
        pg.locator(f'[data-act="rate"][data-id="{PIANO["valuta"][0]["id"]}"][data-v="bene"]').click()
        pg.fill("#nota", "Prova del collaudo")
        pg.locator('[data-act="salva"]').click(); pg.wait_for_timeout(500)
        check(pg.locator("#dstat").inner_text().startswith("Salvato sul telefono alle"), "salvato sul telefono")
        diary = pg.evaluate("JSON.parse(localStorage.getItem('leggio-diario') || '[]')")
        check(len(diary) == 1 and diary[0]["piano"] == VER and diary[0]["nota"] == "Prova del collaudo", "diario: una sessione completa")
        pg.locator("#perclaude").click(); pg.wait_for_timeout(800)
        check(pg.evaluate("navigator.clipboard.readText()").startswith("Leggio del piano, 1 sessione da registrare:"), "testo copiato per Claude")
        fine = pg.locator(".app").text_content()
        lib = {e["id"]: e for e in LIB["esercizi"]}
        giri = [g for s in PIANO["sessione"] for g in (lib.get(s if isinstance(s, str) else s.get("da"), s if isinstance(s, dict) else {}).get("giri") or [])]
        brani, esercizi = [g["titolo"] for g in giri if not g.get("esercizio")], [g["titolo"] for g in giri if g.get("esercizio")]
        check(bool(brani) and all(x in fine for x in brani) and not any(x in fine for x in esercizi), f"Fine: solo i brani ({len(brani)}), non i giri-esercizio ({len(esercizi)})")
        pg.locator('[data-act="home"]').click(); pg.wait_for_timeout(300)

        # 6. Quaderno cifrato
        if CHIAVE:
            pg.goto(URL + "quaderno.html"); pg.wait_for_timeout(1200)
            check("chiuso a chiave" in pg.locator("main").inner_text(), "quaderno senza chiave: chiede la chiave")
            pg.fill("input.chiave", "AAAA" + CHIAVE[4:]); pg.locator("button.apri").click(); pg.wait_for_timeout(1200)
            check("non apre" in pg.locator("main").inner_text(), "chiave sbagliata: lo dice")
            check(pg.evaluate("localStorage.getItem('leggio-chiave')") is None, "chiave sbagliata: non resta sul telefono")
            pg.goto(URL + "quaderno.html#chiave=" + CHIAVE); pg.wait_for_timeout(2000)
            check("chiave=" not in pg.url, "la chiave sparisce dall'indirizzo")
            ncap = pg.locator(".toc > li.cap").count()
            check(ncap >= 4, f"sommario: {ncap} capitoli")
            pg.screenshot(path=str(shots / "3-quaderno.png"), full_page=True)
            pg.locator(".todo input.check").first.click(); pg.wait_for_timeout(300)
            pg.reload(); pg.wait_for_timeout(1500)
            check(pg.locator(".todo input.check").first.is_checked(), "la spunta di un compito resta sul telefono")
            pg.locator("nav.views button", has_text="Cap. 4").click(); pg.wait_for_timeout(1500)
            check(pg.locator("section.sezione").count() == 11, "capitolo 4: 11 paragrafi")
            check(pg.locator(".abc svg").count() >= 1 and pg.locator("svg.kb").count() >= 1, "notazione e tastiere disegnate")
            check(pg.locator(".scheda").count() >= 4, "riassunto a schede")
            check(pg.locator("#s-4-7 svg.circ .c-mag").count() == 12 and pg.locator("#s-4-7 figcaption b").first.inner_text().startswith("Figura 4.3") and pg.locator("#s-4-10 figcaption b").first.inner_text().startswith("Figura 4.5"), "§4.7: il circolo delle quinte (figura 4.3), le figure dopo rinumerate")
            check(pg.locator("#s-4-7 svg.circ .c-mag").first.text_content() == "do" and pg.locator("#s-4-7 svg.circ .c-min").first.text_content() == "la m", "circolo: in alto do maggiore e la minore")
            pg.locator("nav.views button", has_text="Cap. 5").click(); pg.wait_for_timeout(1500)
            # tabelle dei giri: una colonna per grado, ogni riga con tutte le sue celle
            heads = pg.evaluate("[...document.querySelectorAll('#s-5-4 table')].map(t => [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()).join('|'))")
            righe_ok = pg.evaluate("[...document.querySelectorAll('#s-5-4 table tbody tr')].every(r => r.cells.length === 5)")
            check(heads == ["Tonalità|I|V|VI|IV", "Tonalità|I|VI|II|V"] and righe_ok, f"§5.4: giro pop e giro armonico, una colonna per grado {heads}")
            colonne = pg.evaluate("[...document.querySelectorAll('#s-5-4 table')].map(t => [...t.rows[0].cells].map(c => Math.round(c.getBoundingClientRect().left)).join(','))")
            check(len(colonne) == 2 and colonne[0] == colonne[1], f"§5.4: le due tabelle hanno le colonne allineate {colonne}")
            check(pg.locator("details.diario").count() == 1 and pg.locator("details.diario[open]").count() == 0, "capitolo: compiti e note della lezione in fondo, chiusi")
            check(pg.locator("section.sezione").count() == 5 and pg.locator(".abc svg").count() >= 1 and pg.locator("svg.kb").count() >= 1 and pg.locator("table").count() >= 2, "capitolo 5: 5 paragrafi, armature disegnate, tastiera, tabelle")
            pg.screenshot(path=str(shots / "4b-capitolo5.png"), full_page=True)
            pg.screenshot(path=str(shots / "4-capitolo4.png"))
            pg.locator("nav.views button", has_text="Indice analitico").click(); pg.wait_for_timeout(600)
            check(pg.locator(".voce").count() >= 30, "indice analitico")
            # 6b. I due ordini: per lezione (capitoli) e per argomento (parti del manuale)
            pg.locator("nav.views button", has_text="Cap. 2").click(); pg.wait_for_timeout(1200)
            nsez = pg.locator("section.sezione").count()
            check(pg.locator("details.verifiche").count() == nsez and nsez >= 7, f"capitolo 2: {nsez} paragrafi, ognuno con «Fonti e verifiche»")
            testo_cap = pg.locator("main").inner_text().lower()
            check(not any(x in testo_cap.split("compiti")[0] for x in ("il maestro", "da chiedere", "[s]", "[?]")), "capitolo 2: voce da manuale nel testo")
            fig = pg.locator("#s-2-5 figcaption b").first.inner_text()
            pg.evaluate("document.getElementById('s-2-5').scrollIntoView({block:'start'})"); pg.wait_for_timeout(300)
            check(pg.locator("#ordine").is_visible(), "interruttore «Per lezione | Per argomento» visibile")
            pg.locator("#ordine button", has_text="Per argomento").click(); pg.wait_for_timeout(1500)
            check("#parte-" in pg.url and pg.locator("#s-2-5").count() == 1, "cambio d'ordine: si resta sul paragrafo che si leggeva")
            check(pg.locator("#s-2-5 figcaption b").first.inner_text() == fig, "le figure tengono lo stesso numero nei due ordini")
            check(pg.locator("nav.views button", has_text="Parte I").count() >= 1 and pg.locator("nav.views button", has_text="Cap. 1").count() == 0, "per argomento: la barra mostra le parti")
            pg.locator("nav.views button", has_text="Sommario").click(); pg.wait_for_timeout(600)
            nparti = pg.locator(".toc > li.cap").count()
            ntot = pg.locator(".toc > li.cap ol > li").count()
            check(nparti >= 5 and ntot == sum(len(l["sezioni"]) for l in QUADERNO["lezioni"]), f"sommario per argomento: {nparti} parti, {ntot} paragrafi (tutti)")
            pg.screenshot(path=str(shots / "5-sommario-argomenti.png"), full_page=True)
            pg.locator(".toc > li.cap button.cap-row").first.click(); pg.wait_for_timeout(1200)
            check(pg.locator(".dove").count() == pg.locator("section.sezione").count() > 0, "ogni paragrafo di una parte dice da quale capitolo viene")
            rif = pg.locator(".md button.ref").first
            if rif.count():
                dest = "s-" + rif.inner_text().replace("§", "").replace(".", "-"); rif.click(); pg.wait_for_timeout(1200)
                check(pg.locator("#" + dest).count() == 1, "un rimando § porta al suo paragrafo")
            pg.locator("details.verifiche summary").first.click(); pg.wait_for_timeout(300)
            check(pg.locator("details.verifiche[open] li").count() >= 1, "«Fonti e verifiche» si apre")
            pg.screenshot(path=str(shots / "5b-parte.png"))
            pg.reload(); pg.wait_for_timeout(1500)
            check(pg.locator("#ordine button[aria-pressed='true']").inner_text() == "Per argomento", "l'ordine scelto resta alla riapertura")
            pg.locator("#ordine button", has_text="Per lezione").click(); pg.wait_for_timeout(1000)
            check(pg.locator("nav.views button", has_text="Cap. 1").count() == 1, "ritorno all'ordine per lezione")
            pg.reload(); pg.wait_for_timeout(1500)
            check(pg.locator("nav.views button").count() >= 6, "riaperto: la chiave è rimasta sul telefono")
            ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(2000)
            check(pg.locator("nav.views button").count() >= 6 and pg.locator(".loading").count() == 0, "quaderno senza rete")
            ctx.set_offline(False)
            # 6c. Stampa: per capitoli, come sulla carta; un capitolo si stampa da solo e si aggiunge in coda
            pg.locator("#btn-stampa").click(); pg.wait_for_timeout(2500)
            ntot_q = sum(len(l["sezioni"]) for l in QUADERNO["lezioni"])
            check("#stampa" in pg.url and pg.locator("#st-cosa").input_value() == "tutto" and not pg.locator("#ordine").is_visible(), "«Stampa» apre l'anteprima: tutto il quaderno, senza interruttore d'ordine")
            pg.locator(".st-bar .apri").click(); pg.wait_for_timeout(800)
            check(pg.evaluate("window.__stampe || 0") >= 1, "dall'anteprima «Stampa» apre la stampa")
            check(pg.locator(".st-cover h1").count() == 1 and pg.locator("main section.sezione").count() == ntot_q and pg.locator(".voce").count() >= 30, f"stampa: copertina, tutti i {ntot_q} paragrafi, indice analitico")
            ordine_carta = pg.evaluate("[...document.querySelectorAll('main section.sezione')].map(s => s.id.slice(2).replace('-', '.'))")
            atteso = [str(s["num"]) for l in sorted(QUADERNO["lezioni"], key=lambda l: l["data"]) for s in l["sezioni"]]
            check(ordine_carta == atteso, "stampa: i paragrafi in ordine di numero (1.1, 1.2, … 6.5)")
            check(not any(c.isdigit() for c in pg.locator(".st-cover").inner_text()), "stampa: la copertina non ha date né conteggi")
            vis = pg.evaluate("[...document.querySelectorAll('details.verifiche, .dove, .todo, .domande')].filter(e => e.offsetParent !== null).length")
            check(vis == 0, "stampa: niente verifiche, compiti, domande né «Dal capitolo»")
            cap = pg.locator("main").inner_text().lower()
            check("in rosso" not in cap and "in blu" not in cap and "in grigio" in cap, "stampa: le didascalie parlano di grigio e tratteggio, non di colori")
            piedi = pg.evaluate("document.getElementById('st-pagine').textContent")
            check("@page cap1" in piedi and "Capitolo 1 · " in piedi and "Sommario · aggiornato al" in piedi, "stampa: a piè di pagina il nome del capitolo; sommario e indice con la data")
            ult = max(l["numero"] for l in QUADERNO["lezioni"]); nult = len([l for l in QUADERNO["lezioni"] if l["numero"] == ult][0]["sezioni"])
            pg.locator("#st-cosa").select_option("cap-" + str(ult)); pg.wait_for_timeout(1200)
            check(pg.locator(".st-cover").count() == 0 and pg.locator(".st-blocco").count() == 1 and pg.locator("main section.sezione").count() == nult, f"stampa: il capitolo {ult} da solo ({nult} paragrafi)")
            pg.locator("#st-cosa").select_option("cap-6"); pg.wait_for_timeout(1200)  # la griglia con la battuta divisa è nel capitolo 6, che non è più l'ultimo
            meta = pg.evaluate("[...document.querySelectorAll('#s-6-5 .g-b.due')].map(c => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('.g-acc b')].map(x => { const q = x.getBoundingClientRect(); return Math.round((q.left + q.width / 2 - r.left) / r.width * 100); }); })")
            check(bool(meta) and all(len(m) == 2 and abs(m[0] - 25) <= 3 and abs(m[1] - 75) <= 3 for m in meta), f"griglia: nella battuta divisa ogni accordo sta al centro della sua metà {meta}")
            pg.locator("#st-cosa").select_option("agg"); pg.wait_for_timeout(1000)
            check(pg.locator(".st-somm").count() == 1 and pg.locator(".voce").count() >= 30 and pg.locator("main section.sezione").count() == 0 and "aggiornato al" in pg.locator("main").inner_text(), "stampa: sommario e indice da soli, con la data")
            pg.locator("#st-cosa").select_option("tutto"); pg.wait_for_timeout(1500)
            # sulla carta (colonna A4 di 176 mm, circa 665 px) nulla deve uscire dalla colonna: Chrome rimpicciolirebbe tutto
            pg.set_viewport_size({"width": 665, "height": 900}); pg.emulate_media(media="print"); pg.wait_for_timeout(600)
            larghi = pg.evaluate("() => { const W = document.querySelector('main').getBoundingClientRect().width; return [...document.querySelectorAll('main *')].filter(e => e.offsetParent !== null && e.getBoundingClientRect().width > W + 1).map(e => e.tagName + '.' + e.className).slice(0, 5) }")
            check(not larghi, f"stampa: nulla più largo della colonna {larghi}")
            pg.emulate_media(media="screen"); pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300)
            pg.locator(".st-bar .ref").click(); pg.wait_for_timeout(800)
            check("#sommario" in pg.url and pg.title() == "Quaderno · Leggio del piano", "dall'anteprima si torna al quaderno")
            pg.locator(".tabs a", has_text="Esercizi").click(); pg.wait_for_timeout(1500)
            check(pg.locator('[data-act="lib"]').count() == NL, "dal quaderno la scheda Esercizi apre la libreria")
        else:
            print("SALTATO quaderno: manca LEGGIO_CHIAVE")
            ok = False

        # 6b. Pattern: dati, calcoli, tavole, comandi, rimandi al quaderno, uso senza rete
        sys.path.insert(0, str(ROOT))
        import pattern_dati as PD
        PATT = json.loads((REPO / "pattern.json").read_text(encoding="utf-8")); TAV = PATT["tavole"]
        par_q = {str(s["num"]) for l in QUADERNO["lezioni"] for s in l.get("sezioni", [])} if CHIAVE else None
        pr = PD.problemi(PATT, paragrafi=par_q)
        check(not pr, f"Pattern: dati a posto, {len(TAV)} tavole {pr[:3]}")
        def guasta(f):
            d = copy.deepcopy(PATT); f(d); return PD.problemi(d, paragrafi=par_q)
        check(any("non esiste" in x for x in guasta(lambda d: d["tavole"][0].update(motore="inesistente"))), "spia Pattern: un motore che non esiste viene fermato")
        check(any("voce" in x for x in guasta(lambda d: d["tavole"][0].update(tastiera="Il maestro dice così."))), "spia Pattern: «il maestro dice» viene fermato")
        check(any("parola vietata" in x for x in guasta(lambda d: d["tavole"][0].update(serve="La scala è una retta"))), "spia Pattern: una parola di matematica nei testi viene fermata")
        check(any("gruppo" in x for x in guasta(lambda d: d["tavole"][0].update(gruppo="nessuno"))), "spia Pattern: una tavola fuori dai gruppi viene fermata")
        swfinto = pathlib.Path(tempfile.mkdtemp(prefix="leggio-sw-")); shutil.copytree(REPO / "pattern", swfinto / "pattern"); shutil.copytree(REPO / "icons", swfinto / "icons"); shutil.copytree(REPO / "vendor", swfinto / "vendor")
        for f in REPO.glob("*.*"):
            if f.is_file(): shutil.copy(f, swfinto / f.name)
        (swfinto / "pattern" / "motori" / (TAV[0]["motore"] + ".js")).unlink(); (swfinto / "icons" / "icon-192.png").unlink()
        psw = PD.problemi(PATT, repo=swfinto)
        check(any("aggiornerebbe" in x for x in psw) and any("MOTORI non coincide" in x for x in psw), "spia Pattern: un file elencato nel service worker ma assente viene fermato")
        shutil.rmtree(swfinto, ignore_errors=True)
        if CHIAVE: check(any("§9.9" in x for x in guasta(lambda d: d["tavole"][0]["par"].append("9.9"))), "spia Pattern: un paragrafo che non è nel quaderno viene fermato")
        rn = subprocess.run("node --test tests/pattern/*.test.js", shell=True, cwd=str(REPO), capture_output=True, text=True)
        mp = re.search(r"# pass (\d+)", rn.stdout); mf = re.search(r"# fail (\d+)", rn.stdout)
        check(rn.returncode == 0 and mp and int(mp.group(1)) > 0 and mf and int(mf.group(1)) == 0, f"Pattern: calcoli verificati contro i riferimenti ({mp.group(1) if mp else 0} prove, {mf.group(1) if mf else '?'} fallite)")
        pg.goto(URL + "index.html#oggi"); pg.wait_for_timeout(800)
        pg.locator(".tabs a", has_text="Schemi").click(); pg.wait_for_timeout(1500)
        check(pg.locator(".tabs [aria-current='page']").inner_text() == "Schemi", "da Oggi la scheda Schemi apre la sezione")
        attese = len(TAV)
        check(pg.locator("a.carta").count() == attese, f"Pattern: {attese} tavole in elenco")
        gruppi_pieni = [g["titolo"] for g in PATT["gruppi"] if any(t["gruppo"] == g["id"] for t in TAV)]
        check([x.strip() for x in pg.locator(".gruppo h2").all_text_contents()] == gruppi_pieni, f"Pattern: elenco per gruppi, solo quelli con tavole {gruppi_pieni}")
        pg.screenshot(path=str(shots / "7-pattern.png"), full_page=True)
        e0, vuote, sforano, ferme = len(errs), [], [], []
        STATO = "document.querySelector('.pt-graf').innerHTML + '|' + document.querySelector('.pt-lettura').textContent"
        for t in TAV:
            pg.goto(URL + "pattern.html#t-" + t["id"]); pg.wait_for_timeout(800)
            if pg.locator(".pt-graf svg").count() == 0 or not pg.locator(".pt-lettura").inner_text().strip() or pg.locator("h1").inner_text().strip() != t["titolo"]: vuote.append(t["id"])
            # ogni pulsante dei comandi si tocca davvero e deve cambiare il disegno o la riga di lettura
            for sel in (".pt-comandi .scelta button[aria-pressed='false']",):
                for i in range(min(pg.locator(sel).count(), 14)):
                    prima = pg.evaluate(STATO)
                    try: nome = pg.locator(sel).nth(i).inner_text(timeout=1500); pg.locator(sel).nth(i).click(timeout=1500)
                    except Exception: continue
                    pg.wait_for_timeout(60)
                    if pg.evaluate(STATO) == prima: ferme.append(f"{t['id']}: «{nome}»")
            if pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") > 0: sforano.append(t["id"])
        pg.screenshot(path=str(shots / "8-pattern-tavola.png"), full_page=True)
        check(not vuote, f"Pattern: ogni tavola ha titolo, grafico e riga di lettura {vuote}")
        check(not ferme, f"Pattern: ogni comando di ogni tavola cambia il grafico o la riga di lettura {ferme}")
        check(not sforano, f"Pattern: nessuna tavola esce dallo schermo a 390 px {sforano}")
        check(len(errs) == e0, f"Pattern: nessun errore aprendo le tavole e toccando i comandi {errs[e0:e0 + 3]}")
        if CHIAVE:
            t0 = TAV[0]; pg.goto(URL + "pattern.html#t-" + t0["id"]); pg.wait_for_timeout(700)
            pg.locator("a.ref").first.click(); pg.wait_for_timeout(2500)
            sid = "s-" + t0["par"][0].replace(".", "-")
            top = pg.evaluate("(id) => { const e = document.getElementById(id); return e ? e.getBoundingClientRect().top : null; }", sid)
            check("quaderno.html" in pg.url and top is not None and -80 < top < 500, f"Pattern: il rimando §{t0['par'][0]} apre il quaderno su quel paragrafo ({top})")
            pg.locator(".tabs a", has_text="Schemi").click(); pg.wait_for_timeout(1200)
            check(pg.locator("a.carta").count() == attese, "dal quaderno la scheda Pattern apre la sezione")
        # un indirizzo che non esiste più porta all'elenco e non intrappola il tasto Indietro
        pg.goto(URL + "pattern.html"); pg.wait_for_timeout(600)
        pg.goto(URL + "pattern.html#t-" + TAV[1]["id"]); pg.wait_for_timeout(500)
        pg.goto(URL + "pattern.html#t-tavola-che-non-esiste"); pg.wait_for_timeout(600)
        check(pg.locator("a.carta").count() == attese and "#t-" not in pg.url, "Pattern: un indirizzo che non esiste più porta all'elenco")
        pg.go_back(); pg.wait_for_timeout(600)
        check(pg.url.endswith("#t-" + TAV[1]["id"]) and pg.locator(".pt-graf svg").count() >= 1, f"Pattern: da lì il tasto Indietro torna alla tavola di prima ({pg.url.split('/')[-1]})")
        # tutte le combinazioni dei comandi, con i cursori agli estremi: scritte sovrapposte o tagliate, NaN, sforamenti
        rs = subprocess.run([sys.executable, str(ROOT / "pattern_stati.py"), "--tutte"], cwd=str(REPO), capture_output=True, text=True)
        check(rs.returncode == 0 and "TUTTO OK" in rs.stdout, "Pattern: ogni tonalità e ogni mano di ogni tavola, nessuna scritta sovrapposta, tagliata o sotto 12 px " + " | ".join(l for l in rs.stdout.splitlines() if l.startswith("ERR"))[:300])
        chiavi = [k for k in pg.evaluate("caches.keys()") if k.startswith("leggio-")]
        check(chiavi == ["leggio-" + re.search(r"const VERSION = '([^']+)'", (REPO / "sw.js").read_text(encoding="utf-8")).group(1)], f"service worker: una sola cache, quella della versione nuova {chiavi}")
        ctx.set_offline(True); senza = []
        for t in TAV:
            pg.goto(URL + "pattern.html#t-" + t["id"]); pg.wait_for_timeout(600)
            if pg.locator(".pt-graf svg").count() == 0: senza.append(t["id"])
        ctx.set_offline(False)
        check(not senza, f"Pattern senza rete: tutte le tavole si aprono {senza}")

        # 7. Senza rete: app e piano dalla cache
        ctx.set_offline(True); pg.goto(URL + "index.html#oggi"); pg.wait_for_timeout(1500)
        check(pg.locator("ol.blocks > li").count() == NB, "senza rete: app e piano dalla cache")
        ctx.set_offline(False)
        check(not [e for e in errs if "favicon" not in e and "INTERNET_DISCONNECTED" not in e], f"nessun errore in console {errs[:3]}")

        # 8. Tema scuro
        ctx2 = font_finti(b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark"))
        p2 = ctx2.new_page(); p2.goto(URL); p2.wait_for_timeout(1500)
        p2.locator('[data-act="tab"][data-v="esercizi"]').click(); p2.wait_for_timeout(400)
        p2.screenshot(path=str(shots / "5-esercizi-scuro.png"), full_page=True)
        if CHIAVE:
            p2.goto(URL + "quaderno.html#chiave=" + CHIAVE); p2.wait_for_timeout(2000)
            p2.screenshot(path=str(shots / "6-quaderno-scuro.png"))
            check(p2.locator(".toc > li.cap").count() >= 4, "quaderno scuro")
        p2.goto(URL + "pattern.html#t-" + TAV[0]["id"]); p2.wait_for_timeout(1200)
        p2.screenshot(path=str(shots / "9-pattern-scuro.png"), full_page=True)
        check(p2.locator(".pt-graf svg").count() >= 1, "Pattern in tema scuro")

        # 9. Robustezza (senza service worker, per controllare la rete richiesta per richiesta)
        nuovo = lambda: font_finti(b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, service_workers="block"))
        c3 = nuovo(); p3 = c3.new_page()
        p3.route("**/esercizi.json", lambda r: r.abort()); p3.goto(URL); p3.wait_for_timeout(1500)
        n3 = p3.locator("ol.blocks > li").count()
        check(n3 != 1 and "non si è caricata" in p3.locator(".app").inner_text(), f"libreria irraggiungibile al primo avvio: niente sessione monca ({n3} blocchi) e avviso")
        p3.unroute("**/esercizi.json"); p3.locator('[data-act="riprova"]').click(); p3.wait_for_timeout(1500)
        check(p3.locator("ol.blocks > li").count() == NB and "non si è caricata" not in p3.locator(".app").inner_text(), "«Riprova» carica la sessione")
        monca = dict(LIB, esercizi=[e for e in LIB["esercizi"] if e["id"] != "perno"])
        p3.route("**/esercizi.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(monca)))
        p3.reload(); p3.wait_for_timeout(1500)
        check(p3.locator("ol.blocks > li").count() == NB and f"piano {VER}" in p3.locator(".settings").inner_text(),
              "libreria senza un esercizio richiamato: resta la sessione intera di prima")
        p3.unroute("**/esercizi.json"); p3.reload(); p3.wait_for_timeout(1200)
        p3.locator('[data-act="tab"][data-v="esercizi"]').click(); p3.wait_for_timeout(300)
        p3.locator('[data-act="lib"][data-id="armature"]').click(); p3.wait_for_timeout(300)
        p3.locator('[data-act="next"]').click(); p3.wait_for_timeout(300)
        p3.locator('.tabs [data-act="tab"][data-v="oggi"]').click(); p3.wait_for_timeout(300); p3.locator('[data-act="start"]').click(); p3.wait_for_timeout(300)
        for _ in range(NB + 2):
            if p3.locator('[data-act="salva"]').count(): break
            p3.locator('[data-act="next"]').click(); p3.wait_for_timeout(200)
        p3.locator('[data-act="salva"]').click(); p3.wait_for_timeout(500)
        d3 = p3.evaluate("JSON.parse(localStorage.getItem('leggio-diario') || '[]')")
        check(bool(d3) and "armature" in d3[0].get("libero", []), "diario: anche gli esercizi liberi di solo testo")
        c3.close()
        if CHIAVE:
            c4 = nuovo(); p4 = c4.new_page()
            p4.route("**/quaderno.cifrato.json", lambda r: r.abort())
            p4.goto(URL + "quaderno.html#chiave=" + CHIAVE); p4.wait_for_timeout(1500)
            check("Non riesco" in p4.locator("main").inner_text() and "chiave=" not in p4.url, "link con la chiave senza rete: lo dice")
            p4.unroute("**/quaderno.cifrato.json"); p4.locator("button.apri", has_text="Riprova").click(); p4.wait_for_timeout(1500)
            check(p4.locator(".toc > li.cap").count() >= 4 and p4.evaluate("localStorage.getItem('leggio-chiave')") == CHIAVE,
                  "«Riprova» apre con la chiave del link e la salva")
            p4.goto(URL + "quaderno.html#chiave=" + "AAAA" + CHIAVE[4:]); p4.wait_for_timeout(1500)
            check(p4.locator(".toc > li.cap").count() >= 4, "link con chiave sbagliata, ma quella giusta è salvata: si apre")
            c4.close()
        # un motore di Pattern che non arriva: la tavola resta in elenco, lo dice, e «Riprova» la carica
        c6 = nuovo(); p6 = c6.new_page(); m0 = TAV[0]["motore"]
        p6.route(f"**/pattern/motori/{m0}.js", lambda r: r.abort()); p6.goto(URL + "pattern.html"); p6.wait_for_timeout(1500)
        check(p6.locator("a.carta").count() == attese and "non caricata" in p6.locator("#view").inner_text(), "Pattern: un motore irraggiungibile non fa sparire la tavola dall'elenco")
        p6.goto(URL + "pattern.html#t-" + TAV[0]["id"]); p6.wait_for_timeout(700)
        check("non si è caricato" in p6.locator(".pt").inner_text() and p6.locator(".pt-graf svg").count() == 0, "Pattern: la tavola senza motore lo dice")
        p6.unroute(f"**/pattern/motori/{m0}.js"); p6.locator(".pt button", has_text="Riprova").click(); p6.wait_for_timeout(1200)
        check(p6.locator(".pt-graf svg").count() >= 1, "Pattern: «Riprova» carica il motore e disegna la tavola")
        c6.close()
        c5 = nuovo(); p5 = c5.new_page(); p5.goto(URL_V); p5.wait_for_timeout(1500)
        righe = p5.locator("ol.blocks > li")
        vuote = [i for i in range(righe.count()) if not righe.nth(i).locator(".bt b").inner_text().strip()]
        check(righe.count() > 0 and not vuote, f"app 1.0.1 con i dati nuovi: {righe.count()} righe, nessuna vuota")
        c5.close()

        # Tutte le scale (widget «scale»): contesto pulito, così diario e contatori delle altre prove non cambiano
        rd = subprocess.run([sys.executable, str(ROOT / "scale_dati.py"), "--spie"], cwd=str(REPO), capture_output=True, text=True)
        check(rd.returncode == 0 and "SCALE OK" in rd.stdout and rd.stdout.count("spia:") >= 11,
              "scale: note contro music21, dita contro Pattern e contro la tabella a due ottave, sequenze, e le spie diventano rosse " + " | ".join(l for l in rd.stdout.splitlines() if l.startswith("ERR"))[:300] + rd.stderr[-200:])
        c7 = nuovo(); p7 = c7.new_page(); e7 = []
        p7.on("pageerror", lambda e: e7.append(str(e))); p7.on("console", lambda m: e7.append(m.text) if m.type == "error" else None)
        p7.goto(URL); p7.wait_for_timeout(1500)
        p7.locator('[data-act="tab"][data-v="esercizi"]').click(); p7.wait_for_timeout(400)
        p7.locator('[data-act="lib"][data-id="scale-tutte"]').click(); p7.wait_for_timeout(600)
        dita = lambda h: [x.text_content() for x in p7.locator(f"#kb-{h} .mk text.fn").all()]
        segni = lambda h: p7.locator(f"#kb-{h} .mk circle").count()
        check(p7.locator('[data-act="scton"]').count() == 12 and p7.locator('[data-act="scton"][aria-pressed="true"]').inner_text() == "do"
              and p7.locator('[data-act="scott"][aria-pressed="true"]').inner_text() == "2 ottave", "scale: 12 scale, si parte da do su due ottave")
        check(p7.locator('[data-act="phase"]').count() == 4 and p7.locator('[data-act="phase"]').first.inner_text().strip().startswith("Destra") and "dall'alto" not in p7.locator("#phases").inner_text(), "scale: quattro combinazioni (salita e discesa insieme), col nome intero")
        check(segni("r") == 15 and "".join(dita("r")) == "123123412312345" and p7.locator("#kb-l").count() == 0, "scale: do a due ottave, 15 note con le dita 1-2-3-1-2-3-4-1-2-3-1-2-3-4-5")
        check(p7.locator("#shift").inner_text() == "Parti con: pollice su do centrale", "scale: la riga d'aiuto dice dito e nota di partenza")
        larga = p7.evaluate("() => { const b = document.querySelector('#kb-r'), s = b.querySelector('svg'); return [b.classList.contains('wide'), s.getBoundingClientRect().width > b.clientWidth + 50, b.clientWidth]; }")
        check(larga[0] and larga[1], f"scale: a 390 px la tastiera di due ottave resta grande e scorre {larga}")
        p7.locator('[data-act="scton"][data-v="Eb"]').click(); p7.wait_for_timeout(300)
        p7.locator('[data-act="scott"][data-v="1"]').click(); p7.wait_for_timeout(300)
        info = p7.locator("#scinfo").inner_text()
        check("mi♭ maggiore" in info and "3 bemolle: si♭ mi♭ la♭" in info, f"scale: mi♭ maggiore, tre bemolle nell'ordine giusto ({info})")
        check(segni("r") == 8 and "".join(dita("r")) == "21234123", "scale: mi♭ a un'ottava, dita 2-1-2-3-4-1-2-3")
        nomi = [x.text_content() for x in p7.locator("#kb-r .mk text.klab").all()]
        check("mi♭" in nomi and "la♭" in nomi and "si♭" in nomi and not any("♯" in x for x in nomi), f"scale: i tasti neri hanno il nome della tonalità (mi♭, non re♯) {nomi}")
        stretta = p7.evaluate("() => document.querySelector('#kb-r').classList.contains('wide')")
        check(not stretta, "scale: a un'ottava la tastiera sta tutta nello schermo")
        # sulla tastiera disegnata: 12 scale × 2 ottave × 2 mani, nessun pollice (1) dentro un segno su tasto nero
        SEGNI = "h => [...document.querySelectorAll('#kb-' + h + ' .mk circle')].map(c => [c.getAttribute('class'), c.nextElementSibling ? c.nextElementSibling.textContent : ''])"
        pollice_nero, viste = [], 0
        for ott in ("2", "1"):
            p7.locator(f'[data-act="scott"][data-v="{ott}"]').click(); p7.wait_for_timeout(120)
            for ton in ["C", "G", "D", "A", "E", "B", "F", "Bb", "Eb", "Ab", "Db", "Gb"]:
                p7.locator(f'[data-act="scton"][data-v="{ton}"]').click(); p7.wait_for_timeout(120)
                for fase, h in (("0", "r"), ("1", "l")):
                    p7.locator(f'[data-act="phase"][data-i="{fase}"]').click(); p7.wait_for_timeout(120)
                    sg = p7.evaluate(SEGNI, h); viste += len(sg) == (15 if ott == "2" else 8)
                    if any(c.endswith("-b") and f == "1" for c, f in sg): pollice_nero.append(ton + ott + h)
        check(viste == 48 and pollice_nero == [], f"scale: sulla tastiera disegnata il pollice non cade mai su un tasto nero ({viste}/48 tastiere complete) {pollice_nero[:3]}")
        p7.locator('[data-act="scton"][data-v="Eb"]').click(); p7.wait_for_timeout(200)
        p7.locator('[data-act="phase"][data-i="2"]').click(); p7.wait_for_timeout(400)
        check(segni("r") == 8 and segni("l") == 8 and "".join(dita("l")) == "32143213", "scale: insieme, due tastiere; sinistra di mi♭ 3-2-1-4-3-2-1-3")
        check(p7.locator("#shift").inner_text() == "Parti con: destra indice su mi♭ · sinistra medio su mi♭", "scale: insieme, la riga d'aiuto nomina le due mani")
        p7.screenshot(path=str(shots / "8a-scale-mib-insieme.png"), full_page=True)
        # moto contrario: partendo vicine, la destra va a destra e la sinistra va a sinistra
        p7.locator('[data-act="phase"][data-i="3"]').click(); p7.wait_for_timeout(400)
        for _ in range(24): p7.locator('[data-act="bpm"][data-d="5"]').click()
        cx2 = lambda: p7.evaluate("() => ['r', 'l'].map(h => { const c = document.querySelector('#kb-' + h + ' .mk circle[class^=hot]'); return c ? +c.getAttribute('cx') : null; })")
        p7.locator('[data-act="play"]').click()
        pos = []
        for _ in range(40):
            p7.wait_for_timeout(120); a, bb = cx2()   # le due mani lette nello stesso istante
            if a is not None and bb is not None and (not pos or pos[-1] != (a, bb)): pos.append((a, bb))
            if len(pos) >= 4: break
        check(len(pos) >= 4 and pos[1][0] > pos[0][0] and pos[1][1] < pos[0][1] and pos[3][0] > pos[1][0] and pos[3][1] < pos[1][1], f"scale: nel contrario le mani si allontanano {pos[:4]}")
        visto_boa = False
        for _ in range(40):
            if "Giro di boa" in p7.locator("#shift").inner_text(): visto_boa = True; break
            p7.wait_for_timeout(60)
        check(visto_boa, "scale: in cima la riga d'aiuto avvisa del giro di boa")
        # la combinazione finisce e parte da sola la successiva; alla fine dell'ultima la scala risulta fatta
        fatto = False
        for _ in range(120):
            p7.wait_for_timeout(250)
            if p7.locator(".banner").count() and "Fatto" in p7.locator(".banner").inner_text(): fatto = True; break
        check(fatto, "scale: dopo l'ultima combinazione il blocco si chiude")
        check(p7.locator('[data-act="scton"][data-v="Eb"]').get_attribute("class") == "sct ok" and p7.locator('.sct.ok').count() == 1, "scale: la scala finita è segnata, le altre no")
        p7.wait_for_timeout(500)
        st7 = p7.evaluate("() => JSON.parse(localStorage.getItem('leggio-v2'))")
        check(st7["scala"].get("scale-tutte") == {"ton": "Eb", "ott": 1} and st7["scalaFatte"].get("scale-tutte") == ["Eb"], "scale: scelta e scale fatte restano salvate sul telefono")
        # cambiare scala riparte dalla prima combinazione e azzera i giri; la scelta resta dopo aver riaperto l'app
        p7.locator('[data-act="scton"][data-v="B"]').click(); p7.wait_for_timeout(300)
        check(p7.locator(".banner").count() == 0 and p7.locator('[data-act="phase"][aria-current="step"]').get_attribute("data-i") == "0" and "".join(dita("r")) == "12312345", "scale: cambiando scala si riparte dalla prima combinazione")
        p7.locator('[data-act="phase"][data-i="1"]').click(); p7.wait_for_timeout(300)
        check("".join(dita("l")) == "43214321", "scale: si maggiore, la sinistra parte dal quarto dito (4-3-2-1-4-3-2-1)")
        p7.reload(); p7.wait_for_timeout(1500)
        check(p7.locator('[data-act="scton"][aria-pressed="true"]').inner_text() == "si" and p7.locator('[data-act="scott"][aria-pressed="true"]').inner_text() == "1 ottava", "scale: riaprendo l'app ritrovi la scala e le ottave scelte")
        p7.locator('[data-act="scott"][data-v="2"]').click(); p7.wait_for_timeout(300)
        p7.locator('[data-act="phase"][data-i="3"]').click(); p7.wait_for_timeout(400)
        p7.screenshot(path=str(shots / "8b-scale-si-contrario-2-ottave.png"), full_page=True)
        check(p7.locator("#shift").inner_text() == "Parti con: destra pollice su si · sinistra pollice su si", f"scale: il moto contrario parte dai pollici, mani vicine ({p7.locator('#shift').inner_text()})")
        p7.locator('[data-act="libclose"]').click(); p7.wait_for_timeout(300)
        riga = p7.locator('[data-act="lib"][data-id="scale-tutte"]')
        check(riga.count() == 1 and "Tutte le scale maggiori" in riga.inner_text(), "scale: l'esercizio è nell'elenco, area Scale")
        check(not [e for e in e7 if "favicon" not in e], f"scale: nessun errore in console {e7[:3]}")
        c7.close()
        b.close()
    # Le spie dello schema 3 devono saper diventare rosse: quaderno buono = zero problemi, quaderno guastato apposta = problema
    if CHIAVE:
        import copy
        check(QT.schema(QUADERNO) >= 3 and QT.problemi_schema3(QUADERNO) == [], "quaderno pubblicato: schema 3, controlli superati")
        def guasto(f):
            d = copy.deepcopy(QUADERNO); f(d); return QT.problemi_schema3(d)
        s0 = lambda d: d["lezioni"][-1]["sezioni"][0]
        check(any("voce" in x for x in guasto(lambda d: s0(d)["blocchi"].insert(0, {"tipo": "testo", "md": "Il maestro dice di rallentare."}))), "spia: «il maestro dice» nel testo viene fermato")
        check(any("verifica" in x for x in guasto(lambda d: s0(d).update(verifiche=[]))), "spia: paragrafo senza verifiche viene fermato")
        check(any("senza posto" in x for x in guasto(lambda d: d["manuale"]["parti"][0]["sezioni"].pop(0))), "spia: paragrafo fuori dall'ordine per argomento viene fermato")
        check(any("non ammesso" in x for x in guasto(lambda d: s0(d)["blocchi"].append({"tipo": "nota", "esito": "da_chiedere", "md": "x"}))), "spia: nota «da chiedere» viene fermata")
        check(any("griglia" in x for x in guasto(lambda d: s0(d)["blocchi"].append({"tipo": "griglia", "titolo": "X", "righe": [{"battute": [[["I", "A"], ["V", "E"], ["VI", "F♯m"]]]}]}))), "spia: una griglia con tre accordi in una battuta viene fermata")
        import capitolo as CAP
        check(any("non «F♯»" in x for x in CAP.problemi_griglie({"sezioni": [{"num": "9.1", "blocchi": [CAP.G("X", [CAP.riga(["I A", "VI F♯"])], tonalita="A")]}]})), "spia: in una griglia una sigla che non è l'accordo del suo grado viene fermata")
    r = subprocess.run([sys.executable, str(REPO / "tools" / "quaderno.py"), "cartelle", str(REPO)], capture_output=True, text=True, env=dict(os.environ))
    check(r.returncode != 0 and not (REPO / "lezioni").exists(), "il quaderno in chiaro non si può scrivere nel repository")
finally:
    srv.terminate(); srv_v.terminate(); shutil.rmtree(VECCHIA, ignore_errors=True)
print("TUTTO OK" if ok else "CI SONO ERRORI")
