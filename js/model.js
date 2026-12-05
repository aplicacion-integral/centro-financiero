// Modelo: listas leídas del Excel, importación del histórico y cálculos (mismas reglas que el libro).
import { xlDate, xlTime } from "./xlsx.js";
import { stamp, round2, hash } from "./util.js";

export const TABLES = ["tblCuentas", "tblConceptos", "tblActivos", "tblRegistro", "tblInversiones", "tblValoraciones"];
const s = (v) => (v == null ? "" : String(v).trim());
const n = (v) => (typeof v === "number" ? v : v == null || v === "" ? 0 : Number(String(v).replace(",", ".")) || 0);

export function catalogFromTables(t) {
  const cuentas = (t.tblCuentas?.rows || []).filter((r) => s(r["Cuenta"])).map((r) => ({
    nombre: s(r["Cuenta"]), entidad: s(r["Entidad"]), tipo: s(r["Tipo"]), capital: n(r["Capital inicial"]), estado: s(r["Estado"]) || "Activa", alta: xlDate(r["Fecha alta"]) }));
  const conceptos = (t.tblConceptos?.rows || []).filter((r) => s(r["Concepto"])).map((r) => ({
    nombre: s(r["Concepto"]), transaccion: s(r["Transacción"]), sentido: s(r["Sentido en cuenta"]), categoria: s(r["Categoría"]), estado: s(r["Estado"]) || "Activo" }));
  const activos = (t.tblActivos?.rows || []).filter((r) => s(r["Activo"])).map((r) => ({
    nombre: s(r["Activo"]), tipo: s(r["Tipo de activo"]), cuenta: s(r["Cuenta de corretaje"]) }));
  if (!cuentas.length) throw new Error("No se ha encontrado la tabla de cuentas (tblCuentas) en el libro.");
  if (!conceptos.length) throw new Error("No se ha encontrado la tabla de conceptos (tblConceptos) en el libro.");
  return { cuentas, conceptos, activos };
}

// Convierte las filas del Excel en registros de la app, con identificador estable (no se duplican si se importa dos veces)
export async function recordsFromTables(t, dev) {
  const out = [], now = new Date().toISOString();
  const mk = async (tipo, o, row) => ({ id: "x" + tipo[0] + "-" + (await hash(tipo + "|" + JSON.stringify(o) + "|" + row)), tipo, ...o, origen: "excel", creado: now, mod: now, dev, anulado: false });
  for (const r of t.tblRegistro?.rows || []) {
    const o = { titulo: s(r["Título"]), fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), cuenta: s(r["Cuenta"]), concepto: s(r["Concepto"]), importe: n(r["Importe"]), notas: s(r["Notas"]) };
    if (o.fecha && o.cuenta && o.concepto) out.push(await mk("registro", o, r.__row));
  }
  for (const r of t.tblInversiones?.rows || []) {
    const o = { fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), activo: s(r["Activo"]), operacion: s(r["Operación"]), importe: n(r["Importe"]), comisiones: n(r["Comisiones"]), notas: s(r["Notas"]) };
    if (o.fecha && o.activo && o.operacion) out.push(await mk("operacion", o, r.__row));
  }
  for (const r of t.tblValoraciones?.rows || []) {
    const o = { fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), cuenta: s(r["Cuenta de corretaje"]), activo: s(r["Activo"]), valor: n(r["Valor"]), notas: s(r["Notas"]) };
    if (o.fecha && o.cuenta && r["Valor"] != null) out.push(await mk("valoracion", o, r.__row));
  }
  return out;
}

export function sentido(cat, concepto) {
  const c = cat.conceptos.find((x) => x.nombre === concepto); if (!c) return null;
  if (c.transaccion === "Gasto") return "Salida"; if (c.transaccion === "Ingreso") return "Entrada";
  return c.sentido || null;
}

