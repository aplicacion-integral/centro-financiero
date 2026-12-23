// Subida salarial (2.29.0): simulación de la subida del sueldo del año siguiente con un porcentaje del IPC (el 100 % por defecto)
// de la provincia elegida, repartida entre las nóminas y pagas extras que el usuario ha cobrado en el año base.
// Funciones puras (sin DOM) para poder probarlas; la pantalla está en js/views/salario.js.
import { round2 } from "./util.js";

// Conceptos de nómina: por el nombre del concepto o por su categoría en la base de datos de conceptos
export const RE_NOMINA = /n[oó]mina|salario|sueldo|paga\s*extra|haberes|retribuci/i;
export const RE_EXTRA = /extra|extraordinari|paga\s+de\s+(verano|navidad|beneficios)/i;

// Porcentaje de subida: pct × IPC (fracciones: 0,9 × 0,02 = 0,018). Con IPC negativo no hay bajada salvo que se pida.
export function subida({ ipc, pct = 1, aplicarNegativo = false }) {
  if (ipc == null || !isFinite(ipc)) return null;
  const teorica = (pct ?? 1) * ipc, anulada = teorica < 0 && !aplicarNegativo;
  return { ipc, pct: pct ?? 1, teorica, s: anulada ? 0 : teorica, anulada };
}
export const brutoSiguiente = (bruto, s) => round2((Number(bruto) || 0) * (1 + (s || 0)));

// Conceptos de ingreso con aspecto de nómina en el año base (y el anterior, para conocer en qué meses llegan las pagas extras)
export function conceptosNomina(E, cat, y) {
  const info = Object.create(null); for (const c of cat?.conceptos || []) info[c.nombre] = c;
  const out = Object.create(null);
  for (const x of E.L) {
    if (!E.isIng(x) || (x.y !== y && x.y !== y - 1) || x.traspaso) continue;
    const c = info[x.concepto] || {}, txt = `${x.concepto} ${c.categoria || ""}`;
    if (!RE_NOMINA.test(txt)) continue;
    const o = (out[x.concepto] ||= { concepto: x.concepto, n: 0, total: 0, extra: RE_EXTRA.test(`${x.concepto} ${c.tipoOp || ""} ${c.periodicidad || ""}`) });
    if (x.y === y) { o.n++; o.total = round2(o.total + x.imp); }
  }
  return Object.values(out).sort((a, b) => a.extra - b.extra || b.total - a.total);
}

// Pagas del año base: una paga por concepto y mes (suma de sus movimientos). Con «completar», si el año aún no ha terminado de
// registrarse se añaden como previstas las mensualidades que faltan tras la última cobrada (con su último importe) y las pagas
// extras que el año anterior llegaron en un mes que todavía no ha pasado en el año base.
export function pagasDelAño(E, cat, y, conceptos, { completar = true } = {}) {
  const sel = new Set(conceptos), info = Object.create(null); for (const c of conceptosNomina(E, cat, y)) info[c.concepto] = c;
  const mapa = Object.create(null), antes = Object.create(null);
  for (const x of E.L) {
    if (!E.isIng(x) || !sel.has(x.concepto) || x.traspaso) continue;
    if (x.y === y) { const k = `${x.concepto}|${x.m}`; const r = (mapa[k] ||= { mes: x.m, concepto: x.concepto, neto: 0, n: 0, previsto: false, extra: !!info[x.concepto]?.extra }); r.neto = round2(r.neto + x.imp); r.n++; }
    else if (x.y === y - 1) (antes[x.concepto] ||= new Set()).add(x.m);
  }
  const filas = Object.values(mapa);
  if (completar) {
    for (const concepto of sel) {
      const mias = filas.filter((r) => r.concepto === concepto).sort((a, b) => a.mes - b.mes), ult = mias[mias.length - 1];
      const extra = !!info[concepto]?.extra, previos = antes[concepto] || new Set();
      if (!ult && !previos.size) continue;
      const importe = ult ? ult.neto : null;
      if (!extra && ult && mias.length >= 2) for (let m = ult.mes + 1; m <= 11; m++) filas.push({ mes: m, concepto, neto: importe, n: 0, previsto: true, extra: false });
      if (extra && importe != null) for (const m of previos) if (m > ult.mes && !mias.some((r) => r.mes === m)) filas.push({ mes: m, concepto, neto: importe, n: 0, previsto: true, extra: true });
    }
  }
  return filas.sort((a, b) => a.mes - b.mes || a.extra - b.extra || a.concepto.localeCompare(b.concepto));
}

// Simulación completa
export function simularSubida({ bruto, ipc, pct = 1, aplicarNegativo = false, pagas = [], nPagas = null, retencion = null }) {
  const su = subida({ ipc, pct, aplicarNegativo }); if (!su) return null;
  const b26 = round2(Number(bruto) || 0), b27 = brutoSiguiente(b26, su.s), nP = nPagas || pagas.length || null;
  const filas = pagas.map((r) => ({ ...r, neto2: round2(r.neto * (1 + su.s)), dif: round2(r.neto * su.s) }));
  const neto1 = round2(filas.reduce((s, r) => s + r.neto, 0)), neto2 = round2(filas.reduce((s, r) => s + r.neto2, 0));
  const porPaga1 = nP ? round2(b26 / nP) : null, porPaga2 = nP ? round2(b27 / nP) : null;
  const ret = retencion != null && retencion >= 0 && retencion < 1 ? retencion : null;
  return { ...su, bruto1: b26, bruto2: b27, difAnual: round2(b27 - b26), difMes: round2((b27 - b26) / 12), nPagas: nP, porPaga1, porPaga2,
    difPaga: nP ? round2(porPaga2 - porPaga1) : null, filas, neto1, neto2, difNeto: round2(neto2 - neto1),
    retencion: ret, netoPaga1: ret != null && nP ? round2(porPaga1 * (1 - ret)) : null, netoPaga2: ret != null && nP ? round2(porPaga2 * (1 - ret)) : null,
    netoAnual2: ret != null ? round2(b27 * (1 - ret)) : null };
}

// IPC de referencia de la provincia: el del mes pedido (diciembre por defecto) del año base; si aún no está publicado,
// el último mes publicado de ese año, marcado como provisional. Devuelve { va (en %), mes, provisional, pedido } o null.
export function ipcReferencia(meses, y, mes = 12) {
  const pedido = `${y}-${String(mes || 12).padStart(2, "0")}`, d = meses?.[pedido];
  if (d && d.va != null) return { va: d.va, vm: d.vm ?? null, mes: pedido, provisional: false, pedido };
  const ks = Object.keys(meses || {}).filter((k) => k.startsWith(`${y}-`) && k < pedido && meses[k].va != null).sort();
  const k = ks[ks.length - 1]; return k ? { va: meses[k].va, vm: meses[k].vm ?? null, mes: k, provisional: true, pedido } : null;
}
