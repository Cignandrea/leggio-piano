"""Aiuti per scrivere un capitolo del quaderno (schema 3: il quaderno è un manuale) da un build script.

Uso, da uno script tenuto FUORI dal repository:
    import sys; sys.path.insert(0, "<repo>/tools"); from capitolo import *
    lezione = {...}                       # vedi claude/Quaderno-schema.md nel Project
    salva(lezione, dopo={"5.1": "4.7", "5.2": "5.1"}, argomenti_nuovi={...}, domande={...}, stato={...})

`salva` decifra il quaderno, sostituisce o aggiunge il capitolo, mette ogni paragrafo nuovo nella sua parte
dell'ordine per argomento, controlla tutto (problemi_schema3 dello strumento, più gli ABC e le griglie di accordi con music21) e ricifra.
Se un controllo non passa non scrive nulla. Serve LEGGIO_CHIAVE nell'ambiente.
"""
import datetime, json, sys
import quaderno as Q

ROMANI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]


def T(md): return {"tipo": "testo", "md": md}
def F(fig, didascalia): return {"tipo": "figura", "figura": fig, "didascalia": didascalia}
def E(titolo, md, abc=None):
    b = {"tipo": "esempio", "titolo": titolo, "md": md}
    if abc: b["abc"] = abc
    return b
def O(md, abc=None):
    """Approfondimento: un passo oltre il necessario, verificato come tutto il resto."""
    b = {"tipo": "oltre", "md": md}
    if abc: b["abc"] = abc
    return b
def riga(battute, etichetta=None, volte=1):
    """Una riga della griglia. battute: fino a 4; ogni battuta è «I A» (un accordo) oppure «V E · VI F♯m» (due accordi nella stessa battuta)."""
    r = {"battute": [[x.split() for x in str(m).split("·")] for m in battute]}
    if etichetta: r["etichetta"] = etichetta
    if volte != 1: r["volte"] = volte
    return r
def G(titolo, righe, tonalita=None, sotto=None):
    """Griglia di battute (schema di accordi di una sezione). tonalita (es. "A", "B-"): se c'è, ogni sigla viene confrontata col suo grado con music21."""
    b = {"tipo": "griglia", "titolo": titolo, "righe": righe}
    if tonalita: b["tonalita"] = tonalita
    if sotto: b["sotto"] = sotto
    return b
def V(metodo, md):
    """Una verifica del paragrafo. metodo: calcolo (music21, conti) | fonte (titolo, autore o ente, link) |
    registrazione (ciò che solo la lezione può dire: esercizi assegnati, con il minuto)."""
    assert metodo in Q.METODI, metodo
    return {"metodo": metodo, "md": md}
def S(num, titolo, argomenti, blocchi, verifiche):
    return {"num": num, "titolo": titolo, "argomenti": argomenti, "blocchi": blocchi, "verifiche": verifiche}
def tastiera(da, a, note=None, note_b=None, passi=False):
    f = {"tipo": "tastiera", "da": da, "a": a, "note": note or {}}
    if note_b: f["note_b"] = note_b
    if passi: f["passi"] = True
    return f
def abc(testo): return {"tipo": "abc", "abc": testo}
def compito(testo, metronomo=None, pagina=None, battute=None, fatto=False):
    return {"testo": testo, "metronomo": metronomo, "pagina": pagina, "battute": battute, "fatto": fatto}
def domanda(testo, argomento, sezione, lezione, creato):
    return {"testo": testo, "argomento": argomento, "sezione": sezione, "lezione": lezione, "stato": "aperta", "risposta": "", "creato": creato}
def argomento(titolo, area, definizione, lezioni, oggi):
    assert area in ("Tecnica", "Lettura", "Ritmo", "Teoria", "Brani", "Postura", "Altro"), area
    return {"titolo": titolo, "area": area, "strumento": "piano", "definizione": definizione, "lezioni": lezioni, "aggiornato": oggi}


def abc_di(lez):
    for s in lez.get("sezioni") or []:
        for b in s.get("blocchi") or []:
            if b.get("abc"): yield s["num"], b["abc"]
            if b.get("tipo") == "figura" and (b.get("figura") or {}).get("tipo") == "abc": yield s["num"], b["figura"]["abc"]


def problemi_abc(lez):
    """Ogni ABC deve essere leggibile da music21 e avere note. Senza music21 lo dice: non lo salta in silenzio."""
    try:
        from music21 import converter
    except ImportError:
        return ["music21 non è installato: gli ABC non sono stati controllati (pip install music21)"]
    p = []
    for num, testo in abc_di(lez):
        try:
            n = len(list(converter.parse(testo, format="abc").recurse().notes))
            if n == 0: p.append(f"§{num}: ABC senza note")
        except Exception as e:
            p.append(f"§{num}: ABC illeggibile ({e})")
    return p