const EPS = 1e-6;
export function compute(records, cat, opts = {}) {
  const live = records.filter((r) => !r.anulado);
  const reg = live.filter((r) => r.tipo === "registro").map((r) => ({ ...r, st: stamp(r.fecha, r.hora), sen: sentido(cat, r.concepto), tr: cat.conceptos.find((c) => c.nombre === r.concepto)?.transaccion || "" }));
  const ops = live.filter((r) => r.tipo === "operacion").map((r) => ({ ...r, st: stamp(r.fecha, r.hora), cuenta: cat.activos.find((a) => a.nombre === r.activo)?.cuenta || "" }))
    .sort((a, b) => a.st - b.st || (a.creado || "").localeCompare(b.creado || ""));
  const vals = live.filter((r) => r.tipo === "valoracion").map((r) => ({ ...r, st: stamp(r.fecha, r.hora) })).sort((a, b) => a.st - b.st);
  const nowD = opts.now || new Date();
  const NOW = Date.UTC(nowD.getFullYear(), nowD.getMonth(), nowD.getDate(), nowD.getHours(), nowD.getMinutes()) / 60000;
  const FAR = 1e12;
  const tipoCta = (c) => cat.cuentas.find((x) => x.nombre === c)?.tipo || "";
  const capital = (c) => cat.cuentas.find((x) => x.nombre === c)?.capital || 0;
  const flow = (r) => (r.sen === "Entrada" ? r.importe : r.sen === "Salida" ? -r.importe : 0);
  const adj = (o) => (o.operacion === "Compra" || o.operacion.startsWith("Venta") ? -(o.comisiones || 0) : o.operacion === "Dividendo" ? (o.importe || 0) - (o.comisiones || 0) : 0);
  const aport = (c, T) => capital(c) + reg.filter((r) => r.cuenta === c && r.st <= T).reduce((a, r) => a + flow(r), 0);
  function valueAt(c, T) {
    const v0 = [...vals].reverse().find((v) => v.cuenta === c && !v.activo && v.st <= T);
    const t0 = v0 ? v0.st : -Infinity;
    const after = (x) => x.st > t0 && x.st <= T;
    const a = ops.filter((o) => o.cuenta === c && after(o)).reduce((s_, o) => s_ + adj(o), 0);
    if (!v0) return aport(c, T) + a;
    return v0.valor + reg.filter((r) => r.cuenta === c && after(r)).reduce((s_, r) => s_ + flow(r), 0) + a;
  }
  // cuentas
  const cuentas = cat.cuentas.map((c) => {
    const rs = reg.filter((r) => r.cuenta === c.nombre);
    const ent = rs.reduce((a, r) => a + (r.sen === "Entrada" ? r.importe : 0), 0), sal = rs.reduce((a, r) => a + (r.sen === "Salida" ? r.importe : 0), 0);
    const saldo = c.tipo === "Corretaje" ? valueAt(c.nombre, FAR) : c.capital + ent - sal;
    return { ...c, entradas: ent, salidas: sal, saldo: round2(saldo), movimientos: rs.length };
  });
  const patrimonio = round2(cuentas.reduce((a, c) => a + c.saldo, 0));
  // mes y año
  const y = opts.year || nowD.getFullYear();
  const meses = Array.from({ length: 12 }, (_, m) => {
    const pre = `${y}-${String(m + 1).padStart(2, "0")}`;
    const rs = reg.filter((r) => r.fecha.startsWith(pre));
    const ing = rs.filter((r) => r.tr === "Ingreso").reduce((a, r) => a + r.importe, 0), gas = rs.filter((r) => r.tr === "Gasto").reduce((a, r) => a + r.importe, 0);
    return { ingresos: round2(ing), gastos: round2(gas), ahorro: round2(ing - gas) };
  });
  // brókers
  const brokers = cuentas.filter((c) => c.tipo === "Corretaje").map((c) => {
    const ap = aport(c.nombre, FAR), valor = c.saldo;
    const vs = vals.filter((v) => v.cuenta === c.nombre && !v.activo);
    let prev = null;
    const historial = vs.map((v) => { const a = aport(c.nombre, v.st); const res = v.valor - a; const o = { id: v.id, fecha: v.fecha, hora: v.hora, valor: v.valor, aportado: round2(a), resultado: round2(res), cambio: prev == null ? null : round2(res - prev) }; prev = res; return o; });
    const mensual = Array.from({ length: 12 }, (_, m) => { const end = Date.UTC(y, m + 1, 1) / 60000 - 1, start = Date.UTC(y, m, 1) / 60000; if (start > NOW) return null; const T = Math.min(end, NOW); const v = valueAt(c.nombre, T), a = aport(c.nombre, T); return { valor: round2(v), aportado: round2(a), resultado: round2(v - a) }; });
    // posiciones (coste proporcional, igual que el libro)
    const posiciones = cat.activos.filter((a) => a.cuenta === c.nombre).map((a) => {
      const os = ops.filter((o) => o.activo === a.nombre), av = vals.filter((v) => v.activo === a.nombre);
      let coste = 0, comprado = 0, realizado = 0, div = 0, com = 0;
      for (const o of os) {
        com += o.comisiones || 0;
        if (o.operacion === "Compra") { coste += o.importe + (o.comisiones || 0); comprado += o.importe + (o.comisiones || 0); }
        else if (o.operacion === "Dividendo") div += o.importe - (o.comisiones || 0);
        else {
          let f = 1;
          if (o.operacion === "Venta parcial") {
            const va = [...av].reverse().find((v) => v.st < o.st); const ta = va ? va.st : -Infinity;
            const mov = os.filter((x) => x.st > ta && x.st <= o.st && x !== o && os.indexOf(x) < os.indexOf(o));
            const antes = Math.max(0, (va ? va.valor : 0) + mov.filter((x) => x.operacion === "Compra").reduce((s_, x) => s_ + x.importe, 0) - mov.filter((x) => x.operacion.startsWith("Venta")).reduce((s_, x) => s_ + x.importe, 0));
            f = antes > 0 ? Math.min(1, o.importe / antes) : 1;
          }
          const cv = round2(coste * f); realizado += o.importe - (o.comisiones || 0) - cv; coste -= coste * f;
        }
      }
      const va = av[av.length - 1]; let valor;
      if (coste < 0.01) valor = 0;
      else if (!va) valor = coste;
      else valor = Math.max(0, va.valor + os.filter((x) => x.st > va.st && x.operacion === "Compra").reduce((s_, x) => s_ + x.importe, 0) - os.filter((x) => x.st > va.st && x.operacion.startsWith("Venta")).reduce((s_, x) => s_ + x.importe, 0));
      const latente = coste < 0.01 ? 0 : valor - coste;
      return { ...a, comprado: round2(comprado), coste: round2(coste), valor: round2(valor), latente: round2(latente), realizado: round2(realizado), dividendos: round2(div), comisiones: round2(com), total: round2(latente + realizado + div), valorado: va ? { fecha: va.fecha, hora: va.hora } : null, estado: coste >= 0.01 ? "En cartera" : os.length ? "Cerrada" : "Sin operaciones" };
    });
    const efectivo = ap + ops.filter((o) => o.cuenta === c.nombre).reduce((s_, o) => s_ + (o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0)), 0);
    const posVal = posiciones.reduce((s_, p) => s_ + p.valor, 0);
    return { cuenta: c.nombre, aportado: round2(ap), valor, ganancia: round2(valor - ap), rent: ap > 0 ? (valor - ap) / ap : null, ultima: historial[historial.length - 1] || null,
             historial, mensual, posiciones, efectivo: round2(efectivo), noAsignado: round2(valor - efectivo - posVal) };
  });
  const sinConcepto = reg.filter((r) => !r.sen).length;
  return { cuentas, patrimonio, meses, brokers, year: y, aportAt: aport, valueAt, sinConcepto };
}
