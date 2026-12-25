"""Prove del Quaderno nella prova «Cenno» (cenno/quaderno.html), con un quaderno finto: la chiave vera non serve.
Uso: python3 tests/cenno_quaderno.py [--foto CARTELLA] [--solo 1,4,8]
Il quaderno finto lo costruisce tests/cenno_finto.py in una cartella provvisoria, oppure si prende da LEGGIO_FINTO. Playwright lo serve al
posto di quello vero, che non si tocca. Per la parte 7 serve axe-core (AXE=/percorso/axe.min.js), per la 8 pdftoppm e Pillow.
Stampa una riga per controllo, alla fine «TUTTO OK» o «CI SONO ERRORI» (ed esce con 1).
Parti: 1 la chiave · 2 la prima schermata · 3 la ricerca · 4 la lettura · 5 il tasto Indietro e gli indirizzi · 6 lezione, glossario,
Schemi · 7 ogni schermata a tre misure e tre temi (scorrimento, bersagli, gialli, piega, axe), col testo al 200% e a movimento
ridotto, da tastiera · 8 la stampa, uguale a quella dell'app in uso foglio per foglio."""
import asyncio, http.server, json, os, pathlib, subprocess, sys, tempfile, threading
from playwright.async_api import async_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
import cenno_finto
FINTO = pathlib.Path(os.environ["LEGGIO_FINTO"]) if os.environ.get("LEGGIO_FINTO") else cenno_finto.costruisci(tempfile.mkdtemp(prefix="leggio-finto-"))
AXE = pathlib.Path(os.environ.get("AXE", "/home/claude/axe/package/axe.min.js"))
CHROME = "/usr/bin/google-chrome"
FOTO = pathlib.Path(sys.argv[sys.argv.index("--foto") + 1]) if "--foto" in sys.argv else None
CHIAVE, CIFRATO = (FINTO / "chiave.txt").read_text().strip(), (FINTO / "quaderno.cifrato.json").read_text()
DATI = json.loads((FINTO / "quaderno.json").read_text(encoding="utf-8"))
PAR = [s for l in DATI["lezioni"] for s in l["sezioni"]]
PARTI = DATI["manuale"]["parti"]
CHIUSO, STRETTO, APERTO = (554, 739), (360, 740), (1088, 678)
errori = 0


def ok(cond, testo, dettaglio=""):
    global errori
    if not cond: errori += 1
    print(("ok     " if cond else "ERRORE ") + testo + (f"  → {dettaglio}" if not cond and dettaglio != "" else ""), flush=True)


class Muto(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=str(REPO), **k)
    def log_message(s, *a): pass
    def end_headers(s): s.send_header("Cache-Control", "no-store"); super().end_headers()


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Muto); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f"http://127.0.0.1:{srv.server_port}/"
Q = B + "cenno/quaderno.html"
guai = []                                            # errori della pagina, in qualunque prova

# ciò che si controlla su ogni schermata ferma
ESAME = """() => {
  const W = document.documentElement.clientWidth, cima = [...document.querySelectorAll('.c-pagina-sopra')].pop() || document.querySelector('#pagina'), fuori = [];
  const vede = e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true}); };
  const scorre = e => { for (let x = e.parentElement; x && x !== cima.parentElement; x = x.parentElement) if (x !== cima && /auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX)) return true; return false; };
  for (const e of cima.querySelectorAll('*')){ if (!vede(e) || e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(); if ((r.right > W + 1 || r.left < -1) && !scorre(e) && !e.closest('.sr')) fuori.push(e.tagName + '.' + e.className + ' ' + Math.round(r.left) + '–' + Math.round(r.right)); }
  const tocchi = [...cima.querySelectorAll('button,a[href],summary,input,[role=button]')].filter(e => vede(e) && !e.closest('svg'));
  // un collegamento dentro una frase è esente (WCAG 2.5.8); le caselle hanno il bersaglio nel ::after
  const piccoli = tocchi.filter(e => { const r = e.getBoundingClientRect(); if (e.matches('input[type=checkbox]')) return false; if (e.matches('a') && getComputedStyle(e).display === 'inline') return r.height < 32; return r.height < 43.5 || r.width < 43.5; }).map(e => e.outerHTML.slice(0, 90) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
  const gialli = [...cima.querySelectorAll('.c-azione[data-peso=primaria]')].filter(e => { const r = e.getBoundingClientRect(); return vede(e) && r.bottom > 0 && r.top < innerHeight; }).length;
  const piega = innerWidth >= 860 ? tocchi.filter(e => { const r = e.getBoundingClientRect(); return r.left < 540 && r.right > 548; }).map(e => e.outerHTML.slice(0, 90)) : [];
  return {laterale: Math.max(document.documentElement.scrollWidth - W, cima.scrollWidth - cima.clientWidth), fuori: fuori.slice(0, 4), piccoli: piccoli.slice(0, 4), gialli, piega: piega.slice(0, 3), h1: cima.querySelectorAll('h1').length};
}"""
# axe: fuori la carta (è un'immagine) e una regola sperimentale che riguarda solo i nomi dati dai motori degli Schemi, che non si toccano
# quanti caratteri tiene una riga di testo da leggere
RIGHE = """() => { let max = 0; for (const p of document.querySelectorAll('.q-testo .q-md > p, .q-testo .q-md > ul > li')){ const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), r = document.createRange(), righe = new Map();
  for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.length; i++){ r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getClientRects()[0]; if (b){ const k = Math.round((b.top + b.bottom) / 2 / 6); righe.set(k, (righe.get(k) || '') + n.nodeValue[i]); } }
  max = Math.max(max, ...[...righe.values()].map(t => t.trim().length)); } return max; }"""


