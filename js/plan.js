// Plan de ahorro (funciones puras).
// Escenario: la nómina entra en una cuenta principal y desde ella se hacen cada mes unos repartos programados
// (a remuneradas, a inversión, a una cuenta ordinaria de gastos…) y algunos gastos fijos. La transferencia a la cuenta
// de gastos es la que se quiere ir reduciendo, recortando los gastos que se pagan desde esa cuenta.
//
// · Meses de análisis: los últimos 12 completos. Cada «mes» va del día 6 al día 5 del mes siguiente, para que una
//   transferencia de fin de mes hecha los primeros días del siguiente cuente en el mes que cierra.
// · Reparto programado hacia una cuenta: el importe que se repite (±2 %) en al menos la mitad de los meses. Lo que se
//   transfiere de más en un mes son «apoyos». Real medio = todo lo transferido ÷ número de meses.
// · Gasto fijo desde la cuenta principal: un concepto de gasto presente en al menos la mitad de los meses con importes
//   parecidos (±10 % de la mediana).
// · Consumo de la cuenta de gastos = todo lo que sale de ella menos lo que entra que no venga de la cuenta principal.
// · Simulación (sin revalorización de inversiones): patrimonio + ahorro medio mensual × meses; con recortes, el ahorro
//   aumenta lo que baje el consumo de la cuenta de gastos. Pasar menos dinero entre cuentas propias no cambia por sí
//   solo el patrimonio: lo cambia gastar menos.
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const r2 = (x) => Math.round(x * 100) / 100;
const mediana = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
export const ARRASTRE = 5;
export const PLAN_DEF = { principal: "", gastos: "", horizonte: 6, dim: "concepto", transferencia: null, overrides: {}, manuales: [], objetivos: {} };

// Cuentas sugeridas: principal = la que más ingresos recibe; gastos = la cuenta ordinaria que más transferencias recibe de ella
export function sugerirCuentas(E) {
  const ing = new Map(); for (const x of E.L) if (E.isIng(x)) ing.set(x.cuenta, (ing.get(x.cuenta) || 0) + x.imp);
  const principal = [...ing].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const tipo = new Map(E.cuentas.map((c) => [c.nombre, c.tipoCuenta || "Ordinaria"]));
  const cnt = new Map(); for (const t of transferencias(E, principal, null)) if (tipo.get(t.cuenta) === "Ordinaria") cnt.set(t.cuenta, (cnt.get(t.cuenta) || 0) + 1);
  return { principal, gastos: [...cnt].sort((a, b) => b[1] - a[1])[0]?.[0] || "" };
}

// Entradas en otras cuentas que vienen de «origen» (traspaso emparejado, o salida y entrada del mismo día e importe)
export function transferencias(E, origen, destino) {
  if (!origen) return [];
  const porGrupo = new Map(); for (const x of E.L) if (x.r.grupo) { if (!porGrupo.has(x.r.grupo)) porGrupo.set(x.r.grupo, []); porGrupo.get(x.r.grupo).push(x); }
  const usados = new Set(), out = [], salidas = E.L.filter((y) => y.cuenta === origen && y.flow < 0 && !E.isGas(y));
  for (const x of E.L) {
    if (x.flow <= 0 || x.cuenta === origen || (destino && x.cuenta !== destino) || E.isIng(x)) continue;
    let par = null;
    if (x.r.grupo) par = (porGrupo.get(x.r.grupo) || []).find((y) => y !== x && y.cuenta === origen && y.flow < 0);
    else par = salidas.find((y) => !usados.has(y.id) && !y.r.grupo && y.fecha === x.fecha && Math.abs(y.imp - x.imp) < 0.005);
    if (par) { usados.add(par.id); out.push(x); }
  }
  return out;
}

