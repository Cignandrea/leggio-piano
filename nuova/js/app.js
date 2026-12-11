/* app.js — il Leggio rifatto: apre la giornata, disegna Oggi e il blocco, risponde ai tocchi.
   Sul telefono chiuso si vede una cosa per volta (Oggi, il blocco o la fine); da aperto due metà:
   a sinistra la sessione, a destra il blocco in mano, con i comandi sotto. */
import { st, R } from "./stato.js";
import { LS, caricaStato, salva, salvaSubito, pianoDallaCache, aggiornaPiano, leggiDiario, cambiataAltrove, testoPerClaude, segnaCopiato,
  copiaDeiDati, carry, leggiDoveEri, scriviDoveEri, oggi, ora } from "./dati.js";
import { blocks, curBlock, curFig, blockComplete, phaseNow, firstTodo, fasiOf, targetOf, countOf, repsOf, hasBeat, isScale, isQuiz,
  scSel, sk, groupOf, bpmOf, qz, newRound, quizTime } from "./blocchi.js";
import { ui, start, pause, metroStop, metroStart, freeMetro, onPhaseChange, blockEnded } from "./motore.js";
import { audio, chord, tone, prova, suStatoSuono } from "./suono.js";
import { triade, tonNome } from "./teoria.js";
import { $, $$, h, azione, annuncia } from "./dom.js";
import { tastoDa } from "./tastiera.js";
import { aggiornaFigura, aggiornaGiro, aggiornaPalco, playSus, battito, metroLibero, filaEl } from "./palco.js";
import { vistaBlocco, aggiornaConta, aggiornaFasi, rifaiPalco, attacco, mostraRipresa as ripresaBlocco } from "./blocco.js";
import { vistaSessione, vistaVuota, vistaFine, aggiornaTempo, restanti, fatti, mostraRipresa as ripresaOggi } from "./oggi.js";
import { scriviDiario } from "./diario.js";

const largo = matchMedia("(min-width: 760px)");
const vista = () => st.S.view === "fine" ? "fine" : st.S.view === "blocco" ? "blocco" : "oggi";

