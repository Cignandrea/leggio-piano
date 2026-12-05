# Leggio del piano

App per allenarsi al piano, in quattro sezioni. Ogni schermata ha un titolo e al più una riga sotto; le liste hanno tutte la stessa riga (titolo, una riga, minuti); istruzioni, opzioni e fonti stanno chiuse finché non servono. Le ripetizioni si chiamano «volte», «giro» vale solo per i giri di accordi.

- **Oggi**: la sessione di esercizi preparata dopo l'ultima lezione, con tastiera disegnata, metronomo, giri di accordi e diario.
- **Esercizi**: lo storico di tutti gli esercizi creati, raggruppati per area; ognuno si può ripetere da solo, senza toccare la sessione di oggi.
- **Quaderno**: il quaderno delle lezioni, scritto come un manuale. Si legge in due ordini, con l'interruttore in alto: **per lezione** (i capitoli) o **per argomento** (gli stessi paragrafi in sequenza logica). Ogni paragrafo ha le sue «Fonti e verifiche»; compiti, punti da chiarire e provenienza di ogni capitolo stanno chiusi in fondo, in «Compiti e note della lezione». Il pulsante **Stampa** apre l'anteprima e si sceglie che cosa stampare: tutto il quaderno, un capitolo (quello nuovo, da aggiungere in coda) oppure sommario e indice (gli unici fogli che cambiano, con la data). La stampa segue sempre i capitoli, così i numeri dei paragrafi e delle figure sono quelli della carta; a piè di pagina il nome del capitolo. A4, pensata per il bianco e nero (il rosso delle figure diventa grigio pieno, il blu un tratteggio, e le didascalie lo dicono); fonti, verifiche e diario restano nell'app. È cifrato: si apre solo con la chiave.
- **Schemi** (`pattern.html`, fino alla 2.6.0 «Pattern»): schemi visivi di pianoforte da guardare, toccare e ascoltare (le scale con le dita, il circolo delle quinte, gli accordi di una tonalità…), raggruppati per argomento. Ogni nota, dito e accordo è calcolato dal codice e ricontrollato da prove contro music21.

Si installa sul telefono da Chrome (⋮ → «Installa app») e si apre senza barra degli indirizzi. Funziona anche senza rete, con l'ultima versione scaricata.

