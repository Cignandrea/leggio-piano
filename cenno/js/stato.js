/* stato.js — lo stato condiviso dall'app.
   st.S è la giornata salvata sul telefono (chiave leggio-cenno-giornata, la forma della 3.2 più i campi della seduta);
   st.PIANO è la sessione della lezione, risolta da piano.json ed esercizi.json; st.PERCORSO il percorso di percorso.json;
   st.PLAN è la seduta di oggi, composta dalla regola (piano.js): i suoi blocchi sono quelli che si suonano, in fila;
   st.FILA le stesse voci col loro perché; st.VOCI tutto ciò che la regola conosce, per id; st.SOLO un esercizio aperto da solo (da Compiti, Esercizi o una tappa).
   R è lo stato del momento, mai salvato. R.modo dice che cosa c'è nella pagina «Suona» quando è aperta (null se è chiusa):
   scheda (prima di suonare), conto, leggio (mentre suoni), pausa, mano (un blocco da leggere), esito (com'è andata),
   risposta (che cosa cambia), fine. R.conto è il conto alla rovescia; R.colpo l'ultimo colpo del metronomo;
   R.carica vero mentre la prima sessione arriva dalla rete. */
export const st = { S: null, PLAN: null, FILA: [], VOCI: new Map(), PIANO: null, PERCORSO: null, LIB: null, SOLO: null, PLAN_ERR: false, DIARIO: null };
export const R = { running: false, ended: false, phase: -1, step: -1, metro: null, tick: null, saveK: 0, pillT: null, restartT: null,
  modo: null, conto: null, colpo: null, risposta: null, carica: false };
