"""cenno_collaudo.py — il collaudo della prova «Cenno» (cartella cenno/): Home, seduta, Compiti, Esercizi, Percorso, Impostazioni.

Uso:  python3 tests/cenno_collaudo.py            tutto (qualche minuto)
      python3 tests/cenno_collaudo.py 2 5        solo quelle parti
Serve Playwright con /usr/bin/google-chrome; per la parte 10 anche axe-core (AXE=/percorso/axe.min.js).
In fondo «TUTTO OK» (esce con 0), «CI SONO ERRORI» (1) o «NON COMPLETO» (2: qualcosa non si è potuto provare).
Il quaderno ha le sue prove altrove. Le spiegazioni delle tappe (note, dita, accordi, parole) le controlla tests/cenno_spiega.py, senza browser.

Il tempo è quello finto di Playwright (page.clock): una seduta di venti minuti dura pochi secondi. Perché il metronomo lo segua, anche
l'AudioContext è finto: il suo orologio è quello della pagina, e ogni suono programmato si registra (window.__suoni). La parte 8 rifà
la misura con il suono e l'orologio veri.
"""
import http.server, json, os, re, sys, threading, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright

RAD = Path(__file__).resolve().parent.parent
AXE = Path(os.environ.get("AXE", "/home/claude/axe/package/axe.min.js"))
MIS = {"stretto": (360, 740), "chiuso": (554, 739), "aperto": (1088, 678)}


class Servi(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(RAD), **k)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Servi)
threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f"http://127.0.0.1:{srv.server_port}/"

# ---------- esiti ----------
errori, saltate, fatte = [], [], 0


def ok(cond, che, dettaglio=""):
    global fatte
    fatte += 1
    if not cond:
        errori.append(che)
        print(f"  NO  {che}" + (f": {str(dettaglio)[:400]}" if dettaglio != "" else ""))
    return bool(cond)


# ---------- la pagina, coi suoi dati e il suo orologio ----------
# l'orologio di Playwright aspetta un setTimeout vero (4 ms) a ogni timer: qui, a ritardo zero, un MessageChannel
SVELTO = """(()=>{const v=window.setTimeout,c=new MessageChannel(),q=[];c.port1.onmessage=()=>q.shift()?.();window.setTimeout=function(f,d,...a){if(!d&&typeof f==='function'){q.push(()=>f(...a));c.port2.postMessage(0);return 0}return v.call(window,f,d,...a)}})()"""
AUDIO = """(()=>{const t0=performance.now();window.__suoni=[];
class P{constructor(v){this.value=v}setValueAtTime(){}exponentialRampToValueAtTime(){}linearRampToValueAtTime(){}}
class N{constructor(){this.gain=new P(1);this.frequency=new P(0);this.threshold=new P(0);this.ratio=new P(0)}connect(x){return x}disconnect(){}}
class O extends N{start(t){window.__suoni.push([this.type,Math.round(this.frequency.value),t])}stop(){}}
class AC{constructor(){this.state='running';this.destination=new N();window.__ac=this}get currentTime(){return(performance.now()-t0)/1000}createGain(){return new N()}createBiquadFilter(){return new N()}createDynamicsCompressor(){return new N()}createOscillator(){return new O()}createBuffer(){return {}}createBufferSource(){const n=new N();n.start=()=>{};return n}resume(){return Promise.resolve()}}
window.AudioContext=AC;window.webkitAudioContext=AC})()"""


def voce(g, fatti, val=None, **k):
    d = dict(schema=3, id=f"{g}-1900", data=f"{g}T18:00:00.000Z", giorno=g, piano="verso-lezione-8", blocchi_fatti=fatti, minuti=18, secondi=1080,
             ripetizioni={}, valutazioni=val or {}, brani={}, bpm={}, durata_nota={}, quiz={}, nota="", libero=[], scale={})
    d.update(k)
    return d


DITA = ["cinque", "hanon", "medio", "perno"]
# un telefono che ha già suonato con l'app in uso: niente è nuovo tranne «Slash chord»; ieri la lista si è fermata ai primi rivolti
DIARIO = [voce("2026-12-21", ["perno", "rivolti-arpeggio", "amore-rivolti"], {"rivolti-arpeggio": "bene", "amore-rivolti": "cosi"}, nota="Nel fa il mignolo arriva tardi"),
          voce("2026-12-19", ["hanon", "rivolti-arpeggio", "scale-tutte", "rivolto-vicino"], {"rivolti-arpeggio": "bene", "rivolto-vicino": "bene"}, scale={"scale-tutte": ["re maggiore"]}),
          voce("2026-12-17", ["medio", "rivolto-vicino", "orecchio", "rivolti-arpeggio-neri"], {"rivolto-vicino": "bene"}), voce("2026-12-15", ["cinque", "scale-tutte"], scale={"scale-tutte": ["sol maggiore"]})]
SEME = {"leggio-diario": json.dumps(DIARIO), "leggio-chiave": "finta", "leggio-v2": json.dumps({"day": "2026-12-21", "bpm": {"perno": 54}, "snd": {"note": True, "clic": True}}),
        "leggio-nuova": json.dumps({"vista": "home", "modo": "lezioni"})}
ORA = "2026-12-22T18:30:00+01:00"


class Tel:
    """Un telefono: una pagina coi suoi dati, il suo orologio e i gesti."""

    def __init__(self, br, mis="chiuso", tema="dark", seme=SEME, ora=ORA, ridotto=False, stato=None, zoom=None, sw="block", audio=True, pagina="cenno/index.html", apri=True):
        w, h = MIS[mis] if isinstance(mis, str) else mis
        self.c = br.new_context(viewport={"width": w, "height": h}, color_scheme=tema, has_touch=True, service_workers=sw, locale="it-IT", timezone_id="Europe/Rome",
                                reduced_motion="reduce" if ridotto else "no-preference", permissions=["clipboard-read", "clipboard-write"])
        s = dict(seme or {})
        if stato is not None:
            s["leggio-cenno-stato"] = json.dumps(stato)
        self.c.add_init_script("if(location.origin!=='null'&&!localStorage.getItem('_seme')){localStorage.setItem('_seme','1');const s=%s;for(const k in s)localStorage.setItem(k,s[k])}" % json.dumps(s))
        if zoom:
            self.c.add_init_script("addEventListener('DOMContentLoaded',()=>document.documentElement.style.fontSize='%s')" % zoom)
        if ora:
            self.c.add_init_script(SVELTO)
        self.g = self.c.new_page()
        self.err = []
        self.g.on("pageerror", lambda e: self.err.append(str(e)))
        self.g.on("console", lambda m: self.err.append(m.text) if m.type == "error" and "ERR_INTERNET_DISCONNECTED" not in m.text else None)
        self.finto = bool(ora)
        if ora:
            self.g.clock.install(time=ora)
            if audio:
                self.c.add_init_script(AUDIO)
        if apri:
            self.vai(pagina)

    def vai(self, pagina):
        self.g.goto(B + pagina)
        self.fermo(1200)
        return self

    def passa(self, s):
        "s secondi, per l'orologio della pagina"
        self.g.clock.run_for(int(s * 1000))

    def fermo(self, ms=60):
        "aspetta che i movimenti (tempo vero) finiscano"
        t0 = time.time()
        if self.finto:
            self.g.clock.run_for(ms)
        time.sleep(.05 if self.finto else ms / 1000)
        while time.time() - t0 < 5:
            if not self.js("document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().endTime!==Infinity).length"):
                break
            time.sleep(.03)
            if self.finto:
                self.g.clock.run_for(20)
        if self.finto:
            self.g.clock.run_for(20)
        time.sleep(.02)

    def js(self, s, *a):
        return self.g.evaluate(s, *a)

    def tocca(self, sel, n=0):
        self.g.locator(sel).locator("visible=true").nth(n).tap(timeout=4000)
        self.fermo()
        return self

    def testo(self, sel):
        return self.js("s=>document.querySelector(s)?.innerText?.replace(/\\s+/g,' ').trim() ?? null", sel)

    @property
    def modo(self):
        return self.js("(()=>{const s=document.querySelector('#suona');return !s||s.hidden?null:s.querySelector('.suona').dataset.modo})()")

    def mem(self, k):
        t = self.js("k=>localStorage.getItem(k)", k)
        try:
            return json.loads(t) if t is not None else None
        except ValueError:
            return t

    def giornata(self):
        self.js("dispatchEvent(new Event('pagehide'))")
        return self.mem("leggio-cenno-giornata")

    def fino(self, *modi, entro=900, passo=2):
        "lascia andare avanti il tempo finché la seduta arriva a uno di questi modi"
        n = 0
        while self.modo not in modi and n < entro:
            self.passa(passo)
            n += passo
        self.fermo()
        return n if self.modo in modi else None

    def pulito(self, dove):
        ok(not self.err, f"{dove}: nessun errore nella pagina", self.err)
        self.c.close()


GIALLI = """()=>{const p=document.createElement('i');p.style.background='var(--c-accento)';document.body.append(p);const g=getComputedStyle(p).backgroundColor;p.remove();
 return [...document.querySelectorAll('body *')].filter(x=>{if(getComputedStyle(x).backgroundColor!==g)return false;const r=x.getBoundingClientRect();if(!(r.width&&r.height&&r.bottom>0&&r.top<innerHeight))return false;const s=document.elementFromPoint(Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(0,r.top+r.height/2)));return !!s&&(x===s||x.contains(s))}).map(x=>x.textContent)}"""


def seduta(t, risposte, tocchi=None):
    """Va avanti fino alla corona. risposte: che cosa rispondere, a turno (None: nessuna risposta). Ritorna [(che cosa, titolo)]. tocchi conta i tocchi."""
    log, i = [], 0
    tocchi = tocchi if tocchi is not None else []
    for _ in range(140):
        m, tit = t.modo, t.testo(".suona h1")
        if m == "scheda":
            log.append(("aspetta", tit)); tocchi.append("inizia"); t.tocca("[data-act=inizia-conto]")
        elif m == "conto":
            log.append(("conto", tit)); t.fino("leggio", "pausa", entro=12, passo=.5)
        elif m == "leggio":
            n = t.fino("esito", entro=900, passo=3); log.append(("suonato", n))
        elif m == "mano":
            log.append(("letto", tit)); tocchi.append("fatto"); t.tocca("[data-act=fatto]")
        elif m == "esito":
            v = risposte[i % len(risposte)]; i += 1
            if v: tocchi.append(v); t.tocca(f".risposte [data-v={v}]")
            else: t.passa(20.4); t.fermo()
            log.append((v, None))
        elif m == "risposta":
            log.append(("frase", t.testo(".s-centro .l-secondo"))); t.passa(6.4); t.fermo()
        elif m == "fine":
            log.append(("fine", tit)); return log
        else:
            log.append(("?", m)); return log
    return log


