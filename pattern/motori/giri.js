/* Motore «giri»: un giro di quattro accordi in ogni tonalità, come quattro schede in fila che ricominciano.
   Comando principale: le 12 tonalità maggiori. Secondo comando: il giro (armonico I–VI–II–V, pop I–V–VI–IV).
   Toccando una scheda l'accordo si accende sulla tastiera (destra in rosso, la fondamentale in basso in blu) e suona.
   Parametri della tavola: { t: tonica iniziale (posto q), giro: "armonico" | "pop" } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  const GIRI = [
    { v: "armonico", t: "armonico", gradi: [0, 5, 1, 4] },   // I – VI – II – V
    { v: "pop", t: "pop", gradi: [0, 4, 5, 3] },             // I – V – VI – IV
  ];
  const DESTRA = 52;     // la fondamentale della destra sul primo tasto dal mi3 in su (mi3–re♯4)
  const TAST = { da: 40, a: 72 };   // tastiera dal mi2 al do5: c'è posto per la sinistra e per la destra

  const calcola = {
    GIRI, DESTRA, TAST,
    giro: (id) => GIRI.find((g) => g.v === id) || GIRI[0],
    // Gli accordi del giro: grado, sigla, note; tasti della destra (accordo) e della sinistra (la fondamentale un'ottava sotto).
    accordi: (t, id) => calcola.giro(id).gradi.map((g) => {
      const a = PN.triade(t, g), destra = PN.triadeMidi(t, g, DESTRA);
      return { g, grado: a.romano, sigla: a.sigla, note: a.note, tipo: a.tipo, nomeTipo: a.nomeTipo, destra, sinistra: destra[0] - 12 };
    }),
    // «giro armonico in la: A – F♯m – Bm – E · gradi I VI II V»
    lettura(t, id) {
      const A = calcola.accordi(t, id);
      return `**giro ${calcola.giro(id).t} in ${PN.nomeQ(t)}**: ${A.map((a) => a.sigla).join("\u00a0– ")} · gradi\u00a0${A.map((a) => a.grado).join("\u00a0")}`;
    },
  };

  /* La freccia sotto le schede: dall'ultima torna alla prima (il giro ricomincia). Larghezza 360 come le schede in quattro colonne. */
  function freccia(PG) {
    const x1 = 315, x0 = 45, y = 6, fondo = 26;
    return PG.s("svg", { viewBox: "0 0 360 40", class: "g-svg gi-freccia", role: "img", "aria-label": "Dopo il quarto accordo il giro ricomincia dal primo" },
      PG.s("path", { d: `M${x1},${y} L${x1},${fondo - 8} Q${x1},${fondo} ${x1 - 8},${fondo} L${x0 + 8},${fondo} Q${x0},${fondo} ${x0},${fondo - 8} L${x0},${y + 6}`, class: "gi-linea" }),
      PG.s("path", { d: `M${x0 - 5},${y + 9} L${x0},${y + 1} L${x0 + 5},${y + 9} Z`, class: "gi-punta" }),
      PG.s("rect", { x: 122, y: fondo - 9, width: 116, height: 18, rx: 9, class: "gi-fondo" }),
      PG.s("text", { x: 180, y: fondo + 5, "text-anchor": "middle", class: "gi-testo", text: "e si ricomincia" }));
  }

  function disegna(ctx, param) {
    const PG = root.PG;
    let t = PN.TONALITA.includes(param.t) ? param.t : 0, giro = calcola.giro(param.giro).v, k = 0, tast = null;
    const ascolta = PG.ascolta({
      t: "Ascolta il giro",
      avvia(fine) {
        // quattro battiti per accordo, il giro due volte e poi di nuovo il primo accordo: si sente il ritorno
        const A = calcola.accordi(t, giro), passi = [], quale = [];
        for (let volta = 0; volta < 2; volta++) A.forEach((a, i) => { for (let b = 0; b < 4; b++) { passi.push(b === 0 ? [a.sinistra, ...a.destra] : a.destra); quale.push(i); } });
        passi.push([A[0].sinistra, ...A[0].destra]); quale.push(0);
        return PG.suonaSequenza(passi, { passo: 0.5, durata: 0.7, fine, ogni: (i) => { if (i >= 0 && quale[i] !== k) { k = quale[i]; ridisegna(false); } } });
      },
    });
    const cambia = () => { ascolta.ferma(); PG.zitto(); ridisegna(false); };
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Tonalità", opzioni: PN.TONALITA.map((q) => ({ v: q, t: PN.nomeQ(q), aria: PN.nomeTonalita(q) })), valore: t, colonne: 6, su: (v) => { t = v; cambia(); } }),
      PG.scelta({ etichetta: "Giro", opzioni: GIRI.map((g) => ({ v: g.v, t: `${g.t} · ${g.gradi.map((x) => PN.ROMANI[x]).join(" ")}`, aria: `giro ${g.t}, gradi ${g.gradi.map((x) => PN.ROMANI[x]).join(" ")}` })), valore: giro, colonne: 2, su: (v) => { giro = v; k = 0; cambia(); } }),
      PG.riga(ascolta));

    function ridisegna(suona) {
      const A = calcola.accordi(t, giro), a = A[k];
      const schede = A.map((x, i) => {
        const b = PG.schedaAccordo({ grado: x.grado, sigla: x.sigla, nome: x.note[0], tipo: x.tipo, scelta: i === k,
          aria: `${i + 1}° accordo, ${x.grado}: ${x.sigla}, ${x.note.join(" ")}`, su: () => { ascolta.ferma(); k = i; ridisegna(true); } });
        b.setAttribute("data-scelta", String(i));
        b.append(PG.h("span", { class: "acc-tipo", text: x.nomeTipo }));
        return b;
      });
      const accesi = {};
      accesi[a.sinistra] = { colore: "s", sotto: a.note[0], aria: a.note[0] + ", mano sinistra" };
      a.destra.forEach((m, i) => { accesi[m] = { colore: "d", sotto: a.note[i], forte: i === 0, aria: a.note[i] + ", mano destra" + (i === 0 ? ", fondamentale" : "") }; });
      tast = PG.tastiera({ da: TAST.da, a: TAST.a, accesi, su: (m) => PG.suonaNote([m]), aria: `${a.sigla}: sinistra ${a.note[0]}, destra ${a.note.join(" ")}` });
      ctx.graf.replaceChildren(PG.griglia(schede, 4), freccia(PG), tast,
        PG.legenda([{ colore: "d", t: "mano destra: l'accordo" }, { colore: "s", t: "mano sinistra: la fondamentale" }]));
      ctx.lettura(calcola.lettura(t, giro));
      if (suona) PG.suonaNote([a.sinistra, ...a.destra], { durata: 1.6, arpeggio: 0.04 });
    }
    ridisegna(false);
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("giri", def);
})(typeof self !== "undefined" ? self : this);
