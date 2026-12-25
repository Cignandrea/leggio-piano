"""Il quaderno finto per tests/cenno_quaderno.py: teoria elementare scritta apposta, nessuna riga del quaderno vero.
Uso: python3 tests/cenno_finto.py CARTELLA   (fuori dal repository): scrive quaderno.json, chiave.txt (nuova ogni volta) e quaderno.cifrato.json.
tests/cenno_quaderno.py lo chiama da sé quando la cartella non c'è.
I numeri e i titoli che le prove nominano (1.1, 3.7, 4.3, 4.5, 4.6, 4.7, 4.8, 5.5, 7.5, l'ordine delle parti) sono fissi: se cambi qui, cambia là."""
import json, os, pathlib, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

REPO = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "tools"))
import quaderno as QT
from capitolo import T, F, E, O, G, S, V, riga, tastiera, abc, compito, domanda, argomento, problemi_abc, problemi_griglie

COMUNE = ("Il passaggio si prova prima lento, a mani separate, poi si aggiunge l'altra mano quando le note escono senza esitare. "
          "Il tempo resta regolare anche dove la mano si sposta: chi accelera sulle note facili arriva in ritardo su quelle difficili.")
TRIADE = "X:1\nM:none\nL:1/1\nK:C\n[CEG] [EGc] [Gce] |]"
SCALA = "X:1\nM:4/4\nL:1/4\nK:G\nG A B c | d e f g |]"
DO = tastiera("C4", "C5", {"C4": "1", "E4": "3", "G4": "5"})

