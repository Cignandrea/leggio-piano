/* q-via.js — dove sei nel quaderno: le due vie per leggerlo (per argomento, per lezione), il paragrafo dopo, da dove riprendere.
   Ciò che si ricorda sta nello stato della prova (dati.js), voce «quaderno»: vista, titolo (lo mostra anche la porta della Home),
   via, visto, capVisto (l'ultima lezione aperta) e ordine (come sono messi in fila nella prima schermata). La prova non tocca
   l'ordine scelto nell'app in uso (leggio-ordine): qui si parte sempre dagli argomenti. */
import { leggiStato, scriviStato } from "./dati.js";
import { str, paragrafi, paragrafo, capitolo, ultima, parti, haManuale, parteDi, dLunga } from "./q-dati.js";

const memoria = () => { const q = leggiStato().quaderno; return q && typeof q === "object" && !Array.isArray(q) ? q : {}; };
const segna = o => scriviStato({quaderno: Object.assign({}, memoria(), o)});

export const nomePar = w => str(w.s.titolo);
export const nomeLezione = l => str(l.titolo) || "Lezione del " + dLunga(l.data);
/* «Le scale: note e dita» → «Le scale»: quanto basta per riconoscerlo in una riga con altri nomi. */
export const breve = t => { const s = str(t).split(/[:(]/)[0].trim(), c = s.length > 34 ? s.split(",")[0] : s; return c.length > 34 ? c.slice(0, 34).replace(/\s+\S*$/, "") + "…" : c; };

export const ordine = () => memoria().ordine === "lezioni" || !haManuale() ? "lezioni" : "argomenti";
export const scegliOrdine = o => segna({ordine: o});

/* Dove sta un paragrafo in una via: il suo gruppo (un argomento o una lezione), a che punto del gruppo, chi viene prima e dopo. */
export function posizione(num, via){
  const w = paragrafo(num); if (!w) return null;
  const p = via !== "lezioni" && haManuale() ? parteDi(w.num) : null, fila = p ? parti().flatMap(x => x.sez) : paragrafi();
  const gruppo = p ? p.sez : fila.filter(x => x.l === w.l), i = fila.indexOf(w), chi = x => p ? parteDi(x.num) : x.l, dopo = fila[i + 1] || null;
  return {via: p ? "argomenti" : "lezioni", nome: p ? p.titolo : `Lezione ${w.l._n}`, n: gruppo.indexOf(w) + 1, di: gruppo.length, prima: fila[i - 1] || null, dopo,
    nuovoGruppo: dopo && chi(dopo) !== chi(w) ? (p ? chi(dopo).titolo : `lezione ${dopo.l._n}`) : ""};
}
export const frasePosizione = p => p.di > 1 ? `${p.nome}, ${p.n} di ${p.di}` : p.nome;

export function ricorda(w, via){ segna({vista: "par-" + w.num, titolo: nomePar(w), via, visto: new Date().toISOString(), capVisto: Math.max(Number(memoria().capVisto) || 0, w.l._n)}); }
export const lezioneVista = l => segna({capVisto: Math.max(Number(memoria().capVisto) || 0, l._n)});
/* Un quaderno mai aperto: si comincia dal primo paragrafo, non dall'ultima lezione. */
export const maiLetto = () => { const q = memoria(); return !q.visto && !q.vista && !(Number(q.capVisto) > 0); };
/* Finito l'ultimo paragrafo non c'è niente da riprendere. */
export const niente = () => segna({vista: null, titolo: null});

/* Da dove riprendere: il paragrafo aperto per ultimo; null se non ce n'è. */
export function daRiprendere(){
  const q = memoria(), m = /^par-(\d+\.\d+)$/.exec(str(q.vista)), w = m && paragrafo(m[1]); if (!w) return null;
  const via = q.via === "lezioni" ? "lezioni" : "argomenti";
  return {vista: "par-" + w.num, titolo: nomePar(w), via, dove: posizione(w.num, via)};
}
/* La lezione arrivata dopo l'ultima che hai aperto. */
export function lezioneNuova(){ const u = ultima(), q = memoria(); return u && Number(q.capVisto) > 0 && u._n > Number(q.capVisto) ? u : null; }
export const esiste = v => { let m; if ((m = /^par-(\d+\.\d+)$/.exec(v))) return !!paragrafo(m[1]); if ((m = /^cap-(\d+)$/.exec(v))) return !!capitolo(+m[1]); if ((m = /^parte-(\d+)$/.exec(v))) return parti().some(p => p.n === +m[1]); return true; };
