"""I contratti dei tipi di schermata del Leggio: misure, tetti, autoprova e stati delle viste. Li usa la parte 10 del collaudo.

Come in un negozio online si collauda ogni tipo di pagina (elenco, scheda, carrello) sulle sue pagine campione, qui ogni tipo
di schermata del Leggio ha il suo contratto in tests/tipi.json: compito, azione principale, che cosa sta nella prima schermata
e i tetti misurabili (parole e comandi nella prima schermata, stili di testo, accento, riquadri arrotondati, pillole, blocchi
lunghi, testo più piccolo, bersaglio da toccare più piccolo, altezza in schermate). Le viste si misurano sul telefono chiuso (554 × 739, tema scuro) e sui dati
fermi di tests/contratti/ (sessione, esercizi, Schemi e quaderno cifrato del 14/12/2026; percorso del 15/12/2026): una lezione nuova non cambia gli
esiti, li cambia solo il codice delle schermate. Se un giorno i dati fermi si rinnovano, gli indici degli STATI qui sotto
vanno riletti (dicono quale blocco della sessione si apre).

Che cosa conta (dal 15/12/2026, dopo la lettura indipendente): ciò che l'occhio vede. Conta il testo che il lettore di schermo
salta ma si vede (aria-hidden: numeri romani, «4′», «♩ = 50»), e contano le scritte dei disegni (SVG), come nella misura della
prova Edizione; nei disegni il corpo è quello che si vede sullo schermo (corpo scritto per la scala del disegno). Le figure
(SVG e ciò che la pagina dichiara immagine, role=img: l'anteprima dei fogli da stampare) restano fuori da stili, blocchi di
testo e accenti. Non conta il testo che non si vede: dentro un <details> chiuso (checkVisibility: in Chromium il contenuto di
un <details> chiuso ha misure vere anche se non si vede), con la classe .sr, o nascosto alla vista con un ritaglio (clip-path:
inset(50%), clip a zero, contenitore di 1 px), con qualunque nome di classe. Nei blocchi di testo contano solo le parole che si
vedono, e solo le loro (dal 15/12/2026, per la 3.2): una voce che contiene un elenco, come un gradino con i suoi esercizi, non è
un blocco di testo; lo sono le voci e i paragrafi che ha dentro. Il bersaglio più piccolo è il lato minore di ogni cosa da toccare che si vede, in tutta la pagina.
L'autoprova fa scattare ogni spia su una pagina con un errore voluto per ogni controllo (anche parole nascoste al lettore di
schermo ma visibili, e una scritta piccola in un disegno), e fa passare una pagina pulita, che porta parole .sr, ritagliate e
dentro un <details> chiuso: se non torna, gli esiti non valgono.

Da solo, per chi lavora alle schermate: LEGGIO_CHIAVE=<chiave> python3 tests/contratti.py [viste separate da virgole]
"""
import json, os, pathlib, socket, subprocess, sys

QUI = pathlib.Path(__file__).resolve().parent
TIPI = json.loads((QUI / "tipi.json").read_text(encoding="utf-8"))
G = TIPI["generali"]
FERMI = QUI / "contratti"
SCHERMO = {"width": 554, "height": 739}