def problemi_griglie(lez):
    """Nelle griglie con «tonalita» ogni sigla deve essere l'accordo del suo grado (triade, o settima se il grado finisce per 7), calcolato con music21."""
    griglie = [(s["num"], b) for s in lez.get("sezioni") or [] for b in s.get("blocchi") or [] if b.get("tipo") == "griglia" and b.get("tonalita")]
    if not griglie: return []
    try:
        from music21 import key, chord
    except ImportError:
        return ["music21 non è installato: le griglie non sono state controllate (pip install music21)"]
    p = []
    for num, b in griglie:
        k = key.Key(b["tonalita"])
        for r in b.get("righe") or []:
            for m in r.get("battute") or []:
                for grado, sigla in m:
                    sette = grado.endswith("7"); g = grado[:-1] if sette else grado
                    if g not in ROMANI[:7]: p.append(f"§{num}: griglia, grado «{grado}» non riconosciuto"); continue
                    n = ROMANI.index(g) + 1
                    note = [k.pitchFromDegree((n - 1 + d) % 7 + 1) for d in ((0, 2, 4, 6) if sette else (0, 2, 4))]
                    c = chord.Chord(note); t = chord.Chord(note[:3]).quality
                    nome = c.root().name.replace("#", "♯").replace("-", "♭") + {"major": "", "minor": "m", "diminished": "°"}.get(t, "?")
                    if sette:
                        semitoni = (note[3].pitchClass - note[0].pitchClass) % 12
                        nome += {10: "7", 11: "maj7"}.get(semitoni, "?")
                        nome = nome.replace("°7", "m7♭5")
                    if nome != sigla: p.append(f"§{num}: griglia in {b['tonalita']}: il grado {grado} è {nome}, non «{sigla}»")
    return p


def salva(lezione, parti=None, dopo=None, argomenti_nuovi=None, argomenti_aggiorna=None, domande=None, domande_risolte=None, stato=None, percorso=None, prova=False):
    """lezione: dict con «id» (AAAA-MM-GG-piano).
    Posto dei paragrafi nuovi nell'ordine per argomento, in uno dei due modi (si possono usare insieme):
    - dopo={"5.1": "4.7", "5.2": "5.1"}: il paragrafo va subito dopo quello indicato, nella sua parte. È il modo normale:
      ogni paragrafo va dove si legge in sequenza logica;
    - parti={"III": ["5.1", …]}: in coda alla parte; una parte nuova si passa come {"VII": {"titolo": …, "intro": …, "sezioni": […]}}.
    prova=True controlla e non scrive."""
    d = Q.decifra()
    lez = dict(lezione); lid = lez.pop("id"); lez["_id"] = lid
    vecchia = next((x for x in d["lezioni"] if x.get("_id") == lid), None)
    if vecchia:  # riscrittura: le spunte dei compiti restano
        fatti = {c["testo"] for c in vecchia.get("compiti") or [] if c.get("fatto")}
        for c in lez.get("compiti") or []:
            if c["testo"] in fatti: c["fatto"] = True
        d["lezioni"][d["lezioni"].index(vecchia)] = lez
    else:
        d["lezioni"].append(lez)
    for slug, doc in (argomenti_nuovi or {}).items():
        d["argomenti"] = [a for a in d["argomenti"] if a.get("_id") != slug] + [{**doc, "_id": slug}]
    for slug, lezioni in (argomenti_aggiorna or {}).items():
        a = next(x for x in d["argomenti"] if x.get("_id") == slug); a["lezioni"] = lezioni; a["aggiornato"] = lez["data"]
    for qid, doc in (domande or {}).items():
        d["domande"] = [q for q in d["domande"] if q.get("_id") != qid] + [{**doc, "_id": qid}]
    for qid, risposta in (domande_risolte or {}).items():
        q = next(x for x in d["domande"] if x.get("_id") == qid); q["stato"] = "risolta"; q["risposta"] = risposta
    man = d.setdefault("manuale", {"parti": []})
    nuovi = {str(s["num"]) for s in lez["sezioni"]}
    for parte in man["parti"]:  # in riscrittura i paragrafi tolti dal capitolo escono dall'ordine
        parte["sezioni"] = [x for x in parte["sezioni"] if not (str(x).startswith(f"{lez['numero']}.") and str(x) not in nuovi)]
    for rom, cosa in (parti or {}).items():
        i = ROMANI.index(rom)
        if isinstance(cosa, dict):
            assert i == len(man["parti"]), f"la parte {rom} nuova deve essere la successiva all'ultima"
            man["parti"].append(cosa)
        else:
            gia = {str(x) for p in man["parti"] for x in p["sezioni"]}
            man["parti"][i]["sezioni"] += [x for x in cosa if str(x) not in gia]
    for num, prima in (dopo or {}).items():
        for parte in man["parti"]:
            parte["sezioni"] = [x for x in parte["sezioni"] if str(x) != str(num)]
        casa = next((parte for parte in man["parti"] if str(prima) in [str(x) for x in parte["sezioni"]]), None)
        if casa is None: sys.exit(f"dopo: il paragrafo {prima} non è nell'ordine per argomento (serve per mettere {num})")
        casa["sezioni"].insert([str(x) for x in casa["sezioni"]].index(str(prima)) + 1, str(num))
    man["aggiornato"] = datetime.date.today().isoformat()
    if stato: d["stato"] = {**(d.get("stato") or {}), **stato, "schema": 3}
    if percorso: d["percorso"] = {**(d.get("percorso") or {}), **percorso}
    pr = Q.problemi_schema3(d) + problemi_abc(lez) + problemi_griglie(lez)
    for x in pr: print("PROBLEMA:", x)
    if pr: sys.exit("niente è stato scritto")
    if prova: print("prova: controlli superati, niente scritto"); return d
    Q.cifra(d)
    print(f"capitolo {lez['numero']} scritto: {len(lez['sezioni'])} paragrafi; quaderno ricifrato")
    return d
