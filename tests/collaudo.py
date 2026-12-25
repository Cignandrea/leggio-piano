"""Collaudo del Leggio del piano (l'app in nuova/) in Chrome vero senza finestra: telefono a 390 px e, per le due metà, 1088 px.
Uso: LEGGIO_CHIAVE=<chiave del quaderno> python3 tests/collaudo.py
Alla fine stampa «TUTTO OK» oppure «CI SONO ERRORI» (ed esce con 1). Senza LEGGIO_CHIAVE le prove che aprono il quaderno e
gli Schemi vengono saltate: il collaudo non è completo e finisce con «CI SONO ERRORI».
Per chi scrive le prove: con LEGGIO_VELOCE=1 le ripetizioni lunghe si accorciano (pochi esercizi e pochi Schemi, senza la
prova di ogni combinazione degli Schemi). Non vale come collaudo: alla fine non stampa mai «TUTTO OK», e anche senza errori
esce con 2 (con 1 se ci sono errori), così nessuno la scambia per un collaudo riuscito.

Le prove leggono i dati veri (piano.json, esercizi.json, pattern.json, il quaderno): una lezione nuova, un esercizio nuovo o
uno schema nuovo non chiedono di cambiare questo file. Che cosa prova, in ordine:
 1. senza browser: versione allineata, le pagine dei vecchi indirizzi, la sessione che richiama solo esercizi che esistono,
    gli Schemi (dati, calcoli e le loro spie), le scale contro music21, il quaderno (schema 3 e le sue spie);
 2. la Home (dalla 3.2): un telefono nuovo (benvenuto, percorso, tappe, seduta, esercizi adattati, scelta in «Altro»);
    il telefono con le lezioni (la sessione dei dati, i blocchi di oggi, «Altro», i due service worker);
 3. Esercizi: gli 11 esercizi coi loro gradini, figure e accordi di ogni esercizio della libreria, poi ognuno aperto dal suo
    gradino e portato a «Fatto» come farebbe chi suona;
 4. la sessione intera dall'inizio alla fine, il diario, «Com'è andata?», «Copia per Claude», «Per la lezione»;
 5. il quaderno: chiave giusta e sbagliata, ogni capitolo e ogni paragrafo, i due ordini, i compiti, la stampa;
 6. gli Schemi: l'elenco, ogni schema con tutti i suoi comandi, gli Schemi dentro paragrafi ed esercizi;
 7. senza rete e dai vecchi indirizzi (index.html, quaderno.html, pattern.html alla radice);
 8. i quattro temi; il telefono aperto (due metà);
 9. quando qualcosa va storto: rete che manca al primo avvio, una sessione che chiama un esercizio che non c'è, dati rovinati
    sul telefono, il quaderno dal link senza il file o con una chiave sbagliata, il testo ingrandito dal telefono;
10. i contratti dei tipi di schermata (tests/tipi.json, misure in tests/contratti.py): ogni vista campione, sui dati fermi
    di tests/contratti/, nei tetti del suo tipo; prima l'autoprova delle spie.
Le foto vanno nella cartella temporanea del sistema, mai nel repository: mostrano il quaderno in chiaro. La chiave non si stampa mai."""
import copy, json, os, re, shutil, socket, subprocess, sys, tempfile, time, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent
REPO = ROOT.parent
APP = REPO / "nuova"
CHIAVE = os.environ.get("LEGGIO_CHIAVE", "").strip()
VELOCE = os.environ.get("LEGGIO_VELOCE") == "1"
scorcia = lambda xs, n=3: list(xs)[:n] if VELOCE else list(xs)   # con LEGGIO_VELOCE, solo le prime voci di una ripetizione lunga
T0 = time.time()

def porta_libera():
    with socket.socket() as so:
        so.bind(("127.0.0.1", 0)); return so.getsockname()[1]
def servi(cartella):
    port = porta_libera()
    pr = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "-d", str(cartella)],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return pr, f"http://127.0.0.1:{port}/"
ok = True
def check(c, msg):
    global ok
    if CHIAVE: msg = msg.replace(CHIAVE, "‹chiave›")
    print(("OK  " if c else "ERR ") + msg, flush=True); ok &= bool(c)
def parte(t): print(f"-- {t} ({int(time.time() - T0)} s)", flush=True)

# ---------- i dati veri ----------
os.environ["LEGGIO_DATI"] = str(REPO)   # il Leggio vecchio legge i dati della radice, fermi dal 25/12/2026; quelli vivi sono in cenno/dati/
sys.path.insert(0, str(REPO / "tools")); sys.path.insert(0, str(ROOT))
import quaderno as QT
import pattern_dati as PD
QUADERNO = QT.decifra() if CHIAVE else {"lezioni": []}
PIANO = json.loads((REPO / "piano.json").read_text(encoding="utf-8"))
LIB = json.loads((REPO / "esercizi.json").read_text(encoding="utf-8"))
PATT = json.loads((REPO / "pattern.json").read_text(encoding="utf-8")); TAV = PATT["tavole"]
VERSIONE = re.search(r'export const VERSIONE = "([^"]+)"', (APP / "js" / "dati.js").read_text(encoding="utf-8")).group(1)
VER = PIANO.get("versione", "")
lib = {e["id"]: e for e in LIB["esercizi"]}
NL = len(LIB["esercizi"])

def risolvi(piano):
    """Come resolvePlan in nuova/js/dati.js: la sessione richiama gli esercizi della libreria per id, o con modifiche («da»)."""
    out, mancanti = [], []
    for it in piano.get("sessione") or []:
        if isinstance(it, str):
            out.append(copy.deepcopy(lib[it])) if it in lib else mancanti.append(it)
        elif isinstance(it, dict) and it.get("da"):
            if it["da"] not in lib: mancanti.append(it["da"]); continue
            b = {**copy.deepcopy(lib[it["da"]]), **copy.deepcopy(it)}; b.pop("da", None)
            if it.get("titolo") and not it.get("scopo"): b.pop("scopo", None)
            out.append(b)
        elif isinstance(it, dict) and it.get("id"): out.append(copy.deepcopy(it))
    return out, mancanti
BLOCCHI, MANCANTI = risolvi(PIANO)
# i tipi di blocco, come in nuova/js/blocchi.js e flusso.js
tipo_w = lambda b: (b.get("widget") or {}).get("tipo")
def ha_figura(b, visti=()):
    if tipo_w(b) == "scale" and (b.get("widget") or {}).get("dita"): return True
    if b.get("figuraDa") and b["figuraDa"] not in visti:
        src = next((x for x in list(lib.values()) + BLOCCHI if x["id"] == b["figuraDa"] and x is not b), None)
        if src: return ha_figura(src, visti + (b["id"],))
    if b.get("varianti"): return bool(b["varianti"][0].get("figura"))
    return bool(b.get("figura"))
ha_giro = lambda b: tipo_w(b) == "giro" and bool(b.get("giri"))
a_tempo = lambda b: ha_figura(b) or ha_giro(b)
col_metronomo = lambda b: bool(b.get("bpm")) and not a_tempo(b) and not tipo_w(b)
solo_testo = lambda b: not (a_tempo(b) or tipo_w(b) in ("gradi", "sus") or col_metronomo(b))
per_lezione = lambda b: solo_testo(b) and (b["id"] == "domande" or (b.get("titolo") or "").lower().startswith("da chiarire"))
SESSIONE = [b for b in BLOCCHI if not per_lezione(b)]          # ciò che si suona, nell'ordine
LEZIONE = next((b for b in BLOCCHI if per_lezione(b)), None)   # le domande da chiarire: fuori dalla sessione
NS = len(SESSIONE)
VALUTA = PIANO.get("valuta") or []
ULT = max(QUADERNO["lezioni"], key=lambda l: l["data"]) if QUADERNO["lezioni"] else None
LEZ = sorted(QUADERNO["lezioni"], key=lambda l: (l["data"], l.get("_id", "")))
PAR = [(l, s) for l in LEZ for s in l.get("sezioni", [])]       # tutti i paragrafi, in ordine di capitolo
PARTI = [p for p in ((QUADERNO.get("manuale") or {}).get("parti") or []) if p.get("sezioni")]
ids_b = [b["id"] for b in BLOCCHI]
ids_l = [e["id"] for e in LIB["esercizi"]]

# il percorso (dalla 3.2): 12 tappe con gli esercizi del maestro, e gli stessi esercizi raggruppati in 11 coi loro gradini
PERC = json.loads((REPO / "percorso.json").read_text(encoding="utf-8"))
TAPPE = PERC.get("tappe") or []; NT = len(TAPPE)
NEL_PERCORSO = {i for t in TAPPE for i in t["esercizi"]}
GRUPPI = [(t, g) for t in PERC.get("tipi") or [] for g in t.get("esercizi") or []]
GRUPPO_DI = {i: g["id"] for _, g in GRUPPI for x in g["gradini"] for i in x["esercizi"]}
def gradini_di(g, perc=False):
    """Come gradiniDi in nuova/js/percorso.js: i gradini con gli esercizi che si vedono (col percorso, solo quelli del percorso)."""
    G = [[i for i in x["esercizi"] if i in lib and (not perc or i in NEL_PERCORSO)] for x in g["gradini"]]
    return [x for x in G if x]
def gruppi_visibili(perc=False):
    return [(t, [g for g in t.get("esercizi") or [] if gradini_di(g, perc)]) for t in PERC.get("tipi") or [] if any(gradini_di(g, perc) for g in t.get("esercizi") or [])]
def problemi_percorso(P):
    """I controlli del percorso: tappe e gruppi richiamano solo esercizi che esistono, ogni esercizio sta in un solo gradino,
    nessun esercizio in due tappe, e ogni adattamento per chi non fa lezione trova il testo che cambia."""
    out, T = [], P.get("tappe") or []
    ids_t = [i for t in T for i in t.get("esercizi") or []]
    if [t.get("n") for t in T] != list(range(1, len(T) + 1)): out.append("tappe non numerate da 1 in ordine")
    out += [f"tappa: «{i}» non esiste" for i in ids_t if i not in lib]
    out += [f"«{i}» sta in due tappe" for i in sorted({i for i in ids_t if ids_t.count(i) > 1})]
    ids_g = [i for t in P.get("tipi") or [] for g in t.get("esercizi") or [] for x in g.get("gradini") or [] for i in x.get("esercizi") or []]
    out += [f"gradino: «{i}» non esiste" for i in ids_g if i not in lib]
    out += [f"«{i}» sta in due gradini" for i in sorted({i for i in ids_g if ids_g.count(i) > 1})]
    out += [f"«{i}» non sta in nessun gradino" for i in ids_l if i not in ids_g]
    for i, A in (P.get("adatta") or {}).items():
        for campo, vecchio, nuovo in A:
            if i not in lib or not any(vecchio in v for v in valori_in(lib[i], campo)): out.append(f"adatta «{i}»: in «{campo}» non c'è il testo da cambiare")
    return out
def valori_in(o, campo):
    """I testi di un campo dell'esercizio, anche dentro («giri.*.artista»): come campi() in nuova/js/percorso.js."""
    xs = [o]
    for k in campo.split("."):
        nx = []
        for x in xs:
            if isinstance(x, dict): nx += list(x.values()) if k == "*" else ([x[k]] if k in x else [])
            elif isinstance(x, list) and k == "*": nx += x
        xs = nx
    return [x for x in xs if isinstance(x, str)]
def seduta_attesa(n, giorno):
    """Come seduta() in nuova/js/percorso.js: per scaldare le mani un esercizio delle Dita delle tappe passate (se la tappa non
    è di Dita), gli esercizi della tappa, un ripasso dalle tappe passate; le scelte girano col giorno."""
    import datetime
    dita = {i for t in PERC["tipi"] if t["id"] == "dita" for g in t["esercizi"] for x in g["gradini"] for i in x["esercizi"]}
    g = int(datetime.datetime.fromisoformat(giorno + "T12:00:00+00:00").timestamp() // 86400)
    T = next(t for t in TAPPE if t["n"] == n); passate = [t for t in TAPPE if t["n"] < n]
    scalda = [i for t in passate for i in t["esercizi"] if i in dita]
    ripasso = [i for t in passate for i in t["esercizi"] if i not in dita]
    out = [scalda[g % len(scalda)]] if scalda and not any(i in dita for i in T["esercizi"]) else []
    return out + list(T["esercizi"]) + ([ripasso[g % len(ripasso)]] if ripasso else [])

# le foto del collaudo mostrano il quaderno in chiaro: fuori dal repository
shots = pathlib.Path(tempfile.gettempdir()) / "leggio-collaudo"; shots.mkdir(exist_ok=True)

# ---------- 1. senza browser ----------
parte("1. senza browser")
r = subprocess.run([sys.executable, "strumenti/versione.py", "--controlla"], cwd=str(APP), capture_output=True, text=True)
check(r.returncode == 0, f"versione {VERSIONE}: pagine, moduli e service worker allineati " + ("" if r.returncode == 0 else (r.stdout + r.stderr).strip()[-300:]))
# le pagine dei vecchi indirizzi portano alla nuova app e non girano in tondo; il loro service worker elenca solo file che esistono
vecchie = {"index.html": 'location.replace("nuova/" + location.hash)', "quaderno.html": 'location.replace("nuova/quaderno.html" + location.hash)', "pattern.html": 'location.replace("nuova/quaderno.html#"'}
testi_v = {f: (REPO / f).read_text(encoding="utf-8") for f in vecchie}
check(all(vecchie[f] in testi_v[f] and "location.pathname" in testi_v[f] and "senza-rete" in testi_v[f] and "<noscript>" in testi_v[f] for f in vecchie), "vecchi indirizzi: index.html, quaderno.html e pattern.html portano alla nuova app, anche senza JavaScript, e non girano in tondo")
sw_r = (REPO / "sw.js").read_text(encoding="utf-8")
m_r = re.search(r"const ASSETS = \[(.*?)\];", sw_r, re.S)
elenco_r = re.findall(r"'(\./[^']*)'", m_r.group(1)) if m_r else []
# la cache del service worker della radice: «leggio-» e la sua versione (porta-1 con la 3.0.0, porta-2 dalla 3.1.0)
m_v = re.search(r"const VERSION = '([^']+)'", (REPO / 'sw.js').read_text(encoding='utf-8'))
CACHE_R = 'leggio-' + (m_v.group(1) if m_v else '?')
check(bool(elenco_r) and all((REPO / u).is_file() for u in elenco_r) and {"./index.html", "./quaderno.html", "./pattern.html"} <= set(elenco_r), f"service worker della radice: tiene le tre pagine dei vecchi indirizzi e solo file che esistono ({len(elenco_r)})")
man = json.loads((REPO / "manifest.webmanifest").read_text(encoding="utf-8"))
check(man.get("display") == "standalone" and man.get("start_url") == "./" and man.get("scope") == "./", "manifest: l'app installata resta la stessa (standalone, parte dalla radice)")
# la sessione di oggi
check(PIANO.get("schema") == 3 and not MANCANTI and NS > 0, f"sessione «{VER}»: {NS} blocchi da suonare, ogni richiamo trova il suo esercizio {MANCANTI}")
check(len(set(ids_b)) == len(ids_b), f"sessione: ogni blocco ha un id suo {[i for i in set(ids_b) if ids_b.count(i) > 1]}")
check(len(set(ids_l)) == NL and all(e.get("titolo") and e.get("area") for e in LIB["esercizi"]), f"libreria: {NL} esercizi, ognuno con id suo, titolo e area")
check(all(any(b["id"] == v.get("id") for b in BLOCCHI) and v.get("nome") for v in VALUTA), f"«Com'è andata?»: ogni voce ({len(VALUTA)}) corrisponde a un blocco della sessione {[v.get('id') for v in VALUTA if not any(b['id'] == v.get('id') for b in BLOCCHI)]}")
# il percorso e gli esercizi raggruppati, con le loro spie
pp = problemi_percorso(PERC)
check(PERC.get("schema") == 1 and NT == 12 and len(GRUPPI) == 11 and not pp, f"percorso: {NT} tappe, {len(GRUPPI)} esercizi coi gradini; ogni esercizio della libreria in un gradino, ogni adattamento trova il suo testo {pp[:3]}")
def guasta_p(f):
    d = copy.deepcopy(PERC); f(d); return problemi_percorso(d)
check(any("non esiste" in x for x in guasta_p(lambda d: d["tappe"][0]["esercizi"].append("inesistente"))), "spia percorso: una tappa con un esercizio che non esiste viene fermata")
check(any("due tappe" in x for x in guasta_p(lambda d: d["tappe"][1]["esercizi"].append(d["tappe"][0]["esercizi"][0]))), "spia percorso: un esercizio in due tappe viene fermato")
check(any("nessun gradino" in x for x in guasta_p(lambda d: d["tipi"][0]["esercizi"][0]["gradini"][0]["esercizi"].pop(0))), "spia percorso: un esercizio fuori dai gradini viene fermato")
check(any("adatta" in x for x in guasta_p(lambda d: d.setdefault("adatta", {}).update({ids_l[0]: [["titolo", "testo che non c'è", "x"]]}))), "spia percorso: un adattamento che non trova il suo testo viene fermato")
# gli Schemi: dati, spie, calcoli
par_q = {str(s["num"]) for l in QUADERNO["lezioni"] for s in l.get("sezioni", [])} if CHIAVE else None
pr = PD.problemi(PATT, paragrafi=par_q)
check(not pr, f"Schemi: dati a posto, {len(TAV)} tavole {pr[:3]}")
def guasta(f):
    d = copy.deepcopy(PATT); f(d); return PD.problemi(d, paragrafi=par_q)
check(any("non esiste" in x for x in guasta(lambda d: d["tavole"][0].update(motore="inesistente"))), "spia Schemi: un motore che non esiste viene fermato")
check(any("voce" in x for x in guasta(lambda d: d["tavole"][0].update(tastiera="Il maestro dice così."))), "spia Schemi: «il maestro dice» viene fermato")
check(any("parola vietata" in x for x in guasta(lambda d: d["tavole"][0].update(serve="La scala è una retta"))), "spia Schemi: una parola di matematica nei testi viene fermata")
check(any("gruppo" in x for x in guasta(lambda d: d["tavole"][0].update(gruppo="nessuno"))), "spia Schemi: una tavola fuori dai gruppi viene fermata")
sp = PD.spie()
check(not sp, f"spie degli Schemi: scattano tutte sui loro errori voluti {sp[:3]}")
finto = pathlib.Path(tempfile.mkdtemp(prefix="leggio-sw-"))
for d in ("nuova", "pattern", "vendor", "icons", "tests"): shutil.copytree(REPO / d, finto / d, ignore=shutil.ignore_patterns("__pycache__"))
for f in REPO.glob("*.*"):
    if f.is_file(): shutil.copy(f, finto / f.name)
(finto / "pattern" / "motori" / (TAV[0]["motore"] + ".js")).unlink(); (finto / "vendor" / "abcjs-basic-min.js").unlink()
psw = PD.problemi(PATT, repo=finto)
check(any("aggiornerebbe" in x for x in psw) and any("non coincidono" in x for x in psw), "spia Schemi: un file in elenco per l'uso senza rete ma assente viene fermato")
shutil.rmtree(finto, ignore_errors=True)
if CHIAVE: check(any("§9.9" in x for x in guasta(lambda d: d["tavole"][0]["par"].append("9.9"))), "spia Schemi: un paragrafo che non è nel quaderno viene fermato")
rn = subprocess.run("node --test tests/pattern/*.test.js", shell=True, cwd=str(REPO), capture_output=True, text=True)
mp = re.search(r"# pass (\d+)", rn.stdout); mf = re.search(r"# fail (\d+)", rn.stdout)
check(rn.returncode == 0 and mp and int(mp.group(1)) > 0 and mf and int(mf.group(1)) == 0, f"Schemi: calcoli verificati contro i riferimenti ({mp.group(1) if mp else 0} prove, {mf.group(1) if mf else '?'} fallite)")
rd = subprocess.run([sys.executable, str(ROOT / "scale_dati.py"), "--spie"], cwd=str(REPO), capture_output=True, text=True)
check(rd.returncode == 0 and "SCALE OK" in rd.stdout and rd.stdout.count("spia:") >= 11,
      "scale: note contro music21, dita contro gli Schemi e contro la tabella a due ottave, sequenze, e le spie diventano rosse " + " | ".join(l for l in rd.stdout.splitlines() if l.startswith("ERR"))[:300] + rd.stderr[-200:])
# il quaderno: le spie dello schema 3 devono saper diventare rosse (quaderno buono = zero problemi, quaderno guastato apposta = problema)
if CHIAVE:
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
prima_q = (REPO / "quaderno.cifrato.json").read_bytes()
try: QT.cifra(QUADERNO or {}); fermato = False
except SystemExit as e: fermato = "Leggio vecchio" in str(e)
check(fermato and (REPO / "quaderno.cifrato.json").read_bytes() == prima_q, "il quaderno del Leggio vecchio non si può riscrivere")

# ---------- il browser ----------
srv, URL = servi(REPO)          # la radice del sito, come su GitHub Pages
NUOVA = URL + "nuova/"
time.sleep(1)
W, H = 390, 844                 # il telefono stretto: ciò che ci sta qui sta dappertutto
vista = lambda pg: pg.evaluate("document.body.dataset.vista")
def fino(pg, js, ms=8000, arg=None):
    """Aspetta che js diventi vero nella pagina. Ritorna False, senza fermare il collaudo, se non succede."""
    try: pg.wait_for_function(js, arg=arg, timeout=ms); return True
    except Exception: return False
def ascolta(pg):
    """Gli errori della pagina: quelli di codice e quelli scritti in console (non le risorse che una prova blocca apposta)."""
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(f"{m.text} [{(m.location or {}).get('url', '')}]") if m.type == "error" else None)
    return errs
