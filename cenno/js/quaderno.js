/* quaderno.js — il Quaderno della nuova app, ripensato dall'uso (progetto del 10/12, «Sì, Schemi dentro»).
   Tre compiti: riprendere a leggere da dove eri; trovare un argomento; stampare un capitolo per il maestro.
   - Si legge un paragrafo per volta, con figure e Schemi dentro e le fonti chiuse sotto; in fondo il paragrafo dopo,
     nell'ordine scelto («Per lezione» o «Per argomento»).
   - Si riapre sul paragrafo dove eri rimasto; se è arrivato un capitolo nuovo, si apre sul sommario con quello in cima.
   - Da chiuso una colonna: il paragrafo a tutta larghezza e il sommario dietro «Quaderno». Da aperto, accanto a un paragrafo,
     a sinistra i paragrafi del suo capitolo (o della sua parte) e «Capitoli» per il sommario; accanto al resto, il sommario.
   - Forma «Edizione» (scelta del 15/12): la pagina di un libro stampato a due inchiostri. Niente tavole, pillole né riquadri:
     i gruppi si separano con lo spazio e con filetti; il rosso una volta per schermata, sul comando da fare adesso (aprire,
     leggere, andare avanti, stampare). Il numero di ciò che è di adesso (l'ultima lezione, il paragrafo dove eri, quello che
     leggi) sta in una cornice di 2 px, come la lettera di prova di una partitura.
   - Ogni cosa in un posto solo: i compiti nel capitolo della loro lezione, chiusi in fondo; le domande in «Per la lezione»
     (index.html#lezione), il tema in «Altro».
   - La stampa segue i capitoli (scelta del 5/12): tutto il quaderno, un capitolo, oppure sommario e indice; in bianco e nero,
     con caratteri statici. Sullo schermo l'anteprima mette i fogli A4 uno accanto all'altro, e li conta.
   Indirizzi: #sommario, #cap-N, #par-N.K, #parte-N, #indice, #schemi, #schema-<id>, #stampa e il link del maestro #chiave=…
   Dati: quelli della 2.9.3 (q-dati.js); di nuovo solo «dov'eri» in leggio-nuova.quaderno. */
import { $, $$, h, azione, annuncia, metti, segmenti, intere } from "./dom.js";
import { VERSIONE, leggiDoveEri, scriviDoveEri, oggi } from "./dati.js";
import { Q, apri, str, arr, lezioni, capitolo, ultima, paragrafi, paragrafo, parti, haManuale, parteDi, domandeAperte,
  paragrafoDellaDomanda, paragrafiDellArgomento, ordine, scegliOrdine, vicini, cambiaSpunta, compitoFatto, dLunga, dCorta,
  romano, toDate, dGiorno, chiaveDaTesto } from "./q-dati.js";
import { md, blocchi, verifiche, disegnaAbc, tabelleLarghe } from "./q-testo.js";
import * as SC from "./schemi.js";

const largo = matchMedia("(min-width: 760px)");
const SX = () => $("#sx"), DX = () => $("#dx");
const VISTA_RE = /^(sommario|indice|stampa|schemi|schema-[a-z0-9-]+|cap-\d+|parte-\d+|par-\d+\.\d+)$/;
const V = { vista: "sommario", stampa: "" };

/* ---------- dov'eri ---------- */
const dov = () => { const q = leggiDoveEri().quaderno; return q && typeof q === "object" ? q : {}; };
function ricorda(vista){
  const q = dov(), n = numeroCapitolo(vista);
  const nuovo = Object.assign({}, q, {visto: new Date().toISOString()});
  if (/^(par|cap|parte)-/.test(vista)) nuovo.vista = vista;
  if (n) nuovo.capVisto = Math.max(Number(q.capVisto) || 0, n);
  scriviDoveEri({quaderno: nuovo});
}
function numeroCapitolo(vista){
  let m = /^cap-(\d+)$/.exec(vista); if (m) return Number(m[1]);
  m = /^par-(\d+\.\d+)$/.exec(vista); if (m){ const w = paragrafo(m[1]); return w ? w.l._n : 0; }
  return 0;
}
const esiste = vista => {
  let m = /^cap-(\d+)$/.exec(vista); if (m) return !!capitolo(Number(m[1]));
  m = /^par-(\d+\.\d+)$/.exec(vista); if (m) return !!paragrafo(m[1]);
  m = /^parte-(\d+)$/.exec(vista); if (m) return parti().some(p => p.n === Number(m[1]));
  m = /^schema-(.+)$/.exec(vista); if (m) return !!SC.tavola(m[1]);
  return VISTA_RE.test(vista);
};
const capitoloNuovo = () => { const u = ultima(); return !!u && u._n > (Number(dov().capVisto) || 0) && !!dov().vista; };
/* Alla riapertura senza indirizzo, ciò che si riprende porta la riga «Eri qui…», finché non ci si sposta. */
let ripresa = null;
function quandoVisto(iso){
  const d = new Date(iso); if (!iso || isNaN(d)) return "";
  const g = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((g(new Date()) - g(d)) / 864e5);
  const ora = d.toLocaleTimeString("it-IT", {hour: "2-digit", minute: "2-digit"});
  return n === 0 ? " oggi alle " + ora : n === 1 ? " ieri alle " + ora : " il " + d.toLocaleDateString("it-IT", {day: "numeric", month: "long"});
}
const rigaRipresa = vista => ripresa && ripresa.vista === vista ? h("p", {class: "c-ripresa"}, "Eri qui" + quandoVisto(ripresa.visto) + ": riprendi da qui.") : null;
/* Che cosa leggere quando si apre senza una vista precisa. */
function daLeggere(){
  const u = ultima(), d = dov().vista;
  if (capitoloNuovo() || !d || !esiste(d)) return u ? "cap-" + u._n : "sommario";
  return d;
}

/* ---------- navigazione ---------- */
/* Gli Schemi arrivano dopo il quaderno: se la rete manca proprio lì, il quaderno si legge lo stesso e gli Schemi si riprovano
   (con «Riprova», quando torna la rete, quando la pagina torna in vista, quando si apre la loro raccolta).
   Lo schema chiesto intanto si tiene da parte: appena arrivano, si apre quello. */
let schemiInArrivo = null, schemaAtteso = null;
function riprovaSchemi(){
  if (SC.caricate()) return Promise.resolve(true);
  return schemiInArrivo || (schemiInArrivo = SC.carica().then(() => {
    const v = schemaAtteso && esiste(schemaAtteso) ? schemaAtteso : null; schemaAtteso = null;
    if (Q.stato !== "ready") return true;
    if (v && V.vista === "schemi") vai(v, {storia: "sostituisci"});
    else if (V.vista === "schemi" || V.vista === "sommario") render();
    return true;
  }, () => false).finally(() => { schemiInArrivo = null; }));
}
function vai(vista, o = {}){
  if (Q.stato === "ready" && /^schema-/.test(vista) && VISTA_RE.test(vista) && !SC.caricate()){ schemaAtteso = vista; vista = "schemi"; }
  else if (vista !== "schemi") schemaAtteso = null;
  if (!VISTA_RE.test(vista) || (Q.stato === "ready" && !esiste(vista))) vista = "sommario";
  SC.smontaTutti();
  if (!o.ripresa) ripresa = null;
  V.vista = vista;
  const url = location.pathname + location.search + "#" + vista;
  try { if (o.storia === "sostituisci") history.replaceState(null, "", url); else if (o.storia !== "niente") history.pushState(null, "", url); } catch(e){}
  if (Q.stato === "ready" && vista !== "sommario") ricorda(vista);
  render();
  if (Q.stato === "ready" && vista === "schemi" && !SC.caricate()) riprovaSchemi();
  requestAnimationFrame(() => {
    const L = largo.matches;
    if (o.scorri !== false){ if (L){ DX().scrollTop = 0; if (vista === "stampa") SX().scrollTop = 0; } else window.scrollTo(0, 0); }
    const voce = L && SX().dataset.lato !== "indice" ? $("#sx [aria-current='page']") : null; if (voce) voce.scrollIntoView({block: "nearest"});
    const t = $("#q-titolo"); if (t && o.fuoco !== false){ try { t.focus({preventScroll: true}); } catch(e){} }
  });
}
window.addEventListener("popstate", () => { const v = location.hash.slice(1); vai(VISTA_RE.test(v) ? v : "sommario", {storia: "niente"}); });
largo.addEventListener("change", () => render());
window.addEventListener("resize", () => { tabelleLarghe(document); const a = $(".q-anteprima"); if (a) scalaAnteprima(a); });
try { document.fonts.ready.then(() => tabelleLarghe(document)); } catch(e){}

