# Pattern

La sezione «Pattern» del Leggio riprende i concetti del quaderno e li mostra come grafici interattivi: una **tavola** per idea, con il linguaggio della matematica (rette, modulo 12, esponenziali, onde, successioni, processi). È indipendente dal quaderno: non ne copia il testo, lo richiama con i numeri di paragrafo (§5.4).

Due regole reggono tutto:

1. **Corretto e deterministico.** Ogni numero che compare in una tavola è calcolato dal codice, mai scritto a mano, e ha un controllo in `tests/pattern/` contro valori ricavati in modo indipendente (music21, frazioni, un secondo metodo di calcolo).
2. **Una tavola, una conclusione.** Il titolo dice che cosa si capisce; il grafico lo fa vedere; il testo è poco.

## File

| File | Che cosa contiene |
|---|---|
| `pattern.html` | la pagina: elenco (per capitolo o per idea matematica), vista della tavola, stile |
| `pattern.json` | i dati delle tavole: titolo, paragrafi, motore, parametri, testi. Arriva dalla rete a ogni apertura, come `piano.json` |
| `pattern/nucleo.js` | la matematica condivisa: retta delle quinte, scale, armature, triadi, frequenze, centesimi |
| `pattern/grafico.js` | piano cartesiano in SVG, tastiera, comandi (cursore, scelta, interruttore), suono |
| `pattern/guida.js` | la guida passo passo di ogni tavola: scheda, riflettore sulla zona, ascolto dei comandi |
| `pattern/motori/<nome>.js` | un **motore** per tipo di grafico: calcolo e disegno |
| `tests/pattern/` | riferimenti indipendenti (`*.rif.py` → `*.rif.json`) e prove (`*.test.js`): `node --test tests/pattern/*.test.js` |
| `tests/pattern_dati.py` | controlli di costruzione su `pattern.json` e sull'elenco dei file del service worker |
| `tests/pattern_stati.py` | prova a fondo: ogni combinazione dei comandi di ogni tavola, misurata nel browser |
| `tests/pattern_guida.py` | la guida di ogni tavola percorsa avanti e indietro nel browser, con i gesti dei passi «prova» |

## Una tavola in `pattern.json`

```json
{ "id": "giri-rette", "titolo": "La tabella dei giri è fatta di rette parallele", "sotto": "una riga",
  "idea": "rette", "par": ["4.3", "5.4"], "motore": "giri-rette", "param": {},
  "guarda": ["**Parola chiave**: una frase."], "formule": ["y = x + d"], "prova": "un gesto alla tastiera",
  "guida": { "serve": "a che cosa serve a chi suona", "passi": [ … ] },
  "corsi": [{ "corso": "Analisi matematica 1", "tema": "…" }], "calcolo": ["come è verificato"] }
```

- `idea` è una delle voci di `idee`; `par` sono paragrafi del quaderno: da lì viene l'ordine «per capitolo».
- Nei testi valgono solo `**grassetto**` e `` `formula` ``.
- Una tavola nuova che riusa un motore esistente è **solo dati**: si aggiunge a `pattern.json`, senza toccare il codice né la versione dell'app.

## La guida passo passo

Ogni tavola ha una **guida**: chi la apre non deve capire da solo il grafico. Sulla pagina viene prima ciò che serve per capire (la frase `serve`, il pulsante «Guida», il grafico, «Alla tastiera»); il materiale tecnico (`sotto`, `guarda`, `formule`, `corsi`, `calcolo`) sta dopo, ripiegato. La guida si apre da sola la prima volta che si apre una tavola (memoria `leggio-pattern-guida`), si salta con «Salta», si riapre sempre con «Guida», che rimette la tavola com'era all'inizio, così i numeri dei passi sono quelli sullo schermo.

```json
"guida": {
  "serve": "Una frase senza gergo: che cosa capisce o fa meglio alla tastiera chi usa la tavola (si vede anche nell'elenco).",
  "passi": [
    { "tipo": "guarda", "titolo": "Due chiavi, due linee", "testo": "Che cosa stai guardando, con un'immagine concreta.", "zona": "grafico" },
    { "tipo": "leggi", "titolo": "Come si legge", "testo": "Asse orizzontale, asse verticale, punti, colori e forme.", "zona": "grafico" },
    { "tipo": "prova", "titolo": "Muovi la posizione", "testo": "Porta «Posizione» sul secondo rigo.", "zona": "comando",
      "prova": { "comando": "Posizione", "valore": 2 }, "fatto": "Che cosa è cambiato, da guardare.", "vedi": "grafico:2" },
    { "tipo": "tastiera", "titolo": "Alla tastiera", "testo": "Che cosa farne suonando.", "zona": "grafico:2" }
  ]
}
```

