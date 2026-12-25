# Leggio del piano

App per allenarsi al piano, da tenere sul leggio. Dalla versione 3.0.0 (dicembre 2026) vive nella cartella `nuova/` (dalla 3.1.0 con l'identità «Edizione»), rifatta da zero sull'uso: una cosa per volta, misure lette da 70 cm, comandi solo in pausa.

Dalla 3.2.0 l'app ha due modi, scelti dal telefono alla prima apertura e cambiabili in «Altro»: **con le lezioni** (un telefono che ha già dati: la sessione preparata dopo ogni lezione) e **col percorso** (un telefono nuovo: 12 tappe da seguire anche senza lezioni).

**Due app, due serie di dati (dal 25/12/2026).** Il Leggio nuovo è la cartella `cenno/` e legge i suoi dati in `cenno/dati/`: quaderno, esercizi, sessione, percorso, Schemi. Il Leggio vecchio è `nuova/`, coi dati alla radice: è fermo, e né l'app né quei cinque file si toccano più. Chi scrive un capitolo o un esercizio lavora solo in `cenno/dati/`. Le due app hanno in comune il codice in `pattern/` e `vendor/`: un motore degli Schemi già usato non si modifica, perché cambierebbe anche il vecchio; se serve diverso se ne fa uno nuovo.

Le righe qui sotto descrivono il Leggio vecchio.

- **Home**: la prima schermata. Dice che cosa c'è da fare oggi (la tappa del percorso o la sessione dopo la lezione) e porta alle sezioni.
- **Percorso**: 12 tappe fatte con gli esercizi del maestro, nell'ordine delle lezioni. Ogni giorno una seduta: le dita, gli esercizi della tappa, un ripasso. Si passa alla tappa dopo quando in tre sedute è andato tutto «Bene» (o prima, a scelta).
- **Oggi al piano**: la sessione o la seduta. Parte con un tocco e va avanti da sola, con tastiera disegnata, metronomo e giri di accordi; fra un blocco e l'altro 10 secondi, un blocco mai fatto aspetta «Inizia». Il diario si scrive da solo; «Copia per Claude» copia le sessioni nuove da incollare in chat.
- **Esercizi**: 11 esercizi in 5 tipi (Dita, Scale, Accordi, Basso e giri, Brani), ognuno coi suoi gradini dal più semplice; ogni gradino si suona da solo come un blocco della sessione, senza toccarla.
- **Quaderno**: il quaderno delle lezioni, scritto come un manuale, un paragrafo per pagina. Si legge per lezione (i capitoli) o per argomento (gli stessi paragrafi in sequenza logica). Ogni paragrafo ha le sue «Fonti e verifiche». È cifrato: si apre solo con la chiave.
- **Schemi**: schemi da guardare, toccare e ascoltare (le scale con le dita, il circolo delle quinte, gli accordi di una tonalità…). Stanno dentro il quaderno (pagina «Schemi» e paragrafi) e dentro gli esercizi. Ogni nota, dito e accordo è calcolato dal codice e ricontrollato contro music21.
- **Stampa**: dal quaderno, A4 in bianco e nero: un capitolo (di norma quello dell'ultima lezione), tutto il quaderno, oppure sommario e indice.

Il tema (Automatico, Chiaro, Scuro, Seppia) si sceglie in «Altro» (fino alla 3.0.0 anche nella prima pagina del quaderno). Margini, tema, identità «Edizione» e contratti delle schermate seguono la «Norma del Leggio» (regole 1, 2 e 3).

Si installa sul telefono da Chrome (⋮ → «Installa app») e si apre senza barra degli indirizzi. Funziona anche senza rete, con l'ultima versione scaricata.

## Indirizzi
- L'app: `nuova/` (Home, Percorso, Oggi al piano, Esercizi) e `nuova/quaderno.html` (quaderno, Schemi e stampa).
- I vecchi indirizzi restano e portano alla nuova app, tenendo ciò che segue il `#`: `index.html` (quello dell'icona sul telefono; `#oggi`, `#esercizi`), `quaderno.html` (`#cap-4`, `#par-4.7`, `#indice`, `#stampa` e il link con la chiave `#chiave=…`), `pattern.html` (`#t-<id>` porta allo stesso schema, altrimenti all'elenco degli Schemi). Funzionano anche senza JavaScript e senza rete.
- Il service worker della radice (`sw.js`) tiene per l'uso senza rete solo quelle tre pagine, il manifest e le icone, e cancella le copie della vecchia app (le cache `leggio-` che non sono la sua). L'app ha il suo (`nuova/sw.js`, cache `nuova-leggio-<versione>`); lo registrano le pagine della nuova app, insieme a quello della radice.
- La vecchia app (2.9.3) sta nella storia del repository: è il commit `bc08ef4`, l'ultimo prima dello scambio.
- Dalla 3.1.0 (15/12/2026) l'app veste l'identità «Edizione» e ha le icone «pf» (`icons/pf-*.png`, indirizzi nuovi perché Chrome aggiorna l'icona dell'app installata solo se cambia il campo `icons` del manifest; il manifest resta lo stesso file). La prova che l'ha preceduta stava in `prova/`: lì restano due pagine che portano a `nuova/` e un `sw.js` che, su un telefono che l'aveva aperta, cancella le sue cache (`prova-leggio-`) e si toglie; il service worker della radice («porta-2») cancella anche quelle.

## Come si torna indietro
Se la nuova app non va, la vecchia torna con un commit solo:
1. `git revert <commit dello scambio>` (quello con il messaggio «Scambio: …»), poi `git push`.
2. GitHub Pages pubblica in un paio di minuti. Sul telefono la vecchia app torna alla prima apertura in rete: la pagina dell'icona arriva dalla rete, il service worker della vecchia app si reinstalla e toglie quello della radice di adesso.
3. I dati restano: la nuova app usa le stesse chiavi della vecchia (vedi sotto) e scrive il diario nello stesso formato (schema 3). La vecchia non legge solo «dov'eri» e il tema (chiave `leggio-nuova`), che restano sul telefono per quando si torna alla nuova.
Provato prima di pubblicare lo scambio: vedi «Prove» sotto.

## Come si aggiorna
I dati nominati qui sono quelli di `cenno/dati/` (il Leggio nuovo). Quelli alla radice sono del vecchio e restano fermi; `tools/quaderno.py` rifiuta di scriverci.
- **La sessione di oggi** sta in `piano.json` (schema 3). La lista `sessione` richiama gli esercizi della libreria per id (`"armature"`) o con modifiche (`{"da": "perno", "fasi": [...]}`); un blocco con `id` proprio vale solo per quella sessione. Se un richiamo non si trova nella libreria, l'app tiene la sessione di prima e lo dice.
- **La libreria degli esercizi** sta in `esercizi.json`: ogni esercizio ha una casa sola, con `area`, `lezione` e `data`. In cima, `aree_info` dà per ogni area il nome breve, «Serve a» e «Quando». Un esercizio nuovo entra qui e la sessione lo richiama; lo schema giusto lo trova da solo (per area e per forma).
- **Il quaderno** sta in `quaderno.cifrato.json` (AES-256-GCM). Si modifica solo con `tools/quaderno.py` e la chiave nella variabile `LEGGIO_CHIAVE`:
  - `decifra <file fuori dal repo>` · `cifra <file>` · `controlla`;
  - `cartelle <cartella fuori dal repo>`: il quaderno in chiaro come cartelle `lezioni/ argomenti/ domande/ meta/`;
  - `applica <out/>`: applica le scritture di `out/writes.json` e ricifra.
  Il testo in chiaro e la chiave non entrano mai nel repository.
  - Dallo schema 3 il quaderno si cifra solo se supera i controlli di costruzione (`problemi_schema3`): voce da manuale nel testo, almeno una verifica per paragrafo, ogni paragrafo con un posto nell'ordine per argomento. Se un controllo non passa, resta pubblicato il quaderno di prima.
  - Un capitolo nuovo si scrive con `tools/capitolo.py` (`salva(lezione, dopo={"5.1": "4.7"}, …)`: ogni paragrafo va dopo quello a cui segue nell'ordine per argomento), da uno script tenuto fuori dal repository.
- **Il percorso** sta in `percorso.json`: le 12 tappe (titolo, che cosa si impara, la lezione da cui viene, gli esercizi della libreria per id), i 5 tipi con i loro esercizi a gradini, la regola per passare (`criterio`) e `adatta`, i testi che col percorso cambiano perché parlano di lezioni (percorsi anche annidati, con `*`; `null` toglie il campo). Ogni esercizio della libreria sta in un gradino; la parte 1 del collaudo lo controlla. `tests/contratti/percorso.json` ne è una copia ferma per i contratti.
- **Gli Schemi** stanno in `pattern.json` (schema 2: gruppi e tavole; `par` dice in quali paragrafi compare ogni tavola); i disegni sono i «motori» in `pattern/motori/`, uno per file, sopra `pattern/nucleo.js` (il calcolo musicale) e `pattern/grafico.js` (tastiera, circolo, rigo, schede degli accordi, suono). Regole e come si aggiunge una tavola: `pattern/LEGGIMI.md`.
- **Le fonti** dei paragrafi sono nei dossier di ricerca in `fonti/` (una voce per affermazione: esito, fonti lette, limiti).
- **L'app** è la cartella `cenno/`. Ogni volta che cambia si alza la versione, dalla cartella `cenno/`: `python3 strumenti/versione.py 4.3.3` scrive la versione dappertutto (l'app, il service worker con l'elenco dei file per l'uso senza rete, gli indirizzi del codice con `?v=…`); `python3 strumenti/versione.py --controlla` dice se qualcosa non torna.
- Il service worker chiede prima alla rete pagine e file `.json`, così sessione, libreria e quaderno nuovi arrivano alla riapertura; codice e stili hanno la versione nell'indirizzo, così una versione nuova non prende mai il codice di quella prima.

## Prove
**Leggio nuovo**, dopo ogni modifica e ogni lezione: `tests/cenno_spiega.py` (testi e note delle tappe), `tests/pattern_dati.py`, `tests/scale_dati.py --spie`, `node --test tests/pattern/*.test.js`, `tests/cenno_collaudo.py` (14 parti, si possono lanciare a gruppi), `tests/cenno_quaderno.py` (8 parti, col quaderno finto fatto da `tests/cenno_finto.py`), poi il quaderno vero con `LEGGIO_CHIAVE=... python3 tools/quaderno.py controlla`. Leggono `cenno/dati/`; con `LEGGIO_DATI` si indica un'altra cartella.

**Leggio vecchio**, solo se cambia qualcosa che usa (`nuova/`, la radice, `pattern/`, `vendor/`): il collaudo descritto qui sotto, che legge i dati della radice.

`LEGGIO_CHIAVE=... python3 tests/collaudo.py`. Chrome a 390 px (e a 1088 px, il telefono aperto); in fondo «TUTTO OK» oppure «CI SONO ERRORI». Dieci parti (dalla 3.1.0; la 3.0.0 ne aveva nove): 1. senza browser (versione, vecchi indirizzi, dati e percorso, prove dei calcoli); 2. la Home, col percorso (telefono nuovo, benvenuto, tappe, seduta, passaggio di tappa, testi senza lezioni) e con le lezioni; 3. gli Esercizi per tipo e gradino, uno per uno; 4. la sessione intera; 5. il quaderno e la stampa; 6. gli Schemi, con tutti i comandi (anche `tests/pattern_stati.py --tutte`); 7. senza rete e dai vecchi indirizzi; 8. i temi e il telefono aperto; 9. quando qualcosa va storto (rete, dati rovinati, testo ingrandito); 10. i contratti dei tipi di schermata (`tests/tipi.json`: 24 dalla 3.2.0), misurati da `tests/contratti.py` su 32 viste campione e su dati fermi (`tests/contratti/`), con un'autoprova a spie. Con `LEGGIO_VELOCE=1` fa una passata veloce, che prova solo una parte degli esercizi e degli Schemi: non vale come collaudo ed esce con 2 anche senza errori. Le foto vanno nella cartella temporanea del sistema, mai nel repository (mostrano il quaderno). Senza chiave salta le parti del quaderno e finisce con «CI SONO ERRORI»: il collaudo non è completo.

Lo scambio (14/12/2026) è stato provato anche una volta sola, con una prova tenuta fuori dal repository, su un telefono simulato con la vecchia app installata (e, a parte, con la nuova in prova già aperta): senza rete, finché non si riapre in rete, resta la vecchia; in rete l'icona porta alla nuova, con diario, blocchi fatti oggi, spunte, ordine e chiave; dopo funziona anche senza rete; il revert dello scambio riporta la vecchia app con i dati di adesso.

## Dove stanno i dati
- Sul telefono (memoria del browser), con le stesse chiavi della vecchia app: la giornata (`leggio-v2`), il diario delle sessioni (`leggio-diario`, al più 300), fin dove è stato copiato per Claude (`leggio-copiato-fino`), le spunte dei compiti (`leggio-spunte`), l'ordine di lettura (`leggio-ordine`), la chiave del quaderno (`leggio-chiave`), le copie di riserva di sessione ed esercizi (`leggio-piano-cache`, `leggio-esercizi-cache`). La nuova app aggiunge solo `leggio-nuova`: dov'eri (anche nel quaderno), il tema e, dalla 3.2.0, il modo e la tappa del percorso; e `leggio-percorso-cache`, la copia di riserva del percorso.
- La chiave del quaderno resta sul telefono dopo il primo accesso con il link `quaderno.html#chiave=…`, che la toglie dall'indirizzo.

## Formato degli esercizi
Ogni esercizio ha `id`, `titolo`, `scopo?` (una riga: cosa allena, mostrata in Oggi, in Esercizi e sotto il titolo del blocco; un richiamo della sessione con un `titolo` suo non la eredita), `rif`, `testo`, `occhio`, `avviso?`, `bpm?`, `fasi` e uno tra `figura`, `varianti`, `figuraDa`, `widget` (`gradi`, `sus`, `giro` con `giri`, `scale` con `dita`), oppure nessuno (solo testo). Le figure usano solo tasti bianchi (`tasti` = scarti in tasti bianchi dalla `base`). Nei giri: `"F:2"` = due battute, `"F/E"` = accordo con basso diverso (una nota sola), `quarti: true` = basso su ogni tempo; il basso suona fondamentale, quinta e ottava.

Il widget `scale` (esercizio «Tutte le scale maggiori») mostra una scala a scelta tra le dodici maggiori, su una o due ottave: `widget.dita` porta per ogni tonica (`C`, `G`, … `Gb`) le dita di un'ottava salendo, destra (`d`) e sinistra (`s`), le stesse della tavola `scale-dita` di Pattern; le note le calcola l'app e le dita su due ottave si ricavano tenendo i pollici sugli stessi gradi. Le fasi scelgono mano e verso con `variante`: `su` (dal basso, sale e torna), `giu` (dall'alto), `apre` e `chiude` (moto contrario). L'esercizio usa quattro fasi, destra, sinistra, insieme (`su`) e moto contrario (`apre`): salita e discesa stanno nella stessa fase, perché partire dall'alto ripeterebbe le stesse note al contrario (5/12/2026). Prova dei dati: `python3 tests/scale_dati.py --spie` (note contro music21, dita contro Pattern e contro una tabella scritta a mano, sequenze; con `--spie` guasta i dati apposta e ogni controllo deve diventare rosso).

Librerie incluse in `vendor/` (marked, DOMPurify, abcjs): licenze in `vendor/LICENZE.md`.