# ====================================================================================================================
def parte1(br):
    "senza seduta: versione, elenco dei file, la regola approvata"
    import subprocess
    r = subprocess.run([sys.executable, "strumenti/versione.py", "--controlla"], cwd=RAD / "cenno", capture_output=True, text=True)
    ok(r.returncode == 0, "versione e elenco dei file allineati", r.stdout + r.stderr)
    ok(re.search(r'VERSIONE = "4\.\d+\.\d+"', (RAD / "cenno/js/dati.js").read_text()), "la versione è quella nuova")
    t = Tel(br)
    # la regola dell'app e quella approvata (tests/contratti/regola-approvata.js) danno le stesse sedute e le stesse frasi
    t.js("""async t=>{const f=new Function(t.replace(/if \\(typeof module[^\\n]*/,'')+';return {seduta,rispondi}');window.__app=f()}""", (RAD / "tests/contratti/regola-approvata.js").read_text())
    r = t.js("""async()=>{const M=await import('./js/regola.js'),A=window.__app;let seme=7,diverse=0,giorni=0;const cas=n=>(seme=(seme*48271)%2147483647)%n;
      for(let p=0;p<120;p++){const mk=()=>{const o=[];for(let i=0;i<4;i++)o.push({id:'d'+i,min:1+i%3,tipo:'dita',bene:0,ultimo:null});o.push({id:'s',min:2,tipo:'scala',bene:0,ultimo:null});
          for(let i=0;i<7;i++)o.push({id:'c'+i,min:1+(i*p)%6,tipo:'compito',bene:0,ultimo:null,arrivo:0});for(let i=0;i<9;i++)o.push({id:'r'+i,min:1+(i+p)%5,tipo:'ripasso',bene:3,passo:i%4,ultimo:-i*2});return o};
        const a=mk(),b=mk();for(let g=0;g<40;g++){if(cas(5)===0)continue;giorni++;const m=[10,20,30][cas(3)],x=A.seduta(a,g,m),y=M.seduta(b,g,m);
          if(JSON.stringify(x.map(v=>[v.e.id,v.perche]))!==JSON.stringify(y.map(v=>[v.e.id,v.perche])))diverse++;
          x.forEach((v,i)=>{if(cas(9)===0)return;const e=['bene','bene','cosi','no'][cas(4)],f=A.rispondi(v.e,e,g),h=M.rispondi(y[i].e,e,g);if(JSON.stringify(f)!==JSON.stringify(h))diverse++})}}
      return [giorni,diverse]}""")
    ok(r[0] > 3000 and r[1] == 0, "la regola è quella approvata", r)
    t.pulito("parte 1")


def parte2(br):
    "«Inizia», il conto, la seduta fino alla corona"
    # un esercizio già fatto: un tocco, dieci secondi, e si suona
    t = Tel(br)
    ok(t.testo("#scena-da") == "Parti da: Rivolti in arpeggio, con i tasti neri", "la Home dice da dove si parte", t.testo("#scena-da"))
    ok(len(t.js(GIALLI)) == 1, "Home: un solo giallo", t.js(GIALLI))
    t.tocca("#scena [data-act=inizia]")
    ok(t.modo == "conto", "un tocco su «Inizia» e parte il conto", t.modo)
    ok(t.testo("#parte-n") == "10", "il conto parte da 10", t.testo("#parte-n"))
    t.g.touchscreen.tap(270, 300); t.fermo()
    ok(t.modo == "conto", "col telefono in mano un tocco per sbaglio non ferma il conto", t.modo)
    t.passa(8); ok(t.modo == "conto", "a due secondi dalla fine conta ancora")
    t.passa(2.2); t.fermo()
    ok(t.modo == "leggio", "dopo dieci secondi si suona", t.modo)
    # pausa e ripresa: tocco, barra, pedale, frecce; Esc
    for nome, gesto in [("un tocco dove vuoi", lambda: t.g.touchscreen.tap(300, 330)), ("la barra", lambda: t.g.keyboard.press(" ")), ("il pedale", lambda: t.g.keyboard.press("PageDown")), ("la freccia", lambda: t.g.keyboard.press("ArrowRight"))]:
        t.passa(3); gesto(); t.fermo()
        ok(t.modo == "pausa", f"{nome} mette in pausa", t.modo)
        s = t.js("window.__suoni.length"); t.passa(3)
        ok(t.js("window.__suoni.length") == s, f"in pausa ({nome}) non suona niente")
        if nome == "un tocco dove vuoi": t.tocca("[data-act=riprendi]")
        else: gesto(); t.fermo()
        ok(t.modo == "leggio", f"e si riparte ({nome})", t.modo)
    t.passa(2); t.g.keyboard.press("Escape"); t.fermo()
    ok(t.modo == "pausa", "Esc mette in pausa")
    # chiusa a metà: la Home dice «Riprendi» col nome giusto, e un tocco riporta a suonare
    t.tocca("#suona [data-act=chiudi]")
    ok(t.modo is None and t.testo("#scena-t") == "Eri a metà", "chiusa a metà", t.testo("#scena-t"))
    ok(t.testo("#scena [data-act=inizia]") == "Riprendi" and t.testo("#scena-da") == "Riparti da: Rivolti in arpeggio, con i tasti neri", "«Riprendi» col nome giusto", t.testo("#scena"))
    t.g.reload(); t.fermo(1200)
    ok(t.testo("#scena-da") == "Riparti da: Rivolti in arpeggio, con i tasti neri", "anche dopo aver riaperto l'app", t.testo("#scena-da"))
    t.tocca("#scena [data-act=inizia]"); ok(t.modo == "conto", "«Riprendi»: un tocco e parte il conto", t.modo)
    t.tocca("[data-act=aspetta]"); ok(t.modo in ("scheda", "pausa"), "«Ferma il conto» lo ferma", t.modo)
    t.passa(15); ok(t.modo in ("scheda", "pausa"), "e resta fermo", t.modo)
    t.g.keyboard.press("PageDown"); t.fermo(); t.passa(11); ok(t.modo == "leggio", "il pedale lo fa ripartire", t.modo)
    # fino alla corona, senza altri tocchi che le risposte
    tocchi = []; log = seduta(t, ["bene", "cosi", None, "no"], tocchi)
    ok(log[-1] == ("fine", "Per oggi hai finito"), "la seduta arriva alla corona", log[-4:])
    ok(len([x for x in log if x[0] == "aspetta"]) <= 1, "aspettano solo gli esercizi mai fatti", [x for x in log if x[0] == "aspetta"])
    ok(all(x[1] != "Scala di mi" for x in log), "la scala del giorno viene dopo l'ultima suonata")
    att = [x[1] for x in log if x[0] == "aspetta"]
    ok(not att, "nessun esercizio già fatto ha aspettato", att)
    ok(t.js("""()=>{const s=document.querySelector('.f-corona--grande');return !!s&&[...s.querySelectorAll('path,circle')].every(p=>parseFloat(p.style.strokeDasharray)>0)}"""), "la corona è disegnata col gesto di conferma")
    ok(t.js(GIALLI) == [], "alla fine niente giallo", t.js(GIALLI))
    # chi non ha risposto lo può fare qui
    n = t.js("document.querySelectorAll('.risposta-dopo').length"); ok(n >= 1, "alla fine si richiede ciò che è rimasto senza risposta", n)
    prima = t.mem("leggio-diario")[0]["valutazioni"]; t.tocca(".risposta-dopo button[value=bene]")
    dopo = t.mem("leggio-diario")[0]["valutazioni"]; ok(len(dopo) == len(prima) + 1, "e la risposta va nel diario", [prima, dopo])
    ok(t.js("document.querySelectorAll('.risposta-dopo').length") == n - 1, "la riga dice che cosa cambia")
    uso = {"id", "schema", "libero", "scale", "data", "giorno", "piano", "blocchi_fatti", "minuti", "secondi", "ripetizioni", "valutazioni", "brani", "bpm", "durata_nota", "quiz", "nota"}
    v = t.mem("leggio-diario")[0]; ok(set(v) == uso | {"prova"} and v["schema"] == 3 and v["minuti"] >= 12, "la voce del diario ha i campi di oggi, più «prova»", [set(v) ^ uso, v["minuti"]])
    t.g.fill("#nota", "Prova"); t.passa(1.2); ok(t.mem("leggio-diario")[0]["nota"] == "Prova", "la nota va nel diario")
    t.tocca("[data-act=chiudi]"); ok(t.testo("#scena-t") == "Per oggi hai finito" and t.js(GIALLI) == [], "la Home: finito, niente giallo", [t.testo("#scena"), t.js(GIALLI)])
    resta = t.js("!document.querySelector('#scena [data-act=inizia]').hidden"); fatti = set(t.mem("leggio-diario")[0]["blocchi_fatti"])
    ok(resta == (len(fatti) < 8), "«Ancora» c'è solo se nella lista resta qualcosa", [resta, len(fatti)])
    if resta: t.tocca("#scena [data-act=inizia]"); ok(t.modo in ("conto", "scheda", "mano"), "«Ancora» continua", t.modo)
    t.pulito("la seduta")
    # un esercizio mai fatto aspetta, e lo dice
    t = Tel(br, seme={**SEME, "leggio-diario": json.dumps(DIARIO[:1])})
    t.tocca("#scena [data-act=inizia]")
    ok(t.modo == "scheda" and "È nuovo" in (t.testo(".s-piede") or ""), "un esercizio nuovo aspetta «Inizia» e dice perché", t.testo(".s-piede"))
    t.passa(30); ok(t.modo == "scheda", "aspetta quanto serve")
    t.g.keyboard.press(" "); t.fermo(); t.passa(10.4); ok(t.modo == "leggio", "la barra lo fa partire", t.modo)
    # finito, la risposta: un tocco fuori ferma ciò che va avanti da sé
    t.fino("esito"); t.passa(3); t.tocca(".risposte [data-v=bene]"); t.g.touchscreen.tap(60, 650); t.passa(12); ok(t.modo == "risposta", "un tocco fuori ferma il passaggio", t.modo)
    t.tocca("[data-act=prossimo]"); ok(t.modo in ("conto", "scheda"), "e «Poi: …» va avanti", t.modo)
    # il pedale basta per tutta la seduta: dalla domanda va avanti (si risponde alla fine)
    if t.modo == "scheda": t.g.keyboard.press("PageDown"); t.fermo()
    t.fino("leggio"); t.fino("esito"); t.g.keyboard.press("PageDown"); t.fermo(); ok(t.modo != "esito", "il pedale passa la domanda", t.modo)
    t.pulito("esercizio nuovo")


