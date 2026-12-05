// Base de datos editable (cuentas, conceptos, clasificaciones, suscripciones, activos) guardada como registros sincronizados.
import { xlDate, xlTime } from "./xlsx.js";
import { hash, uid } from "./util.js";

export const CLASES = [
  ["transaccion", "Transacciones", "Transacción"], ["categoria", "Categorías", "Categoría"], ["naturaleza", "Naturalezas económicas", "Naturaleza económica"],
  ["tipoOp", "Tipos de operación", "Tipo de operación"], ["grupo", "Grupos contables", "Grupo contable"], ["periodicidad", "Periodicidades", "Periodicidad"]];
export const TIPOS_CUENTA = ["Ordinaria", "Remunerada", "Ahorro", "Inversión", "Efectivo", "Tarjeta / monedero", "Corretaje", "Otra"];
export const ESTADOS_CUENTA = ["Activa", "Suspendida", "Baja"];
export const ESTADOS_CONCEPTO = ["Activo", "Suspendido", "Inactivo"];
export const ESTADOS_SUS = ["Activa", "Suspendida", "Baja"];
export const PAGOS = { Mensual: 12, Bimestral: 6, Trimestral: 4, Semestral: 2, Anual: 1 };
export const BLOQUES = ["Necesidad", "Deseo", "Ahorro / inversión", ""];
export const TIPOS_ACTIVO = ["Acción", "ETF / Índice", "Fondo de inversión", "Criptomoneda", "Bono / Renta fija", "Materia prima", "Otro"];
export const EFECTOS = ["Suma", "Resta", "Suma o resta", "Sin efecto"];
export const CAT_TYPES = ["cuenta", "concepto", "clasif", "suscripcion", "activo", "config"];
export const DEFAULT_CFG = { id: "cfg-general", tipo: "config", anoBase: new Date().getFullYear(), margen: 0.1, ingresosPrevistos: null, orden: "Menor a mayor gasto",
  ipc: 0.03, tipoPlazo: 0.0218, tipoVista: 0.0029, edad: null, conceptoTraspasoSalida: "", conceptoTraspasoEntrada: "" };

