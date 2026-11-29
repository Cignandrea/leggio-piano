/* Motore «tempo»: una battuta di quattro battiti come striscia, con dentro le note della divisione scelta e le sillabe per contare.
   Comando principale: la divisione (semiminime, crome, terzine, semicrome). Secondo comando: i battiti al minuto.
   «▶ Ascolta il metronomo» lo fa partire: clic sul battito (più forte sull'1), un clic leggero su ogni nota dentro il battito,
   e un segno che scorre sulla striscia (con «riduci movimento» si accende solo il battito che suona).
   Sillabe: solo ciò che è sicuro. Il numero sul battito, «e» sul mezzo battito, un puntino «·» sulle altre note:
   semiminime «1» · crome «1 e» · terzine «1 · ·» · semicrome «1 · e ·» (la «e» delle semicrome cade dove cade quella delle crome).
   Parametri della tavola: { bpm: 60 | 70 | 80 | 100 | 120, divisione: "semiminime" | "crome" | "terzine" | "semicrome" } */
(function (root) {
  "use strict";

  const DIVISIONI = [
    { v: "semiminime", t: "semiminime", n: 1, sillabe: [], nome: "semiminima" },
    { v: "crome", t: "crome", n: 2, sillabe: ["e"], nome: "croma" },
    { v: "terzine", t: "terzine", n: 3, sillabe: ["·", "·"], nome: "nota di terzina" },
    { v: "semicrome", t: "semicrome", n: 4, sillabe: ["·", "e", "·"], nome: "semicroma" },
  ];
  const VELOCITA = [60, 70, 80, 100, 120];
  const BATTITI = 4;
  const due = (x) => Math.round(x * 100) / 100;                       // al centesimo di secondo
  const virgola = (x) => String(due(x)).replace(".", ",");

  const calcola = {
    DIVISIONI, VELOCITA, BATTITI,
    divisione: (v) => DIVISIONI.find((d) => d.v === v) || DIVISIONI[1],
    battito: (bpm) => 60 / bpm,                                         // secondi per battito
    nota: (bpm, v) => 60 / bpm / calcola.divisione(v).n,                // secondi per nota
    perBattuta: (v) => BATTITI * calcola.divisione(v).n,
    // Le sillabe di ogni battito: il numero del battito, poi le sillabe della divisione
    sillabe: (v) => Array.from({ length: BATTITI }, (_, b) => [String(b + 1)].concat(calcola.divisione(v).sillabe)),
    secondi: (x) => (due(x) === 1 ? "1 secondo" : virgola(x) + " s"),
    // «a 60 un battito dura 1 secondo · in crome: 2 note per battito, 0,5 s l'una · 8 in una battuta»
    lettura(bpm, v) {
      const d = calcola.divisione(v);
      const dentro = d.n === 1 ? "1 nota per battito, lunga quanto il battito" : `${d.n} note per battito, ${calcola.secondi(calcola.nota(bpm, v))} l'una`;
      return `a **${bpm}** un battito dura ${calcola.secondi(calcola.battito(bpm))} · in ${d.t}: ${dentro} · ${calcola.perBattuta(v)}\u00a0in una battuta`;
    },
  };

  /* ---------- Clic del metronomo: un suono breve, programmato sull'orologio dell'audio ---------- */
  let ac = null;
  function audio() {
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return null;
    if (!ac) ac = new C();
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function clic(t, tipo) {
    const f = tipo === "uno" ? 1760 : tipo === "battito" ? 1175 : 880, v = tipo === "uno" ? 0.5 : tipo === "battito" ? 0.3 : 0.1;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.08);
    return o;
  }

  /* ---------- Disegno della battuta ---------- */
  const W = 360, X0 = 4, GAP = 6, BW = (W - 2 * X0 - 3 * GAP) / 4, YB = 34, HB = 96, YS = 154, H = 166;
  const bx = (b) => X0 + b * (BW + GAP);
  const nx = (b, j, n) => bx(b) + BW * (j + 0.5) / n - 3;               // la testa della nota, un po' a sinistra: il gambo sta a destra
  const r1 = (v) => Math.round(v * 10) / 10;

  const STILE = `
.tm-num{fill:var(--ink);font:700 20px var(--f-disp)} .tm-num.uno{font-weight:800}
.tm-blocco{fill:var(--wash);stroke:var(--rule);stroke-width:1;transition:fill .12s ease}
.tm-blocco.ora{fill:color-mix(in srgb,var(--mk-r) 14%,var(--surface));stroke:var(--mk-r)}
.tm-gambo{stroke:var(--ink);stroke-width:1.8} .tm-testa{fill:var(--ink)} .tm-testa.ora{fill:var(--mk-r)} .tm-trave{fill:var(--ink)}
.tm-tre{fill:var(--ink-2);font:italic 700 14px var(--f-body)}
.tm-sil{fill:var(--ink-2);font:600 16px var(--f-body)} .tm-sil.uno{fill:var(--ink);font-weight:700}
.tm-segno{stroke:var(--mk-r);stroke-width:3;stroke-linecap:round;opacity:0} .tm-segno.vede{opacity:1}
@media (prefers-reduced-motion: reduce){.tm-blocco{transition:none}}`;

  function striscia(PG, v) {
    const d = calcola.divisione(v), S = calcola.sillabe(v), s = PG.s;
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "g-svg tm-svg", role: "img",
      "aria-label": `Una battuta di 4 battiti in ${d.t}: ${S.map((x) => x.join(" ")).join(", ")}` });
    const blocchi = [], teste = [];
    for (let b = 0; b < BATTITI; b++) {
      svg.append(s("text", { x: r1(bx(b) + BW / 2), y: 24, "text-anchor": "middle", class: "tm-num" + (b === 0 ? " uno" : ""), text: String(b + 1) }));
      const r = s("rect", { class: "tm-blocco", x: r1(bx(b)), y: YB, width: r1(BW), height: HB, rx: 12 });
      svg.append(r); blocchi.push(r);
      // le note: teste, gambi, travi (crome: una, semicrome: due); «3» sopra la terzina
      const yT = YB + 66, yG = YB + 30, xs = [];
      for (let j = 0; j < d.n; j++) {
        const x = nx(b, j, d.n); xs.push(x);
        svg.append(s("line", { class: "tm-gambo", x1: r1(x + 6), y1: yT - 1, x2: r1(x + 6), y2: yG }));
        const e = s("ellipse", { class: "tm-testa", cx: r1(x), cy: yT, rx: 7, ry: 5, transform: `rotate(-20 ${r1(x)} ${yT})` });
        svg.append(e); teste.push({ b, j, e });
      }
      if (d.n > 1) {
        const a = xs[0] + 6, z = xs[d.n - 1] + 6;
        svg.append(s("rect", { class: "tm-trave", x: r1(a - 0.9), y: yG, width: r1(z - a + 1.8), height: 5 }));
        if (d.n === 4) svg.append(s("rect", { class: "tm-trave", x: r1(a - 0.9), y: yG + 9, width: r1(z - a + 1.8), height: 5 }));
        if (d.n === 3) svg.append(s("text", { class: "tm-tre", x: r1((a + z) / 2), y: yG - 7, "text-anchor": "middle", text: "3" }));
      }
      // le sillabe, sotto ogni nota
      S[b].forEach((sl, j) => svg.append(s("text", { x: r1(nx(b, j, d.n)), y: YS, "text-anchor": "middle",
        class: "tm-sil" + (j === 0 ? " uno" : ""), text: sl })));
    }
    const segno = s("line", { class: "tm-segno", x1: X0, y1: YB - 4, x2: X0, y2: YB + HB + 4 });
    svg.append(segno);
    // acceso: battito e nota che suonano (null = niente); pos: punto della battuta da 0 a 1 per il segno che scorre
    svg.metti = (b, j, pos) => {
      blocchi.forEach((r, i) => r.classList.toggle("ora", i === b));
      teste.forEach((x) => x.e.classList.toggle("ora", x.b === b && x.j === j));
      if (pos == null) segno.classList.remove("vede");
      else { const q = pos * BATTITI, bb = Math.min(BATTITI - 1, Math.floor(q)), x = r1(bx(bb) + (q - bb) * BW); segno.setAttribute("x1", x); segno.setAttribute("x2", x); segno.classList.add("vede"); }
    };
    return svg;
  }

  function disegna(ctx, param) {
    const PG = root.PG;
    PG.stile("pt-stile-tempo", STILE);
    let div = calcola.divisione(param.divisione).v, bpm = VELOCITA.includes(param.bpm) ? param.bpm : 60, svg = null;
    const fermo = () => (root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)").matches : false);

    const ascolta = PG.ascolta({
      t: "Ascolta il metronomo",
      avvia() {
        if (!audio()) return null;
        const d = calcola.divisione(div), nota = calcola.nota(bpm, div), battuta = calcola.battito(bpm) * BATTITI, t0 = ac.currentTime + 0.12;
        let prossima = 0, vivo = true, quadro = 0;
        const suoni = [];
        // si programmano i clic con un po' di anticipo, battuta dopo battuta, finché non si ferma
        const programma = () => {
          while (vivo && t0 + prossima * nota < ac.currentTime + 0.25) {
            const k = prossima % (BATTITI * d.n);
            suoni.push(clic(t0 + prossima * nota, k === 0 ? "uno" : k % d.n === 0 ? "battito" : "dentro"));
            prossima++;
          }
          while (suoni.length > 64) suoni.shift();
        };
        programma();
        const timer = setInterval(programma, 40);
        const guarda = () => {
          if (!vivo) return;
          const dt = ac.currentTime - t0;
          if (dt >= 0 && svg) {
            const pos = (dt % battuta) / battuta, q = Math.floor(dt / nota) % (BATTITI * d.n);
            svg.metti(Math.floor(q / d.n), q % d.n, fermo() ? null : pos);
          }
          quadro = root.requestAnimationFrame(guarda);
        };
        guarda();
        return () => {
          vivo = false; clearInterval(timer); root.cancelAnimationFrame(quadro);
          const t = ac.currentTime; suoni.forEach((o) => { try { o.stop(t); } catch (e) { /* già finito */ } });
          if (svg) svg.metti(null, null, null);
        };
      },
    });
    const cambia = () => { ascolta.ferma(); ridisegna(); };
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Divisione del battito", opzioni: DIVISIONI.map((d) => ({ v: d.v, t: d.t, aria: `${d.t}: ${d.n} per battito` })), valore: div, colonne: 2, su: (v) => { div = v; cambia(); } }),
      PG.scelta({ etichetta: "Battiti al minuto", opzioni: VELOCITA.map((b) => ({ v: b, t: String(b), aria: b + " battiti al minuto" })), valore: bpm, colonne: 5, su: (v) => { bpm = v; cambia(); } }),
      PG.riga(ascolta));

    function ridisegna() {
      svg = striscia(PG, div);
      ctx.graf.replaceChildren(svg);
      ctx.lettura(calcola.lettura(bpm, div));
    }
    ridisegna();
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("tempo", def);
})(typeof self !== "undefined" ? self : this);
