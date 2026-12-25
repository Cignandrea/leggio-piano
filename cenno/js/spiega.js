/* spiega.js — le tappe 2–13 spiegate a chi non ha mai visto una lezione.
   Gli esercizi, l'ordine, le volte e le dita restano quelli di esercizi.json e percorso.json, che sono in comune con l'app in uso e
   qui non si toccano. Cambia come si presentano, e solo «Senza lezioni» (percorso.js, adatta): tre passi scritti per chi parte da
   zero, le parole spiegate la prima volta che servono, e le scale, che là sono file di numeri, qui sono tasti che si accendono.

   Una voce: titolo, scopo, testo (tre passi), occhio, parole [[parola, che cosa vuol dire]], avviso; se serve un'altra
   figura, figura(dita) dà varianti e fasi (dita: quelle di un'ottava, dall'esercizio «Tutte le scale maggiori»); fasi: i nomi delle
   fasi, detti senza gergo; widget: ciò che si aggiunge allo strumento. Una parola del mestiere si usa solo se è fra le «parole» di
   quell'esercizio o di uno prima: lo controlla tests/cenno_spiega.py, che verifica anche note, dita e accordi citati nei testi. */
import { figuraScala } from "./blocchi.js";
import { scOk, scala } from "./teoria.js";

/* ---------- Le figure ---------- */
const MANI = [["r", "destra"], ["l", "sinistra"]];
const nomeTon = t => scala(t)[0].nome, maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
/* Una fase per scala e per mano: «Sol, destra». Con mani = ["rl"] le due mani insieme. */
const scale = (tons, {mani = ["r", "l"], ott = 1, rip = 1, valori = [1], nomi} = {}) => dita => {
  if (!dita || !tons.every(t => dita[t] && scOk(dita[t].d) && scOk(dita[t].s))) return null;
  const etichetta = {r: "destra", l: "sinistra", rl: "insieme"};
  return {varianti: tons.map(t => ({id: t, nome: maiuscola(nomeTon(t)), figura: figuraScala(dita[t], t, ott, "su", valori)})),
    fasi: tons.flatMap(t => mani.map(m => ({nome: nomi ? nomi[m] : mani.length > 1 ? `${maiuscola(nomeTon(t))} · ${etichetta[m]}` : maiuscola(nomeTon(t)), mano: m, variante: t, rip})))};
};
/* Le tre note intorno al passaggio del pollice, avanti e indietro: dalla seconda nella destra, dalla quarta nella sinistra. */
const passaggi = tons => dita => {
  if (!dita || !tons.every(t => dita[t] && scOk(dita[t].d) && scOk(dita[t].s))) return null;
  const V = tons.flatMap(t => { const S = figuraScala(dita[t], t, 1).mani, pezzo = (h, da) => ({note: S[h].note.slice(da, da + 3), dita: S[h].dita.slice(da, da + 3)});
    return [{id: t, nome: maiuscola(nomeTon(t)), figura: {seq: [0, 1, 2, 1, 0], gruppi: 1, valori: [2, 1], mani: {r: pezzo("r", 1), l: pezzo("l", 3)}}}]; });
  return {varianti: V, fasi: MANI.flatMap(([m, et]) => tons.map(t => ({nome: `${maiuscola(et)}, scala di ${nomeTon(t)}`, mano: m, variante: t, rip: 3})))};
};

