"""Prova a fondo degli Schemi in Chrome vero, nella pagina dove stanno dalla 3.0.0 (nuova/quaderno.html#schema-<id>): per ogni
schema ogni valore del comando principale, per ogni valore del secondo comando, e in ogni stato le misure che l'occhio farebbe:
- pagina che esce dallo schermo; testo HTML sotto 12 px o tagliato; pulsanti più piccoli di 44 px;
- nei disegni (svg.g-svg): scritte sovrapposte, fuori dal disegno o sotto 12 px a schermo, NaN o undefined;
- errori in console; la riga di lettura vuota o che non cambia mai al cambiare del comando principale.
I comandi, in quest'ordine, sono i «livelli» da combinare: le file di pulsanti in .pt-comandi (PG.scelta), poi gli elementi
[data-scelta] del disegno (spicchi, schede, blocchi della forma), poi gli elementi [data-scelta2] del disegno (battute della forma).
Il primo livello è il comando principale. Si provano tutte le combinazioni; quante opzioni ha un livello si conta dopo aver
scelto i livelli prima (le fasi di un esercizio cambiano con l'esercizio). I pulsanti a passo [data-passo] (frecce «più grave /
più acuta» del rigo) si premono fino in fondo nei due sensi, per ogni valore del comando principale: a ogni passo la riga di
lettura cambia e alla fine il pulsante si spegne.
Gli Schemi stanno dentro il quaderno, che si apre con la chiave: serve LEGGIO_CHIAVE (senza, la prova non parte ed esce con 2).
Ogni stato si rimonta da capo con la stessa funzione che usa la pagina (monta, in nuova/js/schemi.js).
Uso: LEGGIO_CHIAVE=<chiave> python3 tests/pattern_stati.py [--w=390] [--h=844] [--scuro] [--solo=id,id] [--foto=anomalie|tutte] [--cartella=DIR] [--tutte]
  --tutte fa le tre passate: 390 px chiaro, 390 px scuro, 360 px chiaro. Esce con 1 se trova difetti.
  Le foto vanno in --cartella (default: /tmp/leggio-pattern-stati), una sottocartella per passata."""
import os, sys, socket, subprocess, time, pathlib, json, tempfile
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
opt = dict(a[2:].split("=", 1) if "=" in a else (a[2:], "1") for a in sys.argv[1:] if a.startswith("--"))
solo = opt.get("solo", "").split(",") if opt.get("solo") else None
foto = opt.get("foto", "anomalie")
CARTELLA = pathlib.Path(opt["cartella"]) if opt.get("cartella") else pathlib.Path(tempfile.gettempdir()) / "leggio-pattern-stati"
MIN_PX = 11.95
CHIAVE = os.environ.get("LEGGIO_CHIAVE", "").strip()