# numero: (titolo, argomenti, che cosa dice, blocchi in più)
PAR = {
 "1.1": ("Triadi maggiori e minori", ["triade"], "Una triade è fatta di tre note prese una sì e una no: fondamentale, terza e quinta. La terza decide se è maggiore o minore; con altre note al basso diventa un rivolto.", [F(DO, "La triade di do maggiore.")]),
 "1.2": ("La scala maggiore e il pollice sotto", ["scala"], "Nella scala di do la destra suona 1-2-3, poi il pollice sotto porta la mano sul fa e si continua fino al 5.", [F(abc(SCALA), "La scala di sol maggiore.")]),
 "2.1": ("La posizione a cinque dita e gli esercizi di Hanon", ["posizione"], "Cinque dita su cinque tasti vicini: ogni dito ha il suo. Gli esercizi di Hanon spostano la stessa figura di un tasto alla volta.", []),
 "2.2": ("Il peso del braccio", ["posizione"], "Il suono viene dal peso che scende nel tasto, non dalla forza del dito: il polso resta morbido.", []),
 "2.3": ("Leggere le note sul rigo", ["rigo"], "La chiave di violino mette il sol sulla seconda linea; da lì si contano linee e spazi.", [F(abc("X:1\nM:none\nL:1/1\nK:C\nE G B d f |]"), "Le note sulle cinque linee.")]),
 "2.4": ("Battuta, valori e tempo", ["battuta"], "In quattro quarti una semibreve riempie la battuta, una minima mezza, una semiminima un quarto.", []),
 "2.5": ("La tonalità e i suoi accordi", ["scala"], "Su ogni nota della scala si costruisce una triade: in maggiore I, IV e V sono maggiori.", []),
 "2.7": ("Contare gli intervalli", ["intervallo"], "Un intervallo si conta comprendendo le due note: da do a sol sono cinque nomi, quindi una quinta.", []),
 "3.1": ("Toni e semitoni", ["intervallo"], "Il semitono è la distanza fra due tasti vicini; il tono ne vale due. Il tritono ne vale sei e sta a metà dell'ottava.", []),
 "3.2": ("I rivolti di una triade", ["rivolto", "triade"], "Il primo rivolto mette al basso la terza, il secondo la quinta: le note sono le stesse. Un rivolto accorcia lo spostamento della mano.", [F(abc(TRIADE), "Do maggiore nei suoi tre aspetti.")]),
 "3.3": ("Riconoscere i rivolti sulla tastiera", ["rivolto"], "In un rivolto le tre note non sono più a distanza di terza: la quarta che compare fa trovare la fondamentale, che è la nota sopra.", []),
 "3.7": ("Gli accordi dei sette gradi", ["triade"], "In do maggiore le sette triadi usano solo tasti bianchi, anche nei rivolti.\n\n| Grado | I | II | III | IV | V | VI | VII |\n|---|---|---|---|---|---|---|---|\n| Accordo | C | Dm | Em | F | G | Am | B° |\n| Tipo | magg. | min. | min. | magg. | magg. | min. | dim. |", []),
 "4.1": ("Il dito perno", ["posizione"], "Un dito tiene il tasto mentre gli altri suonano: la mano resta ferma e ogni dito lavora per conto suo.", []),
 "4.2": ("Quinte e quarte", ["intervallo"], "Una quinta giusta e una quarta giusta insieme fanno un'ottava: rovesciare l'una dà l'altra.", []),
 "4.3": ("Un giro di accordi, battuta per battuta", ["giro"], "Il giro I, VI, IV, V torna da capo ogni quattro battute.", [G("Giro in do", [riga(["I C", "VI Am", "IV F", "V G"], etichetta="A", volte=2), riga(["I C", "IV F · V G", "I C"], etichetta="Fine")], tonalita="C")]),
 "4.4": ("Il levare", ["battuta"], "Una frase può cominciare prima del battere: le note in levare tolgono il loro valore all'ultima battuta.", []),
 "4.5": ("Il basso sotto gli accordi", ["basso"], "La sinistra suona la fondamentale sul battere, anche quando la destra usa i rivolti, e la quinta sul terzo tempo.", []),
 "4.6": ("Il circolo delle quinte: le armature", ["circolo"], "Salendo di quinta si aggiunge un diesis: do nessuno, sol uno, re due, la tre.", []),
 "4.7": ("La relativa minore: stesse note, un'altra casa", ["relativa", "scala"], "La relativa minore comincia sul sesto grado della maggiore: la minore per do, mi minore per sol. Le note sono le stesse, cambia la casa. In la minore armonica il settimo grado sale a sol diesis (sol♯), e porta alla tonica.", [F(tastiera("A3", "A4", {"A3": "", "C4": "", "E4": "", "G#4": ""}), "La minore con il sol diesis."), E("Dalla maggiore alla minore", "Si suona la scala di do, poi le stesse note da la a la."), O("La minore melodica alza anche il sesto grado quando sale, e scendendo torna naturale.")]),
 "4.8": ("Tonalità vicine", ["circolo"], "Due tonalità vicine sul circolo cambiano una sola nota: do e sol differiscono per il fa♯.", []),
 "5.1": ("Le alterazioni in chiave", ["rigo"], "I diesis in chiave compaiono sempre nello stesso ordine: fa, do, sol, re, la, mi, si.", []),
 "5.2": ("Lo swing degli ottavi", ["battuta"], "Due ottavi non sono uguali: il primo dura più del secondo.", []),
 "5.3": ("Le sincopi", ["battuta"], "Una nota che comincia in levare e supera il battere sposta l'accento.", []),
 "5.4": ("Trasportare un giro", ["giro"], "I gradi restano, le sigle cambiano: I e V sono C e G in do, G e D in sol.", []),
 "5.5": ("Accompagnare una canzone, dall'inizio alla fine", ["giro", "basso"], None, [
     T("**A.1 L'introduzione.** Quattro battute del giro da solo, la sinistra sulle fondamentali. " + COMUNE), T("**A.2 La strofa.** La destra tiene gli accordi interi e lascia posto alla voce. " + COMUNE),
     F(DO, "L'accordo da cui si parte."), T("**B.1 Il ritornello.** Gli accordi si ribattono sui quarti e il basso scende all'ottava bassa. " + COMUNE), T("**B.2 Il finale.** L'ultimo accordo si tiene finché il suono si spegne. " + COMUNE), O("Un finale può fermarsi sul IV prima di tornare a casa: la cadenza è più morbida.")]),
 "6.1": ("La scala di fa: dove cambia la diteggiatura", ["scala"], "In fa la destra suona 1-2-3-4 e poi passa il pollice sul do, così il si♭ tocca al quarto dito.", []),
 "6.3": ("Il polpastrello", ["posizione"], "Il dito tocca il tasto con il polpastrello, vicino alla punta, senza appiattirsi.", []),
 "6.4": ("La forma di una canzone", ["giro"], "Strofa e ritornello si indicano con A e B: A A B A è una delle forme più comuni.", []),
 "7.3": ("Cambiare tonalità per la voce", ["giro"], "Se una melodia è troppo alta si abbassa tutto della stessa distanza: gli intervalli restano uguali.", []),
 "7.4": ("Accordi con un altro basso", ["basso"], "La sigla C/E dice un accordo di do con il mi al basso, cioè il suo primo rivolto.", []),
 "7.5": ("Accompagnare una voce", ["basso", "giro"], "La voce sta davanti: il piano riempie le pause. Il basso segue la regola del §4.5 e il giro quello del §4.3.", [E("Prova", "Si canta la melodia e si suona solo il basso.")]),
}
PARTI = [("La mano e la tastiera", ["2.2", "6.3", "2.7", "2.3", "2.1", "4.1"]), ("Leggere e contare", ["2.4", "4.4", "5.2", "5.3"]), ("Scale e tonalità", ["1.2", "5.1", "4.6", "4.7", "4.8"]),
         ("Accordi", ["1.1", "3.1", "4.2", "3.2", "3.3", "3.7", "2.5"]), ("Accompagnare", ["4.3", "4.5", "5.4", "5.5", "7.3", "7.4", "7.5", "6.1", "6.4"])]
