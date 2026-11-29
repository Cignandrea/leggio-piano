/* Pattern — grafico: i disegni comuni delle tavole (SVG e HTML), i comandi e il suono.
   Le tavole disegnano solo con questi pezzi: così hanno tutte lo stesso aspetto e reggono il tema chiaro e scuro.
   Regole di disegno: larghezza di riferimento 360 unità (a 360 px di schermo un'unità vale circa 0,86 px), quindi
   nessun testo sotto 14 unità; rosso = mano destra, blu = mano sinistra; nessun suono senza un tocco.

   PG.h(tag, attr, ...figli) · PG.s(tag, attr, ...figli)     elementi HTML e SVG (attr.text = testo, attr.onclick = funzione)

   PG.tastiera(o) → <svg>   tastiera con tasti neri veri
     o.da, o.a      primo e ultimo tasto (numeri MIDI di tasti bianchi; do centrale = 60). Due ottave: 48 → 72.
     o.accesi       { midi: { colore, t, forte, sotto, aria } }
                      colore "d" rosso (destra) · "s" blu (sinistra) · "n" neutro · "g" grigio (confronto, sfondo)
                             · "magg" | "min" | "dim" | "aum" (tipo di accordo: ambra, verde acqua, viola, ardesia)
                      t      etichetta dentro il pallino (dito, grado: un carattere o due)
                      forte  pallino messo in risalto (anello attorno), per esempio il pollice
                      sotto  nome scritto sotto il tasto (se due nomi si toccano, uno scende di una riga; agli estremi resta nel disegno)
                      aria   nome del tasto per chi non vede (se manca: «sotto», poi il nome del tasto)
     o.passi        [{ da, a, t, forte }]  archetti sopra la tastiera tra due tasti, con un segno («T», «S»); le scritte vicine si scostano
     o.righe        [{ colore, valori: { midi: "3" }, forti: { midi: true } }]  file di numeri sotto i tasti, allineate
     o.altezza      altezza dei tasti bianchi in unità (default: in proporzione alla larghezza, 100–130)
     o.su(midi)     tocco su un tasto qualsiasi (di norma: PG.suonaNote([midi]))
     o.aria         descrizione dell'insieme · o.centrale  un puntino sul do centrale (solo dove serve da riferimento)
     Sui tasti neri il pallino non è più largo del tasto e ha un bordo del colore del tasto.
     svg.illumina(midi, acceso)   accende o spegne un tasto mentre suona
     svg.cx(midi), svg.cy(midi), svg.r(midi)   centro e raggio del pallino di un tasto, per disegnare sopra la tastiera
                    (archi, frecce: classi .k-arco.scuro/.tenue, .k-passo.scuro/.tenue, .k-via, .k-freccia in pattern.html)

   PG.fila(o) → <svg>       le note in fila, a passo uguale, con file di numeri sotto (dita delle due mani)
     o.colonne [{ nome, forte }]   o.righe [{ colore: "d"|"s", etichetta, valori: ["1", …], forti: [true, …] }]   o.aria

   PG.scelta(o) → <div>     fila di pulsanti grandi, uno attivo; va a capo da sola
     o.etichetta, o.opzioni [{ v, t, aria }], o.valore, o.su(v), o.colonne (numero fisso di colonne), o.nascondiEtichetta
     el.metti(v)    cambia il pulsante attivo senza chiamare su

   PG.circolo(o) → <svg>    circolo delle quinte: 12 spicchi toccabili, anello esterno e anello interno
     o.spicchi [{ id, esterno, interno, fuori, stato: "scelto" | "vicino" | "", aria }]   in senso orario dall'alto
     o.centro { grande, piccolo }   o.su(id)   o.aria

   PG.rigo(o) → <div>       pentagramma disegnato con abcjs (caricato alla prima richiesta, funziona senza rete)
     o.tonalita     posto q della tonica: disegna l'armatura giusta
     o.chiavi       "doppio" (violino sopra basso, default) | "violino" | "basso"
     o.note         { violino: "…", basso: "…" } note in notazione ABC (PN.abcNota aiuta a scriverle); vuoto = solo armatura
     o.aria, o.larghezza (in px, default 190)

   PG.schedaAccordo(o) → <button>   o.grado ("V"), o.sigla ("E"), o.nome ("mi"), o.tipo ("magg"|"min"|"dim"|"aum"),
                                    o.famiglia ("T"|"S"|"D", facoltativa), o.scelta, o.su, o.aria; classe «corta» = scheda bassa
   PG.griglia(figli, colonne) → <div>   griglia di schede

   PG.legenda([{ colore, t }]) → <ul>     PG.pulsante({ t, su, cls, aria }) → <button>     PG.riga(...el) → <div>
   PG.ascolta({ t, avvia(fine) → ferma }) → <button «▶ t»>; mentre suona diventa «■ Ferma». b.ferma() lo ferma,
                    b.etichetta(t) cambia la scritta. Un motore con un suo orologio audio (tempo) mette lo stop in «ferma»:
                    PG.zitto() ferma ogni «Ascolta» che suona, quindi anche quello.
   PG.stile(id, css)  lo stile proprio di un motore, scritto una volta nella pagina; solo variabili del tema (--ink, --c-magg …)
   PG.largo(t), PG.sposta(xs, larghezze, W)   larghezza stimata di una scritta a 14 unità; scritte su una fila che si scostano
   PG.pittogramma(tipo) → <svg>   miniatura dell'elenco: uno di PG.DISEGNI (tastiera, circolo, accordi, giro, rigo, rullo, metronomo, sezioni)

   Suono (Web Audio, nessun file): PG.suonaNote([midi], { durata, arpeggio }) suona insieme (o in arpeggio) e torna «ferma»;
   PG.suonaSequenza([midi | [midi]], { passo, durata, ogni(i), fine() }) suona in fila e torna «ferma»;
   PG.suona([{ f, g }], secondi) suona frequenze; PG.zitto() ferma tutto (note e pulsanti «Ascolta»). */
