/* compiti.js — la parte «Compiti»: ciò che ha dato il maestro, ognuno con a che punto è; le domande da fargli; il messaggio; il
   diario con «Copia per Claude». Per chi segue il percorso la stessa parte si chiama «Tappa» e ha gli esercizi della tappa. */
import { st } from "./stato.js";
import { $, h, metti, azione, testata, scheda, voce, elenco, dettaglio, pallini, porta, conta, minuti, maiuscola } from "./dom.js";
import { minutiDi, sessioniDaCopiare } from "./dati.js";
import { durata, frasi } from "./blocco.js";
import { figura } from "./figure.js";
import { nome, curva, compiti, ogniGiorno, aChePunto, riesce, punto, voce as voceDi, tappaFatta } from "./piano.js";
import { inZero, inPercorso, conQuaderno, conLezioni, tappe, tappaN, tappaDiAdesso } from "./percorso.js";
import { dellaLezioneOggi, mai } from "./piano.js";
import { T as TAPPE_ZERO, idee, nomeIdea, nomeTon, tonScelta, paroleDi } from "./zero.js";
import { RITMI } from "./armonia.js";
import { paroleEl } from "./blocco.js";
import { paroleTappa } from "./spiega.js";
import { PIENO } from "./regola.js";
import { domande, aperteDomande, risolta } from "./casa.js";

/* Un compito: il nome, a che punto è a parole, e i giorni andati bene. Si tocca per aprirlo e suonarlo da solo. */
const riga = c => c.b.guidato && c.e.bene ? voce({titolo: nome(c.b), breve: "Ti riesce", meta: durata(c.b)}, {"data-act": "compito", "data-id": c.e.id, "data-chiave": c.e.id}) : voce({titolo: nome(c.b), breve: maiuscola(aChePunto(c.e)) + (c.v.attuale ? "" : `, dalla ${c.v.da}`), meta: c.b.guidato ? durata(c.b) : pallini(Math.min(c.e.bene, PIENO), PIENO)},
  {"data-act": "compito", "data-id": c.e.id, "data-chiave": c.e.id});
const rigaGiorno = v => voce({titolo: nome(v.b), breve: v.tipo === "scala" ? "Ogni giorno un’altra tonalità" : "Per scaldare le mani", meta: durata(v.b)}, {"data-act": "compito", "data-id": v.id, "data-chiave": v.id});

/* ---------- Le domande per il maestro ----------
   Una domanda ha un tema (ciò che sta prima dei due punti) e le sue domande. La spunta resta sul telefono: qui valgono anche
   quelle messe nell'app in uso. Quelle che si sono chiuse senza di lui non si chiedono più: stanno sotto, con la risposta. */
function domandaEl(v){
  const m = /^([^:?]{2,80}):\s+(.+)$/s.exec(v.t), D = frasi(m ? m[2] : v.t), tema = m ? m[1] : D.shift(), id = "dom-" + v.n;
  return h("li", {class: "domanda", "data-chiave": id}, h("input", {type: "checkbox", id, "data-act": "domanda", "data-k": v.t, checked: v.chiarita || null, "aria-describedby": D.length ? id + "-d" : null}),
    h("label", {for: id}, h("b", null, curva(tema))), D.length ? h("p", {id: id + "-d"}, D.map(x => maiuscola(curva(x))).join(" ")) : null);
}
function rispostaEl(v){
  const m = /^([^:?]{2,80}):\s+(.+)$/s.exec(v.t), r = v.risposta;
  return h("li", {class: "risolta"}, h("p", {class: "risolta__chiesto"}, h("b", null, curva(m ? m[1] : v.t)), m ? h("span", {class: "t-nota"}, maiuscola(curva(m[2]))) : null), h("p", {class: "t-corpo"}, r.testo), h("p", {class: "t-nota"}, `Fonti: ${r.fonte}.`));
}
function schedaDomande(){
  const G = domande(), n = aperteDomande().length; if (!G.length) return scheda("Da chiedere al maestro", h("p", {class: "t-corpo"}, "Nessuna domanda da questa lezione."));
  const tutte = G.flatMap(g => g.voci), S = tutte.filter(risolta), [prime, ...altre] = G.map(g => ({...g, voci: g.voci.filter(v => !risolta(v))})).filter(g => g.voci.length).map((g, i, A) => S.length ? (i ? null : {...g, voci: A.flatMap(x => x.voci)}) : g).filter(Boolean);
  const chiuse = nome => dettaglio([h("span", null, nome), h("span", {class: "valore"}, String(S.length))], null, h("ul", {class: "risolte", role: "list"}, S.map(rispostaEl)));
  if (!prime) return scheda("Domande e risposte", h("p", {class: "t-nota"}, "Le domande dell’ultima lezione, risolte con le fonti."), chiuse("Le risposte"));
  return scheda("Da chiedere al maestro",
    h("p", {class: "t-nota", id: "domande-conto", tabindex: "-1"}, quante(n)),
    h("ul", {class: "domande", role: "list"}, prime.voci.map(domandaEl)),
    altre.map(g => dettaglio([h("span", null, curva(g.titolo || "Altre domande")), h("span", {class: "valore"}, String(g.voci.length))], null, h("ul", {class: "domande", role: "list"}, g.voci.map(domandaEl)))),
    S.length ? chiuse("Già risolte") : null,
    azione("Copia le domande", "copia-domande", "secondaria", {hidden: !n}));
}
const quante = n => n ? `${conta(n, "domanda aperta", "domande aperte")}. Spunta quelle chiarite.` : "Tutte chiarite.";
/* Dopo una spunta cambia solo il conto: la spunta si disegna da sé, il resto sta fermo. */
export function contaDomande(){ const n = aperteDomande().length; $("#domande-conto").textContent = quante(n); $("#compiti [data-act=copia-domande]").hidden = !n; }
export const testoDomande = () => `Domande per la lezione:\n${aperteDomande().map((v, i) => `${i + 1}. ${v.t}`).join("\n")}`;

