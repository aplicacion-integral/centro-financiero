// Situación financiera común a Planificar › Vivienda y Planificar › Préstamos (2.29.0): ingresos y gastos netos medios del
// registro contable, ahorro mensual, ahorros disponibles (saldo de las cuentas elegidas menos un colchón de meses de gasto) y
// cuotas de deudas actuales (pagos periódicos detectados o a mano). Las dos pestañas leen y guardan los mismos datos a mano
// (ajuste «situacion»), así que siempre dan las mismas cifras.
import { S, ctx } from "./ctx.js";
import { round2 } from "./util.js";
import { detectarPeriodicos } from "./prevision.js";

export const AHORRO_TIPOS = ["Ordinaria", "Remunerada", "Ahorro", "Efectivo"];   // por defecto, el dinero disponible (no inversión)
const DEF = { ingresos: null, gastosManual: null, ahorroManual: null, reservaMeses: 3, ahorroTipos: AHORRO_TIPOS, deudasManual: null, ratio: 0.35 };   // ratio: endeudamiento máximo, común (S-3)
export const CAMPOS_SITUACION = Object.keys(DEF);
const tiene = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

// Datos a mano: los del ajuste común; si aún no existe un campo, los que se escribieron antes en Préstamos o en Vivienda
export function datosSituacion() {
  const a = S.cat.ajustes || {}, sc = a.situacion || {}, pr = a.prestamos || {}, hp = a.hipotecas || {}, out = {};
  for (const k of CAMPOS_SITUACION) {
    if (tiene(sc, k)) { out[k] = sc[k]; continue; }
    if (k === "ratio") { out[k] = pr.ratio ?? hp.ratioMax ?? DEF.ratio; continue; }
    if (k === "deudasManual") { out[k] = pr.deudasManual ?? (Number(hp.otrasDeudas) > 0 ? Number(hp.otrasDeudas) : null); continue; }
    out[k] = pr[k] ?? hp[k] ?? DEF[k];
  }
  if (!Array.isArray(out.ahorroTipos)) out.ahorroTipos = AHORRO_TIPOS;
  if (out.reservaMeses == null) out.reservaMeses = 3;   // vacío = 3 meses en las dos pestañas (Q-06)
  return out;
}
export async function guardarSituacion(patch) {
  const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = S.cat.ajustes.situacion || {};
  await ctx.saveAjuste("situacion", { ...datosSituacion(), ...cur, ...patch });
}

// Ingresos y gastos: media de los últimos 12 meses completos con datos (netos: sin traspasos ni compras o ventas de inversión)
export function calcularSituacion(c) {
  const E = S.E, now = new Date(); const meses = [];
  for (let i = 1; i <= 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); meses.push([d.getFullYear(), d.getMonth()]); }
  const primero = E.L.length ? E.L.reduce((m, x) => (x.fecha < m ? x.fecha : m), "9999") : null;
  const validos = meses.filter(([y, m]) => primero && `${y}-${String(m + 1).padStart(2, "0")}` >= primero.slice(0, 7));
  const tot = validos.map(([y, m]) => { const a = `${y}-${String(m + 1).padStart(2, "0")}-01`, b = new Date(y, m + 1, 0); return E.totals(a, `${y}-${String(m + 1).padStart(2, "0")}-${String(b.getDate()).padStart(2, "0")}`); });
  const nM = tot.length || 1, ing = tot.reduce((s, t) => s + t.ing, 0) / nM, gas = tot.reduce((s, t) => s + t.gas, 0) / nM;
  const ctas = E.cuentas.filter((k) => k.estado !== "Baja");
  const incl = ctas.filter((k) => (c.ahorroTipos || AHORRO_TIPOS).includes(k.tipoCuenta || "Ordinaria"));
  const saldo = incl.reduce((s, k) => s + Math.max(0, k.saldo), 0);
  const gastos = c.gastosManual ?? gas, ingresos = c.ingresos ?? ing;
  const reserva = (c.reservaMeses || 0) * gastos;
  const desde = validos.length ? validos[validos.length - 1] : null, hasta = validos.length ? validos[0] : null;
  // 2.30.1: el colchón se resta siempre (también de los ahorros escritos a mano) y con los mismos gastos mensuales que se muestran
  // (los escritos a mano si los hay): ahorro disponible = (ahorros a mano o saldo de las cuentas) − meses × gastos al mes
  const ahorroBase = c.ahorroManual ?? saldo;
  return { ingAuto: ing, gasAuto: gas, gastos, ingresos, ahorroMes: ingresos - gastos, nMeses: tot.length, desde, hasta, saldo, reserva, ctas, incl,
    patrimonio: E.patrimonio, ahorroBase, reservaMeses: c.reservaMeses || 0, ahorro: Math.max(0, ahorroBase - reserva) };
}

// Cuotas de deudas que la aplicación ya conoce: pagos periódicos activos cuyo concepto, categoría o título habla de préstamo,
// hipoteca, crédito o financiación (pasados a su importe mensual)
const RE_DEUDA = /pr[eé]stamo|hipotec|cr[eé]dito|financiaci|leasing|renting/i;
export function deudasDetectadas() {
  let ser = []; try { ser = detectarPeriodicos(S.E); } catch (e) { console.error(e); }
  return ser.filter((s) => s.activa && s.signo < 0 && !s.traspaso && RE_DEUDA.test(`${s.concepto} ${s.categoria || ""} ${s.titulo}`))
    .map((s) => ({ titulo: s.titulo, concepto: s.concepto, cuenta: s.cuenta, mensual: round2(s.importe * (s.P.meses ? 1 / s.P.meses : 365.25 / s.P.d / 12)), periodo: s.periodo }));
}

// Todo junto: datos a mano, situación calculada y deudas (detectadas o a mano)
export function situacionActual() {
  const c = datosSituacion(), sit = calcularSituacion(c), det = deudasDetectadas();
  const deudasAuto = round2(det.reduce((s, d) => s + d.mensual, 0)), deudas = c.deudasManual ?? deudasAuto;
  return { c, sit, det, deudasAuto, deudas };
}
