/* Motore «esercizi»: la forma degli esercizi di ginnastica delle dita, come il rullo di una pianola.
   Il tempo scorre da sinistra a destra; a sinistra una tastiera in piedi fa da riferimento; ogni nota è una barretta
   all'altezza del suo tasto, rossa per la destra e blu per la sinistra, con il numero del dito dentro.
   Legge esercizi.json (lo stesso file della sezione Esercizi): un esercizio nuovo con una «figura» ha il suo rullo da solo.
   L'espansione della figura in note è quella dell'app (nuova/js/blocchi.js, buildFig): la prova le confronta nota per nota.
   Comando principale: l'esercizio. Secondo comando: la fase dell'esercizio (mano e variante, come nella sezione Esercizi).
   Parametri della tavola: { id: esercizio iniziale, area: area degli esercizi (default «Ginnastica delle dita») } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  /* Tasti bianchi numerati in fila come nell'app: do4 = 35, re4 = 36 … Un tasto nero conta come il bianco sotto. */
  const WI = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], PC_BIANCHI = [0, 2, 4, 5, 7, 9, 11], NAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const bianco = (m) => Math.floor(m / 12) * 7 + WI[PN.mod(m, 12)];
  const daBianco = (i) => Math.floor(i / 7) * 12 + PC_BIANCHI[PN.mod(i, 7)];
  const midiDi = (s) => { const r = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!r) return 60; return (Number(r[3]) + 1) * 12 + NAT[r[1]] + (r[2] === "#" ? 1 : r[2] === "b" ? -1 : 0); };
  const nomeTasto = (m) => PN.nomeMidi(m).replace(/-?\d+$/, "");
  const nomeDo = (m) => (m === 60 ? "do centrale" : nomeTasto(m));
  const DITO = { 1: "pollice", 2: "indice", 3: "medio", 4: "anulare", 5: "mignolo" };
  const MANO = { r: "destra", l: "sinistra" };
  const AREA = "Ginnastica delle dita";
  const arr = (x) => (Array.isArray(x) ? x : [x]);

  const calcola = {
    bianco, daBianco, midiDi, AREA,
    // Titolo breve per il pulsante: la parte dopo i due punti, se c'è.
    breve: (t) => { const s = String(t).split(":"); const b = (s.length > 1 ? s.slice(1).join(":") : s[0]).trim(); return b.charAt(0).toUpperCase() + b.slice(1); },
    // Gli esercizi dell'area che hanno una figura, ciascuno con le sue fasi: [{ id, titolo, breve, bpm, fasi: [{ nome, mano, figura }] }]
    elenco(lib, area) {
      const es = lib && Array.isArray(lib.esercizi) ? lib.esercizi : [];
      const figure = (b, visti) => {
        if (b.figuraDa && !visti.includes(b.id)) { const src = es.find((x) => x.id === b.figuraDa); if (src && src !== b) return figure(src, visti.concat(b.id)); }
        if (Array.isArray(b.varianti) && b.varianti.length) return b.varianti.filter((v) => v && v.figura && Array.isArray(v.figura.seq)).map((v) => ({ id: v.id, nome: v.nome || v.id, figura: v.figura }));
        return b.figura && Array.isArray(b.figura.seq) ? [{ id: "", nome: "", figura: b.figura }] : [];
      };
      return es.filter((b) => (b.area || "") === (area || AREA)).map((b) => {
        const V = figure(b, []); if (!V.length) return null;
        const conMani = (f, m) => (m === "rl" ? ["r", "l"] : [m]).every((h) => f.mani && f.mani[h]);
        let fasi = (Array.isArray(b.fasi) ? b.fasi : []).map((ph) => {
          const v = V.find((x) => x.id === ph.variante) || V[0], mano = ["r", "l", "rl"].includes(ph.mano) ? ph.mano : "r";
          return { nome: ph.nome || MANO[mano] || "insieme", mano, figura: v.figura };
        }).filter((ph) => conMani(ph.figura, ph.mano));
        if (!fasi.length) fasi = V.flatMap((v) => ["r", "l", "rl"].filter((m) => conMani(v.figura, m)).map((m) => ({ nome: (m === "rl" ? "insieme" : MANO[m]) + (v.nome ? ", " + v.nome.toLowerCase() : ""), mano: m, figura: v.figura })));
        return { id: b.id, titolo: b.titolo || b.id, breve: calcola.breve(b.titolo || b.id), bpm: b.bpm || 60, fasi };
      }).filter((x) => x && x.fasi.length);
    },
    // Le note di una mano, una per passo nel tempo: [{ i, gruppo, k, bianco, midi, nome, dito }] (come buildFig dell'app)
    note(fig, h) {
      const H = fig.mani && fig.mani[h]; if (!H) return null;
      const L = fig.seq.length, G = Math.max(1, fig.gruppi || 1), passo = fig.passo || 1, seq = H.seq || fig.seq, out = [];
      for (let g = 0; g < G; g++) {
        const b0 = bianco(midiDi(H.base)) + g * passo;
        for (let k = 0; k < L; k++) for (const j of arr(seq[k])) {
          if (H.tasti[j] === undefined) continue;   // un indice fuori dalla figura non suona (come nell'app)
          const b = b0 + H.tasti[j], m = daBianco(b);
          out.push({ i: g * L + k, gruppo: g, k, j, bianco: b, midi: m, nome: nomeTasto(m), dito: H.dita[j] });
        }
      }
      return out;
    },
    // Che forma fa una mano: dito fermo, salti, un dito per tasto, ripetizione spostata. Solo fatti, calcolati dalla figura.
    forma(fig, h) {
      const n = calcola.note(fig, h), H = fig.mani[h], L = fig.seq.length, G = Math.max(1, fig.gruppi || 1), passo = fig.passo || 1;
      const g0 = n.filter((x) => x.gruppo === 0), primo = [];
      g0.forEach((x) => { if (!primo[x.k]) primo[x.k] = x; });
      const pari = primo.filter((x, k) => k % 2 === 0), dispari = primo.filter((x, k) => k % 2 === 1);
      // dito fermo: lo stesso tasto a ogni nota pari, mai a quelle dispari
      let fermo = null;
      if (L >= 5 && pari.every((x) => x.j === pari[0].j) && dispari.every((x) => x.j !== pari[0].j)) {
        const lont = dispari.map((x) => Math.abs(x.bianco - pari[0].bianco)), cima = Math.max(...lont), ic = lont.indexOf(cima);
        const allontana = lont.every((v, i) => (i <= ic ? v === i + 1 : v === lont[i - 1] - 1));
        const coppie = []; dispari.slice(0, ic + 1).forEach((x) => coppie.push(pari[0].dito + "-" + x.dito));
        fermo = { nome: nomeDo(pari[0].midi), midi: pari[0].midi, dito: pari[0].dito, allontana, coppie };
      }
      const usati = [...new Set(g0.map((x) => H.tasti[x.j]))].sort((a, b) => a - b);
      const vicini = usati.every((v, i) => i === 0 || v - usati[i - 1] === 1);
      // salti dentro la mano: due dita vicine (1-2, 2-3 …) su tasti non vicini; salta il dito che non è quello di partenza
      const perDito = H.dita.map((d, j) => ({ d, t: H.tasti[j] })).sort((a, b) => a.d - b.d), salti = [];
      perDito.forEach((x, i) => { if (i && Math.abs(x.t - perDito[i - 1].t) === 2) salti.push({ dito: perDito[i - 1].d === g0[0].dito ? x.d : x.d === g0[0].dito ? perDito[i - 1].d : x.d }); });
      const lontano = g0.reduce((a, x) => (Math.abs(x.bianco - g0[0].bianco) > Math.abs(a.bianco - g0[0].bianco) ? x : a), g0[0]);
      const ultimo = G > 1 ? n.find((x) => x.gruppo === G - 1) : null;
      return {
        mano: h, L, G, passo, fermo, vicini, salti, incerto: H.incerto || "",
        parte: g0[0].dito, primo: nomeDo(g0[0].midi), lontano: nomeDo(lontano.midi),
        dita: primo.map((x) => x.dito),
        ripete: G > 1 ? { volte: G, passo, da: nomeTasto(g0[0].midi), a: nomeTasto(ultimo.midi) } : null,
      };
    },
    // Le due mani insieme, passo per passo: stessa distanza = parallele; somma costante = a specchio.
    relazione(fig) {
      const r = calcola.note(fig, "r"), l = calcola.note(fig, "l");
      if (!r || !l) return { tipo: "una mano" };
      const prima = (a) => { const m = new Map(); a.forEach((x) => { if (!m.has(x.i)) m.set(x.i, x.bianco); }); return m; };
      const R = prima(r), Lm = prima(l), passi = [...R.keys()];
      if (passi.length !== Lm.size || !passi.every((i) => Lm.has(i))) return { tipo: "altro" };
      const dif = new Set(passi.map((i) => R.get(i) - Lm.get(i))), som = new Set(passi.map((i) => R.get(i) + Lm.get(i)));
      if (dif.size === 1) return { tipo: "parallelo", tasti: [...dif][0] };
      if (som.size === 1) return { tipo: "specchio" };
      return { tipo: "altro" };
    },
    // Tutte le note di una fase, colonna per colonna (una colonna = un passo nel tempo)
    colonne(fase) {
      const mani = fase.mano === "rl" ? ["r", "l"] : [fase.mano], fig = fase.figura, N = fig.seq.length * Math.max(1, fig.gruppi || 1);
      // una mano può avere una sequenza sua più lunga di quella comune: le colonne crescono con lei
      const col = Array.from({ length: N }, () => []);
      mani.forEach((h) => (calcola.note(fig, h) || []).forEach((x) => (col[x.i] || (col[x.i] = [])).push(Object.assign({ h }, x))));
      for (let i = 0; i < col.length; i++) if (!col[i]) col[i] = [];
      return col;
    },
    fraseMano(f) {
      if (f.fermo) {
        const giro = f.fermo.allontana ? "le altre dita si allontanano di un tasto per volta e tornano" : "le altre dita gli girano intorno";
        return { forma: `il ${f.fermo.nome} resta fermo sotto il ${DITO[f.fermo.dito]}, ${giro}`, dita: f.fermo.coppie.join(" · ") };
      }
      const pezzi = [];
      if (f.salti.length) pezzi.push(f.salti.map((s) => `il ${s.dito} salta un tasto`).join(", ") + ", poi un dito per tasto");
      else if (f.vicini) pezzi.push("un dito per tasto");
      if (f.parte !== 1 && f.parte !== 5) pezzi.unshift(`parte dal ${f.parte}`);
      let forma = pezzi.join(", ");
      if (f.ripete) {
        const quanto = Math.abs(f.passo) === 1 ? "un tasto" : Math.abs(f.passo) + " tasti";
        forma += ` · la stessa figura ${f.G} volte, ogni volta ${quanto} più ${f.passo > 0 ? "su" : "giù"} (dal ${f.ripete.da} al ${f.ripete.a})`;
      } else forma += `, dal ${f.primo} al ${f.lontano} e ritorno`;
      return { forma, dita: f.dita.join("-") };
    },
    lettura(es, fase) {
      const fig = fase.figura, testa = `**${es.breve}** · ${fase.nome.charAt(0).toLowerCase() + fase.nome.slice(1)}: `;
      const mani = fase.mano === "rl" ? ["r", "l"] : [fase.mano], aggiunta = (h) => /^aggiunta/.test(fig.mani[h].incerto || "");
      const dubbi = mani.filter((h) => fig.mani[h].incerto && !aggiunta(h)).map((h) => MANO[h]), nuove = mani.filter(aggiunta).map((h) => MANO[h]);
      const coda = (dubbi.length ? ` · ${dubbi.join(" e ")}: ricostruita, da confermare` : "") + (nuove.length ? ` · ${nuove.join(" e ")}: aggiunta su richiesta, non assegnata a lezione` : "");
      if (fase.mano !== "rl") { const f = calcola.fraseMano(calcola.forma(fig, fase.mano)); return testa + f.forma + " · dita " + f.dita + coda; }
      const r = calcola.forma(fig, "r"), l = calcola.forma(fig, "l"), rel = calcola.relazione(fig), fr = calcola.fraseMano(r), fl = calcola.fraseMano(l);
      let forma;
      if (rel.tipo === "parallelo") {
        const t = Math.abs(rel.tasti), dist = t === 7 ? "un'ottava" : t === 14 ? "due ottave" : t + " tasti bianchi";
        forma = `le due mani fanno le stesse note a ${dist} di distanza`;
        if (r.ripete) forma += `, la stessa figura ${r.G} volte, ogni volta un tasto più ${r.passo > 0 ? "su" : "giù"}`;
        else forma += `, dal ${r.primo} al ${r.lontano} e ritorno`;
      } else if (rel.tipo === "specchio") {
        if (r.fermo && l.fermo && r.fermo.dito === 1 && l.fermo.dito === 1) forma = "i due pollici restano fermi sui do, le altre dita si allontanano in direzioni opposte, verso l'esterno";
        else if (r.fermo && l.fermo && r.fermo.dito === 5 && l.fermo.dito === 5) forma = "i due mignoli restano fermi sui do, le altre dita si allontanano in direzioni opposte, verso il centro";
        else forma = "quando la destra sale la sinistra scende" + (r.parte === 1 && l.parte === 1 ? `, partendo dai pollici (${r.primo} e ${l.primo})` : "");
      } else forma = "le due mani fanno figure diverse";
      return testa + forma + (fr.dita === fl.dita ? ` · dita ${fr.dita}, uguali alle due mani` : ` · destra ${fr.dita}, sinistra ${fl.dita}`) + coda;
    },
  };

  /* ---------- Disegno ---------- */
  const STILE = `
.ru{display:flex;align-items:flex-start;min-width:0}
.ru-tasti{flex:none;display:block}
.ru-scorre{position:relative;flex:1 1 auto;min-width:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:thin;border-left:1px solid var(--key-edge)}
.ru-scorre svg{display:block}
.ru-kb{fill:var(--key-w);stroke:var(--key-edge);stroke-width:1}
.ru-kn{fill:var(--key-b)}
.ru-nome{fill:var(--key-b);opacity:.62;font:600 14px var(--f-body)}
.ru-nome.do{opacity:1;font-weight:800}
.ru-centro{fill:var(--key-b)}
.ru-riga{stroke:var(--rule);stroke-width:1}
.ru-riga.do{stroke:var(--key-edge)}
.ru-centrale{stroke:var(--ink-2);stroke-width:1.2;stroke-dasharray:3 4}
.ru-gruppo{stroke:var(--key-edge);stroke-width:1.2;stroke-dasharray:2 3}
.ru-fermo.r{fill:color-mix(in srgb,var(--mk-r) 11%,transparent)} .ru-fermo.l{fill:color-mix(in srgb,var(--mk-l) 11%,transparent)}
.ru-nota{cursor:pointer}
.ru-barra{transition:transform .12s ease;transform-box:fill-box;transform-origin:center}
.ru-nota.r .ru-barra{fill:var(--mk-r)} .ru-nota.l .ru-barra{fill:var(--mk-l)}
.ru-nota.suona .ru-barra{fill:var(--warn);transform:scale(1.12)}
.ru-dito{fill:var(--mk-ink);font:700 14px var(--f-body);font-variant-numeric:tabular-nums;pointer-events:none}
.ru-box{display:flex;flex-direction:column;gap:10px;min-width:0}
.ru-tutto{padding:6px 8px;border-radius:10px;background:var(--wash);cursor:pointer}
.ru-mini{display:block;width:100%;height:auto}
.ru-mb.r{fill:var(--mk-r)} .ru-mb.l{fill:var(--mk-l)}
.ru-vista{fill:color-mix(in srgb,var(--ink) 8%,transparent);stroke:var(--ink);stroke-width:1.5}
.ru-scorri{font-size:var(--t-xs);color:var(--ink-2);text-align:center;margin-top:-4px}
@media (prefers-reduced-motion: reduce){ .ru-nota.suona .ru-barra{transform:none} }`;
  const RH = 22, KW = 50, PAD = 6;
  let LIB = null;   // esercizi.json, una volta caricato resta in memoria per la pagina

  function rullo(PG, fase, largo, su) {
    const s = PG.s, col = calcola.colonne(fase), N = col.length, tutte = col.flat(), fig = fase.figura;
    const SW = Math.max((fig.gruppi || 1) > 1 ? 34 : 20, Math.min(48, Math.floor((largo - PAD * 2) / N)));
    const bb = tutte.map((x) => x.bianco), lo = Math.min(...bb) - 1, hi = Math.max(...bb) + 1, righe = hi - lo + 1;
    const H = righe * RH + 2, Wr = PAD * 2 + N * SW;
    const yc = (b, m) => 1 + (hi - b) * RH + RH / 2 - (PN.nero(m) ? RH / 2 : 0);
    // la tastiera in piedi: tasti bianchi in fila, neri tra un bianco e l'altro, i nomi accanto
    const kb = s("svg", { viewBox: `0 0 ${KW} ${H}`, class: "g-svg ru-tasti", "aria-hidden": "true", style: `width:${KW}px` });
    for (let b = lo; b <= hi; b++) {
      const m = daBianco(b), y = 1 + (hi - b) * RH;
      kb.append(s("rect", { class: "ru-kb", x: 0.5, y, width: KW - 1, height: RH, rx: 2 }));
      kb.append(s("text", { class: "ru-nome" + (PN.mod(m, 12) === 0 ? " do" : ""), x: KW - 6, y: y + RH / 2 + 5, "text-anchor": "end", text: nomeTasto(m) }));
      if (m === 60) kb.append(s("circle", { class: "ru-centro", cx: 22, cy: y + RH / 2, r: 2.6 }));
    }
    for (let b = lo; b < hi; b++) if (PN.nero(daBianco(b) + 1)) kb.append(s("rect", { class: "ru-kn", x: 0, y: 1 + (hi - b) * RH - RH * 0.32, width: 18, height: RH * 0.64, rx: 1.5 }));
    // il rullo
    const sv = s("svg", { viewBox: `0 0 ${Wr} ${H}`, class: "g-svg ru-rullo", role: "group", style: `width:${Wr}px`,
      "aria-label": `${fase.nome}: ${N} note, ${(fase.mano === "rl" ? ["r", "l"] : [fase.mano]).map((h) => MANO[h] + " da " + nomeDo(calcola.note(fig, h)[0].midi)).join(", ")}` });
    for (let b = lo; b <= hi; b++) {
      const m = daBianco(b), y = 1 + (hi - b) * RH + RH;
      if (b < hi) sv.append(s("line", { class: "ru-riga" + (PN.mod(m, 12) === 0 ? " do" : ""), x1: 0, x2: Wr, y1: y, y2: y }));
    }
    (fase.mano === "rl" ? ["r", "l"] : [fase.mano]).forEach((h) => {
      const f = calcola.forma(fig, h);
      if (f.fermo && f.G === 1) sv.append(s("rect", { class: "ru-fermo " + h, x: 0, y: yc(bianco(f.fermo.midi), f.fermo.midi) - RH / 2, width: Wr, height: RH }));
    });
    if (60 >= daBianco(lo) && 60 <= daBianco(hi)) sv.append(s("line", { class: "ru-centrale", x1: 0, x2: Wr, y1: yc(bianco(60), 60), y2: yc(bianco(60), 60), "aria-hidden": "true" }));
    const L = fig.seq.length;
    for (let i = L; i < N; i += L) sv.append(s("line", { class: "ru-gruppo", x1: PAD + i * SW, x2: PAD + i * SW, y1: 0, y2: H, "aria-hidden": "true" }));
    col.forEach((c, i) => c.forEach((x) => {
      const X = PAD + i * SW + 1.5, Y = yc(x.bianco, x.midi);
      const g = s("g", { class: "ru-nota " + x.h, "data-i": i, "data-midi": x.midi, "aria-label": `${i + 1}: ${MANO[x.h]}, ${nomeDo(x.midi)}, dito ${x.dito}` },
        s("rect", { class: "ru-barra", x: X, y: Y - 8, width: SW - 3, height: 16, rx: 8 }),
        s("text", { class: "ru-dito", x: X + (SW - 3) / 2, y: Y + 5, "text-anchor": "middle", text: String(x.dito) }));
      sv.append(g);
    }));
    sv.addEventListener("click", (ev) => { const g = ev.target.closest(".ru-nota"); if (g) su(Number(g.getAttribute("data-midi")), g); });
    const scorre = PG.h("div", { class: "ru-scorre" }, sv);
    const box = PG.h("div", { class: "ru-box" }, PG.h("div", { class: "ru" }, kb, scorre));
    box.troppo = Wr > largo;
    if (box.troppo) {
      // sopra, tutto l'esercizio in piccolo: si vede la figura che si ripete; il riquadro è la parte che si vede sotto
      const MW = 360, MR = 3.4, MH = righe * MR + 4, dx = MW / N;
      const mini = s("svg", { viewBox: `0 0 ${MW} ${MH}`, class: "ru-mini", "aria-hidden": "true", preserveAspectRatio: "none" });
      for (let i = L; i < N; i += L) mini.append(s("line", { class: "ru-gruppo", x1: i * dx, x2: i * dx, y1: 0, y2: MH, "vector-effect": "non-scaling-stroke" }));
      col.forEach((c, i) => c.forEach((x) => mini.append(s("rect", { class: "ru-mb " + x.h, x: Math.round((i * dx + 0.4) * 10) / 10, y: Math.round((2 + (hi - x.bianco) * MR) * 10) / 10, width: Math.round(Math.max(1.2, dx - 0.8) * 10) / 10, height: MR - 0.6, rx: 0.8 }))));
      const vista = s("rect", { class: "ru-vista", x: 0, y: 0.5, width: 10, height: MH - 1, rx: 2, "vector-effect": "non-scaling-stroke" });
      mini.append(vista);
      const segui = () => { const a = scorre.scrollLeft / Wr * MW, b = Math.min(MW, (scorre.scrollLeft + scorre.clientWidth) / Wr * MW); vista.setAttribute("x", Math.round(a * 10) / 10); vista.setAttribute("width", Math.max(4, Math.round((b - a) * 10) / 10)); };
      scorre.addEventListener("scroll", segui, { passive: true });
      mini.addEventListener("click", (ev) => { const r = mini.getBoundingClientRect(), f = (ev.clientX - r.left) / r.width; scorre.scrollLeft = Math.max(0, f * Wr - scorre.clientWidth / 2); });
      box.prepend(PG.h("div", { class: "ru-tutto" }, mini));
      requestAnimationFrame(segui);
    }
    box.accendi = (i) => {
      sv.querySelectorAll(".ru-nota.suona").forEach((e) => e.classList.remove("suona"));
      if (i < 0) return;
      sv.querySelectorAll(`.ru-nota[data-i="${i}"]`).forEach((e) => e.classList.add("suona"));
      const x = PAD + i * SW, vis = scorre.clientWidth;
      if (x < scorre.scrollLeft + SW || x > scorre.scrollLeft + vis - SW * 2) {
        const lento = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scorre.scrollTo({ left: Math.max(0, x - vis / 3), behavior: lento ? "auto" : "smooth" });
      }
    };
    return box;
  }

  function disegna(ctx, param) {
    const PG = root.PG, h = PG.h;
    PG.stile("pt-stile-rullo", STILE);
    let attivo = true, es = null, lib = [], f = 0, box = null, scelta2 = null;
    const ascolta = PG.ascolta({
      t: "Ascolta",
      avvia(fine) {
        const fase = es.fasi[f], col = calcola.colonne(fase), V = fase.figura.valori || [1];
        const passo = 60 / (es.bpm || 60) * V[0];
        return PG.suonaSequenza(col.map((c) => c.map((x) => x.midi)), { passo, durata: Math.min(1.4, passo * 1.4), fine, ogni: (i) => { if (box) box.accendi(i); } });
      },
    });

    function carica() {
      ctx.comandi.replaceChildren();
      ctx.graf.replaceChildren(h("p", { class: "muted", text: "Apro gli esercizi…" }));
      ctx.lettura("Il rullo si costruisce dagli esercizi dell'app.");
      fetch("esercizi.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then((d) => { LIB = d; if (attivo) pronto(); }, () => { if (attivo) errore("Gli esercizi non si sono caricati: serve la rete almeno la prima volta."); });
    }
    function errore(t) {
      ctx.comandi.replaceChildren();
      ctx.graf.replaceChildren(h("div", { class: "vuoto" }, h("p", { text: t }), PG.pulsante({ t: "Riprova", su: carica })));
      ctx.lettura("Nessun rullo: " + t.charAt(0).toLowerCase() + t.slice(1));
    }
    function pronto() {
      try { lib = calcola.elenco(LIB, param.area); } catch (e) { lib = []; }
      if (!lib.length) { errore("Negli esercizi non c'è una figura da disegnare."); return; }
      es = lib.find((x) => x.id === param.id) || lib[0]; f = 0;
      const sc1 = PG.scelta({ etichetta: "Esercizio", colonne: lib.length % 2 === 0 ? 2 : null, valore: es.id,
        opzioni: lib.map((x) => ({ v: x.id, t: x.breve, aria: x.titolo })),
        su: (v) => { es = lib.find((x) => x.id === v); f = 0; fasi(); ridisegna(); } });
      ctx.comandi.replaceChildren(sc1, h("div", {}), PG.riga(ascolta));
      fasi(); ridisegna();
    }
    function fasi() {
      ascolta.ferma(); ascolta.etichetta(`Ascolta a ${es.bpm} BPM`);
      scelta2 = PG.scelta({ etichetta: "Fasi", colonne: es.fasi.length > 4 && es.fasi.length % 2 === 0 ? 2 : null, valore: f, opzioni: es.fasi.map((x, i) => ({ v: i, t: x.nome })), su: (v) => { f = v; ridisegna(); } });
      ctx.comandi.children[1].replaceWith(scelta2);
    }
    function ridisegna() {
      ascolta.ferma(); PG.zitto();
      const fase = es.fasi[f], largo = Math.max(200, ctx.graf.clientWidth - 16 - KW - 1);
      box = rullo(PG, fase, largo, (m, g) => { PG.suonaNote([m], { durata: 0.9 }); g.classList.add("suona"); setTimeout(() => g.classList.remove("suona"), 220); });
      const mani = fase.mano === "rl" ? ["r", "l"] : [fase.mano];
      const N = calcola.colonne(fase).length;
      ctx.graf.replaceChildren(box,
        PG.legenda(mani.map((x) => ({ colore: x === "r" ? "d" : "s", t: x === "r" ? "destra" : "sinistra" }))),
        h("p", { class: "ru-scorri", text: box.troppo ? `In alto tutto l'esercizio, ${N} note · sotto scorri di lato · il numero è il dito` : "Il numero in ogni barretta è il dito" }));
      ctx.lettura(calcola.lettura(es, fase));
    }
    if (LIB) pronto(); else carica();
    return { smonta() { attivo = false; ascolta.ferma(); } };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("esercizi", def);
})(typeof self !== "undefined" ? self : this);