/* ---------- Il messaggio per il maestro: pronto quando i compiti di «valuta» sono andati bene l'ultima volta ---------- */
function schedaMessaggio(){
  const P = st.PLAN, V = P.valuta || []; if (!P.messaggio) return null;
  const bene = V.filter(v => (punto(v.id) || {}).esito === "bene"), pronto = V.length > 0 && bene.length === V.length;
  return scheda("Il messaggio per il maestro",
    pronto ? [h("p", {class: "t-corpo"}, `«${curva(P.messaggio)}»`), azione("Copia il messaggio", "copia-messaggio")]
      : h("p", {class: "t-corpo"}, `È pronto quando ${V.length === 1 ? "va bene questo compito" : `vanno bene questi ${V.length} compiti`}: ${V.map(v => { const x = voceDi(v.id); return x ? nome(x.b) : curva(v.nome); }).join("; ")}. Adesso ${bene.length} su ${V.length}.`));
}

/* ---------- Il diario ---------- */
function schedaDiario(){
  const D = st.DIARIO || [], n = sessioniDaCopiare();
  const quando = d => { try { return maiuscola(new Date(d.data).toLocaleString("it-IT", {weekday: "long", day: "numeric", month: "long"})); } catch(e){ return d.giorno || ""; } };
  const uno = d => { const nb = (d.blocchi_fatti || []).length + (d.libero || []).length; return h("li", {class: "c-voce"}, h("span", {class: "c-voce__titolo"}, quando(d)), h("span", {class: "c-voce__breve"}, `${conta(nb, "esercizio", "esercizi")}${d.nota ? `. ${d.nota}` : ""}`), h("span", {class: "c-voce__meta"}, minuti(minutiDi(d)))); };
  if (!D.length) return scheda("Diario", h("p", {class: "t-corpo"}, "Ancora niente: si scrive da solo quando suoni."));
  const mio = conLezioni();                                   // «Copia per Claude» serve a chi prepara le sedute da una lezione
  return scheda("Diario", !mio ? null : h("p", {class: "t-nota"}, n ? `${conta(n, "seduta", "sedute")} da copiare per Claude` : "Già tutto copiato per Claude"), elenco(D.slice(0, 3).map(uno)),
    D.length > 3 ? dettaglio(`Altre ${Math.min(D.length, 10) - 3}`, null, elenco(D.slice(3, 10).map(uno))) : null,
    !mio ? null : azione("Copia per Claude", "perclaude"), !mio ? null : h("p", {class: "t-nota copia-testo", id: "copia-testo", hidden: true}));
}

