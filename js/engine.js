// Motor de cálculo: replica las fórmulas del libro (saldos, patrimonio, análisis, presupuesto, indicadores e inversión).
import { stamp, round2 } from "./util.js";
import { effects, PAGOS, PRESUP_LISTAS, LISTAS } from "./db.js";

const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const endOfMonth = (y, m) => iso(new Date(y, m + 1, 0));
const dayStamp = (f) => stamp(f, "23:59");
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (f(x) || 0), 0);

export function engine(recs, cat, nowD = new Date()) {
  const E = { cat };
  const today = iso(nowD); E.today = today; const NOWST = stamp(today, `${pad(nowD.getHours())}:${pad(nowD.getMinutes())}`);
  const live = recs.filter((r) => !r.anulado);
  // ---------------------------------------------------------------- libro diario enriquecido
  const L = live.filter((r) => r.tipo === "registro").map((r) => {
    const c = cat.concepto.get(r.concepto); const ef = effects(cat, c);
    const imp = Number(r.importe) || 0;
    let control = "OK";
    if (!c) control = "Concepto no registrado"; else if (!cat.cuenta.has(r.cuenta)) control = "Cuenta no registrada"; else if (!(imp > 0)) control = "Importe no válido";
    else if (c.estado && c.estado !== "Activo") control = `Concepto ${c.estado.toLowerCase()}`;
    return { r, id: r.id, fecha: r.fecha, hora: r.hora || "", st: stamp(r.fecha, r.hora), y: +r.fecha.slice(0, 4), m: +r.fecha.slice(5, 7) - 1, cuenta: r.cuenta, concepto: r.concepto, imp, c,
      tr: c?.transaccion || "", categoria: c?.categoria || "", naturaleza: c?.naturaleza || "", tipoOp: c?.tipoOp || "", grupo: c?.grupo || "", periodicidad: c?.periodicidad || "",
      bloque: c?.bloque || "", fv: r.fv === "F" ? "Fijo" : r.fv === "V" ? "Variable" : c?.periodicidad === "Recurrente fijo" ? "Fijo" : "Variable", fvAuto: r.fv !== "F" && r.fv !== "V", sen: control === "Concepto no registrado" ? null : ef.sen, pat: control === "Importe no válido" ? "" : ef.pat, control,
      // un importe negativo o cero no cuenta (ni como gasto o ingreso ni en el saldo): queda como incidencia para corregirlo
      flow: control === "Importe no válido" ? 0 : ef.sen === "Entrada" ? imp : ef.sen === "Salida" ? -imp : 0 };
  }).sort((a, b) => a.st - b.st);
  E.L = L;
  const isIng = (x) => x.pat === "Suma", isGas = (x) => x.pat === "Resta";
  E.isIng = isIng; E.isGas = isGas;
  // ---------------------------------------------------------------- inversión (modelo de valoraciones)
  const ops = live.filter((r) => r.tipo === "operacion").map((r) => ({ ...r, st: stamp(r.fecha, r.hora), cuenta: cat.activo.get(r.activo)?.cuenta || "" }))
    .sort((a, b) => a.st - b.st || (a.creado || "").localeCompare(b.creado || ""));
  const vals = live.filter((r) => r.tipo === "valoracion").map((r) => ({ ...r, st: stamp(r.fecha, r.hora) })).sort((a, b) => a.st - b.st);
  E.ops = ops; E.vals = vals;
  const capital = (c) => Number(cat.cuenta.get(c)?.capital) || 0;
  const flowsBy = new Map(); for (const x of L) { if (!flowsBy.has(x.cuenta)) flowsBy.set(x.cuenta, []); flowsBy.get(x.cuenta).push(x); }
  const adj = (o) => (o.operacion === "Compra" || o.operacion.startsWith("Venta") ? -(o.comisiones || 0) : o.operacion === "Dividendo" ? (o.importe || 0) - (o.comisiones || 0) : 0);
  // Sumas acumuladas por cuenta y búsqueda binaria: el saldo en cualquier instante sale en O(log n) en lugar de recorrer
  // todos los movimientos (antes, el patrimonio tras cada anotación costaba un tiempo cuadrático con bróker).
  const acum = (arr, val) => { const st = new Float64Array(arr.length), cum = new Float64Array(arr.length); let a = 0; arr.forEach((x, i) => { a += val(x); st[i] = x.st; cum[i] = a; }); return { st, cum }; };
  const hasta = (P, T) => { if (!P) return 0; let lo = 0, hi = P.st.length; while (lo < hi) { const m = (lo + hi) >> 1; if (P.st[m] <= T) lo = m + 1; else hi = m; } return lo ? P.cum[lo - 1] : 0; };
  for (const xs of flowsBy.values()) xs.sort((p, q) => p.st - q.st);
  const PF = new Map([...flowsBy].map(([c, xs]) => [c, acum(xs, (x) => x.flow)]));
  const aport = (c, T) => capital(c) + hasta(PF.get(c), T);
  // ---- Activos: títulos, precios y valor. Con títulos y precio (compras/ventas con unidades y «precios» anotados) el valor
  // es títulos × último precio; sin ellos (datos antiguos) se usa la última valoración en euros del activo más lo comprado/vendido después.
  const opsA = new Map(); for (const o of ops) { if (!opsA.has(o.activo)) opsA.set(o.activo, []); opsA.get(o.activo).push(o); }
  const valsA = new Map(); for (const v of vals) if (v.activo) { if (!valsA.has(v.activo)) valsA.set(v.activo, []); valsA.get(v.activo).push(v); }
  const conTitulos = (a) => { const os = (opsA.get(a) || []).filter((o) => o.operacion !== "Dividendo"); return os.length > 0 && os.every((o) => o.unidades > 0 || o.operacion === "Venta total"); };
  const precios = new Map();
  const preciosDe = (a) => { if (!precios.has(a)) precios.set(a, [
      ...(opsA.get(a) || []).filter((o) => o.unidades > 0 && o.operacion !== "Dividendo").map((o) => ({ st: o.st, precio: (o.precio ?? o.importe / o.unidades), fecha: o.fecha, hora: o.hora, origen: o.operacion, creado: o.creado || "" })),
      ...(valsA.get(a) || []).filter((v) => v.precio != null).map((v) => ({ st: v.st, precio: v.precio, fecha: v.fecha, hora: v.hora, origen: "Precio", id: v.id, creado: v.creado || "" }))].sort((x, y) => x.st - y.st || x.creado.localeCompare(y.creado))); return precios.get(a); };
  const ultimo = (arr, T, f = () => true) => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].st <= T && f(arr[i])) return arr[i]; return null; };
  // Estado de un activo en el instante T: títulos, coste pendiente (precio medio), realizado, dividendos y comisiones
  // Memorizados por (activo, instante): sin esto, cada «Venta parcial» sin títulos recalculaba toda la historia anterior
  // dos veces y el coste se duplicaba con cada venta (crecimiento exponencial).
  const memoE = new Map(), memoV = new Map();
  function estadoActivo(a, T) { const k = a + "\u0001" + T; let r = memoE.get(k); if (!r) { r = estadoActivo0(a, T); memoE.set(k, r); } return r; }
  function valorActivo(a, T) { const k = a + "\u0001" + T; let r = memoV.get(k); if (r === undefined) { r = valorActivo0(a, T); memoV.set(k, r); } return r; }
  function estadoActivo0(a, T) {
    let u = 0, coste = 0, comprado = 0, realizado = 0, div = 0, com = 0; const os = (opsA.get(a) || []).filter((o) => o.st <= T);
    for (const o of os) {
      com += o.comisiones || 0;
      if (o.operacion === "Compra") { coste += o.importe + (o.comisiones || 0); comprado += o.importe + (o.comisiones || 0); u += o.unidades || 0; }
      else if (o.operacion === "Dividendo") div += o.importe - (o.comisiones || 0);
      else {
        let f = 1;
        if (o.operacion === "Venta parcial") f = o.unidades > 0 && u > 0 ? Math.min(1, o.unidades / u) : (() => { const antes = valorActivo(a, o.st - 1e-6); return antes > 0 ? Math.min(1, o.importe / antes) : 1; })();
        const cv = coste * f; realizado += o.importe - (o.comisiones || 0) - cv; coste -= cv; u = o.operacion === "Venta total" ? 0 : Math.max(0, u - (o.unidades || 0));
      }
    }
    return { u, coste: coste < 0.005 ? 0 : coste, comprado, realizado, div, com, nops: os.length };
  }
  // Activo llevado por importe (sin títulos: compras anotadas solo en euros, como suele hacerse con las criptomonedas, o importadas
  // del libro de Excel): cada valoración es lo que vale la posición en euros. Si es un «precio» (la 2.27 lo guardaba así desde
  // «Precio de un activo», y se ignoraba), ese número es el valor de la posición: es lo único que puede significar sin títulos.
  const valorDe = (v) => (v.precio != null && v.valor == null ? v.precio : v.valor);
  function valorActivo0(a, T) {
    const st = estadoActivo(a, T); if (st.coste <= 0 && st.u <= 0) return 0;
    const tit = conTitulos(a), lp = tit ? ultimo(preciosDe(a), T) : null, leg = ultimo(valsA.get(a) || [], T, (v) => !tit || v.precio == null);
    if (tit && lp && (!leg || lp.st >= leg.st)) return st.u * lp.precio;
    if (!leg) return st.coste;
    const os = (opsA.get(a) || []).filter((o) => o.st > leg.st && o.st <= T);
    return Math.max(0, (Number(valorDe(leg)) || 0) + sum(os.filter((x) => x.operacion === "Compra"), (x) => x.importe) - sum(os.filter((x) => x.operacion.startsWith("Venta")), (x) => x.importe));
  }
  const actC = new Map(); for (const x of cat.activos) { if (!actC.has(x.cuenta)) actC.set(x.cuenta, []); actC.get(x.cuenta).push(x.nombre); }
  const activosDe = (c) => actC.get(c) || [];
  // Efectivo del bróker: lo aportado menos lo invertido, más lo vendido y los dividendos (todo neto de comisiones)
  const opsC = new Map(); for (const o of [...ops].sort((p, q) => p.st - q.st)) { if (!opsC.has(o.cuenta)) opsC.set(o.cuenta, []); opsC.get(o.cuenta).push(o); }
  const PE = new Map([...opsC].map(([c, os]) => [c, acum(os, (o) => (o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0)))]));
  const PA = new Map([...opsC].map(([c, os]) => [c, acum(os, adj)]));
  const valsC = new Map(); for (const v of vals) if (!v.activo) { if (!valsC.has(v.cuenta)) valsC.set(v.cuenta, []); valsC.get(v.cuenta).push(v); }
  const efectivoAt = (c, T) => aport(c, T) + hasta(PE.get(c), T);
  // Valor de una cuenta de corretaje: si la última valoración de la cuenta entera es igual o más reciente que cualquier precio
  // o valoración de sus activos, se parte de ella; si no, efectivo + valor de cada activo.
  function valueAt(c, T) {
    const v0 = ultimo(valsC.get(c) || [], T);
    let tA = -Infinity; for (const a of activosDe(c)) { const x = ultimo(valsA.get(a) || [], T); if (x && x.st > tA) tA = x.st; }
    if (v0 && v0.st >= tA) return v0.valor + (hasta(PF.get(c), T) - hasta(PF.get(c), v0.st)) + (hasta(PA.get(c), T) - hasta(PA.get(c), v0.st));
    if (!v0 && tA === -Infinity && !activosDe(c).some(conTitulos)) return aport(c, T) + hasta(PA.get(c), T);
    return efectivoAt(c, T) + sum(activosDe(c), (a) => valorActivo(a, T));
  }
  E.efectivoAt = efectivoAt; E.estadoActivo = estadoActivo; E.valorActivo = valorActivo; E.preciosDe = preciosDe; E.conTitulos = conTitulos;
  E.aportAt = aport; E.valueAt = valueAt;
  const isBroker = (c) => cat.cuenta.get(c)?.tipoCuenta === "Corretaje";
  // saldo de una cuenta al final del día D (o en el instante T)
  E.balanceAt = (c, T) => (isBroker(c) ? valueAt(c, T) : aport(c, T));
  E.balanceDay = (c, d) => E.balanceAt(c, dayStamp(d));
  E.patrimonioDay = (d) => round2(sum(cat.cuentas, (c) => E.balanceDay(c.nombre, d)));
  // Patrimonio total justo después de cada anotación (registro, operación o valoración): suma de todas las cuentas en
  // ese instante, con el mismo criterio que E.patrimonioDay. Las anotaciones con el mismo instante (p. ej. las dos filas
  // de un traspaso) comparten valor, el de después de todas ellas, para no mostrar saltos intermedios ficticios.
  E.patrimonioMovs = () => {
    const nb = new Set(cat.cuentas.filter((c) => !isBroker(c.nombre)).map((c) => c.nombre)), bro = cat.cuentas.filter((c) => isBroker(c.nombre)).map((c) => c.nombre);
    const evs = [...L.map((x) => ({ id: x.id, st: x.st, f: nb.has(x.cuenta) ? x.flow : 0 })), ...E.ops.map((o) => ({ id: o.id, st: o.st, f: 0 })), ...E.vals.map((v) => ({ id: v.id, st: v.st, f: 0 }))].sort((a, b) => a.st - b.st);
    let run = sum([...nb], capital); const out = new Map();
    for (let i = 0; i < evs.length;) { let j = i; while (j < evs.length && evs[j].st === evs[i].st) run += evs[j++].f;
      const p = round2(run + sum(bro, (c) => valueAt(c, evs[i].st))); for (let k = i; k < j; k++) out.set(evs[k].id, p); i = j; }
    return out;
  };
  // ---------------------------------------------------------------- cuentas
  E.cuentas = cat.cuentas.map((c) => {
    const xs = flowsBy.get(c.nombre) || [];
    const ent = sum(xs.filter((x) => x.sen === "Entrada"), (x) => x.imp), sal = sum(xs.filter((x) => x.sen === "Salida"), (x) => x.imp);
    // saldo de hoy (como en el resto de la app); lo anotado con fecha futura se muestra aparte
    const saldo = round2(E.balanceDay(c.nombre, today)), saldoFinal = round2(E.balanceAt(c.nombre, 1e12));
    const ult = xs.length ? xs[xs.length - 1].fecha : "";
    let aviso = "OK";
    if (cat.cuentas.filter((k) => k.nombre === c.nombre).length > 1) aviso = "Nombre duplicado"; else if (!c.estado) aviso = "Falta estado";
    else if (c.estado === "Baja" && !c.baja) aviso = "Falta fecha de baja"; else if (c.estado === "Baja" && Math.abs(saldo) > 0.004) aviso = "Cuenta de baja con saldo";
    else if (c.estado === "Baja" && c.baja && xs.some((x) => x.fecha > c.baja)) aviso = "Movimientos posteriores a la baja";
    return { ...c, entradas: round2(ent), salidas: round2(sal), saldo, futuro: round2(saldoFinal - saldo), movimientos: xs.length, ultimo: ult, aviso };
  });
  E.patrimonio = round2(sum(E.cuentas, (c) => c.saldo));
  E.cuentas.forEach((c) => (c.peso = E.patrimonio ? c.saldo / E.patrimonio : null));
  E.capitalTotal = sum(cat.cuentas, (c) => Number(c.capital) || 0);
  // ---------------------------------------------------------------- periodos
  // Movimientos de un periodo: L ordenado por fecha (estable, conserva el orden por instante) y dos búsquedas binarias,
  // en lugar de recorrer todo el libro en cada consulta (E.year hace 13, E.patrimony una por año)
  const LF = L.map((x, i) => [x, i]).sort((p, q) => (p[0].fecha < q[0].fecha ? -1 : p[0].fecha > q[0].fecha ? 1 : p[1] - q[1])).map((p) => p[0]);
  const corte = (f, incl) => { let lo = 0, hi = LF.length; while (lo < hi) { const m = (lo + hi) >> 1; if (incl ? LF[m].fecha <= f : LF[m].fecha < f) lo = m + 1; else hi = m; } return lo; };
  E.range = (a, b) => (a > b ? [] : LF.slice(corte(a, false), corte(b, true)));
  E.totals = (a, b) => { const xs = E.range(a, b); const ing = round2(sum(xs.filter(isIng), (x) => x.imp)), gas = round2(sum(xs.filter(isGas), (x) => x.imp)); return { ing, gas, aho: round2(ing - gas), n: xs.length, xs }; };
  // Meses transcurridos de un año, con el mismo criterio en toda la aplicación: 12 en años pasados, 0 en futuros y, en el año
  // en curso, los días transcurridos (incluido hoy) ÷ días del año × 12. Así una media mensual no cuenta como entero un mes que
  // aún no ha terminado ni divide entre meses que todavía no han llegado.
  E.mesesDe = (y) => { const Y = nowD.getFullYear(); if (y < Y) return 12; if (y > Y) return 0;
    const dias = Math.round((new Date(Y, nowD.getMonth(), nowD.getDate()) - new Date(Y, 0, 1)) / 86400000) + 1, total = Math.round((new Date(Y + 1, 0, 1) - new Date(Y, 0, 1)) / 86400000);
    return (dias / total) * 12; };
  E.cut = (y) => (y === nowD.getFullYear() ? today : y < nowD.getFullYear() ? `${y}-12-31` : `${y}-01-01`);
  E.year = (y) => {
    const fin = E.cut(y), ini = `${y}-01-01`, T = E.totals(ini, fin);
    const months = Array.from({ length: 12 }, (_, m) => {
      const a = `${y}-${pad(m + 1)}-01`, b = endOfMonth(y, m); const fut = a > today;
      const t = E.totals(a, b); return { m, fut, ing: t.ing, gas: t.gas, aho: t.aho, n: t.n, tasa: t.ing > 0 ? t.aho / t.ing : null, pfin: fut ? null : E.patrimonioDay(b < today ? b : today) };
    });
    let acc = 0; months.forEach((x) => { if (!x.fut) { acc += x.aho; x.acum = round2(acc); } });
    const byDay = Object.create(null); T.xs.filter(isGas).forEach((x) => (byDay[x.fecha] = (byDay[x.fecha] || 0) + x.imp));
    const dmax = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    const mmax = months.filter((x) => !x.fut && x.gas > 0).sort((a, b) => b.gas - a.gas)[0];
    const pini = E.patrimonioDay(`${y - 1}-12-31`), pfin = E.patrimonioDay(fin);
    const group = (pred, key) => { const o = Object.create(null); T.xs.filter(pred).forEach((x) => (o[x[key] || "(sin clasificar)"] = (o[x[key] || "(sin clasificar)"] || 0) + x.imp)); return Object.entries(o).map(([k, v]) => ({ k, v: round2(v) })).sort((a, b) => b.v - a.v); };
    const nec = sum(T.xs.filter((x) => isGas(x) && x.bloque === "Necesidad"), (x) => x.imp), des = sum(T.xs.filter((x) => isGas(x) && x.bloque === "Deseo"), (x) => x.imp);
    const mesesTrans = E.mesesDe(y);
    const topConc = group(isGas, "concepto").slice(0, 8).map((o) => ({ ...o, pct: T.gas ? o.v / T.gas : 0, media: mesesTrans ? o.v / Math.max(1, mesesTrans) : 0 }));   // al menos un mes de divisor
    const cuentas = E.cuentas.map((c) => { const si = E.balanceDay(c.nombre, `${y - 1}-12-31`), sf = E.balanceDay(c.nombre, fin); return { nombre: c.nombre, estado: c.estado, tipo: c.tipoCuenta, ini: round2(si), fin: round2(sf), varia: round2(sf - si) }; });
    return { y, ini, fin, ...T, tasa: T.ing > 0 ? T.aho / T.ing : null, months, dmax: dmax ? { fecha: dmax[0], v: round2(dmax[1]) } : null, mmax, pini, pfin, varia: round2(pfin - pini),
      gasCat: group(isGas, "categoria"), ingCat: group(isIng, "categoria"), nec: round2(nec), des: round2(des), sinBloque: round2(T.gas - nec - des), topConc, cuentas, mesesTrans };
  };
  E.month = (y, m) => {
    const a = `${y}-${pad(m + 1)}-01`, b = endOfMonth(y, m), T = E.totals(a, b);
    const g = Object.create(null), n = Object.create(null); T.xs.forEach((x) => { n[x.fecha] = (n[x.fecha] || 0) + 1; if (isGas(x)) g[x.fecha] = (g[x.fecha] || 0) + x.imp; });
    const dg = Object.entries(g).sort((p, q) => q[1] - p[1])[0], dn = Object.entries(n).sort((p, q) => q[1] - p[1])[0];
    return { ...T, dGas: dg ? { fecha: dg[0], v: round2(dg[1]) } : null, dOps: dn ? { fecha: dn[0], v: dn[1] } : null };
  };
  // ---------------------------------------------------------------- conceptos
  const anoBase = (p) => (Number.isInteger(p?.anoBase) ? p.anoBase : nowD.getFullYear());   // nunca un texto: se pinta en varias pantallas
  const baseYear = anoBase(cat.ajustes.presupuesto);
  const porConcepto = new Map(); for (const x of L) { if (!porConcepto.has(x.concepto)) porConcepto.set(x.concepto, []); porConcepto.get(x.concepto).push(x); }
  E.conceptos = cat.conceptos.map((c) => {
    const xs = porConcepto.get(c.nombre) || [];
    let val = "OK";
    if (cat.conceptos.filter((k) => k.nombre === c.nombre).length > 1) val = "Duplicado"; else if (!c.transaccion) val = "Falta transacción";
    else if (!cat.trans.has(c.transaccion)) val = "Transacción no existe"; else if (!c.categoria) val = "Falta categoría";
    else if (effects(cat, c).sen == null) val = "Falta sentido en cuenta"; else if (effects(cat, c).pat === "Resta" && !c.bloque) val = "Sin bloque 50/30/20";
    const gb = c.transaccion && effects(cat, c).pat === "Resta" ? sum(xs.filter((x) => x.y === baseYear), (x) => x.imp) : null;
    return { ...c, usos: xs.length, acumulado: round2(sum(xs, (x) => x.imp)), ultimo: xs.length ? xs[xs.length - 1].fecha : "", validacion: val, gastoBase: gb == null ? null : round2(gb) };
  });
  E.concepto = new Map(E.conceptos.map((c) => [c.nombre, c]));
  // ---------------------------------------------------------------- suscripciones
  const mensual = (s) => (s.cuantia ? s.cuantia / (PAGOS[s.pago] || 1) : 0);
  E.precioEn = (s, fecha) => { const ps = [...(s.precios || [])].filter((p) => p.desde).sort((a, b) => a.desde.localeCompare(b.desde)); const prev = ps.filter((p) => p.desde <= fecha).pop(); return prev ? prev.cuantia : ps.length ? ps[0].antes ?? s.cuantia : s.cuantia; };
  E.suscripciones = cat.suscripciones.map((s) => {
    const cargos = s.concepto ? porConcepto.get(s.concepto) || [] : [];
    const hace12 = iso(new Date(nowD.getFullYear() - 1, nowD.getMonth(), nowD.getDate()));
    const ult = cargos[cargos.length - 1];
    let aviso = "OK";
    if (!s.estado) aviso = "Falta estado"; else if (!s.cuantia || !PAGOS[s.pago]) aviso = "Falta tipo o cuantía"; else if (s.estado !== "Activa" && !s.baja) aviso = "Falta fecha de baja o suspensión";
    else if (!s.concepto) aviso = "Sin concepto vinculado"; else if (!cat.concepto.has(s.concepto)) aviso = "El concepto vinculado no existe";
    else if (s.estado !== "Activa" && s.baja && cargos.some((x) => x.fecha > s.baja)) aviso = "Cargos posteriores a la baja";
    else if (s.estado === "Activa" && ult && Math.abs(ult.imp - E.precioEn(s, ult.fecha)) > 0.005) aviso = "El último cargo no coincide con el precio";
    // historial de precios observado en los cargos
    const cambios = []; let prev = null; for (const x of cargos) { if (prev == null || Math.abs(x.imp - prev) > 0.005) cambios.push({ desde: x.fecha, cuantia: x.imp, antes: prev }); prev = x.imp; }
    return { ...s, mensual: round2(mensual(s)), anual: round2(mensual(s) * 12), activoMes: s.estado === "Activa" ? round2(mensual(s)) : 0, categoria: cat.concepto.get(s.concepto)?.categoria || "",
      cargos, cargado12: round2(sum(cargos.filter((x) => x.fecha > hace12), (x) => x.imp)), ultimo: ult?.fecha || "", ultimoImp: ult?.imp ?? null, cambios, aviso };
  });
  E.subsActivas = E.suscripciones.filter((s) => s.estado === "Activa");
  E.subsMes = round2(sum(E.subsActivas, (s) => s.mensual));
  E.subsAno = round2(sum(E.subsActivas, (s) => s.anual));   // suma de los importes anuales (no «mensual redondeado × 12»)
  E.subFor = (concepto) => E.suscripciones.find((s) => s.estado === "Activa" && s.concepto === concepto) || null;
  // ---------------------------------------------------------------- presupuesto (igual que la hoja Presupuesto)
  // Gasto por concepto y año, calculado una vez (antes se filtraba todo el libro por cada concepto y año)
  let gcy = null; const gastoCY = () => { if (!gcy) { gcy = new Map(); for (const x of L) if (isGas(x)) { const k = x.concepto + "\u0001" + x.y; gcy.set(k, (gcy.get(k) || 0) + (x.imp || 0)); } } return gcy; };
  E.budget = (p = cat.ajustes.presupuesto) => {
    const yb = anoBase(p), ini = `${yb}-01-01`, fin = `${yb}-12-31`;
    const fac = yb === nowD.getFullYear() ? 12 / Math.max(E.mesesDe(yb), 1e-9) : 1;   // anualización con el mismo criterio de meses transcurridos
    // Con menos de 3 meses de datos, anualizar multiplica por mucho cualquier gasto suelto (30 € el 1 de enero = 10.950 €):
    // entonces se completa el año con lo gastado el año anterior en la parte del año que aún falta.
    const pocos = yb === nowD.getFullYear() && E.mesesDe(yb) < 3, resto = pocos ? 1 - E.mesesDe(yb) / 12 : 0;
    const gastoC = (c, y) => gastoCY().get(c + "\u0001" + y) || 0;
    const rows = E.conceptos.filter((c) => effects(cat, c).pat === "Resta").map((c) => {
      const real = round2(gastoC(c.nombre, yb)), ant = round2(gastoC(c.nombre, yb - 1));
      const subs = E.suscripciones.filter((s) => s.concepto === c.nombre && s.estado === "Activa");
      const manual = typeof c.presupuesto === "number" && isFinite(c.presupuesto) ? c.presupuesto : null;
      const incl = c.usos > 0 || subs.length > 0 || manual != null;
      if (!incl) return null;
      let origen = c.estado === "Inactivo" || c.estado === "Suspendido" ? "Concepto en pausa" : subs.length ? "Suscripción" : real === 0 ? "Sin gasto" : c.periodicidad === "Extraordinario" ? "Real (extraord.)" : "Anualizado";
      const proy = origen === "Suscripción" ? round2(sum(subs, (s) => s.anual)) : origen === "Concepto en pausa" || origen === "Sin gasto" ? 0 : origen === "Real (extraord.)" ? real : pocos ? round2(real + ant * resto) : round2(real * fac);
      const base = manual != null ? manual : proy;
      return { c, concepto: c.nombre, categoria: c.categoria, naturaleza: c.naturaleza, tipoOp: c.tipoOp, grupo: c.grupo, periodicidad: c.periodicidad, estado: c.estado, real, ant,
        variacion: ant ? real / ant - 1 : null, origen, proy, manual, base, subs };
    }).filter(Boolean);
    // factores por clasificación
    const factors = Object.create(null);
    for (const lista of PRESUP_LISTAS) {
      const campo = LISTAS[lista].campo; factors[lista] = {};
      for (const it of cat.clasif[lista]) {
        const bc = round2(sum(rows.filter((r) => r[campo] === it.nombre), (r) => r.base));
        const f = typeof it.objetivo === "number" && isFinite(it.objetivo) ? (bc > 0 ? it.objetivo / bc : 1) : typeof it.ajuste === "number" && isFinite(it.ajuste) ? 1 + it.ajuste : 1;
        factors[lista][it.nombre] = { item: it, baseConceptos: bc, factor: f };
      }
    }
    rows.forEach((r) => { r.factor = PRESUP_LISTAS.reduce((f, l) => f * (factors[l][r[LISTAS[l].campo]]?.factor ?? 1), 1); r.final = round2(r.base * r.factor); r.dif = round2(r.final - r.real);
      r.just = justificacion(r, yb, fac, pocos); });
    const subtotal = round2(sum(rows, (r) => r.final)), margenE = round2(subtotal * (p.margen || 0)), total = round2(subtotal + margenE);
    rows.forEach((r) => (r.peso = subtotal ? r.final / subtotal : null));
    for (const lista of PRESUP_LISTAS) for (const [k, o] of Object.entries(factors[lista])) { const campo = LISTAS[lista].campo; o.resultante = round2(sum(rows.filter((r) => r[campo] === k), (r) => r.final)); o.real = round2(sum(rows.filter((r) => r[campo] === k), (r) => r.real)); o.desviacion = typeof o.item.objetivo === "number" ? round2(o.resultante - o.item.objetivo) : null; }
    const ingReal = sum(L.filter((x) => x.y === yb && isIng(x)), (x) => x.imp);
    const ingAnt = sum(L.filter((x) => x.y === yb - 1 && isIng(x)), (x) => x.imp);
    const ingProy = pocos ? round2(ingReal + ingAnt * resto) : round2(ingReal * fac), ingPrev = typeof p.ingresosPrevistos === "number" ? p.ingresosPrevistos : ingProy;
    const dir = p.orden === "Mayor a menor gasto" ? -1 : 1; rows.sort((a, b) => dir * (a.real - b.real) || a.concepto.localeCompare(b.concepto, "es"));
    return { yb, para: yb + 1, fac, pocos, rows, factors, subtotal, margen: p.margen || 0, margenE, total, ingProy, ingPrev, ahorroPrev: round2(ingPrev - total), tasaPrev: ingPrev > 0 ? (ingPrev - total) / ingPrev : null,
      realBase: round2(sum(L.filter((x) => x.y === yb && isGas(x)), (x) => x.imp)), proyTotal: round2(sum(rows, (r) => r.proy)), baseTotal: round2(sum(rows, (r) => r.base)) };
  };
  function justificacion(r, yb, fac, pocos) {
    const c = r.c; if (c.justificacion) return c.justificacion;
    const per = (c.periodicidad || "").toLowerCase(), catg = (c.categoria || "sin categoría").toLowerCase(), e = (v) => v.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
    if (r.origen === "Concepto en pausa") return `Concepto ${c.estado.toLowerCase()}: no se presupuesta para ${yb + 1}.`;
    if (r.origen === "Suscripción") return `Suscripción activa (${r.subs.map((s) => `${s.nombre}: ${e(s.cuantia)} ${s.pago.toLowerCase()}`).join("; ")}) → ${e(r.proy)} al año.`;
    if (r.origen === "Sin gasto") return r.manual != null ? `Sin gasto en ${yb}; se fija un presupuesto manual de ${e(r.manual)}.` : `Sin gasto en ${yb}.`;
    if (r.origen === "Real (extraord.)") return `Gasto extraordinario de ${catg}: se presupuesta lo real de ${yb} (${e(r.real)}).`;
    return `Gasto ${per || "habitual"} de ${catg}: ${e(r.real)} en ${yb}${pocos ? `; con menos de 3 meses de datos se completa con lo gastado en ${yb - 1} en el resto del año: ${e(r.proy)}` : fac !== 1 ? `, anualizado a ${e(r.proy)}` : ""}${r.manual != null ? `; presupuesto fijado a mano en ${e(r.manual)}` : ""}.`;
  }
  // ---------------------------------------------------------------- análisis por dimensión
  E.analysis = ({ dim = "categoria", trans = "Gasto", y, cuenta = "" }) => {
    const xs = L.filter((x) => x.y === y && (!cuenta || x.cuenta === cuenta) && (trans === "Todas" || x.tr === trans));
    const keyOf = (x) => (dim === "concepto" ? x.concepto : dim === "cuenta" ? x.cuenta : dim === "transaccion" ? x.tr : x[dim]) || "(sin clasificar)";
    const rows = Object.create(null); xs.forEach((x) => { const k = keyOf(x); (rows[k] ||= { k, m: Array(12).fill(0), n: 0, ent: 0, sal: 0 }); const v = trans === "No procesable" || trans === "Todas" ? x.flow : x.imp; rows[k].m[x.m] += v; rows[k].n++; if (x.flow > 0) rows[k].ent += x.imp; else rows[k].sal += x.imp; });
    const list = Object.values(rows).map((r) => ({ ...r, m: r.m.map(round2), total: round2(sum(r.m)) })).sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    const tot = round2(sum(list, (r) => r.total)); list.forEach((r) => (r.pct = tot ? r.total / tot : null));
    const mesesT = Math.max(1, E.mesesDe(y) || 12); list.forEach((r) => (r.media = round2(r.total / mesesT)));
    return { list, tot, col: Array.from({ length: 12 }, (_, m) => round2(sum(list, (r) => r.m[m]))), xs, mesesT };
  };
  // ---------------------------------------------------------------- bancos
  E.banks = (y) => {
    const cut = E.cut(y);
    return E.cuentas.map((c) => {
      const xs = (flowsBy.get(c.nombre) || []).filter((x) => x.y === y);
      const months = Array.from({ length: 12 }, (_, m) => { const b = endOfMonth(y, m), a = `${y}-${pad(m + 1)}-01`; if (a > E.today) return null;
        const ms = xs.filter((x) => x.m === m); return { saldo: round2(E.balanceDay(c.nombre, b < cut ? b : cut)), ent: round2(sum(ms.filter((x) => x.flow > 0), (x) => x.imp)), sal: round2(sum(ms.filter((x) => x.flow < 0), (x) => x.imp)), n: ms.length }; });
      return { ...c, ini: round2(E.balanceDay(c.nombre, `${y - 1}-12-31`)), fin: round2(E.balanceDay(c.nombre, cut)), months, ent: round2(sum(xs.filter((x) => x.flow > 0), (x) => x.imp)), sal: round2(sum(xs.filter((x) => x.flow < 0), (x) => x.imp)), n: xs.length };
    });
  };
  E.history = (cuenta) => { let s = capital(cuenta); return (flowsBy.get(cuenta) || []).map((x) => { s += x.flow; return { ...x, saldo: round2(s) }; }); };
  // ---------------------------------------------------------------- patrimonio
  E.patrimony = (y, m0 = 0, m1 = 11) => {
    const a = `${y}-${pad(m0 + 1)}-01`, b0 = endOfMonth(y, m1), b = b0 > E.today ? E.today : b0;
    const prevDay = iso(new Date(y, m0, 0)); const T = E.totals(a, b);
    const pini = E.patrimonioDay(prevDay), pfin = E.patrimonioDay(b);
    const ivRes = (d) => sum(cat.cuentas.filter((c) => c.tipoCuenta === "Corretaje"), (c) => E.balanceDay(c.nombre, d) - aport(c.nombre, dayStamp(d)));
    const inversion = round2(ivRes(b) - ivRes(prevDay));
    const flujos = round2(sum(T.xs, (x) => x.flow));
    const porTipo = Object.create(null); cat.cuentas.forEach((c) => (porTipo[c.tipoCuenta || "Otra"] = (porTipo[c.tipoCuenta || "Otra"] || 0) + E.balanceDay(c.nombre, b)));
    const months = Array.from({ length: m1 - m0 + 1 }, (_, i) => { const m = m0 + i, e = endOfMonth(y, m); if (`${y}-${pad(m + 1)}-01` > E.today) return { m, fut: true }; const t = E.totals(`${y}-${pad(m + 1)}-01`, e); return { m, ing: t.ing, gas: t.gas, aho: t.aho, pfin: E.patrimonioDay(e < E.today ? e : E.today) }; });
    const years = [...new Set(L.map((x) => x.y))].sort(); const multi = years.map((yy) => { const t = E.totals(`${yy}-01-01`, `${yy}-12-31`); const e = yy === nowD.getFullYear() ? E.today : `${yy}-12-31`; return { y: yy, ing: t.ing, gas: t.gas, aho: t.aho, pfin: E.patrimonioDay(e), n: t.n }; });
    return { a, b, prev: prevDay, pini, pfin, varia: round2(pfin - pini), variaPct: pini ? (pfin - pini) / pini : null, ...T, flujos, inversion, otros: round2(pfin - pini - T.aho - inversion), porTipo: Object.entries(porTipo).map(([k, v]) => ({ k, v: round2(v) })).sort((p, q) => q.v - p.v), months, multi };
  };
  // ---------------------------------------------------------------- inversión por cuenta de corretaje
  E.brokers = (y = nowD.getFullYear()) => cat.cuentas.filter((c) => c.tipoCuenta === "Corretaje").map((c) => {
    const ap = aport(c.nombre, 1e12), valor = round2(valueAt(c.nombre, 1e12));
    const vs = vals.filter((v) => v.cuenta === c.nombre && !v.activo); let prev = null;
    const historial = vs.map((v) => { const a = aport(c.nombre, v.st); const res = v.valor - a; const o = { id: v.id, fecha: v.fecha, hora: v.hora, valor: v.valor, aportado: round2(a), resultado: round2(res), cambio: prev == null ? null : round2(res - prev) }; prev = res; return o; });
    const fin0 = dayStamp(`${y - 1}-12-31`); let resPrev = valueAt(c.nombre, fin0) - aport(c.nombre, fin0);
    const flows = flowsBy.get(c.nombre) || [];
    const mensual = Array.from({ length: 12 }, (_, m) => {
      const start = `${y}-${pad(m + 1)}-01`; if (start > E.today) return null;
      const T = Math.min(dayStamp(endOfMonth(y, m)), NOWST), T0 = dayStamp(m ? endOfMonth(y, m - 1) : `${y - 1}-12-31`);
      const v = valueAt(c.nombre, T), a = aport(c.nombre, T), res = v - a;
      const fm = flows.filter((x) => x.st > T0 && x.st <= T);
      const o = { valor: round2(v), aportado: round2(a), resultado: round2(res), entradas: round2(sum(fm.filter((x) => x.flow > 0), (x) => x.flow)), salidas: round2(-sum(fm.filter((x) => x.flow < 0), (x) => x.flow)),
        pyg: round2(res - resPrev), efectivo: round2(efectivoAt(c.nombre, T)) }; resPrev = res; return o; });
    const posiciones = cat.activos.filter((a) => a.cuenta === c.nombre).map((a) => position(a));
    const efectivo = efectivoAt(c.nombre, 1e12);
    return { cuenta: c.nombre, aportado: round2(ap), valor, ganancia: round2(valor - ap), rent: ap > 0 ? (valor - ap) / ap : null, ultima: historial[historial.length - 1] || null, historial, mensual, posiciones,
      efectivo: round2(efectivo), noAsignado: round2(valor - efectivo - sum(posiciones, (p) => p.valor)), movimientos: flows.map((x) => ({ ...x })) };
  });
  function position(a) {
    const st = estadoActivo(a.nombre, 1e12), valor = valorActivo(a.nombre, 1e12), tit = conTitulos(a.nombre), lp = ultimo(preciosDe(a.nombre), 1e12), leg = ultimo(valsA.get(a.nombre) || [], 1e12, (v) => !tit || v.precio == null);
    const latente = st.coste <= 0 && st.u <= 0 ? 0 : valor - st.coste;
    const valorado = tit && lp && (!leg || lp.st >= leg.st) ? { fecha: lp.fecha, hora: lp.hora } : leg ? { fecha: leg.fecha, hora: leg.hora } : null;
    return { ...a, unidades: tit ? round2(st.u * 1e6) / 1e6 : null, precioMedio: tit && st.u > 0 ? st.coste / st.u : null, ultimoPrecio: tit && lp ? lp.precio : null,
      comprado: round2(st.comprado), coste: round2(st.coste), valor: round2(valor), latente: round2(latente), realizado: round2(st.realizado), dividendos: round2(st.div), comisiones: round2(st.com), total: round2(latente + st.realizado + st.div),
      valorado, estado: st.coste > 0 || st.u > 0 ? "En cartera" : st.nops ? "Cerrada" : "Sin operaciones" };
  }
  E.positions = () => cat.activos.map(position);
  return E;
}
