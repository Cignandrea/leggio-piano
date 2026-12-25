/* q-dati.js — il quaderno: il file cifrato, la chiave e i dati che se ne ricavano.
   Tutto come nella 2.9.3, perché il link del maestro (quaderno.html#chiave=…) continui ad aprirlo:
   - il file è ./dati/quaderno.cifrato.json, AES-256-GCM ({iv, dati} in base64url), aperto con WebCrypto;
   - la chiave arriva dall'indirizzo (#chiave=…, poi tolta), da quella in prova nella scheda (sessionStorage leggio-chiave-in-prova)
     o da quella salvata (localStorage leggio-chiave), che si scrive solo dopo che ha aperto davvero il quaderno;
   - le spunte dei compiti in leggio-spunte ({id della lezione: [vero, falso…]}), l'ordine in leggio-ordine («lezioni» o «argomenti»).
   La chiave non esce mai da questo telefono e non si scrive in nessun altro posto. */
export const Q = { stato: "loading", lezioni: [], argomenti: [], domande: [], info: null, percorso: null, manuale: null, chiave: "", candidata: "" };

const LS_K = "leggio-chiave", SS_K = "leggio-chiave-in-prova", LS_SP = "leggio-spunte", LS_ORD = "leggio-ordine";
export const str = v => (typeof v === "string" ? v : v == null ? "" : String(v));
export const arr = v => (Array.isArray(v) ? v : []);

function b64d(s){
  s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}
