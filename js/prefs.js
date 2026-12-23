// Preferencias de presentación de este dispositivo, aplicadas antes del primer pintado (script clásico en <head>):
// · Tema: «auto» (sigue el modo claro u oscuro del sistema), «claro» u «oscuro».
// · Modo discreto: difumina importes, gráficos y las gráficas con datos del menú principal (evolución del patrimonio y anillo del mes), como el ojo de las apps bancarias.
// Se guardan en localStorage: son de cada dispositivo y no se sincronizan.
(function () {
  // La aplicación no se deja incrustar en páginas ajenas (clickjacking): GitHub Pages no permite la cabecera X-Frame-Options
  try { if (window.top !== window.self) { document.documentElement.style.display = "none"; window.top.location = window.self.location.href; return; } } catch (e) { document.documentElement.style.display = "none"; return; }
  var d = document.documentElement, mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  function get(k, def) { try { return localStorage.getItem(k) || def; } catch (e) { return def; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function aplicarTema() {
    var t = get("cf-tema", "auto"), oscuro = t === "oscuro" || (t === "auto" && !!(mq && mq.matches));
    d.classList.toggle("dark", oscuro); d.style.colorScheme = oscuro ? "dark" : "light";
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", oscuro ? "#0B2A24" : "#003C32");
  }
  function aplicarDiscreto() { d.classList.toggle("discreto", get("cf-discreto", "0") === "1"); }
  aplicarTema(); aplicarDiscreto();
  if (mq) { var f = function () { if (get("cf-tema", "auto") === "auto") aplicarTema(); }; mq.addEventListener ? mq.addEventListener("change", f) : mq.addListener && mq.addListener(f); }
  document.addEventListener("DOMContentLoaded", aplicarTema);
  window.cfPrefs = {
    tema: function () { return get("cf-tema", "auto"); },
    setTema: function (t) { set("cf-tema", t); aplicarTema(); },
    discreto: function () { return get("cf-discreto", "0") === "1"; },
    setDiscreto: function (on) { set("cf-discreto", on ? "1" : "0"); aplicarDiscreto(); },
  };
})();
