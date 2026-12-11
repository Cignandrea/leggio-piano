/* stato.js — lo stato condiviso dall'app.
   st.S è la giornata salvata sul telefono (chiave leggio-v2, lo stesso formato della 2.9.3);
   st.PLAN è la sessione risolta da piano.json ed esercizi.json; R è lo stato del momento, mai salvato.
   R.modo dice che cosa c'è sullo schermo: oggi, prima (prima del blocco), leggio (mentre suoni), pausa, mano (un blocco da leggere), fine.
   R.conto è il conto alla rovescia prima del blocco; R.dopo l'id del blocco appena finito; R.colpo l'ultimo colpo del metronomo;
   R.ripresa la frase «dov'eri» della riapertura; R.carica vero mentre la prima sessione arriva dalla rete. */
export const st = { S: null, PLAN: null, LIB: null, LIB_SEL: null, PLAN_ERR: false, DIARIO: null };
export const R = { running: false, ended: false, phase: -1, step: -1, metro: null, tick: null, saveK: 0, pillT: null, restartT: null,
  modo: "oggi", conto: null, dopo: null, colpo: null, ripresa: null, carica: false };