MISURA = r"""
(MIN) => {
  const r = { overlap: [], fuori: [], nan: [], piccoli: [], tagliati: [], bersagli: [] };
  const pt = document.querySelector('#schermo');
  // In verticale conta dove sta l'inchiostro. getBBox dà il riquadro del carattere (ascendente e discendente della fonte: con
  // B Literata 1,5 em), che fra due righe vicine si sovrappone anche quando le lettere non si toccano. La linea di base si
  // ricava da lì con le proporzioni della fonte; sopra e sotto si misura il testo vero (measureText). In orizzontale resta
  // l'avanzamento, che è più largo dell'inchiostro.
  const cv = document.createElement('canvas').getContext('2d');
  const inchiostro = t => {
    const b = t.getBBox(), cs = getComputedStyle(t);
    cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = cv.measureText(t.textContent), fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent;
    if (!(fa + fd > 0) || !Number.isFinite(m.actualBoundingBoxAscent) || !Number.isFinite(m.actualBoundingBoxDescent)) return b;
    const base = b.y + b.height * fa / (fa + fd);
    return { x: b.x, width: b.width, y: base - m.actualBoundingBoxAscent, height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  };
  document.querySelectorAll('.pt-graf svg.g-svg').forEach((svg, si) => {
    const vb = svg.viewBox.baseVal, sc = svg.getBoundingClientRect().width / vb.width;
    const T = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t, b: inchiostro(t), s: t.textContent }));
    for (const x of T) {
      const fs = parseFloat(getComputedStyle(x.t).fontSize) * sc; if (fs < MIN) r.piccoli.push(`svg${si} «${x.s}» ${fs.toFixed(1)}px`);
      if (x.b.x < vb.x - 0.5 || x.b.y < vb.y - 0.5 || x.b.x + x.b.width > vb.x + vb.width + 0.5 || x.b.y + x.b.height > vb.y + vb.height + 0.5) r.fuori.push(`svg${si} «${x.s}»`);
    }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i].b, b = T[j].b;
      const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x), oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (ox > 1 && oy > 1) r.overlap.push(`svg${si} «${T[i].s}» × «${T[j].s}» (${ox.toFixed(1)}×${oy.toFixed(1)})`);
    }
    svg.querySelectorAll('*').forEach(e => { for (const at of e.attributes) if (/NaN|Infinity|undefined/.test(at.value)) r.nan.push(`svg${si} <${e.tagName} ${at.name}>`); });
    svg.querySelectorAll('text').forEach(e => { if (/\b(NaN|undefined|null|Infinity)\b/.test(e.textContent)) r.nan.push(`svg${si} «${e.textContent}»`); });
  });
  // testo HTML: niente sotto 12 px, niente tagliato. Il testo nascosto apposta alla vista e lasciato al lettore di schermo non
  // conta: la classe .sr, o un ritaglio con qualunque nome di classe (clip-path: inset(50%), clip a zero, contenitore di 1 px),
  // come la riga che ripete il circolo delle quinte (dal 15/12/2026, come tests/contratti.py).
  const ritagliato = new Map();
  const nascosto = e => { if (!e || e === document.body) return false; if (ritagliato.has(e)) return ritagliato.get(e);
    const cs = getComputedStyle(e), q = e.getBoundingClientRect();
    const si = cs.clipPath === 'inset(50%)' || /^rect\(0px,? 0px,? 0px,? 0px\)$/.test(cs.clip) || (cs.overflow === 'hidden' && q.width <= 1 && q.height <= 1) || nascosto(e.parentElement);
    ritagliato.set(e, si); return si; };
  for (const e of pt.querySelectorAll('*')) {
    if (e.closest('svg') || e.closest('.sr') || nascosto(e)) continue;
    const proprio = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!proprio) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < MIN) r.piccoli.push(`<${e.tagName.toLowerCase()} class="${e.className}"> «${e.textContent.trim().slice(0, 24)}» ${fs}px`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') r.tagliati.push(`«${e.textContent.trim().slice(0, 24)}»`);
    const b = e.getBoundingClientRect(); if (b.width && (b.right > innerWidth + 0.5 || b.left < -0.5)) r.tagliati.push(`fuori schermo «${e.textContent.trim().slice(0, 24)}»`);
  }
  for (const e of pt.querySelectorAll('button, a.q-chip, a.c-barra__voce')) {
    const b = e.getBoundingClientRect(); if (b.width && (b.height < 43.5 || b.width < 43.5)) r.bersagli.push(`«${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}» ${b.width.toFixed(0)}×${b.height.toFixed(0)}`);
  }
  const l = document.querySelector('.pt-lettura'); r.lettura = l ? l.textContent : '';
  if (/\b(NaN|undefined|null|Infinity)\b/.test(r.lettura)) r.nan.push('lettura: ' + r.lettura.slice(0, 120));
  r.sfora = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  return r;
}
"""
# i livelli dei comandi, nell'ordine: file di pulsanti, poi [data-scelta] e [data-scelta2] del disegno
LIVELLI = r"""() => {
  const L = [...document.querySelectorAll('.pt-comandi .scelta')].map((g, k) => ({ tipo: 'fila', k, n: g.querySelectorAll('button').length }));
  for (const a of ['data-scelta', 'data-scelta2']) { const n = document.querySelectorAll(`.pt-graf [${a}]`).length; if (n) L.push({ tipo: a, k: 0, n }); }
  return { L, passi: [...new Set([...document.querySelectorAll('[data-passo]')].map(e => e.getAttribute('data-passo')))] };
}"""
# premi: [tipo, k, i] — tipo "fila" (fila k, pulsante i) o il nome dell'attributo del disegno (elemento i)
PREMI = r"""([tipo, k, i]) => {
  const el = tipo === 'fila' ? [...document.querySelectorAll('.pt-comandi .scelta')][k].querySelectorAll('button')[i] : document.querySelectorAll(`.pt-graf [${tipo}]`)[i];
  if (!el) return false; el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true;
}"""
# un pulsante a passo: lo preme se è acceso; dice se lo era
PASSO = r"""(v) => {
  const el = document.querySelector(`[data-passo="${v}"]`);
  if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
  el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true;
}"""
GRAVI = ("overlap", "fuori", "nan", "piccoli", "tagliati", "bersagli", "sfora", "errori")