/* ---------- pezzi comuni ---------- */
const voceBarra = (t, href, cur) => h("a", {class: "c-barra__voce", href, "aria-current": cur ? "page" : null}, h("span", null, t));
/* tre sezioni, come nella 3.1 (Oggi è diventata Home): Home, Esercizi, Quaderno. Percorso e Altro stanno nella Home; con una
   quarta voce il sommario passerebbe i 12 comandi nella prima schermata (contratto «sommario»). */
const barra = () => h("nav", {class: "c-barra sezioni", "aria-label": "Sezioni del Leggio"},
  voceBarra("Home", "./#home"), voceBarra("Esercizi", "./#esercizi"), voceBarra("Quaderno", "quaderno.html#sommario", true));
const vaiA = (vista, testo, peso, extra) => azione(testo, "vai", peso, Object.assign({"data-vista": vista}, extra || {}));
// il titolo della vista (h1, dove va il fuoco); il sommario accanto alla lettura, da aperto, è un h2 senza fuoco
const titolo = (testo, sotto, livello) => h("header", {class: livello === "h2" ? "testa" : "testa c-verdetto"},
  livello === "h2" ? h("h2", {class: "t-titolo q-titolo"}, testo) : h("h1", {class: "t-titolo q-titolo", id: "q-titolo", tabindex: "-1"}, testo),
  sotto ? h("p", {class: "t-nota", text: sotto}) : null);
// il ritorno: una parola sottolineata in cima, da chiuso (da aperto il sommario o la lista stanno già a sinistra)
const ritorno = (testo, vista) => h("div", {class: "cima"}, vaiA(vista, testo, "secondaria", {class: "c-azione indietro"}));
const indietro = () => largo.matches ? null : ritorno("Quaderno", "sommario");
/* l'attacco: il comando rosso, che parte dal filo, e accanto (se serve) una nota quieta */
const attacco = (...kids) => h("div", {class: "q-attacco"}, ...kids);
/* la riga di dove sta ciò che leggi (capitolo o parte), sopra il titolo: testo quieto, perché non si tocca */
const dove = (...ps) => h("p", {class: "t-sopratitolo q-dove", text: ps.filter(Boolean).join(" · ")});
const nomeCap = l => str(l.titolo) || "Lezione del " + dCorta(l.data);
/* il numero di ciò che è di adesso, nella cornice della lettera di prova */
const prova = t => h("span", {class: "q-prova", text: t});
/* una riga con il numero in colonna (capitoli, parti, paragrafi): il numero sul filo, il titolo due rientri più dentro;
   la data, se c'è, in fondo alla riga. Il numero di adesso sta nella cornice. */
const voceNum = (vista, num, tit, o = {}) => h("li", null, h("button", {type: "button", class: "c-voce q-voce-num", "data-act": "vai", "data-vista": vista,
    "data-stato": o.stato || "in-attesa", "aria-current": o.corrente ? "page" : null},
  h("span", {class: o.cornice ? "q-num q-prova" : "q-num", text: num}),
  o.dato ? h("span", {class: "q-voce__testo"}, h("span", {class: "c-voce__titolo"}, intere(tit)), h("span", {class: "q-voce__dato", text: o.dato}))
    : h("span", {class: "c-voce__titolo"}, intere(tit))));
const voceLista = (vista, tit, breve) => h("li", null, h("button", {type: "button", class: "c-voce", "data-act": "vai", "data-vista": vista, "data-stato": "in-attesa"},
  h("span", {class: "c-voce__titolo"}, intere(tit)), breve ? h("span", {class: "c-voce__breve"}, breve) : null));
/* un rimando a un paragrafo fuori da una frase (indice analitico, schemi): il numero, grande quanto un dito; il titolo lo dice
   al lettore di schermo e al puntatore */
const rif = w => h("a", {class: "q-rif", href: "#par-" + w.num, "data-act": "vai", "data-vista": "par-" + w.num,
  title: "§" + w.num + " " + str(w.s.titolo), "aria-label": "§" + w.num + " " + str(w.s.titolo)}, "§" + w.num);
const rifs = ws => ws.map((w, i) => [i ? h("span", {class: "q-rif__fra", "aria-hidden": "true", text: ", "}) : null, rif(w)]);
const conteggio = n => h("span", {class: "c-conteggio", text: String(n)});
const paragrafiN = n => n === 1 ? "1 paragrafo" : n + " paragrafi";
const capitoliN = n => n === 1 ? "1 capitolo" : n + " capitoli";

/* i compiti di una lezione: le spunte restano su questo telefono (leggio-spunte), come nella 2.9.3 */
function compiti(l, pref = "q-c-"){
  const cs = arr(l.compiti);
  if (!cs.length) return h("p", {class: "t-nota", text: "Nessun compito per questa lezione."});
  return h("ul", {class: "q-compiti"}, cs.map((c, i) => {
    const id = pref + l._n + "-" + i, fatto = compitoFatto(l, i);
    const segni = [Number(c.metronomo) > 0 ? "metronomo " + Number(c.metronomo) : "", str(c.pagina) ? "p. " + str(c.pagina) : "", str(c.battute) ? "batt. " + str(c.battute) : ""].filter(Boolean).join(" · ");
    return h("li", {class: fatto ? "fatto" : null},
      h("input", {type: "checkbox", id, class: "q-spunta", "data-cap": l._n, "data-i": i, checked: fatto, disabled: !!c.fatto, "aria-describedby": segni ? id + "-s" : null}),
      h("label", {for: id}, h("span", {text: str(c.testo)}), segni ? h("span", {class: "t-nota", id: id + "-s", text: segni}) : null));
  }));
}
const quantiFatti = l => arr(l.compiti).filter((c, i) => compitoFatto(l, i)).length;
/* i compiti stanno nel capitolo della loro lezione, chiusi in fondo: si aprono quando servono */
const compitiScelti = new Map(); // capitolo → aperti o chiusi da te, per questa apertura dell'app
function compitiBox(l, pref){
  const n = arr(l.compiti).length; if (!n) return null;
  return h("details", {class: "c-dettaglio q-compiti-box", "data-cap": l._n, open: compitiScelti.has(l._n) ? compitiScelti.get(l._n) : false},
    h("summary", null, "Compiti", h("span", {class: "c-conteggio q-quanti", "data-cap": l._n, text: ` ${quantiFatti(l)} di ${n} fatti`})), compiti(l, pref));
}

