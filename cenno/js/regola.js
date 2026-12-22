/* regola.js — la regola della seduta: decide che cosa proporre oggi e perché. Nessun disegno e nessun dato vero qui dentro:
   solo la scelta (i dati veri li prepara piano.js). È la regola provata su 180.000 giornate simulate (home3/regola.js): qui è
   divisa in pezzi, perché la pagina Compiti usa lo stesso ordine; tests/cenno_collaudo.py controlla che le due diano sempre
   le stesse sedute e le stesse frasi.
   Un esercizio: {id, nome, min, tipo: "dita"|"scala"|"compito"|"ripasso"|"libero", bene: giorni andati bene (0–3), ultimo: giorno,
   esito: "bene"|"cosi"|"no", passo, arrivo: giorno della lezione}. I giorni sono numeri interi. */
export const PASSI = [3, 7, 14, 30];   // dopo quanti giorni torna una cosa che ti riesce (scelta di progetto, non un dato di ricerca)
export const PIENO = 3;                // in quanti giorni diversi deve andare bene per dire «ti riesce»
export const FERMO = 3;                // dopo quanti giorni di attesa un compito passa davanti a tutti
export const giorni = n => n === 0 ? "oggi" : n === 1 ? "ieri" : `${n} giorni fa`;

const vecchio = (a, b) => (a.ultimo ?? -99) - (b.ultimo ?? -99);
const rango = e => e.esito === "no" ? 0 : e.esito === "cosi" ? 1 : e.ultimo == null ? 2 : 3;
const attesa = (e, oggi) => oggi - (e.ultimo ?? e.arrivo ?? 0);
const davanti = (e, oggi) => attesa(e, oggi) >= FERMO ? attesa(e, oggi) : 0;
/* I compiti: prima ciò che non è andato, poi il nuovo, poi ciò che sta andando bene; chi aspetta da FERMO giorni o più passa
   davanti a tutti, il più vecchio per primo: nessun compito resta indietro. */
export const ordina = (compiti, oggi) => compiti.slice().sort((a, b) => davanti(b, oggi) - davanti(a, oggi) || rango(a) - rango(b) || vecchio(a, b));
/* I ripassi scaduti, il più in ritardo per primo. */
export const scaduti = (es, oggi) => es.filter(e => e.tipo === "ripasso" && oggi - e.ultimo >= PASSI[e.passo])
  .sort((a, b) => (oggi - b.ultimo) / PASSI[b.passo] - (oggi - a.ultimo) / PASSI[a.passo]);

export function seduta(es, oggi, minuti){
  const liberi = es.filter(e => e.ultimo !== oggi), out = [];
  // se la seduta è stata interrotta, i minuti già suonati oggi contano
  const suonati = es.filter(e => e.ultimo === oggi).reduce((a, e) => a + e.min, 0);
  let restano = minuti - suonati;
  const metti = (e, perche) => { out.push({e, perche}); restano -= e.min; };

  // 1. Le dita, a turno: quello che non fai da più tempo
  const dita = liberi.filter(e => e.tipo === "dita").sort(vecchio)[0];
  if (dita && restano > 0 && !es.some(e => e.tipo === "dita" && e.ultimo === oggi)) metti(dita, "per scaldare le mani");

  // 2. La scala del giorno, quando c'è tempo
  const scala = liberi.find(e => e.tipo === "scala");
  if (scala && minuti >= 20 && restano >= scala.min) metti(scala, "la scala di oggi");

  // 4. Il ripasso si prenota prima di riempire il resto, così non salta mai (con 10 minuti non c'è posto)
  const S = scaduti(liberi, oggi);
  const ripasso = minuti >= 20 && !es.some(e => e.tipo === "ripasso" && e.ultimo === oggi) ? S[0] : null;
  const ciSta = ripasso && ripasso.min <= restano;
  if (ciSta) restano -= ripasso.min;

  // 3. I compiti, nel loro ordine; i mai provati al più due per seduta (uno con 10 minuti)
  let nuovi = minuti >= 20 ? 2 : 1, messi = 0;
  for (const e of ordina(liberi.filter(x => x.tipo === "compito"), oggi)){
    const nuovo = e.ultimo == null, da = attesa(e, oggi);
    if (nuovo && nuovi < 1 && da < FERMO) continue;
    if (e.min > restano && (messi || suonati)) continue;
    if (nuovo) nuovi--;
    metti(e, nuovo ? "mai provato" : e.esito === "no" ? `${giorni(oggi - e.ultimo)}: non ancora` : e.esito === "cosi" ? `${giorni(oggi - e.ultimo)}: così così`
      : da >= FERMO ? `fermo da ${da} giorni`
      : `bene ${e.bene} ${e.bene === 1 ? "giorno" : "giorni"} su ${PIENO}`);
    messi++;
  }
  // se i compiti sono finiti, il tempo che resta va ad altri ripassi già scaduti
  if (ciSta) out.push({e: ripasso, perche: `ripasso, ${giorni(oggi - ripasso.ultimo)}`});
  for (const e of S) if (e !== ripasso && !messi && e.min <= restano) metti(e, `ripasso, ${giorni(oggi - e.ultimo)}`);
  return out;
}

/* Che cosa succede dopo la tua risposta: cambia l'esercizio e ritorna la frase da mostrare. */
export function rispondi(e, esito, oggi){
  const prima = e.bene; let frase;
  if (e.tipo === "dita") frase = "La prossima volta tocca a un altro esercizio di dita.";
  else if (e.tipo === "scala") frase = "Domani la scala cambia.";
  else if (e.tipo === "libero") frase = "Segnato nel diario.";
  else if (e.tipo === "ripasso"){
    if (esito === "no"){ e.tipo = "compito"; e.bene = PIENO - 1; frase = "Torna fra i compiti finché non ti riesce di nuovo."; }
    else { if (esito === "bene") e.passo = Math.min(e.passo + 1, PASSI.length - 1); frase = `Torna fra ${PASSI[e.passo]} giorni.`; }
  } else if (esito === "bene"){
    if (e.ultimo !== oggi) e.bene = Math.min(PIENO, e.bene + 1);
    if (e.bene >= PIENO){ e.tipo = "ripasso"; e.passo = 0; e.fatto = true; frase = `Ti riesce. Torna come ripasso fra ${PASSI[0]} giorni.`; }
    else frase = e.bene === PIENO - 1 ? "Ancora un giorno così e ti riesce." : `Ancora ${PIENO - e.bene} giorni così e ti riesce.`;
  } else frase = esito === "cosi" ? "Domani torna fra i primi." : "Domani torna per primo, più lento.";
  e.ultimo = oggi; e.esito = esito;
  return {frase, salito: e.bene > prima};
}