// Últimos 12 meses completos (del día 6 al día 5 del mes siguiente), desde el primer movimiento de las cuentas dadas
export function ventanas(E, cuentas, now = new Date(), n = 12) {
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate()), out = [];
  const primero = E.L.find((x) => cuentas.includes(x.cuenta))?.fecha; if (!primero) return out;
  for (let i = n + 1; i >= 1; i--) {
    const ini = new Date(hoy.getFullYear(), hoy.getMonth() - i, ARRASTRE + 1), fin = new Date(hoy.getFullYear(), hoy.getMonth() - i + 1, ARRASTRE);
    if (fin >= hoy || iso(fin) < primero) continue;
    const d0 = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    out.push({ et: `${MES3[d0.getMonth()]} ${String(d0.getFullYear()).slice(2)}`, desde: iso(ini), hasta: iso(fin) });
  }
  return out.slice(-n);
}
const enVentana = (V, f) => V.findIndex((v) => f >= v.desde && f <= v.hasta);

// Repartos desde la cuenta principal: traspasos por cuenta de destino y gastos fijos
export function repartos(E, principal, V, cfg = {}) {
  if (!principal || !V.length) return [];
  const nV = V.length, tipo = new Map(E.cuentas.map((c) => [c.nombre, c.tipoCuenta || "Ordinaria"])), out = [];
  const porDest = new Map();
  for (const t of transferencias(E, principal, null)) { const i = enVentana(V, t.fecha); if (i < 0) continue; if (!porDest.has(t.cuenta)) porDest.set(t.cuenta, []); porDest.get(t.cuenta).push({ i, fecha: t.fecha, imp: t.imp }); }
  for (const [dest, xs] of porDest) {
    // importe que se repite en más meses (±2 %)
    let A = null, mejor = 0;
    for (const c of xs) { const meses = new Set(xs.filter((y) => Math.abs(y.imp - c.imp) <= c.imp * 0.02).map((y) => y.i)).size; if (meses > mejor || (meses === mejor && c.imp < A)) { mejor = meses; A = c.imp; } }
    const detectado = mejor >= Math.max(2, Math.ceil(nV / 2)) ? r2(A) : null;
    const porMes = Array.from({ length: nV }, () => []); xs.forEach((y) => porMes[y.i].push(y));
    const detalle = []; let apoyos = 0, nApoyos = 0, mesesApoyo = 0;
    porMes.forEach((ms, i) => { let prog = false, extraMes = 0;
      [...ms].sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((y) => { const esProg = detectado != null && !prog && Math.abs(y.imp - detectado) <= detectado * 0.02; if (esProg) prog = true; else { apoyos += y.imp; nApoyos++; extraMes += y.imp; }
        detalle.push({ mes: V[i].et, fecha: y.fecha, imp: y.imp, apoyo: !esProg }); });
      if (extraMes > 0) mesesApoyo++; });
    const key = "t:" + dest, programado = cfg.overrides?.[key] ?? detectado, real = r2(xs.reduce((s, y) => s + y.imp, 0) / nV);
    out.push({ key, clase: "traspaso", destino: dest, tipoCuenta: tipo.get(dest) || "Ordinaria", detectado, programado, real, apoyosMes: detectado != null ? r2(apoyos / nV) : null, nApoyos: detectado != null ? nApoyos : null, mesesApoyo, detalle, nMeses: new Set(xs.map((y) => y.i)).size });
  }
  // gastos fijos pagados desde la cuenta principal
  const porConc = new Map();
  for (const x of E.L) { if (x.cuenta !== principal || !E.isGas(x)) continue; const i = enVentana(V, x.fecha); if (i < 0) continue; if (!porConc.has(x.concepto)) porConc.set(x.concepto, Array(nV).fill(0)); porConc.get(x.concepto)[i] += x.imp; }
  for (const [conc, ms] of porConc) {
    const con = ms.filter((v) => v > 0), med = mediana(con);
    if (con.length < Math.max(2, Math.ceil(nV / 2)) || con.some((v) => Math.abs(v - med) > med * 0.1)) continue;
    const key = "g:" + conc;
    out.push({ key, clase: "gasto", destino: conc, tipoCuenta: "Gasto fijo", detectado: r2(med), programado: cfg.overrides?.[key] ?? r2(med), real: r2(ms.reduce((s, v) => s + v, 0) / nV), nMeses: con.length });
  }
  for (const m of cfg.manuales || []) out.push({ key: "m:" + m.destino, clase: "manual", destino: m.destino, tipoCuenta: m.tipo || "Manual", detectado: null, programado: m.importe, real: null, manual: true });
  const orden = { traspaso: 0, gasto: 1, manual: 2 };
  return out.sort((a, b) => orden[a.clase] - orden[b.clase] || (b.programado ?? b.real ?? 0) - (a.programado ?? a.real ?? 0));
}