/* ---------- il sommario (a sinistra da aperto; da chiuso la schermata «Quaderno») ---------- */
function corrente(){
  const v = V.vista === "sommario" && largo.matches ? daLeggere() : V.vista;
  const m = /^par-(\d+\.\d+)$/.exec(v), w = m ? paragrafo(m[1]) : null;
  const mc = /^cap-(\d+)$/.exec(v), mp = /^parte-(\d+)$/.exec(v);
  return { vista: v, par: w ? w.num : null, cap: w ? w.l._n : mc ? Number(mc[1]) : null, parte: mp ? Number(mp[1]) : w ? (parteDi(w.num) || {}).n : null };
}
function vistaIndice(el){
  const ls = lezioni(), u = ultima(), L = largo.matches, c = corrente(), perArg = ordine() === "argomenti";
  const d = dov().vista, ripresa = !L && d && esiste(d) && !capitoloNuovo() ? d : null, nuovo = capitoloNuovo();
  // la prossima lezione (stato.prossima_lezione, come nella 3.0.0), solo se non è già passata
  const pl = Q.info && toDate(Q.info.prossima_lezione) && str(Q.info.prossima_lezione).slice(0, 10) >= oggi() ? dGiorno(Q.info.prossima_lezione) : "";
  // da chiuso, quando non c'è un «Riprendi» (capitolo nuovo, o prima volta), il comando rosso apre l'ultima lezione;
  // altrimenti il suo titolo è il rimando
  const apriUltima = !!u && !L && !ripresa;
  // il sommario nell'ordine scelto, con il numero in colonna e la data in fondo alla riga; da aperto il numero di ciò che
  // stai leggendo sta nella cornice
  const sommario = perArg
    ? h("ol", {class: "voci q-toc"}, parti().map(p => voceNum("parte-" + p.n, romano(p.n), p.titolo, {corrente: L && c.parte === p.n, cornice: L && c.parte === p.n})))
    : h("ol", {class: "voci q-toc"}, ls.map(l => voceNum("cap-" + l._n, String(l._n), nomeCap(l), {dato: dCorta(l.data), corrente: L && c.cap === l._n, cornice: L && c.cap === l._n})));
  metti(el,
    // il frontespizio: il titolo piccolo, e accanto, in una riga, gli attrezzi per cercare e stampare
    h("div", {class: "q-testata"},
      titolo("Quaderno", `${capitoliN(ls.length)}, ${paragrafiN(paragrafi().length)}`, L ? "h2" : "h1"),
      h("section", {class: "q-strumenti", "aria-labelledby": "q-altro"},
        h("h2", {class: "sr", id: "q-altro"}, "Cercare e stampare"),
        h("p", {class: "q-strumenti__riga"},
          h("a", {href: "#indice", "data-act": "vai", "data-vista": "indice", "aria-current": c.vista === "indice" ? "page" : null}, "Indice"),
          (!SC.caricate() || SC.tavole().length) ? [h("span", {class: "q-strumenti__fra", "aria-hidden": "true", text: "·"}),
            h("a", {href: "#schemi", "data-act": "vai", "data-vista": "schemi", "aria-current": /^schema/.test(c.vista) ? "page" : null}, "Schemi")] : null,
          h("span", {class: "q-strumenti__fra", "aria-hidden": "true", text: "·"}),
          h("a", {href: "#stampa", "data-act": "vai", "data-vista": "stampa"}, "Stampa")))),
    // dov'eri: la frase dice dove (con il titolo intero), il comando resta corto e in una riga
    ripresa ? h("p", {class: "c-ripresa q-ripresa"}, "Eri qui: " + doveEriTesto(ripresa) + ".") : null,
    ripresa ? attacco(vaiA(ripresa, riprendiDa(ripresa), "primaria")) : null,
    // l'ultima lezione, come la cosa di adesso in Oggi: il numero nella cornice, il titolo grande, sotto la data e il comando
    u ? h("section", {class: "q-ultima", "aria-labelledby": "q-ultima"},
      h("p", {class: "q-ultima__n"}, prova(String(u._n))),
      h("div", {class: "q-ultima__corpo"},
        h("h2", {class: "q-ultima__titolo", id: "q-ultima"},
          apriUltima ? intere(nomeCap(u)) : h("a", {href: "#cap-" + u._n, "data-act": "vai", "data-vista": "cap-" + u._n}, intere(nomeCap(u)))),
        h("p", {class: "t-nota q-ultima__dato", text: (nuovo ? `Capitolo nuovo, da leggere · lezione del ${dLunga(u.data)}` : `Ultima lezione · ${dLunga(u.data)}`) + (pl ? ` · prossima ${pl}` : "")}),
        apriUltima ? attacco(vaiA("cap-" + u._n, "Apri il capitolo " + u._n, "primaria")) : null)) : null,
    // l'ordine di lettura: due parole, subito sopra la lista che cambia
    haManuale() ? segmenti("Ordine di lettura", [["lezioni", "Per lezione"], ["argomenti", "Per argomento"]].map(([k, t]) =>
      h("button", {type: "button", class: "segmento", "data-act": "ordine", "data-ordine": k, "aria-pressed": (k === "argomenti") === perArg ? "true" : "false"}, t)), {class: "segmenti q-ordine"}) : null,
    h("section", {class: "q-som", "aria-labelledby": "q-som"},
      h("h2", {class: "sr", id: "q-som"}, perArg ? "Parti" : "Capitoli", " ", conteggio(perArg ? parti().length : ls.length)), sommario,
      // la prefazione (percorso), dietro un tocco in fondo al sommario come nella 3.0.0; sulla carta apre la stampa intera
      Q.percorso && str(Q.percorso.md) ? h("details", {class: "c-dettaglio q-dett q-prefazione"}, h("summary", null, "Com'è fatto questo quaderno"), md(Q.percorso.md, {}, "q-cornice")) : null),
    // le domande e i compiti per il maestro stanno in «Per la lezione», nella pagina di Oggi
    h("nav", {class: "q-rimandi", "aria-label": "Rimandi"}, h("a", {class: "q-rimando", href: "./#lezione"}, "Per la lezione")),
    barra());
}
/* ---------- da aperto, accanto a un paragrafo: i paragrafi del suo capitolo (o della sua parte) ---------- */
function vistaAccanto(el, w){
  const perArg = ordine() === "argomenti", p = perArg ? parteDi(w.num) : null;
  const sez = p ? p.sez : paragrafi().filter(x => x.l === w.l);
  metti(el,
    ritorno(perArg ? "Parti" : "Capitoli", "sommario"),
    h("header", {class: "testa"},
      h("p", {class: "t-sopratitolo", text: p ? `Parte ${romano(p.n)} · ${paragrafiN(sez.length)}` : `Capitolo ${w.l._n} · ${dCorta(w.l.data)}`}),
      h("h2", {class: "t-titolo-3 q-titolo", text: p ? p.titolo : nomeCap(w.l)})),
    h("ol", {class: "voci q-toc"}, sez.map(x => voceNum("par-" + x.num, x.num, str(x.s.titolo), {corrente: x.num === w.num, cornice: x.num === w.num}))),
    barra());
}
/* «Riprendi dal §5.2»: il comando di dov'eri, corto; la frase sopra dice il resto. */
function riprendiDa(vista){
  let m = /^par-(\d+\.\d+)$/.exec(vista); if (m) return "Riprendi dal §" + m[1];
  m = /^cap-(\d+)$/.exec(vista); if (m) return "Riprendi dal capitolo " + m[1];
  m = /^parte-(\d+)$/.exec(vista); if (m) return "Riprendi dalla parte " + romano(Number(m[1]));
  return "Riprendi";
}
function doveEriTesto(vista){
  let m = /^cap-(\d+)$/.exec(vista); if (m){ const l = capitolo(Number(m[1])); return l ? "capitolo " + l._n + ", " + nomeCap(l) : vista; }
  m = /^parte-(\d+)$/.exec(vista); if (m){ const p = parti().find(x => x.n === Number(m[1])); return p ? "parte " + romano(p.n) + ", " + p.titolo : vista; }
  return etichetta(vista);
}
function etichetta(vista){
  let m = /^par-(\d+\.\d+)$/.exec(vista); if (m){ const w = paragrafo(m[1]); return w ? "§" + w.num + " " + str(w.s.titolo) : vista; }
  m = /^cap-(\d+)$/.exec(vista); if (m){ const l = capitolo(Number(m[1])); return l ? "capitolo " + l._n : vista; }
  m = /^parte-(\d+)$/.exec(vista); if (m){ const p = parti().find(x => x.n === Number(m[1])); return p ? "parte " + romano(p.n) : vista; }
  return vista;
}

