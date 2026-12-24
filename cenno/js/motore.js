/* motore.js — il tempo al piano: conteggio d'attacco, metronomo con le note guida, giri di accordi, volte e fasi.
   Suoni e tempi sono quelli dell'app in uso (pianificazione in anticipo sull'orologio dell'audio,
   salto se il sistema rallenta il timer, ripartenza dopo ogni volta). La pagina si aggiorna attraverso ui.
   Aggiunto nella 3.0: ui.colpo, che a ogni colpo dice alla pagina quanti colpi mancano alla fine della volta
   (le caselle al leggio e il preavviso del cambio di fase). Aggiunto con Cenno: il segno a schermo aspetta il tempo che il suono
   impiega a uscire (fra). Suoni e tempi restano quelli di prima. */
import { st, R } from "./stato.js";
import { curBlock, curFig, groupOf, bpmOf, valOf, giroOf, tempoDi, chordsOf, sameRh, isFig, isGiro, isMetro, hasBeat,
  fasiOf, phaseNow, repsOf, targetOf, isScale, sk, scSel, addPlayed } from "./blocchi.js";
import { colpo as colpoDi } from "./armonia.js";
import { AC, audio, click, tone, chime, phaseSound } from "./suono.js";
import { salva, salvaSubito } from "./dati.js";

/* Ganci verso la pagina: li riempie suona.js. */
export const ui = {
  kb(){}, giro(){}, barra(){}, palco(){}, blocco(){}, conta(){}, annuncia(){},
  attacco(){},          // (testo, tipo, ms): il conteggio d'attacco e gli avvisi grandi; testo null li toglie
  battito(){},          // (k): il battito del metronomo libero, da 0 a 3; -1 li spegne
  metroLibero(){},      // (acceso): il pulsante del metronomo libero
  bloccoFinito(){},     // un esercizio è finito: si passa a «Com'è andata?»
  colpo(){},            // (n, resta): il colpo n della volta (da 0) e quanti colpi restano, compreso questo
};

/* Fra quanti millisecondi si sente un suono programmato per l'istante t: il segno a schermo parte allora. outputLatency è il tempo
   che il suono impiega a uscire (su una cassa senza fili anche due decimi di secondo). */
const fra = (a, t) => Math.max(0, (t - a.currentTime + (a.outputLatency || 0)) * 1000);

/* Il primo colpo si programma subito, prima che la pagina si ridisegni: aspettando il primo giro dell'orologio arrivava tardi ogni
   volta che disegnare il leggio durava più di un decimo di secondo (dopo «Inizia» e «Riprendi»), e oltre i 60 ms non si sentiva.
   Se il suono sta ancora tornando (dopo una chiamata) si aspetta che ci sia, così il segno a schermo non parte prima di lui. */
const PRIMO = 0.3; // il tempo di disegnare il leggio: così anche il primo segno si accende col suo clic
/* Quanto prima si programmano i suoni. Se la pagina resta ferma (il telefono che gira o si apre, un altro lavoro) sono già in fila e
   non se ne accorgono. Ciò che in pausa non è ancora partito si toglie (zitto): la pausa resta immediata.
   I segni a schermo invece si decidono all'ultimo, rileggendo l'orologio del suono: se il suono rallenta, il segno lo segue. */