- `serve` al massimo 160 caratteri. Da 4 a 6 passi; si comincia con `guarda`, tra i primi tre c'è `leggi`, poi almeno un `prova` e un `tastiera`; `ricorda` chiude, se serve, con la cosa da ricordare in una riga.
- Un passo: titolo di 2–5 parole (al massimo 34 caratteri), testo di al massimo due frasi e 220 caratteri, con `**grassetto**` e `` `formula` `` come gli altri testi. Imperativo diretto, frasi corte; una parola tecnica (pendenza, logaritmo, centesimo, probabilità) si spiega in parole povere nello stesso passo.
- `zona` è ciò che il riflettore illumina: `lettura` (la riga che legge il grafico), `grafico` o `grafico:2`, `grafico:3` (l'n-esimo grafico della tavola, tastiere escluse), `tastiera[:n]`, `legenda[:n]`, `comandi`, `comando` (con l'etichetta in `comando` o in `prova.comando`). La scheda si mette sempre dal lato che non copre la zona.
- Un passo `prova` ha `prova`: `{ "comando": "etichetta sullo schermo", "valore": … }` oppure `{ "punto": true }` (un tocco su un punto del grafico). L'etichetta è quella scritta sopra il cursore o la scelta, o il testo dell'interruttore o del pulsante. `valore` è facoltativo: il numero del cursore, il testo della scelta, `true`/`false` per un interruttore; senza valore basta toccare. Con `zona: "comandi"` vale qualunque comando che porti al valore (per esempio il pulsante «70 BPM» per il cursore «Metronomo»). La guida si accorge del gesto e mostra «Fatto ✓» con `fatto` (al massimo 170 caratteri); «Avanti» resta sempre possibile. `vedi` è la zona che la pagina porta in vista sotto la scheda mentre si tocca (di norma `lettura` se il testo rimanda alla riga sopra il grafico).
- Tra «…» vanno solo le etichette che si vedono sulla tavola: la prova al browser controlla che esistano. Un passo `prova` non deve dipendere da un comando che un passo successivo fa sparire (tornando indietro non ci sarebbe più).
- Ogni numero scritto in un passo è quello che il motore calcola in quello stato: si controlla con `calcola` da node prima di scriverlo.
- **Una tavola senza guida non passa i controlli** (`tests/pattern_dati.py`). Per una tavola nuova: si scrive la guida leggendo il motore (assi, etichette, valori raggiungibili), poi `python3 tests/pattern_guida.py --solo=<id>` e si guardano le foto in `/tmp/leggio-pattern-guida`.

## Un motore

```js
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");
  const calcola = { /* funzioni pure: tutto ciò che il disegno mostra passa da qui, e le prove le chiamano da node */ };
  function disegna(ctx, param) {
    const PG = root.PG;
    // ctx.lettura("testo con **grassetto**"): la riga che legge il grafico, sopra · ctx.graf: dove va il grafico · ctx.comandi: i comandi, fermi in fondo allo schermo
    // a ogni tocco si ricalcola e si ridisegna tutto: ctx.graf.replaceChildren(...)
    return { smonta() { /* ferma timer e suoni */ } };
  }
  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("nome-del-motore", def);
})(typeof self !== "undefined" ? self : this);
```

La pagina carica il motore da sola, dal nome scritto nella tavola. Un motore nuovo va aggiunto all'elenco `ASSETS` di `sw.js`, e si alza la versione dell'app.

### Disegno: `PG` (in `pattern/grafico.js`)