/* ---------- un paragrafo ---------- */
/* Nei paragrafi lunghi le sezioni (A.1, A.2…) cominciano con un grassetto in testa a un capoverso: sullo schermo il grassetto
   diventa un titoletto, e sotto il titolo del paragrafo stanno i rimandi per andarci. Solo dove sono almeno due; la carta resta
   com'è (i blocchi della carta si fanno a parte). */
const SEZIONE = /^([A-Z]\.\d+)\s+(.+?)\.?$/;
function sezioniDi(nodi, num){
  const trovate = [];
  for (const n of nodi){
    if (!n || !n.classList || !n.classList.contains("q-md")) continue;
    for (const p of n.querySelectorAll(":scope > p")){
      const b = p.firstElementChild;
      if (!b || !/^(STRONG|B)$/.test(b.tagName) || p.firstChild !== b) continue;
      const m = SEZIONE.exec(b.textContent.trim()); if (m) trovate.push({p, b, n: m[1], t: m[2]});
    }
  }
  if (trovate.length < 2) return [];
  return trovate.map(({p, b, n, t}) => {
    const id = "q-sez-" + (num + "-" + n).replace(/\./g, "-");
    b.remove();
    if (p.firstChild && p.firstChild.nodeType === 3) p.firstChild.nodeValue = p.firstChild.nodeValue.replace(/^\s+/, "");
    p.before(h("h2", {class: "q-sottosez", id, tabindex: "-1"}, h("span", {class: "q-num", text: n}), " ", t));
    return {id, n, t};
  });
}
function vistaParagrafo(el, w){
  const perArg = ordine() === "argomenti", p = perArg ? parteDi(w.num) : null;
  const {prima, dopo} = vicini(w.num);
  const {nodi, usati} = blocchi(w, {});
  const sez = sezioniDi(nodi, w.num);
  const sch = SC.schemiDelParagrafo(w.num).filter(t => !usati.has(t));
  const qs = domandeAperte().filter(q => { const x = paragrafoDellaDomanda(q); return x && x.num === w.num; });
  metti(el,
    indietro(),
    // sopra il titolo dove sta il paragrafo; davanti al titolo il suo numero, nella cornice: è il paragrafo di adesso
    h("header", {class: "testa q-testa c-verdetto"},
      p ? dove("Parte " + romano(p.n), "dal capitolo " + w.l._n) : dove("Capitolo " + w.l._n, dLunga(w.l.data)),
      h("h1", {class: "t-titolo q-titolo q-titolo--par", id: "q-titolo", tabindex: "-1"}, h("span", {class: "q-n q-prova", text: w.num}), " ", h("span", {class: "q-titolo__t"}, intere(str(w.s.titolo))))),
    // le sezioni di un paragrafo lungo, come rimandi sotto il titolo
    sez.length ? h("nav", {class: "q-sottosezioni", "aria-label": "Sezioni del paragrafo"},
      h("ol", null, sez.map(x => h("li", null, h("a", {href: "#par-" + w.num, "data-act": "sezione", "data-sez": x.id}, h("span", {class: "q-num", text: x.n}), " ", x.t))))) : null,
    rigaRipresa("par-" + w.num),
    h("div", {class: "q-testo"}, nodi),
    // i punti da chiarire a lezione: una nota fra parentesi quadre, come le note del curatore
    qs.length ? h("aside", {class: "q-chiedere", "aria-label": "Da chiarire a lezione"}, qs.map(q => h("p", null, h("span", {class: "q-chiedere__et", text: "Da chiarire a lezione: "}), str(q.testo)))) : null,
    // in fondo ciò che si tocca: gli Schemi e le fonti, chiusi, uno sotto l'altro
    (sch.length || arr(w.s.verifiche).length) ? h("div", {class: "q-attrezzi"}, sch.length ? h("div", {class: "chiusi"}, sch.map(t => SC.riquadro(t))) : null, verifiche(w.s)) : null,
    // in fondo, dopo la lettura: che cosa viene dopo (il titolo), poi «indietro» a sinistra e «Avanti» a destra, come si legge
    h("nav", {class: "q-avanti", "aria-label": "Altri paragrafi"},
      dopo ? h("p", {class: "q-avanti__dopo"}, h("span", {class: "q-avanti__et", text: "Dopo: "}), "§" + dopo.num + " " + str(dopo.s.titolo))
        : h("p", {class: "q-avanti__dopo"}, h("span", {class: "q-avanti__et", text: "Fine del quaderno."})),
      h("div", {class: "q-avanti__riga"},
        prima ? vaiA("par-" + prima.num, "‹ §" + prima.num, "quieta", {class: "c-azione q-avanti__prima", "data-storia": "sostituisci", "aria-label": "Indietro: " + prima.num + " " + str(prima.s.titolo)}) : null,
        dopo ? vaiA("par-" + dopo.num, "Avanti ›", "primaria", {class: "c-azione q-avanti__via", "data-storia": "sostituisci", "aria-label": "Avanti: " + dopo.num + " " + str(dopo.s.titolo)})
          : vaiA("sommario", "Torna al sommario", "secondaria", {class: "c-azione q-avanti__via"}))));
  disegnaAbc(el);
}

