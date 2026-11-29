/* Pattern — nucleo: il calcolo musicale condiviso dalle tavole.
   Solo funzioni pure: nessun accesso alla pagina. Si carica nel browser (window.PN) e in node (require).
   Convenzioni:
   - q    = posto di una nota nel giro delle quinte: do = 0, sol = 1, re = 2 … fa = −1, si♭ = −2 …
            Il posto decide il nome giusto: fa♯ è q = 6, sol♭ è q = −6 (stesso tasto, nome diverso).
   - pc   = tasto dentro l'ottava, in semitoni sopra il do (do = 0 … si = 11);
   - midi = numero del tasto (do centrale = 60, la sopra il do centrale = 69);
   - g    = grado della scala maggiore, da 0 (I) a 6 (VII);
   - t    = tonalità maggiore, indicata con il posto q della sua tonica (do = 0, sol = 1, fa = −1 …). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PN = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const mod = (a, n) => ((a % n) + n) % n;
  const intervallo = (da, a) => { const v = []; for (let i = da; i <= a; i++) v.push(i); return v; };

  /* ---------- Nomi delle note ---------- */
  const NOMI_Q = ["fa", "do", "sol", "re", "la", "mi", "si"];   // i sette nomi in ordine di quinte, da q = −1
  const LETTERE_Q = ["F", "C", "G", "D", "A", "E", "B"];
  const segni = (n) => (n > 0 ? "♯".repeat(n) : "♭".repeat(-n));
  const alterazioniQ = (q) => Math.floor((q + 1) / 7);           // 0 naturale, +1 diesis, −1 bemolle …
  const nomeQ = (q) => NOMI_Q[mod(q + 1, 7)] + segni(alterazioniQ(q));          // «fa♯», «si♭»
  const letteraQ = (q) => LETTERE_Q[mod(q + 1, 7)] + segni(alterazioniQ(q));    // sigla: «F♯», «B♭»
  const pcQ = (q) => mod(7 * q, 12);                              // una quinta = 7 semitoni
  const NERI = [1, 3, 6, 8, 10];                                  // i tasti neri dentro l'ottava
  const nero = (midi) => NERI.includes(mod(midi, 12));

  /* ---------- Scala maggiore ---------- */
  const SEMITONI_MAGGIORE = [0, 2, 4, 5, 7, 9, 11];               // tono, tono, semitono, tono, tono, tono, (semitono)
  // Posto di ogni grado rispetto alla tonica: l'unico q tra −1 e +5 che cade sul tasto giusto.
  const Q_GRADO = SEMITONI_MAGGIORE.map((st) => intervallo(-1, 5).find((q) => pcQ(q) === st));
  const ROMANI = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const scalaQ = (t) => Q_GRADO.map((d) => t + d);                // i sette gradi di t, in ordine di grado
  // I passi tra una nota e la successiva, dalla tonica all'ottava: «T» tono, «S» semitono.
  const PASSI_MAGGIORE = SEMITONI_MAGGIORE.concat(12).slice(1).map((v, i) => (v - SEMITONI_MAGGIORE[i] === 2 ? "T" : "S"));

  /* ---------- Le dodici tonalità maggiori dei pulsanti ---------- */
  // Prima quelle con i diesis (do sol re la mi si), poi quelle con i bemolle (fa si♭ mi♭ la♭ re♭ sol♭).
  const TONALITA = [0, 1, 2, 3, 4, 5, -1, -2, -3, -4, -5, -6];
  // Lo stesso insieme in ordine sul circolo delle quinte, in senso orario da do (in basso sol♭).
  const CIRCOLO = [0, 1, 2, 3, 4, 5, -6, -5, -4, -3, -2, -1];
  const nomeTonalita = (t) => nomeQ(t) + " maggiore";
  const relativaQ = (t) => t + 3;                                 // la relativa minore comincia dal VI grado
  const nomeRelativa = (t) => nomeQ(relativaQ(t)) + " minore";

  /* ---------- Armatura ---------- */
  // Le note naturali hanno i posti da −1 a +5: nella scala di t sono diesis i posti ≥ 6, bemolle i posti ≤ −2.
  // Le alterazioni escono già nell'ordine in cui si scrivono (fa do sol re la mi si · si mi la re sol do fa).
  function armatura(t) {
    const f = intervallo(t - 1, t + 5);
    const diesis = f.filter((q) => q >= 6), bemolle = f.filter((q) => q <= -2).reverse();
    if (diesis.length) return { n: diesis.length, segno: "♯", parola: "diesis", note: diesis };
    if (bemolle.length) return { n: bemolle.length, segno: "♭", parola: "bemolle", note: bemolle };
    return { n: 0, segno: "", parola: "", note: [] };
  }
  // «3 diesis: fa♯ do♯ sol♯» · «1 bemolle: si♭» · «nessuna alterazione»
  function fraseArmatura(t) {
    const a = armatura(t);
    return a.n ? `${a.n} ${a.parola}: ${a.note.map(nomeQ).join(" ")}` : "nessuna alterazione";
  }

  /* ---------- Tasti ---------- */
  // La tonica di t sul primo tasto da «base» in su.
  const tonicaMidi = (t, base) => base + mod(pcQ(t) - base, 12);
  // Le otto note della scala salendo (tonica … ottava), con nome, tasto e se il tasto è nero.
  function scalaMidi(t, base) {
    const b = tonicaMidi(t, base), s = scalaQ(t).concat(t);
    return s.map((q, i) => { const midi = b + (i === 7 ? 12 : SEMITONI_MAGGIORE[i]); return { q, nome: nomeQ(q), midi, nero: nero(midi) }; });
  }
  // Il nome di un tasto dentro la tonalità t: se è della scala ha il nome della scala; altrimenti il nome più vicino
  // al centro della tonalità, con le alterazioni della tonalità (in re♭ maggiore il tasto del fa♯ si chiama sol♭).
  function nomeMidiIn(t, midi) {
    const pc = mod(midi, 12), verso = Math.sign(alterazioniQ(t + 5) + alterazioniQ(t - 1));
    const cand = intervallo(t - 8, t + 12).filter((q) => pcQ(q) === pc && (verso === 0 || alterazioniQ(q) * verso >= 0))
      .sort((a, b) => Math.abs(a - (t + 2)) - Math.abs(b - (t + 2)));
    return nomeQ(cand[0]);
  }
  const NOMI_PC = ["do", "do♯", "re", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
  const nomeMidi = (m) => NOMI_PC[mod(m, 12)] + (Math.floor(m / 12) - 1);   // do4 = do centrale

  /* ---------- Triadi ---------- */
  const TIPI = {
    magg: { nome: "maggiore", sigla: "", semitoni: [0, 4, 7] },
    min: { nome: "minore", sigla: "m", semitoni: [0, 3, 7] },
    dim: { nome: "diminuito", sigla: "°", semitoni: [0, 3, 6] },
    aum: { nome: "aumentato", sigla: "+", semitoni: [0, 4, 8] },
  };
  const tipoDaSemitoni = (terza, quinta) => Object.keys(TIPI).find((k) => TIPI[k].semitoni[1] === terza && TIPI[k].semitoni[2] === quinta) || null;
  // Triade sul grado g della tonalità t, fatta con le sole note della scala (grado, terza, quinta sopra).
  function triade(t, g) {
    const s = scalaQ(t), q = [s[mod(g, 7)], s[mod(g + 2, 7)], s[mod(g + 4, 7)]];
    const tipo = tipoDaSemitoni(mod(pcQ(q[1]) - pcQ(q[0]), 12), mod(pcQ(q[2]) - pcQ(q[0]), 12));
    return { g: mod(g, 7), romano: ROMANI[mod(g, 7)], q, note: q.map(nomeQ), tipo, nomeTipo: TIPI[tipo].nome, sigla: letteraQ(q[0]) + TIPI[tipo].sigla };
  }
  // Le tre famiglie degli accordi della tonalità (quaderno §2.6): tonica I III VI · sottodominante II IV · dominante V VII.
  const FAMIGLIA = ["tonica", "sottodominante", "tonica", "sottodominante", "dominante", "tonica", "dominante"];
  // I tre tasti dell'accordo in posizione fondamentale, dalla fondamentale sul primo tasto da «base» in su.
  function triadeMidi(t, g, base) {
    const a = triade(t, g), b = tonicaMidi(a.q[0], base);
    return TIPI[a.tipo].semitoni.map((st) => b + st);
  }

  /* ---------- Notazione ABC (per disegnare il rigo con abcjs) ---------- */
  // Tonalità: «A», «Bb», «F#», «Gb», «Cb».
  const abcTonalita = (t) => LETTERE_Q[mod(t + 1, 7)] + (alterazioniQ(t) > 0 ? "#" : "b").repeat(Math.abs(alterazioniQ(t)));
  // Una nota scritta nella tonalità t (l'alterazione si scrive solo se l'armatura non la dà già). ottava: 4 = quella del do centrale.
  function abcNota(q, ottava, t) {
    const lettera = LETTERE_Q[mod(q + 1, 7)], alt = alterazioniQ(q);
    const inScala = scalaQ(t == null ? 0 : t).find((x) => LETTERE_Q[mod(x + 1, 7)] === lettera), altArm = alterazioniQ(inScala);
    const acc = alt === altArm ? "" : alt === 0 ? "=" : (alt > 0 ? "^" : "_").repeat(Math.abs(alt));
    const base = ottava >= 5 ? lettera.toLowerCase() : lettera;
    const segnoOtt = ottava >= 5 ? "'".repeat(ottava - 5) : ",".repeat(4 - ottava);
    return acc + base + segnoOtt;
  }

  /* ---------- Suono ---------- */
  const freqMidi = (m) => 440 * Math.pow(2, (m - 69) / 12);       // temperamento equabile, la4 = 440 Hz

  return {
    mod, intervallo, NOMI_Q, LETTERE_Q, segni, alterazioniQ, nomeQ, letteraQ, pcQ, NERI, nero,
    SEMITONI_MAGGIORE, Q_GRADO, ROMANI, scalaQ, PASSI_MAGGIORE,
    TONALITA, CIRCOLO, nomeTonalita, relativaQ, nomeRelativa, armatura, fraseArmatura,
    tonicaMidi, scalaMidi, nomeMidiIn, nomeMidi,
    TIPI, tipoDaSemitoni, triade, FAMIGLIA, triadeMidi,
    abcTonalita, abcNota, freqMidi,
  };
});
