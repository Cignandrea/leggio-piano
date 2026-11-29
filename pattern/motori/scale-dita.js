/* Motore «scale-dita»: le scale maggiori sulla tastiera, con il dito su ogni nota.
   Comando principale: le 12 tonalità maggiori. Secondo comando: mano destra, sinistra o insieme.
   Parametri della tavola: { t: tonica iniziale (posto q: 0 do, 3 la, −2 si♭ …), mano: "d" | "s" | "i" } */
(function (root) {
  "use strict";
  const PN = root.PN || require("../nucleo.js");

  // Diteggiature di un'ottava salendo (scendendo sono le stesse, al contrario). Dato dichiarato: quaderno §1.2, §6.1, §6.2.
  const UGUALI = { d: "1-2-3-1-2-3-4-5", s: "5-4-3-2-1-3-2-1" }, NERE_S = "3-2-1-4-3-2-1-3";
  const DITA = {
    0: UGUALI, 1: UGUALI, 2: UGUALI, 3: UGUALI, 4: UGUALI,
    5: { d: "1-2-3-1-2-3-4-5", s: "4-3-2-1-4-3-2-1" },
    "-1": { d: "1-2-3-4-1-2-3-4", s: "5-4-3-2-1-3-2-1" },
    "-2": { d: "2-1-2-3-1-2-3-4", s: NERE_S },
    "-3": { d: "2-1-2-3-4-1-2-3", s: NERE_S },
    "-4": { d: "2-3-1-2-3-1-2-3", s: NERE_S },
    "-5": { d: "2-3-1-2-3-4-1-2", s: NERE_S },
    "-6": { d: "2-3-4-1-2-3-1-2", s: "4-3-2-1-3-2-1-4" },
  };
  const BASE = 48;                       // la tonica sul primo tasto dal do3 (48) in su
  // La tastiera: dieci tasti bianchi, dal bianco sotto la tonica; la scala (un'ottava) ci sta con un tasto di margine per parte.
  const finestra = (t) => {
    const m = PN.tonicaMidi(t, BASE), da = PN.nero(m - 1) ? m - 2 : m - 1;
    let a = da; for (let n = 1; n < 10; ) { a++; if (!PN.nero(a)) n++; }
    return { da, a };
  };
  const MANI = [{ v: "d", t: "destra" }, { v: "s", t: "sinistra" }, { v: "i", t: "insieme" }];
  const elenco = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1]);

  const calcola = {
    DITA, BASE, MANI, finestra,
    dita: (t, mano) => DITA[t][mano].split("-").map(Number),
    note: (t) => PN.scalaMidi(t, BASE),
    // Destra che sale: il pollice passa sotto la mano dove il dito 1 arriva dopo un altro dito.
    pollicePassa: (t) => { const f = calcola.dita(t, "d"), n = calcola.note(t); return f.map((x, i) => (i > 0 && x === 1 && f[i - 1] > 1 ? n[i].nome : null)).filter(Boolean); },
    // Sinistra che sale: un dito scavalca il pollice dove arriva subito dopo il dito 1.
    scavalca: (t) => { const f = calcola.dita(t, "s"), n = calcola.note(t); return f.map((x, i) => (i > 0 && f[i - 1] === 1 && x > 1 ? { dito: x, nome: n[i].nome } : null)).filter(Boolean); },
    // A mani unite (le due mani salgono insieme a un'ottava di distanza): le note dove le due mani usano lo stesso dito.
    stessoDito: (t) => { const d = calcola.dita(t, "d"), s = calcola.dita(t, "s"), n = calcola.note(t); return d.map((x, i) => (x === s[i] ? { dito: x, nome: n[i].nome } : null)).filter(Boolean); },
    // Il pollice su un tasto nero: con queste diteggiature non succede mai (lo controlla la prova).
    polliciSuNeri: (t, mano) => { const f = calcola.dita(t, mano), n = calcola.note(t); return f.map((x, i) => (x === 1 && n[i].nero ? n[i].nome : null)).filter(Boolean); },
    fraseMano(t, mano) {
      const f = mano === "i" ? null : calcola.dita(t, mano);
      if (mano === "d") {
        const p = calcola.pollicePassa(t), via = f[0] !== 1 ? `parte col ${f[0]}, ` : "";
        return `destra: ${via}il pollice passa su ${elenco(p.map((x) => "**" + x + "**"))}`;
      }
      if (mano === "s") {
        const sc = calcola.scavalca(t), via = f[0] !== 5 ? `parte col ${f[0]}, ` : "";
        return `sinistra: ${via}il ${sc[0].dito} scavalca il pollice su **${sc[0].nome}**` + sc.slice(1).map((x) => `, poi il ${x.dito} su **${x.nome}**`).join("");
      }
      const u = calcola.stessoDito(t);
      if (!u.length) return "insieme: mai lo stesso dito sulla stessa nota";
      const tutti = u.every((x) => x.dito === u[0].dito);
      return tutti ? `insieme: stesso dito su ${elenco(u.map((x) => "**" + x.nome + "**"))} (${u[0].dito})` : `insieme: stesso dito su ${elenco(u.map((x) => `**${x.nome}** (${x.dito})`))}`;
    },
    lettura: (t, mano) => `**${PN.nomeTonalita(t)}** · ${PN.fraseArmatura(t)} · ${calcola.fraseMano(t, mano)}`,
  };

  function disegna(ctx, param) {
    const PG = root.PG;
    let t = PN.TONALITA.includes(param.t) ? param.t : 0, mano = MANI.some((m) => m.v === param.mano) ? param.mano : "d", tast = null;
    const ascolta = PG.ascolta({
      t: "Ascolta la scala",
      avvia(fine) {
        const n = calcola.note(t).map((x) => x.midi), giro = n.concat(n.slice(0, -1).reverse());
        const passi = giro.map((m) => (mano === "i" ? [m - 12, m] : [m]));
        let prima = null;
        return PG.suonaSequenza(passi, { passo: 0.36, durata: 0.8, fine, ogni: (i) => { if (tast && prima != null) tast.illumina(prima, false); prima = i < 0 ? null : giro[i]; if (tast && prima != null) tast.illumina(prima, true); } });
      },
    });
    ctx.comandi.replaceChildren(
      PG.scelta({ etichetta: "Tonalità", opzioni: PN.TONALITA.map((q) => ({ v: q, t: PN.nomeQ(q), aria: PN.nomeTonalita(q) })), valore: t, colonne: 6, su: (v) => { t = v; ridisegna(); } }),
      PG.scelta({ etichetta: "Mano", opzioni: MANI, valore: mano, colonne: 3, su: (v) => { mano = v; ridisegna(); } }),
      PG.riga(ascolta));

    function ridisegna() {
      ascolta.ferma(); PG.zitto();
      const note = calcola.note(t), insieme = mano === "i", mie = insieme ? null : calcola.dita(t, mano);
      const accesi = {}, passi = [];
      note.forEach((n, i) => {
        accesi[n.midi] = insieme ? { colore: "n", aria: `${n.nome}: destra ${calcola.dita(t, "d")[i]}, sinistra ${calcola.dita(t, "s")[i]}` }
          : { colore: mano, t: String(mie[i]), forte: mie[i] === 1, aria: `${n.nome}, dito ${mie[i]}${mie[i] === 1 ? ", pollice" : ""}` };
        if (i) passi.push({ da: note[i - 1].midi, a: n.midi, t: PN.PASSI_MAGGIORE[i - 1], forte: PN.PASSI_MAGGIORE[i - 1] === "S" });
      });
      tast = PG.tastiera({ ...finestra(t), accesi, passi, su: (m) => PG.suonaNote([m]), aria: `Scala di ${PN.nomeTonalita(t)} sulla tastiera, ${insieme ? "con le dita delle due mani" : "mano " + (mano === "d" ? "destra" : "sinistra")}` });
      // sotto la tastiera le note in fila e, sotto ogni nota, il dito (con «insieme» le due mani, una fila per mano)
      const fileMani = (insieme ? ["d", "s"] : [mano]).map((m) => { const f = calcola.dita(t, m); return { colore: m, etichetta: m === "d" ? "destra" : "sinistra", valori: f.map(String), forti: f.map((x) => x === 1) }; });
      const fl = PG.fila({ colonne: note.map((n) => ({ nome: n.nome })), righe: fileMani, aria: fileMani.map((r) => r.etichetta + ": " + note.map((n, i) => n.nome + " " + r.valori[i]).join(", ")).join("; ") });
      const leg = insieme ? [{ colore: "passo", t: "T tono · S semitono" }] : [{ colore: "pollice", t: "pollice" }, { colore: "passo", t: "T tono · S semitono" }];
      ctx.graf.replaceChildren(tast, fl, PG.legenda(leg));
      ctx.lettura(calcola.lettura(t, mano));
    }
    ridisegna();
    return { smonta: () => ascolta.ferma() };
  }

  const def = { calcola, disegna };
  if (typeof module === "object" && module.exports) module.exports = def; else root.Pattern.motore("scale-dita", def);
})(typeof self !== "undefined" ? self : this);
