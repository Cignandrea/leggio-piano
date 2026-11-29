/* Motore «circolo»: il circolo delle quinte, da toccare.
   Comando principale: il circolo stesso (uno spicchio per tonalità). Toccando una tonalità si accendono le due vicine,
   e sotto compaiono l'armatura sul rigo e i sette tasti della scala.
   Parametri della tavola: { t: tonica iniziale (posto q) } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  const C = PN.CIRCOLO;                  // do in alto, poi in senso orario sol re la mi si sol♭ re♭ la♭ mi♭ si♭ fa
  const pos = (t) => C.indexOf(t);
  // Sul fondo del circolo sol♭ maggiore e fa♯ maggiore sono la stessa scala sugli stessi tasti: il circolo si chiude lì.
  const IN_FONDO = { "-6": " · stessi tasti di fa♯ maggiore (6 diesis)", 5: " · sol♭ maggiore ha gli stessi tasti di fa♯ maggiore (6 diesis)" };

  const calcola = {
    C,
    vicine: (t) => [C[(pos(t) + 11) % 12], C[(pos(t) + 1) % 12]],   // a sinistra e a destra sul circolo
    conta: (t) => { const a = PN.armatura(t); return a.n ? a.n + a.segno : "0"; },
    spicchi: (t) => C.map((q) => ({
      id: q, esterno: PN.nomeQ(q), interno: PN.nomeQ(PN.relativaQ(q)), fuori: calcola.conta(q),
      stato: q === t ? "scelto" : calcola.vicine(t).includes(q) ? "vicino" : "",
      aria: `${PN.nomeTonalita(q)}, ${PN.fraseArmatura(q)}; relativa ${PN.nomeRelativa(q)}`,
    })),
    // I sette tasti della scala dentro un'ottava del do centrale (60–71), con il nome giusto per la tonalità.
    tasti: (t) => PN.scalaMidi(t, 60).slice(0, 7).map((n) => ({ midi: 60 + PN.mod(n.midi - 60, 12), nome: n.nome, tonica: n.q === t })),
    lettura(t) {
      const [a, b] = calcola.vicine(t), fine = IN_FONDO[t] || "";
      return `**${PN.nomeTonalita(t)}** · ${PN.fraseArmatura(t)} · relativa: **${PN.nomeRelativa(t)}** · vicine: ${PN.nomeQ(a)} e ${PN.nomeQ(b)} maggiore${fine}`;
    },
  };

  function disegna(ctx, param) {
    const PG = root.PG;
    let t = C.includes(param.t) ? param.t : 0, tast = null;
    const ascolta = PG.ascolta({
      t: "Ascolta la scala",
      avvia(fine) {
        const n = PN.scalaMidi(t, 60).map((x) => x.midi), vis = (m) => 60 + PN.mod(m - 60, 12);
        let prima = null;
        return PG.suonaSequenza(n, { passo: 0.34, durata: 0.8, fine, ogni: (i) => { if (tast && prima != null) tast.illumina(prima, false); prima = i < 0 ? null : vis(n[i]); if (tast && prima != null) tast.illumina(prima, true); } });
      },
    });
    ctx.comandi.replaceChildren(PG.riga(ascolta));

    function ridisegna() {
      ascolta.ferma(); PG.zitto();
      const a = PN.armatura(t);
      const cerchio = PG.circolo({
        spicchi: calcola.spicchi(t), su: (q) => { t = q; ridisegna(); },
        centro: { grande: calcola.conta(t), piccolo: a.n ? a.parola : "nessuna" },
        aria: "Circolo delle quinte: tocca una tonalità",
      });
      cerchio.querySelectorAll(".c-spicchio").forEach((g) => g.setAttribute("data-scelta", g.getAttribute("data-id")));
      const accesi = {};
      calcola.tasti(t).forEach((n) => { accesi[n.midi] = { colore: "n", sotto: n.nome, forte: n.tonica, aria: n.nome + (n.tonica ? ", tonica" : "") }; });
      tast = PG.tastiera({ da: 60, a: 71, altezza: 92, accesi, su: (m) => PG.suonaNote([m]), aria: `I sette tasti di ${PN.nomeTonalita(t)}` });
      const rigo = PG.rigo({ tonalita: t, chiavi: "doppio", aria: `Armatura di ${PN.nomeTonalita(t)}: ${PN.fraseArmatura(t)}` });
      ctx.graf.replaceChildren(cerchio,
        PG.legenda([{ colore: "scelto", t: "scelta" }, { colore: "vicino", t: "vicine: un'alterazione di differenza" }]),
        PG.h("p", { class: "pt-fam", text: "Fuori le tonalità maggiori, dentro la loro relativa minore; i numeri sono i diesis o i bemolle." }),
        PG.h("div", { class: "pt-sotto" },
          PG.h("div", { class: "pt-pezzo" }, PG.h("p", { class: "pt-pezzo-t", text: "L'armatura" }), rigo),
          PG.h("div", { class: "pt-pezzo" }, PG.h("p", { class: "pt-pezzo-t", text: "I sette tasti" }), tast)));
      ctx.lettura(calcola.lettura(t));
    }
    ridisegna();
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("circolo", def);
})(typeof self !== "undefined" ? self : this);