veri = lambda errs: [e for e in errs if "favicon" not in e and "ERR_INTERNET_DISCONNECTED" not in e and "ERR_FAILED" not in e]
# Il seme: la giornata di oggi con tutti i tempi al massimo e il suono spento. «esperti»: i blocchi già fatti ieri e l'altro ieri
# (un blocco già fatto parte da solo dopo 10 secondi; uno mai fatto aspetta «Inizia»).
SEME = """([ids, esperti, cur]) => { const p = n => String(n).padStart(2, '0'), g = k => { const d = new Date(Date.now() - 4 * 3600e3 - k * 864e5); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const bpm = {}; ids.forEach(k => bpm[k] = 176);
  localStorage.setItem('leggio-v2', JSON.stringify({day: g(0), view: 'oggi', cur, bpm, snd: {note: false, clic: false}}));
  localStorage.setItem('leggio-nuova', JSON.stringify({modo: 'lezioni'}));   // il telefono di chi fa lezione: la Home propone la sessione
  if (esperti.length){
    const quando = k => new Date(Date.now() - k * 864e5).toISOString();
    localStorage.setItem('leggio-diario', JSON.stringify([1, 2].map(k => ({schema: 3, id: g(k) + '-collaudo', giorno: g(k), data: quando(k), piano: 'collaudo', blocchi_fatti: esperti, minuti: 20, secondi: 1200}))));
    localStorage.setItem('leggio-copiato-fino', quando(0.5));
  } }"""
TUTTI_GLI_ID = sorted(set(ids_l) | set(ids_b))
def semina(pg, esperti=(), cur=0):
    pg.goto(NUOVA + "app.css"); pg.evaluate(SEME, [TUTTI_GLI_ID, list(esperti), cur])
STATO = "() => JSON.parse(localStorage.getItem('leggio-v2') || '{}')"
def assestato(pg, **atteso):
    """Lo stato salvato sul telefono, dopo aver aspettato (al più 2 s) che sia quello atteso: l'app salva 120 ms dopo
    l'ultimo tocco (e subito quando la pagina si nasconde), quindi leggerlo appena dopo un tocco darebbe quello di prima."""
    fino(pg, "(a) => { const s = JSON.parse(localStorage.getItem('leggio-v2') || '{}'); return Object.entries(a).every(([k, v]) => (s[k] ?? null) === v); }", 2000, atteso)
    return pg.evaluate(STATO)
# il blocco di adesso, dalla memoria dell'app: sempre aggiornato, anche nei 120 ms prima del salvataggio
CUR_ORA = "async () => (await import('./js/stato.js')).st.S.cur"
DIARIO = "() => JSON.parse(localStorage.getItem('leggio-diario') || '[]')"
# Che cosa c'è di storto in una schermata: parole che il codice non doveva scrivere, pagina che esce di lato
STORTO = """() => { const t = document.querySelector('#schermo').innerText, out = [];
  const m = t.match(/\\b(undefined|NaN|null|Infinity|\\[object Object\\])\\b/); if (m) out.push('scritto «' + m[0] + '»');
  const d = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (d > 1) out.push('la pagina esce di lato di ' + d + ' px');
  return out; }"""

