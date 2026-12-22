/* La regola della seduta: decide che cosa proporre oggi e perché. Nessun disegno qui dentro: solo dati e scelte.
   Un esercizio: {id, nome, min, tipo: 'dita'|'scala'|'compito'|'ripasso', bene: giorni andati bene (0–3), ultimo: giorno, esito, passo, arrivo: giorno della lezione} */
const PASSI = [3, 7, 14, 30];   // dopo quanti giorni torna una cosa che ti riesce (scelta di progetto, non un dato di ricerca)
const PIENO = 3;                // in quanti giorni diversi deve andare bene per dire «ti riesce»
const FERMO = 3;                // dopo quanti giorni di attesa un compito passa davanti a tutti
const giorni = n => n === 0 ? "oggi" : n === 1 ? "ieri" : `${n} giorni fa`;

function seduta(es, oggi, minuti) {
  const liberi = es.filter(e => e.ultimo !== oggi), out = [];
  // se la seduta è stata interrotta, i minuti già suonati oggi contano
  const suonati = es.filter(e => e.ultimo === oggi).reduce((a, e) => a + e.min, 0);
  let restano = minuti - suonati;
  const metti = (e, perche) => { out.push({ e, perche }); restano -= e.min; };
  const vecchio = (a, b) => (a.ultimo ?? -99) - (b.ultimo ?? -99);

  // 1. Le dita, a turno: quello che non fai da più tempo
  const dita = liberi.filter(e => e.tipo === "dita").sort(vecchio)[0];
  if (dita && restano > 0 && !es.some(e => e.tipo === "dita" && e.ultimo === oggi)) metti(dita, "per scaldare le mani");

  // 1 bis. La scala del giorno, quando c'è tempo
  const scala = liberi.find(e => e.tipo === "scala");
  if (scala && minuti >= 20 && restano >= scala.min) metti(scala, "la scala di oggi");

  // 4. Il ripasso si prenota prima di riempire il resto, così non salta mai (con 10 minuti non c'è posto)
  const scaduti = liberi.filter(e => e.tipo === "ripasso" && oggi - e.ultimo >= PASSI[e.passo])
    .sort((a, b) => (oggi - b.ultimo) / PASSI[b.passo] - (oggi - a.ultimo) / PASSI[a.passo]);
  const ripasso = minuti >= 20 && !es.some(e => e.tipo === "ripasso" && e.ultimo === oggi) ? scaduti[0] : null;
  const ciSta = ripasso && ripasso.min <= restano;
  if (ciSta) restano -= ripasso.min;

  // 2 e 3. I compiti: prima ciò che non è andato, poi il nuovo, poi ciò che sta andando bene
  const rango = e => e.esito === "no" ? 0 : e.esito === "cosi" ? 1 : e.ultimo == null ? 2 : 3;
  const attesa = e => oggi - (e.ultimo ?? e.arrivo ?? 0);
  // chi aspetta da FERMO giorni o più passa davanti a tutti, il più vecchio per primo: nessun compito resta indietro
  const compiti = liberi.filter(e => e.tipo === "compito")
    .sort((a, b) => (attesa(b) >= FERMO ? attesa(b) : 0) - (attesa(a) >= FERMO ? attesa(a) : 0) || rango(a) - rango(b) || vecchio(a, b));
  let nuovi = minuti >= 20 ? 2 : 1, messi = 0;
  for (const e of compiti) {
    const nuovo = e.ultimo == null;
    if (nuovo && nuovi < 1 && attesa(e) < FERMO) continue;
    if (e.min > restano && (messi || suonati)) continue;
    if (nuovo) nuovi--;
    metti(e, nuovo ? "mai provato" : e.esito === "no" ? `${giorni(oggi - e.ultimo)}: non ancora` : e.esito === "cosi" ? `${giorni(oggi - e.ultimo)}: così così`
      : attesa(e) >= FERMO ? `fermo da ${attesa(e)} giorni`
      : `bene ${e.bene} ${e.bene === 1 ? "giorno" : "giorni"} su ${PIENO}`);
    messi++;
  }
  // Se i compiti sono finiti, il tempo che resta va ad altri ripassi già scaduti
  if (ciSta) out.push({ e: ripasso, perche: `ripasso, ${giorni(oggi - ripasso.ultimo)}` });
  for (const e of scaduti) if (e !== ripasso && !messi && e.min <= restano) metti(e, `ripasso, ${giorni(oggi - e.ultimo)}`);
  return out;
}

/* Che cosa succede dopo la tua risposta. Ritorna anche la frase da mostrare. */
function rispondi(e, esito, oggi) {
  const prima = e.bene; let frase;
  if (e.tipo === "dita") frase = "La prossima volta tocca a un altro esercizio di dita.";
  else if (e.tipo === "scala") frase = "Domani la scala cambia.";
  else if (e.tipo === "libero") frase = "Segnato nel diario.";
  else if (e.tipo === "ripasso") {
    if (esito === "no") { e.tipo = "compito"; e.bene = PIENO - 1; frase = "Torna fra i compiti finché non ti riesce di nuovo."; }
    else { if (esito === "bene") e.passo = Math.min(e.passo + 1, PASSI.length - 1); frase = `Torna fra ${PASSI[e.passo]} giorni.`; }
  } else if (esito === "bene") {
    if (e.ultimo !== oggi) e.bene = Math.min(PIENO, e.bene + 1);
    if (e.bene >= PIENO) { e.tipo = "ripasso"; e.passo = 0; e.fatto = true; frase = `Ti riesce. Torna come ripasso fra ${PASSI[0]} giorni.`; }
    else frase = e.bene === PIENO - 1 ? "Ancora un giorno così e ti riesce." : `Ancora ${PIENO - e.bene} giorni così e ti riesce.`;
  } else frase = esito === "cosi" ? "Domani torna fra i primi." : "Domani torna per primo, più lento.";
  e.ultimo = oggi; e.esito = esito;
  return { frase, salito: e.bene > prima };
}
if (typeof module !== "undefined") module.exports = { seduta, rispondi, PASSI, PIENO, FERMO };
