// Motor de cálculo de «Préstamos» (funciones puras, sin interfaz). Préstamo personal con sistema francés (cuota constante).
// · cuota = C·i / (1 − (1+i)^−n), con i = TIN/12 (en tanto por uno) y n = meses.
// · TAE (Circular 5/2012 del Banco de España, anejo de cálculo): tipo mensual r que iguala lo que se recibe de verdad
//   (importe − comisión de apertura − otros gastos iniciales) con el valor actual de las cuotas; TAE = (1 + r)^12 − 1.
// · Amortización anticipada (normativa de crédito al consumo; Banco de España, Portal del Cliente Bancario, 29/10/2026): compensación máxima del 1 % del
//   capital reembolsado si quedan más de 12 meses, o del 0,5 % si quedan 12 meses o menos.
const r2 = (v) => Math.round(v * 100) / 100;
export function cuota(C, tinPct, n) {
  if (!(C > 0) || !(n > 0)) return 0; const i = (tinPct || 0) / 1200;
  return i === 0 ? C / n : (C * i) / (1 - Math.pow(1 + i, -n));
}
// Importe máximo que se puede pedir con una cuota dada (la inversa de la cuota)
export function importeMax(q, tinPct, n) {
  if (!(q > 0) || !(n > 0)) return 0; const i = (tinPct || 0) / 1200;
  return i === 0 ? q * n : (q * (1 - Math.pow(1 + i, -n))) / i;
}
// TAE en % a partir de lo recibido neto y las cuotas (búsqueda por bisección del tipo mensual)
export function tae(C, q, n, gastosIni = 0) {
  const neto = C - (gastosIni || 0); if (!(neto > 0) || !(q > 0) || !(n > 0)) return null;
  const va = (r) => (r === 0 ? q * n : (q * (1 - Math.pow(1 + r, -n))) / r);
  if (va(0) < neto) return null;   // las cuotas no devuelven ni lo recibido: no hay TAE positiva
  let lo = 0, hi = 1;
  for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (va(m) > neto) lo = m; else hi = m; }
  return (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100;
}
// Cuadro de amortización mes a mes
export function cuadro(C, tinPct, n) {
  const i = (tinPct || 0) / 1200, q = cuota(C, tinPct, n); let pend = C; const filas = [];
  for (let k = 1; k <= n; k++) { const int = pend * i, am = Math.min(pend, q - int); pend = Math.max(0, pend - am); filas.push({ mes: k, cuota: q, intereses: int, amortizado: am, pendiente: pend }); }
  return filas;
}
// Simulación completa: comisión de apertura (% del importe y/o €) y otros gastos al firmar
export function simular({ importe, plazo, tin, aperturaPct = 0, aperturaEur = 0, otros = 0 }) {
  const C = Number(importe) || 0, n = Math.round(Number(plazo) || 0), q = cuota(C, tin, n);
  const apertura = C * (aperturaPct || 0) / 100 + (aperturaEur || 0), gastosIni = apertura + (otros || 0);
  const total = q * n, intereses = total - C;
  return { C, n, tin, cuota: q, apertura, otros: otros || 0, gastosIni, total, intereses, coste: intereses + gastosIni, tae: tae(C, q, n, gastosIni), cuadro: cuadro(C, tin, n) };
}
// Capacidad: cuota máxima por endeudamiento = ratio × ingresos − cuotas de deudas actuales
export function capacidad({ ingresos, deudas = 0, ratio = 0.35, ahorroMes = null }) {
  const porRatio = Math.max(0, (ratio || 0) * (ingresos || 0) - (deudas || 0));
  return { porRatio, prudente: ahorroMes == null ? porRatio : Math.max(0, Math.min(porRatio, ahorroMes)) };
}
// Endeudamiento resultante (todas las cuotas sobre los ingresos netos) y semáforo
export function endeudamiento(cuotaNueva, deudas, ingresos, ratio = 0.35) {
  const e = ingresos > 0 ? ((deudas || 0) + (cuotaNueva || 0)) / ingresos : Infinity;
  return { e, nivel: e <= ratio + 1e-9 ? "verde" : e <= 0.4 + 1e-9 ? "ambar" : "rojo" };
}
// Amortización anticipada de «extra» € al pagar la cuota del mes «mes»: compensación legal máxima y ahorro de intereses
// reduciendo el plazo (misma cuota) o reduciendo la cuota (mismo plazo)
export function anticipada(sim, mes, extra) {
  const F = sim.cuadro, m = Math.max(1, Math.min(sim.n - 1, Math.round(mes || 0))), fila = F[m - 1];
  if (!fila || !(extra > 0)) return null;
  const pend = fila.pendiente, X = Math.min(extra, pend), quedan = sim.n - m, i = sim.tin / 1200;
  const compensacion = X * (quedan > 12 ? 0.01 : 0.005), interesesRestantes = F.slice(m).reduce((s, f) => s + f.intereses, 0);
  const nuevo = pend - X;
  // reducir cuota: mismo número de meses restantes
  const qNueva = cuota(nuevo, sim.tin, quedan), intCuota = qNueva * quedan - nuevo;
  // reducir plazo: misma cuota, menos meses
  let nPlazo = 0, p = nuevo, intPlazo = 0; while (p > 0.005 && nPlazo < quedan) { const int = p * i; intPlazo += int; p = Math.max(0, p - (sim.cuota - int)); nPlazo++; }
  return { mes: m, pendiente: pend, amortiza: X, quedan, compensacion, porcentaje: quedan > 12 ? 1 : 0.5,
    reducirCuota: { cuota: qNueva, ahorro: interesesRestantes - intCuota }, reducirPlazo: { meses: nPlazo, ahorro: interesesRestantes - intPlazo }, ahorroNeto: Math.max(interesesRestantes - intPlazo, interesesRestantes - intCuota) - compensacion };
}
export const redondeo = r2;