def passata(W, H, scuro):
    tag = f"{W}x{H}" + ("-scuro" if scuro else "")
    out = CARTELLA / tag; out.mkdir(parents=True, exist_ok=True)
    so = socket.socket(); so.bind(("127.0.0.1", 0)); port = so.getsockname()[1]; so.close()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "-d", str(REPO)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8); rapporto = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
            ctx = b.new_context(viewport={"width": W, "height": H}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme="dark" if scuro else "light", service_workers="block")
            ctx.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="text/css", body=""))
            ctx.route("https://fonts.gstatic.com/**", lambda r: r.fulfill(status=200, content_type="font/woff2", body=b""))
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
            pg.on("console", lambda m: errs.append("CONSOLE " + m.text) if m.type == "error" else None)
            U = f"http://127.0.0.1:{port}/nuova/quaderno.html"
            # la chiave si mette nella memoria della pagina prima di aprire il quaderno: non passa da nessun indirizzo
            pg.goto(f"http://127.0.0.1:{port}/nuova/app.css"); pg.evaluate("(k) => localStorage.setItem('leggio-chiave', k)", CHIAVE)
            pg.goto(U + "#schemi"); pg.wait_for_selector(".c-gruppo .c-voce[data-vista^='schema-']", timeout=20000); pg.wait_for_timeout(300)
            # l'elenco
            m = pg.evaluate(MISURA, MIN_PX); prob = {k: m[k] for k in GRAVI if m.get(k)}
            pg.screenshot(path=str(out / "elenco.png"), full_page=True)
            if prob: rapporto.append({"id": "elenco", "k": 0, "prob": prob, "foto": str(out / "elenco.png")})
            print(("OK  " if not prob else "ERR ") + f"elenco a {tag}", flush=True)
            ids = solo or pg.evaluate("async () => (await import('./js/schemi.js')).inOrdine().map(t => t.id)")
            RIMONTA = """async (id) => { const SC = await import('./js/schemi.js'); SC.smontaTutti();
              const el = document.querySelector('.schema--figura .schema__corpo'); if (!el) throw new Error('schema non in pagina');
              await SC.monta(el, SC.tavola(id)); }"""
            for tid in ids:
                pg.goto(U + "#schema-" + tid); pg.wait_for_timeout(300); pg.reload()
                pg.wait_for_function("() => { const l = document.querySelector('.schema--figura .pt-lettura'); return !!l && l.textContent.trim() !== '' && !/^Apro lo schema/.test(l.textContent); }", timeout=20000)
                pg.wait_for_timeout(300)
                attesa = 120 if tid == "circolo" else 40
                def apri(stato):
                    pg.evaluate(RIMONTA, tid); pg.wait_for_timeout(40)
                    for x in stato: pg.evaluate(PREMI, list(x)); pg.wait_for_timeout(40)
                    pg.wait_for_timeout(attesa)
                def livelli(stato): apri(stato); return pg.evaluate(LIVELLI)
                # tutte le combinazioni, livello per livello (le opzioni di un livello si contano dopo aver scelto i precedenti)
                foglie, pila = [], [[]]
                while pila:
                    st = pila.pop(); L = livelli(st)["L"]
                    if len(st) == len(L): foglie.append(st); continue
                    lv = L[len(st)]
                    for i in reversed(range(lv["n"])): pila.append(st + [(lv["tipo"], lv["k"], i)])
                guasti, letture, k = 0, {}, 0   # letture: valore del comando principale → riga di lettura
                def misura(stato, nome_stato):
                    nonlocal guasti, k
                    e0 = len(errs)
                    m = pg.evaluate(MISURA, MIN_PX)
                    prob = {k2: m[k2] for k2 in GRAVI if m.get(k2) and k2 != "sfora"}
                    if m["sfora"] > 0: prob["sfora"] = m["sfora"]
                    if not m["lettura"].strip(): prob["lettura"] = "vuota"
                    if len(errs) > e0: prob["errori"] = errs[e0:]
                    nomef = out / f"{tid}-{k:03d}.png"
                    if prob or foto == "tutte": pg.locator("#schermo").screenshot(path=str(nomef))
                    if prob: guasti += 1; rapporto.append({"id": tid, "k": k, "stato": nome_stato, "prob": prob, "foto": str(nomef)})
                    k += 1
                    return m
                for st in foglie:
                    e0 = len(errs); apri(st)
                    if len(errs) > e0: guasti += 1; rapporto.append({"id": tid, "k": k, "stato": st, "prob": {"errori": errs[e0:]}, "foto": ""})
                    m = misura(st, st)
                    if st: letture.setdefault(st[0], m["lettura"])   # il primo stato di ogni valore principale (gli altri livelli al primo valore)
                princ = list(letture)
                if len(princ) > 1 and len(set(letture.values())) < len(princ):
                    guasti += 1; rapporto.append({"id": tid, "k": -1, "prob": {"lettura": f"{len(set(letture.values()))} letture diverse per {len(princ)} valori del comando principale"}, "foto": ""})
                # i pulsanti a passo: per ogni valore del comando principale, fino in fondo in un senso e poi nell'altro
                passi = livelli([])["passi"]
                for p1 in ((princ or [None]) if passi else []):
                    apri([p1] if p1 else [])
                    for v in sorted(passi, key=lambda x: float(x)) + sorted(passi, key=lambda x: -float(x)):
                        prima, n = pg.evaluate("() => document.querySelector('.pt-lettura').textContent"), 0
                        while n < 80:
                            e0 = len(errs)
                            if not pg.evaluate(PASSO, v): break
                            pg.wait_for_timeout(40); n += 1
                            if len(errs) > e0: guasti += 1; rapporto.append({"id": tid, "k": k, "stato": [p1, v, n], "prob": {"errori": errs[e0:]}, "foto": ""})
                            m = misura([p1, ("passo", v, n)], [p1, ("passo", v, n)])
                            if m["lettura"] == prima: guasti += 1; rapporto.append({"id": tid, "k": k - 1, "stato": [p1, v, n], "prob": {"passo": "la riga di lettura non cambia"}, "foto": ""})
                            prima = m["lettura"]
                        if n >= 80: guasti += 1; rapporto.append({"id": tid, "k": -1, "stato": [p1, v], "prob": {"passo": f"«{v}» non si spegne mai"}, "foto": ""})
                print(("OK  " if not guasti else "ERR ") + f"{tid}: {k} stati a {tag}" + (f", difetti in {guasti}" if guasti else ""), flush=True)
            b.close()
    finally:
        srv.terminate()
    for r in [x for i, x in enumerate(rapporto) if i < 3 or x['id'] != rapporto[i - 1]['id']][:12]: print("   ", r["id"], json.dumps(r.get("stato"), ensure_ascii=False), json.dumps(r["prob"], ensure_ascii=False)[:300], r["foto"])
    return rapporto

if __name__ == "__main__":
    if not CHIAVE:
        print("SALTATO: manca LEGGIO_CHIAVE (gli Schemi stanno dentro il quaderno, che si apre con la chiave)"); sys.exit(2)
    # le foto mostrano anche i titoli dei paragrafi del quaderno: mai dentro il repository
    if CARTELLA.resolve() == REPO.resolve() or REPO.resolve() in CARTELLA.resolve().parents:
        print(f"FERMO: --cartella sta dentro il repository ({CARTELLA}); le foto mostrano il quaderno, vanno fuori"); sys.exit(2)
    passate = [(390, 844, False), (390, 844, True), (360, 780, False)] if "tutte" in opt else [(int(opt.get("w", 390)), int(opt.get("h", 844)), "scuro" in opt)]
    tot = sum(len(passata(*x)) for x in passate)
    print("TUTTO OK" if not tot else f"CI SONO ERRORI: {tot} stati con difetti"); sys.exit(1 if tot else 0)