async def contesto(b, misura, chiave=True, tema=None, stato=None, **k):
    c = await b.new_context(viewport={"width": misura[0], "height": misura[1]}, locale="it-IT", service_workers="block", **k)
    await c.route("**/quaderno.cifrato.json*", lambda r: r.fulfill(body=CIFRATO, content_type="application/json"))
    s = dict({"modo": "lezioni"}, **(stato or {}), **({"tema": tema} if tema else {}))
    await c.add_init_script(("if (location.protocol.startsWith('http')){ " + (f"if (!localStorage.getItem('leggio-chiave')) localStorage.setItem('leggio-chiave', '{CHIAVE}');" if chiave else "")
                             + f"if (!localStorage.getItem('leggio-cenno-stato')) localStorage.setItem('leggio-cenno-stato', {json.dumps(json.dumps(s))}); }}"))
    return c


async def pagina(c):
    p = await c.new_page()
    p.on("pageerror", lambda e: guai.append(str(e)))
    p.on("console", lambda m: guai.append(m.text + " " + str(m.location.get("url", ""))) if m.type == "error" and "ERR_FAILED" not in m.text else None)
    return p


volta = 0
async def apri(p, v="", attesa=900):
    global volta; volta += 1                          # un indirizzo nuovo ogni volta: la pagina si carica da capo
    await p.goto(f"{Q}?{volta}" + ("#" + v if v else ""))
    await p.wait_for_function("() => document.querySelector('.q-casa, #q-porta, .c-vuoto')", timeout=15000); await p.wait_for_timeout(attesa)

titolo = lambda p: p.evaluate("() => ([...document.querySelectorAll('.c-pagina-sopra')].pop() || document.querySelector('#pagina')).querySelector('h1').textContent.replace('\\u200b', '')")
quante = lambda p: p.evaluate("() => document.querySelectorAll('.c-pagina-sopra').length")
stato = lambda p: p.evaluate("() => (JSON.parse(localStorage.getItem('leggio-cenno-stato')) || {}).quaderno || {}")
async def cerca(p, t): await p.fill("#q-cerca", t); await p.wait_for_timeout(450)


async def prova_chiave(b):
    print("\n1. la chiave")
    c = await contesto(b, CHIUSO, chiave=False); p = await pagina(c); await apri(p)
    ok(await p.locator("#q-chiave").count() == 1 and "Serve la chiave" in await p.inner_text("#q-porta"), "senza chiave: dice che cosa serve, con il campo")
    e = await p.evaluate(ESAME); ok(e["laterale"] <= 0 and not e["piccoli"] and e["gialli"] == 1, "senza chiave: schermata in ordine", e)
    await p.fill("#q-chiave", "sbagliata-abc"); await p.press("#q-chiave", "Enter"); await p.wait_for_timeout(600)
    ok(await p.input_value("#q-chiave") == "sbagliata-abc" and "Copia di nuovo" in await p.inner_text("#q-chiave-a") and await p.evaluate("() => localStorage.getItem('leggio-chiave')") is None, "chiave sbagliata: dice che cosa fare, tiene ciò che è scritto, non la salva")
    await p.fill("#q-chiave", f"Ecco: «https://esempio.it/leggio/quaderno.html#chiave={CHIAVE}»."); await p.click("#q-porta button"); await p.wait_for_selector(".q-casa")
    ok(await p.evaluate("() => localStorage.getItem('leggio-chiave')") == CHIAVE, "un messaggio col link dentro apre il quaderno e salva la chiave"); await c.close()
    c = await contesto(b, CHIUSO, chiave=False); p = await pagina(c); await p.goto(Q + "#chiave=" + CHIAVE); await p.wait_for_selector(".q-casa")
    ok("chiave" not in p.url and await titolo(p) == "Quaderno", "il link #chiave=… apre il quaderno e la toglie dall'indirizzo", p.url); await c.close()
    c = await contesto(b, CHIUSO); await c.unroute("**/quaderno.cifrato.json*"); giu = {"v": True}
    await c.route("**/quaderno.cifrato.json*", lambda r: r.abort() if giu["v"] else r.fulfill(body=CIFRATO, content_type="application/json"))
    p = await pagina(c); await apri(p); ok("non è arrivato" in await p.inner_text("#pagina"), "senza rete: lo dice"); giu["v"] = False
    await p.click("[data-act=riprova]"); await p.wait_for_selector(".q-casa"); ok(True, "senza rete: «Riprova» apre il quaderno"); await c.close()


