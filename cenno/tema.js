/* tema.js — il tema scelto: Automatico, Chiaro, Scuro, Seppia.
   Va caricato in testa alla pagina, senza defer e fuori dai moduli: mette la scelta su <html data-modo> prima del primo disegno,
   così la pagina non lampeggia nel tema sbagliato. Chiaro e scuro sono nel kit (kit/cenno.css), seppia in tema.css.
   La scelta sta nello stato della prova (leggio-cenno-stato, voce «tema»); finché non c'è vale quella dell'app in uso
   (leggio-nuova, solo lettura). Automatico non salva niente. Si sceglie in Impostazioni. */
(function(){
  "use strict";
  var MIA = "leggio-cenno-stato", SUA = "leggio-nuova", radice = document.documentElement;
  var BARRA = {chiaro: "#ffffff", scuro: "#131312", seppia: "#f6eedb"}; // il colore della barra del telefono, uguale allo sfondo
  function memoria(){
    try { var t = localStorage.getItem(MIA), o = JSON.parse(t === null ? localStorage.getItem(SUA) || "null" : t); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  function scelto(){ var t = memoria().tema; return typeof t === "string" && BARRA.hasOwnProperty(t) ? t : "auto"; }
  function applica(t){
    var prima = radice.getAttribute("data-modo") || "auto";
    if (BARRA.hasOwnProperty(t)) radice.setAttribute("data-modo", t); else { radice.removeAttribute("data-modo"); t = "auto"; }
    document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){
      if (!m.hasAttribute("data-auto")) m.setAttribute("data-auto", m.getAttribute("content") || "");
      m.setAttribute("content", BARRA[t] || m.getAttribute("data-auto"));
    });
    // chi disegna con un colore letto da script (la notazione, gli Schemi) lo rilegge: solo se il tema è cambiato davvero
    if (t !== prima) document.dispatchEvent(new CustomEvent("leggio-tema", {detail: t}));
    return t;
  }
  function scegli(t){
    try { var o = memoria(); if (BARRA.hasOwnProperty(t)) o.tema = t; else delete o.tema; localStorage.setItem(MIA, JSON.stringify(o)); } catch (e) {}
    return applica(t);
  }
  applica(scelto());
  // tornando a una pagina tenuta in memoria, o cambiando il tema da un'altra scheda, la pagina si riallinea
  window.addEventListener("pageshow", function(){ applica(scelto()); });
  window.addEventListener("storage", function(e){ if (!e.key || e.key === MIA) applica(scelto()); });
  window.LeggioTema = {scelto: scelto, scegli: scegli};
})();
