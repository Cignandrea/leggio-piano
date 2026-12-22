/* risposte.js — le domande per il maestro che si sono chiuse senza di lui (22/12/2026), con la risposta e da dove viene.
   La chiave è il testo della domanda com'è in piano.json: con la sessione della lezione dopo cambiano le domande e queste
   risposte smettono da sole di comparire. TOLTE: domande che chi suona non vuole
   (22/12/2026): non compaiono da nessuna parte.
   Il dettaglio delle fonti sta in cenno/fonti/2026-12-22-domande-risolte.md. */
const R = [
  ["Rivolti in arpeggio: la forma è quella dell'app (tre note per posizione, salendo due ottave)? Anche scendendo? Solo sulla triade di tonica? Con quali dita? «Staccato» era per questo esercizio?",
    "Sì, tre note per posizione, con le dita che l’app mostra già. Falla salendo e poi scendendo, sull’accordo di casa di ogni tonalità. Comincia staccando un po’ le note, così le senti una per una, poi legandole. Le mani insieme vengono dopo.",
    "London College of Music, programma d’esame; International Piano, articolo sugli accordi spezzati"],
  ["«La canzone dell'amore perduto»: da qui in avanti in do, dove la canti meglio, o ancora in la?",
    "In do, dove la canti meglio: il giro è lo stesso, cambiano solo i tasti. Anche lo spartito in vendita è in do. In la resta come ripasso.",
    "Musicnotes"],
  ["«Che coss'è l'amor»: quali sono esattamente gli accordi del passaggio a do maggiore e del II–V–I in re♭?",
    "Do maggiore: sol7, do, due volte. Poi mi♭m7, la♭7, mi♭m7, re m7, la m, mi7, la m. Mi♭m7 e la♭7 sono il II e il V di re♭, ma il re♭ non arriva: mi♭m7 scivola di un semitono su re m7, e da lì si torna in la minore.",
    "Accordi e Spartiti e altre due schede amatoriali; Chordify, che ricava gli accordi dal suono. Una scheda sola, incompleta, scrive anche un re♭"],
  ["«Everybody's Got to Learn Sometime»: che spartito avete usato? Prima del mi del ritornello è un re♯ semidiminuito o un si con il re♯ al basso? Quanto dura ogni accordo della strofa?",
    "È un re♯ semidiminuito. Chi ci sente un si col re♯ al basso non sbaglia: sono le note di un si9 senza il si. Strofa, due battute per giro: do♯m quattro battiti, la♯m7♭5 due, la6 due. Ritornello: sol♯m due, la tre, la/do♯ uno, re♯m7♭5 due. Quale spartito avevate usato non cambia niente.",
    "Hooktheory, battuta per battuta; cinque schede di accordi per il ritornello"],
  ["Scale dai tasti neri: quali studiare a casa, a mani separate o unite?",
    "Prima si♭ e mi♭, poi la♭ e re♭, per ultima sol♭. A mani separate finché ognuna viene pulita, poi unite.",
    "London College of Music: le chiede in quest’ordine, dal terzo al quinto grado, sia separate sia unite"],
  ["Schema di «La canzone dell'amore perduto»: nella seconda riga di A quanto dura ogni accordo?",
    "Tutti uguali: re, mi, la, mi, tre battiti ciascuno. A durare il doppio è fa♯m, che apre la terza riga. E la canzone si conta in tre, non in quattro. In «Da zero» è già così.",
    "Chordify su due registrazioni; una tablatura per chitarra; GetSongBPM, tempo 3/4"],
  ["«Voglio vederti danzare»: giro, strofa e ritornello sono quelli del §6.6?",
    "Sì. Una scheda in più dà lo stesso giro e la stessa strofa; il ritornello è quello di Accordi e Spartiti, già usato nel §6.6.",
    "Ukulele-tabs, Hooktheory, Accordi e Spartiti"],
];
const chiave = t => String(t).replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
const MAPPA = new Map(R.map(([d, testo, fonte]) => [chiave(d), {testo, fonte}]));
export const rispostaA = t => MAPPA.get(chiave(t)) || null;
const TOLTE = new Set(["Mano sinistra nelle scale: che cosa sale nel passaggio, mano, polso o gomito?", "Perno e partenza dal medio: le figure ricostruite sono giuste?"].map(chiave));
export const tolta = t => TOLTE.has(chiave(t));

/* Le avvertenze degli esercizi che rimandavano al maestro, senza il rimando. Valgono finché l'avvertenza originale lo contiene. */
const AVVISI = {
  "amore-ab": "le mezze battute di mi e fa♯m sono quelle del foglio della lezione. Nel disco mi dura come gli altri accordi, fa♯m il doppio, e si conta in tre.",
  "rivolti-arpeggio": "a lezione è stato suonato, non spiegato nota per nota. La forma è quella giusta: quando sale pulito fallo anche scendendo, con le stesse dita.",
  "scale-neri": "a lezione sono state mostrate una volta ciascuna. Comincia da si♭ e mi♭, poi la♭ e re♭, per ultima sol♭; a mani unite solo quando ognuna viene pulita.",
  "scale-cinque": "do non ha alterazioni; sol fa♯; re fa♯ e do♯; la fa♯, do♯ e sol♯; mi fa♯, sol♯, do♯ e re♯. Una nota per clic e un’ottava sono una scelta nostra.",
  "scala-sol": "a lezione «inizia a farne due» poteva voler dire due scale o due ottave. Qui è un’ottava.",
  "basso-extra": "la variante in quarti è ricostruita dalla registrazione, dove si sente solo «do do do do».",
  "medio": "le figure sono ricostruite dai vocali della lezione 3.",
  "perno": "a lezione sono stati mostrati la destra che sale e che scende, la sinistra che scende e lo specchio dai pollici, qui ricostruiti dalla registrazione. Le altre quattro combinazioni sono aggiunte per simmetria.",
};
export const avvisoDi = b => /chiarire|confermare|domande per il maestro/.test(b.avviso || "") && AVVISI[b._da || b._lib || b.id] || b.avviso;
