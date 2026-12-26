export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// Plural en español: plural(2, "anotación", "anotaciones") → «anotaciones». Sin forma plural, se añade «s».
export const plural = (n, sing, pl = sing + "s") => (Math.abs(Number(n)) === 1 ? sing : pl);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf2 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" });
export const eur = (n) => (n == null || isNaN(n) ? "—" : nf2.format(n) + " €");
export const seur = (n) => (n == null || isNaN(n) ? "—" : (n > 0.004 ? "+" : n < -0.004 ? "−" : "") + nf2.format(Math.abs(n)) + " €");
// «20.000 € − 3 × 900 € = 17.300 €»: cómo sale el ahorro disponible (2.30.1); con f() se puede envolver cada cifra (modo discreto)
// Si los ahorros no llegan al colchón, la cuenta se dice tal cual (Q-03): «1.000,00 € no cubren el colchón de 3 × 900,00 € = 2.700,00 €; disponible 0,00 €»
export const textoColchon = (sit, f = (x) => x) => sit.ahorroBase < sit.reserva - 0.005
  ? `${f(eur(sit.ahorroBase))} no cubren el colchón de ${sit.reservaMeses} × ${f(eur(sit.gastos))} = ${f(eur(sit.reserva))}; disponible ${f(eur(0))}`
  : `${f(eur(sit.ahorroBase))} − ${sit.reservaMeses} × ${f(eur(sit.gastos))} = ${f(eur(sit.ahorro))}`;
export const pct = (n, d = 2) => (n == null || !isFinite(n) ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }).format(Math.abs(n * 100)) + " %");
// Redondeo a céntimos, mitad hacia fuera y simétrico (−1,005 → −1,01). toPrecision(12) quita el error de representación
// binaria (2,135 × 100 = 213,49999…) sin tocar valores que de verdad no llegan a la mitad.
export const round2 = (n) => { n = Number(n); if (!isFinite(n)) return n; const x = Math.round(Number((Math.abs(n) * 100).toPrecision(12))); return (n < 0 ? -x : x) / 100 || 0; };
// Compara dos versiones de un mismo registro: > 0 si «a» es más reciente que «b». Las fechas se comparan como instantes
// (no como texto) y, a igualdad, decide el dispositivo, para que todos los dispositivos lleguen al mismo resultado.
export const compararMod = (a, b) => { const ta = Date.parse(a?.mod) || 0, tb = Date.parse(b?.mod) || 0; if (ta !== tb) return ta - tb;
  const da = String(a?.dev ?? ""), db = String(b?.dev ?? ""); return da > db ? 1 : da < db ? -1 : 0; };
export const pad = (n) => String(n).padStart(2, "0");
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const fdate = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "");
// instante en minutos desde época local: comparar fecha+hora (sin hora = 00:00, «a primera hora»)
export const stamp = (fecha, hora) => { if (!fecha) return 0; const [y, m, d] = fecha.split("-").map(Number); const [h, mi] = (hora || "00:00").split(":").map(Number); return Date.UTC(y, m - 1, d, h || 0, mi || 0) / 60000; };
export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
export const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
// SHA-256 completo en hexadecimal (huellas de los movimientos importados y claves reducidas de cuenta, 2.31.0)
export async function sha256(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join(""); }
export async function hash(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join(""); }
// Número escrito por el usuario. El punto solo se toma como separador de miles si todo el número tiene esa forma
// (1.234 · 12.345,67) y la parte entera no es 0: «0.125» es 0,125 (p. ej., títulos de una criptomoneda), no 125.
export const num = (v) => { if (v === "" || v == null) return null; if (typeof v === "number") return isFinite(v) ? v : null;
  let s = String(v).replace(/\s/g, ""); if (/^[-+]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");
  const n = s === "" ? NaN : Number(s.replace(",", ".")); return isFinite(n) ? n : null; };
// Buscar un importe escrito de cualquier manera (Q-23): «1.065,90», «1065,90», «1065.90» y «1,065.90» son «1065,90»; null si no es un número. El punto seguido
// de una o dos cifras al final es decimal; si no, de miles. importePlano: el importe tal como se compara, con su signo
export const importeBuscado = (t) => { const s = String(t).replace(/−/g, "-").replace(/€$/, ""); if (!/^[-+]?\d[\d.,]*$/.test(s)) return null;
  const i = Math.max(s.lastIndexOf("."), s.lastIndexOf(",")), d = i < 0 ? "" : s.slice(i + 1), dec = i >= 0 && (s[i] === "," || /^\d{1,2}$/.test(d)); return (dec ? s.slice(0, i) : s).replace(/[.,]/g, "") + (dec ? "," + d : ""); };
export const importePlano = (v) => (v > 0 ? "+" : "") + Number(v).toFixed(2).replace(".", ",");
export const pc = (n, d = 1) => (n == null || !isFinite(n) ? "—" : new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }).format(n * 100) + " %");
// fetch con tiempo máximo: una petición que no responde se corta y da un error en lugar de dejar la aplicación esperando.
// Si se pasa "read" ("json" | "buf" | "text"), el cuerpo también se lee dentro del plazo.
export async function fetchT(url, opt = {}, ms = 30000, read = null) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...opt, signal: ctl.signal });
    if (!read) return r;
    const body = read === "json" ? (r.status === 204 ? null : await r.json()) : read === "buf" ? await r.arrayBuffer() : await r.text();
    return { r, body };
  } catch (e) {
    if (e.name === "AbortError") { const er = new Error(`sin respuesta en ${Math.round(ms / 1000)} s`); er.timeout = true; throw er; }
    if (e instanceof TypeError) e.red = true;   // fetch solo lanza TypeError por la red (sin conexión, CORS, bloqueo): se marca
    throw e;
  } finally { clearTimeout(t); }
}

// Campos de fecha: mientras se teclea el año, el navegador da por buena una fecha como 0002-10-01 y avisa de un cambio
// en cada pulsación. Solo se acepta la fecha cuando el año está completo (1900–2100) o el campo se vacía.
export const fechaCompleta = (v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && +v.slice(0, 4) >= 1900 && +v.slice(0, 4) <= 2100);
// Ganchos para las pruebas automáticas: solo se aceptan en localhost y con el tipo esperado (un elemento HTML inyectado
// con id="__TEST_TOKEN__" crearía una variable global del mismo nombre: así no tiene efecto en la app publicada).
const enLocal = () => location.hostname === "localhost" || location.hostname === "127.0.0.1";
export const testToken = () => (enLocal() && typeof window.__TEST_TOKEN__ === "string" ? window.__TEST_TOKEN__ : null);
export const testTimeout = () => (enLocal() && typeof window.__TEST_TIMEOUT__ === "number" ? window.__TEST_TIMEOUT__ : null);