/* ---------- un capitolo e una parte: l'apertura, con i suoi paragrafi ---------- */
function vistaCapitolo(el, l){
  const sez = paragrafi().filter(w => w.l === l), d = dov().vista, m = d ? /^par-(\d+\.\d+)$/.exec(d) : null;
  const qui = m && sez.some(w => w.num === m[1]) ? m[1] : null;
  const prima = capitolo(l._n - 1), dopo = capitolo(l._n + 1), schede = arr(l.riassunto);
  metti(el,
    indietro(),
    h("header", {class: "testa q-testa c-verdetto"}, dove("Capitolo " + l._n, "lezione del " + dLunga(l.data)),
      h("h1", {class: "t-titolo q-titolo", id: "q-titolo", tabindex: "-1"}, intere(nomeCap(l)))),
    rigaRipresa("cap-" + l._n),
    sez.length ? attacco(vaiA("par-" + (qui || sez[0].num), qui ? "Riprendi dal §" + qui : "Leggi dal §" + sez[0].num, "primaria")) : null,
    // si arriva qui per andare a un paragrafo: l'elenco subito, il paragrafo dove eri nella cornice
    sez.length ? h("section", {class: "q-blocco q-par", "aria-labelledby": "q-par"},
      h("h2", {class: "sr", id: "q-par"}, "Paragrafi", " ", conteggio(sez.length)),
      h("ol", {class: "voci q-toc"}, sez.map(w => voceNum("par-" + w.num, w.num, str(w.s.titolo), {corrente: w.num === qui, cornice: w.num === qui})))) : null,
    // dietro un tocco: l'introduzione, il riassunto, i compiti della lezione, le note
    h("div", {class: "q-dietro"},
      l.cornice ? h("details", {class: "c-dettaglio q-dett"}, h("summary", null, "Introduzione"), md(l.cornice, {}, "q-cornice")) : null,
      schede.length ? h("details", {class: "c-dettaglio q-dett"}, h("summary", null, "Riassunto", h("span", {class: "c-conteggio", text: " " + schede.length})),
        h("div", {class: "q-riass"}, h("div", {class: "q-schede"}, schede.map(r => h("section", {class: "q-scheda"}, h("h3", {text: str(r.titolo)}), md(r.md)))))) : null,
      compitiBox(l),
      (l.note || l.fonte) ? h("details", {class: "c-dettaglio q-dett"}, h("summary", null, "Note della lezione"),
        l.note ? md(l.note) : null,
        l.fonte ? [h("h3", {class: "q-dett__t", text: "Da dove viene il capitolo"}), md(l.fonte)] : null) : null),
    (prima || dopo) ? h("nav", {class: "comandi q-pagine", "aria-label": "Altri capitoli"},
      prima ? vaiA("cap-" + prima._n, "‹ Capitolo " + prima._n, "quieta", {"data-storia": "sostituisci"}) : null,
      dopo ? vaiA("cap-" + dopo._n, "Capitolo " + dopo._n + " ›", "quieta", {"data-storia": "sostituisci", "data-verso": "dopo"}) : null) : null);
}
function vistaParte(el, p){
  const ps = parti(), prima = ps.find(x => x.n === p.n - 1), dopo = ps.find(x => x.n === p.n + 1);
  const d = dov().vista, m = d ? /^par-(\d+\.\d+)$/.exec(d) : null, qui = m && p.sez.some(w => w.num === m[1]) ? m[1] : null;
  metti(el,
    indietro(),
    h("header", {class: "testa q-testa c-verdetto"}, dove("Parte " + romano(p.n), paragrafiN(p.sez.length)),
      h("h1", {class: "t-titolo q-titolo", id: "q-titolo", tabindex: "-1"}, intere(p.titolo))),
    rigaRipresa("parte-" + p.n),
    p.intro ? md(p.intro, {}, "q-cornice") : null,
    attacco(vaiA("par-" + (qui || p.sez[0].num), qui ? "Riprendi dal §" + qui : "Leggi dal §" + p.sez[0].num, "primaria")),
    // il numero dice già il capitolo da cui viene ogni paragrafo
    h("ol", {class: "voci q-toc"}, p.sez.map(w => voceNum("par-" + w.num, w.num, str(w.s.titolo), {corrente: w.num === qui, cornice: w.num === qui}))),
    (prima || dopo) ? h("nav", {class: "comandi q-pagine", "aria-label": "Altre parti"},
      prima ? vaiA("parte-" + prima.n, "‹ Parte " + romano(prima.n), "quieta", {"data-storia": "sostituisci"}) : null,
      dopo ? vaiA("parte-" + dopo.n, "Parte " + romano(dopo.n) + " ›", "quieta", {"data-storia": "sostituisci", "data-verso": "dopo"}) : null) : null);
}

/* ---------- indice analitico ---------- */
/* Sullo schermo: la fila delle lettere in cima; ogni voce in un capoverso, con la sua definizione e i rimandi come numeri.
   Sulla carta: com'era (la voce, l'area, la definizione e i rimandi col titolo). */
function vistaIndiceAnalitico(el, o = {}){
  const voci = Q.argomenti.slice().sort((a, b) => str(a.titolo).localeCompare(str(b.titolo), "it", {sensitivity: "base"}));
  const lettere = new Map();
  for (const a of voci){ const L = (str(a.titolo).normalize("NFD").replace(/[̀-ͯ]/g, "")[0] || "#").toUpperCase(); if (!lettere.has(L)) lettere.set(L, []); lettere.get(L).push(a); }
  if (o.carta) return h("div", {class: "q-analitico"}, [...lettere].map(([L, items]) => h("section", {class: "q-lettera"}, h("h2", {class: "t-titolo-3", text: L}),
    items.map(a => { const refs = paragrafiDellArgomento(a._id); return h("div", {class: "q-voce"},
      h("p", null, h("b", {text: str(a.titolo) || a._id}), a.area ? h("span", {class: "t-nota", text: " · " + str(a.area).toLowerCase()}) : null),
      a.definizione ? h("p", {class: "q-def", text: str(a.definizione)}) : null,
      refs.length ? h("p", {class: "q-refs"}, refs.map(r => h("span", {class: "q-ref-carta", text: "§" + r.num + " " + str(r.s.titolo)}))) : null); }))));
  const idL = L => "q-lettera-" + L.charCodeAt(0);
  const corpo = h("div", {class: "q-analitico"}, [...lettere].map(([L, items]) => h("section", {class: "q-lettera", "aria-labelledby": idL(L)},
    h("h2", {class: "q-lettera__t", id: idL(L), tabindex: "-1", text: L}),
    items.map(a => { const refs = paragrafiDellArgomento(a._id); return h("div", {class: "q-voce"},
      h("p", {class: "q-voce__capo"}, h("b", {class: "q-voce__t", text: str(a.titolo) || a._id}),
        a.definizione ? [" ", h("span", {class: "q-def", text: str(a.definizione)})] : null,
        refs.length ? [" ", h("span", {class: "q-rifs"}, rifs(refs))] : null)); }))));
  metti(el, indietro(), titolo("Indice analitico", `${voci.length} argomenti, dalla A alla Z.`),
    h("nav", {class: "q-lettere", "aria-label": "Lettere"}, [...lettere.keys()].map(L => h("a", {href: "#indice", "data-act": "lettera", "data-lettera": idL(L), "aria-label": "Lettera " + L}, L))),
    corpo);
}