async def prova_casa(b):
    print("\n2. la prima schermata")
    c = await contesto(b, CHIUSO); p = await pagina(c); await apri(p)
    t = await p.inner_text("#q-scena"); ok(await p.locator("[data-peso=primaria]").count() == 1 and "comincia da qui" in t and "ltima lezione" in t, "mai letto: si comincia dal primo paragrafo, e l'ultima lezione è a un tocco", t)
    ok("manuale" in await p.inner_text("#pagina .c-testata"), "mai letto: la testata dice che cos'è")
    nomi = await p.eval_on_selector_all("#q-elenco details summary b", "x => x.map(e => e.textContent)")
    ok(nomi == [x["titolo"] for x in PARTI], "gli argomenti, nell'ordine del manuale", nomi)
    await p.evaluate("() => document.querySelectorAll('#q-elenco details').forEach(d => d.open = true)")
    v = await p.eval_on_selector_all("#q-elenco .c-voce", "x => x.map(e => e.dataset.vista.slice(4))")
    ok(v == [n for x in PARTI for n in x["sezioni"]], "ogni argomento ha i suoi paragrafi, in fila")
    await p.click(".c-scelta button:has-text('Per lezione')"); await p.wait_for_timeout(500)
    ok(await p.eval_on_selector_all("#q-elenco .c-voce", "x => x.map(e => e.dataset.vista)") == [f"cap-{l['numero']}" for l in reversed(DATI["lezioni"])], "per lezione: la più recente è la prima")
    ok(await p.eval_on_selector_all("#q-porte .c-porta b", "x => x.map(e => e.textContent)") == ["Schemi", "Glossario", "Stampa"], "le porte: Schemi, Glossario, Stampa")
    await p.click("[data-act=come-fatto]"); await p.wait_for_timeout(500); ok("calcolo" in await p.inner_text("#foglio"), "«Com'è fatto questo quaderno» si apre in un foglio"); await c.close()
    c = await contesto(b, CHIUSO, stato={"quaderno": {"vista": "par-4.7", "via": "argomenti", "capVisto": 6}}); p = await pagina(c); await apri(p)
    t = await p.inner_text("#q-scena"); ok("Riprendi da" in t and "La relativa minore" in t and "Scale e tonalità, 4 di 5" in t and await p.locator("[data-peso=primaria]").count() == 1, "da riprendere: nome, dove sei, un giallo", t)
    ok("Lezione nuova" in t, "la lezione arrivata dopo si vede nella scena"); await c.close()


async def prova_ricerca(b):
    print("\n3. la ricerca")
    c = await contesto(b, CHIUSO, has_touch=True); p = await pagina(c); await apri(p); await p.tap("#q-cerca"); await p.wait_for_timeout(600)
    righe = lambda: p.eval_on_selector_all("#q-elenco .c-voce", "x => x.map(e => e.dataset.vista.slice(4))")
    for q, atteso in (("rivolto", "3.2"), ("RELATIVA minore", "4.7"), ("sol diesis", "4.7"), ("tonalita vicine", "4.8"), ("Hanon", "2.1"), ("pollice sotto", "1.2"), ("§", None)):
        await cerca(p, q); r = await righe()
        if atteso: ok(atteso in r[:3], f"«{q}» trova {atteso} fra i primi tre", r[:5])
    await cerca(p, "rivolto"); ok(await p.locator(".q-definizione").count() == 1 and await p.locator("#q-elenco .c-voce__breve b").count() > 3, "la parola ha la sua definizione, i risultati il pezzo di testo")
    y = await p.evaluate("() => document.querySelector('.q-cerca').getBoundingClientRect().top"); ok(0 <= y < 40, "mentre cerchi il campo resta in cima", y)
    await cerca(p, "rivlti"); ok(await p.locator(".c-voce").count() == 0 and await p.locator("[data-act=prova]").inner_text() == "rivolti", "niente trovato: propone la parola vicina")
    y2 = await p.evaluate("() => document.querySelector('.q-cerca').getBoundingClientRect().top"); ok(abs(y2 - y) < 2, "e il campo non si sposta", (y, y2))
    await p.click("[data-act=prova]"); await p.wait_for_timeout(300); ok(len(await righe()) > 3 and await p.input_value("#q-cerca") == "rivolti", "la proposta funziona")
    await cerca(p, "zzzz"); await p.click(".q-zero [data-act=svuota]"); await p.wait_for_timeout(400); ok(await p.locator("#q-elenco details").count() == len(PARTI), "l'uscita riporta agli argomenti")
    await cerca(p, "tritono"); await p.locator("#q-elenco .c-voce").first.click(); await p.wait_for_timeout(900); await p.go_back(); await p.wait_for_timeout(700)
    ok(await p.input_value("#q-cerca") == "tritono" and len(await righe()) > 0 and await quante(p) == 0, "tornando da un risultato la ricerca è ancora lì"); await c.close()


