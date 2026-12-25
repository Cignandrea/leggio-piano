// Carica da node i moduli dell'app (cenno/js/*.js), per provare il codice pubblicato e non una copia scritta a mano.
// Sono moduli ES in file .js: node non li prende così con ogni versione. Qui si copiano in una cartella a parte come .mjs,
// con gli import fra loro riscritti, si importano e la cartella si butta. Solo moduli senza pagina (stato, teoria, blocchi…).
// Uso: const { blocchi, teoria } = await require("./moduli_app.js")("blocchi", "teoria");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { pathToFileURL } = require("node:url");

// Con LEGGIO_DATI sulla radice (lo mette tests/collaudo.py) si prova il Leggio vecchio, altrimenti il nuovo.
const vecchio = !!process.env.LEGGIO_DATI && path.resolve(process.env.LEGGIO_DATI) === path.resolve(__dirname, "..");

module.exports = async function moduliApp(...nomi) {
  const da = path.join(__dirname, "..", vecchio ? "nuova" : "cenno", "js"), a = fs.mkdtempSync(path.join(os.tmpdir(), "leggio-moduli-"));
  try {
    for (const f of fs.readdirSync(da).filter((x) => x.endsWith(".js"))) {
      const testo = fs.readFileSync(path.join(da, f), "utf8").replace(/(\bfrom\s+"|\bimport\s+")(\.\/[^"]+)\.js"/g, '$1$2.mjs"');
      fs.writeFileSync(path.join(a, f.replace(/\.js$/, ".mjs")), testo);
    }
    const out = {};
    for (const n of nomi) out[n] = await import(pathToFileURL(path.join(a, n + ".mjs")).href);
    return out;
  } finally { fs.rmSync(a, { recursive: true, force: true }); }
};
