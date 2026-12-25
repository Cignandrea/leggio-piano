# Pattern — schemi visivi di pianoforte

Pattern (nell'app: **Schemi**) è una raccolta di **schemi da guardare, toccare e ascoltare**: tastiera, circolo delle quinte, pentagramma, schede degli accordi. Ogni tavola risponde a una domanda di chi suona.

## Le regole (valgono per ogni tavola)
1. **Si parte dalla musica.** Il titolo è la cosa musicale, in parole di musica; `serve` è la domanda di chi suona («che dita uso in questa scala?»).
2. **Prima l'immagine.** Il protagonista è un disegno che un pianista riconosce. Un grafico con assi è ammesso solo se fa capire il concetto in cinque secondi senza legenda; mai fine a se stesso.
3. **Niente matematica in vista.** Nei testi visibili non compaiono retta, pendenza, intercetta, asse, funzione, formula, modulo, logaritmo, esponenziale, successione, probabilità, traslazione, parametri tipo «c = 5», simboli come ⌊ ⌋ o «y = …», nomi di corsi universitari. I numeri ammessi sono quelli dei musicisti: dita 1–5, gradi I–VII, quanti diesis o bemolle, toni e semitoni, BPM. La spia è in `tests/pattern_dati.py` (testi di `pattern.json` e scritte dei file js).
4. **Un comando principale** (di norma la tonalità: `PG.scelta` con `colonne: 6`), al massimo un secondo comando semplice; un terzo solo se è il disegno stesso (le schede dei rivolti, le schede di un giro). «▶ Ascolta …» non conta come comando. Niente cursori. Bersagli di almeno 44 px.
5. **Si capisce guardando.** Sotto il disegno: la riga di lettura (che cosa si vede ora, in musica: «la maggiore · 3 diesis: fa♯ do♯ sol♯») e «Alla tastiera» (un gesto da provare al piano). Nient'altro: niente guide a passi, niente schede che si aprono da sole.
6. **Dove si può, si sente.** Toccare un tasto o un accordo lo suona; «▶ Ascolta» dove ha senso. Mai suono all'apertura.
7. **Corretto e deterministico.** Ogni nota, dito, accordo, alterazione mostrati sono calcolati dal codice e controllati da una prova contro un riferimento indipendente (music21).
8. **Bello e curato.** Palette dell'app (ebano e avorio; rosso = mano destra, blu = mano sinistra; ambra, verde acqua, viola, ardesia = accordo maggiore, minore, diminuito, aumentato; grigio = confronto o sfondo, per esempio il rivolto di un intervallo o dove era una nota). Un colore che ha un significato non si usa per un altro. Tema chiaro e scuro, 390 e 360 px senza sbordare, nessun testo sotto 12 px (nei disegni: almeno 14 unità su 360), `prefers-reduced-motion`, funziona senza rete. Nessun nome di persona.

## File
- Dove si vedono (dalla 3.0.0): dentro il quaderno della nuova app, nella pagina «Schemi» (`nuova/quaderno.html#schemi`, una tavola: `#schema-<id>`) e nei paragrafi elencati da `par`, e dentro gli esercizi (per area e per forma). Li carica, monta e smonta `nuova/js/schemi.js`. `pattern.html` alla radice resta solo per i vecchi link: porta a `#schemi`, e `#t-<id>` a `#schema-<id>`.
- `cenno/dati/pattern.json` — gruppi e tavole (schema 2) del Leggio nuovo. Il `pattern.json` alla radice è del Leggio vecchio, fermo dal 25/12/2026: non si tocca. I motori sono in comune: quelli che il vecchio usa non si modificano.
- `pattern/nucleo.js` — il calcolo musicale (`PN`): nomi con ♯/♭ giusti per tonalità, scale, armature, triadi, famiglie, tasti MIDI, ABC. Funzioni pure, provate in node.
- `pattern/grafico.js` — i disegni comuni (`PG`), documentati in testa al file: `tastiera` (con `svg.cx(midi)`, `svg.cy(midi)`, `svg.r(midi)` per disegnare sopra i pallini), `fila`, `scelta`, `circolo`, `rigo` (abcjs, caricato alla prima richiesta), `schedaAccordo` + `griglia`, `legenda`, `ascolta` (`b.ferma()`, `b.etichetta(t)`), `stile`, `largo` + `sposta` (scritte vicine che non si toccano), `pittogramma`, suono (`suonaNote`, `suonaSequenza`, `suona`, `zitto`).
- Stili: ciò che serve a più tavole sta in `nuova/schemi.css` (tastiera, schede, legende; archi `.k-arco.scuro/.tenue`, scritte `.k-passo.scuro/.tenue`, `.k-basso`, cerchietto `.k-via`, freccia `.k-freccia` con `.k-freccia-alone`, la freccia del giro `.gi-*`, scheda bassa `.acc.corta`). Lo stile proprio di un motore si scrive con `PG.stile("pt-stile-<motore>", css)`, una volta sola per pagina. Mai colori scritti a mano né attributi `style` con colori dentro gli SVG: solo classi e variabili del tema (`--ink`, `--ink-2`, `--c-magg` …), così il tema scuro funziona da solo.
- `pattern/motori/<id>.js` — un motore per tavola.
- `tests/pattern/<motore>.rif.py` → `.rif.json` → `.test.js` — riferimento music21 e prova.

## Le tavole (11, in 5 gruppi)
- **Scale e tonalità** — `scale-dita` (la scala su dieci tasti bianchi, dita nei pallini, T/S sopra; destra, sinistra, insieme) · `circolo` (il circolo da toccare, l'armatura sul rigo, i sette tasti).
- **Accordi** — `accordi-tonalita` (sette schede I–VII con famiglia T/S/D, l'accordo sulla tastiera) · `triadi-rivolti` (fondamentale e tipo; tre schede dei rivolti nel disegno; intervalli tra le voci sopra i tasti, «basso» sotto la nota più grave) · `intervalli` (intervallo e nota di partenza; l'arco dell'intervallo e quello tratteggiato del rivolto; il tritono è fa – si, ma si – fa da si).
- **Accompagnare** — `giri` (giro armonico o pop in ogni tonalità; quattro schede e la freccia che torna) · `rivolto-vicino` (si tocca l'accordo dove andare: anello sulle note ferme, cerchietto tratteggiato dov'era la nota che si muove e freccia ad arco fino al pallino nuovo) · `forma-canzone` (un brano preciso, «La canzone dell'amore perduto» di De André: la sua forma A A B, le battute della sezione con le etichette, l'accordo sulla tastiera; A A B è la forma di quel brano, non di ogni canzone).
- **Leggere e contare** — `rigo` (una nota sul doppio rigo con le frecce a passo, la chiave, il tasto) · `tempo` (una battuta di quattro battiti; sillabe: il numero sul battito, «e» sul mezzo battito, «·» sulle altre note).
- **La mano** — `esercizi` (il rullo degli esercizi di `esercizi.json`, con le fasi).

## Schema di `pattern.json` (2)
```json
{ "schema": 2, "versione": "AAAA-MM-GG", "intro": "…", "nota": "…",
  "gruppi": [{ "id": "scale", "titolo": "Scale e tonalità" }],
  "tavole": [{ "id": "scale-dita", "gruppo": "scale", "titolo": "Le scale: note e dita",
               "serve": "Che dita uso in questa scala, e dove passa il pollice?",
               "disegno": "tastiera", "par": ["1.2"], "motore": "scale-dita",
               "param": { "t": 0 }, "tastiera": "Il gesto da provare al piano, con **grassetto** se serve." }] }
```
`disegno` è la miniatura dell'elenco, uno di `PG.DISEGNI` (tastiera, circolo, accordi, giro, rigo, rullo, metronomo, sezioni). L'ordine dell'elenco è quello dei gruppi; un gruppo senza tavole non si mostra. La riga di lettura non sta nel file: la scrive il motore.

## Contratto del motore
```js
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");
  const calcola = {                      // solo calcolo, provabile in node
    lettura: (t) => `**${PN.nomeTonalita(t)}** · ${PN.fraseArmatura(t)}`,
  };
  function disegna(ctx, param) {         // ctx: { graf, comandi, lettura(testo), tavola }
    const PG = root.PG;
    let t = PN.TONALITA.includes(param.t) ? param.t : 0;
    ctx.comandi.replaceChildren(PG.scelta({ etichetta: "Tonalità", colonne: 6, valore: t,
      opzioni: PN.TONALITA.map((q) => ({ v: q, t: PN.nomeQ(q), aria: PN.nomeTonalita(q) })),
      su: (v) => { t = v; ridisegna(); } }));
    function ridisegna() {
      const accesi = {};
      PN.scalaMidi(t, 60).forEach((n) => { accesi[n.midi] = { colore: "n", sotto: n.nome }; });
      ctx.graf.replaceChildren(PG.tastiera({ da: 60, a: 84, accesi, su: (m) => PG.suonaNote([m]) }));
      ctx.lettura(calcola.lettura(t));
    }
    ridisegna();
    return { smonta() { /* fermare suoni e timer */ } };
  }
  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("esempio", def);
})(typeof self !== "undefined" ? self : this);
```
- I comandi, nell'ordine in cui la prova degli stati li combina: le `PG.scelta` in `ctx.comandi`; poi gli elementi toccabili del disegno con l'attributo `data-scelta` (spicchi del circolo, schede degli accordi, schede dei rivolti, blocchi della forma); poi quelli con `data-scelta2` (battute della forma). Il primo è il comando principale. Il numero di opzioni di un comando può dipendere da quello prima (le fasi di un esercizio): la prova le riconta.
- Un pulsante che sposta di un passo (le frecce «più grave / più acuta» del rigo) ha `data-passo="-1"` o `"1"` e, in fondo, si spegne (`disabled` e `aria-disabled="true"`): la prova lo preme fino in fondo nei due sensi.
- Il suono di «Ascolta» passa da `PG.ascolta`: `PG.zitto()` e il cambio di tavola fermano ogni «Ascolta» che suona, anche quello di un motore con un suo orologio audio (il metronomo).
- `ctx.lettura` accetta solo `**grassetto**`.
- Prima di ridisegnare dopo un cambio di comando, fermare il suono (`PG.zitto()` o `ascolta.ferma()`).

## Aggiungere una tavola
1. `pattern/motori/<id>.js` (il contratto sopra);
2. una voce in `cenno/dati/pattern.json` → `tavole`;
3. `tests/pattern/<id>.rif.py` (music21) → `python3 tests/pattern/<id>.rif.py` → `<id>.rif.json`, e `tests/pattern/<id>.test.js`;
4. alzare la versione dell'app dalla cartella `cenno/`: `python3 strumenti/versione.py <versione nuova>`. Mette anche il motore nuovo fra i file per l'uso senza rete (`cenno/sw.js`).

Per provare in locale con dati a parte: una copia del repository con il `cenno/dati/pattern.json` di prova, servita su 127.0.0.1.

## Prove
- `node --test tests/pattern/*.test.js` — calcoli contro music21;
- `python3 tests/pattern_dati.py` — schema, gruppi, disegni, motori, service worker, spia delle parole vietate (con le sue spie su errori voluti);
- `python3 tests/pattern_stati.py --tutte` — in Chrome, tutte le combinazioni dei comandi (file di pulsanti, `data-scelta`, `data-scelta2`) e i pulsanti `data-passo` fino in fondo, a 390 px chiaro e scuro e a 360 px: niente sbordi, scritte sovrapposte o tagliate, testo sotto 12 px, bersagli sotto 44 px, errori in console; la riga di lettura cambia. `--foto=tutte` salva le foto, in `--cartella=DIR` (default `/tmp/leggio-pattern-stati/`);
- `tests/collaudo.py` comprende tutto questo (parti 1 e 6).