// Construye el catálogo de trabajo a partir de los registros (lo que usan los cálculos y los formularios)
export function buildCat(recs) {
  const live = recs.filter((r) => !r.anulado);
  const cfg = { ...DEFAULT_CFG, ...(live.find((r) => r.tipo === "config") || {}) };
  const cuentas = live.filter((r) => r.tipo === "cuenta").sort(byOrden).map((r) => ({ ...r, tipo: r.clase, _rec: "cuenta" }));
  const conceptos = live.filter((r) => r.tipo === "concepto").sort(byNombre);
  const clasif = {}; for (const [k] of CLASES) clasif[k] = live.filter((r) => r.tipo === "clasif" && r.clase === k).sort(byOrden);
  const suscripciones = live.filter((r) => r.tipo === "suscripcion").sort(byNombre);
  const activos = live.filter((r) => r.tipo === "activo").sort(byNombre).map((r) => ({ ...r, tipo: r.tipoActivo, _rec: "activo" }));
  return { cuentas, conceptos, clasif, suscripciones, activos, cfg, vacio: !cuentas.length && !conceptos.length };
}
const byNombre = (a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es");
const byOrden = (a, b) => (a.orden ?? 1e9) - (b.orden ?? 1e9) || byNombre(a, b);

// Referencias que hay que actualizar cuando se renombra un elemento de la base de datos
export function renameCascade(recs, item, oldName, newName) {
  if (!oldName || oldName === newName) return [];
  const out = []; const up = (r, patch) => out.push({ ...r, ...patch });
  for (const r of recs) {
    if (item.tipo === "cuenta") {
      if ((r.tipo === "registro" || r.tipo === "valoracion") && r.cuenta === oldName) up(r, { cuenta: newName });
      if ((r.tipo === "activo" || r.tipo === "suscripcion") && r.cuenta === oldName) up(r, { cuenta: newName });
    } else if (item.tipo === "concepto") {
      if (r.tipo === "registro" && r.concepto === oldName) up(r, { concepto: newName });
      if (r.tipo === "suscripcion" && r.concepto === oldName) up(r, { concepto: newName });
    } else if (item.tipo === "activo") {
      if ((r.tipo === "operacion" || r.tipo === "valoracion") && r.activo === oldName) up(r, { activo: newName });
    } else if (item.tipo === "clasif" && r.tipo === "concepto") {
      const f = { transaccion: "transaccion", categoria: "categoria", naturaleza: "naturaleza", tipoOp: "tipoOp", grupo: "grupo", periodicidad: "periodicidad" }[item.clase];
      if (r[f] === oldName) up(r, { [f]: newName });
    } else if (item.tipo === "suscripcion") { /* sin referencias */ }
  }
  return out;
}
export function usageOf(recs, item) {
  const n = item.nombre;
  if (item.tipo === "cuenta") return recs.filter((r) => !r.anulado && ((["registro", "valoracion"].includes(r.tipo) && r.cuenta === n) || (["activo", "suscripcion"].includes(r.tipo) && r.cuenta === n))).length;
  if (item.tipo === "concepto") return recs.filter((r) => !r.anulado && (r.tipo === "registro" || r.tipo === "suscripcion") && r.concepto === n).length;
  if (item.tipo === "activo") return recs.filter((r) => !r.anulado && ["operacion", "valoracion"].includes(r.tipo) && r.activo === n).length;
  if (item.tipo === "clasif") return recs.filter((r) => !r.anulado && r.tipo === "concepto" && r[item.clase] === n).length;
  return 0;
}

// Importación completa de la base de datos desde el libro de Excel (identificadores estables: no se duplica)
export const XL_TABLES = ["tblCuentas", "tblConceptos", "tblTransacciones", "tblCategorias", "tblNaturalezas", "tblTiposOperacion", "tblGrupos", "tblPeriodicidad", "tblSuscripciones", "tblActivos", "tblRegistro", "tblInversiones", "tblValoraciones"];
const s = (v) => (v == null ? "" : String(v).trim());
const n = (v) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(String(v).replace(",", ".")));
export async function catalogRecordsFromTables(t, dev) {
  const now = new Date().toISOString(); const out = [];
  const mk = async (tipo, key, o) => out.push({ id: "k" + tipo[0] + "-" + (await hash(tipo + "|" + key)), tipo, ...o, origen: "excel", creado: now, mod: now, dev, anulado: false });
  let i = 0;
  for (const r of t.tblCuentas?.rows || []) { if (!s(r["Cuenta"])) continue; const estado = s(r["Estado"]) === "Suspendida" ? "Suspendida" : s(r["Estado"]) === "Baja" ? "Baja" : "Activa";
    await mk("cuenta", s(r["Cuenta"]), { nombre: s(r["Cuenta"]), entidad: s(r["Entidad"]), clase: s(r["Tipo"]) || "Ordinaria", alta: xlDate(r["Fecha alta"]), capital: n(r["Capital inicial"]) || 0,
      estado, baja: xlDate(r["Fecha baja"]), notas: s(r["Notas"]), orden: i++, historial: [{ fecha: xlDate(r["Fecha alta"]) || now.slice(0, 10), evento: "Alta", nota: "Importada del Excel" }] }); }
  for (const r of t.tblConceptos?.rows || []) { if (!s(r["Concepto"])) continue;
    await mk("concepto", s(r["Concepto"]), { nombre: s(r["Concepto"]), transaccion: s(r["Transacción"]), sentido: s(r["Sentido en cuenta"]), categoria: s(r["Categoría"]), naturaleza: s(r["Naturaleza económica"]),
      tipoOp: s(r["Tipo de operación"]), grupo: s(r["Grupo contable"]), periodicidad: s(r["Periodicidad"]), estado: s(r["Estado"]) || "Activo", descripcion: s(r["Descripción"]),
      presupuestoManual: n(r["Presupuesto manual"]), bloque: s(r["Bloque 50/30/20"]) }); }
  const cl = [["tblTransacciones", "transaccion", "Transacción"], ["tblCategorias", "categoria", "Categoría"], ["tblNaturalezas", "naturaleza", "Naturaleza económica"],
    ["tblTiposOperacion", "tipoOp", "Tipo de operación"], ["tblGrupos", "grupo", "Grupo contable"], ["tblPeriodicidad", "periodicidad", "Periodicidad"]];
  for (const [tb, clase, col] of cl) { let k = 0;
    for (const r of t[tb]?.rows || []) { if (!s(r[col])) continue;
      await mk("clasif", clase + "|" + s(r[col]), { clase, nombre: s(r[col]), descripcion: s(r["Descripción"] ?? r["Descripción técnico-económica"]), orden: k++,
        efectoCuenta: s(r["Efecto en cuenta"]), efectoPatrimonio: s(r["Efecto en patrimonio"]), uso: s(r["Uso operativo"]), criterio: s(r["Criterio de imputación"]),
        ajuste: n(r["Ajuste presupuesto"]), objetivo: n(r["Objetivo presupuesto"]) }); } }
  for (const r of t.tblSuscripciones?.rows || []) { if (!s(r["Nombre"])) continue; const alta = xlDate(r["Fecha alta"]);
    await mk("suscripcion", s(r["Nombre"]), { nombre: s(r["Nombre"]), pago: s(r["Tipo de pago"]) || "Mensual", cuantia: n(r["Cuantía"]) || 0, estado: s(r["Estado"]) || "Activa", alta, baja: xlDate(r["Fecha baja o suspensión"]),
      cuenta: s(r["Cuenta de cargo"]), concepto: s(r["Concepto vinculado"]), notas: s(r["Notas"]), historial: [{ fecha: alta || now.slice(0, 10), evento: "Alta", cuantia: n(r["Cuantía"]) || 0, nota: "Importada del Excel" }] }); }
  for (const r of t.tblActivos?.rows || []) { if (!s(r["Activo"])) continue;
    await mk("activo", s(r["Activo"]), { nombre: s(r["Activo"]), tipoActivo: s(r["Tipo de activo"]), cuenta: s(r["Cuenta de corretaje"]), identificador: s(r["Identificador (ticker / ISIN)"]), notas: s(r["Notas"]) }); }
  return out;
}
export const newItem = (tipo, o) => ({ id: uid(tipo === "clasif" ? "q" : tipo[0] + "c"), tipo, ...o, anulado: false });