(function (root) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const PN = root.PN || (typeof require === "function" ? require("./nucleo.js") : null);
  function attr(e, a) {
    for (const k in a) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k === "text") e.textContent = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    return e;
  }
  function figli(e, kids) { for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k); return e; }
  const s = (tag, a, ...kids) => figli(attr(document.createElementNS(NS, tag), a || {}), kids);
  const h = (tag, a, ...kids) => figli(attr(document.createElement(tag), a || {}), kids);
  const r1 = (v) => Math.round(v * 10) / 10;
  const premi = (el, su) => attr(el, { tabindex: 0, role: "button", onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); su(ev); } } });
  const largo = (t) => [...String(t)].reduce((a, c) => a + ("♯♭".includes(c) ? 9 : c === "l" || c === "i" ? 4 : c === " " || c === "." ? 4.5 : 8.4), 0);   // larghezza stimata a 14 unità
  // Scritte centrate su xs, larghe w, in una fila larga W: si spostano il minimo perché due vicine non si tocchino (almeno 6 unità tra l'una e l'altra).
  function sposta(xs, w, W) {
    const ord = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b]), x = xs.slice(), G = 6;
    for (let k = 1; k < ord.length; k++) { const a = ord[k - 1], b = ord[k], min = x[a] + (w[a] + w[b]) / 2 + G; if (x[b] < min) x[b] = min; }
    for (let k = ord.length - 1; k >= 0; k--) {   // poi da destra: nessuna esce dal disegno
      const b = ord[k], max = k === ord.length - 1 ? W - w[b] / 2 : x[ord[k + 1]] - (w[b] + w[ord[k + 1]]) / 2 - G; if (x[b] > max) x[b] = max;
    }
    return x.map((v, i) => Math.max(w[i] / 2, v));
  }

  /* ---------- Tastiera ---------- */
  function tastiera(o) {
    const isN = (m) => PN.nero(m), bianchi = [];
    for (let m = o.da; m <= o.a; m++) if (!isN(m)) bianchi.push(m);
    const W = 360, kw = W / bianchi.length, H = o.altezza || Math.round(Math.min(130, Math.max(100, kw * 4.6))), bw = kw * 0.6, bh = H * 0.62;
    const acc = o.accesi || {}, righe = o.righe || [];
    const ARCHI = o.passi && o.passi.length ? 32 : 0, FELTRO = 4, y0 = ARCHI + FELTRO;
    const xB = {}; bianchi.forEach((m, i) => { xB[m] = i * kw; });
    const cx = (m) => (isN(m) ? xB[m - 1] + kw : xB[m] + kw / 2);
    const rr = Math.min(10, kw * 0.42), rn = Math.min(rr, bw / 2 - 1);   // sui tasti neri il pallino non è più largo del tasto
    const cy = (m) => (isN(m) ? y0 + bh - rr - 5 : y0 + H - rr - 7);

    // nomi sotto i tasti: la prima riga se c'è posto, altrimenti la seconda
    const nomi = Object.keys(acc).map(Number).filter((m) => acc[m].sotto && m >= o.da && m <= o.a).sort((a, b) => a - b);
    const fine = [-1e9, -1e9], rigaNome = {};
    const xNome = (m) => { const w = largo(acc[m].sotto); return Math.min(W - w / 2 - 1, Math.max(w / 2 + 1, cx(m))); };   // agli estremi il nome resta nel disegno
    for (const m of nomi) { const w = largo(acc[m].sotto), x = xNome(m); const r = x - w / 2 >= fine[0] + 4 ? 0 : 1; rigaNome[m] = r; fine[r] = x + w / 2; }
    const yRighe = y0 + H + 6, RIGA = 22, yNomi = yRighe + righe.length * RIGA + (righe.length ? 4 : 0);
    const nRigheNomi = nomi.length ? (Object.values(rigaNome).includes(1) ? 2 : 1) : 0;
    const Htot = Math.ceil(yNomi + nRigheNomi * 19 + (nRigheNomi ? 4 : 2));

    const svg = s("svg", { viewBox: `0 0 ${W} ${Htot}`, class: "g-svg g-tast", role: "group", "aria-label": o.aria || "Tastiera" });
    const gArchi = s("g", { class: "k-archi", "aria-hidden": "true" }), gB = s("g", {}), gN = s("g", {}), gP = s("g", { class: "k-pallini" }), gT = s("g", { class: "k-testi", "aria-hidden": "true" });
    svg.append(s("rect", { class: "k-feltro", x: 0, y: ARCHI, width: W, height: FELTRO + 2 }), gB, gN, gP, gArchi, gT);
    const nomeTasto = (m) => (acc[m] && (acc[m].aria || acc[m].sotto)) || PN.nomeMidi(m).replace(/-?\d+$/, "");
    const tasto = (m, el) => {
      attr(el, { "data-midi": m });
      if (acc[m]) { attr(el, { class: el.getAttribute("class") + " acceso c-" + (acc[m].colore || "n"), "aria-label": nomeTasto(m) }); if (o.su) premi(el, () => o.su(m)); }
      return el;
    };
    bianchi.forEach((m, i) => gB.append(tasto(m, s("rect", { class: "k-b", x: r1(i * kw + 0.6), y: y0, width: r1(kw - 1.2), height: H, rx: 3 }))));
    for (let m = o.da; m <= o.a; m++) if (isN(m) && xB[m - 1] != null && xB[m + 1] != null) gN.append(tasto(m, s("rect", { class: "k-n", x: r1(xB[m - 1] + kw - bw / 2), y: y0, width: r1(bw), height: r1(bh), rx: 2.5 })));
    if (o.centrale && !acc[60] && 60 >= o.da && 60 <= o.a) gB.append(s("circle", { class: "k-centro", cx: r1(cx(60)), cy: y0 + H - 9, r: 2.6, "aria-hidden": "true" }));

    for (const k in acc) {
      const m = Number(k), v = acc[k]; if (m < o.da || m > o.a) continue;
      const X = r1(cx(m)), Y = r1(cy(m)), g = s("g", { class: "k-pallino c-" + (v.colore || "n") + (v.forte ? " forte" : "") + (isN(m) ? " su-nero" : ""), "data-dot": m, "aria-hidden": "true" });
      if (v.forte) g.append(s("circle", { class: "k-anello", cx: X, cy: Y, r: r1((isN(m) ? rn : rr) + 2.8) }));
      g.append(s("circle", { class: "k-tondo", cx: X, cy: Y, r: r1(v.t != null ? (isN(m) ? rn : rr) : (isN(m) ? Math.min(rn, rr * 0.62) : rr * 0.62)) }));
      if (v.t != null) g.append(s("text", { class: "k-dito", x: X, y: r1(Y + 5), "text-anchor": "middle", text: v.t }));
      gP.append(g);
      if (v.sotto) gT.append(s("text", { class: "k-nome" + (v.forte ? " forte" : ""), x: r1(xNome(m)), y: r1(yNomi + 14 + rigaNome[m] * 19), "text-anchor": "middle", text: v.sotto }));
    }
    righe.forEach((rg, i) => {
      for (const k in rg.valori) {
        const m = Number(k); if (m < o.da || m > o.a) continue;
        const X = r1(cx(m)), Y = yRighe + i * RIGA + 11, forte = rg.forti && rg.forti[k];
        if (forte) gT.append(s("circle", { class: "k-riga-tondo c-" + rg.colore, cx: X, cy: Y, r: 10 }));
        gT.append(s("text", { class: "k-riga c-" + rg.colore + (forte ? " forte" : ""), x: X, y: r1(Y + 5), "text-anchor": "middle", text: rg.valori[k] }));
      }
    });
    const passi = (o.passi || []).filter((p) => p.da >= o.da && p.a <= o.a);
    const xPassi = sposta(passi.map((p) => (cx(p.da) + cx(p.a)) / 2), passi.map((p) => largo(p.t)), W);
    passi.forEach((p, i) => {
      const xa = cx(p.da) + 2, xb = cx(p.a) - 2, xm = (xa + xb) / 2, yb = ARCHI - 3, hh = 9;
      gArchi.append(s("path", { class: "k-arco" + (p.forte ? " forte" : ""), d: `M${r1(xa)},${yb} Q${r1(xm)},${yb - hh * 1.6} ${r1(xb)},${yb}` }));
      gArchi.append(s("text", { class: "k-passo" + (p.forte ? " forte" : ""), x: r1(xPassi[i]), y: 15, "text-anchor": "middle", text: p.t }));
    });
    if (o.su) svg.addEventListener("click", (ev) => { const k = ev.target.closest("[data-midi]"); if (k) { const m = Number(k.getAttribute("data-midi")); svg.illumina(m, true); setTimeout(() => svg.illumina(m, false), 220); o.su(m); } });
    svg.cx = (m) => r1(cx(m)); svg.cy = (m) => r1(cy(m)); svg.r = (m) => r1(isN(m) ? rn : rr);   // dove sta il pallino di un tasto (per i disegni sopra la tastiera)
    svg.illumina = (m, on) => { svg.querySelectorAll(`[data-midi="${m}"],[data-dot="${m}"]`).forEach((e) => e.classList.toggle("suona", !!on)); };
    return svg;
  }

  /* ---------- Fila: le note in fila, una colonna per nota ---------- */
  function fila(o) {
    const W = 360, col = o.colonne, gut = o.righe.some((r) => r.etichetta) ? 70 : 0, cw = (W - gut) / col.length, RIGA = 26;
    const H = 24 + o.righe.length * RIGA + 4;
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "g-svg g-fila", role: "img", "aria-label": o.aria || col.map((c) => c.nome).join(", ") });
    const x = (i) => r1(gut + cw * (i + 0.5));
    col.forEach((c, i) => svg.append(s("text", { class: "f-nome" + (c.forte ? " forte" : ""), x: x(i), y: 16, "text-anchor": "middle", text: c.nome })));
    o.righe.forEach((rg, k) => {
      const Y = 24 + k * RIGA + 13;
      if (rg.etichetta) svg.append(s("text", { class: "f-etic c-" + rg.colore, x: 2, y: Y + 5, text: rg.etichetta }));
      rg.valori.forEach((v, i) => {
        const forte = rg.forti && rg.forti[i];
        if (forte) svg.append(s("circle", { class: "k-riga-tondo c-" + rg.colore, cx: x(i), cy: Y, r: 11 }));
        svg.append(s("text", { class: "k-riga c-" + rg.colore + (forte ? " forte" : ""), x: x(i), y: Y + 5, "text-anchor": "middle", text: v }));
      });
    });
    return svg;
  }

  /* ---------- Scelta a pulsanti ---------- */
  function scelta(o) {
    const g = h("div", { class: "scelta", role: "group", "aria-label": o.etichetta });
    if (o.colonne) g.style.gridTemplateColumns = `repeat(${o.colonne}, minmax(0, 1fr))`; else g.classList.add("libera");
    const bs = o.opzioni.map((op) => h("button", { type: "button", "aria-pressed": String(op.v === o.valore), "aria-label": op.aria || null, text: op.t, onclick: () => { metti(op.v); o.su(op.v); } }));
    const metti = (v) => bs.forEach((b, i) => b.setAttribute("aria-pressed", String(o.opzioni[i].v === v)));
    g.append(...bs);
    const el = h("div", { class: "pt-com" }, o.nascondiEtichetta ? null : h("span", { class: "pt-com-l", "aria-hidden": "true", text: o.etichetta }), g);
    el.metti = metti; return el;
  }

  /* ---------- Circolo delle quinte ---------- */
  function circolo(o) {
    const C = 180, R1 = 146, R2 = 101, R3 = 62, RF = 164;
    const pt = (r, a) => [r1(C + r * Math.cos(a)), r1(C + r * Math.sin(a))];
    const settore = (ra, rb, a0, a1) => { const [x1, y1] = pt(rb, a0), [x2, y2] = pt(rb, a1), [x3, y3] = pt(ra, a1), [x4, y4] = pt(ra, a0); return `M${x1},${y1} A${rb},${rb} 0 0 1 ${x2},${y2} L${x3},${y3} A${ra},${ra} 0 0 0 ${x4},${y4} Z`; };
    const svg = s("svg", { viewBox: "0 0 360 360", class: "g-svg g-circolo", role: "group", "aria-label": o.aria || "Circolo delle quinte" });
    const n = o.spicchi.length, passo = 2 * Math.PI / n;
    o.spicchi.forEach((sp, i) => {
      const am = -Math.PI / 2 + i * passo, a0 = am - passo / 2 + 0.006, a1 = am + passo / 2 - 0.006;
      const g = s("g", { class: "c-spicchio" + (sp.stato ? " " + sp.stato : ""), "data-id": sp.id, "aria-label": sp.aria || sp.esterno, "aria-pressed": String(sp.stato === "scelto") });
      g.append(s("path", { class: "c-est", d: settore(R2, R1, a0, a1) }), s("path", { class: "c-int", d: settore(R3, R2 - 1.2, a0, a1) }));
      const [xe, ye] = pt((R1 + R2) / 2, am), [xi, yi] = pt((R2 + R3) / 2 - 1, am), [xf, yf] = pt(RF, am);
      g.append(s("text", { class: "c-t-est", x: xe, y: r1(ye + 6), "text-anchor": "middle", text: sp.esterno }),
        s("text", { class: "c-t-int", x: xi, y: r1(yi + 5), "text-anchor": "middle", text: sp.interno }));
      if (sp.fuori) g.append(s("text", { class: "c-t-fuori", x: xf, y: r1(yf + 5), "text-anchor": "middle", "aria-hidden": "true", text: sp.fuori }));
      if (o.su) { premi(g, () => o.su(sp.id)); g.addEventListener("click", () => o.su(sp.id)); }
      svg.append(g);
    });
    svg.append(s("circle", { class: "c-centro", cx: C, cy: C, r: R3 - 4 }));
    if (o.centro) {
      svg.append(s("text", { class: "c-grande", x: C, y: C + 9, "text-anchor": "middle", text: o.centro.grande }));
      if (o.centro.piccolo) svg.append(s("text", { class: "c-piccolo", x: C, y: C + 31, "text-anchor": "middle", text: o.centro.piccolo }));
    }
    return svg;
  }

  /* ---------- Rigo (abcjs, caricato alla prima richiesta) ---------- */
  let abcPromessa = null;
  function abcPronto() {
    if (root.ABCJS) return Promise.resolve(root.ABCJS);
    if (!abcPromessa) abcPromessa = new Promise((ok, no) => {
      const sc = document.createElement("script"); sc.src = "vendor/abcjs-basic-min.js";
      sc.onload = () => (root.ABCJS ? ok(root.ABCJS) : no(new Error("abcjs"))); sc.onerror = () => { abcPromessa = null; sc.remove(); no(new Error("abcjs")); };
      document.head.append(sc);
    });
    return abcPromessa;
  }
  function testoAbc(o) {
    const k = PN.abcTonalita(o.tonalita || 0), ch = o.chiavi || "doppio", nv = o.note || {};
    const corpo = (x) => (x && x.trim() ? x : "x2");
    if (ch === "doppio") return `X:1\nL:1/4\n%%score {1 2}\nV:1 clef=treble\nV:2 clef=bass\nK:${k}\n[V:1] ${corpo(nv.violino)}\n[V:2] ${corpo(nv.basso)}\n`;
    return `X:1\nL:1/4\nK:${k} clef=${ch === "basso" ? "bass" : "treble"}\n${corpo(ch === "basso" ? nv.basso : nv.violino)}\n`;
  }
  function rigo(o) {
    const box = h("div", { class: "g-rigo", role: "img", "aria-label": o.aria || "Pentagramma" });
    box.dataset.abc = testoAbc(o);
    abcPronto().then((A) => {
      const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#16181B";
      A.renderAbc(box, box.dataset.abc, { staffwidth: o.larghezza || 190, scale: o.scala || 1.15, foregroundColor: ink, paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, add_classes: true });
      box.querySelectorAll("svg").forEach((x) => { x.setAttribute("aria-hidden", "true"); x.setAttribute("focusable", "false"); });
    }).catch(() => { box.replaceChildren(h("span", { class: "muted", text: "Il pentagramma non si è caricato." })); });
    return box;
  }

  /* ---------- Schede degli accordi ---------- */
  const FAM = { T: "tonica", S: "sottodominante", D: "dominante" };
  function schedaAccordo(o) {
    const b = h("button", { type: "button", class: "acc", "data-tipo": o.tipo, "aria-pressed": String(!!o.scelta), "aria-label": o.aria || null, onclick: o.su },
      h("span", { class: "acc-testa" }, h("span", { class: "acc-grado", text: o.grado }), o.famiglia ? h("span", { class: "acc-fam", "data-fam": o.famiglia, title: FAM[o.famiglia], text: o.famiglia }) : null),
      h("span", { class: "acc-sigla", text: o.sigla }),
      h("span", { class: "acc-nome", text: o.nome }));
    return b;
  }
  const griglia = (els, colonne) => { const g = h("div", { class: "griglia" }, els); g.style.gridTemplateColumns = `repeat(${colonne || 4}, minmax(0, 1fr))`; return g; };

  /* ---------- Pezzi piccoli ---------- */
  const legenda = (voci) => h("ul", { class: "pt-leg" }, voci.map((v) => h("li", {}, h("i", { class: "pt-leg-i c-" + v.colore, "aria-hidden": "true" }), h("span", { text: v.t }))));
  const pulsante = (o) => h("button", { type: "button", class: "btn s " + (o.cls || ""), text: o.t, onclick: o.su, "aria-label": o.aria || null });
  const riga = (...els) => h("div", { class: "pt-riga" }, els);
  const suonano = new Set();   // i pulsanti «Ascolta» che stanno suonando: PG.zitto() li ferma tutti
  function ascolta(o) {
    let ferma = null, t = o.t;
    const b = h("button", { type: "button", class: "btn s ascolta" }), metti = (su) => { b.replaceChildren(h("span", { class: "ascolta-i", "aria-hidden": "true", text: su ? "■" : "▶" }), su ? "Ferma" : t); b.setAttribute("aria-pressed", String(!!su)); };
    metti(false);
    const finito = () => { ferma = null; suonano.delete(b); metti(false); };
    b.addEventListener("click", () => { if (ferma) { b.ferma(); return; } zitto(); ferma = o.avvia(finito) || null; if (ferma) suonano.add(b); metti(!!ferma); });
    b.ferma = () => { suonano.delete(b); if (ferma) { const f = ferma; ferma = null; f(); } metti(false); };
    b.etichetta = (nuova) => { t = nuova; if (!ferma) metti(false); };
    return b;
  }
  // Lo stile proprio di un motore, scritto una volta sola nella pagina (id unico, per esempio «pt-stile-rigo»). Solo variabili del tema.
  function stile(id, css) {
    if (typeof document === "undefined" || document.getElementById(id)) return;
    document.head.append(h("style", { id, text: css }));
  }

  /* ---------- Pittogrammi dell'elenco ---------- */
  const DISEGNI = ["tastiera", "circolo", "accordi", "giro", "rigo", "rullo", "metronomo", "sezioni"];
  function pittogramma(tipo) {
    const v = s("svg", { viewBox: "0 0 64 48", class: "pitto", "aria-hidden": "true", focusable: "false" });
    const L = (a) => s("line", Object.assign({ class: "p-l" }, a)), R = (a) => s("rect", Object.assign({ class: "p-f" }, a));
    if (tipo === "circolo") {
      v.append(s("circle", { class: "p-l", cx: 32, cy: 24, r: 20 }), s("circle", { class: "p-l", cx: 32, cy: 24, r: 10 }));
      for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * Math.PI / 6 + Math.PI / 12; v.append(L({ x1: r1(32 + 10 * Math.cos(a)), y1: r1(24 + 10 * Math.sin(a)), x2: r1(32 + 20 * Math.cos(a)), y2: r1(24 + 20 * Math.sin(a)) })); }
      v.append(s("path", { class: "p-a", d: "M32,4 A20,20 0 0 1 42,6.7 L37,15.3 A10,10 0 0 0 32,14 Z" }));
    } else if (tipo === "accordi") {
      [[6, 8], [24, 8], [42, 8], [6, 27], [24, 27], [42, 27]].forEach(([x, y], i) => v.append(s("rect", { class: i === 4 ? "p-a" : "p-l", x, y, width: 16, height: 14, rx: 3 })));
    } else if (tipo === "giro") {   // quattro schede in fila e la freccia che torna alla prima
      [4, 18, 32, 46].forEach((x, i) => v.append(s("rect", { class: i === 0 ? "p-a" : "p-l", x, y: 8, width: 12, height: 16, rx: 2.5 })));
      v.append(s("path", { class: "p-l", d: "M52,27 L52,36 Q52,40 48,40 L14,40 Q10,40 10,36 L10,30" }), s("path", { class: "p-f", d: "M6.5,32 L10,27 L13.5,32 Z" }));
    } else if (tipo === "rigo") {
      for (let i = 0; i < 5; i++) v.append(L({ x1: 6, x2: 58, y1: 12 + i * 6, y2: 12 + i * 6 }));
      v.append(s("ellipse", { class: "p-a", cx: 30, cy: 27, rx: 4.6, ry: 3.4, transform: "rotate(-20 30 27)" }), s("ellipse", { class: "p-f", cx: 44, cy: 21, rx: 4.6, ry: 3.4, transform: "rotate(-20 44 21)" }));
    } else if (tipo === "rullo") {
      for (let i = 0; i < 4; i++) v.append(L({ x1: 6, x2: 58, y1: 10 + i * 10, y2: 10 + i * 10, class: "p-l p-tenue" }));
      [[8, 33, 12], [22, 23, 12], [36, 13, 8], [46, 23, 10]].forEach(([x, y, w], i) => v.append(s("rect", { class: i === 2 ? "p-a" : "p-f", x, y, width: w, height: 6, rx: 2 })));
    } else if (tipo === "metronomo") {
      v.append(s("path", { class: "p-l", d: "M22,42 L28,6 L36,6 L42,42 Z" }), L({ x1: 32, y1: 34, x2: 44, y2: 10 }), s("circle", { class: "p-a", cx: 40.5, cy: 17, r: 3.4 }), L({ x1: 18, x2: 46, y1: 42, y2: 42 }));
    } else if (tipo === "sezioni") {
      [[4, 12, "p-a"], [18, 12, "p-f"], [32, 12, "p-a"], [46, 14, "p-l"]].forEach(([x, w, c]) => v.append(s("rect", { class: c, x, y: 14, width: w, height: 20, rx: 3 })));
    } else {   // tastiera
      for (let i = 0; i < 7; i++) v.append(R({ class: i === 2 ? "p-tb p-acceso" : "p-tb", x: 4 + i * 8, y: 8, width: 8, height: 32, rx: 1.5 }));
      [1, 2, 4, 5, 6].forEach((i) => v.append(R({ class: "p-tn", x: 4 + i * 8 - 2.6, y: 8, width: 5.2, height: 19, rx: 1 })));
      v.append(s("circle", { class: "p-a", cx: 24, cy: 34, r: 3 }));
    }
    return v;
  }

  /* ---------- Suono ---------- */
  let actx = null, uscita = null;
  const vivi = new Set();
  function audio() {
    const C = root.AudioContext || root.webkitAudioContext; if (!C) return null;
    if (!actx) { actx = new C(); uscita = actx.createGain(); uscita.gain.value = 0.22; uscita.connect(actx.destination); }
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  // Una nota «da pianoforte»: fondamentale e tre armonici che si spengono in fretta.
  function voce(freq, t0, durata, peso) {
    const g = actx.createGain(), osc = [];
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peso, t0 + 0.008); g.gain.exponentialRampToValueAtTime(peso * 0.35, t0 + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + durata);
    g.connect(uscita);
    [[1, 1], [2, 0.42], [3, 0.16], [4, 0.07]].forEach(([k, a]) => { const o = actx.createOscillator(), og = actx.createGain(); o.type = "sine"; o.frequency.value = freq * k; og.gain.value = a; o.connect(og).connect(g); o.start(t0); o.stop(t0 + durata + 0.05); osc.push(o); });
    const v = { g, osc }; vivi.add(v); osc[0].onended = () => vivi.delete(v);
    return v;
  }
  function spegni(lista) { const t = actx ? actx.currentTime : 0; for (const v of lista) { try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0.0001, t, 0.03); v.osc.forEach((o) => o.stop(t + 0.2)); } catch (e) { /* già ferma */ } vivi.delete(v); } }
  function suonaNote(midi, op) {
    op = op || {}; if (!audio()) return () => {};
    const t0 = actx.currentTime + 0.02, d = op.durata || 1.6, arp = op.arpeggio || 0, peso = 0.9 / Math.sqrt(midi.length || 1);
    const mie = midi.map((m, i) => voce(PN.freqMidi(m), t0 + i * arp, d, peso));
    return () => spegni(mie);
  }
  function suonaSequenza(passi, op) {
    op = op || {}; if (!audio()) { if (op.fine) op.fine(); return () => {}; }
    const dt = op.passo || 0.42, d = op.durata || 0.9, t0 = actx.currentTime + 0.05, mie = [], timer = [];
    passi.forEach((p, i) => { const ms = [].concat(p), peso = 0.9 / Math.sqrt(ms.length || 1); ms.forEach((m) => mie.push(voce(PN.freqMidi(m), t0 + i * dt, d, peso))); if (op.ogni) timer.push(setTimeout(() => op.ogni(i), (0.05 + i * dt) * 1000)); });
    timer.push(setTimeout(() => { if (op.ogni) op.ogni(-1); if (op.fine) op.fine(); }, (0.05 + (passi.length - 1) * dt + Math.min(d, dt * 1.6)) * 1000));
    return () => { timer.forEach(clearTimeout); spegni(mie); if (op.ogni) op.ogni(-1); };
  }
  function suona(parziali, durata) {
    if (!audio()) return () => {};
    const t0 = actx.currentTime + 0.02, mie = parziali.map((p) => voce(p.f, t0, durata || 1.6, p.g == null ? 0.3 : p.g));
    return () => spegni(mie);
  }
  const zitto = () => { [...suonano].forEach((b) => b.ferma()); if (actx) spegni([...vivi]); };

  root.PG = { s, h, stile, largo, sposta, tastiera, fila, scelta, circolo, rigo, testoAbc, abcPronto, schedaAccordo, griglia, legenda, pulsante, riga, ascolta, DISEGNI, pittogramma, suonaNote, suonaSequenza, suona, zitto };
})(typeof self !== "undefined" ? self : this);
