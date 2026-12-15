/* stato.js — lo stato condiviso dall'app.
   st.S è la giornata salvata sul telefono (chiave leggio-v2, lo stesso formato della 2.9.3);
   st.PIANO è la sessione della lezione, risolta da piano.json ed esercizi.json; st.PERCORSO il percorso di percorso.json;
   st.PLAN è la sessione che l'app usa: quella della lezione, o la seduta del percorso (percorso.js, componi);
   R è lo stato del momento, mai salvato.
   R.modo dice che cosa c'è sullo schermo: home, oggi (i blocchi di oggi), prima (prima del blocco), leggio (mentre suoni), pausa,
   mano (un blocco da leggere), fine; e le pagine: percorso, tappa (R.tappa), esercizi, gruppo (R.gruppo), lezione, altro, benvenuto.
   R.da è la pagina da cui si è aperto un esercizio (esercizi, gruppo o tappa), per tornarci.
   R.conto è il conto alla rovescia prima del blocco; R.dopo l'id del blocco appena finito; R.colpo l'ultimo colpo del metronomo;
   R.ripresa la frase «dov'eri» della riapertura; R.carica vero mentre la prima sessione arriva dalla rete. */
export const st = { S: null, PLAN: null, PIANO: null, PERCORSO: null, LIB: null, LIB_SEL: null, PLAN_ERR: false, DIARIO: null };
export const R = { running: false, ended: false, phase: -1, step: -1, metro: null, tick: null, saveK: 0, pillT: null, restartT: null,
  modo: "home", tappa: 0, gruppo: null, da: null, conto: null, dopo: null, colpo: null, ripresa: null, carica: false };