async def prova_lettura(b):
    print("\n4. la lettura")
    c = await contesto(b, CHIUSO, has_touch=True); p = await pagina(c); await apri(p)
    await p.tap("#parte-1 summary"); await p.wait_for_timeout(700); prima = PARTI[0]["sezioni"][0]; await p.tap(f"[data-vista='par-{prima}']"); await p.wait_for_timeout(900)
    visti, male, massimo = [], [], 0
    for i in range(len(PAR) + 1):
        num = await p.evaluate("() => location.hash.slice(5)"); s = next(x for x in PAR if x["num"] == num); visti.append(num); massimo = max(massimo, await p.evaluate(RIGHE))
        d = await p.evaluate("() => { const e = document.querySelector('.q-testo'); return {testo: e.innerText.length, fig: e.querySelectorAll('.q-fig').length, vuote: [...e.querySelectorAll('.q-abc')].filter(x => !x.querySelector('svg')).length, fonti: e.querySelectorAll('.q-verifiche li').length, schemi: e.querySelectorAll('.schema').length}; }")
        fig = sum(1 for x in s["blocchi"] if x["tipo"] == "figura") + sum(1 for x in s["blocchi"] if x.get("abc"))
        if await titolo(p) != s["titolo"] or d["fig"] != fig or d["vuote"] or d["fonti"] != len(s["verifiche"]) or d["testo"] < 80: male.append((num, d, fig))
        e = await p.evaluate(ESAME)
        if e["laterale"] > 0 or e["fuori"] or e["piccoli"] or e["gialli"] > 1: male.append((num, e))
        if i == len(PAR) - 1: break
        await p.evaluate("() => { const e = document.querySelector('.c-pagina-sopra'); e.scrollTop = e.scrollHeight; }"); await p.wait_for_timeout(120)
        if await p.locator(".q-avanti[data-peso=primaria]").count() != 1: male.append((num, "in fondo «Avanti» non si accende"))
        await p.click(".q-avanti"); await p.wait_for_timeout(330)
    ok(visti == [n for x in PARTI for n in x["sezioni"]], "«Avanti» legge tutto, in ordine di argomento", visti)
    ok(not male, "ogni paragrafo: titolo, figure, notazione, fonti, niente fuori posto", male[:3])
    ok(massimo <= 66, f"righe al più 66 caratteri, da chiuso (la più lunga: {massimo})", massimo)
    ok(await p.locator(".q-avanti").inner_text() == "Finito", "in fondo al quaderno c'è «Finito»"); await p.click(".q-avanti"); await p.wait_for_timeout(700)
    ok(await quante(p) == 0 and not (await stato(p)).get("vista") and await p.locator("[data-peso=primaria]").count() == 0, "finito: niente da riprendere, niente giallo")
    # «Avanti» si accende solo in fondo; il dito gira pagina; la riga di sotto è quella giusta
    await apri(p, "par-4.7"); ok(await p.locator(".q-avanti[data-peso=primaria]").count() == 0, "appena aperto un paragrafo lungo «Avanti» non è giallo")
    striscia = """async ([da, a, y]) => { const el = document.elementFromPoint(da, y), t = x => new Touch({identifier: 1, target: el, clientX: x, clientY: y}); el.dispatchEvent(new TouchEvent('touchstart', {touches: [t(da)], changedTouches: [t(da)], bubbles: true})); await new Promise(r => setTimeout(r, 90)); el.dispatchEvent(new TouchEvent('touchend', {touches: [], changedTouches: [t(a)], bubbles: true})); }"""
    await p.evaluate(striscia, [420, 180, 260]); await p.wait_for_timeout(600); ok(p.url.endswith("#par-4.8"), "il dito verso sinistra va avanti", p.url)
    await p.evaluate(striscia, [150, 400, 260]); await p.wait_for_timeout(600); ok(p.url.endswith("#par-4.7"), "il dito verso destra torna indietro", p.url)
    await p.go_back(); await p.wait_for_timeout(700); ok(await quante(p) == 0 and "La relativa minore" in await p.inner_text("#q-scena"), "Indietro: la prima schermata dice ciò che hai appena letto"); await c.close()
    # da aperto: due colonne, la piega in mezzo
    c = await contesto(b, APERTO); p = await pagina(c); male, massimo = [], 0
    for s in PAR:
        await apri(p, "par-" + s["num"], 350); e = await p.evaluate(ESAME); massimo = max(massimo, await p.evaluate(RIGHE))
        d = await p.evaluate("""() => { const F = [...document.querySelectorAll('.q-testo > *')].map(x => x.getBoundingClientRect()); const urti = []; F.forEach((a, i) => F.forEach((c, j) => { if (j > i && a.left < c.right && c.left < a.right && a.top < c.bottom - 1 && c.top < a.bottom - 1) urti.push([i, j]); })); return {urti, piega: F.filter(r => r.left < 544 && r.right > 544).length, destra: F.filter(r => r.left > 544).length}; }""")
        if d["urti"] or d["piega"] or not d["destra"] or e["laterale"] > 0 or e["piega"] or e["fuori"]: male.append((s["num"], d, e))
    ok(not male, "da aperto: due colonne, niente si sovrappone, niente a cavallo della piega", male[:3]); ok(massimo <= 66, f"righe al più 66 caratteri, da aperto (la più lunga: {massimo})", massimo)
    await apri(p, "par-5.5"); await p.set_viewport_size({"width": 554, "height": 739}); await p.wait_for_timeout(400)
    ok(await p.evaluate("() => document.querySelector('.q-testo').dataset.due == null && ![...document.querySelectorAll('.q-testo > *')].some(x => x.style.top)"), "chiudendo il telefono il testo torna in una colonna")
    ok(await p.locator(".q-indice .c-voce").count() == 4, "un paragrafo lungo ha l'elenco delle sue parti"); await p.click(".q-indice .c-voce >> nth=2"); await p.wait_for_timeout(700)
    ok(await p.evaluate("() => { const y = document.activeElement.getBoundingClientRect().top; return document.activeElement.tagName === 'H2' && y >= 0 && y < 200; }"), "e porta alla parte toccata"); await c.close()