## Come si aggiorna
- **La sessione di oggi** sta in `piano.json` (schema 3). La lista `sessione` richiama gli esercizi della libreria per id (`"armature"`) o con modifiche (`{"da": "perno", "fasi": [...]}`); un blocco con `id` proprio vale solo per quella sessione. Se un richiamo non si trova nella libreria, l'app tiene la sessione di prima e lo dice. (La chiave si chiama `sessione` e non `blocchi` apposta: le app 1.0.x la ignorano invece di mostrare righe vuote.)
- **La libreria degli esercizi** sta in `esercizi.json`: ogni esercizio ha una casa sola, con `area`, `lezione` e `data`. In cima, `aree_info` dà per ogni area il nome breve del filtro, «Serve a» e «Quando». Un esercizio nuovo entra qui e la sessione lo richiama.
- **Il quaderno** sta in `quaderno.cifrato.json` (AES-256-GCM). Si modifica solo con `tools/quaderno.py` e la chiave nella variabile `LEGGIO_CHIAVE`:
  - `decifra <file fuori dal repo>` · `cifra <file>` · `controlla`;
  - `cartelle <cartella fuori dal repo>`: il quaderno in chiaro come cartelle `lezioni/ argomenti/ domande/ meta/`;
  - `applica <out/>`: applica le scritture di `out/writes.json` e ricifra.
  Il testo in chiaro e la chiave non entrano mai nel repository.
  - Dallo schema 3 il quaderno si cifra solo se supera i controlli di costruzione (`problemi_schema3`): voce da manuale nel testo, almeno una verifica per paragrafo, ogni paragrafo con un posto nell'ordine per argomento. Se un controllo non passa, resta pubblicato il quaderno di prima.
  - Un capitolo nuovo si scrive con `tools/capitolo.py` (`salva(lezione, dopo={"5.1": "4.7"}, …)`: ogni paragrafo va dopo quello a cui segue nell'ordine per argomento), da uno script tenuto fuori dal repository.
- **Le tavole di Schemi** stanno in `pattern.json` (schema 2: gruppi e tavole); i disegni sono i «motori» in `pattern/motori/`, uno per file, sopra `pattern/nucleo.js` (il calcolo musicale) e `pattern/grafico.js` (tastiera, circolo, rigo, schede degli accordi, suono). Regole e come si aggiunge una tavola: `pattern/LEGGIMI.md`. Prove: `node --test tests/pattern/*.test.js`, `python3 tests/pattern_dati.py`, `python3 tests/pattern_stati.py --tutte`.
- **Le fonti** dei paragrafi sono nei dossier di ricerca in `fonti/` (una voce per affermazione: esito, fonti lette, limiti).
- **L'app** è `index.html` + `quaderno.html` + `pattern.html`. Ogni modifica si collauda prima di pubblicarla: `LEGGIO_CHIAVE=... python3 tests/collaudo.py` (Chrome a 390 px, tema chiaro e scuro, sessione simulata, libreria, diario, quaderno con chiave giusta e sbagliata, tutte le tavole di Pattern con i loro comandi, uso senza rete).
- Ogni volta che cambia l'app si alza la versione in due punti uguali: `APP_VERSION` in `index.html` e `VERSION` in `sw.js`.
- Il service worker chiede prima alla rete pagine e file `.json`, così sessione, libreria e quaderno nuovi arrivano alla riapertura.

## Dove stanno i dati
- Il diario delle sessioni e le spunte dei compiti restano sul telefono (memoria del browser). A fine sessione «Copia per Claude» copia le sessioni nuove, da incollare in chat.
- La chiave del quaderno resta sul telefono dopo il primo accesso con il link `quaderno.html#chiave=…`.

## Formato degli esercizi
Ogni esercizio ha `id`, `titolo`, `scopo?` (una riga: cosa allena, mostrata in Oggi, in Esercizi e sotto il titolo del blocco; un richiamo della sessione con un `titolo` suo non la eredita), `rif`, `testo`, `occhio`, `avviso?`, `bpm?`, `fasi` e uno tra `figura`, `varianti`, `figuraDa`, `widget` (`gradi`, `sus`, `giro` con `giri`, `scale` con `dita`), oppure nessuno (solo testo). Le figure usano solo tasti bianchi (`tasti` = scarti in tasti bianchi dalla `base`). Nei giri: `"F:2"` = due battute, `"F/E"` = accordo con basso diverso (una nota sola), `quarti: true` = basso su ogni tempo; il basso suona fondamentale, quinta e ottava.

Il widget `scale` (esercizio «Tutte le scale maggiori») mostra una scala a scelta tra le dodici maggiori, su una o due ottave: `widget.dita` porta per ogni tonica (`C`, `G`, … `Gb`) le dita di un'ottava salendo, destra (`d`) e sinistra (`s`), le stesse della tavola `scale-dita` di Pattern; le note le calcola l'app e le dita su due ottave si ricavano tenendo i pollici sugli stessi gradi. Le fasi scelgono mano e verso con `variante`: `su` (dal basso, sale e torna), `giu` (dall'alto), `apre` e `chiude` (moto contrario). L'esercizio usa quattro fasi, destra, sinistra, insieme (`su`) e moto contrario (`apre`): salita e discesa stanno nella stessa fase, perché partire dall'alto ripeterebbe le stesse note al contrario (5/12/2026). Prova dei dati: `python3 tests/scale_dati.py --spie` (note contro music21, dita contro Pattern e contro una tabella scritta a mano, sequenze; con `--spie` guasta i dati apposta e ogni controllo deve diventare rosso).

Librerie incluse in `vendor/` (marked, DOMPurify, abcjs): licenze in `vendor/LICENZE.md`.
