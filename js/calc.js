// Analítica, presupuesto e indicadores (mismas reglas que el libro de Excel).
import { stamp, round2 } from "./util.js";
import { PAGOS } from "./catalog.js";

const endOf = (d) => stamp(d, "23:59");
export const ymd = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
export const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (f(x) || 0), 0);

// Movimientos del registro con todos los atributos del concepto
export function enrich(recs, cat) {
  const cmap = new Map(cat.conceptos.map((c) => [c.nombre, c]));
  return recs.filter((r) => r.tipo === "registro" && !r.anulado).map((r) => {
    const c = cmap.get(r.concepto) || {};
    const tr = c.transaccion || "";
    const sen = tr === "Gasto" ? "Salida" : tr === "Ingreso" ? "Entrada" : c.sentido || "";
    return { ...r, st: stamp(r.fecha, r.hora), tr, sen, flow: sen === "Entrada" ? r.importe : sen === "Salida" ? -r.importe : 0,
      categoria: c.categoria || "", naturaleza: c.naturaleza || "", tipoOp: c.tipoOp || "", grupo: c.grupo || "", periodicidad: c.periodicidad || "", bloque: c.bloque || "", existe: !!c.nombre };
  }).sort((a, b) => a.st - b.st);
}
export function analytics(base, recs, cat, opts = {}) {
  const now = opts.now || new Date(); const y = opts.year || now.getFullYear();
  const reg = enrich(recs, cat);
  const todayStr = ymd(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const T = (d) => endOf(d);
  const accBal = (c, Tm) => (c.tipo === "Corretaje" ? base.valueAt(c.nombre, Tm) : (c.capital || 0) + sum(reg.filter((r) => r.cuenta === c.nombre && r.st <= Tm), (r) => r.flow));
  const patrimonioAt = (Tm) => round2(sum(cat.cuentas, (c) => accBal(c, Tm)));
  const inYear = reg.filter((r) => r.fecha.startsWith(y + "-"));
  const ing = (rs) => round2(sum(rs.filter((r) => r.tr === "Ingreso"), (r) => r.importe));
  const gas = (rs) => round2(sum(rs.filter((r) => r.tr === "Gasto"), (r) => r.importe));
  const curY = y === now.getFullYear(); const lastM = curY ? now.getMonth() + 1 : y < now.getFullYear() ? 12 : 0;
  const startPrev = T(ymd(y - 1, 12, 31));
  const pIni = patrimonioAt(startPrev);
  let acum = 0;
  const meses = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1, pre = `${y}-${String(m).padStart(2, "0")}`; const rs = inYear.filter((r) => r.fecha.startsWith(pre));
    const fut = m > lastM; const a = ing(rs), g = gas(rs); if (!fut) acum += a - g;
    return { m, fut, ingresos: a, gastos: g, ahorro: round2(a - g), tasa: a > 0 ? (a - g) / a : null, acumulado: fut ? null : round2(acum),
      patrimonio: fut ? null : patrimonioAt(T(m === lastM && curY ? todayStr : ymd(y, m, lastDay(y, m)))), ops: rs.length };
  });
  const byDay = (rs, f) => { const d = {}; rs.forEach((r) => (d[r.fecha] = (d[r.fecha] || 0) + f(r))); const e = Object.entries(d).sort((a, b) => b[1] - a[1])[0]; return e ? { fecha: e[0], valor: round2(e[1]) } : null; };
  const gastoDia = (rs) => byDay(rs.filter((r) => r.tr === "Gasto"), (r) => r.importe), opsDia = (rs) => byDay(rs, () => 1);
  const groupSum = (rs, key, tr) => { const o = {}; rs.filter((r) => r.tr === tr).forEach((r) => (o[r[key] || "(Sin asignar)"] = (o[r[key] || "(Sin asignar)"] || 0) + r.importe)); return Object.entries(o).map(([k, v]) => ({ k, v: round2(v) })).sort((a, b) => b.v - a.v); };
  const ingY = ing(inYear), gasY = gas(inYear);
  const mesMax = meses.filter((m) => !m.fut && m.gastos > 0).sort((a, b) => b.gastos - a.gastos)[0] || null;
  const cm = now.getMonth() + 1, curPre = `${now.getFullYear()}-${String(cm).padStart(2, "0")}`, curRs = reg.filter((r) => r.fecha.startsWith(curPre));
  const pFin = patrimonioAt(T(curY ? todayStr : ymd(y, 12, 31)));
  const conceptosGasto = groupSum(inYear, "concepto", "Gasto");
  const nec = sum(inYear.filter((r) => r.tr === "Gasto" && r.bloque === "Necesidad"), (r) => r.importe), des = sum(inYear.filter((r) => r.tr === "Gasto" && r.bloque === "Deseo"), (r) => r.importe);
  const sinBloque = sum(inYear.filter((r) => r.tr === "Gasto" && r.bloque !== "Necesidad" && r.bloque !== "Deseo"), (r) => r.importe);
  const cuentas = cat.cuentas.map((c) => { const ini = round2(accBal(c, startPrev)), act = round2(accBal(c, 1e12)); return { ...c, inicioAno: ini, actual: act, variacion: round2(act - ini) }; });
  return {
    y, reg, inYear, meses, lastM, patrimonioAt, accBal, pIni, pFin, ingY, gasY, ahoY: round2(ingY - gasY),
    ops: inYear.length, mesMax, diaMax: gastoDia(inYear), cuentas,
    mes: { m: cm, ingresos: ing(curRs), gastos: gas(curRs), ahorro: round2(ing(curRs) - gas(curRs)), diaGasto: gastoDia(curRs), diaOps: opsDia(curRs), ops: curRs.length },
    gastosCat: groupSum(inYear, "categoria", "Gasto"), ingresosCat: groupSum(inYear, "categoria", "Ingreso"),
    regla: { necesidades: round2(nec), deseos: round2(des), sinClasificar: round2(sinBloque), ahorro: round2(ingY - gasY) },
    topConceptos: conceptosGasto.slice(0, 8).map((x) => ({ ...x, pct: gasY ? x.v / gasY : 0, media: lastM ? x.v / lastM : 0 })),
    todayStr, groupSum, ing, gas,
  };
}