async def prova_indietro(b):
    print("\n5. il tasto Indietro e gli indirizzi")
    c = await contesto(b, CHIUSO, has_touch=True); p = await pagina(c)
    for v, t in (("par-4.7", "La relativa minore"), ("cap-4", "Il circolo delle quinte"), ("indice", "Glossario"), ("stampa", "Stampa"), ("schemi", "Schemi"), ("schema-circolo", "Il circolo delle quinte"), ("sommario", "Quaderno"), ("par-99.9", "Quaderno")):
        await apri(p, v, 500); ok((await titolo(p)).startswith(t), f"#{v} apre «{t}»", await titolo(p))
    await apri(p, "parte-3", 500); ok(await p.locator("#parte-3[open]").count() == 1 and await quante(p) == 0, "#parte-3 apre il suo argomento")
    await p.goto(B + "cenno/"); await p.wait_for_timeout(1200); await p.click("#barra [data-quaderno]"); await p.wait_for_selector(".q-casa"); await p.wait_for_timeout(700)
    await p.tap(".c-scelta button:has-text('Per lezione')"); await p.wait_for_timeout(400); await p.tap("[data-vista=cap-7]"); await p.wait_for_timeout(900)
    await p.tap(".c-pagina-sopra [data-vista='par-7.5']"); await p.wait_for_timeout(900); ok("Lezione 7, 3 di 3" in await p.inner_text(".c-pagina-sopra:last-of-type .c-testata, .c-pagina-sopra[data-tutto] .c-testata"), "da una lezione si legge nell'ordine della lezione")
    await p.tap(".c-pagina-sopra[data-tutto] .q-ref"); await p.wait_for_timeout(900); ok(await quante(p) == 3 and p.url.endswith("#par-4.5"), "un § apre l'altro paragrafo sopra", (await quante(p), p.url))
    giro = []
    for _ in range(4): await p.go_back(); await p.wait_for_timeout(800); giro.append(p.url.rsplit("/", 1)[1])
    ok(giro[0].endswith("#par-7.5") and giro[1].endswith("#cap-7") and not giro[2].count("cap") and "quaderno" not in giro[3], "Indietro: § → paragrafo → lezione → quaderno → Home", giro)
    # tocchi nervosi: aprire e chiudere in fretta non fa uscire dal quaderno
    await apri(p, "", 600)
    for _ in range(4):
        await p.evaluate("() => document.querySelector('#q-porte [data-vista=schemi]').click()"); await p.wait_for_timeout(60); await p.evaluate("() => document.querySelector('.c-pagina-sopra [data-act=indietro]')?.click()"); await p.wait_for_timeout(60)
    await p.wait_for_timeout(1500); ok("quaderno" in p.url and await quante(p) == 0 and await p.evaluate("() => !document.querySelector('#pagina').inert && !document.querySelector('#barra').inert"), "aprendo e chiudendo in fretta resti nel quaderno", (p.url, await quante(p)))
    # da un esercizio al suo paragrafo e ritorno
    await p.goto(B + "cenno/"); await p.wait_for_timeout(900); await p.evaluate("() => { const a = document.createElement('a'); a.href = 'quaderno.html#par-4.7'; a.id = 'x'; a.textContent = 'x'; a.style.cssText = 'position:fixed;top:0;left:0;z-index:99;padding:20px'; document.body.append(a); }")
    await p.click("#x"); await p.wait_for_selector(".q-testo"); await p.wait_for_timeout(700); await p.tap(".q-avanti"); await p.wait_for_timeout(500); await p.tap("[data-act=indietro]"); await p.wait_for_timeout(1500)
    ok("quaderno" not in p.url, "chi arriva da un esercizio, tornando indietro torna all'esercizio", p.url)
    await apri(p, "schema-circolo"); await p.tap("#barra [data-act=casa]"); await p.wait_for_timeout(800); ok(await quante(p) == 0 and await titolo(p) == "Quaderno", "«Quaderno» nella barra riporta alla prima schermata")
    await apri(p, "par-4.7"); await p.reload(); await p.wait_for_selector(".q-testo"); await p.wait_for_timeout(600); await p.go_back(); await p.wait_for_timeout(800); ok(await quante(p) == 0 and "quaderno" in p.url, "dopo una ricarica Indietro torna alla prima schermata", p.url)
    await apri(p, "par-4.7"); await p.evaluate("() => { location.hash = 'par-1.1'; }"); await p.wait_for_timeout(900); ok(await quante(p) == 1 and await titolo(p) == "Triadi maggiori e minori", "un altro indirizzo nella stessa scheda apre quel paragrafo")
    # la riga toccata si ritrova alla stessa altezza
    await apri(p, "parte-3"); await p.tap("#parte-4 summary"); await p.wait_for_timeout(900); r = p.locator(".c-voce[data-vista='par-3.7']"); await r.scroll_into_view_if_needed(); y = (await r.bounding_box())["y"]; await r.tap(); await p.wait_for_timeout(900); await p.go_back(); await p.wait_for_timeout(800)
    y2 = (await r.bounding_box())["y"]; ok(abs(y - y2) < 3 and await r.get_attribute("aria-current") == "true", "chiudendo, la riga è dov'era ed è segnata", (y, y2)); await c.close()