export function vistaCompiti(el){
  if (!st.PLAN){ metti(el, testata(inPercorso() ? "Tappa" : "Compiti", "Arrivano con la rete")); return; }
  if (inPercorso()){ vistaTappaDiAdesso(el); return; }
  const C = compiti(), da = C.filter(c => !riesce(c.e)).length, G = ogniGiorno();
  metti(el, testata("Compiti", C.length ? (da ? `${da} ancora da finire su ${C.length}` : `Finiti tutti e ${C.length}`) : "Nessun compito da questa lezione"),
    aperteDomande().length ? h("p", {class: "alle-domande"}, azione(conta(aperteDomande().length, "domanda per il maestro", "domande per il maestro"), "alle-domande", "quieta")) : null,
    h("div", {class: "c-colonne"},
      h("div", {class: "pila"}, C.length ? scheda("Da suonare", h("p", {class: "t-nota"}, `Con ${PIENO} giorni andati bene, ti riesce.`), elenco(C.map(riga))) : null,
        G.length ? scheda("Ogni giorno", elenco(G.map(rigaGiorno))) : null),
      h("div", {class: "pila"}, schedaDomande(), schedaMessaggio(), schedaDiario())));
}
/* «Da zero», accanto alla tappa: la tonalità, le parole nuove, le idee tenute, e la lista del maestro. */
function perZero(n){
  const I = idee(), L = dellaLezioneOggi().filter(v => v.tipo === "compito"), da = L.filter(mai).length, D = aperteDomande().length, altre = TAPPE_ZERO.filter(t => t.n !== n && t.parole).flatMap(paroleDi), P = paroleEl({parole: paroleDi(TAPPE_ZERO[n - 1])});
  return [scheda("La tua tonalità", h("p", {class: "t-corpo"}, tonScelta() ? `Canti in ${nomeTon()} maggiore.` : "La scegli la prima volta che suoni."), azione(tonScelta() ? "Cambia" : "Scegli", "compito", "secondaria", {"data-id": "zero-ton"})),
    scheda("Le parole", P, altre.length ? dettaglio(P ? "Le parole delle altre tappe" : "Tutte le parole del percorso", null, paroleEl({parole: altre})) : null, conQuaderno() ? h("p", {class: "t-nota"}, "Le altre parole della musica stanno nel ", h("a", {href: "quaderno.html#indice"}, "glossario del Quaderno"), ".") : null),
    scheda("Le tue idee", I.length ? h("p", {class: "t-nota"}, `Seguono la tua tonalità, adesso ${nomeTon()} maggiore.`) : null, I.length ? elenco(I.slice(0, 6).map((x, k) => voce({titolo: nomeIdea(x), breve: RITMI[x.ritmo].nome}, {"data-act": "idea-apri", "data-i": k, "data-chiave": "idea-" + k}))) : h("p", {class: "t-corpo"}, "Ancora nessuna. Nascono alla fine di ogni seduta, con «Inventa».")),
    L.length ? scheda("Per la lezione", h("p", {class: "t-corpo"}, da ? `${conta(L.length, "compito", "compiti")} del maestro, ${da === 1 ? "1 mai suonato" : `${da} mai suonati`}.` : "Hai suonato tutti i compiti del maestro."), D ? h("p", {class: "t-corpo"}, `${conta(D, "domanda", "domande")} da fargli: le trovi in «Col maestro», alla voce Compiti.`) : null, dettaglio("La lista", null, elenco(L.map(v => voce({titolo: nome(v.b), breve: mai(v) ? "Mai suonato" : maiuscola(aChePunto(punto(v.id)))}, {"data-act": "compito", "data-id": v.id, "data-chiave": v.id}))))) : null];
}
/* Senza lezioni: le parole nuove della tappa, e a richiesta quelle delle tappe prima. */
function leParole(n){
  const qui = paroleTappa(tappaN(n)), prima = tappe().filter(t => t.n < n).flatMap(paroleTappa); if (!qui.length && !prima.length) return null;
  return scheda("Le parole", paroleEl({parole: qui}) || h("p", {class: "t-nota"}, "In questa tappa non ce n’è di nuove."), prima.length ? dettaglio("Le parole delle tappe prima", null, paroleEl({parole: prima})) : null);
}
/* Col percorso: gli esercizi della tappa di adesso, quando si passa alla dopo, tutte le tappe. */
function vistaTappaDiAdesso(el){
  const T = tappaN(tappaDiAdesso()), N = tappe().length, C = compiti(), f = tappaFatta(), pronta = f.n === f.di;
  metti(el, testata("Tappa", `${T.n} di ${N}: ${T.titolo}`),
    h("div", {class: "c-colonne"},
      scheda("Da suonare", h("p", {class: "t-nota"}, T.breve), elenco(C.map(riga))),
      h("div", {class: "pila"},
        T.n < N ? scheda(`Poi: ${tappaN(T.n + 1).titolo}`, h("p", {class: "t-corpo"}, pronta ? "La tappa ti riesce tutta: puoi passare." : `Si passa quando ogni esercizio ti è andato bene ${T.basta === 1 ? "una volta" : `in ${PIENO} giorni`}. Adesso ${f.n} su ${f.di}.`),
          azione(`${pronta ? "Passa" : "Passa lo stesso"} alla tappa ${T.n + 1}`, "vai-tappa", pronta ? "primaria" : "quieta", {"data-n": T.n + 1})) : scheda("È l’ultima tappa", h("p", {class: "t-corpo"}, inZero() ? "Da qui le canzoni le scegli tu." : "Ciò che ti riesce resta nei ripassi: uno al giorno entra nella seduta.")),
        inZero() ? perZero(T.n) : leParole(T.n),
        porta(figura("passi", [Math.min(6, Math.ceil(T.n / N * 6)), 6]), "Percorso", `${N} tappe, sei alla ${T.n}`, {"data-act": "pagina", "data-id": "percorso"}),
        schedaDiario())));
}