/* ---------- gli Schemi: la raccolta e uno schema ---------- */
function vistaSchemi(el){
  if (!SC.caricate()){
    metti(el, indietro(), titolo("Gli Schemi", "Non si sono scaricati: serve la rete la prima volta, poi si aprono anche senza."),
      attacco(azione("Riprova", "riprova-schemi", "primaria")), h("p", {class: "t-nota", id: "schemi-esito", role: "status"}));
    return;
  }
  const gs = SC.gruppi().map(g => ({g, ts: SC.tavole().filter(t => t.gruppo === g.id)})).filter(x => x.ts.length);
  metti(el, indietro(), titolo("Gli Schemi", `${SC.tavole().length} schemi da toccare e ascoltare.`),
    gs.map(({g, ts}) => h("section", {class: "c-gruppo q-gruppo", "aria-labelledby": "q-g-" + g.id}, h("h2", {class: "c-gruppo__titolo", id: "q-g-" + g.id}, g.titolo, " ", conteggio(ts.length)),
      h("ul", {class: "voci"}, ts.map(t => voceLista("schema-" + t.id, t.titolo, t.serve))))));
}
function vistaSchema(el, t){
  const T = SC.inOrdine(), i = T.indexOf(t), prima = T[i - 1], dopo = T[i + 1];
  const pars = SC.paragrafiDi(t).map(paragrafo).filter(Boolean).sort((a, b) => a.l._n - b.l._n || a.num.localeCompare(b.num, "it", {numeric: true}));
  metti(el, indietro(), titolo(t.titolo, t.serve),
    // lo schema da solo: «Ascolta» subito sotto il disegno; la riga che ripete il disegno resta al lettore di schermo
    SC.inFigura(t, undefined, {vista: true}),
    // i paragrafi dove lo schema sta: i numeri, come nell'indice analitico
    pars.length ? h("p", {class: "q-nel"}, h("span", {class: "q-nel__et", text: "Nel quaderno: "}), rifs(pars)) : null,
    h("nav", {class: "comandi q-pagine", "aria-label": "Altri schemi"},
      vaiA("schemi", "‹ Tutti gli schemi", "quieta"),
      dopo ? vaiA("schema-" + dopo.id, "Schema dopo ›", "quieta", {"data-storia": "sostituisci", "data-verso": "dopo", "aria-label": "Schema dopo: " + dopo.titolo})
        : prima ? vaiA("schema-" + prima.id, "‹ Schema prima", "quieta", {"data-storia": "sostituisci", "aria-label": "Schema prima: " + prima.titolo}) : null));
}