async def prova_altre(b):
    print("\n6. lezione, glossario, Schemi")
    c = await contesto(b, CHIUSO); p = await pagina(c); male = []
    for l in DATI["lezioni"]:
        await apri(p, f"cap-{l['numero']}", 350); t = await p.evaluate("() => document.querySelector('.c-pagina-sopra').textContent")
        manca = [x for x in [r["titolo"] for r in l["riassunto"]] + [s["titolo"] for s in l["sezioni"]] + [k["testo"] for k in l["compiti"]] + [l["fonte"]] if x not in t]
        if manca: male.append((l["numero"], manca))
    ok(not male, "ogni lezione ha riassunto, paragrafi, compiti e note", male)
    await p.click("summary:has-text('I compiti di allora')"); await p.wait_for_timeout(500); await p.click(".domanda input >> nth=0"); ok("1 di 3" in await p.inner_text("summary:has-text('I compiti')"), "le spunte dei compiti si salvano e si contano")
    ok(await p.evaluate("() => JSON.parse(localStorage.getItem('leggio-spunte')).l7[0]") is True, "nella memoria dell'app in uso, come prima")
    await apri(p, "indice"); ok(await p.locator(".q-parola").count() == len(DATI["argomenti"]), "il glossario ha tutte le parole"); await p.click(".q-dove a >> nth=0"); await p.wait_for_timeout(900); ok(await quante(p) == 2, "e porta ai paragrafi")
    tavole = json.loads((REPO / "cenno" / "dati" / "pattern.json").read_text(encoding="utf-8"))["tavole"]; await apri(p, "schemi"); ok(await p.locator("[data-vista^=schema-]").count() == len(tavole) and await p.locator(".q-mini svg").count() == len(tavole), "la raccolta ha tutti gli Schemi, con la miniatura"); male = []
    for t in tavole:
        await apri(p, "schema-" + t["id"], 300)
        try: await p.wait_for_selector(".pt-graf svg, .pt-graf button", timeout=6000)
        except Exception: male.append((t["id"], "non si disegna")); continue
        n = await p.locator(".schema .scelta button").count()
        for i in range(n): await p.locator(".schema .scelta button").nth(i).click(timeout=3000)
        e = await p.evaluate(ESAME)
        if e["laterale"] > 0 or e["fuori"] or e["piccoli"]: male.append((t["id"], e))
    ok(not male, "ogni schema si disegna, ogni sua scelta si tocca", male[:3])
    await apri(p, "par-4.8"); await p.click("details.schema summary"); await p.wait_for_selector("details.schema .g-circolo"); await p.wait_for_timeout(800)
    y = await p.evaluate("() => document.querySelector('details.schema summary').getBoundingClientRect().top"); ok(0 <= y < 200, "uno schema dentro un paragrafo si apre e si porta in vista", y); await c.close()
    c = await contesto(b, CHIUSO); await c.route("**/pattern.json*", lambda r: r.abort()); p = await pagina(c); await apri(p, "schemi"); ok("non sono arrivati" in await p.inner_text(".c-pagina-sopra"), "senza gli Schemi il quaderno si apre lo stesso, e lo dice"); await c.close()


