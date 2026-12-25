/* suono.js — note guida, accordi, clic del metronomo e segnali, con la Web Audio API.
   Portato dal Leggio 2.9.3. Sul telefono il suono parte solo dopo un gesto completo (tocco rilasciato, clic, tasto). */
export let AC = null;
let master = null, avvisa = () => {};
/* La pagina riceve lo stato del suono: "on", "off" (da sbloccare con un tocco) o "no" (il browser non suona). */
export const suStatoSuono = fn => { avvisa = fn || (() => {}); };
export const statoSuono = () => !AC ? "off" : AC.state === "running" ? "on" : "off";
function setSound(s){ try { avvisa(s); } catch(e){} }
export function audio(){
  if (!AC){
    const C = window.AudioContext || window.webkitAudioContext; if (!C){ setSound("no"); return null; }
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch(e){}
    AC = new C(); master = AC.createGain(); master.gain.value = 0.9;
    const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 5000;
    const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(lp); lp.connect(comp); comp.connect(AC.destination);
    AC.onstatechange = () => setSound(AC.state === "running" ? "on" : "off");
  }
  if (AC.state !== "running"){
    try { const buf = AC.createBuffer(1, 1, 22050), src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination); src.start(0); } catch(e){}
    try { const p = AC.resume(); if (p && p.then) p.then(() => setSound(AC.state === "running" ? "on" : "off"), () => setSound("off")); } catch(e){}
  } else setSound("on");
  return AC;
}
["pointerup", "touchend", "keydown"].forEach(ev => document.addEventListener(ev, () => { if (!AC || AC.state !== "running") audio(); }, {passive: true}));
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
/* tone e click ritornano ciò che hanno messo in fila, così chi li ha programmati può toglierli (motore.js, in pausa). */
export function tone(m, t, dur, g){
  const a = audio(); if (!a) return []; dur = dur || 1.6; g = g || 0.3;
  const f = hz(m), gn = a.createGain();
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.006); gn.gain.exponentialRampToValueAtTime(g * 0.35, t + 0.25); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  gn.connect(master);
  return [["triangle",1,1],["sine",2,0.35],["sine",3,0.14]].map(([type, mult, amp]) => { const o = a.createOscillator(), og = a.createGain(); o.type = type; o.frequency.value = f * mult; og.gain.value = amp; o.connect(og); og.connect(gn); o.start(t); o.stop(t + dur + 0.05); return o; });
}
export const chord = (ms, t, dur) => ms.forEach(m => tone(m, t, dur || 1.8, 0.18));
export function click(t, acc){ const a = audio(); if (!a) return []; const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = acc ? 1760 : 1180; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(acc ? 0.6 : 0.38, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08); return [o]; }
export function chime(){ const a = audio(); if (!a) return; const t = a.currentTime + 0.05; tone(84, t, 1.2, 0.22); tone(88, t + 0.18, 1.4, 0.22); try { navigator.vibrate && navigator.vibrate([120,80,120]); } catch(e){} }
export function phaseSound(){ const a = audio(); if (!a) return; const t = a.currentTime + 0.03; tone(76, t, 0.5, 0.2); tone(79, t + 0.12, 0.6, 0.2); }
export function prova(){ const a = audio(); if (!a) return; const t = a.currentTime + 0.08; [60,64,67,72].forEach((m, i) => tone(m, t + i * 0.22, 1.2)); click(t + 1.1, true); }