/* ---------- la stampa: per capitoli, in bianco e nero ---------- */
function corpoCapitolo(l){
  const out = [h("header", {class: "q-c-testa"},
    h("p", {class: "q-c-corsa"}, h("span", {text: "Capitolo " + l._n}), h("span", {text: dLunga(l.data)})),
    h("h2", {class: "q-c-titolo", text: nomeCap(l)}),
    l.cornice ? md(l.cornice, {carta: true}, "q-cornice") : null)];
  if (arr(l.riassunto).length) out.push(h("section", {class: "q-riassunto"}, h("p", {class: "q-etichetta", text: "Riassunto"}),
    h("div", {class: "q-schede"}, arr(l.riassunto).map(r => h("section", {class: "q-scheda"}, h("h4", {text: str(r.titolo)}), md(r.md, {carta: true}))))));
  for (const w of paragrafi().filter(x => x.l === l)) out.push(h("section", {class: "q-sez"}, h("h3", {class: "q-sez__titolo"}, h("span", {class: "q-num", text: w.num}), " " + str(w.s.titolo)), blocchi(w, {carta: true}).nodi));
  return out;
}
/* Le scelte si vedono tutte: le tre di sempre, e gli altri capitoli dietro un tocco. Una casella quadrata, piena se è scelta. */
const sceltaCosa = (k, testo) => h("button", {type: "button", class: "c-filtro q-cosa__voce", "data-act": "cosa", "data-cosa": k, "aria-pressed": V.stampa === k ? "true" : "false"}, testo);
function vistaStampa(el, dx){
  const ls = lezioni(), agg = Q.info && toDate(Q.info.aggiornato) ? "aggiornato al " + dLunga(Q.info.aggiornato) : "", u = ls[ls.length - 1];
  // di norma il capitolo dell'ultima lezione: dopo una lezione si stampa quello (il quaderno intero si stampa una volta)
  if (!/^(tutto|agg|cap-\d+)$/.test(V.stampa) || (V.stampa.startsWith("cap-") && !capitolo(Number(V.stampa.slice(4))))) V.stampa = u ? "cap-" + u._n : "tutto";
  const cosa = V.stampa, piedi = [];
  const foglio = (nome, piede, ...kids) => { if (piede) piedi.push([nome, piede]); return h("div", {class: "q-foglio", style: "page:" + nome}, ...kids); };
  const altri = ls.slice(0, -1);
  const scelte = h("div", {class: "q-cosa", role: "group", "aria-label": "Che cosa stampare"},
    u ? sceltaCosa("cap-" + u._n, "Capitolo " + u._n + ", l'ultima lezione") : null,
    sceltaCosa("agg", "Sommario e indice aggiornati"),
    sceltaCosa("tutto", "Tutto il quaderno"),
    altri.length ? h("details", {class: "c-dettaglio q-altri", open: altri.some(l => cosa === "cap-" + l._n)},
      h("summary", null, "Un altro capitolo"),
      h("div", {class: "q-altri__voci"}, altri.map(l => sceltaCosa("cap-" + l._n, "Capitolo " + l._n + ", " + dCorta(l.data))))) : null);
  const sommario = () => foglio("somm", "Sommario · " + agg, h("section", {class: "q-somm"},
    h("header", {class: "q-c-testa"}, h("h2", {class: "q-c-titolo", text: "Sommario"}), agg ? h("p", {class: "q-agg", text: `Capitoli 1–${ls.length} · ${agg}`}) : null),
    h("ol", null, ls.map(l => h("li", {class: "q-somm__cap"}, h("p", {class: "q-somm__t"}, h("span", {class: "q-num", text: String(l._n)}), " " + nomeCap(l)),
      h("ul", null, arr(l.sezioni).map(s => h("li", null, h("span", {class: "q-num", text: str(s.num)}), " " + str(s.titolo)))))))));
  const indice = () => foglio("ind", "Indice analitico · " + agg, h("section", {class: "q-ind"},
    h("header", {class: "q-c-testa"}, h("h2", {class: "q-c-titolo", text: "Indice analitico"}), h("p", {class: "q-agg", text: "Gli argomenti in ordine alfabetico, con i paragrafi in cui compaiono." + (agg ? " " + agg[0].toUpperCase() + agg.slice(1) + "." : "")})),
    vistaIndiceAnalitico(null, {carta: true})));
  const cap = l => foglio("cap" + l._n, "Capitolo " + l._n + " · " + nomeCap(l), ...corpoCapitolo(l));
  const carta = h("div", {class: "q-carta"});
  if (cosa === "tutto"){
    carta.append(h("section", {class: "q-copertina", style: "page:copertina"}, h("h1", {class: "q-copertina__t", text: "Quaderno di pianoforte"}), h("p", {class: "q-copertina__s", text: "Manuale costruito lezione dopo lezione"})));
    if (Q.percorso && str(Q.percorso.md)) carta.append(foglio("pref", "Prefazione", h("header", {class: "q-c-testa"}, h("h2", {class: "q-c-titolo", text: str(Q.percorso.titolo) || "Prefazione"})), md(Q.percorso.md, {carta: true}, "q-cornice")));
    carta.append(sommario()); ls.forEach(l => carta.append(cap(l))); carta.append(indice());
  } else if (cosa === "agg") carta.append(sommario(), indice());
  else carta.append(cap(capitolo(Number(cosa.slice(4)))));
  const cssStr = x => '"' + str(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ") + '"';
  $("#q-pagine").textContent = piedi.map(([n, p]) => `@page ${n}{@bottom-left{content:${cssStr(p)};font:8.5pt "B Literata Carta",Georgia,serif;color:#555;vertical-align:middle}}`).join("\n");
  // il numero dei fogli si scrive quando l'anteprima li ha contati
  const conto = h("span", {class: "q-fogli t-nota", role: "status"});
  const comandi =
    h("div", {class: "q-stampa-barra"},
      ritorno("Quaderno", "sommario"),
      titolo("Stampa", "In bianco e nero, su fogli A4."),
      scelte,
      attacco(azione("Stampa", "stampa-ora", "primaria"), conto));
  // l'anteprima è la carta in piccolo: un'immagine dei fogli (il testo, per il lettore di schermo, è nell'app)
  const vista = h("div", {class: "q-anteprima", role: "img", "aria-label": "Anteprima dei fogli da stampare"}, carta);
  const fuori = h("details", {class: "c-dettaglio q-fuori"}, h("summary", null, "Che cosa resta fuori dalla carta"),
    h("p", {text: "Fonti e verifiche, compiti, punti da chiarire e Schemi da toccare: restano nell'app."}));
  if (dx){ metti(el, comandi); metti(dx, vista, fuori); } else metti(el, comandi, vista, fuori);
  // la notazione si disegna subito, prima che la pagina impagini l'anteprima: disegnata dopo, sulla carta già rimpicciolita,
  // Chrome non la stampa più (provato sui PDF), anche se poi si ridisegna
  anteprima(vista, carta, conto, disegnaAbc(carta, true));
  // i caratteri della carta si caricano prima della stampa: senza, il primo foglio uscirebbe con un altro carattere
  if (document.fonts && document.fonts.load) ["400", "700"].forEach(p => { document.fonts.load(`${p} 1em "B Literata Carta"`); document.fonts.load(`italic ${p} 1em "B Literata Carta"`); });
}
/* L'anteprima: la carta con le regole della stampa, dove ogni pagina A4 è una colonna larga quanto la riga del foglio
   (176 mm) e i margini (17 + 17 mm) fanno lo spazio fra una colonna e l'altra; così i fogli stanno uno accanto all'altro
   e si contano. Si conta quando caratteri e notazione sono pronti; poi la carta si rimpicciolisce per stare nello schermo. */
const MM = 96 / 25.4, FOGLIO = 210 * MM, RIGA = 176 * MM, FRA = 34 * MM, MARGINE = 17 * MM;
let contate = 0;
async function anteprima(box, carta, conto, notazione){
  const mia = ++contate;
  carta.style.removeProperty("--fogli");
  scalaAnteprima(box);
  try { await Promise.all(["400", "700"].flatMap(p => [document.fonts.load(`${p} 1em "B Literata Carta"`), document.fonts.load(`italic ${p} 1em "B Literata Carta"`)])); await document.fonts.ready; } catch(e){}
  try { await notazione; } catch(e){}
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (mia !== contate || !carta.isConnected) return;
  const n = Math.max(1, Math.round((carta.scrollWidth - 2 * MARGINE + FRA) / (RIGA + FRA)));
  carta.style.setProperty("--fogli", String(n));
  conto.dataset.fogli = String(n);
  conto.textContent = n === 1 ? "1 pagina" : n + " pagine";
  scalaAnteprima(box);
}
/* la scala: un foglio e un pezzo del foglio dopo, che dice che ce ne sono altri; mai più di metà della misura vera */
function scalaAnteprima(box){
  const w = box.clientWidth; if (!w) return;
  box.style.setProperty("--z", String(Math.max(.28, Math.min(.56, (w - 56) / FOGLIO)).toFixed(3)));
}
async function stampaOra(){
  try { if (document.fonts){ await Promise.all(["400", "700"].flatMap(p => [document.fonts.load(`${p} 1em "B Literata Carta"`), document.fonts.load(`italic ${p} 1em "B Literata Carta"`)])); await document.fonts.ready; } } catch(e){}
  await disegnaAbc($(".q-carta"), true);
  setTimeout(() => window.print(), 120);
}

/* ---------- stati del quaderno chiuso ---------- */
/* Una porta: il titolo, una riga, la chiave e «Apri il quaderno». In cima il ritorno alla Home, perché da qui non si va altrove. */
function vistaChiusa(el){
  const s = Q.stato, torna = h("div", {class: "cima"}, h("a", {class: "c-azione indietro", "data-peso": "secondaria", href: "./#home"}, "Home"));
  const testa = (t, riga, id) => h("header", {class: "testa c-verdetto q-porta"},
    h("h1", {class: "t-titolo q-titolo", id: "q-titolo", tabindex: "-1", text: t}), riga ? h("p", {class: "q-porta__riga", id: id || null, text: riga}) : null);
  if (s === "chiave" || s === "errata"){
    metti(el, torna,
      testa(s === "errata" ? "Questa chiave non apre il quaderno" : "Il quaderno è chiuso a chiave"),
      h("div", {class: "q-chiave"},
        h("label", {class: "q-chiave__et", for: "q-chiave", text: "Incolla il link del quaderno, o la sola chiave: basta una volta."}),
        h("input", {type: "password", id: "q-chiave", class: "c-cerca", autocomplete: "off", autocapitalize: "off", spellcheck: "false"})),
      attacco(azione("Apri il quaderno", "apri-chiave", "primaria")));
    return;
  }
  if (s === "rete"){
    metti(el, torna, testa("Il quaderno non si è scaricato", "Serve la rete la prima volta; poi si apre anche senza."),
      attacco(azione("Riprova", "riprova", "primaria")));
    return;
  }
  // mentre si apre, il titolo non porta l'id dei titoli di vista: #q-titolo c'è solo a schermata ferma, come nella 3.0.0
  // (il fuoco e il collaudo aspettano quello)
  metti(el, torna, h("header", {class: "testa c-verdetto q-porta"}, h("h1", {class: "t-titolo q-titolo", text: "Apro il quaderno…"})));
}

/* ---------- disegno ---------- */
/* Dopo ogni disegno le tabelle larghe si rimisurano (scorrono di lato, prima colonna ferma): anche quando cambia solo l'ordine
   di lettura o arrivano gli Schemi, senza passare da vai(). */
function render(){ disegna(); requestAnimationFrame(() => tabelleLarghe(document)); }
function disegna(){
  const sx = SX(), dx = DX(), L = largo.matches;
  document.body.dataset.vista = V.vista === "stampa" ? "stampa" : "quaderno";
  if (Q.stato !== "ready"){ sx.dataset.lato = "chiuso"; vistaChiusa(sx); metti(dx); document.title = "Quaderno · Leggio del piano"; return; }
  const v = V.vista;
  if (v === "stampa"){ sx.dataset.lato = "stampa"; if (L) vistaStampa(sx, dx); else { vistaStampa(sx); metti(dx); } document.title = "Quaderno di pianoforte"; return; }
  if (v === "sommario" && !L){ vistaIndice(sx); metti(dx); document.title = "Quaderno · Leggio del piano"; return; }
  const lettura = L ? dx : sx, mp = /^par-(\d+\.\d+)$/.exec(v), wp = mp ? paragrafo(mp[1]) : null;
  if (L){
    // se a sinistra cambia che cosa c'è (il sommario o i paragrafi di un capitolo), si riparte dall'alto
    const lato = wp ? (ordine() === "argomenti" ? "parte-" + ((parteDi(wp.num) || {}).n || 0) : "cap-" + wp.l._n) : "indice", cambia = sx.dataset.lato !== lato;
    sx.dataset.lato = lato;
    if (wp) vistaAccanto(sx, wp); else vistaIndice(sx);
    if (cambia) sx.scrollTop = 0;
  } else { sx.dataset.lato = ""; metti(dx); }
  disegnaLettura(lettura, v === "sommario" ? daLeggere() : v);
}
function disegnaLettura(el, v){
  let m;
  if ((m = /^par-(\d+\.\d+)$/.exec(v))){ const w = paragrafo(m[1]); if (w){ vistaParagrafo(el, w); document.title = "§" + w.num + " " + str(w.s.titolo) + " · Quaderno"; return; } }
  if ((m = /^cap-(\d+)$/.exec(v))){ const l = capitolo(Number(m[1])); if (l){ vistaCapitolo(el, l); document.title = "Capitolo " + l._n + " · Quaderno"; return; } }
  if ((m = /^parte-(\d+)$/.exec(v))){ const p = parti().find(x => x.n === Number(m[1])); if (p){ vistaParte(el, p); document.title = "Parte " + romano(p.n) + " · Quaderno"; return; } }
  if (v === "indice"){ vistaIndiceAnalitico(el); document.title = "Indice analitico · Quaderno"; return; }
  if (v === "schemi"){ vistaSchemi(el); document.title = "Gli Schemi · Quaderno"; return; }
  if ((m = /^schema-(.+)$/.exec(v))){ const t = SC.tavola(m[1]); if (t){ vistaSchema(el, t); document.title = t.titolo + " · Schemi"; return; } }
  const u = ultima();
  if (u) vistaCapitolo(el, u); else metti(el, h("header", {class: "testa"}, h("h1", {class: "t-titolo", text: "Il primo capitolo arriva con la prossima lezione"})));
}

/* ---------- comandi ---------- */
// portare in vista un punto della pagina (una sezione del paragrafo, una lettera dell'indice) senza cambiare l'indirizzo
function vaiAlPunto(id){
  const e = document.getElementById(id); if (!e) return;
  e.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  try { e.focus({preventScroll: true}); } catch(x){}
}
document.addEventListener("click", ev => {
  const t = ev.target.closest("[data-act]"); if (!t) return;
  const act = t.dataset.act;
  if (act === "vai"){ ev.preventDefault(); vai(t.dataset.vista, {storia: t.dataset.storia || "aggiungi"}); annuncia(t.textContent.trim()); }
  else if (act === "sezione"){ ev.preventDefault(); vaiAlPunto(t.dataset.sez); }
  else if (act === "lettera"){ ev.preventDefault(); vaiAlPunto(t.dataset.lettera); }
  else if (act === "ordine"){
    const o = t.dataset.ordine; if (o === ordine()) return;
    scegliOrdine(o); render(); annuncia(o === "argomenti" ? "Ordine per argomento" : "Ordine per lezione");
  }
  else if (act === "cosa"){ if (t.dataset.cosa === V.stampa) return; V.stampa = t.dataset.cosa; render(); const b = $(`[data-act=cosa][data-cosa="${V.stampa}"]`); if (b) b.focus({preventScroll: true}); }
  else if (act === "stampa-ora") stampaOra();
  else if (act === "apri-chiave"){ const i = $("#q-chiave"), k = chiaveDaTesto(i ? i.value : ""); // incollato il link intero: basta la chiave
    if (k){ Q.stato = "loading"; render(); avvia(k); } else if (i) i.focus(); }
  else if (act === "riprova"){ Q.stato = "loading"; render(); avvia(); }
  else if (act === "riprova-schemi"){
    const esito = $("#schemi-esito"); t.disabled = true; t.textContent = "Riprovo…"; if (esito) esito.textContent = "";
    riprovaSchemi().then(ok => { if (ok || !t.isConnected) return; t.disabled = false; t.textContent = "Riprova"; if (esito) esito.textContent = "Ancora niente: manca la rete."; });
  }
});
// i compiti chiusi o riaperti a mano restano così finché l'app resta aperta
document.addEventListener("click", ev => {
  const su = ev.target.closest(".q-compiti-box > summary"); if (!su) return;
  const box = su.parentElement;
  setTimeout(() => { compitiScelti.set(Number(box.dataset.cap), box.open); $$(`.q-compiti-box[data-cap="${box.dataset.cap}"]`).forEach(x => { if (x !== box) x.open = box.open; }); }, 0);
});
document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target && ev.target.id === "q-chiave"){ ev.preventDefault(); $("[data-act='apri-chiave']")?.click(); } });
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.matches("input.q-spunta")){
    const l = capitolo(Number(t.dataset.cap)), i = Number(t.dataset.i);
    if (!l) return;
    if (!cambiaSpunta(l, i)){ t.checked = !t.checked; annuncia("Questa spunta non si salva su questo telefono"); return; }
    const fatto = compitoFatto(l, i);
    $$(`input.q-spunta[data-cap="${l._n}"][data-i="${i}"]`).forEach(x => { x.checked = fatto; x.closest("li")?.classList.toggle("fatto", fatto); });
    $$(`.q-quanti[data-cap="${l._n}"]`).forEach(x => { x.textContent = ` ${quantiFatti(l)} di ${arr(l.compiti).length} fatti`; });
    annuncia(fatto ? "Fatto" : "Da fare");
  }
});
// la notazione segue il tema, quello del telefono e quello scelto a mano (tema.js lo dice con «leggio-tema»);
// sulla carta è nera anche col telefono in scuro
const cambiaInchiostro = () => { SC.allineaInchiostro(); if (V.vista !== "stampa") disegnaAbc(document); };
try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", cambiaInchiostro); } catch(e){}
document.addEventListener("leggio-tema", cambiaInchiostro);
window.addEventListener("beforeprint", () => disegnaAbc(document, true));
window.addEventListener("afterprint", () => { if (V.vista !== "stampa") disegnaAbc(document); });
window.addEventListener("hashchange", () => { if (/chiave=/.test(location.hash)){ Q.stato = "loading"; render(); avvia(); } });
window.addEventListener("online", () => { if (Q.stato === "rete"){ Q.stato = "loading"; render(); avvia(); } else if (Q.stato === "ready") riprovaSchemi(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Q.stato === "ready") riprovaSchemi(); });

