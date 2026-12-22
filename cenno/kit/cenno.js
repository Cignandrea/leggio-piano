/* @ds-bundle: {"format":4,"namespace":"Cenno","components":[{"name":"Casa"},{"name":"Interna"},{"name":"Percorso"},{"name":"Cruscotto"},{"name":"Stati"},{"name":"Adattamento"},{"name":"Distanze"},{"name":"Superfici"},{"name":"Icone"},{"name":"Figure"},{"name":"Tocco"},{"name":"Apertura"},{"name":"Entrata"},{"name":"Aggiornamento"},{"name":"Conferma"},{"name":"Molle"},{"name":"Azione"},{"name":"Scelta"},{"name":"Leva"},{"name":"Cursore"},{"name":"Campo"},{"name":"Filtro"},{"name":"Porta"},{"name":"Voce"},{"name":"Dato"},{"name":"Scadenza"},{"name":"Avviso"},{"name":"Passi"},{"name":"Grafico"},{"name":"Tabella"},{"name":"Barra"},{"name":"Foglio"},{"name":"Fatto"}]} */
/* Cenno: il movimento. Script classico, nessuna dipendenza. window.Cenno.
   Le molle sono i token --molla-*; qui si decide solo quando partono. Con il movimento ridotto tutto è immediato. */