/* ---------- Disegno ---------- */
function render(){
  document.body.dataset.vista = vista();
  if (!st.PLAN){ vistaVuota(); $("#blocco").replaceChildren(); barra(); return; }
  const destra = vista() !== "fine" && (vista() === "blocco" || largo.matches) ? st.S.cur : -1;
  vistaSessione(destra);
  if (vista() === "fine") vistaFine(); else vistaBlocco();
  barra();
  if (largo.matches && destra >= 0 && destra !== centrato) centra();
}
/* Da aperto: il blocco in mano resta in vista nella lista a sinistra (solo quando cambia blocco, per non togliere lo scorrimento a mano). */
let centrato = -1;
function centra(){
  const c = $("#sessione"), v = c && c.querySelector(".c-voce[aria-current]"); if (!v) return;
  centrato = st.S.cur;
  const r = v.getBoundingClientRect(), rc = c.getBoundingClientRect();
  if (r.top < rc.top + 8 || r.bottom > rc.bottom - 8) c.scrollTop += r.top - rc.top - Math.max(16, (rc.height - r.height) / 3);
}
/* I comandi sotto il pollice: «Indietro» e il pulsante del momento. */
function barra(){
  const el = $("#mano"); if (!el) return;
  if (!st.PLAN){ el.replaceChildren(); return; }
  const v = vista(), n = blocks().length;
  if (v === "oggi" && !largo.matches){
    const nd = fatti(), dove = riprendiDa();
    el.replaceChildren(h("div", {class: "comandi"}, nd === n ? azione("Com'è andata?", "fine", "primaria")
      : nd > 0 || (st.S.rep[curBlock()?.id] || []).some(x => x > 0) ? azione(`Riprendi dal blocco ${dove + 1}`, "riprendi", "primaria")
      : h("button", {type: "button", class: "c-azione", "data-peso": "primaria", "data-act": "start"}, h("span", null, "Inizia, ", h("span", {class: "c-dato", "data-certezza": "stimato"}, `${restanti()} minuti`)))));
    return;
  }
  if (v === "fine"){ el.replaceChildren(h("div", {class: "comandi"}, azione("Indietro", "lastblock"), azione("Copia per Claude", "perclaude", "primaria", {id: "perclaude"}))); return; }
  const b = curBlock(); if (!b){ el.replaceChildren(); return; }
  const last = st.S.cur === n - 1, prima = azione("Indietro", "prev", "secondaria", {disabled: st.S.cur === 0 ? true : null, "aria-label": "Blocco prima"});
  const avanti = last ? "Fine" : R.ended ? "Avanti" : h("span", null, "Fatto", h("span", {class: "se-c-e-posto"}, ", avanti")), dopo = {"aria-label": last ? "Fine della sessione" : R.ended ? "Avanti, al blocco dopo" : "Fatto, al blocco dopo"};
  if (!hasBeat(b)){ el.replaceChildren(h("div", {class: "comandi"}, prima, azione(avanti, "next", "primaria", dopo))); return; }
  const started = repsOf(b).some(x => x > 0) || (st.S.group[b.id] || 0) > 0 || (st.S.giroPos[b.id] || 0) > 0;
  const play = R.running ? "Pausa" : R.ended ? "Ancora" : started ? "Riprendi" : "Avvia";
  el.replaceChildren(h("div", {class: "comandi"}, prima, azione(play, "play", R.ended ? "secondaria" : "primaria"), azione(avanti, "next", R.ended ? "primaria" : "secondaria", dopo)));
}
/* Dov'eri: il blocco in mano se è iniziato e non finito, altrimenti il primo da fare. */
function riprendiDa(){ const b = curBlock(); return b && !st.S.done[b.id] && !blockComplete(b) ? st.S.cur : firstTodo(); }
function normalizza(){
  if (st.S.lib){ if (typeof st.S.curOggi === "number") st.S.cur = st.S.curOggi; st.S.lib = null; } // esercizio aperto dalla vecchia app: si torna alla sessione
  if (st.S.view === "esercizi") st.S.view = "oggi";
  if (!st.PLAN) return;
  if (!(st.S.cur >= 0 && st.S.cur < blocks().length)) st.S.cur = 0;
  if (st.S.view !== "oggi" && !curBlock()) st.S.view = "oggi";
  if (st.S.view === "oggi") st.S.cur = riprendiDa();
  const b = curBlock(); R.phase = b ? phaseNow(b) : -1; R.ended = blockComplete(b); R.step = -1;
}
function go(view, i){
  if (R.running) pause(); metroStop();
  st.S.view = view; if (typeof i === "number") st.S.cur = Math.max(0, Math.min(blocks().length - 1, i));
  const b = curBlock(); R.ended = blockComplete(b); R.phase = b ? phaseNow(b) : -1; R.step = -1;
  ripresaBlocco(null); ripresaOggi(null);
  salva(); render();
  if (largo.matches){ const c = $("#blocco"); if (c) c.scrollTop = 0; } else window.scrollTo({top: 0});
  const t = $(view === "oggi" && !largo.matches ? "#titolo" : "#titolo-blocco"); if (t){ try { t.focus({preventScroll: true}); } catch(e){} }
}
function diario(){ const t = scriviDiario(); if (t){ const s = $("#dstat"); if (s) s.textContent = `Salvato nel diario alle ${t}.`; } }

/* ---------- I ganci del motore ---------- */
Object.assign(ui, {
  kb: aggiornaFigura, giro: aggiornaGiro, barra, fasi: aggiornaFasi, palco: rifaiPalco, blocco: render, conta: () => { aggiornaConta(); aggiornaTempo(); },
  annuncia, attacco, battito, metroLibero, tempoSuonato: aggiornaTempo, bloccoFinito: diario,
});
suStatoSuono(s => { const el = $("#stato-suono"); if (el) el.textContent = s === "on" ? "Suono attivo." : s === "no" ? "Questo browser non riproduce suoni." : "Il suono parte al primo tocco."; });