MISURE = r"""([eccezioni, accento]) => {
  const H = innerHeight, W = innerWidth, pagina = getComputedStyle(document.body).backgroundColor;
  // visibile: ciò che l'occhio vede, anche se il lettore di schermo lo salta (aria-hidden: numeri romani, «4′», «♩ = 50»)
  // nascosto alla vista ma lasciato al lettore di schermo, con qualunque nome di classe: il ritaglio a metà (clip-path: inset(50%)),
  // il vecchio clip a zero, o un contenitore di 1 px che taglia ciò che sborda
  const ritagliato = new Map();
  const tagliato = e => { if (!e || e === document.body) return false; if (ritagliato.has(e)) return ritagliato.get(e);
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    const si = cs.clipPath === 'inset(50%)' || /^rect\(0px,? 0px,? 0px,? 0px\)$/.test(cs.clip) || (cs.overflow === 'hidden' && r.width <= 1 && r.height <= 1) || tagliato(e.parentElement);
    ritagliato.set(e, si); return si; };
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && (!e.checkVisibility || e.checkVisibility()) && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !e.closest('[hidden], .sr, script, style, template, noscript') && !tagliato(e); };
  // le figure: i disegni (SVG) e ciò che la pagina dichiara immagine (role=img, come l'anteprima dei fogli da stampare)
  const figura = e => !!e.closest('svg, [role=img]');
  // il corpo che si vede: nei disegni (SVG) quello scritto nel disegno per la sua scala sullo schermo
  const corpo = (el, cs) => { const px = parseFloat(cs.fontSize); if (!el.closest('svg') || !el.getScreenCTM) return px; const m = el.getScreenCTM(); return m ? px * Math.hypot(m.a, m.b) : px; };
  const fissi = [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e); return (cs.position === 'fixed' || cs.position === 'sticky') && vis(e); }).map(e => ({e, r: e.getBoundingClientRect()}));
  const coperto = (el, x, y) => fissi.some(({e, r}) => !e.contains(el) && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  const inPrima = (el, r) => { const x = r.left + r.width / 2, y = r.top + r.height / 2; return y >= 0 && y <= H && x >= 0 && x <= W && !coperto(el, x, y); };
  const parolaRe = /[\p{L}\p{N}][\p{L}\p{N}'’.,:;-]*/gu;
  // parole visibili nella prima schermata (una per una), stili e testo più piccolo
  let primo = 0, tutto = 0, testoMin = 999, testoMinChe = ''; const stili = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let tn;
  while ((tn = tw.nextNode())){
    const el = tn.parentElement; if (!el || !vis(el)) continue;
    const eccezione = eccezioni.some(t => (el.closest('p, div, span, li, small, button, a') || el).textContent.includes(t));
    let m; parolaRe.lastIndex = 0;
    while ((m = parolaRe.exec(tn.nodeValue))){
      tutto++;
      const rg = document.createRange(); rg.setStart(tn, m.index); rg.setEnd(tn, m.index + m[0].length);
      const r = rg.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      if (inPrima(el, r)){
        primo++;
        const cs = getComputedStyle(el), px = corpo(el, cs);
        if (!figura(el)) stili.add([cs.fontSize, cs.fontWeight, cs.fontStyle, cs.color].join('|'));
        if (!eccezione && px < testoMin){ testoMin = Math.round(px * 10) / 10; testoMinChe = m[0]; }
      }
    }
  }
  // blocchi di testo: il più lungo della pagina, e quelli oltre 30 parole che si vedono nella prima schermata (solo le parole che si vedono,
  // e solo le sue: una voce che contiene un elenco o un paragrafo non è un blocco, lo sono le voci e i paragrafi che ha dentro)
  const BLOCCHI = 'p, li, dd, blockquote, figcaption, td';
  const paroleIn = e => { let n = 0; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())){ const pe = t.parentElement; if (pe && vis(pe) && pe.closest(BLOCCHI) === e) n += (t.nodeValue.match(parolaRe) || []).length; } return n; };
  let bloccoMax = 0, lunghiPrimo = 0;
  for (const e of document.querySelectorAll(BLOCCHI)){
    if (!vis(e) || figura(e)) continue; const n = paroleIn(e);
    bloccoMax = Math.max(bloccoMax, n);
    if (n > 30){ const r = e.getBoundingClientRect(); if (r.top < H && r.bottom > 0) lunghiPrimo++; }
  }
  // comandi visibili nella prima schermata
  const att = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]')].filter(vis);
  const comandiPrimo = att.filter(e => inPrima(e, e.getBoundingClientRect())).length;
  let toccoMin = 999, toccoMinChe = '';
  for (const e of att){ const r = e.getBoundingClientRect(), lato = Math.min(r.width, r.height);
    if (lato < toccoMin){ toccoMin = Math.round(lato); toccoMinChe = (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40); } }
  // riquadri arrotondati (fondo proprio e raggio oltre 4 px) e, fra questi, le pillole; fuori dai disegni
  const sup = [...document.querySelectorAll('body *')].filter(e => { if (!vis(e) || figura(e)) return false; const cs = getComputedStyle(e);
    return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== pagina && parseFloat(cs.borderTopLeftRadius) > 4.5; });
  const pillole = sup.filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return parseFloat(cs.borderTopLeftRadius) >= r.height / 2 - 1; });
  // accenti nella prima schermata: elementi col colore d'accento come fondo, o come colore del loro testo
  const acc = accento || getComputedStyle(document.documentElement).getPropertyValue('--c-accento').trim();
  if (!acc) return {errore: 'nessun colore d\'accento'};
  const prova = document.createElement('i'); prova.style.color = acc; document.body.appendChild(prova); const accRgb = getComputedStyle(prova).color; prova.remove();
  const accentati = [];
  for (const e of document.querySelectorAll('body *')){
    if (!vis(e) || figura(e)) continue; const cs = getComputedStyle(e);
    let proprio = ''; for (const n of e.childNodes) if (n.nodeType === 3) proprio += n.nodeValue;
    const conFondo = cs.backgroundColor === accRgb, conTesto = cs.color === accRgb && proprio.trim();
    if (!(conFondo || conTesto)) continue;
    if (!inPrima(e, e.getBoundingClientRect())) continue;
    if (accentati.some(a => a.contains(e))) continue;
    accentati.push(e);
  }
  return {parole_primo: primo, parole_tutto: tutto, comandi_primo: comandiPrimo, lunghi_primo: lunghiPrimo, blocco_max_parole: bloccoMax,
    stili: stili.size, accenti: accentati.length, accento_azione: accentati.length, riquadri_arrotondati: sup.length, pillole: pillole.length,
    testo_min_px: testoMin === 999 ? null : testoMin, testo_min_parola: testoMinChe,
    tocco_min_px: toccoMin === 999 ? null : toccoMin, tocco_min_che: toccoMinChe,
    schermate: +(document.documentElement.scrollHeight / H).toFixed(1)};
}"""

