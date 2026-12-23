// «Deslizar para actualizar» en la aplicación instalada (2.28.0). En una PWA instalada (standalone) Android e iOS no ofrecen el
// gesto nativo; en el navegador normal se deja el nativo (recarga la página, como espera el usuario) y este módulo no actúa.
// · Solo táctil y solo si lo que se desplaza bajo el dedo (la página o un contenedor propio, como el del Menú) está arriba del todo.
// · No empieza en carriles horizontales, tablas desplazables, campos de texto, ventanas emergentes, la hoja «Más» ni la barra
//   inferior, ni si el gesto es horizontal o hacia arriba.
// · Umbral de 70 px con resistencia; el indicador (.tirar, que gira con .tirar-gira) baja desde debajo de la cabecera.
// · Al soltar: si ha llegado una versión nueva de la aplicación, se recarga; si no, sincroniza con OneDrive (si hay sesión y
//   conexión; sin esperar más de 15 s) y vuelve a pintar la pantalla actual conservando la ruta.
// · touchstart y touchend son pasivos; touchmove no pasivo solo durante un gesto que puede ser de tirar (para frenar el rebote).
// Sin gesto siempre queda «Sincronizar ahora» (indicador de la cabecera y Ajustes › Sincronización y diario).
import { S, ctx } from "./ctx.js";
import { auth } from "./auth.js";
import { syncNow } from "./sync.js";
import { toast } from "./ui.js";
import { testToken } from "./util.js";

const UMBRAL = 70, MAX = 120, RES = 0.5;
const enLocal = () => location.hostname === "localhost" || location.hostname === "127.0.0.1";
const instalada = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
// Las pruebas lo activan en el navegador con window.__TEST_TIRAR__ (solo en localhost)
export const tirarActivo = () => (instalada() || (enLocal() && window.__TEST_TIRAR__ === true)) && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
const NO = "input, textarea, select, [contenteditable], dialog, #nav, #bottom, #scrim, .tabs, .sec-idx, .seg, header.top, .chart";
const desplazable = (el, eje) => { const c = getComputedStyle(el), o = eje === "y" ? c.overflowY : c.overflowX;
  return (o === "auto" || o === "scroll") && (eje === "y" ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1); };
// ¿Puede empezar aquí un gesto de tirar? Nada desplazado por encima en vertical ni nada desplazable en horizontal bajo el dedo
function puedeEmpezar(t) {
  if (!(t instanceof Element) || t.closest(NO) || document.querySelector("dialog[open]") || document.body.classList.contains("navopen") || document.body.classList.contains("info-on")) return false;
  for (let el = t; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (desplazable(el, "x")) return false;
    if (desplazable(el, "y") && el.scrollTop > 0) return false;
  }
  return (document.scrollingElement || document.documentElement).scrollTop <= 0;
}
let ind = null;
const indicador = () => { if (ind?.isConnected) return ind; ind = document.createElement("div"); ind.className = "tirar"; ind.setAttribute("aria-hidden", "true");
  ind.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>'; document.body.appendChild(ind); return ind; };
const pinta = (d) => { const i = indicador(); i.style.transform = `translate(-50%, ${Math.round(d - 48)}px) rotate(${Math.round(d * 3)}deg)`; i.style.opacity = String(Math.min(1, d / UMBRAL)); i.classList.toggle("tirar-listo", d >= UMBRAL); };
const quita = () => { if (!ind) return; ind.classList.remove("tirar-gira", "tirar-listo"); ind.style.transform = "translate(-50%, -48px)"; ind.style.opacity = "0"; };

let actualizando = false;
async function actualizar() {
  if (actualizando) return; actualizando = true;
  try {
    // ¿Versión nueva? Se busca y, si el nuevo service worker toma el control (instala y se activa solo: skipWaiting), se recarga
    if (S.versionNueva) { location.reload(); return; }
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
    if (reg) { await reg.update().catch(() => {});
      if (reg.installing || reg.waiting) { const cambio = await new Promise((ok) => { const t = setTimeout(() => ok(false), 4000); navigator.serviceWorker.addEventListener("controllerchange", () => { clearTimeout(t); ok(true); }, { once: true }); });
        if (cambio) { location.reload(); return; } } }
    // Sincronizar (si hay sesión y conexión) sin bloquear: como mucho 15 s; después, volver a pintar la pantalla actual
    if (!S.demo && navigator.onLine && (auth.signedIn() || testToken())) await Promise.race([syncNow().catch(() => null), new Promise((ok) => setTimeout(ok, 15000))]);
    await ctx.reload();
    toast(!navigator.onLine ? "Sin conexión: se muestra lo guardado en este dispositivo" : "Actualizado");
  } finally { actualizando = false; setTimeout(quita, 250); }
}

export function iniciarTirar() {
  if (!tirarActivo()) return;
  document.documentElement.classList.add("tirar-on");   // styles.css: overscroll-behavior-y: contain (sin rebote ni gesto nativo)
  let y0 = 0, x0 = 0, d = 0, modo = "";   // modo: "" (sin decidir) · "tirar" · "no"
  const mover = (e) => {
    const t = e.touches[0]; if (!t || modo === "no") return;
    const dy = t.clientY - y0, dx = t.clientX - x0;
    if (!modo) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; if (Math.abs(dx) > Math.abs(dy) || dy < 0) { modo = "no"; return; } modo = "tirar"; }
    d = Math.min(MAX, Math.max(0, dy * RES)); if (e.cancelable) e.preventDefault(); pinta(d);
  };
  const fin = () => { document.removeEventListener("touchmove", mover, { passive: false });
    if (modo === "tirar") { if (d >= UMBRAL) { pinta(UMBRAL); indicador().classList.add("tirar-gira"); actualizar(); } else quita(); }
    modo = ""; d = 0; };
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || actualizando || !puedeEmpezar(e.target)) return;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; modo = "";
    document.addEventListener("touchmove", mover, { passive: false });
  }, { passive: true });
  document.addEventListener("touchend", fin, { passive: true }); document.addEventListener("touchcancel", fin, { passive: true });
}