/* ---------- Tocchi ---------- */
let azzerato = null;
function copia(testo, bottone, riserva, fatto){
  const seleziona = () => { const box = $(riserva); if (box){ box.textContent = testo; box.hidden = false; const r = document.createRange(); r.selectNodeContents(box); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } if (bottone) bottone.textContent = "Selezionato: copialo"; };
  try { navigator.clipboard.writeText(testo).then(() => { if (bottone) bottone.textContent = "Copiato"; if (fatto) fatto(); }, seleziona); } catch(e){ seleziona(); }
}
document.addEventListener("click", ev => {
  const kb = ev.target.closest("svg.kb-tocca");
  if (kb){ const m = tastoDa(kb, ev.clientX, ev.clientY), a = m == null ? null : audio(); if (a) tone(m, a.currentTime + 0.02, 1.3); return; }
  const t = ev.target.closest("[data-act]"); if (!t || t.disabled) return;
  const act = t.dataset.act, b = curBlock(), S = st.S;
  switch (act){
    case "start": audio(); go("blocco", firstTodo()); break;
    case "riprendi": audio(); go("blocco", riprendiDa()); break;
    case "open": audio(); go("blocco", +t.dataset.i); break;
    case "home": go("oggi"); break;
    case "fine": go("fine"); break;
    case "lastblock": go("blocco", blocks().length - 1); break;
    case "prev": go("blocco", S.cur - 1); break;
    case "next": S.done[b.id] = true; salva(); diario(); if (S.cur + 1 >= blocks().length) go("fine"); else go("blocco", S.cur + 1); break;
    case "play": if (S.view !== "blocco"){ S.view = "blocco"; document.body.dataset.vista = "blocco"; salva(); }
      R.running ? pause() : start();
      if (R.running && isScale(b)){ const c = $("#spunto"); if (c) c.scrollIntoView({block: "nearest", behavior: "smooth"}); } break;
    case "phase": { const i = +t.dataset.i, f = fasiOf(b)[i]; if (countOf(b, i) >= targetOf(b, f)) repsOf(b)[i] = 0; S.ph[b.id] = i; R.ended = false; salva();
      if (R.phase !== i){ R.phase = i; onPhaseChange(false); } barra(); aggiornaConta(); break; }
    case "scton": case "scott": { if (!isScale(b)) break; if (R.running) pause(); metroStop();
      const cur = scSel(b); S.scala[sk(b)] = act === "scton" ? {ton: t.dataset.v, ott: cur.ott} : {ton: cur.ton, ott: +t.dataset.v === 1 ? 1 : 2};
      S.rep[b.id] = []; S.ph[b.id] = 0; S.group[b.id] = 0; R.ended = false; R.phase = 0; salva(); render();
      { const now = scSel(b); annuncia(`${tonNome(now.ton)}, ${now.ott === 1 ? "una ottava" : "due ottave"}`); const d = $(".scelta-scala"); if (d) d.open = true; } break; }
    case "grp": { const F = curFig(); const was = !!R.metro; metroStop(); S.group[b.id] = (groupOf(b, F) + (+t.dataset.d) + F.groups.length) % F.groups.length; salva(); if (was) metroStart(0); else aggiornaFigura(); break; }
    case "bpm": case "bpmset": S.bpm[sk(b)] = Math.max(30, Math.min(176, act === "bpm" ? bpmOf(b) + (+t.dataset.d) : (+t.dataset.v || 60)));
      { const v = $("#bpmv"); if (v) v.textContent = S.bpm[sk(b)]; $$("#passi [data-act=bpmset]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.v === S.bpm[sk(b)]))); } salva(); break;
    case "metro": freeMetro(!(R.metro && R.metro.free)); break;
    case "valore": S.vsel[sk(b)] = +t.dataset.v; t.parentNode.querySelectorAll("[data-act=valore]").forEach(x => x.setAttribute("aria-pressed", String(x === t))); salva(); break;
    case "snd": { const k = t.dataset.k; S.snd[k] = !S.snd[k]; $$(`[data-act="snd"][data-k="${k}"]`).forEach(x => x.setAttribute("aria-pressed", String(S.snd[k]))); salva(); break; }
    case "prova": prova(); break;
    case "fila": if (t.dataset.v === "1"){ S.fila[b.id] = (S.fila[b.id] || 0) + 1; S.best[b.id] = Math.max(S.best[b.id] || 0, S.fila[b.id]); } else S.fila[b.id] = 0; salva(); { const f = $("#fila"); if (f) f.replaceWith(filaEl(b)); } break;
    case "gview": S.gview[b.id] = t.dataset.v; salva(); rifaiPalco(); break;
    case "mostra": { const q = qz(b.id); q.rev = true; quizTime(b, q); const a = audio(); if (a) chord(triade(b.widget.ton, q.queue[0]).map(x => x.m), a.currentTime + 0.05); salva(); rifaiPalco(); break; }
    case "tri": { const a = audio(); if (a) chord(triade(b.widget.ton, +t.dataset.i).map(x => x.m), a.currentTime + 0.05); break; }
    case "quiz": { const q = qz(b.id), i = q.queue[0]; quizTime(b, q);
      if (t.dataset.v === "1"){ q.queue.shift(); q.done.push(i); }
      else { q.err[i] = (q.err[i] || 0) + 1; const e = S.qerr[b.id] || (S.qerr[b.id] = [0,0,0,0,0,0,0]); e[i]++; q.queue.push(q.queue.shift()); }
      q.rev = false;
      if (!q.queue.length){ const pi = phaseNow(b); repsOf(b)[pi] = countOf(b, pi) + 1; newRound(q); salva(); if (blockComplete(b)){ blockEnded(); break; } }
      salva(); rifaiPalco(); break; }
    case "ancora": { const q = qz(b.id); newRound(q); S.rep[b.id] = []; R.ended = false; salva(); render(); break; }
    case "undo": { let i = phaseNow(b); const r = repsOf(b);
      if (!(r[i] > 0)){ let j = i - 1; while (j >= 0 && !(r[j] > 0)) j--; if (j < 0) break; i = j; }
      r[i]--; const wasEnded = R.ended; R.ended = false; if (wasEnded) S.done[b.id] = false; salva();
      if (phaseNow(b) !== i){ S.ph[b.id] = i; R.phase = i; onPhaseChange(false); }
      if (wasEnded){ render(); diario(); } else { barra(); aggiornaConta(); }
      annuncia("Tolta l'ultima volta"); break; }
    case "sus": playSus(t.dataset.k); break;
    case "gusto": S.gusto[t.dataset.id] = t.dataset.v; t.parentNode.querySelectorAll("[data-act=gusto]").forEach(x => x.setAttribute("aria-pressed", String(x === t))); salva(); break;
    case "rate": { const nt = $("#nota"); if (nt) S.nota = nt.value; S.val[t.dataset.id] = t.dataset.v; salva(); diario(); render(); break; }
    case "perclaude": { diario(); const {txt, last} = testoPerClaude(); copia(txt, t, largo.matches || vista() === "fine" ? (vista() === "fine" ? "#pctext" : "#pctext-oggi") : "#pctext-oggi", () => segnaCopiato(last)); break; }
    case "copia": copia(st.PLAN.messaggio, t, "#msgtext"); break;
    case "copia-dati": {
      const blob = new Blob([JSON.stringify(copiaDeiDati(), null, 2)], {type: "application/json"}), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `leggio-dati-${oggi()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      const s = $("#stato-dati"); if (s) s.textContent = `Copia salvata nei download: leggio-dati-${oggi()}.json.`; break; }
    case "reset": { azzerato = JSON.stringify(S); pause(); st.S = carry(S); salvaSubito(); normalizza(); render();
      const s = $("#stato-dati"); if (s){ s.replaceChildren("La sessione di oggi è azzerata. ", azione("Annulla", "annulla-reset", "secondaria")); s.closest("details").open = true; } break; }
    case "annulla-reset": if (azzerato){ st.S = JSON.parse(azzerato); azzerato = null; salvaSubito(); normalizza(); render(); const s = $("#stato-dati"); if (s){ s.textContent = "Ripristinata la sessione di oggi."; s.closest("details").open = true; } } break;
    case "riprova": aggiornaPiano().then(() => { normalizza(); render(); }); break;
  }
});
let notaT = null;
document.addEventListener("input", ev => { if (ev.target && ev.target.id === "nota"){ st.S.nota = ev.target.value; salva(); clearTimeout(notaT); notaT = setTimeout(diario, 900); } });
document.addEventListener("keydown", ev => {
  const tg = ev.target && ev.target.tagName;
  if (/^(TEXTAREA|INPUT|SELECT|BUTTON|A|SUMMARY)$/.test(tg || "")) return; // sui comandi lo spazio fa già il suo lavoro
  if (!st.PLAN || vista() === "fine" || (vista() === "oggi" && !largo.matches)) return;
  const b = curBlock(); if (!b) return;
  if (ev.code === "Space"){ ev.preventDefault(); if (hasBeat(b)){ R.running ? pause() : start(); } }
  else if (ev.key === "ArrowRight"){ st.S.done[b.id] = true; diario(); st.S.cur + 1 >= blocks().length ? go("fine") : go("blocco", st.S.cur + 1); }
  else if (ev.key === "ArrowLeft" && st.S.cur > 0) go("blocco", st.S.cur - 1);
});
largo.addEventListener("change", () => { if (!R.running) render(); else barra(); });

/* ---------- Un'altra pagina (la vecchia app) ha scritto la giornata: si rilegge ---------- */
function rileggi(){ if (R.running || !cambiataAltrove()) return; caricaStato(); st.DIARIO = leggiDiario(); normalizza(); render(); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") rileggi(); });
window.addEventListener("storage", e => { if (e.key === LS) rileggi(); });
window.addEventListener("pagehide", () => { salvaSubito(); scriviDoveEri({visto: new Date().toISOString(), giorno: st.S.day, vista: vista(), blocco: st.S.cur}); });

/* ---------- Apertura ---------- */
caricaStato();
pianoDallaCache();
st.DIARIO = leggiDiario();
normalizza();
{ // «dov'eri»: si dice una volta, alla riapertura, se oggi c'è già qualcosa di fatto
  const d = leggiDoveEri(), b = st.PLAN ? curBlock() : null, S = st.S;
  const fatto = Object.values(S.done || {}).some(Boolean) || Object.values(S.rep || {}).some(r => (r || []).some(x => x > 0));
  if (st.PLAN && b && fatto){
    const quando = d.giorno === S.day && d.visto ? ` alle ${new Date(d.visto).toLocaleTimeString("it-IT", {hour: "2-digit", minute: "2-digit"})}` : "";
    if (S.view === "blocco" || largo.matches) ripresaBlocco(`Ripreso da dove eri${quando}: blocco ${S.cur + 1} di ${blocks().length}.`);
    else ripresaOggi(`Dov'eri${quando}: blocco ${riprendiDa() + 1}, «${blocks()[riprendiDa()].titolo}».`);
  }
}
render();
aggiornaPiano().then(({cambiato}) => { if (R.running) return; if (cambiato || st.PLAN_ERR || !st.PLAN){ normalizza(); render(); } });
if ("serviceWorker" in navigator && (/\.github\.io$/.test(location.hostname) || ["localhost", "127.0.0.1"].includes(location.hostname))){
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