# controllo: (nome, chiave misurata, tetto dai generali, verso del confronto)
CONTROLLI = [
    ("parole nella prima schermata", "parole_primo", None, "max"),
    ("parole in tutta la pagina", "parole_tutto", None, "max"),
    ("comandi nella prima schermata", "comandi_primo", None, "max"),
    ("blocchi lunghi nella prima schermata", "lunghi_primo", "lunghi_primo_max", "max"),
    ("blocco più lungo (parole)", "blocco_max_parole", None, "max"),
    ("stili di testo nella prima schermata", "stili", "stili_max", "max"),
    ("accenti nella prima schermata", "accenti", "accenti_max", "max"),
    ("accento sull’azione principale", "accento_azione", None, "min"),
    ("riquadri arrotondati", "riquadri_arrotondati", "riquadri_arrotondati_max", "max"),
    ("pillole", "pillole", "pillole_max", "max"),
    ("testo più piccolo (px)", "testo_min_px", "testo_min_px", "min"),
    ("bersaglio da toccare più piccolo (px)", "tocco_min_px", "tocco_min_px", "min"),
    ("altezza in schermate", "schermate", None, "max"),
]


def tetti_di(tipo):
    t = {}
    for nome, k, kg, verso in CONTROLLI:
        v = tipo.get("tetti", {}).get(k)
        if v is None and kg:
            v = G[kg]
        if v is not None:
            t[k] = (nome, v, verso)
    return t


def giudica(m, tipo):
    esiti = []
    for k, (nome, lim, verso) in tetti_di(tipo).items():
        v = m.get(k)
        if v is None:
            continue
        ok = v <= lim if verso == "max" else v >= lim
        esiti.append({"controllo": nome, "misura": v, "tetto": lim, "verso": verso, "ok": ok})
    return esiti


def eccezioni_di(tipo):
    return ["Tocca lo schermo"] if tipo["id"] == "leggio" else []


# ---------- autoprova ----------
SPIA = """<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
:root{--c-accento:#86bef4} body{margin:0;background:#161719;color:#eceae5;font:16px Georgia,serif}
.card{background:#1f2124;border-radius:20px;padding:16px;margin:12px}
.pill{display:inline-block;background:#2a2d31;border-radius:999px;padding:4px 12px}
.btn{display:block;background:var(--c-accento);color:#0e1114;border-radius:16px;padding:14px;margin:12px;text-align:center}
.s1{font-size:12px;color:#a8a59e}.s2{font-size:20px;font-weight:700}.s3{font-style:italic}.s4{color:#86bef4}.s5{font-size:22px}.s6{font-weight:300}.s7{font-size:18px}.s8{font-size:15px;font-weight:600}
</style></head><body>
<div class="card"><p class="s2">Titolo</p><span class="pill">2 fasi</span><span class="pill">50 al minuto</span>
<p>Uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti ventuno ventidue ventitré ventiquattro venticinque ventisei ventisette ventotto ventinove trenta trentuno trentadue.</p>
<p class="s1">Dopo il tocco hai dieci secondi.</p><p class="s3">corsivo</p><p class="s4">rimando blu</p><p class="s5">grande</p><p class="s6">sottile</p><p class="s7">medio</p><p class="s8">nota</p>
<details open><summary>Come si fa</summary><p>parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola parola</p></details>
<a class="btn" href="#a">Inizia</a><a class="btn" href="#b">Altro</a><a href="#c">c</a><a href="#d">d</a><a href="#e">e</a><a href="#f">f</a><a href="#g">g</a></div>
<div style="height:2400px"></div></body></html>"""

