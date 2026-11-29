/* Motore «rigo»: il doppio rigo del pianoforte con una nota sola, e sotto la tastiera con il suo tasto.
   Comando principale: «‹ più grave» e «più acuta ›» spostano la nota di un posto sul rigo (riga → spazio → riga),
   dal do due ottave sotto il do centrale al do due ottave sopra. La nota resta nel suo rigo finché ci si scrive
   con al massimo due tagli addizionali, poi passa nell'altro.
   Secondo comando: «violino · basso» porta la nota nella STESSA posizione dell'altro rigo: il posto è uguale, il nome cambia.
   Parametri della tavola: { chiave: "violino" | "basso", p: posizione iniziale (0 = prima riga … 8 = quinta riga, da −4 a 12) }
   Le chiavi sono i tracciati di abcjs 6.4.4 (MIT, vendor/LICENZE.md). */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  // Posizione sul rigo: p = 0 prima riga, 1 primo spazio … 8 quinta riga; −2 e 10 i primi tagli addizionali, −4 e 12 i secondi.
  // Nota in gradi dal do centrale: d = 0 do4, 1 re4 … −1 si3. La chiave dice quale nota sta sulla prima riga (§2.3):
  // violino mi4 (d = 2), basso sol2 (d = −10).
  const PRIMA_RIGA = { violino: 2, basso: -10 };
  const P_MIN = -4, P_MAX = 12, D_MIN = -14, D_MAX = 14;   // dal do2 al do6
  const NOMI = ["do", "re", "mi", "fa", "sol", "la", "si"], SEMI = [0, 2, 4, 5, 7, 9, 11];
  const ORD_F = ["prima", "seconda", "terza", "quarta", "quinta"], ORD_M = ["primo", "secondo", "terzo", "quarto"];
  const FUORI = { "-1": "sotto la prima riga", "-2": "primo taglio sotto", "-3": "sotto il primo taglio", "-4": "secondo taglio sotto",
    9: "sopra la quinta riga", 10: "primo taglio sopra", 11: "sopra il primo taglio", 12: "secondo taglio sopra" };
  const ALTRA = { violino: "basso", basso: "violino" };

  const calcola = {
    PRIMA_RIGA, P_MIN, P_MAX, D_MIN, D_MAX,
    nota: (chiave, p) => p + PRIMA_RIGA[chiave],
    posto: (chiave, d) => d - PRIMA_RIGA[chiave],
    nome: (d) => NOMI[PN.mod(d, 7)],
    nomeOttava: (d) => NOMI[PN.mod(d, 7)] + (4 + Math.floor(d / 7)),
    midi: (d) => 60 + 12 * Math.floor(d / 7) + SEMI[PN.mod(d, 7)],
    posizione: (p) => FUORI[p] || (PN.mod(p, 2) === 0 ? ORD_F[p / 2] + " riga" : ORD_M[(p - 1) / 2] + " spazio"),
    // le righe e gli spazi del rigo (senza tagli) con il nome della nota in quella chiave
    scala: (chiave) => PN.intervallo(0, 8).map((p) => ({ p, riga: p % 2 === 0, nome: NOMI[PN.mod(calcola.nota(chiave, p), 7)] })),
    // Dove sta sulla tastiera, con il do centrale come riferimento: «il sol sopra il do centrale», «il fa sotto il do centrale»,
    // un'ottava più in là «il re un'ottava più su di quello sopra il do centrale»; i do si dicono per ottave.
    tastiera(d) {
      const n = calcola.nome(d), OTT = { 7: "un'ottava sopra", 14: "due ottave sopra", "-7": "un'ottava sotto", "-14": "due ottave sotto" };
      if (d === 0) return "è il do centrale";
      if (OTT[d]) return `è il do ${OTT[d]} il do centrale`;
      if (d > 0 && d < 7) return `è il ${n} sopra il do centrale`;
      if (d < 0 && d > -7) return `è il ${n} sotto il do centrale`;
      return d > 0 ? `è il ${n} un'ottava più su di quello sopra il do centrale` : `è il ${n} un'ottava più giù di quello sotto il do centrale`;
    },
    // Un passo più su o più giù: il rigo resta lo stesso finché la nota ci sta (al massimo due tagli), poi si passa all'altro.
    sposta(chiave, p, verso) {
      const d = calcola.nota(chiave, p) + verso;
      if (d < D_MIN || d > D_MAX) return null;
      const q = calcola.posto(chiave, d);
      if (q >= P_MIN && q <= P_MAX) return { chiave, p: q };
      const c = ALTRA[chiave];
      return { chiave: c, p: calcola.posto(c, d) };
    },
    lettura(chiave, p) {
      const d = calcola.nota(chiave, p), altra = ALTRA[chiave], da = calcola.nota(altra, p);
      return `**${calcola.nome(d)}** · chiave di ${chiave}, ${calcola.posizione(p)} · sulla tastiera ${calcola.tastiera(d)} · nella stessa posizione, in chiave di ${altra}, c'è **${calcola.nome(da)}**`;
    },
  };

  /* ---------- Disegno ---------- */
  const CHIAVE_G = "M9.69 -37.41c0.09 -0.09 0.24 -0.06 0.36 0c0.12 0.09 0.57 0.6 0.96 1.11c1.77 2.34 3.21 5.85 3.57 8.73c0.21 1.56 0.03 3.27 -0.45 4.86c-0.69 2.31 -1.92 4.47 -4.23 7.44c-0.3 0.39 -0.57 0.72 -0.6 0.75c-0.03 0.06 0 0.15 0.18 0.78c0.54 1.68 1.38 4.44 1.68 5.49l0.09 0.42l0.39 0c1.47 0.09 2.76 0.51 3.96 1.29c1.83 1.23 3.06 3.21 3.39 5.52c0.09 0.45 0.12 1.29 0.06 1.74c-0.09 1.02 -0.33 1.83 -0.75 2.73c-0.84 1.71 -2.28 3.06 -4.02 3.72l-0.33 0.12l0.03 1.26c0 1.74 -0.06 3.63 -0.21 4.62c-0.45 3.06 -2.19 5.49 -4.47 6.21c-0.57 0.18 -0.9 0.21 -1.59 0.21c-0.69 0 -1.02 -0.03 -1.65 -0.21c-1.14 -0.27 -2.13 -0.84 -2.94 -1.65c-0.99 -0.99 -1.56 -2.16 -1.71 -3.54c-0.09 -0.81 0.06 -1.53 0.45 -2.13c0.63 -0.99 1.83 -1.56 3 -1.53c1.5 0.09 2.64 1.32 2.73 2.94c0.06 1.47 -0.93 2.7 -2.37 2.97c-0.45 0.06 -0.84 0.03 -1.29 -0.09l-0.21 -0.09l0.09 0.12c0.39 0.54 0.78 0.93 1.32 1.26c1.35 0.87 3.06 1.02 4.35 0.36c1.44 -0.72 2.52 -2.28 2.97 -4.35c0.15 -0.66 0.24 -1.5 0.3 -3.03c0.03 -0.84 0.03 -2.94 0 -3c-0.03 0 -0.18 0 -0.36 0.03c-0.66 0.12 -0.99 0.12 -1.83 0.12c-1.05 0 -1.71 -0.06 -2.61 -0.3c-4.02 -0.99 -7.11 -4.35 -7.8 -8.46c-0.12 -0.66 -0.12 -0.99 -0.12 -1.83c0 -0.84 0 -1.14 0.15 -1.92c0.36 -2.28 1.41 -4.62 3.3 -7.29l2.79 -3.6c0.54 -0.66 0.96 -1.2 0.96 -1.23c0 -0.03 -0.09 -0.33 -0.18 -0.69c-0.96 -3.21 -1.41 -5.28 -1.59 -7.68c-0.12 -1.38 -0.15 -3.09 -0.06 -3.96c0.33 -2.67 1.38 -5.07 3.12 -7.08c0.36 -0.42 0.99 -1.05 1.17 -1.14zm2.01 4.71c-0.15 -0.3 -0.3 -0.54 -0.3 -0.54c-0.03 0 -0.18 0.09 -0.3 0.21c-2.4 1.74 -3.87 4.2 -4.26 7.11c-0.06 0.54 -0.06 1.41 -0.03 1.89c0.09 1.29 0.48 3.12 1.08 5.22c0.15 0.42 0.24 0.78 0.24 0.81c0 0.03 0.84 -1.11 1.23 -1.68c1.89 -2.73 2.88 -5.07 3.15 -7.53c0.09 -0.57 0.12 -1.74 0.06 -2.37c-0.09 -1.23 -0.27 -1.92 -0.87 -3.12zm-2.94 20.7c-0.21 -0.72 -0.39 -1.32 -0.42 -1.32c0 0 -1.2 1.47 -1.86 2.37c-2.79 3.63 -4.02 6.3 -4.35 9.3c-0.03 0.21 -0.03 0.69 -0.03 1.08c0 0.69 0 0.75 0.06 1.11c0.12 0.54 0.27 0.99 0.51 1.47c0.69 1.38 1.83 2.55 3.42 3.42c0.96 0.54 2.07 0.9 3.21 1.08c0.78 0.12 2.04 0.12 2.94 -0.03c0.51 -0.06 0.45 -0.03 0.42 -0.3c-0.24 -3.33 -0.72 -6.33 -1.62 -10.08c-0.09 -0.39 -0.18 -0.75 -0.18 -0.78c-0.03 -0.03 -0.42 0 -0.81 0.09c-0.9 0.18 -1.65 0.57 -2.22 1.14c-0.72 0.72 -1.08 1.65 -1.05 2.64c0.06 0.96 0.48 1.83 1.23 2.58c0.36 0.36 0.72 0.63 1.17 0.9c0.33 0.18 0.36 0.21 0.42 0.33c0.18 0.42 -0.18 0.9 -0.6 0.87c-0.18 -0.03 -0.84 -0.36 -1.26 -0.63c-0.78 -0.51 -1.38 -1.11 -1.86 -1.83c-1.77 -2.7 -0.99 -6.42 1.71 -8.19c0.3 -0.21 0.81 -0.48 1.17 -0.63c0.3 -0.09 1.02 -0.3 1.14 -0.3c0.06 0 0.09 0 0.09 -0.03c0.03 -0.03 -0.51 -1.92 -1.23 -4.26zm3.78 7.41c-0.18 -0.03 -0.36 -0.06 -0.39 -0.06c-0.03 0 0 0.21 0.18 1.02c0.75 3.18 1.26 6.3 1.5 9.09c0.06 0.72 0 0.69 0.51 0.42c0.78 -0.36 1.44 -0.96 1.98 -1.77c1.08 -1.62 1.2 -3.69 0.3 -5.55c-0.81 -1.62 -2.31 -2.79 -4.08 -3.15z", CHIAVE_F = "M6.3 -7.8c0.36 -0.03 1.65 0 2.13 0.03c3.6 0.42 6.03 2.1 6.93 4.86c0.27 0.84 0.36 1.5 0.36 2.58c0 0.9 -0.03 1.35 -0.18 2.16c-0.78 3.78 -3.54 7.08 -8.37 9.96c-1.74 1.05 -3.87 2.13 -6.18 3.12c-0.39 0.18 -0.75 0.33 -0.81 0.36c-0.06 0.03 -0.15 0.06 -0.18 0.06c-0.15 0 -0.33 -0.18 -0.33 -0.33c0 -0.15 0.06 -0.21 0.51 -0.48c3 -1.77 5.13 -3.21 6.84 -4.74c0.51 -0.45 1.59 -1.5 1.95 -1.95c1.89 -2.19 2.88 -4.32 3.15 -6.78c0.06 -0.42 0.06 -1.77 0 -2.19c-0.24 -2.01 -0.93 -3.63 -2.04 -4.71c-0.63 -0.63 -1.29 -1.02 -2.07 -1.2c-1.62 -0.39 -3.36 0.15 -4.56 1.44c-0.54 0.6 -1.05 1.47 -1.32 2.22l-0.09 0.21l0.24 -0.12c0.39 -0.21 0.63 -0.24 1.11 -0.24c0.3 0 0.45 0 0.66 0.06c1.92 0.48 2.85 2.55 1.95 4.38c-0.45 0.99 -1.41 1.62 -2.46 1.71c-1.47 0.09 -2.91 -0.87 -3.39 -2.25c-0.18 -0.57 -0.21 -1.32 -0.03 -2.28c0.39 -2.25 1.83 -4.2 3.81 -5.19c0.69 -0.36 1.59 -0.6 2.37 -0.69zm11.58 2.52c0.84 -0.21 1.71 0.3 1.89 1.14c0.3 1.17 -0.72 2.19 -1.89 1.89c-0.99 -0.21 -1.5 -1.32 -1.02 -2.25c0.18 -0.39 0.6 -0.69 1.02 -0.78zm0 7.5c0.84 -0.21 1.71 0.3 1.89 1.14c0.21 0.87 -0.3 1.71 -1.14 1.89c-0.87 0.21 -1.71 -0.3 -1.89 -1.14c-0.21 -0.84 0.3 -1.71 1.14 -1.89z";
  const STILE = `
.rg-riga{stroke:var(--ink-2);stroke-width:1.2}
.rg-spento .rg-riga{stroke:var(--key-edge);stroke-width:1}
.rg-chiave{fill:var(--ink);transition:fill .15s ease}
.rg-spento .rg-chiave{fill:var(--key-edge)}
.rg-attivo.violino .rg-chiave{fill:var(--mk-r)} .rg-attivo.basso .rg-chiave{fill:var(--mk-l)}
.rg-sbarra{stroke:var(--ink-2);stroke-width:1.6}
.rg-nome{fill:var(--ink-2);font:500 14px var(--f-body)}
.rg-nome.forte{font-weight:800}
.rg-attivo.violino .rg-nome.forte{fill:var(--mk-r)} .rg-attivo.basso .rg-nome.forte{fill:var(--mk-l)}
.rg-fantasma{fill:none;stroke:var(--key-edge);stroke-width:1.4}
.rg-taglio-f{stroke:var(--key-edge);stroke-width:1.2}
.rg-centrale{fill:var(--ink-2);font:600 14px var(--f-body)}
.rg-taglio{stroke:var(--ink);stroke-width:1.6}
.rg-nota{cursor:pointer;outline:none}
.rg-testa{transition:transform .15s ease;transform-box:fill-box;transform-origin:center}
.rg-nota.violino .rg-testa{fill:var(--mk-r)} .rg-nota.basso .rg-testa{fill:var(--mk-l)}
.rg-nota.suona .rg-testa{transform:scale(1.2)}
.rg-nota:focus-visible .rg-testa{stroke:var(--focus);stroke-width:3}
.rg-etic{font:800 20px var(--f-disp);paint-order:stroke;stroke:var(--surface);stroke-width:5px;stroke-linejoin:round}
.rg-etic.violino{fill:var(--mk-r)} .rg-etic.basso{fill:var(--mk-l)}
.rg-frecce{display:grid;grid-template-columns:1fr 56px 1fr;gap:8px}
.rg-frecce .btn{min-height:52px;padding:0 10px;white-space:nowrap}
.rg-suona{padding:0}
@media (prefers-reduced-motion: reduce){ .rg-nota.suona .rg-testa{transform:none} }`;

  // Geometria (unità su larghezza 360): 16 tra due righe, 8 per posizione.
  const W = 360, PASSO = 8, Y0 = { violino: 110, basso: 254 }, HTOT = 300;
  const X_R0 = 14, X_R1 = 292, X_NOTA = 214, X_FANT = 86, X_RIGHE = 312, X_SPAZI = 342;
  const y = (chiave, p) => Y0[chiave] - p * PASSO;
  const K = 16 / 7.75;   // le chiavi di abcjs: 7,75 unità tra due righe

  function rigoSvg(PG, chiave, p, su) {
    const s = PG.s, d = calcola.nota(chiave, p), r1 = (v) => Math.round(v * 10) / 10;
    const svg = s("svg", { viewBox: `0 0 ${W} ${HTOT}`, class: "g-svg rg", role: "group",
      "aria-label": `Doppio rigo: ${calcola.nomeOttava(d)} in chiave di ${chiave}, ${calcola.posizione(p)}` });
    for (const c of ["violino", "basso"]) {
      const g = s("g", { class: (c === chiave ? "rg-attivo " : "rg-spento ") + c, "aria-hidden": "true" });
      for (let q = 0; q <= 8; q += 2) g.append(s("line", { class: "rg-riga", x1: X_R0, x2: X_R1, y1: y(c, q), y2: y(c, q) }));
      g.append(c === "violino"
        ? s("path", { class: "rg-chiave", d: CHIAVE_G, transform: `translate(22 ${y(c, 2)}) scale(${r1(K * 100) / 100})` })
        : s("path", { class: "rg-chiave", d: CHIAVE_F, transform: `translate(24 ${y(c, 6)}) scale(${r1(K * 100) / 100})` }));
      if (c === chiave) calcola.scala(c).forEach((x) => g.append(s("text", { class: "rg-nome" + (x.p === p ? " forte" : ""), x: x.riga ? X_RIGHE : X_SPAZI, y: y(c, x.p) + 5, "text-anchor": "middle", text: x.nome })));
      svg.append(g);
    }
    svg.append(s("line", { class: "rg-sbarra", x1: X_R0, x2: X_R0, y1: y("violino", 8), y2: y("basso", 0), "aria-hidden": "true" }));
    // il do centrale, sempre: un taglio e una testa vuota in ciascun rigo, e il nome in mezzo
    const fant = s("g", { "aria-hidden": "true" });
    [["violino", -2], ["basso", 10]].forEach(([c, q]) => {
      if (c === chiave && q === p) return;
      fant.append(s("line", { class: "rg-taglio-f", x1: X_FANT - 15, x2: X_FANT + 15, y1: y(c, q), y2: y(c, q) }),
        s("ellipse", { class: "rg-fantasma", cx: X_FANT, cy: y(c, q), rx: 9, ry: 6.6, transform: `rotate(-20 ${X_FANT} ${y(c, q)})` }));
    });
    fant.append(s("text", { class: "rg-centrale", x: X_FANT - 8, y: (y("violino", -2) + y("basso", 10)) / 2 + 5, text: "do centrale" }));
    svg.append(fant);
    // la nota, con i suoi tagli addizionali
    const Y = y(chiave, p), tagli = [];
    for (let q = -2; q >= p; q -= 2) tagli.push(q);
    for (let q = 10; q <= p; q += 2) tagli.push(q);
    tagli.forEach((q) => svg.append(s("line", { class: "rg-taglio", x1: X_NOTA - 17, x2: X_NOTA + 17, y1: y(chiave, q), y2: y(chiave, q), "aria-hidden": "true" })));
    const nota = s("g", { class: "rg-nota " + chiave, tabindex: 0, role: "button", "aria-label": `Ascolta ${calcola.nomeOttava(d)}` },
      s("g", { transform: `rotate(-20 ${X_NOTA} ${Y})` }, s("ellipse", { class: "rg-testa", cx: X_NOTA, cy: Y, rx: 10.5, ry: 7.6 })),
      s("rect", { x: X_NOTA - 22, y: Y - 22, width: 44, height: 44, fill: "transparent" }));
    nota.addEventListener("click", su);
    nota.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); su(); } });
    svg.append(nota, s("text", { class: "rg-etic " + chiave, x: X_NOTA + 20, y: Y + 7, "aria-hidden": "true", text: calcola.nome(d) }));
    svg.suona = (on) => nota.classList.toggle("suona", !!on);
    return svg;
  }

  function disegna(ctx, param) {
    const PG = root.PG, h = PG.h;
    PG.stile("pt-stile-rigo", STILE);
    let chiave = param.chiave === "basso" ? "basso" : "violino";
    let p = Number.isInteger(param.p) && param.p >= P_MIN && param.p <= P_MAX ? param.p : 2;
    let rigo = null, tast = null, timer = null;

    function suona() {
      const d = calcola.nota(chiave, p), m = calcola.midi(d);
      PG.zitto(); PG.suonaNote([m], { durata: 1.4 });
      clearTimeout(timer);
      if (rigo) rigo.suona(true); if (tast) tast.illumina(m, true);
      timer = setTimeout(() => { if (rigo) rigo.suona(false); if (tast) tast.illumina(m, false); }, 320);
    }
    const giu = h("button", { type: "button", class: "btn", "data-passo": "-1", text: "‹ più grave", onclick: () => passo(-1) });
    const su = h("button", { type: "button", class: "btn", "data-passo": "1", text: "più acuta ›", onclick: () => passo(1) });
    const play = h("button", { type: "button", class: "btn rg-suona", "aria-label": "Ascolta la nota", onclick: suona },
      h("span", { class: "ascolta-i", "aria-hidden": "true", text: "▶" }));
    const sc = PG.scelta({ etichetta: "Chiave", colonne: 2, valore: chiave,
      opzioni: [{ v: "violino", t: "violino", aria: "chiave di violino" }, { v: "basso", t: "basso", aria: "chiave di basso" }],
      su: (v) => { if (v !== chiave) { chiave = v; ridisegna(); } } });
    ctx.comandi.replaceChildren(h("div", { class: "rg-frecce" }, giu, play, su), sc);

    function passo(verso) {
      const n = calcola.sposta(chiave, p, verso); if (!n) return;
      chiave = n.chiave; p = n.p; sc.metti(chiave); ridisegna(); suona();
    }
    function ridisegna() {
      PG.zitto(); clearTimeout(timer);
      const d = calcola.nota(chiave, p), m = calcola.midi(d), col = chiave === "violino" ? "d" : "s";
      rigo = rigoSvg(PG, chiave, p, suona);
      const accesi = {};
      if (m !== 60) accesi[60] = { colore: "n", sotto: "do centrale", aria: "do centrale" };
      accesi[m] = { colore: col, forte: true, sotto: m === 60 ? "do centrale" : calcola.nome(d), aria: calcola.nomeOttava(d) };   // agli estremi la tastiera tiene il nome dentro il disegno
      tast = PG.tastiera({ da: 36, a: 84, altezza: 104, accesi, su: (k) => PG.suonaNote([k]), aria: `Tastiera dal do due ottave sotto il do centrale al do due ottave sopra: acceso ${calcola.nomeOttava(d)}` });
      const fine = (v, ok) => { v.setAttribute("aria-disabled", String(!ok)); v.disabled = !ok; };
      fine(giu, !!calcola.sposta(chiave, p, -1)); fine(su, !!calcola.sposta(chiave, p, 1));
      ctx.graf.replaceChildren(rigo, tast,
        PG.legenda([{ colore: "d", t: "chiave di violino · destra" }, { colore: "s", t: "chiave di basso · sinistra" }]));
      ctx.lettura(calcola.lettura(chiave, p));
    }
    ridisegna();
    return { smonta() { clearTimeout(timer); PG.zitto(); } };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("rigo", def);
})(typeof self !== "undefined" ? self : this);