/* ---------- Gli esercizi ---------- */
export const SPIEGA = {
  /* tappa 2 */
  "cinque": {
    testo: ["Cinque tasti vicini, un dito per tasto: do, re, mi, fa, sol e ritorno. La destra comincia dal pollice, la sinistra dal mignolo.",
      "Prima una mano, poi l’altra, poi insieme: nello stesso verso e infine a specchio, coi due pollici vicini e le mani che si allontanano.",
      "Ogni nota dura due clic. Quando ti viene facile, da «Tempo» passa a un clic."],
    occhio: "Dita morbide e note tutte uguali: nessuna più forte, nessuna più lunga.",
    fasi: ["Destra", "Sinistra", "Insieme, stesso verso", "Insieme, a specchio"],
    parole: [["Clic", "Il battito del metronomo. 60 clic al minuto vuol dire uno al secondo."], ["Stesso verso", "Le due mani vanno insieme verso destra, poi insieme verso sinistra."], ["A specchio", "Le due mani vanno in versi opposti e usano le stesse dita."],
      ["I segni sui tasti", "Tratto continuo la mano destra, tratteggiato la sinistra. Il segno pieno si suona adesso, il cerchio vuoto viene dopo, il puntino è il do centrale. Se da «Parti da» scegli un’altra fase, la figura mostra dove va la mano."]]},
  /* tappa 3 */
  "hanon": {
    scopo: "Spostare la mano di un tasto alla volta, restando morbidi.",
    testo: ["La destra copre sei tasti con cinque dita: pollice sul do, poi si salta il re, e un dito per tasto su mi, fa, sol, la. Nella sinistra il salto è fra il mignolo e l’anulare.",
      "Suona do, mi, fa, sol, la e torna indietro.",
      "Poi tutta la mano si sposta di un tasto e rifai lo stesso disegno dal re, dal mi, e così via, fino al do un’ottava sopra."],
    occhio: "Il polso non ruota: è la mano intera che scivola di lato, senza scatti. Pensa a come sta la mano, non a quale tasto suona.",
    parole: [["Ottava", "La distanza fra un tasto e il primo che ha lo stesso nome: da un do al do dopo."]]},
  "medio": {
    scopo: "Far lavorare le dita più deboli, il 4 e il 5.",
    testo: ["Si parte sempre dal medio, il dito 3, con la mano su cinque tasti vicini.",
      "«Sale»: fa, sol, la, sol, fa, poi re, mi. Da lì il medio va sul tasto dopo, il sol, e il disegno ricomincia.",
      "«Scende»: do, si, la, si, do, poi mi, re, e il medio va sul si. La sinistra suona le stesse note un’ottava sotto: le dita le vedi scegliendola da «Parti da»."],
    occhio: "Il primo dito di ogni disegno è sempre il medio: se usi un altro dito, il 4 e il 5 non lavorano.",
    fasi: ["Destra, sale", "Destra, scende", "Sinistra, scende"]},
  /* tappa 4 */
  "gradi-do": {
    titolo: "I sette accordi di do", scopo: "Un accordo per ogni nota della scala, da trovare a memoria.",
    testo: ["La scala di do sono i sette tasti bianchi da do a si. Ogni nota ha un numero romano, da I a VII: è il suo grado.",
      "Su ogni grado si costruisce un accordo di tre note, una sì e una no: sul primo do, mi, sol; sul secondo re, fa, la.",
      "Comincia da «Tabella»: ascolta un accordo e ritrovalo sul piano. Poi «Quiz»: esce un grado, di’ da che nota parte e se l’accordo è maggiore, minore o diminuito, suonalo e tocca «Mostra»."],
    occhio: "Tre accordi sono maggiori (I, IV, V), tre minori (II, III, VI), e il settimo è diminuito. In ogni scala maggiore è così.",
    widget: {vista: "tab", facile: true}, fasi: ["I sette accordi"],
    parole: [["Scala", "Sette note in fila, dalla nota che le dà il nome fino a quella prima dell’ottava."], ["Grado", "Il posto di una nota nella scala, scritto in numeri romani: I, II, III, IV, V, VI, VII."], ["Accordo", "Tre note suonate insieme."],
      ["Semitono", "Il passo più piccolo sulla tastiera: da un tasto a quello subito accanto, bianco o nero."], ["Maggiore, minore, diminuito", "Dipende da quanti semitoni ci sono fra le note: 4 e poi 3 maggiore, 3 e poi 4 minore, 3 e poi 3 diminuito. Il maggiore suona più aperto, il minore più scuro."]]},
  "gradi-re": {
    titolo: "I sette accordi di re", scopo: "Gli stessi gradi, partendo dal re.",
    testo: ["La scala di re usa due tasti neri: re, mi, fa♯, sol, la, si, do♯.",
      "Gli accordi si costruiscono come in do, una nota sì e una no: sul primo grado re, fa♯, la.",
      "Comincia da «Tabella», poi passa a «Quiz»: prima dillo e suonalo, e solo dopo tocca «Mostra»."],
    occhio: "Attento ai due neri: sul quinto grado l’accordo è la, do♯, mi. Il diminuito è sul settimo, il do♯.",
    widget: {vista: "tab", facile: true}, fasi: ["I sette accordi"],
    parole: [["Diesis (♯)", "Il tasto subito a destra: fa♯ è il nero a destra del fa."]]},
  "sus": {
    scopo: "Sentire un accordo che resta in sospeso, e come si chiude.",
    testo: ["Tocca «sus4, poi do». Al posto del mi c’è il fa e l’accordo sembra aspettare; quando il fa scende sul mi, si chiude.",
      "Tocca «sus2, poi do». Qui al posto del mi c’è il re, che sale sul mi.",
      "Suonali tu, tre note insieme: do, fa, sol e poi do, mi, sol. Do, re, sol e poi do, mi, sol."],
    occhio: "Fermati un attimo sull’accordo sospeso prima di chiuderlo: l’attesa si sente lì.",
    parole: [["Accordo sospeso (sus)", "Un accordo in cui la nota di mezzo è sostituita da una vicina: dalla quarta della scala nel sus4, dalla seconda nel sus2."], ["Sigle", "Le lettere con cui si scrivono gli accordi: C do, D re, E mi, F fa, G sol, A la, B si. Una m vuol dire minore: Am è la minore."]]},
  /* tappa 5 */
  "perno": {
    testo: ["Il pollice destro sta sul do e ci torna ogni volta: do re, do mi, do fa, do sol, e ritorno.",
      "«Scende» è il contrario: sul do sta il mignolo e le altre dita vanno verso sinistra, do si, do la, do sol, do fa.",
      "Con la sinistra è l’opposto: salendo sul do sta il mignolo, scendendo il pollice. Poi le due mani insieme, nello stesso verso e a specchio."],
    occhio: "Non cercare una melodia: conta che ogni dito si muova da solo e che mano, polso e spalle restino morbidi.",
    fasi: ["Destra, sale", "Destra, scende", "Sinistra, sale", "Sinistra, scende", "Insieme, sale", "Insieme, scende", "A specchio, dai pollici", "A specchio, dai mignoli"],
    parole: [["Perno", "Il dito che resta fermo sul suo tasto mentre gli altri si allontanano."]]},
  /* tappa 6 */
  "armature": {
    titolo: "I diesis di cinque scale", scopo: "Sapere quali tasti neri usa ogni scala.",
    testo: ["La scala di do usa solo tasti bianchi. Se parti da un’altra nota, per suonare uguale ti serve qualche tasto nero.",
      "Le scale sono do, sol, re, la, mi: ognuna parte una quinta sopra quella di prima e ha un diesis in più. Quello nuovo è il tasto subito a sinistra della nota da cui parti; quelli di prima restano.",
      "Per ogni scala di’ ad alta voce i diesis e trovali sul piano. Poi tocca la scala per controllare."],
    occhio: "Se sbagli, rifallo dalla regola e non a memoria: il tasto a sinistra della partenza, più quelli di prima.",
    widget: {tipo: "diesis", scale: ["C", "G", "D", "A", "E"]},
    parole: [["Quinta", "La distanza dalla prima alla quinta nota di una scala: da do a sol, da sol a re."]]},
  "scala-sol": {
    titolo: "Scala di sol, mani separate", scopo: "La prima scala, e il pollice che passa sotto le altre dita.",
    testo: ["Le note sono sol, la, si, do, re, mi, fa♯, sol: un solo tasto nero, il fa♯.",
      "Destra: 1-2-3 su sol, la, si; poi il pollice passa sotto e va sul do, e di lì 1-2-3-4-5.",
      "Sinistra: 5-4-3-2-1 da sol a re; poi il medio passa sopra il pollice e va sul mi, e di lì 3-2-1. Tornando indietro le dita sono le stesse, al contrario."],
    occhio: "Il polso non gira, e il pollice passa vicino ai tasti, senza fare un arco. Se inciampi, suona solo le tre note del passaggio: la, si, do con la destra; do, re, mi con la sinistra.",
    bpm: 60, figura: scale(["G"], {rip: 3, valori: [2, 1], nomi: {r: "Destra", l: "Sinistra"}}),
    parole: [["Passaggio del pollice", "Il pollice passa sotto le altre dita, o il medio passa sopra il pollice: così la mano va avanti anche quando le dita sono finite."]]},
  "scala-sol-insieme": {
    scopo: "La stessa scala con le due mani.",
    testo: ["Le due mani partono insieme da due sol a un’ottava di distanza, salgono e tornano.",
      "I passaggi non cadono insieme: la destra porta il pollice sul do, la sinistra il medio sul mi.",
      "Si va più lenti che a mani separate: 50 clic al minuto, due per ogni nota."],
    occhio: "È molto più difficile che a mani separate. Se una mano si perde, rifalla una volta da sola.",
    bpm: 50, figura: scale(["G"], {mani: ["rl"], rip: 3, valori: [2, 1], nomi: {rl: "Insieme"}})},
  /* tappa 7 */
  "basso": {
    scopo: "La destra tiene l’accordo, la sinistra gli mette sotto il basso.",
    testo: ["Destra: un accordo, premuto e tenuto per quattro clic. In ordine sono do, sol, la minore e fa.",
      "Sinistra, tre note insieme: il mignolo sulla nota che dà il nome all’accordo, il pollice sulla stessa nota un’ottava sopra, e in mezzo la quinta: è il cerchio senza numero, col dito che vuoi. Per il do: do, sol, do.",
      "«Liscio» è così. In «Discesa» la sinistra, sotto l’accordo di fa, scende una nota per volta: il fa per due clic, il mi per uno, il re per uno, e arriva al do."],
    occhio: "Non usare il pedale. Mentre la sinistra scende, la destra tiene l’accordo di fa fino al do.",
    parole: [["Basso", "Le note gravi della sinistra, che reggono l’accordo."], ["Giro", "Una fila di accordi che si ripete."]]},
  "basso-extra": {
    titolo: "Se ti va, il giro di do", scopo: "Un altro giro, e il basso su ogni clic. Facoltativo.",
    testo: ["Il giro di do sono quattro accordi: do, la minore, re minore, sol. Le mani fanno come nell’esercizio di prima; se vuoi, cantaci sopra.",
      "«Basso ribattuto» torna agli accordi di prima, do, sol, la minore, fa, ma la sinistra ripete le sue note a ogni clic.",
      "La destra non cambia: un accordo ogni quattro clic."],
    occhio: "Il basso ribattuto non corre: il tempo è lo stesso, sono solo più colpi.",
    fasi: ["Giro di do", "Basso ribattuto"]},
  "quinte": {
    titolo: "Le quinte in cerchio", scopo: "Dodici accordi maggiori, ognuno una quinta sopra quello di prima.",
    testo: ["Si parte da do e si sale ogni volta di una quinta: do, sol, re, la, mi, si, fa♯, re♭, la♭, mi♭, si♭, fa. Dopo dodici passi sei di nuovo a do.",
      "La sinistra suona nota, quinta e ottava, come prima: la quinta che suoni adesso dà il nome al prossimo accordo.",
      "Ogni accordo dura quattro clic: prima che cambi, di’ ad alta voce il nome del prossimo."],
    occhio: "Dopo il fa♯ i nomi passano ai bemolli, ma il passo è lo stesso: re♭ e do♯ sono lo stesso tasto. La destra è facoltativa: se ti rallenta, lasciala ferma.",
    parole: [["Bemolle (♭)", "Il tasto subito a sinistra: si♭ è il nero a sinistra del si."]]},
  /* tappa 8 */
  "letitbe": {
    scopo: "I quattro accordi e la discesa del basso, su una canzone vera.",
    testo: ["È la canzone dei Beatles, con un accordo ogni quattro clic: non è il ritmo del disco, così hai il tempo di cambiare.",
      "Strofa: do, sol, la minore, fa; poi do, sol, fa che scende al do. Ritornello: la minore, sol, fa, do; poi ancora do, sol, fa che scende al do.",
      "Il basso è quello della tappa 7. Quando gli accordi vanno da soli, cantaci sopra."],
    occhio: "Il basso scende due volte: alla fine della strofa e alla fine del ritornello."},
  /* tappa 9 */
  "armature-rigo": {
    titolo: "Leggere i diesis sul rigo", scopo: "Dai diesis scritti all’inizio capisci in che tonalità è un brano.",
    testo: ["All’inizio di uno spartito, subito dopo la chiave, sono scritti i diesis del brano. Arrivano sempre in quest’ordine: fa♯, do♯, sol♯, re♯.",
      "L’ultimo diesis è il tasto subito a sinistra della nota che dà il nome alla tonalità: se l’ultimo è fa♯, la tonalità è sol.",
      "Guarda i quattro righi, di’ la tonalità di ognuno e toccalo per controllare. Poi al contrario: quanti diesis hanno mi, re, la, sol?"],
    occhio: "Se sbagli, rifallo dalla regola e non a memoria.",
    widget: {tipo: "righi", scale: ["G", "D", "A", "E"]}, fasi: ["Leggi e di’"],
    parole: [["Rigo", "Le cinque linee su cui si scrive la musica, dette anche pentagramma."], ["Chiave di violino", "Il segno all’inizio del rigo: di solito indica la musica della mano destra."], ["Tonalità", "La scala da cui un brano prende le sue note. In sol maggiore si usano le note della scala di sol."]]},
  "passaggio-neri": {
    titolo: "Il passaggio del pollice in la e in mi", scopo: "Il passaggio del pollice vicino ai tasti neri.",
    testo: ["Si suonano solo le tre note intorno al passaggio, avanti e indietro, lentissime.",
      "Destra, dita 2-3-1: il pollice passa sotto il medio, che sta su un tasto nero. Nella scala di la sono si, do♯, re; in quella di mi fa♯, sol♯, la.",
      "Sinistra, dita 2-1-3: il medio passa sopra il pollice e arriva su un tasto nero. Nella scala di la sono re, mi, fa♯; in quella di mi la, si, do♯."],
    occhio: "Nel passaggio la mano sale appena, così il pollice ha spazio. Il polso non ruota.",
    bpm: 60, figura: passaggi(["A", "E"])},
  "scale-cinque": {
    titolo: "Cinque scale, mani separate", scopo: "Do, sol, re, la e mi a tempo, da 60 a 80 clic al minuto.",
    testo: ["Per ogni scala di’ prima i diesis, poi suonala con la destra e con la sinistra, salendo e scendendo.",
      "Le dita sono uguali per tutte e cinque: sono quelle della scala di sol.",
      "Parti da 60 clic al minuto. Quando esce pulita passa a 70, poi a 80; se inciampi torna a 60."],
    occhio: "Se neanche a 60 esce, metti in pausa e suonala lenta per conto tuo, guardando il passaggio del pollice. Qualcuna arriva a 80 prima delle altre: va bene così.",
    avviso: "Soluzioni: do nessun diesis · sol fa♯ · re fa♯, do♯ · la fa♯, do♯, sol♯ · mi fa♯, do♯, sol♯, re♯.",
    figura: scale(["C", "G", "D", "A", "E"], {rip: 2})},
  "scale-cinque-insieme": {
    scopo: "Le stesse cinque scale con le due mani.",
    testo: ["Le due mani salgono e scendono insieme, a un’ottava di distanza.",
      "I passaggi cadono in punti diversi: la destra porta il pollice sotto dopo la terza nota, la sinistra porta il medio sopra dopo la quinta.",
      "Se 60 clic al minuto sono troppi, abbassali da «Tempo». Poi la regola è la stessa: 60, 70, 80, e se inciampi torni a 60."],
    occhio: "Se una mano si perde, rifai quella scala una volta a mani separate.",
    figura: scale(["C", "G", "D", "A", "E"], {mani: ["rl"]})},
  /* tappa 10 */
  "giri-pop-5": {
    titolo: "Il giro pop in cinque tonalità", scopo: "Lo stesso giro, partendo da cinque note diverse.",
    testo: ["È il giro della tappa 7: do, sol, la minore, fa. Detto in gradi: primo, quinto, sesto e quarto.",
      "Se parti da un’altra nota i gradi restano questi e cambiano gli accordi: in sol diventano sol, re, mi minore, do.",
      "Le mani fanno come nella tappa 7. Prima di ogni accordo di’ il grado e com’è: «sesto grado, minore»."],
    occhio: "Il sesto grado è sempre minore. In la è fa♯ minore, non fa minore: nel dubbio ripeti la scala e conta.",
    parole: [["Giro pop", "Primo, quinto, sesto e quarto grado: I–V–VI–IV."]]},
  "giri-armonico-5": {
    titolo: "Il giro armonico in cinque tonalità", scopo: "Il giro di do, portato in altre quattro tonalità.",
    testo: ["In do è quello della tappa 7: do, la minore, re minore, sol. Detto in gradi: primo, sesto, secondo e quinto.",
      "Suonalo anche in sol, re, la e mi, con le mani come prima.",
      "Di’ ad alta voce il grado di ogni accordo."],
    occhio: "Il secondo e il sesto grado sono sempre minori. Ascolta l’ultimo accordo, il quinto grado: è lui che riporta al primo.",
    parole: [["Giro armonico", "Primo, sesto, secondo e quinto grado: I–VI–II–V. In do si chiama giro di do."]]},
  "amore-la": {
    titolo: "Il giro di una canzone, in la", scopo: "«La canzone dell’amore perduto», di Fabrizio De André.",
    testo: ["Comincia col giro armonico in la: la, fa♯ minore, si minore, mi.",
      "Qui il mi è un mi7: all’accordo si aggiunge una quarta nota, il re, e le dita diventano 1-2-3-5. Il basso resta mi, si, mi.",
      "Un accordo ogni quattro clic. Quando vanno da soli, cantaci sopra."],
    occhio: "In la i tasti neri sono tre: fa♯, do♯ e sol♯. Questa è una versione semplice: la canzone più completa è nella tappa 12.",
    parole: [["Settima (7)", "Un accordo con una quarta nota in più, la settima contando dalla prima: mi7 è mi, sol♯, si, re."]]},
  /* tappa 11 */
  "scale-fa-si": {
    titolo: "Scale di fa e di si", scopo: "Due scale in cui una mano cambia le dita.",
    testo: ["La scala di fa ha un tasto nero, il si♭. La destra comincia con quattro dita, 1-2-3-4, e porta il pollice sul do; la sinistra ha le dita della scala di sol.",
      "La scala di si usa tutti e cinque i neri. La destra ha le dita della scala di sol; la sinistra parte dal dito 4: 4-3-2-1, e ancora 4-3-2-1.",
      "Si suonano su due ottave, salendo e scendendo, molto lente."],
    occhio: "In fa il pollice destro non va mai sul si♭: ci va il dito 4. Con le due mani i passaggi cadono in momenti diversi: è normale che sia più difficile.",
    bpm: 50, figura: scale(["F", "B"], {mani: ["r", "l", "rl"], ott: 2, rip: 2})},
  "scale-neri": {
    titolo: "Le scale che partono da un tasto nero", scopo: "Cinque scale con una regola sola: il pollice va solo sui bianchi.",
    testo: ["Sono si♭, mi♭, la♭, re♭ e sol♭.",
      "Il pollice suona solo tasti bianchi, quindi non si comincia e non si finisce mai col pollice. Nemmeno col mignolo.",
      "Segui i numeri accesi, una mano per volta, lentissimo. Prima di ogni scala di’ quanti bemolle ha: 2, 3, 4, 5, 6."],
    occhio: "Se un passaggio è scomodo, quasi sempre un dito è al posto sbagliato: guarda la mano dall’alto e ricontrolla i numeri. In sol♭ c’è un do♭: è il tasto del si.",
    bpm: 50, figura: scale(["Bb", "Eb", "Ab", "Db", "Gb"])},
  "scale-tutte": {
    scopo: "Una scala qualsiasi, con le mani in quattro modi.",
    testo: ["Scegli da «Scala» quella che vuoi, poi suonala in quattro modi: destra, sinistra, insieme, a specchio.",
      "Insieme, le mani stanno a un’ottava di distanza. A specchio partono vicine, si allontanano e tornano.",
      "Scendendo le dita sono le stesse, al contrario. Lentissimo: prima giusto, poi veloce."],
    occhio: "Il pollice non va mai su un tasto nero. Con le due mani, rallenta dove i pollici non cadono insieme.",
    fasi: ["Destra", "Sinistra", "Insieme", "A specchio"],
    parole: [["Alterazioni", "I diesis o i bemolli di una scala."]]},
  /* tappa 12 */
  "amore-ab": {
    titolo: "La canzone dell’amore perduto", scopo: "La canzone in due sezioni, A e B.",
    testo: ["Una sezione per volta, un accordo ogni quattro clic.",
      "Sezione A: il giro armonico in la, con mi7 alla fine; poi re, mi, la; poi mi e fa♯ minore, due clic ciascuno; infine si minore e mi7.",
      "Sezione B: re, mi7, la, do♯ minore, due volte; poi re e mi7. Quando vanno da sole, cantaci sopra."],
    occhio: "Dopo il mi l’orecchio aspetta il la. Una volta arriva, una volta no: al suo posto c’è fa♯ minore, che col la ha in comune due note su tre. Si chiama inganno.",
    parole: [["Sezione", "Un pezzo di una canzone, come la strofa o il ritornello."], ["Inganno", "Il quinto grado, invece di tornare al primo, va al sesto."]]},
  "danzare-giro": {
    titolo: "Voglio vederti danzare, un tono più su", scopo: "La canzone di Franco Battiato: lo stesso giro in quattro tonalità, sempre più su.",
    testo: ["Si comincia in si♭: si♭, sol minore, mi♭; poi si♭, fa, sol minore, mi♭.",
      "Poi lo stesso giro in altre tre tonalità, ognuna un tono sopra quella di prima: do, re, mi.",
      "Destra l’accordo, sinistra il basso. Prima una tonalità per volta, poi tutte e quattro di fila, come nella canzone."],
    occhio: "Quando cambi tonalità, ogni accordo sale di un tono: si♭ va a do, sol minore a la minore, mi♭ a fa. Il sesto grado resta sempre minore.",
    parole: [["Tono", "Due semitoni: da un tasto a quello dopo il vicino, come da do a re."]]},
  /* tappa 13 */
  "rivolti-arpeggio": {
    titolo: "I rivolti, una nota per volta", scopo: "Le tre posizioni di ogni accordo.",
    testo: ["Un accordo ha tre posizioni. In do sono do, mi, sol; poi mi, sol, do; poi sol, do, mi.",
      "Suonale una nota per volta, salendo per due ottave: tre note, la mano si sposta, altre tre. Le dita cambiano: segui i numeri.",
      "Una mano per volta. Comincia da do, sol e fa, che nell’accordo non hanno tasti neri; poi le altre tonalità."],
    occhio: "Prima di partire guarda quali tasti neri ha l’accordo. Qui il pollice può andare su un tasto nero, quando la posizione comincia da lì.",
    parole: [["Rivolto", "Lo stesso accordo con un’altra nota in basso. Mi, sol, do è un rivolto dell’accordo di do."]]},
  "rivolto-vicino": {
    titolo: "Il rivolto più vicino", scopo: "Cambiare accordo muovendo la mano il meno possibile.",
    testo: ["Gli accordi sono la, fa♯ minore, si minore, mi, e di nuovo la: il giro armonico in la.",
      "Ognuno è nel rivolto più vicino a quello di prima: le note in comune restano ferme, le altre si spostano di un tasto o due.",
      "Un accordo ogni quattro clic. Quando la destra è sicura, aggiungi con la sinistra la nota che dà il nome all’accordo: la, fa♯, si, mi, la."],
    occhio: "Prima di cambiare chiediti quali dita restano dove sono. Dal la al fa♯ minore se ne muove uno solo."},
};