def parte3(br):
    "la risposta alimenta la regola: il giorno dopo cambia davvero"
    t = Tel(br, ora="2026-12-22T18:00:00+01:00")
    imp = "async()=>{const P=await import(document.querySelector('script[type=importmap]').textContent.match(/js\\/piano\\.js\\?v=[^\"]*/)[0].replace(/^/,'./'));return P.compiti().map(c=>[c.e.id,c.e.bene,c.e.tipo,c.e.esito,P.aChePunto(c.e)])}"
    # si importa con lo stesso indirizzo della pagina, così lo stato è quello vero
    ok(t.js(imp) is not None, "i compiti si leggono")

    def suona(id_, v):
        t.tocca("#barra [data-parte=compiti]"); t.tocca(f"#compiti [data-act=compito][data-id={id_}]")
        if t.modo == "mano": t.tocca("[data-act=fatto]")
        else:
            if t.modo == "scheda": t.tocca("[data-act=inizia-conto]"); t.tocca("[data-act=inizia-ora]"); t.passa(4); t.g.touchscreen.tap(200, 300); t.fermo()
            t.tocca("[data-act=finisci-qui]")
        t.tocca(f"[data-v={v}]"); f = t.testo(".s-centro .l-secondo"); t.tocca("[data-act=chiudi]", 0) if not t.g.locator(".s-centro [data-act=chiudi]").count() else t.tocca(".s-centro [data-act=chiudi]")
        t.tocca("#barra [data-parte=home]"); return f

    def domani(g):
        t.g.clock.set_system_time(f"2026-12-{g}T18:00:00+01:00"); t.js("document.dispatchEvent(new Event('visibilitychange'))"); t.fermo(300)

    st = lambda id_: next(x for x in t.js(imp) if x[0] == id_)
    ok(suona("slash", "bene") == "Ancora 2 giorni così e ti riesce.", "la frase dice che cosa cambia")
    ok(suona("slash", "bene") and st("slash")[1] == 1, "due volte nello stesso giorno contano una", st("slash"))
    ok(suona("orecchio", "no") == "Torna al prossimo giro della lista.", "senza tempo, «più lento» non si promette")
    f = suona("amore-rivolti", "no"); ok(f == "Torna al prossimo giro della lista, un po’ più lento.", "col tempo sì", f)
    domani(23)
    r = t.mem("leggio-cenno-giornata"); ok(t.giornata()["day"] == "2026-12-23", "il giorno dopo è un'altra giornata", t.giornata()["day"])
    ok(t.giornata()["bpm"].get("amore-rivolti") == 44, "e il tempo è davvero più lento (50 → 44)", t.giornata()["bpm"])
    t.tocca("[data-act=seduta]"); righe = t.js("[...document.querySelectorAll('#seduta-lista .c-voce')].map(x=>[x.querySelector('.c-voce__titolo').textContent,x.querySelector('.c-voce__breve').textContent])")
    L = ["Il dito perno", "Rivolti in arpeggio, da zero a un tasto nero", "Rivolti in arpeggio, con i tasti neri", "Scala", "Il rivolto più vicino", "L’amore perduto", "Orecchio", "Slash chord"]
    pos = [next(i for i, n in enumerate(L) if x[0].startswith(n)) for x in righe]
    ok(all((b - a) % len(L) == 1 for a, b in zip(pos, pos[1:])), "col maestro l'ordine è quello della lista, senza salti", righe)
    t.tocca("#seduta [data-act=indietro]")
    ok(st("slash")[4].startswith("bene in 1 giorno su 3"), "«bene in 1 giorno su 3»", st("slash"))
    ok(suona("slash", "bene") == "Ancora un giorno così e ti riesce.", "secondo giorno")
    ok(st("slash")[2] == "compito", "dopo due giorni non ti riesce ancora", st("slash"))
    domani(24); f = suona("slash", "bene"); ok(f == "Ti riesce.", "«Ti riesce» solo al terzo giorno diverso", f)
    ok(st("slash")[2] == "ripasso", "e diventa un ripasso", st("slash"))
    domani(25); ok(st("slash")[4] == "ti riesce", "e Compiti lo dice", st("slash"))
    ok(r is not None, "la giornata è salvata")
    t.pulito("la regola")


def parte4(br):
    "10, 20, 30 minuti: la seduta ci sta, e ogni esercizio ha il suo perché"
    MOTIVI = r"^(Per scaldare le mani|La scala di oggi|Mai provato|Provato .+|(Ieri|\d+ giorni fa): (non ancora|così così)|Fermo da \d+ giorni|Bene \d giorn[oi] su 3|Ripasso, .+|Compito della lezione \d+|Dalla lezione \d+|Riscaldamento|Ripasso)$"
    import re
    for stato, seme in [({"modo": "lezioni"}, SEME), ({"modo": "percorso", "accolto": "2026-12-01", "percorso": {"tappa": 6, "dal": "2026-12-10"}}, {})]:
        t = Tel(br, stato=stato, seme=seme)
        for m in (10, 20, 30):
            t.tocca(f"#scena [value='{m}']"); dice = t.testo("#scena-quali"); t.tocca("[data-act=seduta]")
            righe = t.js("[...document.querySelectorAll('#seduta-lista .c-voce')].map(x=>[x.querySelector('.c-voce__breve').textContent,parseInt(x.querySelector('.c-dato').textContent)])")
            tot = sum(x[1] for x in righe); primo = [x for x in righe if not re.match("Per scaldare|La scala", x[0])][:1]
            ok(0 < tot <= m or (len(righe) <= 2 and primo and primo[0][1] >= m - 4), f"{stato['modo']}, {m} minuti: ci sta", [tot, righe])
            ok(dice.startswith(str(len(righe))), f"{m} minuti: la Home dice quanti sono", [dice, len(righe)])
            ok(all(re.match(MOTIVI, x[0]) for x in righe), f"{m} minuti: ogni esercizio ha il suo perché", righe)
            t.tocca("[data-act=chi]"); ok("decide" in t.testo("#foglio"), "«Chi l'ha deciso?» si apre"); t.tocca("#foglio [data-act=chiudi-foglio]"); t.fermo(300)
            t.tocca("#seduta [data-act=indietro]")
        t.pulito(f"i minuti, {stato['modo']}")
    # suonata per intero, col suo orologio: dieci e venti minuti veri, passaggi compresi
    for m in (10, 20):
        t = Tel(br); t.tocca(f"#scena [value='{m}']"); a = t.js("Date.now()"); t.tocca("#scena [data-act=inizia]"); seduta(t, ["bene"]); d = (t.js("Date.now()") - a) / 60000
        ok(d <= m * 1.15, f"una seduta da {m} dura al più {m} minuti e qualche passaggio", round(d, 1)); print(f"      seduta da {m}: {d:.1f} minuti veri"); t.pulito(f"seduta da {m}")
    # già suonato altrove quanto basta
    t = Tel(br, seme={**SEME, "leggio-diario": json.dumps([voce("2026-12-22", ["perno", "rivolti-arpeggio", "rivolti-arpeggio-neri", "amore-rivolti"])] + DIARIO)})
    t.tocca("#scena [value='10']"); ok(t.testo("#scena-t") == "Per oggi basta così" and t.js(GIALLI) == [], "già suonato quanto i minuti scelti: niente da consigliare", [t.testo("#scena"), t.js(GIALLI)])
    t.tocca("#scena [value='30']"); ok(t.testo("#scena-t") == "Suona" and len(t.js(GIALLI)) == 1, "con più minuti si torna a suonare", t.testo("#scena"))
    t.pulito("già suonato")


def con_domande(t):
    "Una lezione con due domande che nessuno ha ancora risolto: la sessione vera, coi testi cambiati."
    p = (RAD / "cenno" / "dati" / "piano.json").read_text()
    for a, b in (("Mano sinistra nelle scale: che cosa sale nel passaggio, mano, polso o gomito?", "Prova due: e questa? Con che dita?"), ("Perno e partenza dal medio: le figure ricostruite sono giuste?", "Prova uno: va bene così?")):
        assert a in p; p = p.replace(a, b)
    t.g.route("**/piano.json", lambda r: r.fulfill(body=p, content_type="application/json")); t.g.reload(); t.fermo(1200)


def parte5(br):
    "Compiti, domande, diario, «Copia per Claude»"
    t = Tel(br); t.tocca("#home .c-porta[data-parte=compiti]")
    ids = t.js("[...document.querySelectorAll('#compiti [data-act=compito]')].map(x=>x.dataset.id)"); ok(len(ids) >= 7, "ci sono compiti, dita e scala", ids)
    for i in ids:
        nome = t.testo(f"#compiti [data-id={i}] .c-voce__titolo"); t.tocca(f"#compiti [data-id={i}]"); m = t.modo
        ok(m in ("scheda", "mano") and t.testo(".suona h1") == nome, f"si apre da solo: {nome}", [m, t.testo(".suona h1")])
        ok(not t.js("!!document.querySelector('.s-testa .c-passi')"), "da solo non ha i passi della seduta")
        if m == "scheda": t.tocca("[data-act=inizia-conto]"); t.passa(10.4); t.passa(6); ok(t.modo == "leggio" and t.js("window.__suoni.length") > 0, f"e si suona: {nome}", t.modo); t.g.touchscreen.tap(200, 300); t.fermo()
        t.tocca("#suona [data-act=chiudi]")
    ok(t.testo("#barra [aria-current=page]") == "Compiti", "si torna ai Compiti", t.testo("#barra [aria-current=page]"))
    # le domande
    ok("domand" not in t.testo("#home").lower() and "Da chiedere" not in t.testo("#compiti") and t.js("document.querySelectorAll('.domanda').length") == 0, "niente da chiedere al maestro", t.testo("#compiti")[:300])
    ok(t.js("document.querySelectorAll('.risolte .risolta').length") == 7 and t.js("[...document.querySelectorAll('.risolta')].every(x=>/Fonti: .+/.test(x.textContent))"), "sette risposte, ognuna con la fonte")
    con_domande(t); t.tocca("#home .c-porta[data-parte=compiti]"); n = lambda: t.js("document.querySelectorAll('.domanda input:checked').length")
    ok(t.testo("#domande-conto").startswith("2 domande aperte"), "una lezione nuova con domande nuove le mostra", t.testo("#domande-conto"))
    t.tocca(".domanda input"); ok(n() == 1 and t.testo("#domande-conto").startswith("1 domanda aperta"), "una spunta: il conto scende", t.testo("#domande-conto"))
    t.tocca("[data-act=copia-domande]"); ok(t.js("navigator.clipboard.readText()").count("\n") == 1, "«Copia le domande» copia quelle aperte")
    t.g.reload(); t.fermo(1200); ok("1 domanda per il maestro" in t.testo("#home .c-porta[data-parte=compiti]"), "la spunta resta", t.testo("#home .c-porta[data-parte=compiti]"))
    # diario e «Copia per Claude»: stesso testo dell'app in uso, a parità di diario
    t.tocca("#home .c-porta[data-parte=compiti]"); t.tocca("[data-act=perclaude]"); mio = t.js("navigator.clipboard.readText()")
    ok(mio.startswith(f"Leggio del piano, {len(mio.splitlines()) - 1} sessioni da registrare:\n") and all(json.loads(x)["schema"] == 3 for x in mio.splitlines()[1:]), "«Copia per Claude» ha il formato di oggi", mio[:200])
    ok("Già tutto copiato" in t.testo("#compiti"), "dopo, tutto copiato")
    t.g.reload(); t.fermo(1200); t.tocca("#home .c-porta[data-parte=compiti]"); t.tocca("#compiti [data-act=compito]"); t.tocca("#suona [data-act=chiudi]"); ok("Già tutto copiato" in t.testo("#compiti"), "aprire e chiudere non la fa tornare da copiare")
    t.pulito("Compiti")
    # le domande già spuntate nell'app in uso
    dom = "Prova uno: va bene così?"
    t = Tel(br, seme={**SEME, "leggio-nuova": json.dumps({"modo": "lezioni", "chiarite": [dom]})}); con_domande(t); ok("1 domanda per" in t.testo("#home .c-porta[data-parte=compiti]"), "le spunte dell'app in uso valgono anche qui", t.testo("#home .c-porta[data-parte=compiti]")); t.pulito("spunte condivise")