(() => {
  const rid = matchMedia("(prefers-reduced-motion: reduce)");
  const T = n => getComputedStyle(document.documentElement).getPropertyValue("--" + n).trim();
  const ms = n => parseFloat(T(n)) || 0;
  const molla = q => ({duration: ms("d-" + q), easing: T("molla-" + q) || "ease-out"});
  const quieto = a => { a.finished.catch(() => {}); return a; }; /* un movimento interrotto non è un errore */
  const muovi = (el, k, o) => rid.matches ? {finished: Promise.resolve(), cancel(){}} : quieto(el.animate(k, o));

  /* Tocco: tutto ciò che si tocca cede sotto il dito e torna. Vale da sé per questi ganci. */
  const TOCCA = ".c-azione,.c-porta,.c-filtro,.c-scelta button,.c-barra__voce,.c-dettaglio>summary,[data-cede]";
  const quanto = el => el.matches(".c-porta,summary,[data-cede=poco]") ? .975 : .94;
  const giu = new Map();
  addEventListener("pointerdown", e => { const el = e.target.closest?.(TOCCA); if (!el || el.disabled || rid.matches) return; const s = quanto(el);
    giu.set(e.pointerId, [el, s, el.animate([{scale: 1}, {scale: s}], {duration: 80, easing: "ease-out", fill: "forwards"})]); });
  const su = id => { const g = giu.get(id); if (!g) return; giu.delete(id); g[2].cancel(); g[0].animate([{scale: g[1]}, {scale: 1}], molla("piccola")); };
  for (const x of ["pointerup", "pointercancel"]) addEventListener(x, e => su(e.pointerId)); addEventListener("blur", () => [...giu.keys()].forEach(su));
  /* Chi sta lavorando non riceve un secondo tocco, nemmeno da tastiera. */
  addEventListener("click", e => { if (e.target.closest?.(":is(button,a)[aria-busy=true]")){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* Entrata: le parti di una pagina arrivano una dopo l'altra, al più otto, poi tutte insieme. */
  const entra = (els, ritardo = 0) => [...els].forEach((el, i) => el.matches(".c-testata") || muovi(el, [{opacity: 0, translate: "0 16px"}, {opacity: 1, offset: .22}, {opacity: 1, translate: "0 0"}],
    {...molla("media"), delay: ritardo + Math.min(i, 8) * 32, fill: "backwards"}));

  /* Apertura: ciò che hai toccato diventa la pagina e, chiudendosi, ci torna. Il tasto Indietro del telefono la chiude.
     apri(pagina, daCheCosa) · chiudi(pagina, versoCheCosa se nel frattempo è cambiata) · quando si chiude, la pagina riceve l'evento «chiusa». */
  const pila = []; let nomi = 0;
  /* La storia del browser segue la pila: una voce per pagina aperta. Un ritorno in corso si aspetta, così un tocco rapido non fa uscire dall'app. */
  let voci = 0, inCorso = 0; try { voci = history.state?.cenno || 0; } catch { voci = -1; }
  const allinea = () => { if (voci < 0 || inCorso) return; try { while (voci < pila.length) history.pushState({cenno: ++voci}, ""); if (voci > pila.length){ inCorso = setTimeout(() => { inCorso = 0; voci = history.state?.cenno || 0; allinea(); }, 600); history.go(pila.length - voci); } } catch { voci = -1; } };
  addEventListener("popstate", e => { voci = e.state?.cenno || 0; if (inCorso){ clearTimeout(inCorso); inCorso = 0; return allinea(); } inCorso = -1; while (pila.length > voci) chiudi(pila.at(-1)); inCorso = 0; allinea(); }); // due pagine in un colpo si chiudono tutte e due
  const ritaglio = (el, da) => { const a = da.getBoundingClientRect(), b = el.getBoundingClientRect(), r = getComputedStyle(da).borderTopLeftRadius;
    return `inset(${Math.max(0, a.top - b.top)}px ${Math.max(0, b.right - a.right)}px ${Math.max(0, b.bottom - a.bottom)}px ${Math.max(0, a.left - b.left)}px round ${r})`; };
  const apri = (el, da) => { if (pila.includes(el)) return Promise.resolve(); el.hidden = false; if (!pila.length) document.documentElement.style.overflow = "hidden"; el.scrollTop = 0; el._da = da; pila.push(el);
    el._ferme = [...el.parentElement.children].filter(x => x !== el && !x.inert && !x.matches(".c-barra,.c-fatto,script,style,dialog")); el._ferme.forEach(x => x.inert = true);
    allinea();
    const f = el.querySelector("h1,h2,[autofocus]"); if (f && !el.hasAttribute("aria-label") && !el.hasAttribute("aria-labelledby")){ f.id ||= "pagina-" + (++nomi); el.setAttribute("aria-labelledby", f.id); el.setAttribute("role", "region"); el._nome = true; } if (f){ f.tabIndex = -1; f.style.outline = "0"; f.focus({preventScroll: true}); }
    if (rid.matches || !da) return Promise.resolve();
    return volo(el, da, true); };
  /* Da dove nasce: la riga, o la scheda che contiene il pulsante; mai il pulsante, se no una lastra gialla attraversa lo schermo.
     Un comando che non sta in una scheda (un'icona in testata) non ha una superficie da far crescere: la pagina sale appena. */
  const SUP = ".c-scena,.c-verdetto,.c-scheda,.c-avviso,.c-porta";
  const fonte = da => da.matches(".c-azione,.c-filtro,a") ? da.closest(SUP) : da;
  const fondo = x => { for (; x; x = x.parentElement){ const c = getComputedStyle(x).backgroundColor; if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c; } return T("c-sfondo"); };
  /* Il volo, uguale nei due versi. Mai due testi uno sull'altro: il nome viaggia da solo dalla riga al titolo, ciò che lascia sparisce prima,
     ciò che arriva compare dopo. Dietro, la pagina di sotto si vela, così i pezzi tagliati a metà non attirano l'occhio. */
  const nomeIn = x => x.querySelector("[data-nome],b,.c-voce__titolo,h2,h3") || null;
  const volo = (el, toccato, apre) => { const da = fonte(toccato); if (!da){ el._volo?.(); const k = [{opacity: 0, translate: "0 28px"}, {opacity: 1, translate: "0 0"}]; return muovi(el, apre ? k : k.reverse(), apre ? molla("ampia") : {duration: ms("d-uscita"), easing: T("m-uscita"), fill: "forwards"}).finished.then(() => { if (!apre) el.hidden = true; el.getAnimations().forEach(a => a.cancel()); }, () => {}); }
    const da0 = el._volo && getComputedStyle(el).clipPath; el._volo?.(); const a = da.getBoundingClientRect(), b = el.getBoundingClientRect(), tolti = [], moti = [], nascosti = [];
    const T0 = apre ? ms("d-ampia") : ms("d-ritorno"), via = apre || da0 ? 0 : 40, e1 = apre ? T("molla-ampia") : T("m-curva"), pieno = "inset(0px 0px 0px 0px round 0px)", chiuso = ritaglio(el, da), verso = k => apre ? k : [...k].reverse();
    const anima = (x, k, o) => { const m = quieto(x.animate(k, {fill: "both", ...o})); moti.push(m); return m; };
    const velo = document.createElement("div"); velo.className = "c-velo"; if (el.hasAttribute("data-tutto")) velo.dataset.tutto = ""; el.before(velo); tolti.push(velo);
    anima(velo, verso([{opacity: 0}, {opacity: .3}]), {duration: apre ? T0 * .5 : T0, easing: "ease-out"});
    const riga = da.cloneNode(true); riga.removeAttribute("id"); riga.querySelectorAll("[id]").forEach(x => x.removeAttribute("id")); riga.inert = true; riga.setAttribute("aria-hidden", "true");
    Object.assign(riga.style, {position: "absolute", margin: 0, scale: 1, left: a.left - b.left + "px", top: a.top - b.top + el.scrollTop + "px", width: a.width + "px", height: a.height + "px", background: "none", pointerEvents: "none"}); el.append(riga); tolti.push(riga);
    const h = el.querySelector("h1"), n0 = nomeIn(da), n1 = n0 && nomeIn(riga), pari = h && n0 && h.textContent.trim() === n0.textContent.trim();
    if (pari){ const p = n0.getBoundingClientRect(), q = h.getBoundingClientRect(), k = parseFloat(getComputedStyle(n0).fontSize) / parseFloat(getComputedStyle(h).fontSize), v = h.cloneNode(true); v.removeAttribute("id"); v.removeAttribute("tabindex"); v.setAttribute("aria-hidden", "true");
      Object.assign(v.style, {position: "absolute", margin: 0, left: q.left - b.left + "px", top: q.top - b.top + el.scrollTop + "px", width: Math.max(q.width, p.width / k) + "px", transformOrigin: "0 0", pointerEvents: "none"}); el.append(v); tolti.push(v); n1.style.visibility = "hidden"; h.style.opacity = 0; nascosti.push(h);
      anima(v, verso([{transform: `translate(${p.left - q.left}px,${p.top - q.top}px) scale(${k})`}, {transform: "none"}]), {duration: T0, delay: via, easing: e1}); }
    anima(riga, verso([{opacity: 1}, {opacity: 0}]), apre ? {duration: 90, easing: "linear"} : {duration: 120, delay: via + T0 - 150, easing: "linear"});
    for (const x of (el.querySelector(":scope>.c-pagina") || el).children) if (!tolti.includes(x)) x.contains(h) && pari ? [...x.querySelectorAll("*")].filter(y => !y.contains(h) && !h.contains(y) && !y.parentElement.closest("svg") ).forEach(y => compare(y)) : compare(x);
    function compare(x){ anima(x, verso([{opacity: 0}, {opacity: 1}]), apre ? {duration: 170, delay: pari ? 210 : 110, easing: "linear"} : {duration: 60, easing: "linear"}); }
    anima(el, verso([{backgroundColor: fondo(da)}, {backgroundColor: T("c-sfondo") || "transparent"}]), {duration: apre ? 260 : T0, easing: apre ? "ease-in" : "ease-out"});
    const g = anima(el, apre ? [{clipPath: da0 && da0 !== "none" ? da0 : chiuso}, {clipPath: pieno}] : [{clipPath: da0 && da0 !== "none" ? da0 : pieno}, {clipPath: chiuso}], {duration: T0, delay: via, easing: e1});
    el._volo = () => { el._volo = null; moti.forEach(m => m.cancel()); tolti.forEach(x => x.remove()); nascosti.forEach(x => x.style.opacity = ""); };
    return g.finished.then(() => { if (apre) el._volo?.(); }, () => {}); };
  const chiudi = async (el, verso) => { const n = pila.indexOf(el); if (n < 0) return; pila.splice(n, 1); if (!pila.length) document.documentElement.style.overflow = ""; el._ferme?.forEach(x => x.inert = false); allinea();
    const da = verso || el._da, c = da?.isConnected && da.getClientRects().length;
    if (c && !rid.matches) await volo(el, da, false); else await muovi(el, [{opacity: 1}, {opacity: 0}], {duration: ms("d-uscita"), easing: T("m-uscita")}).finished.catch(() => {});
    if (pila.includes(el)) return; el.hidden = true; el._volo?.(); if (el._nome){ el.removeAttribute("aria-labelledby"); el._nome = false; } if (c) da.focus?.({preventScroll: true}); el.dispatchEvent(new CustomEvent("chiusa", {bubbles: true})); };
  addEventListener("keydown", e => { if (e.key === "Escape" && pila.length && !document.querySelector("dialog[open]")){ e.preventDefault(); chiudi(pila.at(-1)); } });

  /* Aggiornamento: il contenuto cambia sul posto. Ciò che c'era e c'è ancora (stesso data-chiave) scorre dove va, il nuovo affiora, la pagina non salta.
     aggiorna(contenitore, () => { ...ridisegna... }) */
  const aggiorna = (el, fai) => { const y = scrollY, voci = () => new Map([...el.querySelectorAll("[data-chiave]")].map(x => [x.dataset.chiave, x])), prima = new Map([...voci()].map(([k, x]) => [k, [x.getBoundingClientRect(), rid.matches ? null : x.cloneNode(true)]]));
    fai(); scrollTo(0, y); if (rid.matches) return; const dopo = voci();
    for (const [k, [p, copia]] of prima) if (!dopo.has(k) && p.bottom > 0 && p.top < innerHeight){ copia.querySelectorAll("[id]").forEach(x => x.removeAttribute("id")); copia.removeAttribute("id"); copia.inert = true; copia.setAttribute("aria-hidden", "true"); delete copia.dataset.chiave;
      Object.assign(copia.style, {position: "fixed", margin: 0, left: p.left + "px", top: p.top + "px", width: p.width + "px", height: p.height + "px", pointerEvents: "none", zIndex: 2}); el.append(copia); muovi(copia, [{opacity: 1}, {opacity: 0}], {duration: 90, easing: "linear", fill: "forwards"}).finished.then(() => copia.remove(), () => copia.remove()); }
    for (const [k, x] of dopo){ const p = prima.get(k)?.[0], q = x.getBoundingClientRect(); if (!p) [...x.children].forEach(c => muovi(c, [{opacity: 0}, {opacity: 1}], {duration: 170, delay: 70, easing: "linear", fill: "backwards"})); /* la superficie c'è subito, il testo dopo che il vecchio è sparito */
      else if (Math.abs(p.top - q.top) > 1 || Math.abs(p.left - q.left) > 1) muovi(x, [{translate: `${p.left - q.left}px ${p.top - q.top}px`}, {translate: "0 0"}], molla("ampia")); } };

  /* Tema: chiaro, scuro o quello del telefono, con una dissolvenza sola per tutta la pagina. */
  const tema = t => { const fai = () => { const d = document.documentElement; d.classList.add("fermo"); if (t) d.dataset.theme = t; else delete d.dataset.theme; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove("fermo"))); }; if (!rid.matches && document.startViewTransition) document.startViewTransition(fai); else fai(); };

  /* Cambio: fra le parti della barra non c'è gerarchia, la nuova affiora soltanto. */
  const cambia = (via, viene) => { via.hidden = true; viene.hidden = false; scrollTo(0, 0); muovi(viene, [{opacity: 0}, {opacity: 1}], {duration: ms("m-rapido"), easing: T("m-curva")}); };

  /* Foglio: sale dal basso. Si chiude con il comando, con Esc, toccando fuori o tirandolo giù. */
  const trascina = d => { if (d._tira) return; d._tira = true; let y0 = null, y = 0, t0 = 0, id;
    d.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" || e.target.closest("input,textarea,select") || (d.scrollHeight > d.clientHeight + 1 && !e.target.closest(".c-foglio__testa"))) return; y0 = e.clientY; y = 0; t0 = performance.now(); id = e.pointerId; });
    d.addEventListener("pointermove", e => { if (y0 === null || e.pointerId !== id) return; y = Math.max(0, e.clientY - y0); if (y > 6 && !d.hasPointerCapture(id)) d.setPointerCapture(id); d.style.translate = y > 6 ? `0 ${y - 6}px` : ""; });
    const lascia = () => { if (y0 === null) return; y0 = null; const v = y / (performance.now() - t0); if (y > 110 || (y > 24 && v > .5)) return chiudiFoglio(d, y); d.style.translate = ""; if (y > 6) muovi(d, [{translate: `0 ${y - 6}px`}, {translate: "0 0"}], molla("media")); };
    d.addEventListener("pointerup", lascia); d.addEventListener("pointercancel", lascia); };
  const velo = (d, da, a, ms) => rid.matches || d.animate([{opacity: da}, {opacity: a}], {duration: ms, easing: "ease-out", fill: "both", pseudoElement: "::backdrop"});
  const foglio = d => { d.showModal(); velo(d, 0, 1, 220); trascina(d); d.style.touchAction = d.scrollHeight > d.clientHeight + 1 ? "pan-y" : "none"; muovi(d, [{translate: "0 100%"}, {translate: "0 0"}], molla("media")); d.onclick = e => { if (e.target === d){ const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) chiudiFoglio(d); } }; d.oncancel = e => { e.preventDefault(); chiudiFoglio(d); }; };
  const chiudiFoglio = async (d, da = 0) => { velo(d, 1, 0, ms("d-uscita")); await muovi(d, [{translate: `0 ${da}px`}, {translate: "0 105%"}], {duration: ms("d-uscita"), easing: da ? "ease-out" : T("m-uscita"), fill: "forwards"}).finished; d.close(); d.style.translate = ""; d.getAnimations().forEach(a => a.cancel()); };

  /* Fatto: dice che cosa è successo e offre di annullare. Uno per volta, sei secondi; si ferma se ci sei sopra. */
  let tolto; const fatto = (testo, annulla) => { const prima = document.activeElement; document.querySelector(".c-fatto")?.remove(); clearTimeout(tolto);
    const f = document.createElement("div"); f.className = "c-fatto"; f.setAttribute("role", "status"); const s = document.createElement("span"); s.textContent = testo; f.append(s);
    const via = async () => { await muovi(f, [{opacity: 1, translate: "-50% 0"}, {opacity: 0, translate: "-50% 24px"}], {duration: ms("d-uscita"), easing: T("m-uscita"), fill: "forwards"}).finished; f.remove(); };
    if (annulla){ const b = document.createElement("button"); b.type = "button"; b.className = "c-azione"; b.dataset.peso = "quieta"; b.textContent = "Annulla"; b.onclick = () => { if (f._usato) return; f._usato = true; clearTimeout(tolto); annulla(); via(); if (prima?.isConnected && prima !== document.body) prima.focus({preventScroll: true}); }; f.append(b); }
    document.body.append(f); muovi(f, [{opacity: 0, translate: "-50% 60px"}, {opacity: 1, offset: .3}, {opacity: 1, translate: "-50% 0"}], molla("media"));
    const conta = () => { clearTimeout(tolto); tolto = setTimeout(via, 6000); }; conta(); const ferma = () => clearTimeout(tolto); f.addEventListener("pointerenter", ferma); f.addEventListener("focusin", ferma); f.addEventListener("pointerleave", conta); f.addEventListener("focusout", conta); return f; };

  /* Conferma: un segno che si disegna da sé. Per un <svg> con tracciati. */
  const conferma = svg => { svg.querySelectorAll("path,circle").forEach((p, i) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; muovi(p, [{strokeDashoffset: L}, {strokeDashoffset: 0}], {duration: 380, delay: i * 260, easing: T("m-curva"), fill: "both"}); });
    muovi(svg, [{scale: .7}, {scale: 1}], molla("piccola")); };

  /* Numero che cambia: conta fino al valore nuovo, al più in 600 ms. */
  const conta = (el, a, scrivi = n => Math.round(n).toLocaleString("it")) => { const da = +el.dataset.v || 0; el.dataset.v = a; if (rid.matches || da === a) return el.textContent = scrivi(a);
    const t0 = performance.now(); const passo = t => { const k = Math.min(1, (t - t0) / 600); el.textContent = scrivi(da + (a - da) * (1 - (1 - k) ** 3)); if (k < 1 && +el.dataset.v === a) requestAnimationFrame(passo); }; requestAnimationFrame(passo); };

  /* Scelta: il fondo scivola sulla voce scelta. */
  const posa = s => { const b = s.querySelector("[aria-pressed=true]"); if (!b) return; s.style.setProperty("--x", b.offsetLeft + "px"); s.style.setProperty("--w", b.offsetWidth + "px"); if (s.scrollWidth > s.clientWidth) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; requestAnimationFrame(() => requestAnimationFrame(() => s.dataset.pronta = "")); };
  addEventListener("click", e => { const b = e.target.closest?.(".c-scelta button"); if (b){ const s = b.parentElement; s.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); posa(s); s.dispatchEvent(new CustomEvent("scelta", {detail: b.value || b.textContent, bubbles: true})); }
    const l = e.target.closest?.(".c-leva"); if (l){ const v = l.getAttribute("aria-checked") !== "true"; l.setAttribute("aria-checked", v); l.dispatchEvent(new CustomEvent("scelta", {detail: v, bubbles: true})); } });
  addEventListener("toggle", e => { const x = e.target; if (!x.matches?.(".c-dettaglio[open]") || !x.contains(document.activeElement)) return; let vivo = true; const t0 = performance.now(), basta = () => vivo = false; for (const k of ["wheel", "touchmove", "keydown"]) addEventListener(k, basta, {once: true, passive: true});
    const segui = () => { if (!vivo || !x.open) return; const b = x.getBoundingClientRect(), sotto = b.bottom - (innerHeight - (parseFloat(getComputedStyle(document.body).paddingBottom) || 0) - 12); if (sotto > 0 && b.top > 16) scrollBy(0, Math.min(sotto, b.top - 16)); if (performance.now() - t0 < 650) requestAnimationFrame(segui); }; segui(); }, true);
  addEventListener("input", e => { const c = e.target; if (c.matches?.(".c-cursore")) c.style.setProperty("--p", (c.value - c.min) / (c.max - c.min) * 100 + "%"); });

  /* Linea: un grafico nel tempo, con il valore sotto il dito. dati: [{nome, colore, valori}], etichette: [..] */
  const num = v => (Math.round(v * 100) / 100).toLocaleString("it");
  const passoBello = m => { const e = 10 ** Math.floor(Math.log10(m || 1)), k = m / e; return (k <= 1 ? 1 : k <= 1.5 ? 1.5 : k <= 2 ? 2 : k <= 3 ? 3 : k <= 5 ? 5 : 10) * e; };
  const linea = (el, dati, etichette, unita = "") => { dati = dati.filter(d => d.valori?.length); if (!dati.length || !etichette.length){ el.innerHTML = '<p class="t-nota">Ancora nessun dato</p>'; return; } const N = "http://www.w3.org/2000/svg", svg = document.createElementNS(N, "svg"), qui = document.createElement("div"); qui.className = "c-linea__qui"; qui.hidden = true; el.replaceChildren(svg, qui); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", dati.map(d => `${d.nome}: da ${num(d.valori[0])} a ${num(d.valori.at(-1))}${unita}`).join("; "));
    const mk = (n, a, t) => { const x = document.createElementNS(N, n); for (const k in a) x.setAttribute(k, a[k]); if (t != null) x.textContent = t; svg.append(x); return x; };
    const disegna = () => { svg.replaceChildren(); const W = svg.clientWidth, H = 200, su = 26, giu = 26, piu = dati.length > 1, dx = piu ? 26 + 8 * Math.max(...dati.map(d => (d.nome + " " + num(d.valori.at(-1))).length)) : 22 + 9 * num(dati[0].valori.at(-1)).length, n = etichette.length, tutti = dati.flatMap(d => d.valori), tetto = Math.max(...tutti) > 0 ? passoBello(Math.max(...tutti)) : 0, fondo = Math.min(...tutti) < 0 ? -passoBello(-Math.min(...tutti)) : 0, campo = tetto - fondo || 1, passo = n > 1 ? (W - 4 - dx) / (n - 1) : 0, X = i => 4 + i * passo, Y = v => H - giu - (v - fondo) / campo * (H - su - giu), stile = "font-size:14px;fill:var(--c-testo-quieto)";
      [...new Set([0, tetto, fondo])].forEach(v => mk("path", {d: `M0 ${Y(v)}H${W - dx + 8}`, stroke: "var(--c-linea)"})); mk("text", {x: 0, y: Y(tetto) - 7, style: stile}, num(tetto) + unita); [...new Set([0, n - 1])].forEach(i => mk("text", {x: X(i), y: H - 6, style: stile, "text-anchor": i ? "end" : "start"}, etichette[i]));
      const alt = dati.map((d, i) => [i, Y(d.valori.at(-1)) + 5]).sort((a, b) => a[1] - b[1]); alt.forEach((a, i) => { if (i && a[1] - alt[i - 1][1] < 18) a[1] = alt[i - 1][1] + 18; }); const over = alt.at(-1)[1] - (H - 8); if (over > 0) alt.forEach(a => a[1] -= over); const ey = Object.fromEntries(alt);
      dati.forEach((d, k) => { const p = mk("path", {d: "M" + d.valori.map((v, i) => X(i) + " " + Y(v)).join("L"), fill: "none", stroke: d.colore, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round"}); mk("circle", {cx: X(n - 1), cy: Y(d.valori.at(-1)), r: 5, fill: d.colore, stroke: "var(--c-superficie)", "stroke-width": 2}); mk("text", {x: X(n - 1) + 10, y: ey[k], style: "font-size:15px;font-weight:700;fill:var(--c-testo)"}, (piu ? d.nome + " " : "") + num(d.valori.at(-1))); if (!el._vista){ const L = p.getTotalLength(); p.style.strokeDasharray = L; muovi(p, [{strokeDashoffset: L}, {strokeDashoffset: 0}], {duration: 700, easing: T("m-curva")}).finished.then(() => p.style.strokeDasharray = ""); } });
      el._vista = 1; const g = mk("path", {stroke: "var(--c-testo)", "stroke-width": 1.5, d: ""}); svg.onpointermove = svg.onpointerdown = e => { const x = e.clientX - svg.getBoundingClientRect().left, i = Math.max(0, Math.min(n - 1, passo ? Math.round((x - 4) / passo) : 0)); g.setAttribute("d", `M${X(i)} ${su}V${H - giu}`); qui.hidden = false; qui.textContent = etichette[i] + ": " + dati.map(d => (dati.length > 1 ? d.nome + " " : "") + num(d.valori[i]) + unita).join(", "); qui.style.left = Math.max(qui.offsetWidth / 2, Math.min(W - qui.offsetWidth / 2, X(i))) + "px"; }; svg.onpointerleave = () => { g.setAttribute("d", ""); qui.hidden = true; }; };
    new ResizeObserver(disegna).observe(el); };

  /* Icone: tratto di 2 su una griglia di 24, estremi tondi. Sempre accanto a una parola, tranne chiudi, indietro e cerca. */
  const I = {casa: '<path d="M4 11.5L12 4l8 7.5V20h-5.5v-5h-5v5H4z"/>', libro: '<path d="M5 3.500h14v17H5zM8.500 12h7M8.500 16h7"/><path class="p" d="M13 3.500h3.400v5.200l-1.700-1.400-1.700 1.400z"/>', elenco: '<path d="M4 6.500h.010M8.500 6.500H20M4 12h.010M8.500 12H20M4 17.500h.010M8.500 17.500H20"/>', barre: '<path d="M4.500 20v-4M9.500 20v-7.500M14.500 20V9M19.500 20V4.500"/>', regola: '<path d="M3 7.500h9.500M18 7.500h3M3 16.500h3M11.500 16.500H21"/><circle cx="15.200" cy="7.500" r="2.700"/><circle cx="8.800" cy="16.500" r="2.700"/>', cerca: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>', chiudi: '<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>', indietro: '<path d="M14.500 5L7.500 12l7 7"/>', spunta: '<path d="M4.500 12.500l5 5L19.500 7"/>', piu: '<path d="M12 4.500v15M4.500 12h15"/>', attento: '<path d="M12 3.500L21.500 20h-19zM12 10v4.500M12 17.300v.010"/>', errore: '<circle cx="12" cy="12" r="9"/><path d="M8.800 8.800l6.400 6.400M15.200 8.800l-6.400 6.400"/>', fatto: '<circle cx="12" cy="12" r="9"/><path d="M7.800 12.300l3 3 5.400-6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.700v.010"/>', orologio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.200l3.300 2"/>', suona: '<path class="p" d="M7 4.500v15L19.500 12z"/>'};
  const icona = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ""}</svg>`;
  /* Figure: 64 per 50, mostrano dati veri. Contorno = il posto, pieno = ciò che c'è, tratteggio = ciò che manca o il limite.
     figura("livelli", [.6, 0, 1]) · ("barre", [2, 5, 9]) · ("passi", [2, 4]) · ("confronto", [389, 350], 400) · ("giorni", 2) · ("pagina") */
  const figura = (tipo, d = [], limite) => { const pul = [].concat(d).map(v => Number.isFinite(+v) ? Math.max(0, +v) : 0).slice(0, 8); const q = 'fill="none" stroke="var(--c-testo-quieto)" stroke-width="1.8" stroke-linecap="round"', n = 'fill="var(--c-testo)"', tr = 'stroke-dasharray="1 5"', c = pul.length ? pul : [0];
    const col = (vuote, m) => { const p = 64 / c.length, w = Math.min(14, p * .78); return c.map((v, i) => { const x = (i + .5) * p - w / 2, h = Math.min(46, Math.max(v > 0 ? 3 : 0, 46 * v / (m || 1))); return (vuote ? `<rect x="${x}" y="2" width="${w}" height="46" rx="2.5" ${q}/>` : "") + `<rect x="${x}" y="${48 - h}" width="${w}" height="${h}" rx="2.5" ${n}/>`; }).join(""); };
    const m = {livelli: () => col(true, 1), barre: () => col(false, Math.max(...c, 1)), confronto: () => { limite = +limite || Math.max(...c, 1); const m = Math.max(limite, ...c) * 1.08, y = 48 - 46 * limite / m; return col(false, m) + `<path d="M2 ${y}H62" ${q} ${tr}/>`; },
      passi: () => { const t = Math.min(6, Math.max(1, Math.round(c[1] || 1))), f = Math.min(t, Math.round(c[0])), p = 56 / Math.max(1, t - 1), X = i => 4 + i * p; return `<path d="M4 25H${X(Math.max(0, f - 1))}" stroke="var(--c-testo)" stroke-width="3"/><path d="M${X(Math.max(0, f - 1))} 25H60" ${q} ${tr}/>` + Array.from({length: t}, (_, i) => `<circle cx="${X(i)}" cy="25" r="4" ${i < f ? n : 'fill="var(--c-superficie)" stroke="var(--c-testo-quieto)" stroke-width="1.8"'}/>`).join(""); },
      giorni: () => Array.from({length: 14}, (_, i) => `<circle cx="${8 + i % 7 * 8}" cy="${17 + (i / 7 | 0) * 16}" r="${i === Math.min(13, c[0]) ? 4.500 : 2}" ${i === Math.min(13, c[0]) ? n : 'fill="var(--c-testo-quieto)"'} ${i > c[0] ? 'opacity=".35"' : ""}/>`).join(""),
      pagina: () => `<rect x="8" y="2" width="48" height="46" rx="5" ${q}/><path d="M16 13h22" stroke="var(--c-testo)" stroke-width="3" stroke-linecap="round"/><path d="M16 23h32M16 30h32M16 37h18" ${q}/>`};
    return `<svg class="c-porta__figura" viewBox="0 0 64 50" aria-hidden="true">${(m[tipo] || m.pagina)()}</svg>`; };
  const avvia = (r = document) => { r.querySelectorAll("[data-icona]:empty").forEach(x => x.outerHTML = icona(x.dataset.icona)); r.querySelectorAll("[data-figura]:empty").forEach(x => { const d = x.dataset, t = document.createElement("template"); t.innerHTML = figura(d.figura, (d.dati || "").split(",").map(Number), +d.limite); const f = t.content.firstChild; for (const k of ["figura", "dati", "limite"]) if (d[k]) f.dataset[k] = d[k]; x.replaceWith(f); }); r.querySelectorAll(".c-scelta").forEach(posa); r.querySelectorAll(".c-cursore").forEach(c => c.style.setProperty("--p", (c.value - c.min) / (c.max - c.min) * 100 + "%")); };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => avvia()); else avvia();
  new MutationObserver(l => l.some(m => m.addedNodes.length) && avvia()).observe(document, {childList: true, subtree: true}); /* ciò che arriva dopo si sistema da sé */
  document.fonts?.ready.then(() => avvia()); addEventListener("resize", () => avvia());
  window.Cenno = {avvia, figura, icona, icone: Object.keys(I), entra, apri, chiudi, aggiorna, cambia, tema, foglio, chiudiFoglio, fatto, conferma, conta, linea, molla, ridotto: () => rid.matches};
})();
