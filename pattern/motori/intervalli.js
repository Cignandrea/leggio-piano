/* Motore «intervalli»: la distanza tra due note, sulla tastiera.
   Comando principale: l'intervallo (dodici, dalla seconda minore all'ottava). Secondo comando: la nota di partenza (i sette tasti bianchi).
   Sulla tastiera: le due note grandi, un puntino su ogni tasto in mezzo (da contare), sopra un arco con quanti toni.
   In grigio, tratteggiato, il rivolto: dalla nota d'arrivo fino all'ottava della partenza; insieme fanno un'ottava.
   La tastiera mostra dieci tasti bianchi attorno all'intervallo (dal bianco sotto la partenza), così non resta mezza vuota.
   Parametri della tavola: { i: "3M" (chiave dell'intervallo), da: posto q della partenza (0 do, 2 re, -1 fa …) } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");
  const mod = PN.mod;

  // q = di quanti posti sul giro delle quinte si sposta il nome (terza maggiore: 4 quinte sopra, do → mi)
  const INTERVALLI = [
    { v: "2m", t: "2ª min.", nome: "seconda minore", s: 1, q: -5, riv: "7M" },
    { v: "2M", t: "2ª magg.", nome: "seconda maggiore", s: 2, q: 2, riv: "7m" },
    { v: "3m", t: "3ª min.", nome: "terza minore", s: 3, q: -3, riv: "6M" },
    { v: "3M", t: "3ª magg.", nome: "terza maggiore", s: 4, q: 4, riv: "6m" },
    { v: "4", t: "4ª", nome: "quarta giusta", s: 5, q: -1, riv: "5" },
    { v: "T", t: "tritono", nome: "tritono", s: 6, q: 6, riv: "T" },
    { v: "5", t: "5ª", nome: "quinta giusta", s: 7, q: 1, riv: "4" },
    { v: "6m", t: "6ª min.", nome: "sesta minore", s: 8, q: -4, riv: "3M" },
    { v: "6M", t: "6ª magg.", nome: "sesta maggiore", s: 9, q: 3, riv: "3m" },
    { v: "7m", t: "7ª min.", nome: "settima minore", s: 10, q: -2, riv: "2M" },
    { v: "7M", t: "7ª magg.", nome: "settima maggiore", s: 11, q: 5, riv: "2m" },
    { v: "8", t: "8ª", nome: "ottava", s: 12, q: 0, riv: null },
  ];
  const PER = Object.fromEntries(INTERVALLI.map((x) => [x.v, x]));
  const PARTENZE = [0, 2, 4, -1, 1, 3, 5];   // do re mi fa sol la si
  const DA = 48, A = 72;

  // «2 toni» · «1 tono e ½» · «1 semitono»
  const toni = (s) => (s === 1 ? "1 semitono" : `${Math.floor(s / 2)} ${s >= 4 ? "toni" : "tono"}${s % 2 ? " e ½" : ""}`);
  // il tritono è una quarta aumentata (fa – si); il suo rivolto è una quinta diminuita (si – fa), cioè ancora un tritono
  const nomeRivolto = (x) => (x.riv === null ? "l'unisono" : x.riv === "T" ? "ancora un tritono" : (/^[aeiou]/.test(PER[x.riv].nome) ? "l'" : "la ") + PER[x.riv].nome);

  const calcola = {
    INTERVALLI, PARTENZE, toni,
    // Il tritono si scrive come quarta aumentata (fa – si) o, se così l'arrivo ha meno alterazioni, come quinta diminuita (si – fa, non si – mi♯).
    arrivoQ: (da, v) => {
      if (v !== "T") return da + PER[v].q;
      const alt = (q) => Math.abs(PN.alterazioniQ(q));
      return alt(da - 6) < alt(da + 6) ? da - 6 : da + 6;
    },
    rivolto: (v) => (PER[v].riv === null ? { nome: "unisono", s: 0 } : { nome: PER[PER[v].riv].nome, s: PER[PER[v].riv].s }),
    // i tasti: la partenza nella prima ottava, l'arrivo sopra, l'ottava della partenza per il rivolto
    midi: (da, v) => { const p = DA + PN.pcQ(da); return { da: p, a: p + PER[v].s, ottava: p + 12 }; },
    lettura(da, v) {
      const x = PER[v], a = PN.nomeQ(calcola.arrivoQ(da, v)), p = PN.nomeQ(da);
      const riv = x.riv === null ? "rivoltata torna sulla stessa nota" : `il suo rivolto è ${nomeRivolto(x)} (${a} – ${p})`;
      return `**${x.nome}** da ${p}: ${p} – ${a} · ${toni(x.s)} · ${riv}`;
    },
  };

  function disegna(ctx, param) {
    const PG = root.PG;
    let v = PER[param.i] ? param.i : "3M", da = PARTENZE.includes(param.da) ? param.da : 0, tast = null;
    const suonaCoppia = (fine) => {
      const m = calcola.midi(da, v), passi = [m.da, m.a, [m.da, m.a]];
      return PG.suonaSequenza(passi, { passo: 0.62, durata: 1.1, fine, ogni: (i) => { if (!tast) return; tast.illumina(m.da, i === 0 || i === 2); tast.illumina(m.a, i === 1 || i === 2); } });
    };
    let ferma = null;   // il suono partito da un cambio: si ferma (luci comprese) al cambio successivo
    const ascolta = PG.ascolta({ t: "Ascolta", avvia: (fine) => suonaCoppia(fine) });
    const zitto = () => { ascolta.ferma(); if (ferma) { ferma(); ferma = null; } PG.zitto(); };
    const cambia = () => { zitto(); ridisegna(); ferma = suonaCoppia(); };
    const fPartenza = PG.scelta({ etichetta: "Nota di partenza", colonne: 7, valore: da, opzioni: PARTENZE.map((q) => ({ v: q, t: PN.nomeQ(q), aria: "da " + PN.nomeQ(q) })), su: (x) => { da = x; cambia(); } });
    fPartenza.querySelector(".scelta").style.gap = "3px";
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Intervallo", colonne: 4, valore: v, opzioni: INTERVALLI.map((x) => ({ v: x.v, t: x.t, aria: x.nome })), su: (x) => { v = x; cambia(); } }),
      fPartenza, PG.riga(ascolta));

    function ridisegna() {
      const x = PER[v], m = calcola.midi(da, v), na = PN.nomeQ(calcola.arrivoQ(da, v)), np = PN.nomeQ(da), accesi = {};
      for (let k = m.da + 1; k < m.a; k++) accesi[k] = { colore: "n", aria: "tasto in mezzo" };
      accesi[m.da] = { colore: "n", t: "", sotto: np, aria: np + ", partenza" };
      accesi[m.a] = { colore: "n", t: "", sotto: na, aria: na + ", arrivo" };
      if (x.riv) accesi[m.ottava] = { colore: "g", t: "", sotto: np, aria: np + " all'ottava, fine del rivolto" };
      const da0 = PN.nero(m.da - 1) ? m.da - 2 : m.da - 1;   // il tasto bianco sotto la partenza
      let a0 = da0; for (let n = 1; n < 10; ) { a0++; if (!PN.nero(a0)) n++; }
      tast = PG.tastiera({ da: da0, a: a0, accesi, su: (k) => PG.suonaNote([k]), aria: `${x.nome} da ${np} a ${na}: ${x.s} semitoni` });
      // gli archi sopra i tasti, con quanti toni: l'intervallo (scuro) e il rivolto (grigio tratteggiato)
      const vb = tast.getAttribute("viewBox").split(" ").map(Number), cx = tast.cx;
      const g = PG.s("g", { "aria-hidden": "true" });
      const archi = [{ da: m.da, a: m.a, t: toni(x.s), riv: false }];
      if (x.riv) archi.push({ da: m.a, a: m.ottava, t: toni(12 - x.s), riv: true });
      const xs = archi.map((r) => (cx(r.da) + cx(r.a)) / 2), pos = PG.sposta(xs, archi.map((r) => PG.largo(r.t) + 2), 360), SU = 38;
      archi.forEach((r, i) => {
        const xa = cx(r.da) + (i ? 4 : 2), xb = cx(r.a) - (i ? 2 : 4), yb = -4, cl = r.riv ? " tenue" : " scuro";
        g.append(PG.s("path", { class: "k-arco" + cl, d: `M${xa.toFixed(1)},${yb} Q${xs[i].toFixed(1)},${yb - 20} ${xb.toFixed(1)},${yb}` }));
        g.append(PG.s("text", { class: "k-passo" + cl, x: pos[i].toFixed(1), y: -20, "text-anchor": "middle", text: r.t }));
      });
      tast.append(g);
      tast.setAttribute("viewBox", `0 ${-SU} 360 ${vb[3] + SU}`);
      const leg = [{ colore: "n", t: `${x.t}: ${toni(x.s)}` }];
      if (x.riv) leg.push({ colore: "g", t: `rivolto, ${PER[x.riv].t}: ${toni(12 - x.s)}` });
      ctx.graf.replaceChildren(tast, PG.legenda(leg),
        PG.h("p", { class: "pt-fam", text: x.riv ? "Insieme fanno un'ottava: 6 toni. I puntini: i tasti in mezzo, da contare." : "12 semitoni: la stessa nota, più in alto. I puntini: i tasti in mezzo." }));
      ctx.lettura(calcola.lettura(da, v));
    }
    ridisegna();
    return { smonta: zitto };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("intervalli", def);
})(typeof self !== "undefined" ? self : this);