export function chiaveDaIndirizzo(){
  const m = /(?:^|[#&])chiave=([A-Za-z0-9_-]+)/.exec(location.hash);
  if (!m) return "";
  try { history.replaceState(null, "", location.pathname + location.search + "#sommario"); } catch(e){}
  return m[1];
}
/* Dal testo incollato alla chiave. Va bene il link intero, anche dentro un messaggio, con un punto in fondo o fra «»;
   va bene la sola chiave, anche spezzata da un a capo o chiusa fra virgolette. La chiave è fatta di lettere, cifre, «-» e «_»
   (così la legge anche chiaveDaIndirizzo): quello che le sta attorno si toglie. Un testo fatto in un altro modo passa com'è. */
export function chiaveDaTesto(t){
  const s = str(t).trim(), m = /[#&?]chiave=([^&#\s]+)/.exec(s);
  if (m){ let k = m[1]; try { k = decodeURIComponent(k); } catch(e){} const c = /^[A-Za-z0-9_-]+/.exec(k); return c ? c[0] : k; }
  const c = /^[^A-Za-z0-9_-]*([A-Za-z0-9_-]+)[^A-Za-z0-9_-]*$/.exec(s.replace(/\s+/g, ""));
  return c ? c[1] : s;
}
const salvata = () => { try { return localStorage.getItem(LS_K) || ""; } catch(e){ return ""; } };
function inProva(k){ try { if (k) sessionStorage.setItem(SS_K, k); else sessionStorage.removeItem(SS_K); } catch(e){} Q.candidata = k || ""; }
const inProvaOra = () => { if (Q.candidata) return Q.candidata; try { return sessionStorage.getItem(SS_K) || ""; } catch(e){ return ""; } };

async function apriCon(k, f){
  const key = await crypto.subtle.importKey("raw", b64d(k), "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({name: "AES-GCM", iv: b64d(f.iv)}, key, b64d(f.dati));
  return JSON.parse(new TextDecoder().decode(pt));
}

/* Apre il quaderno; Q.stato diventa ready, chiave (nessuna chiave), errata (la chiave non apre) o rete (file non scaricato). */
export async function apri(scritta){
  const daLink = chiaveDaIndirizzo(); if (daLink) inProva(daLink);
  const prove = [...new Set([scritta, inProvaOra(), Q.chiave, salvata()].filter(Boolean))];
  if (!prove.length){ Q.stato = "chiave"; return Q.stato; }
  let f;
  try { const r = await fetch("./dati/quaderno.cifrato.json", {cache: "no-store"}); if (!r.ok) throw new Error(String(r.status)); f = await r.json(); }
  catch(e){ Q.stato = "rete"; return Q.stato; }
  for (const k of prove){
    let d;
    try { d = await apriCon(k, f); } catch(e){ continue; }
    Q.lezioni = arr(d.lezioni); Q.argomenti = arr(d.argomenti); Q.domande = arr(d.domande);
    Q.info = d.stato || null; Q.percorso = d.percorso || null; Q.manuale = d.manuale || null;
    Q.chiave = k; inProva(""); try { localStorage.setItem(LS_K, k); } catch(e){}
    cache.clear();
    Q.stato = "ready"; return Q.stato;
  }
  inProva(""); Q.stato = "errata"; return Q.stato;
}

/* ---------- dati derivati (si ricalcolano solo quando il quaderno cambia) ---------- */
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
export const lezioni = () => memo("lezioni", () => Q.lezioni.slice()
  .sort((a, b) => str(a.data).localeCompare(str(b.data)) || str(a._id).localeCompare(str(b._id)))
  .map((l, i) => Object.assign({}, l, {_n: Number.isFinite(Number(l.numero)) && Number(l.numero) > 0 ? Number(l.numero) : i + 1})));
export const capitolo = n => lezioni().find(l => l._n === n) || null;
export const ultima = () => { const ls = lezioni(); return ls[ls.length - 1] || null; };
/* Tutti i paragrafi in ordine di capitolo: [{l, s, num}]. */
export const paragrafi = () => memo("paragrafi", () => lezioni().flatMap(l => arr(l.sezioni).map(s => ({l, s, num: str(s.num)}))));
export const paragrafo = num => paragrafi().find(w => w.num === str(num)) || null;
export const argomento = id => Q.argomenti.find(a => a._id === id) || null;
export const domanda = id => Q.domande.find(q => q._id === id) || null;
/* L'ordine per argomento: le parti del manuale, ognuna con i suoi paragrafi presi dai capitoli. */
export const parti = () => memo("parti", () => arr(Q.manuale && Q.manuale.parti)
  .map((p, i) => ({n: i + 1, titolo: str(p.titolo), intro: str(p.intro), sez: arr(p.sezioni).map(paragrafo).filter(Boolean)}))
  .filter(p => p.sez.length));
export const haManuale = () => parti().length > 0;
export const parteDi = num => parti().find(p => p.sez.some(w => w.num === str(num))) || null;
/* Figure ed esempi hanno un numero solo, quello del capitolo in cui sono nati: resta lo stesso nei due ordini e sulla carta. */
export const numeri = () => memo("numeri", () => {
  const m = new Map();
  for (const l of lezioni()){
    let fig = 0, es = 0;
    for (const s of arr(l.sezioni)) for (const b of arr(s.blocchi)){
      if (!b || typeof b !== "object") continue;
      if (b.tipo === "figura") m.set(b, `${l._n}.${++fig}`); else if (b.tipo === "esempio") m.set(b, `${l._n}.${++es}`);
    }
  }
  return m;
});
export const domandeAperte = () => Q.domande.filter(q => str(q.stato) !== "risolta").sort((a, b) => str(a.creato).localeCompare(str(b.creato)));
export function paragrafoDellaDomanda(q){
  for (const w of paragrafi()) for (const b of arr(w.s.blocchi)) if (b && b.tipo === "nota" && b.domanda === q._id) return w;
  return q && q.sezione ? paragrafo(q.sezione) : null;
}
export const paragrafiDellArgomento = slug => paragrafi().filter(w => arr(w.s.argomenti).includes(slug));

/* La sequenza di lettura nell'ordine scelto: per lezione i capitoli in fila, per argomento le parti. */
export const ordine = () => { try { return localStorage.getItem(LS_ORD) === "argomenti" && haManuale() ? "argomenti" : "lezioni"; } catch(e){ return "lezioni"; } };
export function scegliOrdine(o){ try { localStorage.setItem(LS_ORD, o === "argomenti" ? "argomenti" : "lezioni"); } catch(e){} }
export const sequenza = () => ordine() === "argomenti" ? parti().flatMap(p => p.sez) : paragrafi();
export function vicini(num){
  const q = sequenza(), i = q.findIndex(w => w.num === str(num));
  return {prima: i > 0 ? q[i - 1] : null, dopo: i >= 0 && i < q.length - 1 ? q[i + 1] : null};
}

/* ---------- compiti ---------- */
/* Come nella 2.9.3: {lezione: [vero, falso, …]}. Una memoria di un'altra forma (rovinata) vale vuota, e una lezione che non è
   un elenco riparte da capo: così una spunta non resta mai a metà. */
const forma = x => !!x && typeof x === "object";
export function spunte(){ try { const s = JSON.parse(localStorage.getItem(LS_SP) || "{}"); return forma(s) && !Array.isArray(s) ? s : {}; } catch(e){ return {}; } }
export const spuntato = (l, i) => { const s = spunte()[l._id]; return !!(forma(s) && s[i]); };
export function cambiaSpunta(l, i){
  const s = spunte(); const a = forma(s[l._id]) ? s[l._id] : (s[l._id] = []); a[i] = !a[i];
  try { localStorage.setItem(LS_SP, JSON.stringify(s)); return true; } catch(e){ return false; }
}
export const compitoFatto = (l, i) => !!arr(l.compiti)[i]?.fatto || spuntato(l, i);

/* ---------- date ---------- */
const fmtLungo = new Intl.DateTimeFormat("it-IT", {day: "numeric", month: "long", year: "numeric"});
const fmtCorto = new Intl.DateTimeFormat("it-IT", {day: "numeric", month: "short"});
const fmtGiorno = new Intl.DateTimeFormat("it-IT", {weekday: "long", day: "numeric", month: "long"});
export const toDate = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(iso)); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const dLunga = iso => { const d = toDate(iso); return d ? fmtLungo.format(d) : ""; };
export const dCorta = iso => { const d = toDate(iso); return d ? fmtCorto.format(d).replace(".", "") : ""; };
export const dGiorno = iso => { const d = toDate(iso); return d ? fmtGiorno.format(d) : ""; };
export const ROMANI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const romano = n => ROMANI[n - 1] || String(n);
