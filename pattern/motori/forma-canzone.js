/* Motore «forma-canzone»: la forma di una canzone (A A B) come striscia di blocchi, e la sezione scelta come griglia di battute.
   Comando principale: i blocchi della forma (elementi data-scelta); secondo: le battute (data-scelta2). Toccando una battuta l'accordo si accende sulla tastiera
   (destra in rosso, la fondamentale in basso in blu) e suona; una battuta con due accordi li suona tutti e due.
   Parametri della tavola (i dati musicali stanno in pattern.json, non qui):
   { t: tonica (posto q), forma: ["A", "A", "B"],
     sezioni: { A: { battute: [[[sigla, grado], …], …], etichette: [{ da, a, t, spiega }] }, … } }
   Ogni battuta ha uno o due accordi; il grado è scritto come «I» … «VII», con «7» per la settima («V7»).
   Le etichette segnano un gruppo di battute (numerate da 1) e dicono che cosa vi succede. */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  const DESTRA = 52;                 // fondamentale della destra dal mi3 in su; la sinistra un'ottava sotto
  const TAST = { da: 40, a: 72 };    // mi2 … do5
  const SIGLA_SETTIMA = { "magg 10": "7", "magg 11": "maj7", "min 10": "m7", "dim 10": "m7♭5", "dim 9": "°7" };

  const calcola = {
    DESTRA, TAST,
    // «V7» → { g: 4, settima: true }
    leggiGrado(gr) {
      const m = /^(VII|VI|V|IV|III|II|I)(7?)$/.exec(String(gr));
      return m ? { g: PN.ROMANI.indexOf(m[1]), settima: m[2] === "7" } : null;
    },
    // L'accordo sul grado scritto, fatto con le note della scala: triade, e con «7» anche la settima sopra.
    accordo(t, gr) {
      const p = calcola.leggiGrado(gr); if (!p) return null;
      const a = PN.triade(t, p.g), s = PN.scalaQ(t), q = a.q.slice();
      if (p.settima) q.push(s[PN.mod(p.g + 6, 7)]);
      const semi = q.map((x) => PN.mod(PN.pcQ(x) - PN.pcQ(q[0]), 12));
      const sigla = p.settima ? PN.letteraQ(q[0]) + (SIGLA_SETTIMA[a.tipo + " " + semi[3]] || "?") : a.sigla;
      const r = PN.tonicaMidi(q[0], DESTRA), destra = semi.map((st) => r + st);
      return { grado: gr, sigla, note: q.map(PN.nomeQ), tipo: a.tipo, destra, sinistra: r - 12 };
    },
    // La sezione pronta da disegnare: per ogni battuta gli accordi calcolati e la sigla scritta nei dati (le prove le confrontano).
    sezione(param, nome) {
      const S = param.sezioni[nome];
      return {
        nome,
        battute: S.battute.map((b, i) => ({ n: i + 1, accordi: b.map(([sigla, gr]) => Object.assign(calcola.accordo(param.t, gr), { scritta: sigla })) })),
        etichette: (S.etichette || []).slice(),
      };
    },
    etichettaDi: (sez, n) => sez.etichette.find((e) => n >= e.da && n <= e.a) || null,
    // Il blocco i della forma: la prima volta di una lettera, oppure una ripetizione
    volta: (forma, i) => forma.slice(0, i).filter((x) => x === forma[i]).length,
    // «sezione A, battuta 8: E → F♯m (V → VI) · cadenza d'inganno: dopo il V arriva il VI invece del I»
    lettura(param, blocco, k) {
      const nome = param.forma[blocco], sez = calcola.sezione(param, nome), b = sez.battute[k], v = calcola.volta(param.forma, blocco);
      const prima = param.forma.indexOf(nome) === blocco;
      const testa = `**sezione ${nome}**` + (v ? " (stessa musica della prima)" : prima && blocco > 0 ? " (musica nuova)" : "");
      const acc = b.accordi.map((a) => a.sigla).join(" → ") + " (" + b.accordi.map((a) => a.grado).join(" → ") + ")";
      const e = calcola.etichettaDi(sez, b.n);
      return (`${testa}, battuta ${b.n}: ${acc}` + (e ? ` · ${e.spiega || e.t}` : "")).replace(/ ([–→]) /g, "\u00a0$1 ");
    },
  };

  /* Stile locale della tavola (PG.stile): la forma, la griglia di battute e le etichette. Solo variabili del tema; le lettere
     delle sezioni non usano i colori dei tipi di accordo (A pieno, B contorno, C grigio). */
  const CSS = `
.fc-forma{display:flex;gap:6px;padding:0 6px}
.fc-blocco{appearance:none;flex:1 1 0;min-height:56px;border-radius:12px;border:2px solid var(--fc-c);background:var(--fc-f);color:var(--fc-i);font-family:var(--f-body);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
.fc-blocco[data-lettera="A"]{--fc-c:var(--ebony);--fc-f:var(--ebony);--fc-i:var(--ebony-ink)}
.fc-blocco[data-lettera="B"]{--fc-c:var(--ink);--fc-f:var(--surface);--fc-i:var(--ink)}
.fc-blocco[data-lettera="C"]{--fc-c:var(--ink-2);--fc-f:var(--wash);--fc-i:var(--ink)}
.fc-blocco[aria-pressed="true"]{box-shadow:0 0 0 3px var(--surface),0 0 0 5.5px var(--ink)}
.fc-blocco b{font:800 22px/1 var(--f-disp)}
.fc-blocco small{font:600 12px/1.2 var(--f-body);opacity:.85}
.fc-titolo{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:0 6px}
.fc-titolo b{font:700 var(--t-m)/1.2 var(--f-disp)}
.fc-titolo span{font-size:var(--t-xs);color:var(--ink-2);font-weight:600}
.fc-battute{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:6px;row-gap:0;padding:0 6px}
.fc-et{font:600 13px/1.2 var(--f-body);color:var(--ink-2);white-space:nowrap;padding-top:8px}
.fc-et.dx{text-align:right}
.fc-graffa{height:7px;margin:3px 3px 4px;border:1.5px solid var(--key-edge);border-bottom:0;border-radius:6px 6px 0 0}
.fc-vuoto{height:8px}
.fc-b{appearance:none;position:relative;min-width:0;min-height:68px;padding:16px 2px 6px;border-radius:12px;border:1px solid var(--rule);background:var(--surface);color:var(--ink);font-family:var(--f-body);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;display:flex;align-items:stretch;justify-content:center;transition:background-color .15s ease,color .15s ease}
.fc-b:active{transform:scale(.97)}
.fc-n{position:absolute;top:3px;left:7px;font:600 12px/1 var(--f-body);color:var(--ink-2);font-variant-numeric:tabular-nums}
.fc-a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.fc-a[data-tipo="magg"]{--fc-tt:var(--c-magg)} .fc-a[data-tipo="min"]{--fc-tt:var(--c-min)} .fc-a[data-tipo="dim"]{--fc-tt:var(--c-dim)}
.fc-a + .fc-a{border-left:1px solid var(--rule)}
.fc-s{font:800 20px/1.05 var(--f-disp);letter-spacing:-.02em;white-space:nowrap}
.fc-due .fc-s{font-size:16px}
.fc-g{font:700 13px/1 var(--f-body);color:var(--fc-tt,var(--ink-2));letter-spacing:.03em}
.fc-a.ora .fc-s{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:3px}
.fc-b[aria-pressed="true"]{background:var(--ebony);border-color:var(--ebony);color:var(--ebony-ink)}
.fc-b[aria-pressed="true"] .fc-n,.fc-b[aria-pressed="true"] .fc-g{color:inherit;opacity:.85}
.fc-b[aria-pressed="true"] .fc-a + .fc-a{border-left-color:color-mix(in srgb,var(--ebony-ink) 35%,transparent)}
@media (prefers-reduced-motion: reduce){.fc-b{transition:none}.fc-b:active{transform:none}}
`;

  function disegna(ctx, param) {
    const PG = root.PG, h = PG.h;
    PG.stile("pt-stile-forma", CSS);
    let blocco = 0, k = 0, mezzo = 0, ferma2 = null;
    const ascolta = PG.ascolta({
      t: "Ascolta la sezione",
      avvia(fine) {
        // quattro battiti per battuta (due e due se la battuta ha due accordi); la sinistra sul primo battito di ogni accordo
        const sez = calcola.sezione(param, param.forma[blocco]), passi = [], dove = [];
        sez.battute.forEach((b, i) => b.accordi.forEach((a, j) => {
          const n = 4 / b.accordi.length;
          for (let x = 0; x < n; x++) { passi.push(x === 0 ? [a.sinistra, ...a.destra] : a.destra); dove.push([i, j]); }
        }));
        return PG.suonaSequenza(passi, { passo: 0.5, durata: 0.7, fine, ogni: (i) => { if (i >= 0 && (dove[i][0] !== k || dove[i][1] !== mezzo)) { [k, mezzo] = dove[i]; ridisegna(); } } });
      },
    });
    const zitto = () => { ascolta.ferma(); if (ferma2) { ferma2(); ferma2 = null; } PG.zitto(); };
    ctx.comandi.replaceChildren(PG.riga(ascolta));

    function suonaBattuta(b) {
      if (b.accordi.length === 1) { const a = b.accordi[0]; PG.suonaNote([a.sinistra, ...a.destra], { durata: 1.6, arpeggio: 0.04 }); return; }
      ferma2 = PG.suonaSequenza(b.accordi.map((a) => [a.sinistra, ...a.destra]), { passo: 0.9, durata: 1.2, ogni: (i) => { if (i >= 0 && i !== mezzo) { mezzo = i; ridisegna(); } }, fine: () => { ferma2 = null; } });
    }

    function ridisegna() {
      const nome = param.forma[blocco], sez = calcola.sezione(param, nome), b = sez.battute[k], a = b.accordi[mezzo] || b.accordi[0];
      /* la forma */
      const forma = h("div", { class: "fc-forma", role: "group", "aria-label": "La forma: " + param.forma.join(" ") },
        param.forma.map((x, i) => {
          const el = h("button", { type: "button", class: "fc-blocco", "data-lettera": x, "data-scelta": String(i), "aria-pressed": String(i === blocco),
            "aria-label": `sezione ${x}, ${calcola.volta(param.forma, i) ? "ripetuta" : "prima volta"}`,
            onclick: () => { zitto(); blocco = i; k = 0; mezzo = 0; ridisegna(); } },
          h("b", { text: x }), h("small", { text: param.sezioni[x].battute.length + " battute" }));
          return el;
        }));
      /* la sezione come griglia di battute, quattro per riga, con le etichette sopra i gruppi */
      const celle = [], righe = Math.ceil(sez.battute.length / 4);
      for (let r = 0; r < righe; r++) {
        const da = r * 4 + 1, a4 = Math.min(da + 3, sez.battute.length);
        const qui = sez.etichette.filter((e) => e.da >= da && e.da <= a4);
        if (qui.length) {
          qui.forEach((e) => {
            const c0 = e.da - da + 1, c1 = Math.min(e.a, a4) - da + 2, aSinistra = c0 === 1 || c1 - c0 >= 2;
            const tx = h("div", { class: "fc-et" + (aSinistra ? "" : " dx"), "aria-hidden": "true", text: e.t });
            tx.style.gridRow = String(r * 3 + 1); tx.style.gridColumn = aSinistra ? `${c0} / 5` : `1 / ${c1}`;
            const gr = h("div", { class: "fc-graffa", "aria-hidden": "true" }); gr.style.gridRow = String(r * 3 + 2); gr.style.gridColumn = `${c0} / ${c1}`;
            celle.push(tx, gr);
          });
        } else {
          const v = h("div", { class: "fc-vuoto", "aria-hidden": "true" }); v.style.gridRow = String(r * 3 + 1); v.style.gridColumn = "1 / 5"; celle.push(v);
        }
        for (let n = da; n <= a4; n++) {
          const bb = sez.battute[n - 1], due = bb.accordi.length > 1, scelta = n - 1 === k;
          const el = h("button", { type: "button", class: "fc-b" + (due ? " fc-due" : ""), "data-scelta2": String(n - 1), "aria-pressed": String(scelta),
            "aria-label": `battuta ${n}: ` + bb.accordi.map((x) => `${x.sigla}, ${x.grado}`).join(", poi "),
            onclick: () => { zitto(); k = n - 1; mezzo = 0; ridisegna(); suonaBattuta(bb); } },
          h("span", { class: "fc-n", "aria-hidden": "true", text: String(n) }),
          bb.accordi.map((x, j) => h("span", { class: "fc-a" + (scelta && due && j === mezzo ? " ora" : ""), "data-tipo": x.tipo, "aria-hidden": "true" },
            h("span", { class: "fc-g", text: x.grado }), h("span", { class: "fc-s", text: x.sigla }))));
          el.style.gridRow = String(r * 3 + 3); el.style.gridColumn = String(n - da + 1);
          celle.push(el);
        }
      }
      const griglia = h("div", { class: "fc-battute" }, celle);
      /* la tastiera con l'accordo della battuta scelta */
      const accesi = {};
      accesi[a.sinistra] = { colore: "s", sotto: a.note[0], aria: a.note[0] + ", mano sinistra" };
      a.destra.forEach((m, i) => { accesi[m] = { colore: "d", sotto: a.note[i], forte: i === 0, aria: a.note[i] + ", mano destra" + (i === 0 ? ", fondamentale" : "") }; });
      const tast = PG.tastiera({ da: TAST.da, a: TAST.a, accesi, su: (m) => PG.suonaNote([m]), aria: `${a.sigla}: sinistra ${a.note[0]}, destra ${a.note.join(" ")}` });
      ctx.graf.replaceChildren(
        h("p", { class: "pt-pezzo-t", text: "La forma" }), forma,
        h("div", { class: "fc-titolo" }, h("b", { text: "Sezione " + nome }), h("span", { text: `${PN.nomeTonalita(param.t)} · 4 battiti per battuta` })),
        griglia, tast,
        PG.legenda([{ colore: "magg", t: "maggiore" }, { colore: "min", t: "minore" }, { colore: "d", t: "destra" }, { colore: "s", t: "sinistra" }]));
      ctx.lettura(calcola.lettura(param, blocco, k));
    }
    ridisegna();
    return { smonta: zitto };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("forma-canzone", def);
})(typeof self !== "undefined" ? self : this);
