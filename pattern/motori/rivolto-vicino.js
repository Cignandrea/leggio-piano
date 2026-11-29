/* Motore «rivolto-vicino»: passare da un accordo all'altro muovendo poco la mano.
   Comando principale: le 12 tonalità maggiori. Secondo comando: le sette schede degli accordi della tonalità (nel disegno):
   si tocca l'accordo dove andare, la tastiera mostra la posizione più vicina e quell'accordo diventa la nuova partenza.
   Sulla tastiera: le note che restano ferme hanno l'anello; quelle che si spostano hanno un cerchietto tratteggiato dove
   erano e una freccia ad arco, appena sopra i pallini, dal cerchietto al pallino nuovo («questa nota va lì»).
   Il colore è quello del tipo di accordo, come nelle schede.
   Parametri della tavola: { t: tonica (posto q) } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");
  const mod = PN.mod;

  const DA = 48, A = 72;                        // tastiera do3–do5
  const CENTRO = 60;                            // il centro della tastiera: lì parte l'accordo I, e a parità di movimento si resta vicini
  const POSIZIONI = ["stato fondamentale", "primo rivolto", "secondo rivolto"];

  // Tutte le posizioni strette dell'accordo (le tre note dentro un'ottava) che stanno sulla tastiera, dal basso in su.
  function posizioni(t, g) {
    const pcs = PN.triade(t, g).q.map(PN.pcQ), out = [];
    for (let b = DA; b <= A; b++) {
      const k = pcs.indexOf(mod(b, 12)); if (k < 0) continue;
      const ordine = [k, (k + 1) % 3, (k + 2) % 3], m = [b];
      for (const j of ordine.slice(1)) { let x = m[m.length - 1] + 1; while (mod(x, 12) !== pcs[j]) x++; m.push(x); }
      if (m[2] <= A) out.push({ midi: m, inv: k });
    }
    return out;
  }
  // Movimento totale: la nota più bassa va alla più bassa, e così via (per note in fila è il modo più corto).
  const movimento = (da, a) => da.reduce((s, m, i) => s + Math.abs(a[i] - m), 0);
  const centro = (m) => Math.abs(m[0] + m[1] + m[2] - 3 * CENTRO);
  const massimo = (da, a) => Math.max(...da.map((m, i) => Math.abs(a[i] - m)));

  const calcola = {
    posizioni, movimento,
    // l'accordo I in stato fondamentale, nel mezzo della tastiera: c'è spazio per muoversi in su e in giù
    inizio: (t) => ({ g: 0, midi: posizioni(t, 0).filter((p) => p.inv === 0).sort((x, y) => centro(x.midi) - centro(y.midi) || x.midi[0] - y.midi[0])[0].midi }),
    // La posizione dell'accordo g più vicina a «da»: meno movimento in tutto, poi il passo più corto, poi più al centro.
    vicina(t, da, g) {
      return posizioni(t, g).map((p) => Object.assign(p, { mov: movimento(da, p.midi) }))
        .sort((x, y) => x.mov - y.mov || massimo(da, x.midi) - massimo(da, y.midi) || centro(x.midi) - centro(y.midi) || x.midi[0] - y.midi[0])[0];
    },
    // il nome di un tasto dentro un accordo della tonalità
    nome: (t, g, midi) => PN.nomeQ(PN.triade(t, g).q.find((q) => PN.pcQ(q) === mod(midi, 12))),
    nomeAccordo: (t, g) => { const a = PN.triade(t, g); return a.note[0] + " " + a.nomeTipo; },
    // Il passaggio: chi resta (stesso tasto prima e dopo), chi si sposta e di quanto (semitoni con il segno: + sale, − scende).
    // Le note che si spostano si abbinano in ordine, dalla più bassa: in tutto lo stesso movimento minimo.
    passo(t, gDa, daMidi, gA) {
      const p = calcola.vicina(t, daMidi, gA), restano = [], vanno = [];
      const via = daMidi.filter((m) => !p.midi.includes(m)), nuove = p.midi.filter((m) => !daMidi.includes(m));
      daMidi.filter((m) => p.midi.includes(m)).forEach((m) => restano.push({ midi: m, nome: calcola.nome(t, gA, m) }));
      via.forEach((m, i) => { const n = nuove[i]; vanno.push({ da: m, a: n, nomeDa: calcola.nome(t, gDa, m), nomeA: calcola.nome(t, gA, n), passi: n - m }); });
      return { a: p.midi, inv: p.inv, mov: p.mov, restano, vanno };
    },
    frase(p) {
      const elenco = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1]);
      const r = p.restano.length === 1 ? `resta ${p.restano[0].nome}` : p.restano.length ? `restano ${elenco(p.restano.map((x) => x.nome))}` : "nessuna nota resta";
      const v = p.vanno.map((x) => `${x.nomeDa} ${x.passi > 0 ? "sale" : "scende"} a ${x.nomeA}`);
      return v.length ? `${r}, ${elenco(v)}` : "stesse note, la mano non si muove";
    },
    // «da do maggiore (do – mi – sol) a la minore: restano do e mi, sol sale a la · la minore in primo rivolto»
    lettura(t, gDa, daMidi, gA) {
      const p = calcola.passo(t, gDa, daMidi, gA), note = daMidi.map((m) => calcola.nome(t, gDa, m)).join(" – ");
      return `da **${calcola.nomeAccordo(t, gDa)}** (${note}) a **${calcola.nomeAccordo(t, gA)}**: ${calcola.frase(p)} · ${calcola.nomeAccordo(t, gA)} in ${POSIZIONI[p.inv]}`;
    },
    letturaInizio(t) {
      const i = calcola.inizio(t);
      return `**${calcola.nomeAccordo(t, 0)}** (${i.midi.map((m) => calcola.nome(t, 0, m)).join(" – ")}), ${POSIZIONI[0]} · tocca un accordo per andarci muovendo poco la mano`;
    },
  };

  function disegna(ctx, param) {
    const PG = root.PG;
    let t = PN.TONALITA.includes(param.t) ? param.t : 0;
    let ora = calcola.inizio(t), prima = null, catena = [0], tast = null, ferma = null;   // ferma: il suono dell'ultimo cambio
    const ascolta = PG.ascolta({
      t: "Ascolta il giro",
      avvia(fine) {
        // si rifà la catena dall'inizio, con le stesse posizioni
        let m = calcola.inizio(t).midi; const accordi = [m];
        catena.slice(1).forEach((g) => { m = calcola.vicina(t, m, g).midi; accordi.push(m); });
        return PG.suonaSequenza(accordi, { passo: 0.8, durata: 1.2, fine });
      },
    });
    const zitto = () => { ascolta.ferma(); if (ferma) { ferma(); ferma = null; } PG.zitto(); };
    const ricomincia = PG.pulsante({ t: "Ricomincia da I", su: () => { zitto(); ora = calcola.inizio(t); prima = null; catena = [0]; ridisegna(); } });
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Tonalità", colonne: 6, valore: t, opzioni: PN.TONALITA.map((q) => ({ v: q, t: PN.nomeQ(q), aria: PN.nomeTonalita(q) })),
        su: (v) => { t = v; zitto(); ora = calcola.inizio(t); prima = null; catena = [0]; ridisegna(); } }),
      PG.riga(ascolta, ricomincia));

    function vai(g) {
      zitto();
      const p = calcola.passo(t, ora.g, ora.midi, g);
      prima = { g: ora.g, midi: ora.midi, passo: p };
      ora = { g, midi: p.a };
      catena = catena.concat(g).slice(-8);
      ridisegna();
      ferma = PG.suonaSequenza([prima.midi, ora.midi], { passo: 0.75, durata: 1.1 });
    }

    function ridisegna() {
      const A7 = PN.intervallo(0, 6).map((g) => PN.triade(t, g)), a = A7[ora.g], accesi = {};
      const fermi = new Set(prima ? prima.passo.restano.map((x) => x.midi) : []);
      ora.midi.forEach((m) => {
        const nome = calcola.nome(t, ora.g, m), fermo = fermi.has(m);
        accesi[m] = prima ? (fermo ? { colore: a.tipo, t: "", forte: true, sotto: nome, aria: nome + ", resta ferma" } : { colore: a.tipo, t: "", sotto: nome, aria: nome + ", nuova" })
          : { colore: a.tipo, t: "", sotto: nome, aria: nome };
      });
      tast = PG.tastiera({ da: DA, a: A, accesi, su: (m) => PG.suonaNote([m]), aria: `${calcola.nomeAccordo(t, ora.g)}: ${ora.midi.map((m) => calcola.nome(t, ora.g, m)).join(", ")}` });
      if (prima && prima.passo.vanno.length) {
        // dove era la nota: un cerchietto tratteggiato; poi una freccia ad arco, appena sopra i pallini, dal cerchietto al pallino nuovo.
        // Anche tra due tasti vicini l'arco resta leggibile: sale di almeno 14 unità e la punta cade sul pallino nuovo.
        const g = PG.s("g", { class: "k-mosse", "aria-hidden": "true" }), sotto = PG.s("g", { "aria-hidden": "true" });
        for (const x of prima.passo.vanno) {
          const x0 = tast.cx(x.da), y0 = tast.cy(x.da), x1 = tast.cx(x.a), y1 = tast.cy(x.a), r0 = tast.r(x.da), r1 = tast.r(x.a);
          sotto.append(PG.s("circle", { class: "k-via" + (PN.nero(x.da) ? " su-nero" : ""), cx: x0, cy: y0, r: Math.max(5, r0 - 1) }));
          const ya = y0 - r0 - 2, yb = y1 - r1 - 3, alto = Math.min(ya, yb) - Math.max(14, Math.abs(x1 - x0) * 0.35);
          const d = `M${x0.toFixed(1)},${ya.toFixed(1)} Q${((x0 + x1) / 2).toFixed(1)},${(2 * alto - (ya + yb) / 2).toFixed(1)} ${x1.toFixed(1)},${yb.toFixed(1)}`;
          // la punta: due trattini lungo la direzione d'arrivo della curva (dal punto di controllo al punto finale)
          const cxq = (x0 + x1) / 2, cyq = 2 * alto - (ya + yb) / 2, L = Math.hypot(x1 - cxq, yb - cyq) || 1, ux = (x1 - cxq) / L, uy = (yb - cyq) / L;
          const pa = (k) => `${(x1 - 7 * ux + k * 4.5 * uy).toFixed(1)},${(yb - 7 * uy - k * 4.5 * ux).toFixed(1)}`;
          const punta = `M${pa(1)} L${x1.toFixed(1)},${yb.toFixed(1)} L${pa(-1)}`;
          g.append(PG.s("path", { class: "k-freccia-alone", d }), PG.s("path", { class: "k-freccia-alone", d: punta }),
            PG.s("path", { class: "k-freccia", d }), PG.s("path", { class: "k-freccia", d: punta }));
        }
        // il cerchietto sta sotto i pallini, la freccia sopra
        tast.querySelector(".k-pallini").before(sotto);
        tast.append(g);
      }

      const schede = A7.map((x, g) => {
        const b = PG.schedaAccordo({ grado: x.romano, sigla: x.sigla, nome: x.note[0], tipo: x.tipo, scelta: g === ora.g,
          aria: `${x.romano}: ${x.sigla}, ${x.note[0]} ${x.nomeTipo}`, su: () => vai(g) });
        b.setAttribute("data-scelta", String(g));
        b.classList.add("corta");
        return b;
      });
      const leg = !prima ? [{ colore: a.tipo, t: "le tre note" }] : [{ colore: "anello", t: "resta ferma" }].concat(prima.passo.vanno.length ? [{ colore: "via", t: "dov'era" }, { colore: a.tipo, t: "dove va (la freccia)" }] : []);
      ctx.graf.replaceChildren(tast, PG.legenda(leg),
        PG.h("p", { class: "pt-fam", text: "Il giro: " + catena.map((g) => A7[g].sigla).join(" → ") }),
        PG.griglia(schede, 4));
      ctx.lettura(prima ? calcola.lettura(t, prima.g, prima.midi, ora.g) : calcola.letturaInizio(t));
    }
    ridisegna();
    return { smonta: zitto };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("rivolto-vicino", def);
})(typeof self !== "undefined" ? self : this);
