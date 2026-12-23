// IPC de la provincia elegida, mes a mes (2.29.0), consultado automáticamente al INE (API JSON Tempus3) y guardado en este
// dispositivo (IndexedDB, meta «ipcProvincial»: no se sincroniza; se vuelve a descargar en cada dispositivo).
// · Tabla 76141 «Índices provinciales: general y de grupos ECOICOP ver.2» (base 2025), para las provincias y también para el
//   conjunto nacional (serie «Nacional. Índice general. Índice. »). Comprobada con la API real el 20/12/2026: GET
//   …/DATOS_TABLA/76141?nult=2 devuelve 4.452 series con «access-control-allow-origin: *»; cada una {COD, Nombre, Data:[{Fecha,
//   FK_TipoDato, FK_Periodo (mes), Anyo, Secreto, Valor}]}; nombres «Burgos. Índice general. Índice. », «… Variación mensual. »,
//   «… Variación anual. », «… Variación en lo que va de año. » (y «Repercusión …» sin datos, y los grupos ECOICOP, que no se usan).
//   El filtro date=aaaammdd:aaaammdd funciona y la serie es continua desde enero de 2002 ya en base 2025 (p. ej., Burgos enero
//   2002: 57,574): no hace falta empalmar con la base 2021 (tabla 50918), que además empieza también en 2002 y no aportaría meses.
// · Variaciones: las oficiales de la tabla; si faltan, se calculan con el índice (pueden diferir en una décima de las oficiales).
import { fetchT } from "./util.js";
import { store } from "./store.js";