# la pagina pulita tiene 100 parole dentro un <details> chiuso e 100 parole solo per il lettore di schermo: non devono contare
PULITA = """<!doctype html><html lang="it"><head><meta charset="utf-8"><style>
:root{--c-accento:#86bef4} body{margin:0;background:#161719;color:#eceae5;font:17px Georgia,serif}
h1{font-size:30px;margin:44px 44px 8px} p{margin:8px 44px} hr{border:0;border-top:1px solid #35373b;margin:16px 44px}
.btn{display:inline-block;background:var(--c-accento);color:#0e1114;border-radius:4px;padding:14px 28px;margin:8px 44px}
summary{min-height:48px;margin:0 44px} .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
</style></head><body><h1>Verso la lezione 8</h1><p>Otto blocchi, circa diciannove minuti.</p>
<p style="position:absolute;width:1px;height:1px;margin:0;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap"><b>""" + " ".join(["ritagliata"] * 100) + """</b></p><hr>
<p>Terzo esercizio: il dito perno.</p><p>Allontanare le dita da un dito che resta fermo.<span class="sr">""" + " ".join(["voce"] * 100) + """</span></p><a class="btn" href="#i">Inizia</a><hr>
<p>Rivolti in arpeggio, quattro minuti.</p>
<details><summary>Come si fa</summary><p>""" + " ".join(["nascosta"] * 100) + """</p></details></body></html>"""

# la stessa pagina pulita, con l'azione principale senza accento
SPIA_SENZA = PULITA.replace(".btn{display:inline-block;background:var(--c-accento);color:#0e1114;", ".btn{display:inline-block;background:#2a2d31;color:#eceae5;")
# la pagina pulita con 60 parole che si vedono ma il lettore di schermo salta (aria-hidden): contano
SPIA_NASCOSTE = PULITA.replace("<hr>\n<p>Rivolti", '<p aria-hidden="true">' + " ".join(["vista"] * 60) + "</p><hr>\n<p>Rivolti")
# la pagina pulita con una scritta in un disegno, 12 nel disegno ma 7 a schermo: il corpo è quello che si vede
SPIA_DISEGNO = PULITA.replace("<hr>\n<p>Rivolti", '<svg viewBox="0 0 100 20" width="60" height="12" aria-hidden="true"><text x="2" y="15" font-size="12" fill="#eceae5">do re mi</text></svg><hr>\n<p>Rivolti')
assert SPIA_SENZA != PULITA and SPIA_NASCOSTE != PULITA and SPIA_DISEGNO != PULITA

ATTESE_SPIA = {"parole nella prima schermata": False, "parole in tutta la pagina": False, "comandi nella prima schermata": False, "blocchi lunghi nella prima schermata": False,
               "blocco più lungo (parole)": False, "stili di testo nella prima schermata": False, "accenti nella prima schermata": False,
               "riquadri arrotondati": False, "pillole": False, "testo più piccolo (px)": False, "bersaglio da toccare più piccolo (px)": False,
               "altezza in schermate": False}


def autoprova(pg):
    """Su una pagina aperta: ogni spia deve scattare sul suo errore voluto e la pagina pulita deve passare. Ritorna ciò che non torna."""
    tipo = {"id": "prova", "tetti": {"parole_primo": 50, "parole_tutto": 80, "comandi_primo": 6, "lunghi_primo": 0, "blocco_max_parole": 25, "schermate": 2, "accento_azione": 1}}
    fallite = []
    for nome_pagina, html, attese in (("spia", SPIA, ATTESE_SPIA), ("spia senza accento", SPIA_SENZA, {"accento sull’azione principale": False}),
                                      ("spia delle parole nascoste al lettore di schermo", SPIA_NASCOSTE, {"parole nella prima schermata": False}),
                                      ("spia della scritta nel disegno", SPIA_DISEGNO, {"testo più piccolo (px)": False}),
                                      ("pulita", PULITA, None)):
        pg.set_content(html); pg.wait_for_timeout(200)
        es = {e["controllo"]: e for e in giudica(pg.evaluate(MISURE, [[], None]), tipo)}
        if attese is None:
            fallite += [f"pagina pulita: «{e['controllo']}» non passa ({e['misura']} contro {e['tetto']})" for e in es.values() if not e["ok"]]
        else:
            for nome, atteso in attese.items():
                if nome not in es: fallite.append(f"{nome_pagina}, «{nome}»: non misurata")
                elif es[nome]["ok"] != atteso: fallite.append(f"{nome_pagina}, «{nome}»: non scatta ({es[nome]['misura']} contro {es[nome]['tetto']})")
    return fallite