// ------------------------------------------------------------------ suscripciones
export const costeAnual = (s) => round2((s.cuantia || 0) * (PAGOS[s.pago] || 12));
export function subsInfo(s, reg, todayStr) {
  const charges = reg.filter((r) => r.concepto === s.concepto && (!s.cuenta || r.cuenta === s.cuenta) && r.tr === "Gasto").sort((a, b) => a.st - b.st);
  const y1 = new Date(todayStr); y1.setFullYear(y1.getFullYear() - 1); const lim = y1.toISOString().slice(0, 10);
  let prev = null; const cargos = charges.map((r) => { const o = { id: r.id, fecha: r.fecha, importe: r.importe, cuenta: r.cuenta, cambio: prev != null && Math.abs(r.importe - prev) > 0.004 ? round2(r.importe - prev) : 0 }; prev = r.importe; return o; });
  const ult = cargos[cargos.length - 1] || null; const avisos = [];
  if (!s.concepto) avisos.push("Sin concepto vinculado");
  if (s.estado === "Baja" && s.baja && charges.some((r) => r.fecha > s.baja)) avisos.push("Cargos posteriores a la baja");
  if (s.estado === "Activa" && ult && Math.abs(ult.importe - s.cuantia) > 0.004) avisos.push(`El último cargo (${ult.importe.toFixed(2)} €) no coincide con la cuantía`);
  if (!s.cuantia) avisos.push("Falta la cuantía");
  return { cargos, ultimo: ult, ult12: round2(sum(charges.filter((r) => r.fecha > lim), (r) => r.importe)), mensual: s.estado === "Activa" ? round2(costeAnual(s) / 12) : 0, anual: costeAnual(s), avisos };
}

