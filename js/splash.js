// Pantalla de bienvenida animada al abrir la aplicación.
// Se decide aquí (script clásico en <head>) para que aparezca antes del primer pintado y no parpadee al recargar.
// No se muestra al recargar dentro de la misma sesión, al volver del inicio de sesión ni en pruebas automáticas
// (?splash=1 la fuerza). Se cierra cuando la aplicación ha pintado su primera pantalla y ha pasado el tiempo mínimo
// de la animación; con un toque o una tecla se salta. Si el sistema pide reducir el movimiento, se muestra sin animar.
(function () {
  var d = document.documentElement, forzar = /[?&]splash=1/.test(location.search), visto = false;
  try { visto = !!sessionStorage.getItem("cf-splash"); sessionStorage.setItem("cf-splash", "1");
    // Si la aplicación estaba abierta hace menos de 30 minutos (el sistema la cerró en segundo plano), se vuelve sin animación
    if (Date.now() - (+localStorage.getItem("cf-activo") || 0) < 30 * 60000) visto = true; } catch (e) {}
  var omitir = !forzar && (visto || navigator.webdriver || /access_token=|[?&]code=|[?&]error=/.test(location.href));
  if (omitir) { window.cfSplash = { fin: function () {}, cerrar: function () {} }; return; }
  var reducir = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // La animación completa (unos 3 s) solo la primera vez de cada día en este dispositivo; las demás aperturas del día
  // muestran el logotipo fijo menos de un segundo, para no hacer esperar cada vez
  try { var hoy = new Date().toDateString(); if (!forzar && localStorage.getItem("cf-splash-dia") === hoy) reducir = true; localStorage.setItem("cf-splash-dia", hoy); } catch (e) {}
  var minimo = reducir ? 900 : 3300, t0 = Date.now(), cerrado = false;
  d.classList.add("splash"); if (reducir) d.classList.add("splash-quieto");
  function cerrar() {
    if (cerrado) return; cerrado = true;
    var s = document.getElementById("splash");
    if (!s) { d.classList.remove("splash"); return; }
    s.classList.add("sp-out");
    setTimeout(function () { d.classList.remove("splash", "splash-quieto"); if (s.parentNode) s.parentNode.removeChild(s); }, reducir ? 250 : 750);
  }
  window.cfSplash = { fin: function () { setTimeout(cerrar, Math.max(0, minimo - (Date.now() - t0))); }, cerrar: cerrar };
  setTimeout(cerrar, 10000);   // por si la aplicación tardase o fallase al arrancar
  document.addEventListener("DOMContentLoaded", function () {
    var s = document.getElementById("splash"); if (!s) return;
    s.addEventListener("click", cerrar); document.addEventListener("keydown", cerrar, { once: true });
  });
})();
