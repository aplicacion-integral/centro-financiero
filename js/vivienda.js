// Planificar › Vivienda (2.30.0): datos comunes a la pantalla y al informe anual en PDF. Configuración guardada (ajuste «hipotecas»),
// ofertas vigentes, situación actual (módulo común js/situacion.js), perfil para el motor (js/hipoteca.js) y el cálculo de
// «Comprar una vivienda: ¿cuánto necesito ahorrar?» para el precio indicado: por oferta y la mejor, con la fecha estimada en la que se
// reúne lo que falta con dos ritmos de ahorro (el medio real de sus datos y el de los ingresos − gastos escritos a mano).
import { S } from "./ctx.js";
import { OFERTAS_BASE, EURIBOR_RESPALDO, PROV_TERR } from "./hipotecas-datos.js";
import { ahorroNecesario, fechaObjetivo, queHariaFalta } from "./hipoteca.js";
import { situacionActual, AHORRO_TIPOS } from "./situacion.js";

export const DEF_HIPOTECAS = { territorio: null, estado: "usada", uso: "habitual", supuesto: -1, tipoManual: "", precio: null, plazo: 30, finPedida: null, bonificada: true,
  ingresos: null, otrasDeudas: 0, edad: null, joven: null, reservaMeses: 3, ahorroTipos: AHORRO_TIPOS, ahorroManual: null, ratioMax: 0.35, edadFinMax: 75, fin2Def: 70,
  euribor: null, ofertas: {}, propias: [], orden: "necesario", modo: "permitir", ordenCap: "precio", gastos: {} };
export function cfgHipotecas() { return { ...DEF_HIPOTECAS, ...(S.cat.ajustes.hipotecas || {}) }; }

// Ofertas vigentes: las de referencia con sus correcciones, menos las ocultas, más las propias
export function ofertasVigentes(c) {
  const base = OFERTAS_BASE.map((o) => ({ ...o, ...(c.ofertas?.[o.id] || {}), origen: c.ofertas?.[o.id] ? "corregida" : "referencia" }));
  return [...base, ...(c.propias || []).map((o) => ({ ...o, origen: "propia" }))].filter((o) => !o.oculta);
}
// Provincia elegida (o deducida de la comunidad guardada en versiones anteriores, o de la provincia del IPC)
export function provinciaDe(c) {
  if (c.provincia && PROV_TERR[c.provincia]) return c.provincia;
  const ipcP = S.cat.ajustes.indicadores?.ipcProvincia;
  if (ipcP && PROV_TERR[ipcP] && (!c.territorio || PROV_TERR[ipcP] === c.territorio)) return ipcP;
  return Object.keys(PROV_TERR).find((p) => PROV_TERR[p] === c.territorio) || "";   // sin elegir: la pantalla la pide una vez; no se supone ninguna (S4-06)
}
// Gastos de compraventa escritos a mano (vacío = estimación automática)
export function gastosAMano(c) {
  const g = c.gastos && typeof c.gastos === "object" ? c.gastos : {}, out = {};
  for (const k of ["notaria", "registro", "gestoria", "tasacion", "otros"]) if (typeof g[k] === "number" && isFinite(g[k]) && g[k] >= 0) out[k] = g[k];
  return out;
}