VISTE = [("casa", ""), ("riprendi", "R"), ("lezioni", "L"), ("cerca", "?rivolto"), ("zero", "?rivlti"), ("lungo", "par-5.5"), ("tabella", "par-3.7"), ("griglia", "par-4.3"), ("corto", "par-4.8"), ("lezione", "cap-4"), ("glossario", "indice"), ("schemi", "schemi"), ("circolo", "schema-circolo"), ("accordi", "schema-accordi-tonalita"), ("stampa", "stampa"), ("chiave", "K")]


async def metti(p, v):
    await apri(p, "" if v in ("", "R", "L", "K") or v[0] == "?" else v, 700)
    if v == "L": await p.click(".c-scelta button:has-text('Per lezione')"); await p.wait_for_timeout(500)
    if v[:1] == "?": await p.focus("#q-cerca"); await cerca(p, v[1:]); await p.wait_for_timeout(500)


async def prova_ovunque(b):
    print("\n7. ogni schermata, ogni misura, ogni tema")
    axe = AXE.read_text(encoding="utf-8") if AXE.exists() else None; ok(bool(axe), "axe c'è", AXE); storti, accesso = [], []
    for misura in (STRETTO, CHIUSO, APERTO):
        for tema in ("chiaro", "scuro", "seppia"):
            cc = {k: await contesto(b, misura, tema=tema, chiave=k != "K", stato={"quaderno": {"vista": "par-4.7", "via": "argomenti", "capVisto": 6}} if k == "R" else None) for k in ("", "R", "K")}
            for nome, v in VISTE:
                p = await pagina(cc[v if v in ("R", "K") else ""]); await metti(p, v); dove = f"{nome} {misura[0]} {tema}"
                e = await p.evaluate(ESAME)
                if e["laterale"] > 0 or e["fuori"] or e["piccoli"] or e["gialli"] > 1 or e["piega"] or e["h1"] != 1: storti.append((dove, e))
                if FOTO: await p.screenshot(path=str(FOTO / f"quaderno_{nome}_{misura[0]}_{tema}.png"))
                if axe and misura != STRETTO:
                    await p.evaluate(axe); r = await p.evaluate("async () => (await axe.run({include: [[...document.querySelectorAll('.c-pagina-sopra')].pop() || document.body], exclude: [['.q-carta']]}, {resultTypes: ['violations'], rules: {region: {enabled: false}, 'label-content-name-mismatch': {enabled: false}}})).violations.map(v => v.id + ': ' + v.nodes.slice(0, 2).map(n => n.target + ' ' + (n.any[0]?.message || '')).join(' | ').slice(0, 260))")
                    accesso += [(dove, x) for x in r]
                await p.close()
            for x in cc.values(): await x.close()
    ok(not storti, f"{len(VISTE)} schermate × 3 misure × 3 temi: niente scorre di lato, bersagli da 44, al più un giallo, niente a cavallo della piega", storti[:4])
    ok(not accesso, "axe: nessuna violazione, nei tre temi", list(dict.fromkeys(x[1] for x in accesso))[:6])
    storti = []
    for misura in (CHIUSO, APERTO):
        c = await contesto(b, misura); await c.add_init_script("addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%'; })")
        for nome, v in VISTE[2:15]:
            p = await pagina(c); await metti(p, v); e = await p.evaluate(ESAME)
            if e["laterale"] > 0 or e["fuori"]: storti.append((nome, misura[0], e))
            if FOTO: await p.screenshot(path=str(FOTO / f"quaderno_{nome}_{misura[0]}_200.png"))
            await p.close()
        await c.close()
    ok(not storti, "testo al 200%: niente esce di lato", storti[:4])
    c = await contesto(b, CHIUSO, reduced_motion="reduce"); p = await pagina(c); await apri(p); await p.click("#parte-3 summary"); await p.wait_for_timeout(400); await p.click("[data-vista='par-4.6']"); await p.wait_for_timeout(400); await p.click(".q-avanti"); await p.wait_for_timeout(60)
    ok(await titolo(p) == "La relativa minore: stesse note, un'altra casa" and await p.evaluate("() => document.getAnimations().filter(a => a.effect.getComputedTiming().duration > 1).length") == 0, "movimento ridotto: tutto è immediato"); await p.wait_for_timeout(400); await p.click("[data-act=indietro]"); await p.wait_for_timeout(80); ok(await quante(p) == 0, "movimento ridotto: si chiude subito"); await c.close()
    # solo tastiera: dalla prima schermata a un paragrafo, avanti, e ritorno sulla riga
    c = await contesto(b, CHIUSO); p = await pagina(c); await apri(p); qui = lambda: p.evaluate("() => { const e = document.activeElement; return (e.dataset.act || '') + ' ' + (e.dataset.vista || e.id || e.tagName) + ' ' + e.matches(':focus-visible'); }")
    async def fino(cosa, n=60):
        for _ in range(n):
            await p.keyboard.press("Tab")
            if cosa in await qui(): return True
        return False
    ok(await fino("SUMMARY"), "da tastiera si arriva agli argomenti"); await p.keyboard.press("Enter"); await p.wait_for_timeout(700); ok(await fino("vai par-2.7"), "e ai paragrafi"); await p.keyboard.press("Enter"); await p.wait_for_timeout(900)
    ok(await p.evaluate("() => document.activeElement.tagName") == "H1", "aperto un paragrafo il fuoco è sul titolo"); ok(await fino("avanti"), "«Avanti» si raggiunge"); await p.keyboard.press("Enter"); await p.wait_for_timeout(700); ok(p.url.endswith("#par-2.3"), "e funziona")
    await p.keyboard.press("Escape"); await p.wait_for_timeout(800); ok("vai par-2.3" in await qui(), "Esc chiude e il fuoco torna sulla riga di ciò che leggevi", await qui()); await c.close()


