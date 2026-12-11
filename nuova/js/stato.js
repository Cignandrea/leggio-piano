/* stato.js — lo stato condiviso dall'app.
   st.S è la giornata salvata sul telefono (chiave leggio-v2, lo stesso formato della 2.9.3);
   st.PLAN è la sessione risolta da piano.json ed esercizi.json; R è lo stato del momento, mai salvato. */
export const st = { S: null, PLAN: null, LIB: null, LIB_SEL: null, PLAN_ERR: false, DIARIO: null };
export const R = { running: false, ended: false, phase: -1, step: -1, metro: null, tick: null, saveK: 0, pillT: null, restartT: null };
