"""Controlli di costruzione su pattern.json (schema 2) e sui motori di Pattern.
- ogni tavola ha i campi, un gruppo che esiste, un disegno per la miniatura, un motore che esiste con la sua prova;
- spia delle parole vietate (regola 3 di pattern/LEGGIMI.md): nessun termine di matematica nei testi di pattern.json
  né nelle scritte dei motori e dei disegni comuni;
- voce impersonale e nessun nome di persona;
- il service worker della nuova app (nuova/sw.js, scritto da nuova/strumenti/versione.py) elenca tutti i motori e solo file che esistono.
Uso: python3 tests/pattern_dati.py   (con LEGGIO_CHIAVE controlla anche che i paragrafi citati esistano nel quaderno)."""
import hashlib, json, os, pathlib, re, sys

REPO = pathlib.Path(__file__).resolve().parent.parent
DATI = pathlib.Path(os.environ.get("LEGGIO_DATI") or REPO / "cenno" / "dati").resolve()   # i dati vivi; la radice è del Leggio vecchio, fermo
APP, NEL_SW = ("nuova", "../pattern.json") if DATI == REPO else ("cenno", "./dati/pattern.json")   # l'app che legge quei dati, e come li elenca
VOCE = re.compile(r"\b(maestro|insegnante|a lezione|il prof)\b", re.I)   # voce impersonale
# Regola 3: la matematica non si vede. Parole intere (anche al plurale), simboli e scritture da formula.
VIETATE = re.compile(r"\b(rett[ae]|pendenz[ae]|intercett[ae]|ass[ei]|funzion[ei]|formul[ae]|modulo|logaritm\w*|esponenzial\w*|successioni?|probabilit[àa]|traslazion[ei]|"
                     r"parametr[oi]|coordinat[ae]|cartesian\w*|ascisse?|ordinat[ae]|derivat[ae]|integral[ei]|vettor[ei]|matric[ei]|"
                     r"analisi matematica|algebra|geometria analitica|universit[àa]|corso di laurea)\b"
                     r"|[⌊⌋⌈⌉≡∑∫√]|\b[a-zA-Z]\s*=\s*[-−]?\d|\by\s*=|\bf\(|\bmod\s*12\b", re.I)
# Nomi di persona da non scrivere mai: il repository è pubblico, quindi qui ci sono solo le loro impronte (sha256, primi 16 caratteri)
NOMI_H = {"12141ce5eaacba5d", "5705a82920cee05c", "5dfd46e27a5e3e8e", "5f3d6952c5c5e220", "707a679aac35b386", "a5788efaac0c6f8d", "c10e16860a916580", "e4c2eed8a6df0147", "f19cb2e90d327cf8"}
def nome_vietato(testo):
    return next((w for w in re.findall(r"[^\W\d_]+", testo.lower()) if hashlib.sha256(w.encode()).hexdigest()[:16] in NOMI_H), None)
CAMPI = ("id", "gruppo", "titolo", "serve", "disegno", "par", "motore", "tastiera")
AMMESSI = set(CAMPI) | {"param"}
TITOLO_MAX, SERVE_MAX, TASTIERA_MAX = 60, 120, 260

def disegni(repo):
    m = re.search(r"const DISEGNI = \[([^\]]*)\]", (repo / "pattern" / "grafico.js").read_text(encoding="utf-8"))
    return set(re.findall(r'"([a-z]+)"', m.group(1))) if m else set()