const ANTICIPO = 4, SEGNO = 0.15;
const orologio = (a, me, tic) => {
  me.segni = [];
  const giro = () => {
    if (a.state !== "running") return;
    if (!me.fine) tic();
    while (me.segni.length && me.segni[0].t < a.currentTime + SEGNO){ const {t, fn} = me.segni.shift(); setTimeout(() => { if (R.metro === me) fn(); }, fra(a, t)); }
    if (me.fine && !me.segni.length) clearInterval(me.timer);
  };
  me.timer = setInterval(giro, 25); giro();
};
const inFila = (me, t, suoni) => { me.fila = (me.fila || []).filter(x => x.t > AC.currentTime); me.fila.push({t, suoni}); };
const zitto = me => (me.fila || []).forEach(x => { if (x.t > AC.currentTime) x.suoni.forEach(o => { try { o.disconnect(); } catch(e){} }); });
export function metroStop(){ if (R.metro){ clearInterval(R.metro.timer); zitto(R.metro); R.metro = null; } clearTimeout(R.restartT); R.step = -1; }
export function metroStart(countIn){
  const a = audio(), b = curBlock(); if (!a || !b) return;
  const F = curFig(); metroStop(); if (!F || !F.hands.length) return;
  const L = F.groups[0].steps.length, NG = F.groups.length, g0 = groupOf(b, F), total = (NG - g0) * L;
  let next = 0, c = 0, k = -1, sub = 0, g = g0;
  const me = {}; R.metro = me;
  const clic = (t, forte) => inFila(me, t, click(t, forte)), nota = (m, t, dura, forza) => inFila(me, t, tone(m, t, dura, forza));
  const later = (t, fn) => me.segni.push({t, fn});
  orologio(a, me, () => {
    if (!next) next = a.currentTime + PRIMO;
    else if (next < a.currentTime - 0.3) next = a.currentTime + 0.05; // timer rallentato dal sistema: si salta, niente raffica di note
    while (next < a.currentTime + ANTICIPO){
      const beat = 60 / bpmOf(b), v = valOf(b, F);
      if (c < (countIn || 0)){ c++; const cc = c; clic(next, cc === 1); later(next, () => ui.attacco(String(cc), "conto")); }
      else if (sub === 0 && k + 1 >= total){ me.fine = true; later(next, runEnded); return; } // volta finita all'ultimo gruppo
      else {
        if (sub === 0){
          k++; const pos = k % L; if (pos === 0 && k > 0) g++;
          if (st.S.snd.clic) clic(next, pos === 0);
          if (st.S.snd.note) F.groups[g].steps[pos].forEach(n => nota(n.m, next, Math.min(1.8, beat * v * 1.3), 0.3));
          const gg = g, first = k === 0;
          later(next, () => { if (first) ui.attacco(null); st.S.group[b.id] = gg; R.step = pos; ui.kb(); });
        } else if (st.S.snd.clic) clic(next, false);
        { const n = k * v + sub, resta = total * v - n; later(next, () => ui.colpo(n, resta)); }
        sub = sub + 1 >= v ? 0 : sub + 1;
      }
      next += beat;
    }
  });
}
export function giroStart(countIn){
  const a = audio(), b = curBlock(); if (!a || !b) return;
  const g = giroOf(b), C = chordsOf(g); metroStop(); if (!C.length) return;
  const i0 = (st.S.giroPos[b.id] || 0) % C.length, seq = [];
  for (let i = i0; i < C.length; i++) for (let j = 0; j < C[i].beats; j++) seq.push([i, j]);
  let next = 0, c = 0, k = -1;
  const me = {}; R.metro = me;
  const clic = (t, forte) => inFila(me, t, click(t, forte)), nota = (m, t, dura, forza) => inFila(me, t, tone(m, t, dura, forza));
  const later = (t, fn) => me.segni.push({t, fn});
  orologio(a, me, () => {
    if (!next) next = a.currentTime + PRIMO;
    else if (next < a.currentTime - 0.3) next = a.currentTime + 0.05;
    while (next < a.currentTime + ANTICIPO){
      const beat = 60 / bpmOf(b);
      if (c < (countIn || 0)){ c++; const cc = c; clic(next, cc === 1); later(next, () => ui.attacco(String(cc), "conto")); }
      else if (k + 1 >= seq.length){ me.fine = true; later(next, runEnded); return; }
      else {
        k++; const [idx, bb] = seq[k], ch = C[idx];
        if (st.S.snd.clic) clic(next, bb === 0);
        if (st.S.snd.note && g.ritmo){ // «Da zero»: il basso e l'accordo sui colpi dell'accompagnamento
          const sola = phaseNow(b) < fasiOf(b).length ? fasiOf(b)[phaseNow(b)].mano : null, che = colpoDi(g.ritmo, bb, ch.beats).replace(sola === "r" ? "b" : sola === "l" ? "a" : "-", ""), lungo = Math.min(3, beat * ch.beats * 0.9);
          if (che.includes("b")) ch.bass.forEach(n => nota(n.m, next, lungo, 0.17));
          if (che.includes("a")) ch.rh.forEach(n => nota(n.m, next, g.ritmo === "lungo" ? lungo : beat * 0.9, 0.15));
        } else if (st.S.snd.note){
          const d = Math.min(3, beat * ch.beats * 0.9), q = beat * 0.9;
          if (bb === 0){
            const hold = ch.slash && idx > 0 && sameRh(C[idx - 1], ch); // sul passaggio del basso la destra tiene
            if (!hold) ch.rh.forEach(n => nota(n.m, next, d, 0.15));
            ch.bass.forEach(n => nota(n.m, next, g.quarti ? q : d, 0.17));
          } else if (g.quarti) ch.bass.forEach(n => nota(n.m, next, q, 0.17));
        }
        const ii = idx, first = k === 0, n = k, resta = seq.length - k;
        later(next, () => { if (first) ui.attacco(null); st.S.giroPos[b.id] = ii; R.step = bb; ui.giro(); ui.colpo(n, resta); });
      }
      next += beat;
    }
  });
}
/* Metronomo libero, per i blocchi di solo testo con «bpm»: nessun conteggio di volte. */
export function freeMetro(on){
  const b = curBlock(); metroStop(); ui.attacco(null);
  if (on && b && isMetro(b)){
    const a = audio(); if (!a) return;
    let next = a.currentTime + 0.12, n = 0; const me = {free: true}; R.metro = me;
    me.timer = setInterval(() => {
      if (next < a.currentTime - 0.3) next = a.currentTime + 0.05;
      while (next < a.currentTime + 0.15){ click(next, n % 4 === 0); const k = n % 4; setTimeout(() => { if (R.metro === me) ui.battito(k); }, fra(a, next)); n++; next += 60 / bpmOf(b); }
    }, 25);
    wake();
  }
  const acceso = !!(R.metro && R.metro.free); ui.metroLibero(acceso); if (!acceso) ui.battito(-1);
}

