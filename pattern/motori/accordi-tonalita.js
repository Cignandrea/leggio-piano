/* Motore «accordi-tonalita»: i sette accordi di una tonalità maggiore, I–VII, come schede da toccare.
   Comando principale: le 12 tonalità maggiori. Toccando una scheda l'accordo si accende sulla tastiera e suona.
   Parametri della tavola: { t: tonica iniziale (posto q), g: grado scelto all'inizio (0 = I … 6 = VII) } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  const SIGLA_FAM = { tonica: "T", sottodominante: "S", dominante: "D" };
  const BASE = 53;   // la fondamentale sul primo tasto dal fa3 in su (fa3–mi4): l'accordo sta nel mezzo della tastiera do3–do5

  const calcola = {
    SIGLA_FAM, BASE,
    accordi: (t) => PN.intervallo(0, 6).map((g) => {
      const a = PN.triade(t, g), famiglia = PN.FAMIGLIA[g];
      return { g, grado: a.romano, sigla: a.sigla, note: a.note, tipo: a.tipo, nomeTipo: a.nomeTipo, famiglia, fam: SIGLA_FAM[famiglia], midi: PN.triadeMidi(t, g, BASE) };
    }),
    // «V di la maggiore: mi – sol♯ – si · maggiore · famiglia di dominante»
    lettura(t, g) {
      const a = calcola.accordi(t)[g];
      return `**${a.grado} di ${PN.nomeTonalita(t)}**: ${a.note.join(" – ")} · ${a.nomeTipo} · famiglia di ${a.famiglia}`;
    },
  };

  function disegna(ctx, param) {
    const PG = root.PG;
    let t = PN.TONALITA.includes(param.t) ? param.t : 0, g = Number.isInteger(param.g) && param.g >= 0 && param.g <= 6 ? param.g : 0;
    const ascolta = PG.ascolta({
      t: "Ascolta i sette accordi",
      avvia(fine) {
        const A = calcola.accordi(t);
        return PG.suonaSequenza(A.map((a) => a.midi).concat([A[0].midi.map((m) => m + 12)]), { passo: 0.7, durata: 1.1, fine, ogni: (i) => { if (i >= 0 && i < 7) { g = i; ridisegna(false); } } });
      },
    });
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Tonalità", opzioni: PN.TONALITA.map((q) => ({ v: q, t: PN.nomeQ(q), aria: PN.nomeTonalita(q) })), valore: t, colonne: 6, su: (v) => { t = v; ascolta.ferma(); ridisegna(false); } }),
      PG.riga(ascolta));

    function ridisegna(suona) {
      const A = calcola.accordi(t), a = A[g];
      const schede = A.map((x) => {
        const b = PG.schedaAccordo({ grado: x.grado, sigla: x.sigla, nome: x.note[0], tipo: x.tipo, famiglia: x.fam, scelta: x.g === g,
          aria: `${x.grado}: ${x.sigla}, ${x.note[0]} ${x.nomeTipo}, famiglia di ${x.famiglia}`,
          su: () => { ascolta.ferma(); g = x.g; ridisegna(true); } });
        b.setAttribute("data-scelta", String(x.g));
        b.append(PG.h("span", { class: "acc-tipo", text: x.nomeTipo }));
        return b;
      });
      const accesi = {};
      a.midi.forEach((m, i) => { accesi[m] = { colore: a.tipo, sotto: a.note[i], forte: i === 0, aria: a.note[i] + (i === 0 ? ", fondamentale" : "") }; });
      const tast = PG.tastiera({ da: 48, a: 72, accesi, su: (m) => PG.suonaNote([m]), aria: `${a.grado}: ${a.note.join(", ")} sulla tastiera` });
      // il colore di ogni scheda è il suo tipo, scritto in parole sotto la sigla: niente legenda dei colori
      ctx.graf.replaceChildren(PG.griglia(schede, 4),
        PG.h("p", { class: "pt-fam" }, PG.h("b", { text: "T" }), " tonica · ", PG.h("b", { text: "S" }), " sottodominante · ", PG.h("b", { text: "D" }), " dominante"),
        tast);
      ctx.lettura(calcola.lettura(t, g));
      if (suona) PG.suonaNote(a.midi, { durata: 1.6, arpeggio: 0.05 });
    }
    ridisegna(false);
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("accordi-tonalita", def);
})(typeof self !== "undefined" ? self : this);
