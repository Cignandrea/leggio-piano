/* Pattern — guida: un tutorial passo passo per ogni tavola, scritto in pattern.json (campo «guida»).
   Un passo dice che cosa guardare e illumina una zona dello schermo: la riga di lettura, un grafico, una legenda, una tastiera,
   i comandi o un comando preciso (per etichetta). Nei passi «prova» la guida ascolta i comandi e si accorge del gesto.
   La guida non blocca mai: la pagina resta toccabile, «Avanti» è sempre possibile.
   Uso dalla pagina: Guida.apri(tavola, { auto }) · Guida.chiudi() · Guida.vista(id) · Guida.zona(nome, comando) per le prove. */
(function (root) {
  "use strict";
  const LS = "leggio-pattern-guida";   // { viste: [id…], auto: false per non aprirla mai da sola }
  const memoria = () => { try { const o = JSON.parse(localStorage.getItem(LS) || "null"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
  const ricorda = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { /* memoria non disponibile: la guida si riaprirà */ } };
  const TIPI = { guarda: "Che cosa guardi", leggi: "Come si legge", prova: "Prova tu", tastiera: "Al pianoforte", ricorda: "Da ricordare" };
  const lento = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  /* ---------- Le zone dello schermo ---------- */
  // Un comando si trova per la sua etichetta, quella scritta sullo schermo: cursori e scelte per il nome sopra,
  // interruttori e pulsanti per il testo che portano.
  function comando(et) {
    const c = document.querySelector(".pt-comandi"); if (!c || !et) return null;
    for (const e of c.querySelectorAll(".pt-com")) {
      const l = e.querySelector(":scope > .pt-com-l, :scope > .pt-cur-t > .pt-com-l"), g = e.querySelector(":scope > .seg");
      if ((l && l.textContent === et) || (g && g.getAttribute("aria-label") === et)) return e;
    }
    for (const b of c.querySelectorAll("button")) if (b.textContent === et && !b.closest(".pt-com")) return b;
    return null;
  }
  function zona(nome, et) {
    const pt = document.querySelector(".pt"); if (!pt || !nome) return null;
    const [tipo, k] = String(nome).split(":"), n = Number(k || 1) - 1;
    if (tipo === "lettura") return pt.querySelector(".pt-lettura");
    if (tipo === "grafico") return pt.querySelectorAll(".pt-graf svg.g-svg:not(.g-tast)")[n] || null;
    if (tipo === "tastiera") return pt.querySelectorAll(".pt-graf svg.g-tast")[n] || null;
    if (tipo === "legenda") return pt.querySelectorAll(".pt-graf .pt-leg")[n] || null;
    if (tipo === "comandi") return pt.querySelector(".pt-comandi");
    if (tipo === "comando") return comando(et);
    return null;
  }
  // Lo stato di un comando: il numero di un cursore, il testo della scelta premuta, acceso o spento.
  function stato(el) {
    if (!el) return undefined;
    if (el.classList.contains("tog")) return el.getAttribute("aria-pressed") === "true";
    const inp = el.querySelector("input[type=range]"); if (inp) return Number(inp.value);
    const p = el.querySelector('.seg button[aria-pressed="true"], .tog[aria-pressed="true"]');
    return p ? p.textContent : null;
  }
  const uguale = (s, v) => (typeof v === "number" ? Math.abs(Number(s) - v) < 1e-9 : s === v);

  /* ---------- Stato della guida ---------- */
  const G = { manca: false, t: null, i: 0, fatto: false, aperta: false, prima: null, osserva: null, giro: 0 };
  let el = null;   // i nodi della guida, costruiti una volta
  const passi = () => (G.t && G.t.guida && Array.isArray(G.t.guida.passi) ? G.t.guida.passi : []);
  const passo = () => passi()[G.i] || null;
  const zonaDi = (p) => (p ? zona(p.zona, p.comando || (p.prova && p.prova.comando)) : null);
  const inComandi = (p) => !!p && (p.zona === "comandi" || p.zona === "comando");

  function costruisci() {
    const h = root.PG.h;
    const luce = h("div", { class: "gd-luce", "aria-hidden": "true" });
    const tipo = h("span", { class: "gd-tipo" }), conta = h("span", { class: "gd-conta" });
    const titolo = h("h2", { class: "gd-titolo", id: "gd-titolo", tabindex: "-1" });
    const testo = h("p", { class: "gd-testo", id: "gd-testo" });
    const esito = h("p", { class: "gd-esito", role: "status" });
    const punti = h("div", { class: "gd-punti", "aria-hidden": "true" });
    const indietro = h("button", { type: "button", class: "btn s gd-ind", onclick: () => (G.i === 0 ? chiudi() : vai(G.i - 1)) });
    const avanti = h("button", { type: "button", class: "btn s gd-av", onclick: () => (G.i >= passi().length - 1 ? chiudi() : vai(G.i + 1)) });
    const x = h("button", { type: "button", class: "gd-x", "aria-label": "Chiudi la guida", text: "×", onclick: () => chiudi() });
    const corpo = h("div", { class: "gd-corpo", "aria-live": "polite" }, titolo, testo, esito);
    const foglio = h("section", { class: "gd-foglio", role: "dialog", "aria-modal": "false", "aria-labelledby": "gd-titolo", "aria-describedby": "gd-testo" },
      h("div", { class: "gd-testa" }, tipo, conta, x), corpo, h("div", { class: "gd-nav" }, indietro, punti, avanti));
    const radice = h("div", { class: "gd", hidden: true }, luce, foglio);
    document.body.append(radice);
    foglio.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" && G.i < passi().length - 1) { e.preventDefault(); vai(G.i + 1); }
      else if (e.key === "ArrowLeft" && G.i > 0) { e.preventDefault(); vai(G.i - 1); }
    });
    el = { radice, luce, foglio, tipo, conta, titolo, testo, esito, punti, indietro, avanti };
  }

  /* ---------- Il riflettore: segue la zona a ogni scorrimento e a ogni ridisegno ---------- */
  function illumina() {
    if (!G.aperta) return;
    const z = zonaDi(passo());
    if (!z) { el.luce.hidden = true; G.manca = true; return; }
    // la zona è comparsa dopo (un grafico che si costruisce da dati in arrivo): si rimette la scheda al suo posto
    if (G.manca) { G.manca = false; requestAnimationFrame(posiziona); }
    const r = z.getBoundingClientRect(), m = 5;
    if (!r.width || !r.height) { el.luce.hidden = true; return; }
    el.luce.hidden = false;
    // il riflettore resta dentro lo schermo: una zona ferma in fondo (i comandi) non perde il bordo di sotto
    const top = Math.max(r.top - m, 3 - r.height), bot = Math.min(r.bottom + m, innerHeight - 4);
    Object.assign(el.luce.style, { left: Math.max(3, r.left - m) + "px", top: top + "px", width: (Math.min(innerWidth - 3, r.right + m) - Math.max(3, r.left - m)) + "px", height: Math.max(0, bot - top) + "px" });
  }
  let rich = 0;
  const presto = () => { if (!rich) rich = requestAnimationFrame(() => { rich = 0; illumina(); }); };

  // Dove va la scheda e dove si porta la pagina. La scheda non copre mai la zona: in alto quando la zona sta in basso
  // (i comandi, fermi in fondo), in basso altrimenti. Nei passi sui comandi la pagina porta in vista il grafico da guardare.
  function posiziona() {
    const p = passo(); if (!p) return;
    const sui = inComandi(p);
    document.body.classList.toggle("gd-libera", !sui);   // fuori dai passi sui comandi, i comandi tornano al loro posto nella pagina
    const H = innerHeight, f = el.foglio, sh = f.getBoundingClientRect().height, bordo = 10;
    const z = zonaDi(p), vedi = sui ? zona(p.vedi || "grafico") : null;
    let lato = sui ? "alto" : "basso", y = null;
    if (z) {
      const r = z.getBoundingClientRect(), fermo = getComputedStyle(z.closest(".pt-comandi") || z).position === "sticky";
      if (sui && fermo) {
        // la zona è ferma in fondo: si porta il grafico da guardare subito sotto la scheda
        // il titolo del grafico, se c'è, resta in vista con il grafico
        const capo = vedi && vedi.previousElementSibling && vedi.previousElementSibling.tagName === "H3" ? vedi.previousElementSibling : vedi;
        if (capo) y = scrollY + capo.getBoundingClientRect().top - (sh + 2 * bordo + 6);
      } else if (sui) {
        y = scrollY + r.top - Math.max(sh + 2 * bordo + 6, H - r.height - 16);
      } else if (r.height <= H - sh - 3 * bordo - 12) {
        // se c'è, il titolo del grafico resta in vista sopra la zona
        const capo = z.previousElementSibling && z.previousElementSibling.tagName === "H3" ? z.previousElementSibling.getBoundingClientRect() : null;
        const su = capo && r.bottom - capo.top <= H - sh - 3 * bordo - 12 ? r.top - capo.top : 0;
        y = scrollY + r.top - 14 - su;
      } else { lato = "alto"; y = scrollY + r.top - (sh + 2 * bordo + 6); }
      if (y != null) {
        const max = document.documentElement.scrollHeight - H; y = Math.max(0, Math.min(max, Math.round(y)));
        // dopo lo scorrimento la zona sarà qui: se tocca la scheda in basso, la scheda va in alto
        if (!fermo) { const top = r.top - (y - scrollY), bot = top + r.height; if (lato === "basso" && bot > H - sh - 2 * bordo) lato = "alto"; if (lato === "alto" && top < sh + 2 * bordo) lato = "basso"; }
      }
    }
    f.dataset.lato = lato;
    if (y != null && Math.abs(y - scrollY) > 2) window.scrollTo({ top: y, behavior: lento() ? "auto" : "smooth" });
    presto();
  }

  /* ---------- I passi ---------- */
  function disegnaPasso() {
    const p = passo(), n = passi().length, ricco = root.Pattern && root.Pattern.ricco ? root.Pattern.ricco : (t) => [t];
    el.tipo.textContent = TIPI[p.tipo] || ""; el.tipo.dataset.tipo = p.tipo;
    el.conta.textContent = (G.i + 1) + " di " + n;
    el.titolo.textContent = p.titolo;
    el.testo.replaceChildren(...ricco(p.testo));
    el.punti.replaceChildren(...passi().map((_, k) => root.PG.h("span", { class: k === G.i ? "si" : k < G.i ? "fatto" : "" })));
    el.indietro.textContent = G.i === 0 ? "Salta" : "‹ Indietro";
    el.indietro.setAttribute("aria-label", G.i === 0 ? "Salta la guida" : "Passo precedente");
    el.avanti.textContent = G.i >= n - 1 ? "Fine ✓" : "Avanti ›";
    el.avanti.setAttribute("aria-label", G.i >= n - 1 ? "Fine della guida" : "Passo successivo");
    el.foglio.dataset.passo = String(G.i + 1); el.foglio.dataset.tipo = p.tipo; el.radice.dataset.tipo = p.tipo;
    G.fatto = false; el.avanti.classList.remove("pronto"); el.foglio.classList.remove("riuscito");
    if (p.prova) {
      el.esito.hidden = false; el.esito.className = "gd-esito attesa";
      el.esito.textContent = p.prova.punto ? "Tocca il grafico: la guida ti aspetta." : "Tocca il comando illuminato: la guida ti aspetta.";
      const z = zonaDi(p);
      if (p.prova.valore !== undefined && z && uguale(stato(z), p.prova.valore)) riuscito(true);
    } else { el.esito.hidden = true; el.esito.textContent = ""; }
  }
  function riuscito(gia) {
    const p = passo(); if (!p || !p.prova || G.fatto) return;
    G.fatto = true;
    el.esito.className = "gd-esito ok";
    el.esito.replaceChildren(...[(gia ? "Già fatto ✓ " : "Fatto ✓ ")].concat(root.Pattern && root.Pattern.ricco ? root.Pattern.ricco(p.fatto || "") : [p.fatto || ""]));
    el.foglio.classList.add("riuscito"); el.avanti.classList.add("pronto");
    requestAnimationFrame(() => { posizionaSenzaScorrere(); });
  }
  // dopo il gesto la scheda cambia altezza: si rimette al suo lato senza spostare la pagina sotto il dito
  function posizionaSenzaScorrere() { presto(); }
  function vai(i) {
    G.i = Math.max(0, Math.min(passi().length - 1, i));
    disegnaPasso();
    requestAnimationFrame(posiziona);
  }

  // Il gesto: un tocco o un movimento sul comando del passo (o sui comandi, se il passo chiede un valore preciso).
  function gesto(ev) {
    const p = passo(); if (!G.aperta || !p || !p.prova || G.fatto) return;
    const t = ev.target; if (!(t instanceof Element) || el.radice.contains(t)) return;
    if (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ") return;
    let suo;
    if (p.prova.punto) suo = !!t.closest(".pt-graf .g-premi");
    else { const c = comando(p.prova.comando); suo = !!(c && (c === t || c.contains(t))) || (p.prova.valore !== undefined && !!t.closest(".pt-comandi, .pt-graf")); }
    if (!suo) return;
    setTimeout(() => {   // dopo che il comando ha fatto il suo lavoro
      const q = passo(); if (q !== p || G.fatto) return;
      if (p.prova.punto || p.prova.valore === undefined || uguale(stato(comando(p.prova.comando)), p.prova.valore)) riuscito(false);
    }, 0);
  }

  /* ---------- Aprire e chiudere ---------- */
  function apri(t, o) {
    if (!t || !t.guida || !Array.isArray(t.guida.passi) || !t.guida.passi.length) return false;
    if (!el) costruisci();
    o = o || {};
    G.t = t; G.i = 0; G.aperta = true; G.prima = o.ritorno || document.activeElement;
    const m = memoria(); m.viste = [...new Set([...(Array.isArray(m.viste) ? m.viste : []), t.id])]; ricorda(m);
    el.radice.hidden = false; el.radice.classList.toggle("auto", !!o.auto);
    document.body.classList.add("gd-aperta");
    if (!G.osserva) {
      G.osserva = new MutationObserver(presto);
      G.osserva.observe(document.getElementById("view") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed", "class", "style"] });
      addEventListener("scroll", presto, { passive: true }); addEventListener("resize", ridimensiona);
      document.addEventListener("click", gesto, true); document.addEventListener("input", gesto, true); document.addEventListener("keydown", gesto, true);
      document.addEventListener("keydown", esc);
    }
    disegnaPasso();
    requestAnimationFrame(() => { posiziona(); el.titolo.focus({ preventScroll: true }); });
    return true;
  }
  function ridimensiona() { if (G.aperta) requestAnimationFrame(posiziona); }
  function esc(e) { if (G.aperta && e.key === "Escape") { e.preventDefault(); chiudi(); } }
  function chiudi(silenzio) {
    if (!G.aperta) return;
    G.aperta = false;
    if (G.osserva) {
      G.osserva.disconnect(); G.osserva = null;
      removeEventListener("scroll", presto); removeEventListener("resize", ridimensiona);
      document.removeEventListener("click", gesto, true); document.removeEventListener("input", gesto, true); document.removeEventListener("keydown", gesto, true);
      document.removeEventListener("keydown", esc);
    }
    el.radice.hidden = true; el.luce.hidden = true;
    document.body.classList.remove("gd-aperta", "gd-libera");
    const torna = G.prima; G.prima = null; G.t = null;
    if (!silenzio && torna && torna.isConnected && torna.focus) torna.focus({ preventScroll: true });
    else if (!silenzio) { const b = document.querySelector(".gd-apri"); if (b) b.focus({ preventScroll: true }); }
  }
  const vista = (id) => { const m = memoria(); return m.auto === false || (Array.isArray(m.viste) && m.viste.includes(id)); };

  root.Guida = { apri, chiudi, vista, zona, comando, stato, aperta: () => G.aperta, passo: () => (G.aperta ? G.i + 1 : 0), riuscito: () => G.fatto, TIPI };
})(typeof self !== "undefined" ? self : this);