export const TABLAS = { provincias: 76141, nacional: 76141 };
const URL = (t, a, b) => `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${t}?date=${a}:${b}`;
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreMes = (mes) => { const [y, m] = String(mes).split("-").map(Number); return `${MESES[m - 1]} ${y}`; };
const finDe = (mes) => { const [y, m] = mes.split("-").map(Number); return `${mes.replace("-", "")}${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`; };
const mesMas = (mes, k) => { const [y, m] = mes.split("-").map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const TIPOS = { indice: "i", "variacion mensual": "vm", "variacion anual": "va", "variacion en lo que va de ano": "vac" };

// Respuesta del INE → { "AAAA-MM": { i, vm, va, vac } } del territorio (solo las series «<Territorio>. Índice general. <Tipo>. »)
export function leerTabla(body, provincia) {
  const out = {}, buscada = norm(provincia);
  for (const s of Array.isArray(body) ? body : []) {
    const partes = String(s?.Nombre || "").split(".").map((x) => norm(x)).filter(Boolean);
    if (partes.length !== 3 || partes[1] !== "indice general") continue;
    const tipo = TIPOS[partes[2]]; if (!tipo) continue;   // «Repercusión …» y otros: fuera
    const t = partes[0]; if (!(t === buscada || t.split("/").includes(buscada) || buscada.split("/").includes(t))) continue;
    for (const d of Array.isArray(s.Data) ? s.Data : []) {
      const y = Number(d?.Anyo), m = Number(d?.FK_Periodo), v = Number(d?.Valor);
      if (!(y > 1900 && m >= 1 && m <= 12) || d.Valor == null || d.Secreto === true || !isFinite(v)) continue;
      const k = `${y}-${String(m).padStart(2, "0")}`; (out[k] = out[k] || {})[tipo] = v;
    }
  }
  return out;
}
// Variaciones que falten, calculadas con el índice
function completar(meses) {
  for (const k of Object.keys(meses).sort()) { const x = meses[k]; if (!(x.i > 0)) continue;
    const p1 = meses[mesMas(k, -1)]?.i, p12 = meses[mesMas(k, -12)]?.i, dic = meses[`${Number(k.slice(0, 4)) - 1}-12`]?.i;
    if (x.vm == null && p1 > 0) x.vm = Math.round((x.i / p1 - 1) * 1000) / 10;
    if (x.va == null && p12 > 0) x.va = Math.round((x.i / p12 - 1) * 1000) / 10;
    if (x.vac == null && dic > 0) x.vac = Math.round((x.i / dic - 1) * 1000) / 10; }
  return meses;
}
async function consulta(t, desde, hasta, provincia) {
  const { r, body } = await fetchT(URL(t, desde.replace("-", "") + "01", finDe(hasta)), {}, 45000, "json");
  if (!r.ok || !Array.isArray(body)) throw new Error("INE: respuesta " + r.status);
  return leerTabla(body, provincia);
}
// Descarga los meses [desde, hasta] de la provincia («Nacional» para el conjunto de España), todo de la tabla 76141
export async function descargar(provincia, desde, hasta) {
  const m = await consulta(TABLAS.provincias, desde, hasta, provincia);
  if (!Object.keys(m).length) throw new Error(`INE: no hay datos de «${provincia}» en ese periodo`);
  return { meses: completar(m), tabla: TABLAS.provincias };
}

// ------------------------------------------------------------------ caché en este dispositivo
const CLAVE = "ipcProvincial";
const valido = (c) => c && typeof c === "object" && !Array.isArray(c) && Object.values(c).every((p) => p && typeof p === "object" && p.meses && typeof p.meses === "object" &&
  Object.entries(p.meses).every(([k, x]) => /^\d{4}-\d{2}$/.test(k) && x && typeof x === "object" && ["i", "vm", "va", "vac"].every((t) => x[t] == null || (typeof x[t] === "number" && isFinite(x[t])))));
let CACHE = null;
export async function cargarCache() { if (CACHE) return CACHE; let c = null; try { c = await store.getMeta(CLAVE); } catch {} CACHE = valido(c) ? c : {}; return CACHE; }
export const cacheSync = () => CACHE || {};
export const datosDe = (provincia) => cacheSync()[provincia] || null;
// Mes que corresponde a un año: diciembre si el año está cerrado; si es el año en curso, el último mes publicado de ese año
export function mesDelAño(provincia, y, hoy = new Date()) {
  const p = datosDe(provincia); if (y < hoy.getFullYear()) return { mes: `${y}-12`, dato: p?.meses[`${y}-12`] || null, ultimo: false };
  const ks = p ? Object.keys(p.meses).filter((k) => k.startsWith(`${y}-`) && p.meses[k].i > 0).sort() : [];
  const k = ks[ks.length - 1] || null; return { mes: k, dato: k ? p.meses[k] : null, ultimo: true };
}
// Texto «IPC Burgos, noviembre 2026: +2,4 % · INE»
export function textoIPC(provincia, m) {
  if (!m?.dato || m.dato.va == null) return "";
  const v = m.dato.va; return `IPC ${provincia}, ${nombreMes(m.mes)}: ${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")} % · INE${m.ultimo ? " (último mes publicado)" : ""}`;
}
// Se asegura de tener los meses [desde, hasta] de la provincia; descarga en segundo plano lo que falte (con un reintento).
// Devuelve true si ha descargado algo nuevo. Para el año en curso se vuelve a consultar como mucho una vez al día (mes nuevo publicado).
const enCurso = new Map(), fallos = new Map();   // fallos: no se reintenta la misma consulta durante 5 minutos (sin conexión, INE caído)
export async function asegurar(provincia, desde, hasta, { forzar = false } = {}) {
  const c = await cargarCache(), p = c[provincia], hoy = new Date(), mesHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  hasta = hasta > mesHoy ? mesHoy : hasta;
  const faltan = []; for (let k = desde; k <= hasta; k = mesMas(k, 1)) if (!(p?.meses[k]?.i > 0)) faltan.push(k);
  const reciente = p?.consultado && Date.now() - Date.parse(p.consultado) < 864e5;
  // los meses que faltan del año en curso pueden no estar publicados aún: no se insiste más de una vez al día
  const pendientes = faltan.filter((k) => !(reciente && k >= mesMas(mesHoy, -2)));
  if (!forzar && !pendientes.length) return false;
  const clave = `${provincia}|${desde}|${hasta}`; if (enCurso.has(clave)) return enCurso.get(clave);
  if (!forzar && Date.now() - (fallos.get(clave) || 0) < 5 * 60000) throw new Error("INE: consulta fallida hace poco; se reintentará más tarde");
  const tarea = (async () => {
    let ultimoError = null;
    for (let intento = 0; intento < 2; intento++) {
      try { const d = await descargar(provincia, pendientes[0] || desde, hasta);
        const prev = c[provincia]?.meses || {}, antes = JSON.stringify(prev);
        c[provincia] = { meses: completar({ ...prev, ...d.meses }), consultado: new Date().toISOString(), tabla: d.tabla };
        try { await store.setMeta(CLAVE, c); } catch {}
        return JSON.stringify(c[provincia].meses) !== antes;
      } catch (e) { ultimoError = e; if (intento === 0) await new Promise((ok) => setTimeout(ok, 2500)); }
    }
    fallos.set(clave, Date.now()); throw ultimoError;
  })().finally(() => enCurso.delete(clave));
  enCurso.set(clave, tarea); return tarea;
}
// Serie del índice para el patrimonio en euros constantes: [{ mes, v }]
export function serieIndice(provincia) { const p = datosDe(provincia); return p ? Object.keys(p.meses).sort().filter((k) => p.meses[k].i > 0).map((k) => ({ mes: k, v: p.meses[k].i })) : []; }
export const _reset = () => { CACHE = null; enCurso.clear(); fallos.clear(); };
// Parámetros de los indicadores para un año: el IPC de ese año (diciembre o el último mes publicado) de la provincia elegida,
// si ya está descargado; si no, el IPC guardado en Salud financiera (consultado o escrito a mano). Pide en segundo plano lo que falte.
export function indicadoresDe(S, y) {
  const ind = S.cat?.ajustes?.indicadores || {}, prov = ind.ipcProvincia || "Nacional", m = mesDelAño(prov, y);
  return m.dato?.va != null ? { P: { ...ind, ipc: m.dato.va / 100 }, ipc: { ...m, prov, texto: textoIPC(prov, m) } } : { P: ind, ipc: null };
}
export function pedirAño(prov, y, alTerminar) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  asegurar(prov, `${y}-01`, `${y}-12`).then((nuevo) => { if (nuevo) alTerminar?.(); }).catch(() => {});
}
