// Tendencia del patrimonio a 12 meses (funciones puras).
// Dos estimaciones complementarias:
//  · Tendencia: recta de mínimos cuadrados sobre el patrimonio al cierre de los últimos 12 meses completos y el de hoy
//    (incluye todo: ahorro, revalorización de inversiones, compras grandes…). Se acompaña de un intervalo de predicción
//    del 80 % de la regresión lineal. La previsión parte del patrimonio real de hoy y avanza con la pendiente de la recta: ŷ ± t · s · √(1 + 1/n + (x − x̄)² / Sxx).
//  · Según el ahorro medio: patrimonio de hoy + ahorro medio mensual (ingresos − gastos netos de los últimos 12 meses
//    completos, sin traspasos ni inversiones) × meses. No incluye la revalorización de las inversiones.
// Índice de crecimiento = 12 × pendiente mensual de la tendencia ÷ patrimonio de hoy (crecimiento anual esperado, en %).
// Lectura respecto al IPC: ≥ IPC → sube (gana poder adquisitivo); entre 0 y el IPC → se estabiliza; < 0 → baja.
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIA = 864e5, MES = 30.436875;   // días medios por mes (365,2425 / 12)
// t de Student para un intervalo bilateral del 80 % (cuantil 0,90), según grados de libertad
const T80 = [null, 3.078, 1.886, 1.638, 1.533, 1.476, 1.44, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356, 1.35, 1.345, 1.341];
const t80 = (df) => (df < 1 ? null : T80[df] ?? 1.33);

export function regresion(pts) {
  const n = pts.length, mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0), sxy = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  const sse = pts.reduce((s, p) => s + (p.y - (a + b * p.x)) ** 2, 0), sst = pts.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const se = n > 2 ? Math.sqrt(sse / (n - 2)) : 0, r2 = sst > 0 ? 1 - sse / sst : 1;
  const banda = (x) => (n > 2 ? t80(n - 2) * se * Math.sqrt(1 + 1 / n + (sxx ? (x - mx) ** 2 / sxx : 0)) : 0);
  return { a, b, se, r2, n, mx, sxx, f: (x) => a + b * x, banda };
}

export function estadoIndice(I, ipc) {
  if (I == null || !isFinite(I)) return null;
  return I >= ipc ? "sube" : I >= 0 ? "estable" : "baja";
}

export function tendencia(E, ipc = 0, now = new Date()) {
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const primero = E.L.length ? E.L[0].fecha : null;
  if (!primero) return { ok: false, motivo: "No hay movimientos en el registro." };
  const pts = [];
  for (let i = 12; i >= 1; i--) {
    const fin = new Date(hoy.getFullYear(), hoy.getMonth() - i + 1, 0);   // último día del mes, i meses atrás
    if (iso(fin) < primero) continue;
    pts.push({ x: (fin - hoy) / DIA / MES, y: E.patrimonioDay(iso(fin)), et: `${MES3[fin.getMonth()]} ${String(fin.getFullYear()).slice(2)}`, fecha: iso(fin) });
  }
  const P0 = E.patrimonioDay(iso(hoy));
  pts.push({ x: 0, y: P0, et: "Hoy", fecha: iso(hoy) });
  // Ahorro medio de los meses completos con datos (mismo criterio que los demás análisis: ingresos − gastos, sin traspasos)
  const meses = pts.filter((p) => p.x < 0).map((p) => E.totals(`${p.fecha.slice(0, 8)}01`, p.fecha));
  const aho = meses.length ? meses.reduce((s, t) => s + t.aho, 0) / meses.length : null;
  if (pts.length < 4) return { ok: false, motivo: `Hacen falta al menos 3 meses completos de datos (hay ${pts.length - 1}).`, P0, aho, pts };
  const R = regresion(pts);
  const fut = Array.from({ length: 12 }, (_, k) => { const m = k + 1, d = new Date(hoy.getFullYear(), hoy.getMonth() + m, hoy.getDate());
    const tend = P0 + R.b * m; return { m, et: `${MES3[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, tend, bajo: tend - R.banda(m), alto: tend + R.banda(m), flujo: aho == null ? null : P0 + aho * m }; });
  const I = P0 > 0 ? (12 * R.b) / P0 : null, Iflujo = P0 > 0 && aho != null ? (12 * aho) / P0 : null;
  const necesario = P0 > 0 ? (ipc * P0) / 12 : null;   // aumento mensual mínimo para crecer al ritmo del IPC
  return { ok: true, pts, fut, R, P0, aho, I, Iflujo, ipc, estado: estadoIndice(I, ipc), estadoFlujo: estadoIndice(Iflujo, ipc), necesario,
    fiable: R.r2 >= 0.5 && pts.length >= 7, P12: P0 + R.b * 12, meses: meses.length };
}