# ---------- le viste: come ci si arriva, sui dati fermi ----------
# il giorno di studio comincia alle 4 del mattino, come nell'app
DAY = "(() => { const p = n => String(n).padStart(2,'0'), d = new Date(Date.now() - 4*3600e3); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); })()"
# la sessione dei dati fermi, in ordine (indice = cur): il perno, due blocchi di rivolti, le scale, il giro in la, la canzone,
# l'orecchio, gli slash chord, le domande
IDS = ["perno", "rivolti-arpeggio", "rivolti-arpeggio-neri", "scale-tutte", "rivolto-vicino", "amore-rivolti", "orecchio", "slash", "domande"]
MUTO = {"snd": {"note": False, "clic": False}}
def stato(**k): return dict(MUTO, **k)
SUONA = ["clic:.piede [data-act=inizia]", "aspetta:700", "clic?:[data-act=inizia-ora]", "aspetta:2600"]
# chi segue il percorso (dalla 3.2): la Home propone la tappa; qui la tappa 5, «Le armature»
PERCORSO = {"leggio-nuova": {"modo": "percorso", "accolto": 1, "percorso": {"tappa": 5}}}
# un telefono nuovo, alla prima apertura: il benvenuto
NUOVO = {"leggio-nuova": {"modo": "percorso"}}
STATI = {
    "home": (stato(view="oggi", cur=0), []),
    "home-meta": (stato(view="oggi", cur=1, done={"perno": True}, rep={"perno": [2, 2], "rivolti-arpeggio": [1]}, played={"perno": 95, "rivolti-arpeggio": 70}), []),
    "home-percorso": (stato(view="oggi", cur=0), [], PERCORSO),
    "oggi": (stato(view="oggi", cur=0), ["clic:[data-act=oggi]"]),
    "oggi-meta": (stato(view="oggi", cur=1, done={"perno": True}, rep={"perno": [2, 2], "rivolti-arpeggio": [1]}, played={"perno": 95, "rivolti-arpeggio": 70}), ["clic:[data-act=oggi]"]),
    "oggi-percorso": (stato(view="oggi", cur=0), ["clic:[data-act=oggi]"], PERCORSO),
    "percorso": (stato(view="oggi", cur=0), ["clic:.c-barra [data-act=percorso]"], PERCORSO),
    "tappa": (stato(view="oggi", cur=0), ["clic:.c-barra [data-act=percorso]", "clic:[data-act=tappa][data-n='5']"], PERCORSO),
    "benvenuto": (stato(view="oggi", cur=0), [], NUOVO),
    "lezione": (stato(view="oggi", cur=0), ["clic:[data-act=lezione]"]),
    "altro": (stato(view="oggi", cur=0), ["clic:.c-barra [data-act=altro]"]),
    "prima": (stato(view="blocco", cur=0), []),
    "prima-scale": (stato(view="blocco", cur=3), []),
    "mano": (stato(view="blocco", cur=6, done={"perno": True}), []),
    "pausa": (stato(view="blocco", cur=0), SUONA + ["tocco", "aspetta:700"]),
    "fine": (stato(view="fine", cur=8, done={i: True for i in IDS}, rep={"perno": [2, 2]}, played={"perno": 95, "scale-tutte": 140}), []),
    "esercizi": (stato(view="esercizi", cur=1, done={"perno": True}), []),
    "gruppo": (stato(view="esercizi", cur=1, done={"perno": True}), ["clic:[data-act=gruppo][data-id=scala-maggiore]"]),
    "esercizio": (stato(view="blocco", cur=0, curOggi=1, lib="scale-tutte", done={"perno": True}), []),
    "conto": (stato(view="blocco", cur=0), ["clic:.piede [data-act=inizia]", "aspetta:900"]),
    "leggio": (stato(view="blocco", cur=0), SUONA),
    "leggio-giro": (stato(view="blocco", cur=5), SUONA),
}


def dati_fermi(contesto):
    """Nel contesto del browser la sessione, gli esercizi, il percorso, gli Schemi e il quaderno arrivano dai dati fermi, al posto dei veri."""
    def da(f): return lambda r: r.fulfill(path=str(FERMI / f), content_type="application/json")
    for f in ("piano.json", "esercizi.json", "percorso.json", "pattern.json", "quaderno.cifrato.json"):
        contesto.route(f"**/{f}*", da(f))