/* ---------- apertura ---------- */
async function avvia(scritta){
  const H = location.hash.slice(1);
  const chiesta = VISTA_RE.test(H) ? H : /chiave=/.test(H) ? "sommario" : null;
  await apri(scritta);
  if (Q.stato !== "ready"){ render(); const i = $("#q-chiave"); if (i) i.focus(); return; }
  try { await SC.carica(); } catch(e){ /* senza le tavole il quaderno si legge lo stesso */ }
  // senza un indirizzo preciso: il paragrafo dove eri (da aperto con i paragrafi del suo capitolo accanto);
  // da chiuso, se c'è un capitolo nuovo, il sommario con quello in cima
  let v = chiesta || daLeggere();
  if (!largo.matches && !chiesta && capitoloNuovo()) v = "sommario";
  if (!esiste(v) && !(/^schema-/.test(v) && !SC.caricate())) v = "sommario";
  const d = dov();
  if (!chiesta && d.vista && esiste(d.vista) && !capitoloNuovo()) ripresa = {vista: d.vista, visto: d.visto};
  vai(v, {storia: "sostituisci", fuoco: false, ripresa: true});
}
document.documentElement.dataset.versione = VERSIONE;
render();
avvia();
if ("serviceWorker" in navigator && (/\.github\.io$/.test(location.hostname) || ["localhost", "127.0.0.1"].includes(location.hostname))){
  // il secondo è quello della radice: tiene per l'uso senza rete le tre pagine dei vecchi indirizzi, che portano qui (../sw.js)
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); navigator.serviceWorker.register("../sw.js").catch(() => {}); });
}