// Todo lo que necesitan la pantalla y el informe
export function datosVivienda() {
  const SA = situacionActual(), c0 = { ...cfgHipotecas(), ...SA.c, ratioMax: SA.c.ratio, otrasDeudas: SA.deudas }, prov = provinciaDe(c0), c = { ...c0, provincia: prov, territorio: PROV_TERR[prov] || null };
  const sit = SA.sit, edad = [c.edad, S.cat.ajustes.indicadores?.edad].find((x) => typeof x === "number" && Number.isFinite(x)) ?? null;
  const eurib = c.euribor || { ...EURIBOR_RESPALDO, origen: "respaldo" }, e = eurib.valor;
  // Ingresos de un cotitular (2.30.1): se suman a los suyos en todos los cálculos de Vivienda (no en Préstamos)
  const cotitular = typeof c.cotitular === "number" && c.cotitular > 0 ? c.cotitular : 0, ingresos = sit.ingresos + cotitular;
  const perfil = { ingresos, cotitular, otrasDeudas: c.otrasDeudas || 0, ahorro: sit.ahorro, edad, joven: c.joven ?? (edad != null && edad <= 35), plazo: c.plazo, ratioMax: c.ratioMax,
    edadFinMax: c.edadFinMax, bonificada: c.bonificada, uso: c.uso, fin2Def: c.fin2Def, finPedida: c.finPedida };
  const v = { territorio: c.territorio, estado: c.estado, supuesto: c.estado === "usada" ? Number(c.supuesto) : -1, tipoManual: c.tipoManual };
  c.ingTotal = ingresos; c.cotitularIng = cotitular;
  return { SA, c, sit, edad, eurib, e, perfil, v, offs: ofertasVigentes(c), gastos: gastosAMano(c), cotitular, ingresos, escenario: c.escenario === "8020" ? "8020" : "banco" };
}

// Ritmos de ahorro al mes: el medio real del registro y el de los ingresos − gastos (con lo escrito a mano, si lo hay)
export function ritmosAhorro(sit, c) {
  const real = sit.ingAuto - sit.gasAuto, manual = sit.ingresos - sit.gastos, aMano = c.ingresos != null || c.gastosManual != null;
  return { real, manual, aMano };
}

// «¿Cuánto necesito ahorrar?» para el precio P (por defecto, el guardado): por oferta y la mejor (la que pide menos ahorro; a igualdad,
// la que cuesta menos en total al banco), y las dos fechas. null si no hay precio.
export function calculoCompra(D = datosVivienda(), P = D.c.precio, hoy = new Date()) {
  if (!(P > 0) || !D.c.provincia) return null;   // sin provincia no se conocen los impuestos
  const filas = D.offs.map((o) => ahorroNecesario(o, P, D.perfil, D.e, D.v, D.gastos));
  const posibles = filas.filter((x) => x.posible && x.L > 0);
  const best = posibles.length ? posibles.reduce((m, x) => (x.necesario < m.necesario - 0.005 || (Math.abs(x.necesario - m.necesario) <= 0.005 && x.totalBanco < m.totalBanco) ? x : m)) : null;
  const R = ritmosAhorro(D.sit, D.c);
  const fechas = best ? { real: fechaObjetivo(best.falta, R.real, hoy), manual: fechaObjetivo(best.falta, R.manual, hoy) } : null;
  // Operación estándar 80/20 (préstamo = financiación máxima × precio, sin el límite de la cuota): por oferta, con «qué haría falta»;
  // la mejor es la de menor cuota (la que más cerca está de aprobarse), y a igualdad la que menos ahorro pide
  const q = D.offs.map((o) => queHariaFalta(o, P, D.perfil, D.e, D.v, D.gastos));
  const q8 = q.filter((x) => x.s.posible && x.s.L > 0), best8 = q8.length ? q8.reduce((m, x) => (x.s.cRef < m.s.cRef - 0.005 || (Math.abs(x.s.cRef - m.s.cRef) <= 0.005 && x.s.necesario < m.s.necesario) ? x : m)) : null;
  const fechas8 = best8 ? { real: fechaObjetivo(best8.s.falta, R.real, hoy), manual: fechaObjetivo(best8.s.falta, R.manual, hoy) } : null;
  return { P, D, sit: D.sit, filas, posibles, best, ritmos: R, fechas, viables: filas.filter((x) => x.viable).length, escenario: D.escenario, q, best8, fechas8 };
}

// Fecha estimada en texto: «febrero de 2030 (en 38 meses)», «Ya lo tiene» o «No alcanzable con este ritmo»
const MES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function textoFecha(f) {
  if (!f) return "—";
  if (f.estado === "ya") return "Ya lo tiene";
  if (f.estado === "no") return "No alcanzable con este ritmo";
  return `${MES_L[f.fecha.getMonth()]} de ${f.fecha.getFullYear()} (en ${f.meses} ${f.meses === 1 ? "mes" : "meses"})`;
}