def scritte_js(testo):
    """Le scritte di un file js che possono arrivare sullo schermo: le stringhe con almeno una parola di 3 lettere (i commenti no)."""
    senza = re.sub(r"/\*.*?\*/", "", testo, flags=re.S)
    senza = "\n".join(re.sub(r"(^|[^:\"'`\\])//.*$", r"\1", r) for r in senza.splitlines())
    out = []
    for m in re.finditer(r'"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'|`((?:[^`\\]|\\.)*)`', senza):
        s = next(g for g in m.groups() if g is not None)
        if re.search(r"[A-Za-zÀ-ú]{3,}", s): out.append(s)
    return out

def parole_vietate(testo):
    return [m.group(0) for m in VIETATE.finditer(testo)]

def testi(t):
    return [x for x in (t.get("titolo"), t.get("serve"), t.get("tastiera")) if isinstance(x, str)]

def problemi(dati, repo=REPO, paragrafi=None):
    """Lista dei difetti (vuota = tutto a posto). paragrafi: insieme dei numeri di paragrafo del quaderno, se disponibile."""
    P, visti = [], set()
    if dati.get("schema") != 2: P.append("schema diverso da 2")
    gr = dati.get("gruppi")
    if not isinstance(gr, list) or not gr or not all(isinstance(g, dict) and g.get("id") and g.get("titolo") for g in gr): P.append("«gruppi» mancante o senza id e titolo")
    gruppi = {g.get("id") for g in gr or [] if isinstance(g, dict)}
    DIS = disegni(repo)
    # l'elenco per l'uso senza rete: quello dell'app che legge questi dati (gli Schemi stanno nel quaderno e negli esercizi), senza il «?v=…»
    sw = (repo / APP / "sw.js").read_text(encoding="utf-8")
    ma = re.search(r"const ASSETS = \[(.*?)\];", sw, re.S)
    elenco = {re.sub(r"\?.*$", "", u) for u in re.findall(r"'(\.\.?/[^']*)'", ma.group(1))} if ma else set()
    in_sw = {m.group(1) for m in (re.fullmatch(r"\.\./pattern/motori/([a-z0-9-]+)\.js", u) for u in elenco) if m}
    for f in (NEL_SW, "../pattern/nucleo.js", "../pattern/grafico.js", "../vendor/abcjs-basic-min.js"):
        if f not in elenco: P.append(f"{APP}/sw.js: manca {f} tra i file per l'uso senza rete")
    # il service worker installa tutto o niente: un file elencato che non esiste bloccherebbe ogni aggiornamento dell'app
    for u in sorted(elenco):
        if u != "./" and not (repo / APP / u).exists(): P.append(f"{APP}/sw.js elenca {u}, che non esiste: l'app non si aggiornerebbe più")
    su_disco = {f.stem for f in (repo / "pattern" / "motori").glob("*.js")}
    # il Leggio vecchio è fermo: un motore nuovo, nato per l'altro, può mancare dal suo elenco
    if (in_sw - su_disco) if APP == "nuova" else (in_sw != su_disco): P.append(f"{APP}/sw.js: i motori in elenco non coincidono con i file in pattern/motori ({sorted(in_sw ^ su_disco)}): si rifà con {APP}/strumenti/versione.py")
    # spia delle parole vietate: testi generali e gruppi
    for x in [dati.get("intro", ""), dati.get("nota", "")] + [g.get("titolo", "") for g in gr or [] if isinstance(g, dict)]:
        for w in parole_vietate(x): P.append(f"testo generale: parola vietata «{w}»")
        if nome_vietato(x): P.append("testo generale: nome di persona")
    for t in dati.get("tavole", []):
        i = t.get("id", "?")
        for c in CAMPI:
            if not t.get(c): P.append(f"{i}: manca «{c}»")
        for c in t:
            if c not in AMMESSI: P.append(f"{i}: campo «{c}» non previsto dallo schema 2")
        if not re.fullmatch(r"[a-z0-9-]+", str(i)): P.append(f"{i}: id non valido")
        if i in visti: P.append(f"{i}: id ripetuto")
        visti.add(i)
        if t.get("gruppo") not in gruppi: P.append(f"{i}: gruppo «{t.get('gruppo')}» non in elenco")
        if t.get("disegno") not in DIS: P.append(f"{i}: disegno «{t.get('disegno')}» non è tra {sorted(DIS)}")
        if "param" in t and not isinstance(t["param"], dict): P.append(f"{i}: «param» deve essere un oggetto")
        m = str(t.get("motore", ""))
        if not re.fullmatch(r"[a-z0-9-]+", m) or not (repo / "pattern" / "motori" / f"{m}.js").exists(): P.append(f"{i}: il motore «{m}» non esiste")
        elif m not in in_sw: P.append(f"{i}: {APP}/sw.js non ha il motore «{m}» in elenco (senza rete lo schema non si aprirebbe)")
        if m and not (repo / "tests" / "pattern" / f"{m}.test.js").exists(): P.append(f"{i}: il motore «{m}» non ha una prova in tests/pattern/")
        for p in t.get("par", []):
            if not re.fullmatch(r"\d+\.\d+", str(p)): P.append(f"{i}: paragrafo «{p}» scritto male")
            elif paragrafi is not None and p not in paragrafi: P.append(f"{i}: il paragrafo §{p} non esiste nel quaderno")
        if len(t.get("titolo", "")) > TITOLO_MAX: P.append(f"{i}: titolo oltre {TITOLO_MAX} caratteri")
        if len(t.get("serve", "")) > SERVE_MAX: P.append(f"{i}: «serve» oltre {SERVE_MAX} caratteri: una riga, una domanda di chi suona")
        if len(t.get("tastiera", "")) > TASTIERA_MAX: P.append(f"{i}: «tastiera» oltre {TASTIERA_MAX} caratteri: un gesto solo")
        for x in testi(t):
            v = VOCE.search(x)
            if v: P.append(f"{i}: voce non da manuale («{v.group(0)}»)")
            for w in parole_vietate(x): P.append(f"{i}: parola vietata «{w}»")
            if nome_vietato(x): P.append(f"{i}: nome di persona in un testo")
            if x.count("**") % 2: P.append(f"{i}: grassetto non chiuso in «{x[:30]}…»")
    # spia delle parole vietate sulle scritte dei motori e dei disegni comuni
    for f in sorted((repo / "pattern" / "motori").glob("*.js")) + [repo / "pattern" / "grafico.js", repo / "pattern" / "nucleo.js"]:
        for x in scritte_js(f.read_text(encoding="utf-8")):
            for w in parole_vietate(x): P.append(f"{f.relative_to(repo)}: parola vietata «{w}» in una scritta")
            if nome_vietato(x): P.append(f"{f.relative_to(repo)}: nome di persona in una scritta")
    return P

def paragrafi_del_quaderno():
    if not os.environ.get("LEGGIO_CHIAVE", "").strip(): return None
    sys.path.insert(0, str(REPO / "tools"))
    import quaderno as QT
    return {str(s["num"]) for l in QT.decifra()["lezioni"] for s in l.get("sezioni", [])}

def spie():
    """Le spie devono scattare su errori voluti: se una non scatta, il controllo non vale niente."""
    import copy
    d0 = json.loads((DATI / "pattern.json").read_text(encoding="utf-8")); out = []
    def guasta(f):
        d = copy.deepcopy(d0); f(d); return problemi(d)
    casi = [("parola vietata nel «serve»", lambda d: d["tavole"][0].update(serve="La retta della scala"), "parola vietata"),
            ("formula nel gesto", lambda d: d["tavole"][0].update(tastiera="Metti c = 5 e suona"), "parola vietata"),
            ("simbolo ⌊ ⌋", lambda d: d["tavole"][0].update(titolo="⌊12k/7⌋"), "parola vietata"),
            ("corso universitario", lambda d: d["tavole"][0].update(serve="Come in analisi matematica"), "parola vietata"),
            ("voce non da manuale", lambda d: d["tavole"][0].update(tastiera="Il maestro dice così."), "voce"),
            ("gruppo inventato", lambda d: d["tavole"][0].update(gruppo="nessuno"), "gruppo"),
            ("motore inesistente", lambda d: d["tavole"][0].update(motore="inesistente"), "non esiste"),
            ("campo vecchio «guida»", lambda d: d["tavole"][0].update(guida={}), "non previsto")]
    for nome, f, atteso in casi:
        if not any(atteso in x for x in guasta(f)): out.append(f"la spia «{nome}» non scatta")
    if not parole_vietate("Funzione esponenziale") or parole_vietate("la scala di do maggiore, 3 diesis, dito 1"): out.append("la spia delle parole vietate sbaglia sui casi di prova")
    if not any("retta" in x for x in scritte_js('const a = "la retta"; // retta nel commento\n')) or scritte_js("// la retta\n"): out.append("la lettura delle scritte js sbaglia")
    return out

if __name__ == "__main__":
    d = json.loads((DATI / "pattern.json").read_text(encoding="utf-8"))
    par = paragrafi_del_quaderno()
    pr = problemi(d, paragrafi=par) + spie()
    print(f"{len(d['tavole'])} tavole in {len(d.get('gruppi', []))} gruppi, paragrafi del quaderno {'controllati' if par is not None else 'NON controllati (manca LEGGIO_CHIAVE)'}")
    for x in pr: print("ERR", x)
    print("TUTTO OK" if not pr else "CI SONO ERRORI"); sys.exit(1 if pr else 0)
