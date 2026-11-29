/* Motore «triadi-rivolti»: una triade e i suoi due rivolti sulla tastiera.
   Comando principale: la fondamentale (12 note). Secondo comando: il tipo (maggiore, minore, diminuito, aumentato).
   Il rivolto si sceglie nel disegno: tre schede (fondamentale · 1° rivolto · 2° rivolto) con le note dal basso in su.
   Sulla tastiera: le tre note, l'anello sulla fondamentale, la scritta «basso» sotto la nota più grave, e sopra i tasti
   un archetto per ogni intervallo tra due note vicine («3ª magg.», «4ª»).
   Parametri della tavola: { pc: fondamentale (tasto: 0 do … 11 si), tipo: "magg" | "min" | "dim" | "aum", inv: 0 | 1 | 2 } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");
  const mod = PN.mod;

  const TIPI = ["magg", "min", "dim", "aum"];
  // posto della terza e della quinta rispetto alla fondamentale, sul giro delle quinte (terza maggiore = 4 quinte sopra …)
  const SCARTO = { magg: [4, 1], min: [-3, 1], dim: [-3, -6], aum: [4, 8] };
  const RIVOLTI = ["stato fondamentale", "primo rivolto", "secondo rivolto"];
  const CORTI = ["fondamentale", "1° rivolto", "2° rivolto"];
  const BASSO = ["la fondamentale", "la terza", "la quinta"];
  const ORDINE = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];   // quali note della triade, dal basso in su
  const DA = 48, A = 72, CENTRO = 62;                 // tastiera do3–do5; gli accordi stanno attorno al re4

  // Intervalli: il numero viene dai nomi delle note (do re mi …), la specie dai semitoni.
  const lettera = (q) => mod(4 * q, 7);               // do 0, re 1, mi 2, fa 3, sol 4, la 5, si 6
  const SPECIE = { 2: { 1: "min", 2: "magg", 3: "aum" }, 3: { 2: "dim", 3: "min", 4: "magg", 5: "aum" }, 4: { 4: "dim", 5: "", 6: "aum" },
    5: { 6: "dim", 7: "", 8: "aum" }, 6: { 8: "min", 9: "magg" }, 7: { 10: "min", 11: "magg" }, 8: { 12: "" } };
  function intervallo(qa, qb, semitoni) {
    let n = mod(lettera(qb) - lettera(qa), 7) + 1; if (n === 1 && semitoni >= 12) n = 8;
    const sp = SPECIE[n] && SPECIE[n][semitoni];
    return { n, specie: sp, t: `${n}ª` + (sp ? " " + sp + "." : "") };
  }
  const alt = (q) => Math.abs(PN.alterazioniQ(q));

  const calcola = {
    TIPI, RIVOLTI, ORDINE, intervallo,
    // Il nome della fondamentale: sui tasti bianchi il nome naturale; sui neri quello che dà meno alterazioni
    // nell'accordo (re♭ maggiore, do♯ minore); a pari merito il bemolle, come nei pulsanti delle tonalità.
    radiceQ(pc, tipo) {
      const nat = PN.intervallo(-1, 5).find((q) => PN.pcQ(q) === pc);
      if (nat != null) return nat;
      const peso = (r) => alt(r) + alt(r + SCARTO[tipo][0]) + alt(r + SCARTO[tipo][1]);
      const cand = PN.intervallo(-7, 12).filter((q) => PN.pcQ(q) === pc && alt(q) === 1).sort((a, b) => peso(a) - peso(b) || a - b);
      return cand[0];
    },
    q: (pc, tipo) => { const r = calcola.radiceQ(pc, tipo); return [r, r + SCARTO[tipo][0], r + SCARTO[tipo][1]]; },
    note: (pc, tipo) => calcola.q(pc, tipo).map((q) => PN.nomeQ(q)),
    // I tre tasti, dal basso in su, nella stessa ottava per tutti e tre i rivolti finché si può, poi al centro della tastiera.
    midi(pc, tipo, inv) {
      const r = DA + pc, st = PN.TIPI[tipo].semitoni;
      const m = [[r, r + st[1], r + st[2]], [r + st[1], r + st[2], r + 12], [r + st[2], r + 12, r + st[1] + 12]][inv];
      // l'ottava che mette l'accordo più vicino al centro della tastiera (re4), senza uscire
      const ok = [-12, 0, 12].filter((d) => m[0] + d >= DA && m[2] + d <= A);
      const d = ok.sort((x, y) => Math.abs(m[0] + m[1] + m[2] + 3 * x - 3 * CENTRO) - Math.abs(m[0] + m[1] + m[2] + 3 * y - 3 * CENTRO) || x - y)[0];
      return m.map((x) => x + d);
    },
    nome: (pc, tipo) => PN.nomeQ(calcola.radiceQ(pc, tipo)) + " " + PN.TIPI[tipo].nome,
    sigla(pc, tipo, inv) {
      const q = calcola.q(pc, tipo), s = PN.letteraQ(q[0]) + PN.TIPI[tipo].sigla;
      return inv ? s + "/" + PN.letteraQ(q[ORDINE[inv][0]]) : s;
    },
    // Le note nell'ordine in cui si suonano, dal basso in su, e gli intervalli tra due note vicine.
    voci(pc, tipo, inv) {
      const q = calcola.q(pc, tipo), m = calcola.midi(pc, tipo, inv);
      return ORDINE[inv].map((k, i) => ({ k, q: q[k], nome: PN.nomeQ(q[k]), midi: m[i] }));
    },
    salti(pc, tipo, inv) {
      const v = calcola.voci(pc, tipo, inv);
      return [0, 1].map((i) => Object.assign({ da: v[i].midi, a: v[i + 1].midi }, intervallo(v[i].q, v[i + 1].q, v[i + 1].midi - v[i].midi)));
    },
    // «do maggiore, primo rivolto: mi – sol – do · al basso la terza · sigla C/E»
    lettura(pc, tipo, inv) {
      const v = calcola.voci(pc, tipo, inv);
      return `**${calcola.nome(pc, tipo)}**, ${RIVOLTI[inv]}: ${v.map((x) => x.nome).join(" – ")} · al basso ${BASSO[inv]} · sigla ${calcola.sigla(pc, tipo, inv)}`;
    },
  };

  /* ---------- Disegno ---------- */
  // Gli archetti degli intervalli sopra la tastiera, dai pallini (svg.cx) ; le scritte si scostano se due sono vicine.
  function archetti(PG, svg, salti) {
    const vb = svg.getAttribute("viewBox").split(" ").map(Number), x = svg.cx;
    const g = PG.s("g", { "aria-hidden": "true" });
    const xs = salti.map((s) => (x(s.da) + x(s.a)) / 2), pos = PG.sposta(xs, salti.map((s) => PG.largo(s.t) + 2), 360);
    salti.forEach((s, i) => {
      const xa = x(s.da) + 3, xb = x(s.a) - 3, yb = -4;
      g.append(PG.s("path", { class: "k-arco scuro", d: `M${xa.toFixed(1)},${yb} Q${xs[i].toFixed(1)},${yb - 18} ${xb.toFixed(1)},${yb}` }));
      g.append(PG.s("text", { class: "k-passo scuro", x: pos[i].toFixed(1), y: -20, "text-anchor": "middle", text: s.t }));
    });
    return { g, su: 38, vb };
  }

  function disegna(ctx, param) {
    const PG = root.PG;
    let pc = Number.isInteger(param.pc) && param.pc >= 0 && param.pc < 12 ? param.pc : 0;
    let tipo = TIPI.includes(param.tipo) ? param.tipo : "magg";
    let inv = [0, 1, 2].includes(param.inv) ? param.inv : 0;
    let tast = null;
    const suonaAccordo = () => { PG.zitto(); PG.suonaNote(calcola.midi(pc, tipo, inv), { durata: 1.6, arpeggio: 0.04 }); };
    const ascolta = PG.ascolta({
      t: "Ascolta l'accordo",
      avvia(fine) {
        const m = calcola.midi(pc, tipo, inv);
        return PG.suonaSequenza([m[0], m[1], m[2], m], { passo: 0.42, durata: 1.2, fine, ogni: (i) => { if (!tast) return; m.forEach((x) => tast.illumina(x, false)); if (i >= 0 && i < 3) tast.illumina(m[i], true); if (i === 3) m.forEach((x) => tast.illumina(x, true)); } });
      },
    });
    const sceltaNota = () => PG.scelta({ etichetta: "Fondamentale", colonne: 6, valore: pc,
      opzioni: PN.intervallo(0, 11).map((p) => ({ v: p, t: PN.nomeQ(calcola.radiceQ(p, tipo)), aria: calcola.nome(p, tipo) })),
      su: (v) => { pc = v; ascolta.ferma(); ridisegna(true); } });
    let fNota = sceltaNota();
    const fTipo = PG.scelta({ etichetta: "Tipo", colonne: 2, valore: tipo,
      opzioni: TIPI.map((k) => ({ v: k, t: PN.TIPI[k].nome, aria: "accordo " + PN.TIPI[k].nome })),
      su: (v) => { tipo = v; ascolta.ferma(); const n = sceltaNota(); fNota.replaceWith(n); fNota = n; ridisegna(true); } });
    ctx.comandi.replaceChildren(fNota, fTipo, PG.riga(ascolta));

    function ridisegna(suona) {
      const v = calcola.voci(pc, tipo, inv), colore = tipo, accesi = {};
      v.forEach((x, i) => {
        accesi[x.midi] = { colore, sotto: x.nome, forte: x.k === 0, aria: x.nome + (x.k === 0 ? ", fondamentale" : "") + (i === 0 ? ", al basso" : "") };
      });
      tast = PG.tastiera({ da: DA, a: A, accesi, su: (m) => PG.suonaNote([m]), aria: `${calcola.nome(pc, tipo)}, ${RIVOLTI[inv]}: ${v.map((x) => x.nome).join(", ")} dal basso` });
      // sopra: gli archetti degli intervalli · sotto: la parola «basso» sotto la nota più grave
      const ar = archetti(PG, tast, calcola.salti(pc, tipo, inv)), vb = ar.vb;
      const nomeBasso = [...tast.querySelectorAll(".k-nome")].find((t) => t.textContent === v[0].nome && Math.abs(Number(t.getAttribute("x")) - tast.cx(v[0].midi)) < 12);
      const yb = nomeBasso ? Number(nomeBasso.getAttribute("y")) : vb[3] - 6, xb = nomeBasso ? Number(nomeBasso.getAttribute("x")) : 0;
      const yBasso = Math.max(yb + 18, vb[3] - 2);
      const basso = PG.s("text", { class: "k-basso", x: Math.min(360 - 22, Math.max(22, xb)).toFixed(1), y: yBasso.toFixed(1), "text-anchor": "middle", "aria-hidden": "true", text: "basso" });
      tast.append(ar.g, basso);
      const sotto = yBasso + 6;
      tast.setAttribute("viewBox", `0 ${-ar.su} 360 ${(Math.max(vb[3], sotto) + ar.su).toFixed(1)}`);

      // le tre schede dei rivolti: sigla grande, note dal basso in su
      const schede = [0, 1, 2].map((k) => {
        const vk = calcola.voci(pc, tipo, k);
        const b = PG.schedaAccordo({ grado: CORTI[k], sigla: calcola.sigla(pc, tipo, k), nome: vk.map((x) => x.nome).join(" "), tipo, scelta: k === inv,
          aria: `${RIVOLTI[k]}: ${vk.map((x) => x.nome).join(", ")} dal basso, sigla ${calcola.sigla(pc, tipo, k)}`,
          su: () => { ascolta.ferma(); inv = k; ridisegna(true); } });
        b.setAttribute("data-scelta", String(k));
        b.classList.add("corta");
        return b;
      });
      ctx.graf.replaceChildren(tast,
        PG.legenda([{ colore: "anello", t: "fondamentale" }, { colore: colore, t: "note dell'accordo" }]),
        PG.griglia(schede, 3));
      ctx.lettura(calcola.lettura(pc, tipo, inv));
      if (suona) suonaAccordo();
    }
    ridisegna(false);
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("triadi-rivolti", def);
})(typeof self !== "undefined" ? self : this);