async def prova_stampa(b):
    print("\n8. la stampa")
    cose = ["tutto", "agg"] + [f"cap-{l['numero']}" for l in DATI["lezioni"]]
    with tempfile.TemporaryDirectory() as t:
        t = pathlib.Path(t); fogli = {}
        for app, misura, tema in (("nuova", CHIUSO, None), ("cenno", CHIUSO, "scuro"), ("cenno", APERTO, "seppia")):
            c = await contesto(b, misura, tema=tema); p = await pagina(c); chi = f"{app}-{misura[0]}"; (t / chi).mkdir()
            await p.goto(B + app + "/quaderno.html#cap-1"); await p.wait_for_timeout(1500)
            # i caratteri della carta prima dell'anteprima: se arrivano dopo, l'app in uso misura le sigle degli accordi con quelli di riserva e le sposta di un decimo di millimetro
            await p.evaluate("""() => Promise.all([document.fonts.load('400 1em "B Literata Carta"'), document.fonts.load('400 1em "B Segni"', '♯♭')])""")
            await p.evaluate("() => { location.hash = 'stampa'; }"); await p.wait_for_selector(".q-carta .q-foglio", timeout=15000); conto = ".q-fogli" if app == "nuova" else "#q-quanti"
            for k in cose:
                await p.evaluate("k => { const d = document.querySelector('.q-altri'); if (d) d.open = true; document.querySelector(`[data-act=cosa][data-cosa=\"${k}\"]`).click(); }", k)
                await p.wait_for_function("s => document.querySelector(s).dataset.fogli", arg=conto, timeout=20000); await p.wait_for_timeout(400)
                detti = int(await p.evaluate("s => document.querySelector(s).dataset.fogli", conto)); await p.pdf(path=str(t / chi / f"{k}.pdf"), prefer_css_page_size=True)
                subprocess.run(["pdftoppm", "-r", "72", "-gray", "-png", str(t / chi / f"{k}.pdf"), str(t / chi / k)], check=True); veri = len(list((t / chi).glob(f"{k}-*.png"))); fogli[chi, k] = (detti, veri)
            await c.close()
        from PIL import Image, ImageChops
        ok(all(a == v for (chi, k), (a, v) in fogli.items() if chi != "nuova-554"), "l'anteprima conta i fogli che escono davvero", fogli)
        for chi in ("cenno-554", "cenno-1088"):
            diversi, n = [], 0
            for x in sorted((t / "nuova-554").glob("*.png")):
                n += 1; y = t / chi / x.name
                if not y.exists() or ImageChops.difference(Image.open(x).convert("L"), Image.open(y).convert("L")).getbbox(): diversi.append(x.stem)
            ok(n > 20 and not diversi and len(list((t / chi).glob("*.png"))) == n, f"{chi}: {n} fogli uguali a quelli dell'app in uso, punto per punto", diversi)


async def main():
    if FOTO: FOTO.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        prove = [prova_chiave, prova_casa, prova_ricerca, prova_lettura, prova_indietro, prova_altre, prova_ovunque, prova_stampa]
        solo = sys.argv[sys.argv.index("--solo") + 1].split(",") if "--solo" in sys.argv else [str(i + 1) for i in range(len(prove))]
        for f in [f for i, f in enumerate(prove) if str(i + 1) in solo]:
            try: await f(b)
            except Exception as e: ok(False, f"{f.__name__} si è fermata", str(e).split("\n")[0][:300])
        await b.close()
    ok(not guai, "nessun errore nella pagina, in nessuna prova", list(dict.fromkeys(guai))[:5])
    print("\n" + ("" if len(solo) == len(prove) else "(solo una parte delle prove) ") + ("TUTTO OK" if not errori else f"CI SONO ERRORI: {errori}")); sys.exit(1 if errori else 0)

asyncio.run(main())
