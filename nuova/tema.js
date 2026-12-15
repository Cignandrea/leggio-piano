/* tema.js — il tema scelto (regola 2 della «Norma del Leggio»): Automatico, Chiaro, Scuro, Seppia.
   Va caricato in testa alla pagina, senza defer e fuori dai moduli: mette la scelta su <html data-modo> prima del primo
   disegno, così la pagina non lampeggia nel tema sbagliato. I colori stanno in kit/base.css (chiaro, scuro) e in tema.css (seppia).
   La scelta sta sul telefono nella memoria della nuova app (leggio-nuova, voce «tema»), accanto a «dov'eri»; Automatico non
   salva niente. Se la memoria manca o è rovinata vale Automatico. La scelta si fa in Altro (js/dom.js: sceltaTema; dalla
   3.1.0 solo lì: ogni cosa in un posto solo); qui si legge, si applica e si scrive. */
(function(){
  "use strict";
  var MEMORIA = "leggio-nuova", radice = document.documentElement;
  // il colore della barra del telefono per ogni tema; con Automatico restano i due scritti nella pagina (chiaro e scuro)
  var BARRA = {chiaro: "#F7F3EA", scuro: "#141210", seppia: "#F5ECD6"};
  function memoria(){
    try { var o = JSON.parse(localStorage.getItem(MEMORIA) || "null"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  function scelto(){ var t = memoria().tema; return typeof t === "string" && BARRA.hasOwnProperty(t) ? t : "auto"; }
  function applica(t){
    var prima = radice.getAttribute("data-modo") || "auto";
    if (BARRA.hasOwnProperty(t)) radice.setAttribute("data-modo", t); else { radice.removeAttribute("data-modo"); t = "auto"; }
    var barre = document.querySelectorAll('meta[name="theme-color"]'), i, m;
    for (i = 0; i < barre.length; i++){
      m = barre[i];
      if (!m.hasAttribute("data-auto")) m.setAttribute("data-auto", m.getAttribute("content") || "");
      m.setAttribute("content", BARRA[t] || m.getAttribute("data-auto"));
    }
    // i comandi della scelta, se sono in pagina, dicono com'è adesso
    var scelte = document.querySelectorAll('[data-act="tema"][data-valore]');
    for (i = 0; i < scelte.length; i++) scelte[i].setAttribute("aria-pressed", scelte[i].getAttribute("data-valore") === t ? "true" : "false");
    // chi disegna con un colore letto da script (la notazione, gli Schemi) lo rilegge: solo se il tema è cambiato davvero
    if (t !== prima){ try { document.dispatchEvent(new CustomEvent("leggio-tema", {detail: t})); } catch (e) {} }
    return t;
  }
  function scegli(t){
    try {
      var o = memoria();
      if (BARRA.hasOwnProperty(t)) o.tema = t; else delete o.tema;
      localStorage.setItem(MEMORIA, JSON.stringify(o));
    } catch (e) {}
    return applica(t);
  }
  applica(scelto());
  // tornando indietro a una pagina tenuta in memoria, o cambiando il tema da un'altra scheda, la pagina si riallinea
  window.addEventListener("pageshow", function(){ applica(scelto()); });
  window.addEventListener("storage", function(e){ if (!e.key || e.key === MEMORIA) applica(scelto()); });
  window.LeggioTema = {scelto: scelto, applica: applica, scegli: scegli};
})();