LEZIONI = ["Le triadi e la prima scala", "La mano, il rigo e il tempo", "Rivolti e gradi", "Il circolo delle quinte e la relativa minore", "Dalle armature alla canzone", "La scala di fa e la forma", "Accompagnare una voce"]
VOCI = {"triade": ("Triade", "Teoria", "Accordo di tre note a distanza di terza."), "scala": ("Scala maggiore", "Teoria", "Sette note con i semitoni fra terzo e quarto grado e fra settimo e ottavo."),
        "posizione": ("Posizione a cinque dita", "Tecnica", "Un dito per tasto, su cinque tasti vicini."), "rigo": ("Rigo musicale", "Lettura", "Le cinque linee su cui si scrivono le note."),
        "battuta": ("Battuta", "Ritmo", "Lo spazio fra due stanghette: contiene sempre lo stesso valore."), "intervallo": ("Intervallo", "Teoria", "La distanza fra due note."),
        "rivolto": ("Rivolto", "Teoria", "Un accordo che al basso non ha la fondamentale."), "giro": ("Giro di accordi", "Teoria", "Una fila di accordi che si ripete."),
        "basso": ("Basso", "Tecnica", "La nota più grave, che regge l'accordo."), "circolo": ("Circolo delle quinte", "Teoria", "Le dodici tonalità in fila per quinte."), "relativa": ("Relativa minore", "Teoria", "La minore con le stesse note della maggiore, dal sesto grado.")}


def dati():
    lez = []
    for n, titolo in enumerate(LEZIONI, 1):
        data = f"2026-0{n}-10"; sez = []
        for num, (t, arg, dice, altri) in PAR.items():
            if num[0] != str(n): continue
            blocchi = ([T(dice), T(COMUNE)] if dice else []) + altri + [T("**Errore tipico.** Andare più in fretta di quanto le dita sappiano fare.")]
            sez.append(S(num, t, arg, blocchi, [V("calcolo", "Note e gradi ricalcolati."), V("fonte", "Manuale di prova, pagina " + num + ".")]))
        lez.append({"_id": f"l{n}", "numero": n, "data": data, "strumento": "piano", "titolo": titolo, "cornice": f"Il capitolo {n} raccoglie {len(sez)} paragrafi e prosegue da quello prima.",
                    "riassunto": [{"titolo": "In breve", "md": sez[0]["titolo"] + ", poi il resto un passo alla volta."}, {"titolo": "Da ricordare", "md": "Prima lento, poi in tempo."}],
                    "sezioni": sez, "compiti": [compito(f"Primo esercizio della lezione {n}", metronomo="60"), compito("Il secondo a mani separate"), compito("Il terzo a mani unite")],
                    "domande": ["q1"] if n == 7 else [], "fonte": f"Lezione inventata numero {n}.", "note": "Quaderno di prova."})
    d = {"esportato": "2026-07-10", "lezioni": lez, "percorso": {"titolo": "Percorso", "aggiornato": "2026-07-10", "md": "Ogni affermazione è controllata con un calcolo, una fonte o la registrazione."},
         "argomenti": [dict(argomento(t, a, x, [f"l{l['numero']}" for l in lez if any(k in s["argomenti"] for s in l["sezioni"])], "2026-07-10"), _id=k) for k, (t, a, x) in VOCI.items()],
         "domande": [dict(domanda("Quale dito sul basso?", "basso", "7.4", "l7", "2026-07-10"), _id="q1")],
         "stato": {"aggiornato": "2026-07-10", "note": "", "prossima_lezione": None, "schema": 3},
         "manuale": {"aggiornato": "2026-07-10", "parti": [{"titolo": t, "intro": f"{t}: i paragrafi in ordine, dal più semplice.", "sezioni": s} for t, s in PARTI]}}
    guai = QT.problemi_schema3(d) + [x for l in lez for x in problemi_abc(l) + problemi_griglie(l)]
    if guai: sys.exit("il quaderno finto non supera i controlli del vero:\n- " + "\n- ".join(guai))
    return d


def costruisci(cartella):
    c = QT.fuori_dal_repo(cartella); c.mkdir(parents=True, exist_ok=True); d = dati(); k, iv = os.urandom(32), os.urandom(12)
    ct = AESGCM(k).encrypt(iv, json.dumps(d, ensure_ascii=False).encode(), None)
    (c / "quaderno.json").write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8"); (c / "chiave.txt").write_text(QT.b64e(k))
    (c / "quaderno.cifrato.json").write_text(json.dumps({"v": 1, "alg": "AES-256-GCM", "iv": QT.b64e(iv), "dati": QT.b64e(ct)}))
    return c


if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    print("quaderno finto in", costruisci(sys.argv[1]))