// Consumo de la cuenta de gastos desglosado por concepto o categoría (media mensual y total del periodo)
export function consumoCuenta(E, cuenta, principal, V, dim = "concepto") {
  const nV = V.length; if (!cuenta || !nV) return null;
  const desde = V[0].desde, hasta = V[nV - 1].hasta;
  const xs = E.L.filter((x) => x.cuenta === cuenta && x.fecha >= desde && x.fecha <= hasta);
  const deP = new Set(transferencias(E, principal, cuenta).map((t) => t.id));
  const g = new Map(); let gastos = 0;
  for (const x of xs) { if (!E.isGas(x)) continue; const k = x[dim] || "(sin " + (dim === "concepto" ? "concepto" : "categoría") + ")"; if (!g.has(k)) g.set(k, { nombre: k, total: 0, meses: new Set() }); const o = g.get(k); o.total += x.imp; o.meses.add(enVentana(V, x.fecha)); gastos += x.imp; }
  const recibido = xs.filter((x) => deP.has(x.id)).reduce((s, x) => s + x.imp, 0);
  const saldoIni = E.balanceDay(cuenta, iso(new Date(new Date(desde).getTime() - 864e5))), saldoFin = E.balanceDay(cuenta, hasta);
  const consumo = recibido - (saldoFin - saldoIni);                       // todo lo que se ha ido, neto de otras entradas
  const filas = [...g.values()].map((o) => ({ nombre: o.nombre, media: r2(o.total / nV), total: r2(o.total), meses: o.meses.size })).sort((a, b) => b.media - a.media);
  const otros = r2((consumo - gastos) / nV);
  if (Math.abs(otros) >= 0.01) filas.push({ nombre: "Otros movimientos netos", otros: true, media: otros, total: r2(consumo - gastos), meses: null });
  return { filas, consumoMes: r2(consumo / nV), consumoTotal: r2(consumo), recibidoMes: r2(recibido / nV), nV, saldo: r2(E.balanceDay(cuenta, iso(new Date()))) };
}

// Simulación del patrimonio a «h» meses: como ahora y con la transferencia y los gastos objetivo
export function simular(E, { V, h, consumoActual, consumoObjetivo, transfActual, transfNueva, saldoGastos }, now = new Date()) {
  const P0 = r2(E.patrimonioDay(iso(now))), tot = V.map((v) => E.totals(v.desde, v.hasta)), ahorro = tot.length ? r2(tot.reduce((s, t) => s + t.aho, 0) / tot.length) : 0;
  const recorte = r2(consumoActual - consumoObjetivo), filas = [];
  for (let t = 0; t <= h; t++) { const d = new Date(now.getFullYear(), now.getMonth() + t, 1);
    filas.push({ t, et: t ? `${MES3[d.getMonth()]} ${String(d.getFullYear()).slice(2)}` : "Hoy", base: r2(P0 + ahorro * t), escenario: r2(P0 + (ahorro + recorte) * t),
      saldoGastos: r2(saldoGastos + (transfNueva - consumoObjetivo) * t), quedaPrincipal: r2((transfActual - transfNueva) * t) }); }
  const deficit = r2(consumoObjetivo - transfNueva);   // > 0: la cuenta de gastos pierde dinero cada mes
  const mesesHastaCero = deficit > 0 ? Math.floor(saldoGastos / deficit) : null;
  return { P0, ahorro, recorte, filas, deficit, mesesHastaCero, ganancia: r2(recorte * h) };
}