- `PG.piano({ h, x:[min,max], y:[min,max], xt, yt, xlab, ylab, xlog, ylog, m:{l,r,t,b}, aria })` → `P`. Le tacche sono numeri oppure `{ v, t, cls }`. Larghezza 360 unità.
- `P.retta(x1,y1,x2,y2,cls)` · `P.spezzata([[x,y]…],cls)` · `P.curva(fn,cls,n,[da,a])` · `P.area(punti,cls)` · `P.fasciaX(x0,x1,cls)` · `P.fasciaY(y0,y1,cls)`
- `P.punto(x,y,{ r, cls, forma: cerchio|quadro|rombo|tri, vuoto, t, pos: n|s|e|o|ne|no|se|so, tcls, tit, su })`: con `su` il punto si tocca.
- `P.testo(x,y,"…",{ cls, anc, dx, dy, px })` · `P.sx(x)`, `P.sy(y)`, `P.s(tag, attributi, …figli)` per il disegno libero · `P.dati`, `P.sopra` i due strati.
- `PG.tastiera({ da, a, h, segna: { midi: { cls: "f-a", t } } })`: estremi su tasti bianchi.
- `PG.cursore({ etichetta, min, max, passo, valore, mostra, su })` · `PG.seg({ etichetta, opzioni:[{v,t}], valore, su })` · `PG.interruttore({ etichetta, valore, su })` · `PG.pulsante({ t, su })` · `PG.riga(…)` · `PG.legenda([{ cls, forma, t }])`
- `PG.suona([{ f, g, tipo }], secondi)` · `PG.zitto()` · `PG.h(tag, attributi, …figli)` per l'HTML.
- Classi: serie `s-a` (rosso), `s-b` (blu), `s-c` (verde), `s-d` (ocra), `s-m` (grigio); linee `fine`, `grossa`, `tratt`, `punt`; testi `m` (grigio), `p` (piccolo), `g` (grande); segni sulla tastiera `f-a … f-d`, `f-i`.

### Regole di disegno

- Telefono a 390 px, tema chiaro e scuro: niente colori scritti nel motore, solo le classi.
- Il colore non è mai l'unico segnale: a ogni colore corrisponde una forma, un tratteggio o un'etichetta.
- Testi nel grafico non sotto le 10 unità. I comandi di `PG` sono larghi almeno 44 px; i punti da toccare dentro un grafico arrivano a circa 38 px e non devono essere l'unico modo di cambiare un valore: accanto ci vuole sempre un cursore o una scelta.
- Sullo schermo la tavola è: riga di lettura, grafico, comandi fermi in fondo. Il primo grafico deve bastare a capire: ciò che viene dopo (secondo grafico, tastiera) si vede scorrendo, con i comandi sempre sotto il dito.
- Ogni grafico ha `aria`: una frase che dice i numeri a chi non vede.
- Rosso e blu, quando ci sono le due mani, sono destra e sinistra, come nel resto dell'app.

## Testi

Voce da manuale, impersonale, come il quaderno: niente «il maestro», niente nomi di persone (il repository è pubblico). Frasi brevi; ogni punto di «Che cosa guardare» apre con due o tre parole chiave in grassetto. Un modello si chiama modello, e se ne dicono i limiti. In `corsi` entrano solo rimandi a materiali dei corsi letti davvero.

## Aggiungere una tavola dopo una lezione

1. Per ogni paragrafo nuovo del capitolo: c'è una regolarità che un grafico fa vedere meglio delle parole? Se no, niente tavola.
2. Se un motore esistente basta, si aggiunge la tavola a `pattern.json` con i suoi parametri e la sua guida.
3. Se serve un motore nuovo: file in `pattern/motori/`, riferimento indipendente e prova in `tests/pattern/`, riga in `sw.js`, versione alzata.
4. `node --test tests/pattern/*.test.js`, poi `python3 tests/pattern_dati.py`, `python3 tests/pattern_guida.py` (la guida di ogni tavola, passo per passo), poi `python3 tests/pattern_stati.py --tutte` (tutte le combinazioni dei comandi con i cursori agli estremi, a 390 px in chiaro e in scuro e a 360 px: nessuna scritta sovrapposta o tagliata), poi `LEGGIO_CHIAVE=… python3 tests/collaudo.py` fino a «TUTTO OK». Le foto dello stato iniziale non bastano: i difetti stanno agli estremi dei cursori.
5. Chi scrive una tavola non la certifica: prima di pubblicare un motore nuovo, testi e calcoli si fanno rileggere da un verificatore che non l'ha costruito (il 28/11/2026 ha trovato due affermazioni false in tavole le cui prove passavano tutte).