def parte6(br):
    "Esercizi, gradini, Percorso, il modo «col percorso», Impostazioni"
    lib = json.loads((RAD / "cenno" / "dati" / "esercizi.json").read_text())["esercizi"]; per = json.loads((RAD / "cenno" / "dati" / "percorso.json").read_text())
    t = Tel(br); t.tocca("#home .c-porta[data-parte=esercizi]"); ok(t.js("document.querySelectorAll('#esercizi .tipi>details').length") == 5, "cinque tipi")
    # ogni esercizio della libreria si apre e, se ha un tempo, si suona; al leggio sta tutto nello schermo
    t.js("window.__apri=id=>{const b=document.createElement('button');b.dataset.act='lib';b.dataset.id=id;document.querySelector('#esercizi .c-pagina').append(b);b.click()}")
    for e in lib:
        t.js("id=>window.__apri(id)", e["id"]); t.fermo(); m = t.modo
        ok(m in ("scheda", "mano"), f"si apre: {e['id']}", m)
        if m == "scheda":
            t.tocca("[data-act=inizia-conto]"); t.tocca("[data-act=inizia-ora]"); t.passa(6); t.fermo(); ok(t.modo == "leggio", f"si suona: {e['id']}", t.modo)
            ok(t.js("(()=>{const p=document.querySelector('.suona');return p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1})()"), f"sta nello schermo: {e['id']}"); t.g.touchscreen.tap(200, 300); t.fermo()
        t.tocca("#suona [data-act=chiudi]")
    # gradini, percorso, tappa: si aprono e il tasto Indietro torna da dove si viene
    t.tocca("#esercizi .tipi summary", 1); t.tocca("#esercizi [data-id=gruppo]"); ok(t.testo("#gruppo h1") == "La scala maggiore" and t.js("document.querySelectorAll('#gruppo .gradini>li').length") == 5, "la scala maggiore ha i suoi gradini", t.testo("#gruppo h1"))
    t.g.go_back(); t.fermo(400); ok(t.js("document.querySelector('#gruppo').hidden && !document.querySelector('#esercizi').hidden"), "Indietro torna agli Esercizi")
    t.tocca("#esercizi [data-id=percorso]"); ok(t.js("document.querySelectorAll('#percorso .tappe>li').length") == 12, "dodici tappe")
    t.tocca("#percorso .c-voce", 4); ok(t.testo("#tappa h1") == per["tappe"][4]["titolo"], "si apre la tappa toccata", t.testo("#tappa h1"))
    t.tocca("#barra [data-parte=home]"); ok(t.js("[...document.querySelectorAll('.c-pagina-sopra')].every(x=>x.hidden)") and t.js("history.state?.cenno||0") == 0, "la barra riporta alla Home e la storia è in pari", t.js("history.state"))
    t.pulito("Esercizi")
    # un telefono nuovo: benvenuto, prima tappa, passaggio di tappa
    t = Tel(br, seme={}); ok(t.testo("#home h1") == "Leggio del piano", "telefono nuovo: il benvenuto dice che cos'è", t.testo("#home h1"))
    ok(t.js("document.querySelectorAll('#home [data-peso=primaria]').length") == 1 and t.js("document.querySelectorAll('#home .o-passi li').length") == 3 and not t.g.is_visible("#barra") and "maestro" not in t.testo("#home").lower(), "il benvenuto: una cosa da fare, tre gesti, niente barra né lezioni", t.testo("#home"))
    t.tocca("[data-act=guarda]"); ok(t.testo("#home h1") == "La prima volta" and "Tappa" in t.testo("#barra"), "chi si guarda intorno arriva alla Home, sulla prima tappa", t.testo("#home"))
    ok("Quaderno" not in (t.testo("#barra") or ""), "senza chiave il quaderno non c'è")
    t.passa(1); t.tocca("#scena [data-act=inizia]"); log = seduta(t, ["bene"]); ok(log[-1][0] == "fine", "la seduta del percorso arriva in fondo", log)
    t.tocca("[data-act=chiudi]"); ok("Tappa 1 fatta" in t.testo("#scena") and t.testo("#scena [data-peso=primaria]") == "Passa alla tappa 2" and not t.js("document.querySelector('#scena [data-act=inizia]')"), "fatta la prima tappa, la Home porta alla dopo", t.testo("#scena"))
    t.passa(.6); t.tocca("#home .c-porta[data-parte=compiti]"); ok("Tappa" in t.testo("#compiti") and "Claude" not in t.testo("#compiti"), "a chi non fa lezione non si parla di Claude", t.testo("#compiti")); ok("maestro" not in t.testo("#compiti").lower(), "col percorso non si parla di maestro", t.testo("#compiti"))
    t.tocca("#compiti [data-act=vai-tappa]"); ok(t.testo("#home h1") == per["tappe"][0]["titolo"] and "Sei alla tappa 2" in t.testo(".c-fatto"), "si passa alla tappa 2", t.testo(".c-fatto")); t.tocca(".c-fatto button"); ok(t.testo("#home h1") == "La prima volta", "e si annulla", t.testo("#home h1"))
    for n in range(1, 13):                                      # tappe contate com'erano prima della 4.2, senza «prima»: chi c'era resta dov'era
        t.js("n=>{const s=JSON.parse(localStorage.getItem('leggio-cenno-stato'));s.percorso={tappa:n,dal:'2026-12-22'};localStorage.setItem('leggio-cenno-stato',JSON.stringify(s))}", n); t.g.reload(); t.fermo(1000)
        ok(t.testo("#home h1") == per["tappe"][n - 1]["titolo"] and (t.js("!!document.querySelector('#scena [data-act=inizia]:not([hidden])')") or "basta" in t.testo("#scena")), f"tappa {n}: la Home propone una seduta", t.testo("#home"))
    t.pulito("col percorso")
    # dal benvenuto dritti all'esercizio; le due mani guidate suonano le note giuste; chi non fa lezione non vede le scelte delle lezioni
    t = Tel(br, seme={}); t.tocca("[data-act=accogli]"); ok(t.modo == "scheda" and "La mano al suo posto" in t.testo(".suona h1") and "10 secondi" in t.testo(".s-piede"), "«Comincia» apre il primo esercizio", t.testo(".suona"))
    ok(t.js("[...document.querySelectorAll('.suona .kb-dito')].map(x=>x.textContent).sort().join('')") == "12345", "si vede dove sta ogni dito, anche quelli che non suonano ancora")
    t.tocca("[data-act=inizia-conto]"); t.fino("esito", entro=120); t.tocca("[data-v=bene]"); ok("Ti riesce" in t.testo(".suona") and "giorni" not in t.testo(".suona"), "una volta basta", t.testo(".suona")); t.tocca("[data-act=prossimo]"); ok("Inno alla gioia" in t.testo(".suona h1"), "poi l'Inno", t.testo(".suona h1"))
    t.js("window.__suoni.length=0"); t.tocca("[data-act=inizia-conto]"); t.fino("esito", entro=160); DO = [261.63, 293.66, 329.63, 349.23, 392.0]; tutti = t.js("window.__suoni"); note = [min(range(5), key=lambda i: abs(DO[i] - f)) for k, f, _ in tutti if any(abs(f - d) < 2 for d in DO)]
    frase = [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1]; attese = frase[:8] * 2 + frase * 2; ok(note == attese or [note[i] for i in range(0, len(note), max(1, len(note) // len(attese)))] == attese, "mi mi fa sol, sol fa mi re, do do re mi, mi re", note)
    t.tocca("[data-v=bene]"); t.tocca("[data-act=chiudi]"); t.tocca("[data-act=impostazioni]"); ok(not t.js("!!document.querySelector('#impostazioni [value=lezioni]')") and "maestro" not in t.testo("#impostazioni"), "chi arriva da fuori non trova le lezioni in Impostazioni", t.testo("#impostazioni"))
    t.tocca("[data-act=uso]"); ok("Come si usa il Leggio" in t.testo("#foglio"), "la spiegazione si rivede"); t.pulito("la porta di chi non fa lezione")
    # l'altra porta
    t = Tel(br, seme={}, pagina="cenno/index.html#lezioni"); ok("erso la lezione" in t.testo("#home h1") and t.js("location.hash") == "" and "Compiti" in t.testo("#barra"), "il link #lezioni apre il Leggio di chi fa lezione", t.testo("#home"))
    t.tocca("[data-act=impostazioni]"); t.tocca("#impostazioni [value=percorso]"); ok(t.js("!!document.querySelector('#impostazioni [value=lezioni]')"), "e provando gli altri modi si torna indietro"); t.pulito("la porta delle lezioni")
    # Impostazioni
    t = Tel(br); t.tocca("[data-act=impostazioni]")
    for v, sfondo in [("chiaro", "rgb(255, 255, 255)"), ("scuro", "rgb(19, 19, 18)"), ("seppia", "rgb(246, 238, 219)"), ("auto", "rgb(19, 19, 18)")]:
        t.tocca(f"#impostazioni [data-act=tema][value={v}]"); t.fermo(300); ok(t.js("getComputedStyle(document.body).backgroundColor") == sfondo, f"tema {v}", t.js("getComputedStyle(document.body).backgroundColor"))
    t.tocca("#impostazioni [value=seppia]"); t.g.reload(); t.fermo(1000); ok(t.js("getComputedStyle(document.body).backgroundColor") == "rgb(246, 238, 219)", "il tema resta")
    t.tocca("[data-act=impostazioni]"); t.tocca("[data-act=snd][data-k=clic]"); t.passa(1); ok(t.giornata()["snd"] == {"note": True, "clic": False}, "il clic si spegne", t.giornata()["snd"])
    n = t.js("window.__suoni?.length||0"); t.tocca("[data-act=prova]"); ok(t.js("window.__suoni.length") > n, "«Prova il suono» suona")
    with t.g.expect_download() as dl: t.tocca("[data-act=copia-dati]")
    dati = json.loads(Path(dl.value.path()).read_text()); ok("leggio-diario" in dati["dati"] and "leggio-chiave" not in dati["dati"], "la copia dei dati c'è, senza la chiave", list(dati["dati"]))
    t.tocca("#impostazioni [value=percorso]"); ok("senza un maestro" in t.testo("#modo-spiega") and "Tappa" in t.testo("#barra"), "si cambia che cosa propone la Home"); t.tocca("#impostazioni [value=lezioni]")
    t.tocca("[data-act=azzera]"); ok("Seduta ricomposta" in t.testo(".c-fatto"), "la seduta si ricompone")
    t.tocca("#impostazioni [data-act=indietro]"); ok(t.js("document.querySelector('#impostazioni').hidden"), "si torna alla Home")
    t.tocca("#scena [data-act=inizia]"); t.fino("leggio"); t.passa(6); s = t.js("window.__suoni.length"); t.passa(5); r = t.js("n=>window.__suoni.slice(n)", s); ok(r and not [x for x in r if x[0] == "sine" and x[1] in (1760, 1180)], "col clic spento, dopo l'attacco restano solo le note", r[:4]); t.pulito("Impostazioni")


def parte7(br):
    "al leggio, da settanta centimetri: le misure di lettura, a ogni misura dello schermo"
    MIN = """()=>{const z=[];const w=document.createTreeWalker(document.querySelector('.suona'),NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode,e=n.parentElement;if(!n.textContent.trim()||e.closest('.sr,.l-tocco'))continue;const r=e.getBoundingClientRect();if(!r.width)continue;
      const sv=e.closest('svg');let k=1;if(sv){const v=sv.viewBox.baseVal;k=sv.getBoundingClientRect().width/v.width}z.push([Math.round(parseFloat(getComputedStyle(e).fontSize)*k*10)/10,n.textContent.trim().slice(0,30)])}return z}"""
    for mis in MIS:
        t = Tel(br, mis); minimo = 24 if mis != "stretto" else 20
        for sel in ["cinque", "scale-tutte", "rivolti-arpeggio-neri", "amore-rivolti", "rivolto-vicino"]:
            if not t.g.locator("#compiti").is_visible(): t.tocca("#barra [data-parte=compiti]")
            if not t.g.locator(f"#compiti [data-id={sel}]").count(): continue
            t.tocca(f"#compiti [data-id={sel}]"); t.tocca("[data-act=inizia-conto]")
            z = t.js(MIN); ok(all(x[0] >= 24 or x[1] in ("Chiudi", "Parti ora", "Ferma il conto") for x in z), f"{mis}, {sel}: il conto si legge", [x for x in z if x[0] < 24])
            t.passa(16); t.fermo(); z = t.js(MIN); ok(z and min(x[0] for x in z) >= minimo, f"{mis}, {sel}: niente sotto i {minimo} px", sorted(z)[:4])
            f = t.js("[...document.querySelectorAll('#fase,#conta,#poi')].filter(x=>x.textContent).map(x=>parseFloat(getComputedStyle(x).fontSize))")
            ok(mis == "stretto" or (f[0] >= 44 and min(f[1:]) >= 28), f"{mis}, {sel}: fase, volta e «poi» sono grandi", f)
            ok(t.js(GIALLI) == [], f"{mis}, {sel}: mentre suoni niente giallo", t.js(GIALLI))
            mani = t.js("""[...document.querySelectorAll('.kb-segno.r,.kb-segno.l')].map(x=>[x.classList.contains('r')?'r':'l',getComputedStyle(x).stroke])""")
            ok(mani and all(c == ("rgb(179, 38, 30)" if h == "r" else "rgb(12, 110, 138)") for h, c in mani), f"{mis}, {sel}: i colori delle mani restano", mani[:3])
            t.g.touchscreen.tap(150, 300); t.fermo(); t.tocca("#suona [data-act=chiudi]")
        t.pulito(f"al leggio, {mis}")


def parte8(br):
    "il metronomo: a tempo, e il segno a schermo insieme al suono"
    SEGNA = """()=>{window.__segni=[];new MutationObserver(()=>{const k=[...document.querySelectorAll('#battiti i')].findIndex(x=>x.hasAttribute('data-ora'));const u=window.__segni.at(-1);const t=window.__ac.currentTime;if(k>=0&&(!u||u[0]!==k))window.__segni.push([k,t])}).observe(document.querySelector('#suona'),{subtree:true,childList:true,attributes:true,attributeFilter:['data-ora']})}"""
    def misura(suoni, segni, bpm, nome, toll):
        colpi = sorted({round(x[2], 6) for x in suoni if x[0] == "sine" and x[1] in (1760, 1180)}); d = [b - a for a, b in zip(colpi, colpi[1:])]; per = 60 / bpm
        dentro = [x for x in d if x < per * 1.5]; ok(len(dentro) > 8 and all(abs(x - per) < .001 for x in dentro), f"{nome}: colpi a tempo, entro 1 ms", [round(x * 1000, 2) for x in d if abs(x - per) >= .001][:6])
        rit = [min((s - c for c in colpi), key=abs) * 1000 for _, s in segni]; rit = rit[1:]
        ok(rit and max(rit) < toll and min(rit) > -toll, f"{nome}: il segno è insieme al suono (entro {toll} ms)", [round(x, 1) for x in rit][:12])
        print(f"      {nome}: {len(colpi)} colpi, scarto massimo {max(abs(x - per) for x in dentro) * 1000:.3f} ms; segno fra {min(rit):.1f} e {max(rit):.1f} ms dal suono")
    # con l'orologio finto: una figura e un giro, a tre tempi
    for ident, bpm in [("cinque", 60), ("cinque", 132), ("amore-rivolti", 50)]:
        t = Tel(br, seme={**SEME, "leggio-v2": json.dumps({"day": "2026-12-21", "bpm": {ident: bpm}})}); t.tocca("#barra [data-parte=compiti]")
        if ident == "cinque": t.js("document.querySelector('#compiti [data-act=compito]').dataset.id='cinque'"); t.tocca("#compiti [data-id=cinque]")
        else: t.tocca(f"#compiti [data-id={ident}]")
        t.js(SEGNA); t.tocca("[data-act=inizia-conto]"); t.passa(10.4); t.passa(22); misura(t.js("window.__suoni"), t.js("window.__segni"), bpm, f"{ident} a {bpm}", 6); t.pulito("metronomo")
    # col suono e l'orologio veri: dodici secondi
    t = Tel(br, ora=None, apri=False); t.c.add_init_script("""(()=>{const A=window.AudioContext;window.__suoni=[];window.AudioContext=class extends A{constructor(){super();window.__ac=this}createOscillator(){const o=super.createOscillator(),s=o.start.bind(o);o.start=x=>{window.__suoni.push([o.type,Math.round(o.frequency.value),x]);s(x)};return o}}})()""")
    t.vai("cenno/index.html"); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=rivolti-arpeggio]"); t.js(SEGNA); t.tocca("[data-act=inizia-conto]"); t.tocca("[data-act=inizia-ora]"); time.sleep(12)
    lat = t.js("window.__ac.outputLatency||0"); seg = [[k, x - lat] for k, x in t.js("window.__segni")]; misura(t.js("window.__suoni"), seg, 60, "suono vero, 60", 35); t.pulito("suono vero")


def parte9(br):
    "la convivenza con l'app in uso, e senza rete"
    t = Tel(br, pagina="nuova/index.html"); t.js("""()=>{const s=JSON.parse(localStorage.getItem('leggio-nuova'));s.chiarite=['x'];localStorage.setItem('leggio-nuova',JSON.stringify(s))}""")
    foto = "()=>{dispatchEvent(new Event('pagehide'));return Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))}"
    # si suona un po' nell'app in uso
    t.js("()=>[...document.querySelectorAll('button')].find(b=>/Inizia/.test(b.textContent)).click()"); t.passa(14); t.passa(70); t.g.keyboard.press(" "); t.passa(1); uno = t.js(foto); ok("leggio-v2" in uno, "l'app in uso ha i suoi dati")
    suo = json.loads(uno["leggio-diario"])
    t.vai("cenno/index.html"); prima = t.js("()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
    t.tocca("#scena [value='10']"); t.tocca("#scena [data-act=inizia]"); seduta(t, ["bene", "no"]); t.tocca("[data-act=chiudi]"); t.tocca("[data-act=impostazioni]"); t.tocca("#impostazioni [value=chiaro]"); t.tocca("#impostazioni [data-k=clic]"); t.tocca("#impostazioni [value=percorso]"); t.passa(1)
    dopo = t.js(foto); camb = sorted(k for k in set(prima) | set(dopo) if prima.get(k) != dopo.get(k))
    permesse = {"leggio-diario", "leggio-spunte", "leggio-ordine", "leggio-chiave", "leggio-copiato-fino"}
    ok(all(k.startswith("leggio-cenno-") or k in permesse for k in camb), "la prova scrive solo nelle sue chiavi e in quelle condivise", camb); print("      la prova ha scritto:", ", ".join(camb))
    ok(dopo["leggio-v2"] == prima["leggio-v2"] and dopo["leggio-nuova"] == prima["leggio-nuova"], "leggio-v2 e leggio-nuova sono identici")
    d = json.loads(dopo["leggio-diario"]); ok({x["id"] for x in suo} < {x["id"] for x in d} and all(next(y for y in d if y["id"] == x["id"]) == x for x in suo), "il diario ha tutte le voci dell'app in uso, intatte, più quella della prova", [x["id"] for x in d])
    t.vai("nuova/index.html"); d2 = json.loads(t.js("localStorage.getItem('leggio-diario')")); ok({x["id"] for x in d} <= {x["id"] for x in d2}, "tornando all'app in uso il diario è completo", [x["id"] for x in d2])
    ok(json.loads(t.js("localStorage.getItem('leggio-v2')"))["day"] == "2026-12-22", "e la sua giornata è ancora lì"); t.pulito("la convivenza")
    # senza rete: service worker, cache, e le due app che non si toccano
    t = Tel(br, ora=None, sw="allow", pagina="nuova/index.html"); CACHE = "async()=>{const o={};for(const k of await caches.keys())o[k]=(await(await caches.open(k)).keys()).length;return o}"
    def aspetta(cond, s=25):
        t0 = time.time()
        while time.time() - t0 < s:
            if cond(t.js(CACHE)): return True
            time.sleep(.3)
    ok(aspetta(lambda c: any(k.startswith("nuova-leggio-") for k in c)), "l'app in uso ha la sua cache", t.js(CACHE)); t.vai("cenno/index.html")
    n = t.js("async()=>(await (await fetch('sw.js')).text()).match(/const ASSETS = (\\[[^]*?\\]);/)[1].split(\"',\").length"); ok(aspetta(lambda c: any(k.startswith("cenno-leggio-") and v >= n for k, v in c.items())), "la prova ha la sua, completa", [n, t.js(CACHE)]); prima = t.js(CACHE)
    ok(sorted(t.js("async()=>(await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname)")) == ["/", "/cenno/", "/nuova/"], "ognuno ha il suo scope", t.js("async()=>(await navigator.serviceWorker.getRegistrations()).map(r=>r.scope)"))
    # gli altri si reinstallano: la cache della prova resta (e viceversa)
    t.js("async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister()}"); t.vai("nuova/index.html"); time.sleep(3); t.vai("cenno/index.html"); time.sleep(3); ok(t.js(CACHE).keys() == prima.keys() and any(k.startswith("cenno-leggio-") for k in t.js(CACHE)), "reinstallati tutti i service worker, le cache sono ancora tutte lì", [prima, t.js(CACHE)])
    t.c.set_offline(True); t.g.goto(B + "cenno/"); t.fermo(1200); ok(t.testo("#scena-t") == "Suona", "senza rete la Home c'è", t.testo("#home")); t.tocca("#scena [data-act=inizia]"); ok(t.modo == "conto", "e si suona", t.modo)
    t.g.goto(B + "cenno/quaderno.html"); t.fermo(800); ok("quaderno" in t.g.title().lower() or t.js("document.body.innerText.length") > 20, "senza rete si apre anche il quaderno", t.g.title())
    t.g.goto(B + "nuova/"); t.fermo(1000); ok("Leggio" in t.g.title(), "e l'app in uso pure", t.g.title()); t.c.set_offline(False); t.c.close()
    # la prima volta senza rete
    t = Tel(br, apri=False); t.g.route("**/*.json", lambda r: r.abort()); t.vai("cenno/index.html"); ok("non sono arrivati" in t.testo("#home"), "la prima volta senza rete dice che cosa serve", t.testo("#home")); t.g.unroute("**/*.json"); t.tocca("[data-act=riprova]"); t.fermo(500); ok(t.testo("#scena-t") == "Suona", "e «Riprova» riprova", t.testo("#home")); t.c.close()


SCHERMI = """()=>{const v=x=>{const r=x.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(x).visibility!=='hidden'},su=[...document.querySelectorAll('dialog[open],.c-pagina-sopra:not([hidden])')].at(-1)||document.querySelector('#home'),d=document.documentElement;
 const largo=[];if(d.scrollWidth>innerWidth)largo.push('pagina '+d.scrollWidth);if(su.scrollWidth>su.clientWidth+1)largo.push('contenuto '+su.scrollWidth);
 for(const x of su.querySelectorAll('h1,h2,h3,p,button,b,small,span,a,summary')){if(!v(x)||x.closest('.sr,.c-scelta,svg,.tab'))continue;const r=x.getBoundingClientRect();if(r.right>innerWidth+1||r.left<-1)largo.push((x.textContent||x.tagName).slice(0,30))}
 const piccoli=[];for(const x of [...su.querySelectorAll('button,a[href],summary,select,textarea,input:not([type=checkbox]),[role=switch]'),...document.querySelectorAll('.c-barra__voce')]){if(!v(x)||x.closest('[inert]')||x.disabled)continue;const r=x.getBoundingClientRect();if(r.height<43.5||r.width<43.5)piccoli.push((x.textContent||x.getAttribute('aria-label')||x.tagName).slice(0,30)+` ${Math.round(r.width)}×${Math.round(r.height)}`)}
 return {largo:largo.slice(0,5),piccoli:piccoli.slice(0,5)}}"""


def giro(t, su):
    """Passa da tutte le schermate e chiama su(nome) su ognuna."""
    su("Home"); t.tocca("[data-act=seduta]"); su("La seduta di oggi"); t.tocca("[data-act=chi]"); su("Chi decide"); t.tocca("#foglio [data-act=chiudi-foglio]"); t.fermo(300)
    t.tocca("#seduta-lista .c-voce", 0); su("scheda"); [t.tocca(".s-righe summary", i) for i in range(t.g.locator(".s-righe summary").count())]; su("scheda aperta")
    t.js("document.querySelector('#suona').scrollTo(0,0)"); t.tocca("[data-act=inizia-conto]"); su("conto"); t.tocca("[data-act=inizia-ora]"); t.passa(6); t.fermo(); su("leggio"); t.g.keyboard.press(" "); t.fermo(); su("pausa")
    t.tocca("[data-act=finisci-qui]"); su("esito"); t.tocca("[data-v=no]"); su("risposta"); t.tocca("[data-act=prossimo]"); t.tocca("#suona [data-act=chiudi]")
    n = t.g.locator("#seduta-lista .c-voce").count()
    for i in range(1, n):
        t.tocca("#seduta-lista .c-voce", i); m = t.modo; nome = t.testo(".suona h1"); su(f"{m}: {nome}")
        if m == "scheda": t.tocca("[data-act=inizia-conto]"); t.tocca("[data-act=inizia-ora]"); t.passa(6); t.fermo(); su(f"leggio: {nome}"); t.g.keyboard.press(" "); t.fermo(); su(f"pausa: {nome}")
        elif t.g.locator("[data-act=mostra]").count(): t.tocca("[data-act=mostra]"); su("quiz, la risposta"); t.tocca("[data-act=gview][value=tab]"); su("quiz, la tabella")
        t.tocca("#suona [data-act=chiudi]")
    t.tocca("#seduta [data-act=indietro]"); t.tocca("#barra [data-parte=compiti]"); [t.tocca("#compiti summary", i) for i in range(t.g.locator("#compiti summary").count())]; su("Compiti")
    t.tocca("#barra [data-parte=esercizi]"); [t.tocca("#esercizi .tipi summary", i) for i in range(5)]; su("Esercizi"); t.tocca("#esercizi [data-id=gruppo]"); su("gradini"); t.tocca("#gruppo [data-act=indietro]"); t.tocca("#esercizi [data-id=percorso]"); su("Percorso"); t.tocca("#percorso .c-voce", 2); su("tappa")
    t.tocca("#barra [data-parte=home]"); t.tocca("[data-act=impostazioni]"); su("Impostazioni"); t.tocca("#impostazioni [data-act=indietro]")


def parte10(br):
    "ogni schermata, a ogni misura e in ogni tema: larghezza, bersagli, giallo, axe"
    axe = AXE.read_text() if AXE.exists() else None
    if not axe: saltate.append("axe-core non c'è (AXE=…)")
    casi = [("stretto", "dark", {"tema": "chiaro"}, None), ("chiuso", "dark", None, None), ("chiuso", "light", {"tema": "seppia"}, None), ("aperto", "light", None, None), ("aperto", "dark", None, None),
            ("stretto", "dark", None, "200%"), ("chiuso", "light", None, "200%"), ("aperto", "dark", None, "200%")]
    for mis, tema, stato, zoom in casi:
        t = Tel(br, mis, tema, stato=dict(stato or {}, modo="lezioni"), zoom=zoom, ridotto=bool(zoom)); chi = f"{mis}, {(stato or {}).get('tema', tema)}" + (", testo al 200%" if zoom else "")
        if axe: t.js(axe)
        def su(nome):
            r = t.js(SCHERMI); ok(not r["largo"], f"{chi}, {nome}: niente esce di lato", r["largo"]); ok(not r["piccoli"], f"{chi}, {nome}: bersagli da 44 px", r["piccoli"])
            g = t.js(GIALLI); ok(len(g) <= 1, f"{chi}, {nome}: al più un giallo", g)
            if axe:
                a = t.js("async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'],resultTypes:['violations'],rules:{region:{enabled:false},'target-size':{enabled:false},'landmark-one-main':{enabled:false},'page-has-heading-one':{enabled:false}}});return r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')+' '+(n.any[0]?.message||'').slice(0,120)).join(' | '))}")
                ok(not a, f"{chi}, {nome}: axe", a)
        try: giro(t, su)
        except Exception as e: ok(False, f"{chi}: il giro delle schermate si ferma", str(e)[:300])
        t.pulito(chi)
    # il percorso, che ha testi suoi
    t = Tel(br, "chiuso", "dark", seme={})
    if axe: t.js(axe)
    r = t.js(SCHERMI); ok(not r["largo"] and not r["piccoli"], "il benvenuto", r); t.tocca("[data-act=guarda]"); r = t.js(SCHERMI); ok(not r["largo"] and not r["piccoli"], "col percorso, Home", r); t.tocca("#barra [data-parte=compiti]"); r = t.js(SCHERMI); ok(not r["largo"] and not r["piccoli"], "col percorso, Tappa", r); t.pulito("col percorso")


def parte11(br):
    "solo con la tastiera, col movimento ridotto, e la mezzanotte"
    t = Tel(br, ridotto=True); g = t.g
    def vai(testo):
        for _ in range(60):
            g.keyboard.press("Tab")
            if testo in (t.js("document.activeElement.innerText||document.activeElement.getAttribute('aria-label')||''")): return True
        return False
    ok(vai("quali e perché"), "col Tab si arriva a «quali e perché»"); g.keyboard.press("Enter"); t.fermo(); ok(t.js("!document.querySelector('#seduta').hidden && document.activeElement.tagName==='H1'"), "Invio apre, e il fuoco va sul titolo", t.js("document.activeElement.outerHTML.slice(0,80)"))
    g.keyboard.press("Escape"); t.fermo(); ok(t.js("document.activeElement.id") == "scena-quali", "Esc chiude, e il fuoco torna da dove veniva", t.js("document.activeElement.outerHTML.slice(0,80)"))
    ok(vai("Impostazioni"), "si arriva alle Impostazioni"); g.keyboard.press("Enter"); t.fermo(); g.keyboard.press("Escape"); t.fermo(); ok(t.js("document.activeElement.getAttribute('aria-label')") == "Impostazioni", "e si torna", t.js("document.activeElement.outerHTML.slice(0,80)"))
    ok(vai("Inizia"), "si arriva a «Inizia»"); g.keyboard.press("Enter"); t.fermo(); ok(t.modo == "conto", "Invio parte", t.modo)
    ok(t.js("[...Array(1)].every(()=>document.querySelector('#barra').inert)"), "la barra coperta non si raggiunge"); t.passa(10.4); ok(t.modo == "leggio", "si suona anche col movimento ridotto", t.modo); g.keyboard.press("Enter"); t.fermo(); ok(t.modo == "pausa", "Invio mette in pausa", t.modo)
    log = (t.tocca("[data-act=riprendi]"), seduta(t, ["bene"]))[1]; ok(log[-1][0] == "fine", "col movimento ridotto si arriva alla corona", log[-3:]); ok(t.js("document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getComputedTiming().duration>5).length") == 0, "e niente si muove"); t.pulito("tastiera")
    # tocchi nervosi: due volte di fila, e un gesto interrotto
    t = Tel(br); b = t.g.locator("#scena [data-act=inizia]").bounding_box(); x, y = b["x"] + 20, b["y"] + 20; t.g.touchscreen.tap(x, y); t.g.touchscreen.tap(x, y); t.fermo(); ok(t.modo == "conto", "due tocchi su «Inizia» ne valgono uno", t.modo)
    t.g.go_back(); t.g.go_forward(); t.fermo(500); t.g.go_back() if t.modo else None; t.fermo(500); ok(t.modo is None, "Indietro chiude la seduta", t.modo)
    for _ in range(3): t.g.locator("#home .c-porta[data-parte=compiti]").tap(); t.g.go_back()
    t.fermo(700); ok(t.js("[...document.querySelectorAll('.c-pagina-sopra')].every(x=>x.hidden)") and t.js("getComputedStyle(document.documentElement).overflow") != "hidden", "apri e chiudi in fretta: la Home resta usabile", t.js("[...document.querySelectorAll('.c-pagina-sopra:not([hidden])')].map(x=>x.id)"))
    t.tocca("#home .c-porta[data-parte=compiti]"); ok(t.js("!document.querySelector('#compiti').hidden"), "e le porte si aprono ancora"); t.pulito("tocchi nervosi")
    # due pagine indietro in un colpo solo (tenendo premuto Indietro): si torna alla Home, e il prossimo Indietro esce
    t = Tel(br); t.tocca("[data-act=seduta]"); t.tocca("#seduta-lista .c-voce", 0); t.js("history.go(-2)"); t.fermo(900); ok(t.js("document.querySelector('#seduta').hidden && document.querySelector('#suona').hidden") and t.js("history.state?.cenno||0") == 0, "due pagine indietro in un colpo", t.js("[document.querySelector('#seduta').hidden,document.querySelector('#suona').hidden,history.state]")); t.tocca("[data-act=seduta]"); t.g.go_back(); t.fermo(700); ok(t.js("document.querySelector('#seduta').hidden"), "e dopo Indietro funziona ancora"); t.pulito("due indietro")
    # la mezzanotte mentre suoni: la giornata cambia alle 4
    t = Tel(br, ora="2026-12-22T23:57:00+01:00"); t.tocca("#scena [value='10']"); t.tocca("#scena [data-act=inizia]"); seduta(t, ["bene"]); ok(t.js("new Date().getDate()") == 23, "è passata la mezzanotte"); t.tocca("[data-act=chiudi]"); d = t.mem("leggio-diario")
    ok(d[0]["giorno"] == "2026-12-22" and d[0]["id"].startswith("2026-12-22") and len(d) == len(DIARIO) + 1, "la seduta resta del giorno in cui è cominciata, una voce sola", [x["id"] for x in d]); ok(t.testo("#scena-t") == "Per oggi hai finito", "e per oggi hai finito", t.testo("#scena-t")); t.pulito("mezzanotte")
    t = Tel(br, ora="2026-12-23T03:55:00+01:00"); t.tocca("#scena [value='10']"); t.tocca("#scena [data-act=inizia]"); seduta(t, ["bene"]); ok(t.js("new Date().getHours()") == 4, "sono passate le 4"); d = t.mem("leggio-diario")[0]; t.tocca("[data-act=chiudi]")
    ok(d["giorno"] == "2026-12-22", "la voce è del giorno prima", d["giorno"]); ok(t.testo("#scena-t") == "Suona" and t.giornata()["day"] == "2026-12-23", "chiudendo, la Home è già del giorno nuovo", [t.testo("#scena-t"), t.giornata()["day"]]); ok(t.mem("leggio-diario")[0]["giorno"] == "2026-12-22", "e il diario non cambia"); t.pulito("le quattro")
    # la pagina va in secondo piano mentre suona, e mentre conta
    t = Tel(br); t.tocca("#scena [data-act=inizia]"); nas = "s=>{Object.defineProperty(document,'visibilityState',{value:s,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}"; t.js(nas, "hidden"); t.passa(15); t.js(nas, "visible"); t.fermo(); ok(t.modo in ("scheda", "pausa"), "in secondo piano il conto si ferma", t.modo); t.tocca("[data-act=inizia-conto],[data-act=riprendi]"); t.fino("leggio", entro=14); t.passa(3); t.js(nas, "hidden"); t.fermo(); ok(t.modo == "pausa", "e la musica va in pausa", t.modo); t.js(nas, "visible"); t.pulito("secondo piano")
    # dati rovinati
    t = Tel(br, seme={**SEME, "leggio-cenno-giornata": json.dumps({"day": "2026-12-22", "rep": 3, "coda": "x", "bpm": {"perno": "a"}, "cur": -2, "domani": 4}), "leggio-cenno-stato": "{", "leggio-cenno-lezioni": "7"}); ok(t.testo("#scena-t") == "Suona", "coi dati rovinati si apre lo stesso", t.testo("#home")); t.pulito("dati rovinati")


def parte12(br):
    "«Da zero»: gli accordi in dodici tonalità, le sette tappe suonate intere, ogni schermata nuova a ogni misura"
    # 1. le frasi sugli accordi sono vere in tutte le tonalità
    t = Tel(br)
    r = t.js("""async()=>{const v=document.documentElement.dataset.versione,imp=n=>import(`./js/${n}.js?v=${v}`),A=await imp('armonia'),{ZERO}=await imp('zero-dati'),ko=[];
      for(const t of A.TONALITA){const G=g=>A.giroIn([g],t)[0],D=g=>G(g).rh.map(n=>n.m),m=(a,b)=>D(b).filter(x=>!D(a).includes(x)).length,B=g=>G(g).lh.m,no=(c,q)=>c||ko.push(t+': '+q);
        no(m('I','vi')===1&&m('ii','V7')===1,'tappa 1: cambia una nota sola');no(m('vi','ii')<3,'tappa 1: almeno una nota resta');no(m('V7','I')===3,'tappa 1: si muove tutta la mano');
        no(m('IV','V')===3&&m('V','vi')===3,'tappa 2: due punti in cui si muove tutta');no(m('I','iii')===1&&D('I').find(x=>!D('iii').includes(x))-D('iii').find(x=>!D('I').includes(x))===1,'tappa 4: un tasto accanto, in giù');
        no(B('I')>B('V/3')&&B('V/3')>B('vi')&&B('I')-B('vi')<=4,'tappa 5: il basso scende un gradino per volta');
        const T=['I','I/3','ii','iii','IV','V','V7','V/3','vi'].map(G),r=T.flatMap(c=>c.rh.map(n=>n.m));no(Math.max(...r)-Math.min(...r)<=12,'la destra sta in un’ottava');no(T.every(c=>c.rh[0].m-c.lh.m>=5),'le mani non si toccano');
        no(T.every(c=>[...new Set([...c.rh,c.lh].map(n=>n.m%12))].length===(c.q==='7'?4:3)),'ogni accordo ha tutte le sue note')}
      for(const x of ZERO.tappe){const C=ZERO.canzoni[x.canzone.da];for(const k of ['canzone','nuovo','prepara'])for(const r of (x[k]&&x[k].righe)||[]){const g=Array.isArray(r)?r:C&&C.righe[r];if(!g||!g.every(A.leggi))ko.push(x.id+' '+k+': '+r)}
        for(const g of [...x.inventa.base,...x.inventa.tavolozza])if(!A.leggi(g))ko.push(x.id+' inventa: '+g)}
      return ko}""")
    ok(r == [], "le frasi sugli accordi sono vere in dodici tonalità", r); t.pulito("gli accordi")
    # la canzone si conta in tre: ogni accordo tre battiti, fa♯m sei (Chordify, due registrazioni); Let It Be e ciò che inventi in quattro
    t = Tel(br)
    r = t.js("""async()=>{const v=document.documentElement.dataset.versione,imp=n=>import(`./js/${n}.js?v=${v}`),Z=await imp('zero'),B=await imp('blocchi'),out={};
      for(const [id,k] of [['zero-intera-canzone','amore'],['zero-altra-canzone','let'],['zero-accordi-punto','punto'],['zero-basso-canzone','basso']]){const b=Z.esercizioZero(id),C=B.chordsOf(b.giri[0]);out[k]=[B.tempoDi(b),C.map(c=>c.beats).join('')]}
      return out}""")
    ok(r["amore"] == [3, "3" * 23], "«L'amore perduto»: ventitré battute da tre", r["amore"]); ok(r["let"][0] == 4, "Let It Be resta in quattro", r["let"]); ok(r["punto"] == [3, "3333"], "anche il passaggio da solo", r["punto"]); ok(r["basso"][1].startswith("21333"), "il basso che cammina: due e uno", r["basso"])
    t.pulito("la canzone in tre")
    # 2. la prima volta: si sceglie la tonalità, e resta
    t = Tel(br); t.tocca("#modo-casa [value=zero]"); t.tocca("#scena [data-act=inizia]"); ok(t.testo(".suona h1") == "Dove canti comodo", "si comincia dalla tonalità", t.testo(".suona h1"))
    t.tocca("[data-act=ton][data-d='1']"); ok(t.testo(".ton") == "si♭ maggiore", "«Più alto» sale di un tasto", t.testo(".ton")); n = t.js("window.__suoni.length"); ok(n > 0, "e si sente")
    t.tocca("[data-act=ton-senti]"); t.passa(1); n = t.js("window.__suoni.length"); t.passa(4); ok(t.js("window.__suoni.length") == n, "un tocco lo ferma"); t.tocca("[data-act=ton-qui]")
    ok(t.mem("leggio-cenno-stato")["zero"]["ton"] == "Bb", "la tonalità resta", t.mem("leggio-cenno-stato")["zero"]); t.tocca("[data-act=chiudi]"); ok("riparti" in t.testo("#scena").lower(), "chiudendo non si perde il posto", t.testo("#scena"))
    t.tocca("#modo-casa [value=lezioni]"); ok(t.testo("#scena-t") == "Suona", "l'altro modo ha la sua seduta", t.testo("#scena")); t.tocca("#modo-casa [value=zero]"); ok(t.testo("#scena-t") == "Eri a metà", "e tornando si riprende", t.testo("#scena")); t.pulito("la prima volta")
    # 3. ogni tappa, intera: si arriva alla corona, il diario la registra, i minuti stanno nei venti
    for n in range(1, 8):
        t = Tel(br, stato={"modo": "zero", "zero": {"ton": ["C", "A", "Eb", "G", "Bb", "D", "F"][n - 1], "tappa": n}}); a = t.js("Date.now()"); visti = []
        t.tocca("#scena [data-act=inizia]")
        for _ in range(60):
            m = t.modo; visti.append((m, t.testo(".suona h1")))
            if m == "scheda": t.tocca("[data-act=inizia-conto]")
            elif m == "conto": t.fino("leggio", "pausa", entro=12, passo=.5)
            elif m == "leggio": t.fino("esito", "risposta", "scheda", "conto", "mano", "fine", passo=3)
            elif m == "mano" and t.js("!!document.querySelector('[data-act=or-senti]')"):
                if t.js("!!document.querySelector('[data-act=or-senti][data-peso=primaria]')"): t.tocca("[data-act=or-senti]")
                t.passa(7); t.tocca("[data-act=or-dico]"); t.tocca("[data-act=or-avanti]")
            elif m == "mano": t.tocca("[data-act=bt]", 1); t.tocca("[data-act=tav]", 1); t.tocca("[data-act=suona-idea]")
            elif m == "esito": t.tocca(next(x for x in ("[data-act=inciampo]", "[data-act=idea][data-v=tieni]", "[data-act=tre][data-v=si]", "[data-act=esito][data-v=bene]") if t.js("s=>!!document.querySelector(s)", x)))
            elif m == "risposta": t.tocca(".s-centro .c-azione")
            else: break
        minuti = (t.js("Date.now()") - a) / 60000; d = t.mem("leggio-diario")[0]; z = t.mem("leggio-cenno-stato")["zero"]
        ok(t.modo == "fine", f"tappa {n}: si arriva alla corona", visti[-6:]); ok(minuti <= 23, f"tappa {n}: sta nei venti minuti", round(minuti, 1))
        ok(all(x.startswith("zero-") for x in d["blocchi_fatti"]) and len(d["blocchi_fatti"]) >= 5, f"tappa {n}: il diario la registra", d["blocchi_fatti"]); ok(len(z["idee"]) == 1, f"tappa {n}: l'idea tenuta resta", z)
        ok(t.js("document.querySelectorAll('.risposta-dopo').length") == 0, f"tappa {n}: alla fine non si richiede ciò che non si valuta"); ok("{" not in t.testo(".suona"), f"tappa {n}: nessuna graffa nei testi")
        t.tocca("[data-act=chiudi]"); t.tocca("#barra [data-parte=compiti]"); t.tocca("[data-act=idea-apri]"); ok(t.modo == "scheda", "un'idea si riapre dalla Tappa", t.modo); t.pulito(f"tappa {n}")
    # 4. il passaggio scelto è quello che si suona, nella stessa posizione della canzone; «Da nessuna parte» lo toglie
    for v, atteso in (("ii>V7", "Il passaggio Bm–E7"), ("voce", "La voce insieme alle mani"), ("niente", "La mano che resta ferma")):
        t = Tel(br, stato={"modo": "zero", "zero": {"ton": "A", "tappa": 1}}); t.tocca("#scena [data-act=inizia]"); t.tocca("[data-act=inizia-conto]"); t.fino("esito"); t.tocca(f"[data-act=inciampo][data-v='{v}']"); t.passa(7); t.fermo()
        ok(t.testo(".suona h1") == atteso, f"inciampo «{v}»: poi viene il suo esercizio", t.testo(".suona h1")); t.pulito("inciampo")
    # 5. tre giorni bene: la tappa si passa; i compiti del maestro si suonano da qui e contano nei due modi
    D = [voce(f"2026-12-{g}", ["zero-accordi-nuovo", "zero-accordi-canzone"], {"zero-accordi-nuovo": "bene", "zero-accordi-canzone": "bene"}, piano="zero-1", prova="cenno") for g in (21, 20, 19)]
    t = Tel(br, seme={**SEME, "leggio-diario": json.dumps(D + DIARIO[1:])}, stato={"modo": "zero", "zero": {"ton": "A", "tappa": 1, "dal": "2026-12-18"}}); t.tocca("#barra [data-parte=compiti]")
    ok("puoi passare" in t.testo("#compiti"), "dopo tre giorni la tappa si passa", t.testo("#compiti")[:300]); t.tocca("#compiti [data-act=vai-tappa]"); ok("2 di 7" in t.testo("#compiti"), "e si va alla dopo", t.testo("#compiti")[:80])
    t.js("[...document.querySelectorAll('#compiti summary')].find(x=>/lista/.test(x.textContent)).click()"); t.fermo(400); t.tocca("#compiti [data-act=compito][data-id=slash]"); t.tocca("[data-act=fatto]"); t.tocca("[data-v=bene]"); t.tocca("[data-act=chiudi]", 0)
    t.tocca("#barra [data-parte=home]"); t.tocca("#modo-casa [value=lezioni]"); t.tocca("#barra [data-parte=compiti]"); ok("Bene in 1 giorno su 3" in t.js("document.querySelector('[data-id=slash]').textContent"), "un compito suonato da «Da zero» conta anche col maestro", t.js("document.querySelector('[data-id=slash]').textContent")); t.pulito("la tappa passa")
    # 6. ogni schermata nuova, a ogni misura: niente esce di lato, bersagli grandi, un giallo solo, axe
    axe = AXE.read_text() if AXE.exists() else None
    for mis in MIS:
        for tema in ("dark", "light"):
            for n, quale in ((1, "ton"), (7, "componi"), (2, "orecchio"), (4, "inciampo")):
                t = Tel(br, mis, tema, stato={"modo": "zero", "zero": {**({} if quale == "ton" else {"ton": "Gb"}), "tappa": n}}); dove = f"{quale}, {mis}, {tema}"
                if quale == "orecchio": t.tocca("[data-act=seduta]"); t.tocca("#seduta [data-chiave=zero-funzioni-nuovo]"); t.tocca("[data-act=or-senti]")
                else: t.tocca("#scena [data-act=inizia]")
                if quale == "inciampo": t.tocca("[data-act=inizia-conto]"); t.fino("esito")
                if axe: t.js(axe)
                r = t.js(SCHERMI); ok(not r["largo"], f"{dove}: niente esce di lato", r["largo"]); ok(not r["piccoli"], f"{dove}: bersagli da 44 px", r["piccoli"]); g = t.js(GIALLI); ok(len(g) <= 1, f"{dove}: al più un giallo", g)
                if axe: a = t.js("async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa'],resultTypes:['violations'],rules:{'target-size':{enabled:false}}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' ')+' '+(v.nodes[0].any[0]?.message||'').slice(0,120))"); ok(not a, f"{dove}: axe", a)
                t.pulito(dove)


def parte13(br):
    "chi è nuovo: le tappe 2-13 spiegate, a ogni misura (i testi li controlla cenno_spiega.py)"
    per = json.loads((RAD / "percorso.json").read_text()); axe = AXE.read_text() if AXE.exists() else None
    if not axe: saltate.append("axe nelle tappe spiegate")
    nuovo = lambda n: {"modo": "percorso", "accolto": "2026-12-01", "percorso": {"tappa": n, "prima": True, "dal": "2026-12-01"}}
    VIOLA = "async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa'],resultTypes:['violations'],rules:{'target-size':{enabled:false}}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' ')+' '+(v.nodes[0].any[0]?.message||'').slice(0,120))"
    # 1. ogni esercizio si apre coi suoi tre passi in vista; con tutto aperto niente esce di lato. Una misura per tappa, a turno, chiaro e scuro
    for k, T in enumerate(per["tappe"]):
        n, mis, tema = T["n"] + 1, list(MIS)[k % 3], ("light", "dark")[k % 2]; t = Tel(br, mis, tema, seme={}, stato=nuovo(n)); t.tocca("#barra [data-parte=compiti]")
        if axe: t.js(axe)
        P = t.testo("#compiti"); ok(f"{n} di 13" in P and "Le parole" in P, f"tappa {n}: la pagina ha le sue parole", P[:200]); ok(not re.search("lezion|maestro", P, re.I), f"tappa {n}: niente lezioni", P[:300])
        for i in T["esercizi"]:
            t.tocca(f"#compiti [data-id={i}]"); dove = f"tappa {n}, {i}, {mis}, {tema}"
            r = t.js("()=>{const L=[...document.querySelectorAll('#suona .spiegazione .numerati>li')];return [L.length,L.every(x=>x.checkVisibility()&&!x.closest('details')&&x.getBoundingClientRect().height>10)]}"); ok(r == [3, True], f"{dove}: tre passi in vista", r)
            ok(bool(t.js("()=>[...document.querySelectorAll('#suona .s-piede .c-azione')].some(b=>/^(Inizia|Fatto|Finisci qui)$/.test(b.textContent))")), f"{dove}: il comando per cominciare")
            t.js("document.querySelectorAll('#suona details').forEach(d=>d.open=true)"); t.fermo(500); r = t.js(SCHERMI); ok(not r["largo"], f"{dove}: niente esce di lato", r["largo"]); ok(not r["piccoli"], f"{dove}: bersagli da 44 px", r["piccoli"])
            if axe: a = t.js(VIOLA); ok(not a, f"{dove}: axe", a)
            t.tocca("#suona [data-act=chiudi]"); t.fermo(300)
        t.pulito(f"tappa {n}")


def parte14(br):
    "chi è nuovo: la scala si accende nota per nota, le risposte stanno dietro un tocco, chi fa lezione non vede niente di tutto questo"
    per = json.loads((RAD / "percorso.json").read_text())
    nuovo = lambda n: {"modo": "percorso", "accolto": "2026-12-01", "percorso": {"tappa": n, "prima": True, "dal": "2026-12-01"}}
    # 1. la scala di sol si suona coi tasti accesi, le due mani; il giorno dopo i passi stanno dietro un tocco
    t = Tel(br, seme={}, stato=nuovo(6)); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=scala-sol]"); ok("60 clic al minuto" in t.testo("#suona"), "il tempo è detto in clic", t.testo("#suona")[-300:])
    t.tocca("[data-act=inizia-conto]"); t.fino("leggio", entro=14, passo=.5); viste = []
    ACCESA = """()=>{const s=document.querySelector('.l-tastiere svg'),c=s&&s.querySelector('.kb-segno.ora');if(!c)return null;const W=52,i=+c.getAttribute('cx')/W,B=['do','re','mi','fa','sol','la','si'],lo=+s.dataset.lo,b=[0,0,1,1,2,3,3,4,4,5,5,6][lo%12]+Math.floor(lo/12)*7,nera=Math.abs(i-Math.round(i))<.01;
      return [nera?B[(b+Math.round(i)-1)%7]+'♯':B[(b+Math.floor(i))%7],s.querySelector('.kb-dito.pieno').textContent,c.classList.contains('l')?'s':'d']}"""
    for _ in range(1000):
        if t.modo != "leggio": break
        x = t.js(ACCESA)
        if x and (not viste or viste[-1] != x): viste.append(x)
        t.passa(.5)
    su = "sol la si do re mi fa♯ sol".split(); giro = su + su[-2::-1]
    for m, dita in (("d", "123123454321321"), ("s", "543213212312345")):
        mie = [x for x in viste if x[2] == m]; note = [x[0] for x in mie]
        ok(note[:15] == giro and "".join(x[1] for x in mie[:15]) == dita, f"la scala di sol accesa nota per nota, mano {m}", mie[:16])
    t.fino("esito", entro=60); ok(t.modo == "esito", "la scala di sol arriva in fondo", t.modo); t.tocca("[data-act=esito][data-v=bene]"); t.js("dispatchEvent(new Event('pagehide'))")
    d = t.mem("leggio-diario"); ok(d and "scala-sol" in json.dumps(d), "e il diario la registra", d); t.pulito("la scala di sol")
    D = [voce("2026-12-21", ["scala-sol", "gradi-do"], {"scala-sol": "bene", "gradi-do": "bene"}, piano="percorso", prova="cenno")]
    t = Tel(br, seme={"leggio-diario": json.dumps(D)}, stato=nuovo(6)); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=scala-sol]"); ok(t.js("!document.querySelector('.spiegazione')&&[...document.querySelectorAll('#suona summary')].some(x=>x.textContent==='Come si fa')"), "il giorno dopo i passi stanno dietro «Come si fa»", t.testo("#suona"))
    t.js("[...document.querySelectorAll('#suona summary')].find(x=>x.textContent==='Come si fa').click()"); t.fermo(500); ok(t.js("document.querySelectorAll('#suona details[open] .numerati>li').length") == 3, "e un tocco li riapre"); t.tocca("#suona [data-act=chiudi]"); t.pulito("il giorno dopo")
    # 2. le risposte sono dietro un tocco: i diesis, i righi, gli accordi
    t = Tel(br, seme={}, stato=nuovo(6)); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=armature]"); ok("diesis: fa♯" not in t.testo("#palco"), "le risposte non si vedono prima", t.testo("#palco")); t.tocca("#palco summary", 2); ok("2 diesis: fa♯, do♯." in t.testo("#palco"), "la scala di re ha fa♯ e do♯", t.testo("#palco")); t.pulito("i diesis")
    t = Tel(br, seme={}, stato=nuovo(9)); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=armature-rigo]"); r = t.js("[...document.querySelectorAll('#palco .rigo')].map(x=>[x.querySelectorAll('.rigo__segno').length-1,x.getAttribute('aria-label'),x.closest('details').querySelector('b').textContent])")
    ok([x[0] for x in r] == [1, 2, 3, 4] and [x[2].strip() for x in r] == ["Sol maggiore.", "Re maggiore.", "La maggiore.", "Mi maggiore."], "quattro righi, da uno a quattro diesis, con la loro tonalità", r); t.pulito("i righi")
    t = Tel(br, seme={}, stato=nuovo(4)); t.tocca("#barra [data-parte=compiti]"); t.tocca("#compiti [data-id=gradi-re]"); ok("la do♯ mi" in t.testo("#palco") and "Sopratonica" not in t.testo("#palco"), "gli accordi di re, con le note", t.testo("#palco")); t.tocca("#palco [value=quiz]"); t.tocca("#palco [data-act=mostra]"); ok(re.search(r"(re|mi|fa♯|sol|la|si|do♯) (maggiore|minore|diminuito)", t.testo("#palco")), "il quiz risponde nota e accordo", t.testo("#palco")); t.pulito("gli accordi")
    # 3. chi fa lezione non vede niente di tutto questo
    lib = {e["id"]: e for e in json.loads((RAD / "esercizi.json").read_text())["esercizi"]}
    for modo in ({"modo": "lezioni"}, {"modo": "zero", "conLezioni": True, "zero": {"ton": "A", "tappa": 1}}):
        t = Tel(br, stato=modo)
        r = t.js("""async ids=>{const v=document.documentElement.dataset.versione,imp=n=>import(`./js/${n}.js?v=${v}`),P=await imp('percorso'),D=await imp('dati');return ids.filter(id=>{const a=P.esercizio(id),b=D.libById(id);return JSON.stringify(a)!==JSON.stringify(b)})}""", [i for T in per["tappe"] for i in T["esercizi"]])
        ok(r == [], f"modo {modo['modo']}: gli esercizi sono quelli di esercizi.json, identici", r)
        if modo["modo"] == "lezioni":
            t.tocca("#barra [data-parte=esercizi]"); t.js("document.querySelector('#esercizi details:nth-of-type(2)').open=true"); t.fermo(400); t.tocca("#esercizi [data-id=gruppo][data-v=scala-maggiore]"); ok("senza metronomo" in t.testo("#gruppo"), "i gradini sono quelli di percorso.json", t.testo("#gruppo")[:200]); t.tocca("#gruppo [data-id=scala-sol]"); ok(not t.js("!!document.querySelector('.spiegazione')") and "1-2-3 | 1-2-3-4-5" in t.js("document.querySelector('#suona').textContent"), "e la scala si apre com'era", t.testo("#suona")[:200])
        t.pulito(f"modo {modo['modo']}")


PARTI = [parte1, parte2, parte3, parte4, parte5, parte6, parte7, parte8, parte9, parte10, parte11, parte12, parte13, parte14]
if __name__ == "__main__":
    scelte = [int(x) for x in sys.argv[1:]] or range(1, len(PARTI) + 1)
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--autoplay-policy=no-user-gesture-required"])
        for n in scelte:
            f, prima, t0 = PARTI[n - 1], len(errori), time.time()
            print(f"{n}. {f.__doc__}", flush=True)
            try:
                f(br)
            except Exception:
                errori.append(f"parte {n} interrotta"); print("  NO  la parte si è interrotta:\n" + traceback.format_exc()[-1500:])
            print(f"   {'ok' if len(errori) == prima else 'errori: ' + str(len(errori) - prima)} ({time.time() - t0:.0f} s)", flush=True)
        br.close()
    print(f"\n{fatte} controlli, {len(errori)} errori" + (f"; non provato: {', '.join(saltate)}" if saltate else ""))
    completo = not saltate and len(list(scelte)) == len(PARTI)
    print("CI SONO ERRORI" if errori else "TUTTO OK" if completo else "NON COMPLETO")
    sys.exit(1 if errori else 0 if completo else 2)