/* Che cosa c'è in una tappa, in una riga, dove quella di percorso.json usa parole che arrivano dopo. Per numero della tappa. */
export const BREVE = {3: "La mano si sposta di un tasto alla volta e resta morbida.", 4: "Che cos’è un accordo, e i sette che nascono da una scala.", 6: "La scala di sol, col pollice che passa sotto le dita.",
  7: "La sinistra si mette sotto gli accordi.", 8: "Let It Be, con quattro accordi.", 9: "Do, sol, re, la, mi, col metronomo.", 10: "Lo stesso giro di accordi, partendo da cinque note diverse.", 12: "Due canzoni: una a sezioni, una che sale ogni volta.",
  13: "Lo stesso accordo in tre posizioni, per spostare la mano il meno possibile."};

/* Gli esercizi raggruppati nella parte Esercizi, con le parole di qui. Per id del gruppo; gradini: una riga per gradino, nell'ordine. */
export const GRUPPI = {
  "mano-a-onda": {breve: "La mano che si sposta, e la partenza dal medio.", gradini: ["La mano si sposta di un tasto alla volta.", "Si parte dal medio, per le dita deboli."]},
  "scala-maggiore": {breve: "Dal passaggio del pollice a tutte le scale.", gradini: ["La scala di sol, una mano per volta, lentissima.", "La scala di sol con le due mani.",
    "Do, sol, re, la, mi: prima il passaggio vicino ai tasti neri, poi a tempo, da 60 a 80.", "Fa e si: una mano sola cambia le dita.", "Quelle che partono da un tasto nero, poi una qualsiasi in quattro modi."]},
  "armatura": {titolo: "I diesis delle scale", breve: "Dirli a memoria, poi leggerli sul rigo.", gradini: ["I diesis di do, sol, re, la e mi, detti ad alta voce.", "La tonalità di un brano, dai diesis scritti all’inizio."]},
  "gradi-accordi": {titolo: "Gli accordi di una scala", breve: "I sette accordi, a memoria.", gradini: ["Partendo da do.", "Partendo da re."]},
  "rivolti": {breve: "Lo stesso accordo in tre posizioni.", gradini: ["Una nota per volta, in ogni tonalità.", "Il più vicino: la mano si muove il meno possibile."]},
  "basso-accordi": {breve: "Le tre note della sinistra, poi le quinte in cerchio.", gradini: ["Nota, quinta e ottava sotto i quattro accordi.", "Facoltativo: il giro di do e il basso ribattuto.", "Dodici accordi, ognuno una quinta sopra quello di prima."]},
};
export function spiegaGruppo(g){
  const s = GRUPPI[g.id]; if (!s || (g.gradini || []).length !== s.gradini.length) return g;
  return Object.assign({}, g, s.titolo ? {titolo: s.titolo} : null, {breve: s.breve, gradini: g.gradini.map((x, i) => Object.assign({}, x, {testo: s.gradini[i]}))});
}
/* Una fila di dita («4-3-2-1») non va a capo a metà: dopo ogni trattino c'è un segno invisibile che lo impedisce (U+2060). */
const unite = t => t.replace(/(\d)-(?=\d)/g, "$1-\u2060");
/* L'esercizio b (già una copia) spiegato a chi è nuovo. Le fasi prendono i nomi di qui solo se sono ancora quante erano: se un
   esercizio cambia, i nomi nuovi non finiscono sulla fase sbagliata. */
export function spiega(b, id, dita){
  const s = SPIEGA[id]; if (!s) return b;
  for (const k of ["titolo", "scopo", "avviso", "parole", "bpm"]) if (s[k] !== undefined) b[k] = s[k];
  b.testo = s.testo.map(unite); b.occhio = unite(s.occhio);
  const f = s.figura && s.figura(dita);
  if (f) Object.assign(b, f, {figuraMia: true});
  else if (s.fasi && b.fasi && b.fasi.length === s.fasi.length) b.fasi = b.fasi.map((x, i) => Object.assign({}, x, {nome: s.fasi[i]}));
  if (s.widget) b.widget = Object.assign({}, b.widget, s.widget);
  b.spiegato = true;
  return b;
}
/* Le parole di una tappa: quelle dei suoi esercizi. */
export const paroleTappa = t => ((t && t.esercizi) || []).flatMap(id => (SPIEGA[id] && SPIEGA[id].parole) || []);