def passi(pg, lista):
    for p in lista:
        if p.startswith("clic:"): pg.click(p[5:]); pg.wait_for_timeout(600)
        elif p.startswith("clic?:"):
            if pg.locator(p[6:]).count(): pg.click(p[6:])
        elif p.startswith("aspetta:"): pg.wait_for_timeout(int(p[8:]))
        elif p == "tocco": pg.mouse.click(SCHERMO["width"] / 2, SCHERMO["height"] / 3)


def apri(pg, nuova, vista, chiave):
    """Porta la pagina nella vista: le viste dell'app con il loro stato sul telefono, quelle del quaderno dal loro indirizzo."""
    pg.goto(nuova + "app.css")
    if vista in STATI:
        st, ps, *altro = STATI[vista]
        altro = altro or [{"leggio-nuova": {"modo": "lezioni"}}]   # di norma il telefono di chi fa lezione
        pg.evaluate("([a, b]) => { localStorage.clear(); localStorage.setItem('leggio-v2', a); for (const [k, v] of Object.entries(b)) localStorage.setItem(k, v); }",
                    [json.dumps(dict(st, day=pg.evaluate(DAY))), {k: json.dumps(v) for k, v in (altro[0] if altro else {}).items()}])
        pg.goto(nuova); pg.wait_for_timeout(1100); passi(pg, ps)
    else:
        pg.evaluate("() => localStorage.clear()")
        if vista != "chiuso": pg.evaluate("k => localStorage.setItem('leggio-chiave', k)", chiave)
        pg.goto(nuova + "quaderno.html" + ("" if vista == "chiuso" else "#" + vista)); pg.wait_for_timeout(1400)
    pg.evaluate("() => document.fonts.ready")


def misura(browser, nuova, chiave, viste=None):
    """Misura le viste dei contratti (tutte, o quelle chieste). Ritorna [(tipo, vista, misure, esiti, errori della pagina)]."""
    out = []
    for tipo in TIPI["tipi"]:
        for v in tipo["viste"]:
            if (viste and v not in viste) or (v not in STATI and not chiave): continue
            c = browser.new_context(viewport=SCHERMO, color_scheme="dark", service_workers="block", device_scale_factor=1)
            dati_fermi(c)
            pg = c.new_page(); err = []
            pg.on("pageerror", lambda e: err.append(str(e)))
            apri(pg, nuova, v, chiave)
            m = pg.evaluate(MISURE, [eccezioni_di(tipo), None])
            out.append((tipo, v, m, giudica(m, tipo), err[:2]))
            c.close()
    return out


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    chiave = os.environ.get("LEGGIO_CHIAVE", "").strip()
    viste = sys.argv[1].split(",") if len(sys.argv) > 1 else None
    with socket.socket() as so:
        so.bind(("127.0.0.1", 0)); porta = so.getsockname()[1]
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(porta), "--bind", "127.0.0.1", "-d", str(QUI.parent)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        with sync_playwright() as p:
            chrome = "/usr/bin/google-chrome"
            br = p.chromium.launch(executable_path=chrome if os.path.exists(chrome) else None, args=["--autoplay-policy=no-user-gesture-required"])
            f = autoprova(br.new_page())
            if f: print("AUTOPROVA FALLITA:\n - " + "\n - ".join(f)); sys.exit(3)
            import time; time.sleep(0.5)
            ko = 0
            for tipo, v, m, es, err in misura(br, f"http://127.0.0.1:{porta}/nuova/", chiave, viste):
                no = [e for e in es if not e["ok"]]; ko += len(no)
                print(f"{tipo['nome']} ({v}): " + ("PASSA" if not no else f"{len(no)} NON PASSANO"))
                che = {"testo più piccolo (px)": m.get("testo_min_parola"), "bersaglio da toccare più piccolo (px)": m.get("tocco_min_che")}
                for e in no: print(f"   - {e['controllo']}: {e['misura']} (tetto {'≤' if e['verso'] == 'max' else '≥'} {e['tetto']})" + (f" «{che[e['controllo']]}»" if che.get(e['controllo']) else ""))
                if err: print("   errori della pagina:", err)
            if not chiave: print("(senza LEGGIO_CHIAVE le viste del quaderno sono saltate)")
            br.close()
    finally:
        srv.terminate()
    sys.exit(1 if ko else 0)