try:
    with sync_playwright() as p:
        chrome = "/usr/bin/google-chrome"
        b = p.chromium.launch(executable_path=chrome if os.path.exists(chrome) else None, args=["--autoplay-policy=no-user-gesture-required"])
        def contesto(w=W, h=H, **altro):
            o = dict(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 700 else 1, is_mobile=w < 700, has_touch=True, color_scheme="light")
            o.update(altro); return b.new_context(**o)
        senza_sw = lambda **altro: contesto(service_workers="block", **altro)

        # ---------- 2. la Home ----------
        parte("2. la Home")
        IN_APP = "async () => (await import('./js/flusso.js')).sessione().map(b => b.id)"
        GIORNO = "async () => (await import('./js/stato.js')).st.S.day"
        DOV_ERI = "() => JSON.parse(localStorage.getItem('leggio-nuova') || '{}')"
        # un telefono che non ha mai aperto il Leggio, di chi non fa lezione: il benvenuto, poi il percorso dalla prima tappa
        c2 = senza_sw(); p2 = c2.new_page(); p2.set_default_timeout(8000); e2 = ascolta(p2)
        p2.goto(NUOVA); fino(p2, "() => document.body.dataset.vista === 'benvenuto'")
        check(vista(p2) == "benvenuto" and p2.locator("[data-act=accogli]").count() == 1 and f"{NT} tappe" in p2.locator("#sx").inner_text() and not p2.evaluate(STORTO),
              "telefono nuovo: il benvenuto, con le tappe e «Inizia dalla prima tappa»")
        p2.screenshot(path=str(shots / "0-benvenuto.png"), full_page=True)
        # il modo, la prima volta: un telefono dove il Leggio è stato solo aperto (la giornata e la copia della sessione si
        # scrivono da sole) ha il benvenuto; uno dove si è suonato (il diario non è vuoto) va alle lezioni
        primo_modo = {}
        for nome_m, valori_m in (("solo aperto", {"leggio-v2": json.dumps({"view": "oggi"}), "leggio-piano-cache": json.dumps(PIANO)}),
                                 ("col diario", {"leggio-v2": json.dumps({"view": "oggi"}), "leggio-diario": json.dumps([{"schema": 3, "giorno": "2026-12-01", "blocchi_fatti": []}])})):
            cm = senza_sw(); pm = cm.new_page(); pm.set_default_timeout(8000)
            pm.goto(NUOVA + "app.css"); pm.evaluate("(v) => { for (const [k, x] of Object.entries(v)) localStorage.setItem(k, x); }", valori_m)
            pm.goto(NUOVA); fino(pm, "() => ['benvenuto', 'home'].includes(document.body.dataset.vista)")
            primo_modo[nome_m] = (vista(pm), pm.evaluate(DOV_ERI).get("modo")); cm.close()
        check(primo_modo == {"solo aperto": ("benvenuto", "percorso"), "col diario": ("home", "lezioni")}, f"la prima volta il modo viene dal telefono: solo aperto, il percorso col benvenuto; col diario, le lezioni {primo_modo}")
        p2.locator("[data-act=accogli]").click(); fino(p2, "() => document.body.dataset.vista === 'tappa'")
        d2 = p2.evaluate(DOV_ERI)
        check(p2.locator("#titolo").inner_text().strip() == TAPPE[0]["titolo"] and d2.get("modo") == "percorso" and bool(d2.get("accolto")), "dopo il benvenuto: la prima tappa, e il telefono ricorda che segue il percorso")
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=home]").click(); fino(p2, "() => document.body.dataset.vista === 'home'")
        giorno2 = p2.evaluate(GIORNO)
        check(p2.locator("#titolo").inner_text().strip() == TAPPE[0]["titolo"] and f"tappa 1 di {NT}" in p2.locator(".continua__etichetta").inner_text()
              and p2.evaluate(IN_APP) == seduta_attesa(1, giorno2) and p2.locator(".continua__adesso [data-act=inizia]").count() == 1,
              f"Home col percorso: la tappa 1, la sua seduta ({seduta_attesa(1, giorno2)}) e «Inizia»")
        voci2 = [v.strip() for v in p2.locator(".sezioni .c-barra__voce").all_inner_texts()]
        check(voci2 == ["Home", "Percorso", "Esercizi", "Altro"] and p2.locator("a[href='quaderno.html']").count() == 0, f"col percorso e senza la chiave, niente Quaderno fra le sezioni {voci2}")
        # dal Percorso si sceglie la tappa: la tappa 5, poi la 6 con «Passo alla tappa 6», poi di nuovo la 5
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=percorso]").click(); fino(p2, "() => document.body.dataset.vista === 'percorso'")
        check(p2.locator("#sx [data-act=tappa]").count() == NT and p2.locator("#sx [data-act=tappa][aria-current=step]").get_attribute("data-n") == "1", f"Percorso: {NT} tappe, segnata la prima")
        p2.locator("#sx [data-act=tappa][data-n='5']").click(); fino(p2, "() => document.body.dataset.vista === 'tappa'")
        es5 = p2.evaluate("() => [...document.querySelectorAll('#sx [data-act=lib]')].map(e => e.dataset.id)")
        check(es5 == TAPPE[4]["esercizi"] and p2.locator("[data-act=inizia]").count() == 0, f"la tappa 5 aperta dal Percorso: i suoi esercizi {es5}, senza «Inizia la seduta» finché non è quella di adesso")
        def salta(pg, n):
            """«Comincia da», «Torna a» e «Passa comunque» stanno dietro un tocco: lo apre, poi tocca il comando."""
            if pg.locator(f"details.salto:not([open]):has([data-act=vai-tappa][data-n='{n}']) > summary").count():
                pg.locator(f"details.salto:has([data-act=vai-tappa][data-n='{n}']) > summary").click(); pg.wait_for_timeout(650)
            pg.locator(f"[data-act=vai-tappa][data-n='{n}']").click(); pg.wait_for_timeout(600)
        p2.wait_for_timeout(600); salta(p2, 5)
        check(p2.evaluate(DOV_ERI).get("percorso", {}).get("tappa") == 5 and p2.locator("[data-act=inizia]").count() == 1, "«Comincia da questa tappa»: la tappa 5 diventa quella di adesso, con «Inizia la seduta»")
        conta5 = p2.locator(".conta-bene").inner_text() if p2.locator(".conta-bene").count() else ""
        check("0 sedute su 3" in conta5 and p2.locator("details.salto [data-act=vai-tappa][data-n='6']").count() == 1, f"tappa 5 appena cominciata: «{conta5}», e il passaggio alla 6 sta dietro «Passa comunque»")
        salta(p2, 6)
        t6 = p2.evaluate(DOV_ERI).get("percorso", {}).get("tappa")
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=percorso]").click(); fino(p2, "() => document.body.dataset.vista === 'percorso'")
        p2.locator("#sx [data-act=tappa][data-n='5']").click(); fino(p2, "() => document.body.dataset.vista === 'tappa'")
        p2.wait_for_timeout(600); salta(p2, 5)
        check(t6 == 6 and p2.evaluate(DOV_ERI).get("percorso", {}).get("tappa") == 5, "«Passo alla tappa 6» passa alla dopo; «Torna a questa tappa» riporta alla 5")
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=home]").click(); fino(p2, "() => document.body.dataset.vista === 'home'")
        sed5 = p2.evaluate(IN_APP); att5 = seduta_attesa(5, giorno2)
        ruoli5 = p2.evaluate("async () => (await import('./js/flusso.js')).sessione().map(b => b.ruolo || '')")
        check(sed5 == att5 and ruoli5[-1].startswith("Ripasso della tappa") and all(r == "Tappa 5" for r in ruoli5[1:-1]),
              f"la seduta della tappa 5: per scaldare le mani, gli esercizi della tappa, un ripasso ({sed5}, attesi {att5})")
        # tre sedute della tappa 5 andate «Bene» in tutto (nel diario): il passaggio alla 6 diventa un comando
        p2.goto("about:blank"); p2.goto(NUOVA + "app.css")
        p2.evaluate("([ids, n]) => { const v = {}; ids.forEach(i => v[i] = 'bene'); localStorage.setItem('leggio-diario', JSON.stringify([1, 2, 3].map(k => ({schema: 3, giorno: '2026-12-0' + k, piano: 'percorso-tappa-' + n, blocchi_fatti: ids, valutazioni: v})))); }", [TAPPE[4]["esercizi"], 5])
        p2.goto(NUOVA + "#percorso"); fino(p2, "() => document.body.dataset.vista === 'percorso'")
        p2.locator("#sx [data-act=tappa][data-n='5']").click(); fino(p2, "() => document.body.dataset.vista === 'tappa'")
        pronta5 = p2.locator(".passa > [data-act=vai-tappa][data-n='6']").count() == 1 and "puoi passare" in p2.locator(".conta-bene").inner_text()
        check(pronta5, "dopo tre sedute tutte «Bene» la tappa 5 dice che si può passare, e «Passo alla tappa 6» è un comando")
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=home]").click(); fino(p2, "() => document.body.dataset.vista === 'home'")
        p2.locator(".continua__adesso [data-act=oggi]").click(); fino(p2, "() => document.body.dataset.vista === 'oggi'")
        check(p2.locator("#sx [data-act=open]").count() == len(att5) and p2.locator(".c-voce__ruolo").count() == len(att5), f"i blocchi di oggi col percorso: {len(att5)}, ognuno col suo ruolo")
        # gli esercizi per chi segue il percorso: solo quelli del percorso, e adattati (senza gli avvisi per la lezione)
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=esercizi]").click(); fino(p2, "() => document.body.dataset.vista === 'esercizi'")
        g2 = p2.evaluate("() => [...document.querySelectorAll('#sx [data-act=gruppo]')].map(e => e.dataset.id)")
        check(g2 == [g["id"] for _, gs in gruppi_visibili(True) for g in gs], f"Esercizi col percorso: {len(g2)} esercizi, solo quelli del percorso")
        # ogni testo di ogni esercizio del percorso, anche dentro i giri e le figure: niente lezioni, maestro, paragrafi, PDF, compiti
        adattati = p2.evaluate("""async (ids) => { const P = await import('./js/percorso.js'), out = [], RX = /maestr|lezion|§|PDF|compit|assegnat/i;
          const giro = (o, dove) => { if (typeof o === 'string'){ if (RX.test(o)) out.push(dove + ': «' + o.slice(0, 60) + '»'); }
            else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) giro(v, dove + '.' + k); };
          for (const id of ids){ const e = P.esercizio(id); if (!e){ out.push(id + ': non si apre'); continue; } if (e.avviso) out.push(id + ': ha ancora l’avviso'); giro(e, id); }
          return out; }""", sorted(NEL_PERCORSO))
        check(not adattati, f"col percorso nessun testo degli esercizi parla di lezioni, del maestro, di paragrafi o di PDF ({len(NEL_PERCORSO)} esercizi, {len(PERC.get('adatta') or {})} adattati) {adattati[:3]}")
        # la scelta in Altro: con le lezioni la Home propone la sessione preparata dopo la lezione
        p2.wait_for_timeout(600); p2.locator(".c-barra [data-act=altro]").click(); fino(p2, "() => document.body.dataset.vista === 'altro'")
        su2 = p2.locator("[data-act=modo][data-v=percorso][aria-pressed=true]").count()
        su2 = su2 and p2.locator("details.scelta-modo-dett:not([open])").count() == 1   # dietro un tocco: con le lezioni compaiono le domande per il maestro
        p2.locator("details.scelta-modo-dett > summary").click(); p2.wait_for_timeout(650)
        p2.locator("[data-act=modo][data-v=lezioni]").click(); p2.wait_for_timeout(600)
        p2.locator(".c-barra [data-act=home]").click(); fino(p2, "() => document.body.dataset.vista === 'home'")
        check(su2 == 1 and p2.evaluate(DOV_ERI).get("modo") == "lezioni" and p2.locator("#titolo").inner_text().strip() == (PIANO.get("lezione") or "La sessione di oggi"),
              "Altro: la scelta fra percorso e lezioni sta dietro un tocco; con le lezioni la Home propone la sessione della lezione")
        check(not veri(e2), f"telefono nuovo: nessun errore in console {veri(e2)[:3]}")
        c2.close()

        # il telefono di chi fa lezione (ha già i suoi dati): la Home propone la sessione preparata dopo l'ultima lezione
        ctx = contesto(permissions=["clipboard-read", "clipboard-write"])
        pg = ctx.new_page(); pg.set_default_timeout(8000)
        pg.add_init_script("window.print = () => { window.__stampe = (window.__stampe || 0) + 1; }")
        errs = ascolta(pg)
        semina(pg); pg.goto(NUOVA); fino(pg, "() => document.body.dataset.vista === 'home' && !!document.querySelector('.continua__adesso [data-act=inizia]')")
        check(pg.locator("#titolo").inner_text().strip() == (PIANO.get("lezione") or "La sessione di oggi") and pg.evaluate(DOV_ERI).get("modo") == "lezioni", f"Home con le lezioni: in cima la lezione, «{PIANO.get('lezione')}»")
        rias = pg.locator("#riassunto").inner_text()
        check(rias.startswith(f"{NS} blocchi · " if NS != 1 else "1 blocco · ") and "minut" in rias, f"Home: sotto il titolo quanti blocchi e quanti minuti («{rias.strip()}»)")
        check(pg.locator(".continua__adesso [data-act=inizia]").count() == 1 and SESSIONE[0]["titolo"] in pg.locator(".continua__adesso").inner_text(), "Home: in mano il primo blocco, con «Inizia»")
        check(pg.locator("[data-act=lezione]").count() == (1 if LEZIONE or PIANO.get("messaggio") else 0), "Home: fra le sezioni «Per la lezione» c'è quando ci sono domande o un messaggio")
        voci = [v.strip() for v in pg.locator(".sezioni .c-barra__voce").all_inner_texts()]
        check(voci == ["Home", "Esercizi", "Quaderno", "Altro"] and pg.locator(".sezioni [aria-current='page']").inner_text().strip() == "Home", f"sezioni in basso, con le lezioni: Home, Esercizi, Quaderno, Altro; attiva «Home» {voci}")
        sto = pg.evaluate(STORTO); check(not sto, f"Home: niente di storto sullo schermo {sto}")
        pg.screenshot(path=str(shots / "1-home.png"), full_page=True)
        pg.locator(".continua__adesso [data-act=oggi]").click(); fino(pg, "() => document.body.dataset.vista === 'oggi'")
        righe = pg.evaluate("() => [...document.querySelectorAll('#sx [data-act=open]')].map(e => [+e.dataset.i, e.textContent])")
        attese = [BLOCCHI.index(x) for x in SESSIONE]
        check(sorted(i for i, _ in righe) == attese and all(BLOCCHI[i]["titolo"] in t for i, t in righe) and pg.locator(".oggi-attacco [data-act=inizia]").count() == 1,
              f"I blocchi di oggi: {len(righe)} blocchi, quelli della sessione (attesi {NS}), ognuno col suo titolo, e «Inizia»")
        sto = pg.evaluate(STORTO); check(not sto, f"I blocchi di oggi: niente di storto sullo schermo {sto}")
        pg.wait_for_timeout(600); pg.locator("[data-act=home]").first.click(); fino(pg, "() => document.body.dataset.vista === 'home'")
        pg.wait_for_timeout(600); pg.locator(".c-barra [data-act=altro]").click(); fino(pg, "() => document.body.dataset.vista === 'altro'")
        colofone = pg.locator(".colofone").inner_text() if pg.locator(".colofone").count() else ""
        check(f"versione {VERSIONE}" in colofone and f"sessione {VER}" in colofone and pg.locator(".colofone svg.segno-pf .pf-f").count() == 1 and pg.locator(".colofone svg.marchio[aria-label=Leggio]").count() == 1,
              f"Altro: in fondo il segno «pf», il nome e le versioni dell'app ({VERSIONE}) e della sessione ({VER})")
        check(pg.locator("dl.sezioni-spiega:not(.segni-spiega) dt").count() == 5 and pg.locator("dl.segni-spiega dt").count() >= 5, "Altro: «Come funziona il Leggio» spiega le sezioni (Home, Percorso, Al piano, Esercizi, Quaderno) e i segni dell'Edizione")
        check(pg.locator(".scelta-tema [data-act=tema]").count() == 4 and pg.locator(".scelta-tema [aria-pressed=true]").get_attribute("data-valore") == "auto", "Altro: il tema si sceglie qui (quattro, di norma Automatico)")
        check(pg.locator("[data-act=modo]").count() == 2 and pg.locator("[data-act=modo][data-v=lezioni][aria-pressed=true]").count() == 1, "Altro: «La Home propone» le lezioni, per chi ha già i suoi dati")
        pg.locator(".c-barra [data-act=home]").first.click(); fino(pg, "() => document.body.dataset.vista === 'home'")
        # la sessione che l'app suona è quella dei dati
        in_app = pg.evaluate("async () => { const F = await import('./js/flusso.js'), B = await import('./js/blocchi.js'); return {s: F.sessione().map(b => b.id), l: (F.lezione() || {}).id || null, t: B.blocks().map(b => B.hasBeat(b))}; }")
        check(in_app["s"] == [x["id"] for x in SESSIONE] and in_app["l"] == (LEZIONE or {}).get("id") and in_app["t"] == [a_tempo(x) for x in BLOCCHI], f"la sessione che l'app suona è quella dei dati ({len(in_app['s'])} blocchi; a tempo {sum(in_app['t'])})")
        # i due service worker: quello dell'app e quello della radice, che tiene le pagine dei vecchi indirizzi
        fino(pg, "() => navigator.serviceWorker.getRegistrations().then(r => r.length >= 2 && r.every(x => x.active))", 20000)
        reg = pg.evaluate("() => navigator.serviceWorker.getRegistrations().then(r => r.map(x => new URL(x.scope).pathname).sort())")
        check(reg == ["/", "/nuova/"], f"service worker: registrati quello dell'app e quello della radice {reg}")

        # ---------- 3. Esercizi ----------
        parte("3. Esercizi")
        pg.locator(".sezioni [data-act=esercizi]").click(); fino(pg, "() => document.body.dataset.vista === 'esercizi'")
        voci = pg.evaluate("() => [...document.querySelectorAll('#sx section.area')].map(s => [s.querySelector('h2 span').textContent, [...s.querySelectorAll('[data-act=gruppo]')].map(e => e.dataset.id)])")
        GV = gruppi_visibili(False); NG = sum(len(gs) for _, gs in GV)
        check(voci == [[t["nome"], [g["id"] for g in gs]] for t, gs in GV], f"Esercizi: {sum(len(v) for _, v in voci)} esercizi (attesi {NG}) in {len(voci)} tipi, nell'ordine del percorso")
        check(f"{NG} esercizi in {len(GV)} tipi" in pg.locator("#sx .frontespizio").inner_text(), "Esercizi: sotto il titolo quanti esercizi e quanti tipi")
        # ogni esercizio raggruppato: i suoi gradini, con gli esercizi della libreria in ordine; tutti insieme, la libreria intera
        guai_g, visti_g = [], []
        for _, gs in GV:
            for g in gs:
                pg.wait_for_timeout(600); pg.locator(f"#sx [data-act=gruppo][data-id='{g['id']}']").click(); fino(pg, "() => document.body.dataset.vista === 'gruppo'")
                letti_g = pg.evaluate("() => [...document.querySelectorAll('#sx li.gradino')].map(li => [...li.querySelectorAll('[data-act=lib]')].map(e => e.dataset.id))")
                if letti_g != gradini_di(g): guai_g.append(f"{g['id']}: {letti_g}")
                visti_g += [i for x in letti_g for i in x]
                guai_g += [f"{g['id']}: {x}" for x in pg.evaluate(STORTO)]
                pg.wait_for_timeout(600); pg.locator("[data-act=esercizi]").first.click(); fino(pg, "() => document.body.dataset.vista === 'esercizi'")
        check(not guai_g and sorted(visti_g) == sorted(ids_l), f"Esercizi: ognuno degli {NG} ha i suoi gradini, e dai gradini si arriva a tutti i {NL} esercizi della libreria, una volta sola {guai_g[:3]}")
        sto = pg.evaluate(STORTO); check(not sto, f"Esercizi: niente di storto sullo schermo {sto}")
        pg.screenshot(path=str(shots / "2-esercizi.png"), full_page=True)
        # figure e accordi di ogni esercizio, letti dal codice dell'app: ogni fase ha una figura che si disegna, ogni giro i suoi accordi
        letti = pg.evaluate("""async () => {
          const B = await import('./js/blocchi.js'), { st } = await import('./js/stato.js'), out = [];
          const prova = (b, chi) => { const pr = [];
            try {
              if (B.isGiro(b)) for (const g of b.giri){ const n = B.chordsOf(g).length, N = (g.accordi || []).length; if (!N || n !== N) pr.push(`giro «${g.titolo || g.id}»: ${n} accordi letti su ${N}`); }
              if (B.isFig(b)) for (const f of B.fasiOf(b)){ const F = B.buildFig(B.figSpecOf(b, f.variante), f.mano || 'r'), note = F.groups.flatMap(G => G.steps.flat());
                if (!F.hands.length || !note.length || note.some(n => !n || !Number.isFinite(n.m))) pr.push(`fase «${f.nome || ''}»: la figura non si legge`); }
              for (const f of B.fasiOf(b)) if (B.isGiro(b) && f.giro && !b.giri.some(g => g.id === f.giro)) pr.push(`fase «${f.nome || ''}»: richiama il giro «${f.giro}», che non c'è`);
            } catch (e) { pr.push(String(e)); }
            if (pr.length) out.push(chi + ': ' + pr.join('; ')); };
          for (const e of st.LIB.esercizi) prova(Object.assign(JSON.parse(JSON.stringify(e)), {id: 'lib:' + e.id, _lib: e.id}), e.id);
          for (const b of st.PLAN.blocchi) prova(b, 'sessione, ' + b.id);
          return out; }""")
        check(not letti, f"ogni esercizio e ogni blocco: le figure di tutte le fasi e gli accordi di tutti i giri si leggono {letti[:3]}")

        # Chi suona: come si porta in fondo ciò che è aperto. I blocchi a tempo: «Inizia», poi al leggio un tocco per la pausa, lì si
        # sceglie l'ultima fase e si riprende; i blocchi da leggere si chiudono con «Fatto». Fra due tocchi nello stesso punto passa
        # più di mezzo secondo: l'app, apposta, non ascolta il secondo tocco di un doppio tocco.
        def ultima_fase(pg):
            n = pg.locator("#fasi [data-act=phase]").count()
            if n > 1 and pg.locator("#fasi [data-act=phase][aria-current=step]").get_attribute("data-i") != str(n - 1):
                if pg.locator("details#fasi:not([open]) > summary").count():   # in pausa le fasi stanno dietro un tocco
                    pg.locator("details#fasi > summary").click(); pg.wait_for_timeout(650)
                pg.locator(f"#fasi [data-act=phase][data-i='{n - 1}']").click(); pg.wait_for_timeout(600)
        def fase_da(pg, i):
            """Prima del blocco sceglie la fase da cui partire: oltre tre fasi la scelta sta dietro la riga «Parti da …».
            Dopo il tocco che apre la riga si aspetta più di mezzo secondo: un altro comando toccato prima, nello stesso punto,
            l'app lo prende per il secondo tocco di un doppio tocco e non lo esegue (app.js, DOPPIO_MS)."""
            if pg.locator("details.scelta-fasi:not([open]) > summary").count():
                pg.locator("details.scelta-fasi > summary").click(); pg.wait_for_timeout(650)
            pg.locator(f".fasi-scelta [data-act=phase][data-i='{i}']").click(); pg.wait_for_timeout(600)
        def esercizio_fino_a_fatto(pg, note):
            passi, pausato, t0 = 0, False, time.time()
            while passi < 900 and time.time() - t0 < 300:
                passi += 1; v = vista(pg)
                if v == "prima":
                    if pg.locator(".fatto-prima").count(): return "fatto"
                    if pg.locator("#parte-n").count(): pg.locator("[data-act=inizia-ora]").click()
                    else: pg.locator("#sx .piede [data-act=inizia]").click()
                    pg.wait_for_timeout(600)
                elif v == "leggio":
                    if not pausato:
                        pg.wait_for_timeout(700); note += [f"al leggio: {x}" for x in pg.evaluate(STORTO)]
                        if not pg.evaluate("() => !!document.querySelector('#fase').textContent.trim() && (document.querySelectorAll('svg.kb-grande .kb-segno').length > 0 || !!document.querySelector('#sigla'))"): note.append("al leggio manca la fase o ciò che si suona")
                        pg.mouse.click(W // 2, H // 2); pausato = True
                    pg.wait_for_timeout(300)
                elif v == "pausa":
                    pg.wait_for_timeout(300); note += [f"in pausa: {x}" for x in pg.evaluate(STORTO)]
                    ultima_fase(pg)
                    pg.locator("[data-act=riprendi-blocco]").click(); pg.wait_for_timeout(600)
                elif v == "mano":
                    if pg.locator(".c-fatto").count(): return "fatto"
                    pg.locator("#sx .piede [data-act=fatto]").click(); pg.wait_for_timeout(600)
                else: return f"vista inattesa «{v}»"
            return "non arriva alla fine"

        c3 = senza_sw(); p3 = c3.new_page(); p3.set_default_timeout(8000); e3 = ascolta(p3)
        semina(p3); p3.goto(NUOVA + "#esercizi"); fino(p3, "() => document.querySelectorAll('#sx [data-act=gruppo]').length > 0")
        def apri_esercizio(pg, eid):
            """Da Esercizi: l'esercizio raggruppato che lo contiene, poi il suo gradino (da aperto il gradino sta a destra)."""
            if pg.locator(f"[data-act=lib][data-id='{eid}']").count() == 0:
                pg.goto(NUOVA + "#esercizi"); fino(pg, "() => document.body.dataset.vista === 'esercizi' && document.querySelectorAll('#sx [data-act=gruppo]').length > 0")
                pg.wait_for_timeout(600); pg.locator(f"#sx [data-act=gruppo][data-id='{GRUPPO_DI[eid]}']").click()
                fino(pg, "(id) => !!document.querySelector(`[data-act=lib][data-id='${id}']`)", 8000, eid)
                pg.wait_for_timeout(600)   # il prossimo tocco può cadere dove stava la voce dell'elenco: l'app lo prenderebbe per un doppio tocco
            pg.locator(f"[data-act=lib][data-id='{eid}']").first.click()
            fino(pg, "() => ['prima', 'mano', 'pausa'].includes(document.body.dataset.vista)")
            pg.wait_for_timeout(600)
            return vista(pg)
        def torna_a_esercizi(pg):
            """Dall'esercizio aperto si torna al suo esercizio raggruppato («‹ Esercizi»), dentro Esercizi."""
            pg.wait_for_timeout(600)
            if pg.locator("[data-act=torna]").count(): pg.locator("[data-act=torna]").first.click()
            return fino(pg, "() => ['gruppo', 'esercizi'].includes(document.body.dataset.vista)")
        # alcuni contenuti, dove i dati li hanno: il basso, le sigle con i diesis, il metronomo, la scelta della scala, il quiz
        if "basso" in lib and ha_giro(lib["basso"]):
            apri_esercizio(p3, "basso")
            check(p3.locator(".kb-tavola .kb-mano:has(.mano-et.l) .kb-segno.l").count() == 3, "basso: la sinistra parte con tre note")
            fd = [i for i, f in enumerate(lib["basso"]["fasi"]) if any("/" in a for g in lib["basso"]["giri"] if g["id"] == f.get("giro") for a in g["accordi"])]
            if fd:
                fase_da(p3, fd[0])
                p3.locator("#sx .piede [data-act=inizia]").click(); p3.wait_for_timeout(600); p3.locator("[data-act=inizia-ora]").click()
                visto, t0 = "", time.time()
                while time.time() - t0 < 20 and vista(p3) in ("prima", "leggio"):
                    t = p3.evaluate("() => (document.querySelector('#accordo-nome') || {}).textContent || ''")
                    if t.startswith("solo il basso"): visto = t; break
                    p3.wait_for_timeout(80)
                check(visto.startswith("solo il basso: "), f"discesa: sull'accordo col basso che scende la destra tiene e lo schermo lo dice («{visto}»)")
                if vista(p3) == "leggio": p3.mouse.click(W // 2, H // 2); fino(p3, "() => document.body.dataset.vista === 'pausa'")
            torna_a_esercizi(p3)
        diesis = p3.evaluate("""async () => { const B = await import('./js/blocchi.js'), { st } = await import('./js/stato.js'), out = [];
          for (const e of st.LIB.esercizi) for (const g of (e.giri || [])) (g.accordi || []).forEach((a, i) => { if (/^[A-G]#m(?::\\d+)?$/.test(a)){ const c = B.chordsOf(g)[i]; out.push([a, c ? c.nome : '']); } });
          return out; }""")
        NOMI = {"C": "do", "D": "re", "E": "mi", "F": "fa", "G": "sol", "A": "la", "B": "si"}
        check(all(nome == f"{NOMI[a[0]]}♯ minore" for a, nome in diesis), f"accordi con il diesis: la sigla si legge col suo nome (F#m è fa♯ minore) {[(a, n) for a, n in diesis if n != NOMI[a[0]] + '♯ minore'][:3] or len(diesis)}")
        EM = next((e for e in LIB["esercizi"] if col_metronomo(e) and e.get("passi")), None)
        if EM:
            apri_esercizio(p3, EM["id"]); passi_m = [str(int(x)) for x in EM["passi"]]
            check(p3.locator("#mplay").count() == 1 and p3.locator("#passi button").all_text_contents() == passi_m, f"metronomo di un blocco da leggere ({EM['id']}): le velocità da raggiungere {passi_m}")
            p3.locator(f"#passi button[data-v='{passi_m[-1]}']").click(); p3.wait_for_timeout(300)
            check(p3.locator("#bpmv").inner_text() == passi_m[-1] and p3.locator("#passi button[aria-pressed='true']").inner_text() == passi_m[-1], "metronomo: il passo scelto diventa la velocità")
            p3.locator("#mplay").click()
            parte_m = fino(p3, "() => document.querySelector('#mplay').getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#mbeats i.acceso').length === 1", 4000)
            check(parte_m, "metronomo: parte e segna il battito")
            p3.wait_for_timeout(600); p3.locator("#mplay").click(); p3.wait_for_timeout(1000)
            check(p3.locator("#mplay").get_attribute("aria-pressed") == "false" and p3.locator("#mbeats i.acceso").count() == 0, "metronomo: si ferma")
            p3.evaluate("([k]) => { const S = JSON.parse(localStorage.getItem('leggio-v2')); S.bpm[k] = 176; localStorage.setItem('leggio-v2', JSON.stringify(S)); }", [EM["id"]])
            torna_a_esercizi(p3)
        ES = next((e for e in LIB["esercizi"] if tipo_w(e) == "scale" and e["widget"].get("dita")), None)
        if ES:
            apri_esercizio(p3, ES["id"]); toniche = list(ES["widget"]["dita"])
            p3.evaluate("document.querySelectorAll('details.scelta-scala').forEach(d => d.open = true)")
            check(p3.locator("[data-act=scton]").count() == len(toniche) and p3.locator("[data-act=scott]").count() == 2, f"scale: {len(toniche)} scale fra cui scegliere, su una o due ottave")
            if "Eb" in toniche:
                p3.locator("[data-act=scton][data-v=Eb]").click(); p3.wait_for_timeout(600)
                p3.evaluate("document.querySelectorAll('details.scelta-scala').forEach(d => d.open = true)")
                p3.locator("[data-act=scott][data-v='1']").click(); p3.wait_for_timeout(600)
                info = p3.locator(".scelta-scala").first.inner_text()
                check("mi♭ maggiore" in info and "3 bemolle: si♭ mi♭ la♭" in info, "scale: mi♭ maggiore, tre bemolle nell'ordine giusto")
                nomi = p3.evaluate("() => [...document.querySelectorAll('.kb-tavola svg text.kb-nome')].map(x => x.textContent)")
                check("mi♭" in nomi and not any("♯" in x for x in nomi), f"scale: i tasti neri hanno il nome della tonalità (mi♭, non re♯) {nomi}")
                p3.wait_for_timeout(300)
                check(p3.evaluate(STATO)["scala"].get(ES["id"]) == {"ton": "Eb", "ott": 1}, "scale: la scelta resta salvata sul telefono")
                p3.reload(); fino(p3, "() => document.querySelectorAll('[data-act=scton]').length > 0")
                check(p3.locator("[data-act=scton][aria-pressed=true]").first.get_attribute("data-v") == "Eb" and p3.locator("[data-act=scott][aria-pressed=true]").first.get_attribute("data-v") == "1", "scale: riaprendo l'app ritrovi la scala e le ottave scelte")
            torna_a_esercizi(p3)
        EQ = next((e for e in LIB["esercizi"] if tipo_w(e) == "gradi"), None)
        if EQ:
            apri_esercizio(p3, EQ["id"])
            p3.locator("[data-act=mostra]").click(); p3.wait_for_timeout(300)
            check(p3.locator("[data-act=quiz]").count() == 2, f"quiz dei gradi ({EQ['id']}): «Mostra» scopre la risposta e chiede com'è andata")
            p3.locator("[data-act=gview][data-v=tab]").click(); p3.wait_for_timeout(600)
            check(p3.locator(".tabella tr, .tabella li, .tabella [data-act=tri]").count() >= 7, "quiz dei gradi: la tabella mostra i sette gradi")
            p3.locator("[data-act=gview][data-v=quiz]").click(); torna_a_esercizi(p3)
        # il doppio tocco su «Fatto» non fa due cose: il secondo tocco cadrebbe su «‹ Esercizi», che compare nello stesso punto
        ET = next((e for e in LIB["esercizi"] if solo_testo(e)), None)
        if ET:
            apri_esercizio(p3, ET["id"]); p3.wait_for_timeout(600)
            p3.locator("#sx .piede [data-act=fatto]").dblclick(); p3.wait_for_timeout(500)
            check(vista(p3) == "mano" and p3.locator(".c-fatto").count() == 1, "doppio tocco su «Fatto»: segna l'esercizio e resta lì")
            torna_a_esercizi(p3)
        check(not veri(e3), f"contenuti degli esercizi: nessun errore in console {veri(e3)[:3]}")
        c3.close()

        # ogni esercizio, uno per uno: si apre, si suona fino a «Fatto», si torna all'elenco; la sessione di oggi resta dov'era
        c3 = senza_sw(); p3 = c3.new_page(); p3.set_default_timeout(8000); e3 = ascolta(p3)
        CUR = min(2, len(BLOCCHI) - 1)
        semina(p3, cur=CUR); p3.goto(NUOVA + "#esercizi"); fino(p3, "() => document.querySelectorAll('#sx [data-act=gruppo]').length > 0")
        schemi_di = p3.evaluate("async () => { const SC = await import('./js/schemi.js'), { st } = await import('./js/stato.js'); await SC.carica(); return Object.fromEntries(st.LIB.esercizi.map(e => [e.id, SC.schemiDiEsercizio(e).map(x => x.tavola.id)])); }")
        guai, schema_provato = [], False
        ES_PROVA = scorcia(LIB["esercizi"], 4)
        for k, e in enumerate(ES_PROVA):
            eid, note = e["id"], []
            v0 = apri_esercizio(p3, eid)
            if v0 != ("prima" if a_tempo(e) else "mano"): note.append(f"si apre su «{v0}»")
            if p3.evaluate(STATO).get("lib") != eid: note.append("l'app non segna quale esercizio è aperto")
            if e["titolo"] not in p3.locator("#sx").inner_text(): note.append("manca il titolo")
            note += p3.evaluate(STORTO)
            if a_tempo(e) and p3.locator(".kb-tavola svg.kb-grande .kb-segno").count() == 0: note.append("prima del blocco manca da dove parte la mano")
            fino(p3, "(n) => document.querySelectorAll('.schemi-esercizio details.schema').length === n", 3000, len(schemi_di[eid]))
            if p3.evaluate("() => [...document.querySelectorAll('.schemi-esercizio details.schema')].map(d => d.dataset.tavola)") != schemi_di[eid]: note.append("non ha i suoi Schemi")
            if str(e.get("avviso", "")).lower().lstrip().startswith("soluzion") and p3.locator("details.soluzioni:not([open])").count() != 1: note.append("le soluzioni non sono chiuse dietro «Soluzioni»")
            if schemi_di[eid] and not schema_provato and not a_tempo(e):   # uno schema dentro un esercizio si apre e si disegna
                p3.locator(".schemi-esercizio details.schema > summary").first.click()
                schema_provato = fino(p3, "() => { const d = document.querySelector('.schemi-esercizio details.schema[open]'); return !!d && d.querySelectorAll('.pt-graf svg').length > 0 && !/Apro lo schema/.test(d.querySelector('.pt-lettura').textContent); }", 15000)
                check(schema_provato, f"Schemi negli esercizi: in «{e['titolo']}» lo schema si apre e si disegna")
                p3.locator(".schemi-esercizio details.schema > summary").first.click(); p3.wait_for_timeout(650)
            esito = esercizio_fino_a_fatto(p3, note)
            if esito != "fatto": note.append(esito); p3.screenshot(path=str(shots / f"esercizio-{eid}.png"), full_page=True)
            if vista(p3) == "leggio": p3.mouse.click(W // 2, H // 2); p3.wait_for_timeout(600)
            if not torna_a_esercizi(p3): note.append("da lì non si torna a Esercizi")
            st3 = assestato(p3, lib=None, cur=CUR, view="esercizi")
            if st3.get("lib") is not None or st3.get("cur") != CUR or st3.get("view") != "esercizi": note.append(f"dopo, la sessione non è dov'era (lib={st3.get('lib')}, cur={st3.get('cur')}, view={st3.get('view')})")
            if note: guai.append(f"{eid}: " + "; ".join(note[:4]))
            if k % 5 == 4: print(f"   … {k + 1} esercizi su {NL} ({int(time.time() - T0)} s)", flush=True)
        check(not guai, f"Esercizi: ognuno dei {len(ES_PROVA)} si apre, si suona fino a «Fatto» e riporta all'elenco {guai[:4]}")
        check(sum(1 for v in schemi_di.values() if v) > 0, f"Schemi negli esercizi: {sum(1 for v in schemi_di.values() if v)} esercizi su {NL} hanno il loro schema")
        d3 = p3.evaluate(DIARIO); libero = d3[0].get("libero", []) if d3 else []
        check(len(d3) == 1 and sorted(libero) == sorted(e["id"] for e in ES_PROVA) and not d3[0].get("blocchi_fatti"), f"diario: una voce sola, con tutti gli esercizi ripresi da Esercizi ({len(libero)} su {len(ES_PROVA)}) e nessun blocco della sessione")
        # il gradino di adesso: il primo con un esercizio mai fatto (qui: mai fatto = non ripreso sopra)
        g_ad = next((g for _, g in GRUPPI if len(gradini_di(g)) > 1 and any(i in [e["id"] for e in ES_PROVA] for x in gradini_di(g) for i in x)), None)
        if g_ad:
            fatti3 = {e["id"] for e in ES_PROVA}
            k_att = next((k for k, x in enumerate(gradini_di(g_ad)) if any(i not in fatti3 for i in x)), None)
            p3.goto(NUOVA + "#esercizi"); fino(p3, "() => document.querySelectorAll('#sx [data-act=gruppo]').length > 0")
            p3.wait_for_timeout(600); p3.locator(f"#sx [data-act=gruppo][data-id='{g_ad['id']}']").click(); fino(p3, "() => document.body.dataset.vista === 'gruppo'")
            k_app = p3.evaluate("() => [...document.querySelectorAll('#sx li.gradino')].findIndex(li => li.getAttribute('aria-current') === 'step')")
            check(k_app == (-1 if k_att is None else k_att), f"«{g_ad['titolo']}»: segnato il gradino di adesso, il primo con un esercizio mai fatto ({k_app}, atteso {k_att})")
        # riaperta dentro un esercizio, l'app torna lì; l'indirizzo #esercizi riporta all'elenco
        apri_esercizio(p3, ids_l[0]); p3.wait_for_timeout(400); p3.reload(); fino(p3, "() => !!document.querySelector('.c-ripresa')")
        check(p3.evaluate(STATO).get("lib") == ids_l[0] and "Eri qui" in (p3.locator(".c-ripresa").first.inner_text() if p3.locator(".c-ripresa").count() else ""), "riaperta dentro un esercizio, l'app torna lì e lo dice («Eri qui»)")
        p3.goto(NUOVA + "#esercizi"); fino(p3, "() => document.body.dataset.vista === 'esercizi'")
        st3 = assestato(p3, lib=None, cur=CUR, view="esercizi")
        check(vista(p3) == "esercizi" and st3.get("lib") is None and st3.get("cur") == CUR and "#" not in p3.url, "l'indirizzo #esercizi apre l'elenco, con la sessione al suo posto")
        check(not veri(e3), f"Esercizi: nessun errore in console {veri(e3)[:3]}")
        c3.close()

        # ---------- 4. la sessione intera ----------
        parte("4. la sessione intera")
        c4 = senza_sw(permissions=["clipboard-read", "clipboard-write"]); p4 = c4.new_page(); p4.set_default_timeout(8000); e4 = ascolta(p4)
        tempo_s = [x for x in SESSIONE if a_tempo(x)]
        NUOVO = tempo_s[-1]["id"] if len(tempo_s) >= 3 else None     # un blocco mai fatto: aspetta «Inizia»; gli altri, già fatti ieri, partono da soli
        semina(p4, esperti=[x["id"] for x in SESSIONE if x["id"] != NUOVO], cur=BLOCCHI.index(SESSIONE[0]))
        p4.goto(NUOVA); fino(p4, "() => !!document.querySelector('.continua__adesso [data-act=inizia]')")
        # le sessioni dei giorni prima non ancora copiate: prima di suonare, fra le sezioni della Home il rimando «Diario» porta alla Fine,
        # dove «Copia per Claude» le copia; copiate, il rimando sparisce
        n_vecchie = len(p4.evaluate(DIARIO))
        p4.evaluate("() => localStorage.removeItem('leggio-copiato-fino')"); p4.reload(); fino(p4, "() => !!document.querySelector('.continua__adesso [data-act=inizia]')")
        RIM_DIARIO = "#sx button.riga-apri[data-act=fine]"
        t_rim = " ".join(p4.locator(RIM_DIARIO).first.inner_text().split()) if p4.locator(RIM_DIARIO).count() else ""
        copia_v, dopo_rim = "", None
        if t_rim:
            p4.locator(RIM_DIARIO).first.click(); fino(p4, "() => document.body.dataset.vista === 'fine'")
            p4.wait_for_timeout(600); p4.locator("#perclaude").click(); p4.wait_for_timeout(800)
            copia_v = p4.evaluate("navigator.clipboard.readText()")
            p4.wait_for_timeout(600); p4.locator("#sx .piede [data-act=home]").click(); fino(p4, "() => document.body.dataset.vista === 'home'")
            dopo_rim = p4.locator(RIM_DIARIO).count()
        check(t_rim == f"Diario {n_vecchie} sessioni da copiare per Claude" and copia_v.startswith(f"Leggio del piano, {n_vecchie} sessioni da registrare:") and len(copia_v.split("\n")) == n_vecchie + 1 and dopo_rim == 0,
              f"Home, prima di suonare: «Diario» ricorda le {n_vecchie} sessioni da copiare, porta a «Copia per Claude» e dopo la copia sparisce («{t_rim}», {len(copia_v.splitlines())} righe, dopo: {dopo_rim})")
        p4.wait_for_timeout(600); p4.locator(".continua__adesso [data-act=inizia]").click(); p4.wait_for_timeout(600)
        ACCESO = "() => [...document.querySelectorAll('.kb-segno.ora')].map(c => c.getAttribute('cx')).join() + '|' + [...document.querySelectorAll('#battiti .battito')].findIndex(g => g.dataset.stato === 'adesso') + '|' + ((document.querySelector('#sigla') || {}).textContent || '')"
        visti, note, passi, t0 = set(), [], 0, time.time()
        da_solo = ha_aspettato = avanza = eri_qui = diag_nuovo = None
        primo = BLOCCHI.index(SESSIONE[0])
        while passi < 2000 and time.time() - t0 < 900:
            passi += 1; v = vista(p4)
            if v in ("fine", "home", "oggi"): break
            c = p4.evaluate(CUR_ORA); bl = BLOCCHI[c]; nuovo_qui = (c, v) not in visti; visti.add((c, v))
            if nuovo_qui and v != "leggio": note += [f"{bl['id']}, {v}: {x}" for x in p4.evaluate(STORTO)]
            if v == "prima":
                conto = p4.locator("#parte-n").count() > 0
                if nuovo_qui and bl["id"] == NUOVO:
                    ha_aspettato = not conto
                    if conto: diag_nuovo = p4.evaluate("async (id) => { const F = await import('./js/flusso.js'), B = await import('./js/blocchi.js'); const b = B.blocks().find(x => x.id === id); return {sk: (await import('./js/stato.js')).st.S.done, giorni: b ? [...F.giorniDi(B.sk ? B.sk(b) : id)] : null, sugg: (document.querySelector('.suggerimento') || {}).textContent || ''}; }", NUOVO)
                    p4.reload(); fino(p4, "() => !!document.querySelector('.c-ripresa')", 5000)   # riaperta a metà sessione, l'app torna al blocco
                    eri_qui = vista(p4) == "prima" and p4.evaluate(STATO).get("cur") == c and "Eri qui" in (p4.locator(".c-ripresa").first.inner_text() if p4.locator(".c-ripresa").count() else "")
                    continue
                if nuovo_qui and conto and c != primo and da_solo is None:
                    ta = time.time(); fino(p4, "() => document.body.dataset.vista !== 'prima'", 16000); da_solo = time.time() - ta; continue
                if conto: p4.locator("[data-act=inizia-ora]").click()
                else: p4.locator("#sx .piede [data-act=inizia]").click()
                p4.wait_for_timeout(600)
            elif v == "leggio":
                if nuovo_qui:
                    p4.wait_for_timeout(700); note += [f"{bl['id']}, al leggio: {x}" for x in p4.evaluate(STORTO)]
                    if avanza is None:
                        stati = set()
                        for _ in range(30):
                            stati.add(p4.evaluate(ACCESO)); p4.wait_for_timeout(100)
                        avanza = len(stati) >= 3
                    p4.mouse.click(W // 2, H // 2)
                p4.wait_for_timeout(300)
            elif v == "pausa":
                p4.wait_for_timeout(300)
                if nuovo_qui: ultima_fase(p4)
                p4.locator("[data-act=riprendi-blocco]").click(); p4.wait_for_timeout(600)
            elif v == "mano":
                p4.locator("#sx .piede [data-act=fatto]").click(); p4.wait_for_timeout(600)
            else: note.append(f"vista inattesa «{v}»"); break
        fino(p4, "() => document.body.dataset.vista === 'fine'", 3000)
        check(vista(p4) == "fine" and not note, f"sessione: dal primo all'ultimo blocco fino a «Com'è andata?» ({NS} blocchi, {int(time.time() - t0)} s) {note[:4]}")
        check(avanza is True, "al leggio il metronomo fa avanzare il battito e la nota accesa")
        if da_solo is not None: check(7 <= da_solo <= 13, f"un blocco già fatto nei giorni scorsi parte da solo dopo 10 secondi ({da_solo:.1f} s)")
        if NUOVO: check(ha_aspettato is True, "un blocco mai fatto aspetta «Inizia»" + (f" {diag_nuovo}" if diag_nuovo else ""))
        if NUOVO: check(eri_qui is True, "riaperta a metà sessione, l'app torna al blocco dov'eri e lo dice («Eri qui»)")
        p4.screenshot(path=str(shots / "4-fine.png"), full_page=True)
        fatti = [x["id"] for x in SESSIONE]
        d4 = p4.evaluate(DIARIO); oggi4 = d4[0] if d4 else {}
        check(len(d4) == 3 and oggi4.get("schema") == 3 and oggi4.get("piano") == VER and oggi4.get("blocchi_fatti") == fatti and oggi4.get("giorno") == p4.evaluate(STATO).get("day"), f"diario: la sessione di oggi si è scritta da sola, con tutti i {NS} blocchi")
        check(p4.locator("#titolo-blocco").inner_text().strip() == "Sessione finita" and re.search(r"nel diario alle \d{1,2}:\d{2}", p4.locator("#dstat").inner_text()), "fine: «Sessione finita», e dice quando ha salvato")
        if VALUTA:
            t_val = " ".join(p4.locator(".valuta-tavola").inner_text().split()) if p4.locator(".valuta-tavola").count() else ""
            nomi_v = [" ".join(str(next((x["titolo"] for x in BLOCCHI if x["id"] == v["id"]), v["nome"])).split()) for v in VALUTA]
            check(all(x in t_val for x in nomi_v), f"«Com'è andata?»: una riga per ogni cosa da portare a lezione ({len(nomi_v)}), col nome del suo blocco")
            v0 = VALUTA[0]["id"]
            p4.locator(f"[data-act=rate][data-id='{v0}'][data-v=bene]").click(); p4.wait_for_timeout(600)
            check(p4.locator(f"[data-act=rate][data-id='{v0}'][data-v=bene]").get_attribute("aria-pressed") == "true" and p4.evaluate(DIARIO)[0].get("valutazioni", {}).get(v0) == "bene", "«Com'è andata?»: la risposta resta segnata e va nel diario")
        p4.fill("#nota", "Prova del collaudo"); p4.wait_for_timeout(1500)
        check(p4.evaluate(DIARIO)[0].get("nota") == "Prova del collaudo", "la nota va nel diario da sola")
        p4.locator("#perclaude").click(); p4.wait_for_timeout(800)
        copia = p4.evaluate("navigator.clipboard.readText()"); righe_c = copia.split("\n")
        try: prima_c = json.loads(righe_c[1])
        except Exception: prima_c = {}
        check(righe_c[0] == "Leggio del piano, 1 sessione da registrare:" and len(righe_c) == 2 and prima_c.get("blocchi_fatti") == fatti and prima_c.get("nota") == "Prova del collaudo", "«Copia per Claude»: il testo della sessione di oggi, pronto da incollare")
        brani = [g["titolo"] for x in SESSIONE if ha_giro(x) for g in x["giri"] if not g.get("esercizio")]
        giri_es = [g["titolo"] for x in SESSIONE if ha_giro(x) for g in x["giri"] if g.get("esercizio")]
        n_brani, t_brani = p4.evaluate("() => { const d = [...document.querySelectorAll('details')].find(x => /^Brani provati/.test((x.querySelector('summary') || {}).textContent || '')); return d ? [(d.querySelector('summary .c-conteggio') || {}).textContent || '', d.textContent] : ['', '']; }")
        if brani: check(n_brani.strip() == str(len(brani)) and all(x in t_brani for x in brani) and not any(x in t_brani for x in giri_es), f"fine: fra i brani provati solo i brani ({len(brani)}), non i giri-esercizio ({len(giri_es)})")
        else: check(t_brani == "", "fine: senza brani nella sessione non c'è l'elenco dei brani provati")
        p4.locator(f"[data-act=segna][data-id='{fatti[0]}']").evaluate("e => e.click()"); p4.wait_for_timeout(600)
        tolto = p4.evaluate(DIARIO)[0].get("blocchi_fatti")
        p4.locator(f"[data-act=segna][data-id='{fatti[0]}']").evaluate("e => e.click()"); p4.wait_for_timeout(600)
        check(tolto == fatti[1:] and p4.evaluate(DIARIO)[0].get("blocchi_fatti") == fatti, "fine: un blocco segnato per sbaglio si toglie e si rimette, e il diario lo segue")
        if LEZIONE or PIANO.get("messaggio"):
            p4.locator("[data-act=lezione]").click(); fino(p4, "() => document.body.dataset.vista === 'lezione'")
            sto = p4.evaluate(STORTO)
            check((not LEZIONE or p4.locator(".domande").inner_text().strip().startswith("Da chiarire")) and not sto, f"«Per la lezione»: le cose da chiarire {sto}")
            if p4.locator("#dom-conto").count() and p4.locator(".domanda label.spunta").count():
                CHIARITE = "() => (JSON.parse(localStorage.getItem('leggio-nuova') || '{}').chiarite || []).length"
                n0 = int(p4.locator("#dom-conto").inner_text()); p4.locator(".domanda label.spunta").first.click(); p4.wait_for_timeout(600)
                n1, salv1, chiuse1 = int(p4.locator("#dom-conto").inner_text()), p4.evaluate(CHIARITE), p4.locator(".domanda[data-stato=chiusa]").count()
                p4.locator(".domanda label.spunta").first.click(); p4.wait_for_timeout(600)
                n2, salv2 = int(p4.locator("#dom-conto").inner_text()), p4.evaluate(CHIARITE)
                check((n1, salv1, chiuse1, n2, salv2) == (n0 - 1, 1, 1, n0, 0), f"«Per la lezione»: una domanda spuntata conta come chiarita e resta sul telefono; tolta la spunta torna da chiarire ({n0} → {n1} → {n2}, salvate {salv1} poi {salv2})")
            if PIANO.get("messaggio") and VALUTA:
                check(p4.locator("#msgtext").count() == 0, "il messaggio per il maestro non compare finché non va tutto «Bene»")
                p4.locator("[data-act=home]").first.click(); fino(p4, "() => document.body.dataset.vista === 'home'"); p4.wait_for_timeout(600)
                p4.locator("[data-act=fine]").first.click(); fino(p4, "() => document.body.dataset.vista === 'fine'")
                for v_ in VALUTA:
                    p4.wait_for_timeout(600); p4.locator(f"[data-act=rate][data-id='{v_['id']}'][data-v=bene]").click()
                p4.wait_for_timeout(600); p4.locator("[data-act=lezione]").click(); fino(p4, "() => document.body.dataset.vista === 'lezione'")
                check(p4.locator("#msgtext").count() == 1 and p4.locator("#msgtext").inner_text().strip() == PIANO["messaggio"].strip(), "con tutto «Bene» compare il messaggio per il maestro, da copiare")
        p4.wait_for_timeout(600); p4.locator("[data-act=home]").first.click(); fino(p4, "() => document.body.dataset.vista === 'home'")
        check(p4.locator("#riassunto").inner_text().startswith(f"{NS} di {NS} fatti") and p4.locator(".continua__adesso [data-act=fine]").count() == 1 and p4.locator(".continua__adesso [data-act=inizia]").count() == 0,
              f"Home dopo la sessione: «{NS} di {NS} fatti», sessione finita, con «Com'è andata?»")
        p4.reload(); fino(p4, "() => !!document.querySelector('#riassunto')")
        check(p4.locator("#riassunto").inner_text().startswith(f"{NS} di {NS} fatti"), "riaperta dopo la sessione, l'app ricorda che è finita")
        # Altro: «Salva una copia» scarica i dati del telefono senza la chiave del quaderno; «Azzera la sessione di oggi» e poi
        # «Annulla» rimettono la giornata com'era, e il diario non cambia
        p4.evaluate("() => localStorage.setItem('leggio-chiave', 'non-una-chiave-vera')")
        p4.wait_for_timeout(600); p4.locator("[data-act=altro]").first.click(); fino(p4, "() => document.body.dataset.vista === 'altro'")
        with p4.expect_download() as scarico: p4.locator("[data-act=copia-dati]").click()
        try: copia_d = json.loads(pathlib.Path(scarico.value.path()).read_text(encoding="utf-8"))
        except Exception: copia_d = {}
        dati_d = copia_d.get("dati") or {}
        check(scarico.value.suggested_filename == f"leggio-dati-{p4.evaluate(STATO).get('day')}.json" and "leggio-v2" in dati_d and "leggio-diario" in dati_d and "leggio-chiave" not in dati_d and "non-una-chiave-vera" not in json.dumps(copia_d),
              f"Altro: «Salva una copia» scarica la giornata e il diario, senza la chiave del quaderno ({scarico.value.suggested_filename}, {sorted(dati_d)})")
        p4.evaluate("() => localStorage.removeItem('leggio-chiave')")
        d_prima, fatti_prima = p4.evaluate(DIARIO), p4.evaluate(STATO).get("done") or {}
        p4.wait_for_timeout(600); p4.locator("details.azzera > summary").click(); p4.wait_for_timeout(600)
        p4.locator("[data-act=reset]").click(); p4.wait_for_timeout(600)
        fatti_az, annulla = p4.evaluate(STATO).get("done") or {}, p4.locator("[data-act=annulla-reset]").count()
        if annulla: p4.wait_for_timeout(600); p4.locator("[data-act=annulla-reset]").click(); p4.wait_for_timeout(600)
        fatti_an = p4.evaluate(STATO).get("done") or {}
        check(not fatti_az and annulla == 1 and fatti_an == fatti_prima and p4.evaluate(DIARIO) == d_prima,
              f"Altro: «Azzera» rimette da capo i blocchi di oggi, «Annulla» li riporta com'erano, e il diario non cambia ({len(fatti_az)} fatti dopo Azzera, {len(fatti_an)} dopo Annulla)")
        p4.wait_for_timeout(600); p4.locator(".c-barra [data-act=home]").first.click(); fino(p4, "() => document.body.dataset.vista === 'home'")
        check(p4.locator("#riassunto").inner_text().startswith(f"{NS} di {NS} fatti"), "dopo «Annulla» la Home ha di nuovo la sessione finita")
        # dopo la sessione un esercizio preso da Esercizi: la voce di oggi tiene i blocchi della sessione e aggiunge l'esercizio
        e_dopo = next((e["id"] for e in LIB["esercizi"] if not a_tempo(e)), None)
        if e_dopo:
            p4.wait_for_timeout(600); apri_esercizio(p4, e_dopo); fino(p4, "() => document.body.dataset.vista === 'mano'")
            p4.wait_for_timeout(600); p4.locator("#sx .piede [data-act=fatto]").click(); p4.wait_for_timeout(600)
            d4b = p4.evaluate(DIARIO); oggi4b = d4b[0] if d4b else {}
            check(len(d4b) == 3 and oggi4b.get("blocchi_fatti") == fatti and e_dopo in (oggi4b.get("libero") or []),
                  f"un esercizio da Esercizi dopo la sessione: la voce di oggi tiene i {NS} blocchi e aggiunge l'esercizio ({len(oggi4b.get('blocchi_fatti') or [])} blocchi, libero {oggi4b.get('libero')})")
        check(not veri(e4), f"sessione: nessun errore in console {veri(e4)[:3]}")
        c4.close()

        # ---------- 5. il quaderno ----------
        parte("5. il quaderno")
        Q_URL = NUOVA + "quaderno.html"
        def riapri(pg, url):
            """Riapre davvero la pagina: andare allo stesso indirizzo con un altro «#…» non la ricarica."""
            pg.goto("about:blank"); pg.goto(url)
        q_fermo = lambda pg, ms=15000: fino(pg, "() => !!document.querySelector('#q-titolo')", ms)
        q_titolo = lambda pg: " ".join(pg.locator("#q-titolo").inner_text().split()) if pg.locator("#q-titolo").count() else ""
        def q_vai(pg, v):
            """Va a una vista del quaderno dall'indirizzo, come un link o il tasto indietro."""
            pg.evaluate("v => { location.hash = v; }", v)
            return fino(pg, "v => location.hash === '#' + v && !!document.querySelector('#q-titolo')", 5000, v)
        CHIAVE_SALVATA = "k => localStorage.getItem('leggio-chiave') === k"
        DOVE = "() => (JSON.parse(localStorage.getItem('leggio-nuova') || '{}').quaderno) || {}"
        ABC_FATTE = "() => [...document.querySelectorAll('.q-abc[data-abc]')].every(e => e.querySelector('svg') || e.querySelector('.t-nota'))"
        def _n_cap(l, i):
            try: n = float(l.get("numero"))
            except (TypeError, ValueError): n = 0
            return (int(n) if n == int(n) else n) if n > 0 else i + 1
        CAPS = [(_n_cap(l, i), l) for i, l in enumerate(LEZ)]                      # (numero del capitolo, lezione), in ordine
        N_DI = {id(l): n for n, l in CAPS}
        nome_cap = lambda l: " ".join(str(l.get("titolo") or "").split())
        NUMS = [str(s["num"]) for _, s in PAR]
        N_ULT = CAPS[-1][0] if CAPS else 0
        bl_di = lambda s: [x for x in (s.get("blocchi") or []) if isinstance(x, dict)]
        TIPI = ("testo", "nota", "figura", "esempio", "oltre", "griglia")
        ft = lambda x: str((x.get("figura") or {}).get("tipo") or "")
        # figure ed esempi hanno un numero solo, quello del capitolo in cui sono nati
        NUM_FIG, NUM_ES = {}, {}
        for n, l in CAPS:
            kf = ke = 0
            for s in l.get("sezioni", []):
                for x in bl_di(s):
                    if x.get("tipo") == "figura": kf += 1; NUM_FIG[id(x)] = f"Figura {n}.{kf}."
                    elif x.get("tipo") == "esempio": ke += 1; NUM_ES[id(x)] = f"Esempio {n}.{ke}."
        PARTI_OK = [[str(x) for x in p["sezioni"] if str(x) in NUMS] for p in PARTI]
        PARTI_OK = [p for p in PARTI_OK if p]
        SEQ_ARG = [x for p in PARTI_OK for x in p]

        if not CHIAVE:
            print("SALTATO  il quaderno, gli Schemi e i vecchi indirizzi col quaderno: manca LEGGIO_CHIAVE", flush=True); ok = False
        else:
            # --- chiuso a chiave: senza chiave, con la chiave sbagliata, con il link intero incollato nel campo ---
            c5 = senza_sw(); p5 = c5.new_page(); p5.set_default_timeout(8000); e5 = ascolta(p5)
            p5.goto(Q_URL); q_fermo(p5)
            check(q_titolo(p5) == "Il quaderno è chiuso a chiave" and p5.locator("#q-chiave").count() == 1 and p5.locator(".cima a.indietro[href='./#home']").count() == 1,
                  "quaderno senza chiave: dice che è chiuso, chiede la chiave e in cima riporta alla Home")
            sto = p5.evaluate(STORTO); check(not sto, f"quaderno chiuso: niente di storto sullo schermo {sto}")
            p5.fill("#q-chiave", "A" * 43); p5.locator("[data-act=apri-chiave]").click(); q_fermo(p5)
            check(q_titolo(p5) == "Questa chiave non apre il quaderno" and p5.evaluate("() => localStorage.getItem('leggio-chiave')") is None, "chiave sbagliata: lo dice, e non la salva")
            p5.fill("#q-chiave", "«https://esempio.it/leggio/quaderno.html#chiave=" + CHIAVE + "».")
            p5.locator("[data-act=apri-chiave]").click()
            fino(p5, "() => !document.querySelector('#q-chiave') && !!document.querySelector('#q-titolo')", 15000)
            check(p5.locator("#q-chiave").count() == 0 and p5.evaluate(CHIAVE_SALVATA, CHIAVE), "il link intero incollato nel campo (fra «» e col punto in fondo) apre il quaderno e salva la chiave")
            if nome_cap(ULT): check(q_titolo(p5) == nome_cap(ULT), f"la prima volta il quaderno si apre sull'ultimo capitolo («{q_titolo(p5)}»)")
            check(not veri(e5), f"quaderno chiuso: nessun errore in console {veri(e5)[:3]}")
            c5.close()

            # --- il link con la chiave, come quello del maestro ---
            c5 = senza_sw(); p5 = c5.new_page(); p5.set_default_timeout(8000); e5 = ascolta(p5)
            p5.add_init_script("window.print = () => { window.__stampe = (window.__stampe || 0) + 1; }")
            p5.goto(Q_URL + "#chiave=" + CHIAVE)
            fino(p5, "() => !!document.querySelector('section[aria-labelledby=q-som]')", 15000)
            check("chiave" not in p5.url and p5.evaluate(CHIAVE_SALVATA, CHIAVE) and q_titolo(p5) == "Quaderno", "link con la chiave: il quaderno si apre sull'indice, la chiave esce dall'indirizzo e resta salvata sul telefono")
            # --- l'indice ---
            sotto = p5.locator("#sx .testa .t-nota").first.inner_text()
            check(sotto.startswith(f"{len(LEZ)} capitol{'o' if len(LEZ) == 1 else 'i'}, {len(PAR)} paragraf{'o' if len(PAR) == 1 else 'i'}"), f"indice: quanti capitoli e quanti paragrafi («{sotto.strip()}»)")
            toc = p5.evaluate("() => [...document.querySelectorAll('section[aria-labelledby=q-som] .q-toc [data-act=vai]')].map(e => e.dataset.vista)")
            check(toc == [f"cap-{n}" for n, _ in CAPS], f"indice: i capitoli in ordine ({len(toc)}, attesi {len(CAPS)})")
            ult_t = p5.locator("section[aria-labelledby=q-ultima]").inner_text()
            check(nome_cap(ULT) in ult_t and p5.locator(f"section[aria-labelledby=q-ultima] [data-act=vai][data-vista='cap-{N_ULT}'][data-peso=primaria]").count() == 1, f"indice: in cima l'ultima lezione, con «Apri il capitolo {N_ULT}»")
            altro_q = p5.evaluate("() => [...document.querySelectorAll('section[aria-labelledby=q-altro] [data-act=vai]')].map(e => e.dataset.vista)")
            check(altro_q == ["indice", "schemi", "stampa"], f"indice: in una riga l'indice analitico, gli Schemi e la stampa {altro_q}")
            check(p5.locator("[data-act=tema]").count() == 0 and p5.locator(".q-rimandi a[href='./#lezione']").count() == 1,
                  "indice: in fondo il rimando a «Per la lezione» (domande e compiti per il maestro stanno lì; il tema sta in «Altro»)")
            sto = p5.evaluate(STORTO); check(not sto, f"indice del quaderno: niente di storto sullo schermo {sto}")
            p5.screenshot(path=str(shots / "5-indice.png"), full_page=True)
            # i compiti stanno nel capitolo della loro lezione, chiusi in fondo; le spunte restano sul telefono
            comp = ULT.get("compiti") or []
            if comp:
                gia = sum(1 for c_ in comp if c_.get("fatto"))
                q_vai(p5, f"cap-{N_ULT}")
                box = p5.locator("#sx .q-compiti-box")
                check(box.count() == 1 and box.get_attribute("open") is None and box.locator(".q-quanti").inner_text().strip() == f"{gia} di {len(comp)} fatti",
                      f"capitolo {N_ULT}: i compiti della lezione in fondo, chiusi dietro un tocco, con il conto ({gia} di {len(comp)} fatti)")
                libere = p5.locator("#sx .q-compiti-box input.q-spunta:not([disabled])")
                if libere.count():
                    box.locator("summary").click(); p5.wait_for_timeout(200)
                    quale = libere.first.get_attribute("data-i"); libere.first.check(); p5.wait_for_timeout(200)
                    sp = p5.evaluate("() => JSON.parse(localStorage.getItem('leggio-spunte') || '{}')")
                    check(box.locator(".q-quanti").inner_text().strip() == f"{gia + 1} di {len(comp)} fatti" and bool((sp.get(ULT["_id"]) or [])[int(quale)]), "compiti: una spunta si conta subito e resta su questo telefono")
                    riapri(p5, Q_URL + f"#cap-{N_ULT}"); fino(p5, "() => !!document.querySelector('.q-compiti-box')", 15000)
                    check(p5.locator(f"#sx input.q-spunta[data-i='{quale}']").is_checked(), "compiti: riaprendo il quaderno la spunta c'è ancora")
                    p5.locator("#sx .q-compiti-box > summary").click(); p5.wait_for_timeout(200)
                    p5.locator(f"#sx input.q-spunta[data-i='{quale}']").uncheck(); p5.wait_for_timeout(200)
                q_vai(p5, "sommario")

            # --- ogni capitolo ---
            guai = []
            for n, l in CAPS:
                note = []
                if not q_vai(p5, f"cap-{n}"): note.append("non si apre")
                m = p5.evaluate("""() => { const q = s => [...document.querySelectorAll(s)]; return {
                  dove: (document.querySelector('.q-dove') || {}).textContent || '',
                  par: q('section[aria-labelledby=q-par] .q-toc [data-act=vai]').map(e => e.dataset.vista),
                  schede: q('.q-schede .q-scheda').length, compiti: q('.q-compiti-box').length,
                  leggi: (document.querySelector('#sx > .q-attacco [data-act=vai][data-peso=primaria]') || {dataset: {}}).dataset.vista || '' }; }""")
                sez = [str(s["num"]) for s in l.get("sezioni", [])]
                if nome_cap(l) and q_titolo(p5) != nome_cap(l): note.append(f"titolo «{q_titolo(p5)}»")
                if not m["dove"].startswith(f"Capitolo {n}"): note.append(f"sopra il titolo «{m['dove']}»")
                if m["par"] != ["par-" + x for x in sez]: note.append(f"{len(m['par'])} paragrafi in elenco, attesi {len(sez)}")
                if sez and m["leggi"] != "par-" + sez[0]: note.append("manca «Leggi dal primo paragrafo»")
                if m["schede"] != len(l.get("riassunto") or []): note.append(f"{m['schede']} schede di riassunto, attese {len(l.get('riassunto') or [])}")
                if m["compiti"] != (1 if l.get("compiti") else 0): note.append("i compiti non sono al loro posto")
                note += p5.evaluate(STORTO)
                if note: guai.append(f"capitolo {n}: " + "; ".join(note[:4]))
            check(not guai, f"quaderno: ognuno dei {len(CAPS)} capitoli si apre con titolo, paragrafi, riassunto e compiti {guai[:3]}")
            p5.screenshot(path=str(shots / "5-capitolo.png"), full_page=True)

            # --- ogni paragrafo, letto di seguito con «Avanti ›» come chi legge ---
            SCH_PAR = p5.evaluate("async () => { const SC = await import('./js/schemi.js'), D = await import('./js/q-dati.js'); await SC.carica(); return Object.fromEntries(D.paragrafi().map(w => [w.num, SC.schemiDelParagrafo(w.num).map(t => [t.id, t.motore])])); }")
            MISURA = """() => { const q = s => [...document.querySelectorAll(s)], t = s => (document.querySelector(s) || {}).textContent || '';
              return { n: t('#q-titolo .q-n'), titolo: t('#q-titolo').replace(/\\s+/g, ' ').trim(), dove: t('.q-dove'),
                nodi: document.querySelectorAll('.q-testo > *').length, fig: q('.q-testo figure.q-fig').length,
                abc: q('.q-testo .q-abc[data-abc]').length, abcOk: q('.q-testo .q-abc[data-abc]').filter(e => e.querySelector('svg') && !e.querySelector('.t-nota')).length,
                kb: q('.q-testo svg.q-kb').length, circ: q('.q-testo svg.q-circ').length, figSchema: q('.q-testo .q-fig--schema .schema--figura').map(e => e.dataset.tavola),
                griglie: q('.q-testo .q-griglia').length, ver: q('details.q-verifiche .q-verifiche__lista > li').length,
                schemi: q('.q-attrezzi details.schema').map(e => e.dataset.tavola),
                figure: q('.q-testo figcaption > b').map(e => e.textContent.trim()), esempi: q('.q-testo .q-esempio__titolo > b').map(e => e.textContent.trim()),
                rimandi: q('#sx a.q-ref').map(e => e.dataset.vista), fuori: q('#sx .q-md a[href^=http]').filter(a => a.target !== '_blank' || !/noopener/.test(a.rel)).length,
                avanti: t('.q-avanti .q-avanti__via').trim(), dopo: (document.querySelector('.q-avanti .q-avanti__via') || {dataset: {}}).dataset.vista || '',
                chiedere: q('.q-chiedere p').length,
                storto: (""" + STORTO + """)() }; }"""
            guai, letti, MIS = [], 0, {}
            q_vai(p5, "par-" + NUMS[0])
            for k, (l, s) in enumerate(PAR):
                num, note, bl = NUMS[k], [], bl_di(s)
                if not fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 3000, num):
                    note.append("con «Avanti» non ci si arriva"); q_vai(p5, "par-" + num)
                else: letti += 1
                fino(p5, ABC_FATTE, 15000)
                m = MIS[num] = p5.evaluate(MISURA)
                at_f = [x for x in bl if x.get("tipo") == "figura"]
                con_abc = [x for x in bl if x.get("tipo") in ("esempio", "oltre") and x.get("abc")]
                sch = SCH_PAR.get(num, []); circ_s = next((i for i, mot in sch if mot == "circolo"), None)
                n_circ = sum(1 for x in at_f if ft(x) == "circolo")
                att = {"titolo": f"{num} " + " ".join(str(s.get("titolo") or "").split()),
                       "nodi": sum(1 for x in bl if x.get("tipo") in TIPI or x.get("md")),
                       "fig": len(at_f) + len(con_abc), "abc": sum(1 for x in at_f if ft(x) == "abc") + len(con_abc),
                       "kb": sum(1 for x in at_f if ft(x) == "tastiera"), "circ": 0 if circ_s else n_circ, "figSchema": [circ_s] * n_circ if circ_s else [],
                       "griglie": sum(1 for x in bl if x.get("tipo") == "griglia"), "ver": sum(1 for v in (s.get("verifiche") or []) if v and str(v.get("md") or "")),
                       "schemi": [i for i, _ in sch if not (i == circ_s and n_circ)],
                       "figure": [NUM_FIG[id(x)] for x in at_f], "esempi": [NUM_ES[id(x)] for x in bl if x.get("tipo") == "esempio"],
                       "dove": None, "chiedere": None, "fuori": 0, "storto": []}
                for campo, v in att.items():
                    if v is not None and m[campo] != v: note.append(f"{campo}: {m[campo]} (atteso {v})")
                if m["abcOk"] != m["abc"]: note.append(f"notazione disegnata {m['abcOk']} su {m['abc']}")
                if not m["dove"].startswith(f"Capitolo {N_DI[id(l)]}"): note.append(f"sopra il titolo «{m['dove']}»")
                if not {t["id"] for t in TAV if num in [str(x) for x in (t.get("par") or [])]} <= {i for i, _ in sch}: note.append("manca uno schema che i dati mettono qui")
                ultimo = k == len(PAR) - 1
                if ultimo:
                    if m["avanti"] != "Torna al sommario" or m["dopo"] != "sommario": note.append(f"in fondo «{m['avanti']}»")
                elif m["avanti"] != "Avanti ›" or m["dopo"] != "par-" + NUMS[k + 1]: note.append(f"«Avanti» porta a «{m['dopo']}»")
                if note: guai.append(f"§{num}: " + "; ".join(note[:4])); p5.screenshot(path=str(shots / f"paragrafo-{num}.png"), full_page=True)
                if not ultimo: p5.locator(".q-avanti .q-avanti__via").click()
            check(not guai, f"quaderno: ognuno dei {len(PAR)} paragrafi ha titolo, testo, figure numerate, notazione, tastiere, fonti e i suoi Schemi {guai[:4]}")
            aperte = [q for q in QUADERNO.get("domande", []) if str(q.get("stato") or "") != "risolta"]
            n_chi = sum(m["chiedere"] for m in MIS.values())
            check(n_chi == len(aperte), f"quaderno: ogni punto da chiarire a lezione sta nel suo paragrafo, fra parentesi quadre ({n_chi}, attesi {len(aperte)})")
            check(letti == len(PAR), f"quaderno: con «Avanti ›» si legge dal primo all'ultimo paragrafo ({letti} su {len(PAR)})")
            tot = {c_: sum(m[c_] for m in MIS.values()) for c_ in ("fig", "abc", "kb", "ver")}
            check(tot["fig"] > 0 and tot["ver"] >= len(PAR), f"quaderno: {tot['fig']} figure ({tot['abc']} di notazione, {tot['kb']} tastiere), {tot['ver']} fonti e verifiche")
            # in fondo al quaderno il comando si legge intero e riporta all'indice
            fine_ok = p5.evaluate("() => { const e = document.querySelector('.q-avanti .q-avanti__via'), r = e.getBoundingClientRect(); return e.scrollWidth <= e.clientWidth + 1 && r.left >= 0 && r.right <= document.documentElement.clientWidth + 1 && /Fine del quaderno/.test(document.querySelector('.q-avanti').textContent); }")
            p5.locator(".q-avanti .q-avanti__via").click(); fino(p5, "() => !!document.querySelector('section[aria-labelledby=q-som]')")
            check(fine_ok and q_titolo(p5) == "Quaderno", "fine del quaderno: «Torna al sommario» si legge intero e riporta al sommario")

            # --- dentro un paragrafo: un rimando §, le fonti, uno schema chiuso, uno schema al posto della figura ---
            con_rim = next((x for x in NUMS if MIS[x]["rimandi"]), None)
            if con_rim:
                q_vai(p5, "par-" + con_rim); verso = MIS[con_rim]["rimandi"][0]
                p5.locator("#sx a.q-ref").first.click(); arrivo = fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 3000, verso[4:])
                p5.go_back(); ritorno = fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 3000, con_rim)
                check(arrivo and ritorno, f"rimandi: da §{con_rim} il rimando porta a §{verso[4:]}, e il tasto indietro riporta dov'eri")
            con_ver = next((x for x in NUMS if MIS[x]["ver"]), None)
            if con_ver:
                q_vai(p5, "par-" + con_ver); p5.locator("details.q-verifiche > summary").click(); p5.wait_for_timeout(200)
                metodi = p5.evaluate("() => [...document.querySelectorAll('details.q-verifiche[open] .q-metodo')].map(e => e.textContent)")
                check(len(metodi) == MIS[con_ver]["ver"] and all(x in ("calcolo", "fonte", "registrazione") for x in metodi), f"«Fonti e verifiche» si apre: ogni voce dice come è stata verificata {sorted(set(metodi))}")
            DISEGNATO = "s => { const d = document.querySelector(s); return !!d && d.querySelectorAll('.pt-graf svg').length > 0 && !/Apro lo schema|non si è aperto/.test(d.querySelector('.pt-lettura').textContent) && d.querySelector('.pt-lettura').textContent.trim().length > 0; }"
            con_sch = next((x for x in NUMS if MIS[x]["schemi"]), None)
            if con_sch:
                q_vai(p5, "par-" + con_sch); p5.locator(".q-attrezzi details.schema > summary").first.click()
                check(fino(p5, DISEGNATO, 15000, ".q-attrezzi details.schema[open]") and not p5.evaluate(STORTO), f"Schemi nel quaderno: in §{con_sch} lo schema si apre e si disegna, senza uscire di lato")
            con_fs = next((x for x in NUMS if MIS[x]["figSchema"]), None)
            if con_fs:
                q_vai(p5, "par-" + con_fs); p5.locator(".q-fig--schema").first.scroll_into_view_if_needed()
                check(fino(p5, DISEGNATO, 15000, ".q-fig--schema .schema--figura") and not p5.evaluate(STORTO), f"Schemi nel quaderno: in §{con_fs} il circolo delle quinte è lo schema da toccare, già aperto")

            # --- i due ordini di lettura ---
            if PARTI_OK:
                q_vai(p5, "sommario"); p5.locator("[data-act=ordine][data-ordine=argomenti]").click(); p5.wait_for_timeout(200)
                toc = p5.evaluate("() => [...document.querySelectorAll('section[aria-labelledby=q-som] .q-toc [data-act=vai]')].map(e => e.dataset.vista)")
                check(toc == [f"parte-{i + 1}" for i in range(len(PARTI_OK))] and p5.locator("#q-som").inner_text().startswith("Parti") and p5.evaluate("() => localStorage.getItem('leggio-ordine')") == "argomenti",
                      f"ordine per argomento: l'indice mostra le parti ({len(toc)}, attese {len(PARTI_OK)}) e la scelta resta sul telefono")
                check(sorted(SEQ_ARG) == sorted(NUMS), f"ordine per argomento: ogni paragrafo ha un posto, uno solo ({len(SEQ_ARG)} su {len(NUMS)})")
                riapri(p5, Q_URL + "#parte-1"); q_fermo(p5)
                intro = p5.evaluate("() => ({leggi: (document.querySelector('#sx > .q-attacco [data-act=vai][data-peso=primaria]') || {dataset: {}}).dataset.vista || '', par: [...document.querySelectorAll('#sx > .q-toc [data-act=vai]')].map(e => e.dataset.vista)})")
                check(intro["par"] == ["par-" + x for x in PARTI_OK[0]], f"ordine per argomento: riaperto il quaderno, la parte I elenca i suoi paragrafi ({len(intro['par'])})")
                p5.locator("#sx > .q-attacco [data-act=vai][data-peso=primaria]").click()
                seguiti, n_capo = 0, None
                for k, num in enumerate(SEQ_ARG):
                    if not fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 3000, num): break
                    seguiti += 1
                    if k == 0: n_capo = p5.evaluate("() => (document.querySelector('.q-dove') || {}).textContent || ''")
                    if num in MIS and MIS[num]["figure"] and p5.evaluate("() => [...document.querySelectorAll('.q-testo figcaption > b')].map(e => e.textContent.trim())") != MIS[num]["figure"]: seguiti = -999
                    if k < len(SEQ_ARG) - 1: p5.locator(".q-avanti .q-avanti__via").click()
                check(seguiti == len(SEQ_ARG), f"ordine per argomento: con «Avanti ›» si leggono le parti di seguito, e le figure tengono il numero del loro capitolo ({max(seguiti, 0)} paragrafi su {len(SEQ_ARG)})")
                check(bool(n_capo) and n_capo.startswith("Parte I") and "dal capitolo" in n_capo, f"ordine per argomento: sopra il titolo la parte e il capitolo da cui viene («{n_capo}»)")
                q_vai(p5, "sommario"); p5.locator("[data-act=ordine][data-ordine=lezioni]").click(); p5.wait_for_timeout(200)
                check(p5.locator("#q-som").inner_text().startswith("Capitoli") and p5.evaluate("() => localStorage.getItem('leggio-ordine')") == "lezioni", "ordine per lezione: si torna ai capitoli")

            # --- indice analitico ---
            q_vai(p5, "indice")
            n_voci = p5.locator(".q-analitico .q-voce").count()
            check(q_titolo(p5) == "Indice analitico" and n_voci == len(QUADERNO.get("argomenti") or []), f"indice analitico: {n_voci} argomenti (attesi {len(QUADERNO.get('argomenti') or [])})")
            sto = p5.evaluate(STORTO); check(not sto, f"indice analitico: niente di storto sullo schermo {sto}")
            if p5.locator(".q-analitico a.q-rif").count():
                verso = p5.locator(".q-analitico a.q-rif").first.get_attribute("data-vista"); p5.locator(".q-analitico a.q-rif").first.click()
                check(fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 3000, verso[4:]), f"indice analitico: da un argomento si va al suo paragrafo (§{verso[4:]})")

            # --- «Eri qui» e il capitolo nuovo ---
            qui = p5.evaluate(DOVE).get("vista")
            riapri(p5, Q_URL); fino(p5, "() => !!document.querySelector('.c-ripresa')", 15000)
            check(bool(qui) and p5.evaluate("() => location.hash.slice(1)") == qui and "Eri qui" in (p5.locator(".c-ripresa").first.inner_text() if p5.locator(".c-ripresa").count() else ""), f"riaperto, il quaderno torna dove eri ({qui}) e lo dice («Eri qui»)")
            if len(CAPS) > 1:
                p5.evaluate("n => { const o = JSON.parse(localStorage.getItem('leggio-nuova')); o.quaderno.capVisto = n; localStorage.setItem('leggio-nuova', JSON.stringify(o)); }", CAPS[-2][0])
                riapri(p5, Q_URL); fino(p5, "() => !!document.querySelector('section[aria-labelledby=q-ultima]')", 15000)
                ult_t = p5.locator("section[aria-labelledby=q-ultima]").inner_text() if p5.locator("section[aria-labelledby=q-ultima]").count() else ""
                check(q_titolo(p5) == "Quaderno" and "nuovo, da leggere" in ult_t and p5.locator(f"[data-act=vai][data-vista='cap-{N_ULT}'][data-peso=primaria]").count() == 1 and p5.locator(".c-ripresa").count() == 0,
                      f"capitolo nuovo: il quaderno si apre sull'indice, con il capitolo {N_ULT} «nuovo, da leggere» in cima")
                p5.locator(f"[data-act=vai][data-vista='cap-{N_ULT}'][data-peso=primaria]").click(); p5.wait_for_timeout(300)
                riapri(p5, Q_URL); fino(p5, "() => !!document.querySelector('.c-ripresa')", 15000)
                check(p5.evaluate("() => location.hash.slice(1)") == f"cap-{N_ULT}" and p5.evaluate(DOVE).get("capVisto") == N_ULT, "capitolo nuovo: una volta aperto non è più nuovo, e alla riapertura si riparte da lì")

            # --- la stampa ---
            def scegli_cosa(pg, k):
                """Che cosa stampare: le scelte si vedono tutte; gli altri capitoli stanno dietro «Un altro capitolo»."""
                bt = pg.locator(f"[data-act=cosa][data-cosa='{k}']")
                if not bt.is_visible(): pg.locator("details.q-altri > summary").click(); pg.wait_for_timeout(200)
                bt.click()
            q_vai(p5, "stampa"); fino(p5, "() => !!document.querySelector('.q-carta .q-foglio')")
            carta = p5.evaluate("() => ({cosa: [...document.querySelectorAll('[data-act=cosa][aria-pressed=true]')].map(b => b.dataset.cosa).join(), scelte: document.querySelectorAll('[data-act=cosa]').length, fogli: document.querySelectorAll('.q-carta .q-foglio').length, sez: document.querySelectorAll('.q-carta .q-sez').length, titolo: document.title, vista: document.body.dataset.vista})")
            check(carta == {"cosa": f"cap-{N_ULT}", "scelte": len(CAPS) + 2, "fogli": 1, "sez": len(ULT.get("sezioni", [])), "titolo": "Quaderno di pianoforte", "vista": "stampa"}, f"stampa: di norma il capitolo dell'ultima lezione, con i suoi {len(ULT.get('sezioni', []))} paragrafi {carta}")
            scegli_cosa(p5, "tutto"); fino(p5, "() => !!document.querySelector('.q-copertina')"); fino(p5, ABC_FATTE, 30000)
            tutto = p5.evaluate("""() => { const q = s => [...document.querySelectorAll('.q-carta ' + s)]; return {
              copertina: (document.querySelector('.q-copertina') || {}).textContent || '', nums: q('.q-sez__titolo .q-num').map(e => e.textContent), fogli: q('.q-foglio').length,
              tocca: document.querySelector('.q-carta').querySelectorAll('button, details, input, select, .schema, a.q-ref, a.q-rif, [data-act]').length, abc: q('.q-abc[data-abc]').length, abcOk: q('.q-abc[data-abc]').filter(e => e.querySelector('svg')).length,
              kb: q('svg.q-kb').length, circ: q('svg.q-circ').length, somm: q('.q-somm .q-somm__cap').length, ind: q('.q-ind .q-voce').length, piedi: document.querySelector('#q-pagine').textContent }; }""")
            tutti_bl = [x for _, s in PAR for x in bl_di(s)]
            n_abc_t = sum(1 for x in tutti_bl if (x.get("tipo") == "figura" and ft(x) == "abc") or (x.get("tipo") in ("esempio", "oltre") and x.get("abc")))
            check("Quaderno di pianoforte" in tutto["copertina"] and not re.search(r"\d", tutto["copertina"]), "stampa di tutto: la copertina, senza date né numeri che invecchiano")
            check(tutto["nums"] == NUMS, f"stampa di tutto: tutti i paragrafi, nell'ordine dei capitoli ({len(tutto['nums'])} su {len(NUMS)})")
            check(tutto["fogli"] == len(CAPS) + 2 + (1 if str((QUADERNO.get("percorso") or {}).get("md") or "") else 0) and tutto["somm"] == len(CAPS) and tutto["ind"] == len(QUADERNO.get("argomenti") or []), f"stampa di tutto: prefazione, sommario, {len(CAPS)} capitoli e indice analitico ({tutto['fogli']} sezioni)")
            check(tutto["tocca"] == 0, f"stampa: sulla carta niente da toccare (fonti, compiti e Schemi restano nell'app) [{tutto['tocca']}]")
            check(tutto["abc"] == n_abc_t and tutto["abcOk"] == n_abc_t and tutto["kb"] == sum(1 for x in tutti_bl if x.get("tipo") == "figura" and ft(x) == "tastiera") and tutto["circ"] == sum(1 for x in tutti_bl if x.get("tipo") == "figura" and ft(x) == "circolo"),
                  f"stampa di tutto: la notazione ({tutto['abcOk']} su {n_abc_t}), le tastiere ({tutto['kb']}) e il circolo fermo ({tutto['circ']})")
            check(all(f"@page cap{n}{{" in tutto["piedi"] for n, _ in CAPS) and "@page somm{" in tutto["piedi"] and "@page ind{" in tutto["piedi"] and all(f"Capitolo {n} · " in tutto["piedi"] for n, _ in CAPS), "stampa: a piè di pagina il capitolo, il sommario o l'indice")
            # sulla carta: bianco e nero, niente fuori dalla colonna (A4 con i margini: 665 px), le battute con due accordi divise a metà
            p5.set_viewport_size({"width": 665, "height": 900}); p5.emulate_media(media="print"); p5.wait_for_timeout(400)
            carta_p = p5.evaluate("""() => { const out = {colori: [], fuori: [], meta: [], barra: getComputedStyle(document.querySelector('.q-stampa-barra')).display, vuota: [...document.querySelectorAll('.schermo > .meta')].filter(e => !e.children.length).map(e => getComputedStyle(e).display)};
              const canali = v => { let m = /^rgba?\\(([^)]+)\\)/.exec(v); if (m){ const p = m[1].split(/[ ,\\/]+/).map(Number); return p.length > 3 && p[3] === 0 ? null : p.slice(0, 3); }
                m = /^color\\(srgb ([^)]+)\\)/.exec(v); if (m){ const p = m[1].split(/[ \\/]+/).map(Number); return p.length > 3 && p[3] === 0 ? null : p.slice(0, 3).map(x => x * 255); } return null; };
              const grigio = v => { const c = canali(v); return !c || Math.max(...c) - Math.min(...c) <= 10; };
              for (const e of document.querySelectorAll('.q-carta *')){ const c = getComputedStyle(e), svg = e instanceof SVGElement;
                const vs = svg ? [c.fill, c.stroke] : [c.color, c.backgroundColor, parseFloat(c.borderTopWidth) ? c.borderTopColor : '', parseFloat(c.borderLeftWidth) ? c.borderLeftColor : ''];
                for (const v of vs) if (v && !grigio(v) && out.colori.length < 5) out.colori.push((e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) + ' ' + v); }
              for (const f of document.querySelectorAll('.q-carta .q-foglio, .q-carta .q-copertina')){ const r = f.getBoundingClientRect();
                for (const e of f.querySelectorAll('*')){ const b = e.getBoundingClientRect(); if (b.width && (b.right > r.right + 1 || b.left < r.left - 1) && out.fuori.length < 5) out.fuori.push((e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) + ' «' + (e.textContent || '').trim().slice(0, 30) + '»'); } }
              for (const b of document.querySelectorAll('.q-carta .q-g-b.due')){ const r = b.getBoundingClientRect(), a = [...b.querySelectorAll('.q-g-acc b')].map(x => { const k = x.getBoundingClientRect(); return (k.left + k.width / 2 - r.left) / r.width; });
                out.meta.push(a.length === 2 && Math.abs(a[0] - .25) < .06 && Math.abs(a[1] - .75) < .06); }
              return out; }""")
            check(not carta_p["colori"], f"stampa: tutto in bianco, nero e grigi {carta_p['colori'][:3]}")
            check(not carta_p["fuori"], f"stampa: niente esce dalla colonna del foglio A4 {carta_p['fuori'][:3]}")
            check(all(carta_p["meta"]), f"stampa: una battuta con due accordi è divisa a metà ({len(carta_p['meta'])} battute)")
            check(carta_p["barra"] == "none" and all(x == "none" for x in carta_p["vuota"]), "stampa: sul foglio non vanno i comandi, e il primo foglio non resta vuoto")
            pdf = p5.pdf(format="A4", prefer_css_page_size=True, print_background=True)
            n_pag = len(re.findall(rb"/Type\s*/Page\b(?!s)", pdf)); caratteri = sorted({x.decode().split("+")[-1] for x in re.findall(rb"/BaseFont\s*/([A-Za-z0-9+_-]+)", pdf)})
            check(n_pag >= len(CAPS) + 3 and any("BLiterataCarta" in x for x in caratteri) and all(x.startswith(("BLiterataCarta", "BSegni")) for x in caratteri) and b"/Type3" not in pdf,
                  f"stampa di tutto: {n_pag} fogli, con i caratteri della carta dentro il file {caratteri}")
            p5.emulate_media(media="screen"); p5.set_viewport_size({"width": W, "height": H})
            scegli_cosa(p5, "agg"); fino(p5, "() => !!document.querySelector('.q-carta .q-ind') && !document.querySelector('.q-carta .q-sez')")
            agg = p5.evaluate("() => { const q = s => document.querySelectorAll('.q-carta ' + s).length; return [q('.q-somm'), q('.q-ind'), q('.q-sez'), q('.q-somm__cap'), q('a')]; }")
            check(agg[:4] == [1, 1, 0, len(CAPS)], f"stampa di «Sommario e indice aggiornati»: solo quei due {agg}")
            scegli_cosa(p5, f"cap-{CAPS[0][0]}"); fino(p5, "n => document.querySelectorAll('.q-carta .q-sez').length === n", 5000, len(CAPS[0][1].get("sezioni", [])))
            fino(p5, ABC_FATTE, 15000); p5.evaluate("window.__stampe = 0"); p5.locator("[data-act=stampa-ora]").click()
            check(fino(p5, "() => window.__stampe === 1", 20000), "stampa: «Stampa» prepara caratteri e figure e apre la stampa del telefono, una volta")
            sto = p5.evaluate(STORTO); check(not sto, f"stampa: niente di storto sullo schermo {sto}")
            p5.screenshot(path=str(shots / "5-stampa.png"), full_page=True)
            # --- dal quaderno alle altre sezioni ---
            q_vai(p5, "sommario"); p5.locator(".sezioni a[href='./#esercizi']").click()
            check(fino(p5, "() => document.body.dataset.vista === 'esercizi'", 8000) and p5.url.startswith(NUOVA) and "quaderno" not in p5.url, "dal quaderno le sezioni in basso portano a Esercizi")
            check(not veri(e5), f"quaderno: nessun errore in console {veri(e5)[:3]}")
        # ---------- 6. gli Schemi ----------
        parte("6. gli Schemi")
        if CHIAVE:
            GR = [g for g in PATT.get("gruppi", []) if any(t.get("gruppo") == g["id"] for t in TAV)]
            ORD = [t for g in GR for t in TAV if t.get("gruppo") == g["id"]]
            SCHEMA_IN = "i => !!document.querySelector('.schema--figura[data-tavola=\"' + i + '\"]')"
            e6 = len(e5)
            riapri(p5, Q_URL + "#schemi")
            fino(p5, "() => document.querySelectorAll('section.c-gruppo [data-vista^=\"schema-\"]').length > 0", 15000)
            el6 = p5.evaluate("""() => [...document.querySelectorAll('section.c-gruppo')].map(s => [((s.querySelector('h2') || {}).firstChild || {textContent: ''}).textContent.trim(),
              [...s.querySelectorAll('[data-vista^="schema-"]')].map(e => e.dataset.vista.slice(7))])""")
            check([g for g, _ in el6] == [g["titolo"] for g in GR] and [i for _, v in el6 for i in v] == [t["id"] for t in ORD],
                  f"Schemi: {sum(len(v) for _, v in el6)} schemi (attesi {len(TAV)}) in {len(el6)} gruppi, nell'ordine dei dati")
            check(f"{len(TAV)} schemi da toccare" in p5.locator("#sx .testa").first.inner_text(), "Schemi: sotto il titolo quanti sono")
            sto = p5.evaluate(STORTO); check(not sto, f"Schemi: niente di storto sullo schermo {sto}")
            p5.screenshot(path=str(shots / "6-schemi.png"), full_page=True)
            # ogni schema: si apre col suo titolo, si disegna, dice dove sta nel quaderno; ogni scelta dei comandi cambia qualcosa
            PAR_DI = p5.evaluate("async () => { const SC = await import('./js/schemi.js'); await SC.carica(); return Object.fromEntries(SC.tavole().map(t => [t.id, SC.paragrafiDi(t)])); }")
            FIRMA = "(() => { const d = document.querySelector('.schema--figura'); return d ? d.querySelector('.pt-graf').innerHTML + '|' + d.querySelector('.pt-lettura').textContent : ''; })()"
            guai, ferme, toccati = [], [], 0
            ORD_P = scorcia(ORD)   # con LEGGIO_VELOCE solo i primi: il messaggio dice quanti ne ha provati davvero
            for t in ORD_P:
                tid, note = t["id"], []
                q_vai(p5, "schema-" + tid)
                if not fino(p5, SCHEMA_IN, 5000, tid): note.append("non si apre")
                elif not fino(p5, DISEGNATO, 15000, ".schema--figura"): note.append("non si disegna: «" + p5.evaluate("() => (document.querySelector('.schema--figura .pt-lettura') || {}).textContent || ''")[:80] + "»")
                if q_titolo(p5) != " ".join(str(t.get("titolo") or "").split()): note.append(f"titolo «{q_titolo(p5)}»")
                chips = p5.evaluate("() => [...document.querySelectorAll('.q-nel a.q-rif')].map(a => a.dataset.vista.slice(4))")
                att_p = [x for x in PAR_DI.get(tid, []) if x in NUMS]
                if sorted(chips) != sorted(att_p): note.append(f"nel quaderno {chips}, attesi {att_p}")
                n_b = p5.locator(".schema--figura .pt-comandi .scelta button").count()
                for i in range(min(n_b, 40)):
                    bt = p5.locator(".schema--figura .pt-comandi .scelta button").nth(i)
                    try:
                        if bt.get_attribute("aria-pressed", timeout=1000) == "true" or bt.is_disabled(timeout=1000): continue
                        nome = " ".join(bt.inner_text(timeout=1000).split()) or (bt.get_attribute("aria-label") or "?")
                        p5.evaluate("() => { window.__firma = " + FIRMA + "; }")
                        bt.click(timeout=1500)
                    except Exception: continue
                    toccati += 1
                    if not fino(p5, "() => " + FIRMA + " !== window.__firma", 2000): ferme.append(f"{tid}: «{nome}»")
                note += [x for x in p5.evaluate(STORTO) if x not in note]
                if note: guai.append(f"{tid}: " + "; ".join(note[:4])); p5.screenshot(path=str(shots / f"schema-{tid}.png"), full_page=True)
            check(not guai, f"Schemi: ognuno degli {len(ORD_P)} schemi" + (f" provati (su {len(ORD)})" if len(ORD_P) < len(ORD) else "") + f" si apre col suo titolo, si disegna, dice in quali paragrafi sta e non esce di lato {guai[:3]}")
            check(toccati > 0 and not ferme, f"Schemi: ogni scelta dei comandi ({toccati} toccate) cambia il disegno o la riga di lettura {ferme[:4]}")
            p5.screenshot(path=str(shots / "6-schema.png"), full_page=True)
            # da uno schema al suo paragrafo e ritorno; «Schema dopo»; un indirizzo di uno schema che non esiste più
            con_p = next((t for t in ORD if [x for x in PAR_DI.get(t["id"], []) if x in NUMS]), None)
            if con_p:
                q_vai(p5, "schema-" + con_p["id"]); fino(p5, DISEGNATO, 15000, ".schema--figura")
                verso = p5.locator(".q-nel a.q-rif").first.get_attribute("data-vista")[4:]
                p5.locator(".q-nel a.q-rif").first.click()
                arrivo = fino(p5, "n => (document.querySelector('#q-titolo .q-n') || {}).textContent === n", 5000, verso)
                c_e = p5.evaluate("i => !!document.querySelector('.q-attrezzi details.schema[data-tavola=\"' + i + '\"], .q-fig--schema .schema--figura[data-tavola=\"' + i + '\"]')", con_p["id"])
                p5.go_back()
                ritorno = fino(p5, SCHEMA_IN, 5000, con_p["id"]) and fino(p5, DISEGNATO, 15000, ".schema--figura")
                check(arrivo and c_e and ritorno, f"Schemi: da «{con_p['titolo']}» il rimando porta a §{verso}, dove lo schema c'è, e il tasto indietro riporta allo schema")
            if len(ORD) > 1:
                q_vai(p5, "schema-" + ORD[0]["id"]); fino(p5, DISEGNATO, 15000, ".schema--figura")
                p5.locator(".q-pagine [data-verso=dopo]").click()
                check(fino(p5, SCHEMA_IN, 5000, ORD[1]["id"]) and fino(p5, DISEGNATO, 15000, ".schema--figura"), f"Schemi: «Schema dopo ›» porta a «{ORD[1]['titolo']}»")
                q_vai(p5, "schema-" + ORD[-1]["id"]); fino(p5, DISEGNATO, 15000, ".schema--figura")
                check(p5.locator(".q-pagine [data-verso=dopo]").count() == 0 and p5.locator(".q-pagine [data-act=vai][data-vista='schema-" + ORD[-2]["id"] + "']").count() == 1, "Schemi: l'ultimo ha «‹ Schema prima» al posto di «Schema dopo ›»")
                p5.goto(Q_URL + "#schema-che-non-esiste")
                indice = fino(p5, "() => !!document.querySelector('section[aria-labelledby=q-som]')", 5000) and q_titolo(p5) == "Quaderno"
                p5.go_back()
                check(indice and fino(p5, SCHEMA_IN, 5000, ORD[-1]["id"]), "uno schema che non esiste più apre l'indice del quaderno, e il tasto indietro torna allo schema di prima")
                riapri(p5, Q_URL + "#schema-che-non-esiste"); fino(p5, "() => !!document.querySelector('section[aria-labelledby=q-som]')", 15000)
                check(p5.url.endswith("#sommario") and q_titolo(p5) == "Quaderno", "aperto da un vecchio link a uno schema che non c'è più, il quaderno mostra l'indice e ripulisce l'indirizzo")
            check(not veri(e5[e6:]), f"Schemi: nessun errore in console aprendo gli schemi e toccando i comandi {veri(e5[e6:])[:3]}")
            c5.close()
            # un motore che non arriva: lo schema lo dice e «Riprova» lo carica; gli Schemi che non arrivano: il quaderno si legge lo
            # stesso, e appena arrivano si apre lo schema chiesto
            c6 = senza_sw(); p6 = c6.new_page(); p6.set_default_timeout(8000); e6b = ascolta(p6)
            p6.goto(NUOVA + "app.css"); p6.evaluate("k => localStorage.setItem('leggio-chiave', k)", CHIAVE)
            t0 = ORD[0]; via_m = f"**/pattern/motori/{t0['motore']}.js*"; ferma = lambda r: r.abort()
            p6.route(via_m, ferma); p6.goto(Q_URL + "#schema-" + t0["id"])
            fermo = fino(p6, "() => !!document.querySelector('.schema--figura [data-schema-riprova]')", 15000)
            check(fermo and "non si è aperto" in p6.locator(".schema--figura .pt-lettura").inner_text() and p6.locator(".schema--figura .pt-graf svg").count() == 0,
                  f"uno schema il cui motore non arriva ({t0['motore']}) lo dice, con «Riprova»")
            p6.unroute(via_m, ferma); p6.locator(".schema--figura [data-schema-riprova]").click()
            check(fino(p6, DISEGNATO, 15000, ".schema--figura"), "«Riprova» carica il motore e disegna lo schema")
            p6b = c6.new_page(); p6b.set_default_timeout(8000); e6c = ascolta(p6b)
            t1 = ORD[min(1, len(ORD) - 1)]
            p6b.route("**/pattern.json*", ferma); p6b.goto(Q_URL + "#schema-" + t1["id"])
            fino(p6b, "() => !!document.querySelector('[data-act=riprova-schemi]')", 15000)
            check(p6b.locator("[data-act=riprova-schemi]").count() == 1 and "Non si sono scaricati" in p6b.locator("#sx").inner_text(),
                  "Schemi che non arrivano: il quaderno si apre lo stesso e la pagina degli Schemi dice di riprovare")
            p6b.unroute("**/pattern.json*", ferma); p6b.locator("[data-act=riprova-schemi]").click()
            check(fino(p6b, SCHEMA_IN, 10000, t1["id"]) and fino(p6b, DISEGNATO, 15000, ".schema--figura"), "«Riprova»: arrivati gli Schemi, si apre lo schema che era stato chiesto")
            check(not veri(e6b) and not veri(e6c), f"Schemi che non arrivano: nessun errore in console {(veri(e6b) + veri(e6c))[:3]}")
            c6.close()
            # tutte le combinazioni dei comandi di ogni schema, con i cursori agli estremi, a 390 px in chiaro e in scuro e a 360 px
            rs = subprocess.run([sys.executable, str(ROOT / "pattern_stati.py"), "--tutte"], cwd=str(REPO), capture_output=True, text=True, env=dict(os.environ)) if not VELOCE else None
            if rs: check(rs.returncode == 0 and "TUTTO OK" in rs.stdout, "Schemi: ogni tonalità e ogni mano di ogni schema, nessuna scritta sovrapposta, tagliata o sotto 12 px "
                  + " | ".join(l for l in rs.stdout.splitlines() if l.startswith("ERR"))[:300] + rs.stderr[-200:])

        # ---------- 7. senza rete e dai vecchi indirizzi ----------
        parte("7. senza rete e dai vecchi indirizzi")
        def finche(pg, js, ms=10000, arg=None):
            """Come fino, per i controlli che dentro la pagina aspettano qualcosa (async): li ripete ogni quarto di secondo."""
            scade = time.time() + ms / 1000
            while True:
                try:
                    if pg.evaluate(js, arg): return True
                except Exception: pass
                if time.time() > scade: return False
                time.sleep(0.25)
        def servi_su(porta):
            return subprocess.Popen([sys.executable, "-m", "http.server", str(porta), "--bind", "127.0.0.1", "-d", str(REPO)],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        # un sito tutto suo (un'altra porta è un'altra origine): service worker e cache partono da zero, e la rete si può spegnere
        srv7, U7 = servi(REPO); porta7 = int(U7.rstrip("/").rsplit(":", 1)[1]); time.sleep(1)
        N7 = U7 + "nuova/"
        try:
            # il link del maestro, su un telefono che non ha mai aperto il Leggio
            if CHIAVE:
                c7b = senza_sw(); p7b = c7b.new_page(); p7b.set_default_timeout(10000); e7b = ascolta(p7b)
                p7b.goto(U7 + "quaderno.html#chiave=" + CHIAVE)
                fino(p7b, "() => location.pathname.endsWith('/nuova/quaderno.html') && !!document.querySelector('#q-titolo') && document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
                salvata7 = p7b.evaluate("(k) => localStorage.getItem('leggio-chiave') === k", CHIAVE)
                check(p7b.url.endswith("/nuova/quaderno.html#sommario") and salvata7 and p7b.locator("[data-vista^=cap-]").count() > 0,
                      "il link del maestro (quaderno.html#chiave=…) apre il quaderno nuovo su un telefono che non l'ha mai aperto, salva la chiave e la toglie dall'indirizzo")
                check(not veri(e7b), f"link del maestro: nessun errore in console {veri(e7b)[:3]}")
                c7b.close()

            # l'indirizzo dell'icona sul telefono, con le cache di prima: della vecchia app, della nuova in prova, di un'altra app del sito
            c7 = contesto(); p7 = c7.new_page(); p7.set_default_timeout(10000); e7 = ascolta(p7)
            p7.goto(N7 + "app.css"); p7.evaluate(SEME, [TUTTI_GLI_ID, [], 0])   # il telefono di chi fa lezione, coi suoi dati
            p7.evaluate("async () => { for (const n of ['leggio-2.9.3', 'nuova-leggio-3.0.0-prova.5', 'prova-leggio-3.1.0-prova.1', 'altra-app-1']) await (await caches.open(n)).put('/segnaposto-' + n, new Response('x')); }")
            p7.goto(U7); fino(p7, "() => location.pathname.endsWith('/nuova/') && document.body.dataset.vista === 'home' && !!document.querySelector('[data-act=inizia]')", 15000)
            check(p7.url == N7 and vista(p7) == "home", f"l'indirizzo di sempre (quello dell'icona) apre la nuova app, sulla Home ({p7.url[len(U7) - 1:]})")
            finche(p7, "async () => (await navigator.serviceWorker.getRegistrations()).filter(r => r.active && r.active.state === 'activated').length === 2 && !!navigator.serviceWorker.controller", 30000)
            attivi = p7.evaluate("async () => (await navigator.serviceWorker.getRegistrations()).filter(r => r.active).map(r => new URL(r.scope).pathname).sort()")
            check(attivi == ["/", "/nuova/"], f"service worker: quello della nuova app e quello della radice, attivi {attivi}")
            finche(p7, "async () => { const k = await caches.keys(); return !k.includes('leggio-2.9.3') && !k.includes('nuova-leggio-3.0.0-prova.5') && !k.includes('prova-leggio-3.1.0-prova.1'); }", 10000)
            cache7 = sorted(p7.evaluate("async () => caches.keys()"))
            check(cache7 == sorted(["altra-app-1", CACHE_R, f"nuova-leggio-{VERSIONE}"]),
                  f"cache: tolte quella della vecchia app e quelle delle prove; restano le due di adesso e quella dell'altra app {cache7}")
            dentro = p7.evaluate("""async ([v, cr]) => { const r = await (await caches.open(cr)).keys(), n = await (await caches.open('nuova-leggio-' + v)).keys();
              return {radice: r.map(x => new URL(x.url).pathname).sort(), dati: ['piano.json', 'esercizi.json', 'percorso.json', 'pattern.json', 'quaderno.cifrato.json'].filter(f => n.some(x => new URL(x.url).pathname === '/' + f))}; }""", [VERSIONE, CACHE_R])
            attese_r = sorted("/" + u[2:] for u in elenco_r)
            check(dentro["radice"] == attese_r, f"cache della radice: le tre pagine dei vecchi indirizzi, il manifest e le icone ({len(dentro['radice'])} file)")
            check(len(dentro["dati"]) == 5, f"cache della nuova app: la sessione, gli esercizi, il percorso, gli Schemi e il quaderno, per l'uso senza rete {dentro['dati']}")
            if CHIAVE:   # la chiave, per aprire il quaderno anche senza rete
                p7.goto(U7 + "quaderno.html#chiave=" + CHIAVE); fino(p7, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
            check(not veri(e7), f"prima apertura dal vecchio indirizzo: nessun errore in console {veri(e7)[:3]}")

            # via la rete: il sito non risponde più
            srv7.terminate(); srv7.wait(); time.sleep(0.5)
            e7.clear()
            p7.goto(U7); fino(p7, "() => document.body.dataset.vista === 'home' && !!document.querySelector('[data-act=inizia]')", 15000)
            check(p7.url == N7 and vista(p7) == "home" and p7.locator("[data-act=inizia]").count() > 0 and not p7.evaluate(STORTO),
                  "senza rete: l'icona apre lo stesso la nuova app, con la sessione di oggi")
            NG7 = sum(len(gs) for _, gs in gruppi_visibili(False))
            p7.goto(U7 + "index.html#esercizi"); fino(p7, "() => document.body.dataset.vista === 'esercizi' && document.querySelectorAll('#sx [data-act=gruppo]').length > 0", 15000)
            n_es = p7.locator("#sx [data-act=gruppo]").count()
            check(vista(p7) == "esercizi" and n_es == NG7 and "#" not in p7.url, f"senza rete: il vecchio indirizzo index.html#esercizi apre gli esercizi ({n_es} su {NG7})")
            if CHIAVE:
                p7.goto(U7 + "quaderno.html#cap-1"); fino(p7, "() => location.hash === '#cap-1' && document.querySelectorAll('[data-vista^=par-]').length > 0", 15000)
                check(p7.url.endswith("/nuova/quaderno.html#cap-1") and p7.locator("[data-vista^=par-]").count() > 0,
                      "senza rete: il vecchio indirizzo quaderno.html#cap-1 apre il capitolo 1 del quaderno")
                prima_t = next((t["id"] for t in TAV if t.get("id")), None)
                if prima_t:
                    p7.goto(U7 + f"pattern.html#t-{prima_t}")
                    disegnato7 = fino(p7, "() => document.querySelectorAll('.schema--figura .pt-graf svg').length > 0 && !/non si è aperto/.test((document.querySelector('.schema--figura .pt-lettura') || {}).textContent || '')", 15000)
                    check(p7.url.endswith(f"/nuova/quaderno.html#schema-{prima_t}") and disegnato7, f"senza rete: il vecchio indirizzo pattern.html#t-{prima_t} apre lo stesso schema, disegnato")
                p7.goto(U7 + "pattern.html"); fino(p7, "() => location.hash === '#schemi' && document.querySelectorAll('.c-voce[data-vista^=schema-]').length > 0", 15000)
                check(p7.url.endswith("/nuova/quaderno.html#schemi") and p7.locator(".c-voce[data-vista^=schema-]").count() == len(TAV), "senza rete: il vecchio indirizzo pattern.html apre l'elenco degli Schemi")
            check(not veri(e7), f"senza rete: nessun errore in console {veri(e7)[:3]}")
            p7.screenshot(path=str(shots / "senza-rete.png"))

            # torna la rete: tutto come prima
            srv7 = servi_su(porta7); time.sleep(1)
            # l'app riapre dov'eri (qui Esercizi, aperto prima dal vecchio indirizzo), come la 2.9.3
            p7.goto(N7 + "app.css")   # lasciata la pagina, l'app ha salvato dov'era (lo fa uscendo)
            v7s = p7.evaluate("() => (JSON.parse(localStorage.getItem('leggio-v2') || '{}').view) || 'oggi'")
            v7 = {"oggi": "home"}.get(v7s, v7s)   # dalla 3.2 la giornata salvata su «oggi» riapre la Home
            p7.goto(U7); fino(p7, "v => document.body.dataset.vista === v", 15000, v7)
            check(p7.url == N7 and vista(p7) == v7, f"tornata la rete, l'icona apre la nuova app dov'eri ({v7})")
            c7.close()

            # se la pagina che porta alla nuova app arrivasse a un indirizzo già dentro nuova/, si ferma e lo dice: niente giro in tondo
            c7c = senza_sw(); p7c = c7c.new_page(); p7c.set_default_timeout(10000)
            radice_html = (REPO / "index.html").read_text(encoding="utf-8")
            p7c.route(N7, lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=radice_html))
            giri7 = []
            p7c.on("framenavigated", lambda f: giri7.append(f.url) if f == p7c.main_frame else None)
            p7c.goto(U7); p7c.wait_for_timeout(1500)
            ferma = p7c.evaluate("() => document.documentElement.className === 'senza-rete' && getComputedStyle(document.querySelector('.rete')).display !== 'none'")
            check(ferma and len(giri7) <= 2 and p7c.url == N7, f"a prova di giro in tondo: servita dentro nuova/, la pagina dei vecchi indirizzi si ferma e chiede di riprovare ({len(giri7)} aperture)")
            c7c.close()

            # senza JavaScript i tre vecchi indirizzi portano lo stesso alla nuova app
            c7d = contesto(java_script_enabled=False, service_workers="block"); p7d = c7d.new_page(); p7d.set_default_timeout(10000)
            arrivi = {}
            for vecchia, nuova_p in (("", "nuova/"), ("quaderno.html", "nuova/quaderno.html"), ("pattern.html", "nuova/quaderno.html#schemi")):
                p7d.goto(U7 + vecchia); fino(p7d, "(u) => location.href === u", 5000, U7 + nuova_p)
                arrivi[vecchia or "/"] = p7d.url == U7 + nuova_p
            check(all(arrivi.values()), f"senza JavaScript i vecchi indirizzi portano lo stesso alla nuova app {arrivi}")
            c7d.close()
        finally:
            srv7.terminate()

        # ---------- 8. i temi e il telefono aperto ----------
        parte("8. i temi e il telefono aperto")
        # i colori come li disegna lo schermo (qualunque sia il modo di scriverli nel foglio di stile), il fondo che sta davvero
        # dietro a ogni testo e il contrasto di ogni testo visibile (4,5 sotto i 24 px, 3 sopra)
        COLORI = """(sel) => {
          const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', {willReadFrequently: true});
          const rgb = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return d[3] < 8 ? null : [d[0], d[1], d[2]]; };
          const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const fondo = el => { for (let e = el; e; e = e.parentElement){ const c = rgb(getComputedStyle(e).backgroundColor); if (c) return c; } return [255, 255, 255]; };
          const contr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
          const pagina = fondo(document.body), peggio = [];
          for (const el of document.querySelectorAll(sel || '#schermo *')){
            if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
            const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
            if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || el.closest('svg, [hidden], [aria-hidden=true], details:not([open]) > :not(summary)')) continue;   // le scritte dentro i disegni (tastiere, Schemi) le misura la prova degli Schemi
            const t = rgb(cs.color); if (!t) continue;
            const px = parseFloat(cs.fontSize), grande = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700), c = contr(t, fondo(el));
            if (c < (grande ? 3 : 4.5)) peggio.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} «${el.textContent.trim().slice(0, 24)}» ${c.toFixed(2)}`);
          }
          return {pagina, peggio};
        }"""
        COME = """() => ({modo: document.documentElement.getAttribute('data-modo') || 'auto',
          barre: [...document.querySelectorAll('meta[name=theme-color]')].map(m => m.getAttribute('content')),
          premuti: [...document.querySelectorAll('[data-act=tema][aria-pressed=true]')].map(b => b.dataset.valore),
          memoria: (() => { try { return (JSON.parse(localStorage.getItem('leggio-nuova') || '{}') || {}).tema || null; } catch (e) { return 'rotto'; } })()})"""
        FONDO8 = {"chiaro": [247, 243, 234], "scuro": [20, 18, 16], "seppia": [245, 236, 214]}     # la carta dell'Edizione
        BARRA8 = {"chiaro": "#F7F3EA", "scuro": "#141210", "seppia": "#F5ECD6"}
        vicino = lambda a, b: a is not None and all(abs(x - y) <= 2 for x, y in zip(a, b))
        def oggi8(pg):
            """Riapre l'app sulla Home. Senza «#home» riaprirebbe dov'eri (qui, dopo un esercizio, Esercizi), come la 2.9.3."""
            pg.goto("about:blank"); pg.goto(NUOVA + "#home"); fino(pg, "() => document.body.dataset.vista === 'home'")
        c8 = senza_sw(); p8 = c8.new_page(); p8.set_default_timeout(10000); e8 = ascolta(p8)
        semina(p8, cur=BLOCCHI.index(SESSIONE[0])); p8.goto(NUOVA); fino(p8, "() => document.body.dataset.vista === 'home'")
        barre_auto = p8.evaluate(COME)["barre"]
        p8.locator("[data-act=altro]").first.click(); fino(p8, "() => document.querySelectorAll('[data-act=tema][data-valore]').length === 4")
        scelte8 = p8.evaluate("() => [...document.querySelectorAll('[data-act=tema][data-valore]')].map(b => b.dataset.valore)")
        check(scelte8 == ["auto", "chiaro", "scuro", "seppia"] and p8.evaluate(COME)["premuti"] == ["auto"], f"tema: in «Altro» quattro scelte, Automatico di partenza {scelte8}")
        guai8, contrasti = [], {}
        es_tempo = next((e["id"] for e in LIB["esercizi"] if a_tempo(e)), None)
        for t in ("chiaro", "scuro", "seppia", "auto"):
            if vista(p8) != "altro":
                oggi8(p8); p8.locator("[data-act=altro]").first.click(); fino(p8, "() => document.body.dataset.vista === 'altro'")
            p8.locator(f"[data-act=tema][data-valore={t}]").click(); p8.wait_for_timeout(250)
            come = p8.evaluate(COME); col = p8.evaluate(COLORI)
            atteso_fondo = FONDO8.get(t, FONDO8["chiaro"])        # Automatico, con il telefono in chiaro
            atteso_barre = [BARRA8[t]] * len(barre_auto) if t in BARRA8 else barre_auto
            if come["modo"] != t or come["premuti"] != [t] or come["memoria"] != (None if t == "auto" else t) or come["barre"] != atteso_barre or not vicino(col["pagina"], atteso_fondo):
                guai8.append(f"{t}: {come} fondo {col['pagina']}")
            # il contrasto su sei schermate: Altro, la Home, i blocchi di oggi, un esercizio coi gradini, prima di un blocco (la
            # tastiera) e il quaderno (la notazione)
            peggio = [f"altro: {x}" for x in col["peggio"]]
            oggi8(p8)
            peggio += [f"home: {x}" for x in p8.evaluate(COLORI)["peggio"]]
            p8.locator(".continua__adesso [data-act=oggi]").click(); fino(p8, "() => document.body.dataset.vista === 'oggi'")
            peggio += [f"oggi: {x}" for x in p8.evaluate(COLORI)["peggio"]]
            if es_tempo:
                apri_esercizio(p8, es_tempo); fino(p8, "() => document.body.dataset.vista === 'prima'")
                p8.wait_for_timeout(600); peggio += [f"prima: {x}" for x in p8.evaluate(COLORI)["peggio"]]
                torna_a_esercizi(p8); peggio += [f"gradini: {x}" for x in p8.evaluate(COLORI)["peggio"]]
            if CHIAVE:
                p8.goto(NUOVA + "quaderno.html#chiave=" + CHIAVE); fino(p8, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
                q_vai(p8, "par-1.1"); fino(p8, "() => !!document.querySelector('#q-titolo')"); p8.wait_for_timeout(500)
                if p8.evaluate("() => document.documentElement.getAttribute('data-modo') || 'auto'") != t: guai8.append(f"{t}: il quaderno non ha lo stesso tema")
                peggio += [f"quaderno: {x}" for x in p8.evaluate(COLORI)["peggio"]]
                oggi8(p8)
            contrasti[t] = peggio
            p8.screenshot(path=str(shots / f"tema-{t}.png"))
        check(not guai8, f"tema: ogni scelta cambia il fondo, il colore della barra del telefono e resta salvata; Automatico la toglie {guai8[:3]}")
        check(not any(contrasti.values()), "tema: in ognuno dei quattro temi ogni testo si legge (contrasto AA) nella Home, nei blocchi di oggi, in Altro, nei gradini, prima di un blocco e nel quaderno " + str({t: v[:3] for t, v in contrasti.items() if v}))
        # Automatico segue il telefono anche mentre la pagina è aperta
        p8.emulate_media(color_scheme="dark"); p8.wait_for_timeout(300)
        check(vicino(p8.evaluate(COLORI)["pagina"], FONDO8["scuro"]), "tema: con Automatico, se il telefono passa allo scuro la pagina lo segue")
        p8.emulate_media(color_scheme="light")
        # la scelta vale in tutta l'app: fatta in «Altro», il quaderno la ha già dal primo disegno (nel quaderno non si sceglie)
        if CHIAVE:
            def tema_nel_quaderno(t):
                p8.goto(NUOVA + "#home"); fino(p8, "() => document.body.dataset.vista === 'home'")
                p8.locator("[data-act=altro]").first.click(); fino(p8, "() => document.body.dataset.vista === 'altro'")
                p8.locator(f"[data-act=tema][data-valore={t}]").click(); p8.wait_for_timeout(200)
                p8.goto(NUOVA + "quaderno.html#sommario", wait_until="domcontentloaded")
                subito_ = p8.evaluate("() => document.documentElement.getAttribute('data-modo')")
                fino(p8, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
                return subito_, p8.evaluate("() => document.documentElement.getAttribute('data-modo')"), p8.locator("[data-act=tema]").count()
            q_seppia, q_scuro = tema_nel_quaderno("seppia"), tema_nel_quaderno("scuro")
            check(q_seppia == ("seppia", "seppia", 0) and q_scuro == ("scuro", "scuro", 0),
                  f"tema: scelto in «Altro» vale nel quaderno, già dal primo disegno; nel quaderno non si sceglie ({q_seppia}, {q_scuro})")
            # sulla carta il tema non conta: con lo scuro scelto escono gli stessi colori che con il chiaro, inchiostro scuro su foglio bianco
            CARTA8 = """() => { const cv = document.createElement('canvas').getContext('2d');
              const rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
              const sel = ['body', '.q-carta .q-foglio p:not(.q-c-corsa)', '.q-carta .q-foglio .q-c-corsa', '.q-carta .q-foglio h2', '.q-carta .q-foglio h3',
                           '.q-carta .q-foglio li', '.q-carta .q-foglio figcaption', '.q-carta .q-foglio th', '.q-carta .q-foglio td'];
              return sel.map(s => { const e = document.querySelector(s); if (!e) return [s, null, null]; const cs = getComputedStyle(e); return [s, rgb(cs.color), rgb(cs.backgroundColor)]; }); }"""
            def carta8(pg):
                pg.emulate_media(media="print"); pg.wait_for_timeout(300)
                r = pg.evaluate(CARTA8), pg.evaluate(COLORI, ".q-carta .q-foglio p, .q-carta .q-foglio h2, .q-carta .q-foglio h3")
                pg.emulate_media(media="screen"); return r
            p8.goto(NUOVA + "quaderno.html#stampa"); fino(p8, "() => !!document.querySelector('.q-carta .q-foglio')", 15000)
            (scuro8, col_s), modo_s = carta8(p8), p8.evaluate("() => document.documentElement.getAttribute('data-modo')")
            p8.evaluate("() => LeggioTema.scegli('chiaro')"); p8.wait_for_timeout(200)
            chiaro8, _ = carta8(p8)
            p8.evaluate("() => LeggioTema.scegli('scuro')")
            testo8 = next((x[1] for x in scuro8 if x[0].endswith("p:not(.q-c-corsa)")), None)
            check(modo_s == "scuro" and scuro8 == chiaro8 and vicino(col_s["pagina"], [255, 255, 255]) and testo8 and max(testo8[:3]) < 60 and not col_s["peggio"],
                  f"tema: con lo scuro scelto, sulla carta escono gli stessi colori che con il chiaro: foglio bianco, inchiostro nero (fondo {col_s['pagina']}, testo {testo8[:3] if testo8 else None}"
                  + ("" if scuro8 == chiaro8 else f", diversi: {[(a[0], a[1:], b[1:]) for a, b in zip(scuro8, chiaro8) if a != b][:3]}") + ")")
        check(not veri(e8), f"temi: nessun errore in console {veri(e8)[:3]}")
        c8.close()

        # il telefono aperto: due metà, ognuna con il suo compito
        W2, H2 = 1088, 678
        c8b = senza_sw(viewport={"width": W2, "height": H2}, device_scale_factor=1, is_mobile=False); p8b = c8b.new_page(); p8b.set_default_timeout(10000); e8b = ascolta(p8b)
        semina(p8b, cur=BLOCCHI.index(SESSIONE[0])); p8b.goto(NUOVA); fino(p8b, "() => document.body.dataset.vista === 'home' && document.querySelector('#dx').children.length > 0")
        META = """() => { const a = document.querySelector('#sx').getBoundingClientRect(), b = document.querySelector('#dx').getBoundingClientRect();
          return {sx: [Math.round(a.left), Math.round(a.right)], dx: [Math.round(b.left), Math.round(b.right)], testo_dx: document.querySelector('#dx').innerText.slice(0, 400)}; }"""
        piano8 = lambda x: " ".join(str(x).split()).lower()   # lo schermo può andare a capo o scrivere in maiuscoletto
        m8 = p8b.evaluate(META); primo8 = SESSIONE[0]["titolo"]
        check(m8["sx"][1] <= m8["dx"][0] + 1 and m8["sx"][1] - m8["sx"][0] > 300 and m8["dx"][1] - m8["dx"][0] > 300 and piano8(primo8) in piano8(m8["testo_dx"]) and not p8b.evaluate(STORTO),
              f"telefono aperto, Home: a sinistra la Home, a destra i blocchi di oggi, col primo («{primo8}») {m8['sx']} {m8['dx']}")
        p8b.screenshot(path=str(shots / "aperto-oggi.png"))
        p8b.locator("[data-act=altro]").first.click(); fino(p8b, "() => document.body.dataset.vista === 'altro'")
        check("Altro" in p8b.locator("#dx").inner_text() and p8b.locator("#sx [data-act=altro][aria-current=page]").count() == 1 and p8b.locator("#dx [data-act=tema]").count() == 4,
              "telefono aperto, Altro: si apre a destra, e a sinistra la riga resta segnata")
        p8b.goto(NUOVA + "#esercizi"); fino(p8b, "() => document.body.dataset.vista === 'esercizi' && document.querySelector('#dx').children.length > 0")
        GV8 = [g for _, gs in gruppi_visibili(False) for g in gs]
        primo_g8 = piano8(GV8[0]["titolo"]) in piano8(p8b.locator("#dx").inner_text())
        g8 = GV8[min(3, len(GV8) - 1)]
        p8b.locator(f"#sx [data-act=gruppo][data-id='{g8['id']}']").click(); p8b.wait_for_timeout(600)
        check(primo_g8 and vista(p8b) == "esercizi" and piano8(g8["titolo"]) in piano8(p8b.locator("#dx").inner_text()) and p8b.locator(f"#sx [data-act=gruppo][data-id='{g8['id']}'][aria-current=true]").count() == 1,
              f"telefono aperto, Esercizi: a destra i gradini del primo; toccato «{g8['titolo']}», si vedono i suoi accanto all'elenco, che resta")
        p8b.screenshot(path=str(shots / "aperto-esercizi.png"))
        if CHIAVE:
            p8b.goto(NUOVA + "quaderno.html#chiave=" + CHIAVE); fino(p8b, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
            lato0 = p8b.evaluate("() => document.querySelector('#sx').dataset.lato")
            q_vai(p8b, "par-1.1"); fino(p8b, "() => document.querySelector('#sx').dataset.lato === 'cap-1'")
            m8q = p8b.evaluate(META)
            titolo11 = next((s.get("titolo", "") for _, s in PAR if str(s.get("num")) == "1.1"), "")
            check(lato0 == "indice" and m8q["sx"][1] <= m8q["dx"][0] + 1 and p8b.locator("#sx [aria-current=page]").count() >= 1 and (not titolo11 or piano8(titolo11) in piano8(m8q["testo_dx"])) and not p8b.evaluate(STORTO),
                  "telefono aperto, quaderno: a sinistra l'indice, poi i paragrafi del capitolo con quello aperto segnato; a destra la pagina")
            p8b.screenshot(path=str(shots / "aperto-quaderno.png"))
            # la carta è la stessa da chiuso e da aperto
            q_vai(p8b, "stampa"); fino(p8b, "() => !!document.querySelector('.q-carta .q-foglio')")
            fogli_aperto = len(re.findall(rb"/Type\s*/Page\b(?!s)", p8b.pdf(format="A4", prefer_css_page_size=True, print_background=True)))
            c8c = senza_sw(); p8c = c8c.new_page(); p8c.set_default_timeout(10000)
            p8c.goto(NUOVA + "quaderno.html#chiave=" + CHIAVE); fino(p8c, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
            q_vai(p8c, "stampa"); fino(p8c, "() => !!document.querySelector('.q-carta .q-foglio')")
            fogli_chiuso = len(re.findall(rb"/Type\s*/Page\b(?!s)", p8c.pdf(format="A4", prefer_css_page_size=True, print_background=True)))
            c8c.close()
            check(fogli_aperto == fogli_chiuso and fogli_aperto > 0, f"stampa: dal telefono aperto escono gli stessi fogli che da chiuso ({fogli_aperto} e {fogli_chiuso})")
        check(not veri(e8b), f"telefono aperto: nessun errore in console {veri(e8b)[:3]}")
        c8b.close()

        # ---------- 9. quando qualcosa va storto ----------
        parte("9. quando qualcosa va storto")
        # prima apertura senza rete: lo dice, e «Riprova» la porta in vita senza ricaricare
        c9 = senza_sw(); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
        rete9 = {"giu": True}
        c9.route("**/piano.json*", lambda r: r.abort() if rete9["giu"] else r.continue_())
        c9.route("**/esercizi.json*", lambda r: r.abort() if rete9["giu"] else r.continue_())
        c9.route("**/percorso.json*", lambda r: r.abort() if rete9["giu"] else r.continue_())
        p9.goto(NUOVA); fino(p9, "() => document.body.dataset.vista === 'benvenuto'", 10000)   # un telefono nuovo: prima il benvenuto
        p9.locator("[data-act=accogli]").click(); fino(p9, "() => !!document.querySelector('[data-act=riprova]')", 10000)
        dice9 = "La seduta non si è caricata" in p9.locator("#sx").inner_text()   # col percorso la sessione si chiama seduta
        rete9["giu"] = False
        p9.locator("[data-act=riprova]").first.click(); fino(p9, "() => !!document.querySelector('[data-act=inizia]')", 10000)
        p9.wait_for_timeout(600)   # «Inizia» compare dove era «Riprova»: un secondo tocco entro mezzo secondo nello stesso punto l'app lo ignora apposta
        p9.locator("[data-act=inizia]").first.click(); fino(p9, "() => ['prima', 'mano'].includes(document.body.dataset.vista)", 5000)
        check(dice9 and vista(p9) in ("prima", "mano"), "prima apertura senza rete: dopo il benvenuto dice che la sessione non si è caricata; con «Riprova» arriva e i comandi funzionano, senza ricaricare")
        check(not veri(e9), f"prima apertura senza rete: nessun errore in console {veri(e9)[:3]}")
        c9.close()

        # una sessione nuova che chiama un esercizio che non c'è: resta quella di prima, e lo dice
        c9 = senza_sw(); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
        semina(p9, cur=BLOCCHI.index(SESSIONE[0]))
        p9.evaluate("([p, l]) => { localStorage.setItem('leggio-piano-cache', p); localStorage.setItem('leggio-esercizi-cache', l); }",
                    [json.dumps(PIANO, ensure_ascii=False), json.dumps(LIB, ensure_ascii=False)])
        rotto = json.loads(json.dumps(PIANO)); rotto["versione"] = str(rotto.get("versione", "")) + "-rotta"; rotto["sessione"] = list(rotto["sessione"]) + ["esercizio-che-non-c-e"]
        c9.route("**/piano.json*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(rotto, ensure_ascii=False)))
        p9.goto(NUOVA); fino(p9, "() => !!document.querySelector('.c-avviso[data-tono=attenzione]')", 10000)
        avviso9 = p9.locator(".c-avviso[data-tono=attenzione]").inner_text() if p9.locator(".c-avviso[data-tono=attenzione]").count() else ""
        prima9 = p9.evaluate("() => JSON.parse(localStorage.getItem('leggio-piano-cache') || '{}').versione")
        titoli9 = p9.locator("#sx").inner_text()
        check("resta quella di prima" in avviso9 and prima9 == PIANO.get("versione") and SESSIONE[0]["titolo"].split()[0] in titoli9,
              "sessione nuova che chiama un esercizio che non c'è: resta quella di prima, e un avviso lo dice con «Riprova»")
        check(not veri(e9), f"sessione rotta: nessun errore in console {veri(e9)[:3]}")
        c9.close()

        # dati rovinati sul telefono: l'app si apre lo stesso, tiene ciò che si legge e i campi che non conosce
        ROVINATI = [
            ("illeggibili", {"leggio-v2": "{non è json", "leggio-diario": "[1, 2,", "leggio-nuova": "[]", "leggio-spunte": "{", "leggio-ordine": "boh", "leggio-copiato-fino": "ieri"}),
            ("del tipo sbagliato", {"leggio-v2": None, "leggio-diario": json.dumps({"a": 1}), "leggio-nuova": json.dumps({"tema": 7, "quaderno": "x", "visto": []}),
                                    "leggio-spunte": json.dumps([1, 2]), "leggio-ordine": json.dumps({"x": 1}), "leggio-copiato-fino": "12"}),
        ]
        for nome9, valori in ROVINATI:
            c9 = senza_sw(); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
            semina(p9, cur=0)
            if valori.get("leggio-v2") is None:   # la giornata di oggi, con campi conosciuti del tipo sbagliato e uno che la nuova app non conosce
                giorno9 = p9.evaluate("() => JSON.parse(localStorage.getItem('leggio-v2')).day")
                valori = dict(valori, **{"leggio-v2": json.dumps({"day": giorno9, "view": 7, "cur": "x", "done": [], "bpm": None, "rep": "a", "scala": 5, "val": {"x": {}},
                                                                   "played": {"perno": "tanto"}, "snd": "si", "nota": 3, "campo_di_domani": {"resta": True}})})
            p9.evaluate("(v) => { for (const [k, x] of Object.entries(v)) localStorage.setItem(k, x); }", valori)
            p9.goto(NUOVA); fino(p9, "() => document.body.dataset.vista === 'home' && !!document.querySelector('[data-act=inizia]')", 10000)
            ok9 = vista(p9) == "home" and not p9.evaluate(STORTO)
            p9.goto(NUOVA + "#esercizi"); fino(p9, "() => document.querySelectorAll('#sx [data-act=gruppo]').length > 0", 10000)
            ok9 = ok9 and p9.locator("#sx [data-act=gruppo]").count() == sum(len(gs) for _, gs in gruppi_visibili(False))
            p9.locator(".c-barra [data-act=home]").first.click(); fino(p9, "() => document.body.dataset.vista === 'home'")
            p9.locator("[data-act=inizia]").first.click(); fino(p9, "() => ['prima', 'mano'].includes(document.body.dataset.vista)", 5000)
            ok9 = ok9 and vista(p9) in ("prima", "mano")
            if CHIAVE:
                p9.goto(NUOVA + "quaderno.html#chiave=" + CHIAVE); fino(p9, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
                ok9 = ok9 and p9.locator("[data-vista^=cap-]").count() > 0 and not p9.evaluate(STORTO)
            p9.goto(NUOVA); fino(p9, "() => !!document.body.dataset.vista"); p9.wait_for_timeout(300)     # riapre dov'eri (il blocco)
            if nome9 == "del tipo sbagliato":
                ok9 = ok9 and p9.evaluate("() => (JSON.parse(localStorage.getItem('leggio-v2') || '{}').campo_di_domani || {}).resta === true")
            check(ok9, f"dati {nome9} sul telefono: Home, Esercizi, un blocco e il quaderno si aprono lo stesso" + (", e il campo che l'app non conosce resta" if nome9 == "del tipo sbagliato" else ""))
            check(not veri(e9), f"dati {nome9}: nessun errore in console {veri(e9)[:3]}")
            c9.close()

        if CHIAVE:
            # il quaderno aperto dal link quando il file non arriva: «Riprova» lo apre e la chiave del link resta salvata
            c9 = senza_sw(); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
            file9 = {"giu": True}
            c9.route("**/quaderno.cifrato.json*", lambda r: r.abort() if file9["giu"] else r.continue_())
            p9.goto(NUOVA + "quaderno.html#chiave=" + CHIAVE); fino(p9, "() => !!document.querySelector('[data-act=riprova]')", 10000)
            senza9 = p9.locator("[data-act=riprova]").count() == 1 and "chiave=" not in p9.url
            file9["giu"] = False
            p9.locator("[data-act=riprova]").first.click(); fino(p9, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
            check(senza9 and p9.locator("[data-vista^=cap-]").count() > 0 and p9.evaluate(CHIAVE_SALVATA, CHIAVE),
                  "quaderno dal link del maestro senza il file: lo dice con «Riprova»; tornata la rete si apre con la chiave del link, che resta salvata")
            check(not veri(e9), f"quaderno senza il file: nessun errore in console {veri(e9)[:3]}")
            c9.close()
            # un link con una chiave sbagliata non cancella quella giusta già salvata
            c9 = senza_sw(); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
            p9.goto(NUOVA + "app.css"); p9.evaluate("(k) => localStorage.setItem('leggio-chiave', k)", CHIAVE)
            sbagliata = ("A" if CHIAVE[0] != "A" else "B") + CHIAVE[1:]
            p9.goto(NUOVA + "quaderno.html#chiave=" + sbagliata); fino(p9, "() => document.querySelectorAll('[data-vista^=cap-]').length > 0", 15000)
            check(p9.locator("[data-vista^=cap-]").count() > 0 and p9.evaluate(CHIAVE_SALVATA, CHIAVE),
                  "un link con una chiave sbagliata apre lo stesso il quaderno con quella salvata, che resta")
            check(not veri(e9), f"chiave sbagliata nel link: nessun errore in console {veri(e9)[:3]}")
            c9.close()

        # testo ingrandito dal telefono (carattere di base al 130% e al 200%): niente esce di lato, la barra in basso si legge tutta
        for pct in (130, 200):
            c9 = senza_sw(viewport={"width": 554, "height": 739}, device_scale_factor=1); p9 = c9.new_page(); p9.set_default_timeout(10000); e9 = ascolta(p9)
            c9.new_cdp_session(p9).send("Page.setFontSizes", {"fontSizes": {"standard": round(16 * pct / 100), "fixed": round(13 * pct / 100)}})
            semina(p9, cur=BLOCCHI.index(SESSIONE[0])); p9.goto(NUOVA); fino(p9, "() => document.body.dataset.vista === 'home'")
            radice9 = p9.evaluate("() => parseFloat(getComputedStyle(document.documentElement).fontSize)")
            barra9 = p9.evaluate("""() => { const b = document.querySelector('.sezioni, nav.c-barra'); if (!b) return ['nessuna barra'];
              return [...b.querySelectorAll('.c-barra__voce')].filter(v => { const r = v.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(v); const t = g.getBoundingClientRect();
                return r.right > innerWidth + 1 || r.left < -1 || t.right > r.right + 1 || t.left < r.left - 1; }).map(v => v.textContent.trim()); }""")
            storto9 = p9.evaluate(STORTO)
            p9.locator("[data-act=inizia]").first.click(); fino(p9, "() => ['prima', 'mano'].includes(document.body.dataset.vista)", 5000)
            storto9 += p9.evaluate(STORTO)
            check(radice9 >= 16 * pct / 100 - 1 and not barra9 and not storto9, f"testo ingrandito al {pct}%: la Home e il primo blocco stanno nello schermo, la barra in basso si legge tutta (carattere di base {radice9:g} px) {barra9[:3]} {storto9[:3]}")
            check(not veri(e9), f"testo ingrandito al {pct}%: nessun errore in console {veri(e9)[:3]}")
            c9.close()

        # ---------- 10. i contratti dei tipi di schermata ----------
        parte("10. i contratti dei tipi di schermata")
        import contratti as CT
        pa = b.new_page(); spie10 = CT.autoprova(pa); pa.close()
        check(not spie10, f"contratti: ogni spia scatta sul suo errore voluto e la pagina pulita passa {spie10[:3]}")
        if not spie10:
            viste10 = [v for t in CT.TIPI["tipi"] for v in t["viste"]]
            if not CHIAVE: print("SALTATO  i contratti delle viste del quaderno: manca LEGGIO_CHIAVE", flush=True)
            guai10, misurate = [], CT.misura(b, NUOVA, CHIAVE)
            for t, v, m, es, err in misurate:
                ko = [e for e in es if not e["ok"]]
                if ko or err: guai10.append(f"{t['nome']} ({v}): " + "; ".join(f"{e['controllo']} {e['misura']} (tetto {'≤' if e['verso'] == 'max' else '≥'} {e['tetto']})" for e in ko) + (f" errori {err[:1]}" if err else ""))
            check(not guai10 and len(misurate) == len(viste10), f"contratti: {len(misurate)} viste campione dei {len(CT.TIPI['tipi'])} tipi di schermata, ognuna nei tetti del suo tipo (parole, comandi, stili, accento, riquadri, testo, altezza) {guai10[:4]}")
        b.close()
finally:
    srv.terminate()
print(f"durata: {int(time.time() - T0)} s", flush=True)
if VELOCE: print("PROVA VELOCE, non vale come collaudo: " + ("nessun errore" if ok else "CI SONO ERRORI"))
else: print("TUTTO OK" if ok else "CI SONO ERRORI")
sys.exit((2 if VELOCE else 0) if ok else 1)