// ------------------------------------------------------------------ presupuesto del año siguiente
export function budget(an, cat) {
  const cfg = cat.cfg; const yb = +cfg.anoBase || an.y; const now = new Date();
  const fAnual = yb === now.getFullYear() ? 365 / (Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(yb, 0, 1)) / 864e5) + 1) : 1;
  const reg = an.reg; const real = (c, yy) => round2(sum(reg.filter((r) => r.concepto === c && r.tr === "Gasto" && r.fecha.startsWith(yy + "-")), (r) => r.importe));
  const subs = cat.suscripciones.filter((s) => s.estado === "Activa");
  const rows = cat.conceptos.filter((c) => c.transaccion === "Gasto").map((c) => {
    const rb = real(c.nombre, yb), ra = real(c.nombre, yb - 1); const sAct = subs.filter((s) => s.concepto === c.nombre);
    const manual = typeof c.presupuestoManual === "number" && isFinite(c.presupuestoManual);
    const incl = rb > 0 || sAct.length || manual;
    let origen, proy;
    if (c.estado === "Inactivo" || c.estado === "Suspendido") { origen = "Concepto en pausa"; proy = 0; }
    else if (sAct.length) { origen = "Suscripción"; proy = round2(sum(sAct, costeAnual)); }
    else if (!rb) { origen = "Sin gasto"; proy = 0; }
    else if (c.periodicidad === "Extraordinario") { origen = "Real (extraord.)"; proy = rb; }
    else { origen = "Anualizado"; proy = round2(rb * fAnual); }
    const base = manual ? c.presupuestoManual : proy;
    const just = manual ? `Importe fijado a mano (${fmt(c.presupuestoManual)} €/año).` : origen === "Suscripción" ? `Suscripción activa: ${sAct.map((s) => `${s.nombre} ${fmt(s.cuantia)} € ${s.pago.toLowerCase()}`).join(", ")}.`
      : origen === "Anualizado" ? `Gasto real ${yb} (${fmt(rb)} €)${fAnual !== 1 ? ` anualizado ×${fAnual.toFixed(3).replace(".", ",")}` : ""}.` : origen === "Real (extraord.)" ? `Gasto extraordinario: se repite el real de ${yb}.`
      : origen === "Concepto en pausa" ? `Concepto ${c.estado.toLowerCase()}: no se presupuesta.` : `Sin gasto en ${yb}.`;
    return { c, nombre: c.nombre, categoria: c.categoria, naturaleza: c.naturaleza, tipoOp: c.tipoOp, grupo: c.grupo, periodicidad: c.periodicidad, estado: c.estado, real: rb, anterior: ra, var: ra ? rb / ra - 1 : null, origen, proy, manual: manual ? c.presupuestoManual : null, base: round2(base), just, incl };
  }).filter((r) => r.incl);
  // factores por clasificación: objetivo € (reparte) o ajuste %
  const factor = {}; const groups = {};
  for (const [k] of [["categoria"], ["naturaleza"], ["tipoOp"], ["grupo"], ["periodicidad"]]) {
    factor[k] = {}; groups[k] = {};
    for (const q of cat.clasif[k] || []) { const b = sum(rows.filter((r) => r[k] === q.nombre), (r) => r.base);
      const f = typeof q.objetivo === "number" ? (b > 0 ? q.objetivo / b : 1) : typeof q.ajuste === "number" ? 1 + q.ajuste : 1; factor[k][q.nombre] = f; groups[k][q.nombre] = { q, base: round2(b), factor: f }; }
  }
  for (const r of rows) { r.factor = ["categoria", "naturaleza", "tipoOp", "grupo", "periodicidad"].reduce((p, k) => p * (r[k] && factor[k][r[k]] != null ? factor[k][r[k]] : 1), 1); r.final = round2(r.base * r.factor); r.dif = round2(r.final - r.real); }
  const asc = cfg.orden !== "Mayor a menor gasto"; rows.sort((a, b) => (asc ? a.real - b.real : b.real - a.real) || a.nombre.localeCompare(b.nombre));
  const subtotal = round2(sum(rows, (r) => r.final)), margen = round2(subtotal * (+cfg.margen || 0)), total = round2(subtotal + margen);
  const ingBase = round2(sum(reg.filter((r) => r.tr === "Ingreso" && r.fecha.startsWith(yb + "-")), (r) => r.importe));
  const ingProy = round2(ingBase * fAnual); const ingPrev = typeof cfg.ingresosPrevistos === "number" ? cfg.ingresosPrevistos : ingProy;
  const realBase = round2(sum(reg.filter((r) => r.tr === "Gasto" && r.fecha.startsWith(yb + "-")), (r) => r.importe));
  const view = (k) => Object.values(groups[k]).map((g) => { const rs = rows.filter((r) => r[k] === g.q.nombre); const res = round2(sum(rs, (r) => r.final));
    return { nombre: g.q.nombre, q: g.q, n: rs.length, real: round2(sum(rs, (r) => r.real)), base: g.base, ajuste: g.q.ajuste, objetivo: g.q.objetivo, factor: g.factor, resultante: res, desv: typeof g.q.objetivo === "number" ? round2(res - g.q.objetivo) : null }; })
    .concat((() => { const rs = rows.filter((r) => !r[k] || groups[k][r[k]] == null); return rs.length ? [{ nombre: "(Sin asignar)", n: rs.length, real: round2(sum(rs, (r) => r.real)), base: round2(sum(rs, (r) => r.base)), factor: 1, resultante: round2(sum(rs, (r) => r.final)) }] : []; })())
    .filter((g) => g.n || g.objetivo != null || g.ajuste != null);
  return { yb, fAnual, rows, subtotal, margen, total, ingPrev, ingProy, manualIng: typeof cfg.ingresosPrevistos === "number", realBase, proyTotal: round2(sum(rows, (r) => r.proy)), ahorro: round2(ingPrev - total), tasa: ingPrev > 0 ? (ingPrev - total) / ingPrev : null, view, porConceptos: round2(sum(rows, (r) => r.base)) };
}
const fmt = (v) => (v ?? 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