/* ---------- Tempo suonato, volte e fasi ---------- */
function startTick(){
  stopTick(); let last = performance.now();
  R.tick = setInterval(() => {
    const b = curBlock(); if (!b) return;
    const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now;
    addPlayed(b, dt); if (++R.saveK % 20 === 0) salva();
  }, 250);
}
function stopTick(){ if (R.tick){ clearInterval(R.tick); R.tick = null; } }
const renderLive = () => { ui.kb(); ui.giro(); };
export function beginBeat(n){ const b = curBlock(); if (isFig(b)) metroStart(n); else if (isGiro(b)) giroStart(n); }
/* Fine di una volta: si conta; poi si riparte dopo il conteggio, o si passa alla fase dopo, o il blocco è finito. */
function runEnded(){
  const b = curBlock(); R.metro = null; R.step = -1;
  if (!b || !R.running) return;
  const F = fasiOf(b), i = phaseNow(b), r = repsOf(b); r[i] = (r[i] || 0) + 1;
  const n = r[i], N = targetOf(b, F[i]);
  st.S.group[b.id] = 0; st.S.giroPos[b.id] = 0; salva(); ui.conta();
  if (n < N){ renderLive(); ui.barra(); ui.attacco(`Volta ${n} di ${N}`, "volta", 1100); ui.annuncia(`Volta ${n} di ${N}`); R.restartT = setTimeout(() => { if (R.running && !R.metro) beginBeat(tempoDi(curBlock())); }, 1100); }
  else if (i + 1 < F.length){ st.S.ph[b.id] = i + 1; R.phase = i + 1; onPhaseChange(true); }
  else blockEnded();
}
export function onPhaseChange(force){
  const b = curBlock(), ph = fasiOf(b)[phaseNow(b)];
  st.S.group[b.id] = 0; st.S.giroPos[b.id] = 0;
  const was = !!R.metro || !!force; metroStop();
  ui.palco(); ui.barra();
  if (ph.nome && fasiOf(b).length > 1){ ui.attacco("Ora: " + (ph.giro ? ph.nome : ph.nome.toLowerCase()), "fase", 2200); phaseSound(); ui.annuncia("Ora " + ph.nome); }
  if (was && R.running) R.restartT = setTimeout(() => { if (R.running && !R.metro) beginBeat(tempoDi(curBlock())); }, 1300);
}
export function start(){
  const b = curBlock(); if (!b || !hasBeat(b)) return; audio();
  if (R.ended){ st.S.rep[b.id] = []; st.S.ph[b.id] = 0; st.S.group[b.id] = 0; st.S.giroPos[b.id] = 0; R.ended = false; R.phase = 0; ui.blocco(); }
  R.running = true; startTick(); beginBeat(tempoDi(curBlock())); wake(); ui.barra(); ui.annuncia("Avviato");
}
export function pause(){ R.running = false; stopTick(); metroStop(); ui.attacco(null); salva(); if (R.modo){ ui.barra(); renderLive(); } }
export function blockEnded(){
  const b = curBlock(); R.running = false; stopTick(); metroStop(); R.ended = true; st.S.done[b.id] = true;
  if (isScale(b)){ const k = sk(b), f = st.S.scalaFatte[k] || (st.S.scalaFatte[k] = []), t = scSel(b).ton; if (!f.includes(t)) f.push(t); }
  salva(); chime(); ui.annuncia("Esercizio finito"); ui.bloccoFinito();
}

/* ---------- Schermo acceso mentre suoni; pausa se la pagina va in secondo piano ---------- */
/* Lo schermo resta acceso finché la pagina «Suona» è aperta, non solo a metronomo acceso: anche dove canti o cerchi le note in pausa
   le mani sono sui tasti e nessuno tocca il telefono. Chiusa la pagina, o finita la seduta, torna a spegnersi da solo. */
let wl = null, serve = false;
export async function wake(){
  serve = true; if (wl || !("wakeLock" in navigator)) return;
  const mio = wl = {}; // chiesto e non ancora arrivato: non se ne chiede un altro
  try { const x = await navigator.wakeLock.request("screen"); wl = x; x.addEventListener("release", () => { if (wl === x) wl = null; }); if (!serve) riposa(); }
  catch(e){ if (wl === mio) wl = null; }
}
export function riposa(){ serve = false; const x = wl; if (x && x.release){ wl = null; x.release().catch(() => {}); } }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && R.modo && R.modo !== "fine") wake(); // via dalla pagina il telefono l'aveva lasciato
  if (document.visibilityState === "hidden"){ if (R.running){ pause(); ui.annuncia("In pausa"); } if (R.metro && R.metro.free) freeMetro(false); salvaSubito(); }
});
