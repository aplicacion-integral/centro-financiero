// Resumen para la declaración de la Renta (IRPF) de un año: intereses, dividendos, ganancias y pérdidas por ventas de
// valores (criterio FIFO del artículo 37.2 de la Ley del IRPF) y aviso de la regla de recompra de los dos meses (art. 33.5 f).
// Es un resumen de las cifras anotadas para cotejar con el borrador de la Agencia Tributaria; no es asesoramiento fiscal.
import { round2 } from "./util.js";

const RE_INT = /inter[eé]s|remunera|rendimiento|cup[oó]n/i;
// Conceptos de intereses: los elegidos o, si no hay elección, los de ingreso cuyo nombre o categoría lo sugieren
export const conceptosIntereses = (E, cfg) => (Array.isArray(cfg?.intereses) ? cfg.intereses : E.conceptos.filter((c) => c.transaccion === "Ingreso" && (RE_INT.test(c.nombre) || RE_INT.test(c.categoria || ""))).map((c) => c.nombre));
// Suma meses a una fecha sin desbordar: 31/12 + 2 meses = 28 o 29/02 (último día del mes de destino), nunca marzo
const masMeses = (f, n) => { const [y, m, d] = f.split("-").map(Number); const ult = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); const t = new Date(Date.UTC(y, m - 1 + n, Math.min(d, ult))); return t.toISOString().slice(0, 10); };

export function resumenRenta(E, y, cfg = Object.create(null)) {
  const enAno = (f) => f && f.startsWith(y + "-");
  // ---- intereses (rendimientos del capital mobiliario) y retenciones anotadas
  const ci = new Set(conceptosIntereses(E, cfg)), cr = new Set(cfg.retenciones || []);
  const ints = E.L.filter((x) => enAno(x.fecha) && ci.has(x.concepto) && x.flow > 0);
  const porCuenta = Object.create(null); for (const x of ints) porCuenta[x.cuenta] = round2((porCuenta[x.cuenta] || 0) + x.imp);
  const ret = E.L.filter((x) => enAno(x.fecha) && cr.has(x.concepto));
  // ---- dividendos
  const divs = E.ops.filter((o) => o.operacion === "Dividendo" && enAno(o.fecha)).map((o) => ({ fecha: o.fecha, activo: o.activo, cuenta: o.cuenta, importe: round2(o.importe), comisiones: round2(o.comisiones || 0), neto: round2(o.importe - (o.comisiones || 0)) }));
  // ---- ventas con FIFO
  const ventas = [];
  const porActivo = new Map(); for (const o of E.ops) { if (o.operacion === "Dividendo") continue; if (!porActivo.has(o.activo)) porActivo.set(o.activo, []); porActivo.get(o.activo).push(o); }
  for (const [activo, os] of porActivo) {
    os.sort((a, b) => a.st - b.st);
    const lotes = []; let fiable = true;
    for (const o of os) {
      if (o.operacion === "Compra") { if (!(o.unidades > 0)) fiable = false; lotes.push({ u: o.unidades || 0, coste: o.importe + (o.comisiones || 0), fecha: o.fecha }); continue; }
      const total = o.operacion === "Venta total", disp = lotes.reduce((s, l) => s + l.u, 0);
      let u = total ? disp : o.unidades || 0; const vt = round2(o.importe - (o.comisiones || 0));
      if (!fiable || !(u > 0) || u > disp + 1e-9) { if (enAno(o.fecha)) ventas.push({ fecha: o.fecha, activo, cuenta: o.cuenta, operacion: o.operacion, unidades: o.unidades || null, transmision: vt, adquisicion: null, resultado: null, lotes: [],
          motivo: !fiable ? "Hay compras sin número de títulos: no se puede aplicar FIFO." : !(u > 0) ? "La venta no indica el número de títulos." : "Se venden más títulos de los que constan comprados." });
        if (total) lotes.length = 0; else { let r = u; while (r > 1e-9 && lotes.length) { const l = lotes[0], t = Math.min(l.u, r); l.coste -= l.coste * (t / l.u); l.u -= t; r -= t; if (l.u <= 1e-9) lotes.shift(); } } continue; }
      // consume los lotes más antiguos primero
      let r = u, adq = 0; const usados = [];
      while (r > 1e-9 && lotes.length) { const l = lotes[0], t = Math.min(l.u, r), c = l.coste * (t / l.u); adq += c; usados.push({ fecha: l.fecha, unidades: t, coste: round2(c) }); l.coste -= c; l.u -= t; r -= t; if (l.u <= 1e-9) lotes.shift(); }
      if (!enAno(o.fecha)) continue;
      const res = round2(vt - adq);
      // regla de los dos meses: compras del mismo valor en los dos meses anteriores o posteriores a una venta con pérdida
      // (las anteriores solo cuentan si siguen en cartera después de la venta; las posteriores, siempre)
      const recompra = res < 0 ? os.filter((c) => c.operacion === "Compra" && ((c.fecha > o.fecha && c.fecha <= masMeses(o.fecha, 2)) || (c.fecha >= masMeses(o.fecha, -2) && c.st < o.st && lotes.some((l) => l.fecha === c.fecha && l.u > 1e-9)))) : [];
      // La pérdida se difiere solo en la parte que corresponde a los títulos recomprados (con el máximo de los vendidos)
      // Títulos recomprados: las compras posteriores (cada una una vez) más los lotes anteriores que siguen en cartera dentro
      // de los dos meses (sumados una sola vez: antes, con dos compras el mismo día, cada una sumaba los lotes de las dos)
      const uRec = res < 0 ? recompra.filter((c) => c.fecha > o.fecha).reduce((t, c) => t + (c.unidades || 0), 0)
        + lotes.filter((l) => l.u > 1e-9 && l.fecha >= masMeses(o.fecha, -2) && l.fecha <= o.fecha).reduce((q, l) => q + l.u, 0) : 0;
      const fr = res < 0 && recompra.length ? (uRec > 0 && u > 0 ? Math.min(1, uRec / u) : 1) : 0;
      ventas.push({ fecha: o.fecha, activo, cuenta: o.cuenta, operacion: o.operacion, unidades: u, transmision: vt, adquisicion: round2(adq), resultado: res, lotes: usados, recompra: recompra.map((c) => ({ fecha: c.fecha, unidades: c.unidades })),
        diferida: round2(res * fr), computable: round2(res - res * fr) });
    }
  }
  ventas.sort((a, b) => a.fecha.localeCompare(b.fecha));
  const calc = ventas.filter((v) => v.resultado != null);
  const ganancias = round2(calc.filter((v) => v.resultado > 0).reduce((s, v) => s + v.resultado, 0));
  const perdidas = round2(calc.filter((v) => v.resultado < 0).reduce((s, v) => s + (v.computable ?? v.resultado), 0));
  const diferidas = round2(calc.filter((v) => v.resultado < 0).reduce((s, v) => s + (v.diferida || 0), 0));
  return { y, conceptosInt: [...ci], intereses: { total: round2(ints.reduce((s, x) => s + x.imp, 0)), n: ints.length, porCuenta, movs: ints },
    retenciones: { total: round2(ret.reduce((s, x) => s + x.imp, 0)), n: ret.length },
    dividendos: { bruto: round2(divs.reduce((s, d) => s + d.importe, 0)), comisiones: round2(divs.reduce((s, d) => s + d.comisiones, 0)), neto: round2(divs.reduce((s, d) => s + d.neto, 0)), lista: divs },
    ventas, ganancias, perdidas, diferidas, saldoGP: round2(ganancias + perdidas), sinCalcular: ventas.filter((v) => v.resultado == null).length };
}
