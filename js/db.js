// Bases de datos editables (se sincronizan como el resto de anotaciones): cuentas, conceptos, clasificaciones,
// suscripciones, activos y ajustes. Este módulo construye el catálogo y hace la importación desde el Excel.
import { xlDate, xlTime } from "./xlsx.js";
import { hash, uid } from "./util.js";

export const LISTAS = {
  transaccion: { s: "Transacción", t: "Transacciones", campo: "transaccion", tabla: "tblTransacciones", col: "Transacción" },
  categoria: { s: "Categoría", t: "Categorías", campo: "categoria", tabla: "tblCategorias", col: "Categoría" },
  naturaleza: { s: "Naturaleza económica", t: "Naturalezas económicas", campo: "naturaleza", tabla: "tblNaturalezas", col: "Naturaleza económica" },
  tipoOp: { s: "Tipo de operación", t: "Tipos de operación", campo: "tipoOp", tabla: "tblTiposOperacion", col: "Tipo de operación" },
  grupo: { s: "Grupo contable", t: "Grupos contables", campo: "grupo", tabla: "tblGrupos", col: "Grupo contable" },
  periodicidad: { s: "Periodicidad", t: "Periodicidades", campo: "periodicidad", tabla: "tblPeriodicidad", col: "Periodicidad" },
  tipoCuenta: { s: "Tipo de cuenta", t: "Tipos de cuenta", campo: null },
  tipoActivo: { s: "Tipo de activo", t: "Tipos de activo", campo: null },
};
export const PRESUP_LISTAS = ["categoria", "naturaleza", "tipoOp", "grupo", "periodicidad"];
export const ESTADOS_CUENTA = ["Activa", "Suspendida", "Baja"];
export const ESTADOS_CONCEPTO = ["Activo", "Suspendido", "Inactivo"];
export const ESTADOS_SUSCRIPCION = ["Activa", "Suspendida", "Baja"];
export const PAGOS = { Mensual: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12 };
export const BLOQUES = ["Necesidad", "Deseo"];
export const OPERACIONES = ["Compra", "Venta parcial", "Venta total", "Dividendo"];

const DEF_CLASIF = {
  transaccion: [["Gasto", "Dinero que sale: baja el saldo y el patrimonio.", "Resta", "Resta"], ["Ingreso", "Dinero que entra: sube el saldo y el patrimonio.", "Suma", "Suma"],
    ["No procesable", "Cambia el saldo, pero no el patrimonio: traspasos y correcciones.", "Según concepto", "Sin efecto"]],
  periodicidad: [["Recurrente fijo", "Se repite con la misma cantidad."], ["Recurrente variable", "Se repite con cantidades distintas."],
    ["Ocasional", "Sucede de vez en cuando."], ["Extraordinario", "Sucede muy pocas veces."]],
  tipoCuenta: ["Ordinaria", "Remunerada", "Ahorro", "Inversión", "Efectivo", "Tarjeta / monedero", "Otra", "Corretaje"].map((n) => [n, ""]),
  tipoActivo: ["Acción", "ETF / Índice", "Fondo de inversión", "Criptomoneda", "Bono / Renta fija", "Materia prima", "Otro"].map((n) => [n, ""]),
};
export const AJUSTES_DEF = {
  traspaso: { salida: "", entrada: "" },
  presupuesto: { anoBase: null, margen: 0.1, ingresosPrevistos: null, orden: "Menor a mayor gasto", verPor: "categoria" },
  hipotecas: {},
  situacion: {},                                  // Vivienda y Préstamos (2.29.0): datos a mano de la situación financiera, comunes
  salario: {},                                    // Planificar › Subida salarial (2.29.0): bruto anual, provincia, IPC y pagas
  prestamos: {},                                  // Planificar › Préstamos (2.29.0): datos a mano, simulador y ofertas propias
  planAhorro: {},
  indicadores: { edad: null, ipc: 0.049, plazo: 0.0218, vista: 0.0029, vivienda: "Cuota de vivienda" },
  extractos: { reglas: [], mapeos: {} },          // importación de extractos: reglas texto → concepto y columnas recordadas por cuenta
  metas: { lista: [] },                           // metas de ahorro
  renta: { intereses: null, retenciones: [] },    // conceptos para el resumen de la Renta (null = detección automática)
  ipc: { serie: [], consultado: "" },             // índice general del IPC (INE), para el patrimonio en euros constantes
};
const now = () => new Date().toISOString();
const sid = async (tipo, key) => `xk-${tipo}-${await hash(tipo + "|" + key.toLowerCase())}`;

export async function defaultRecords(dev) {
  const out = [];
  for (const [lista, rows] of Object.entries(DEF_CLASIF)) for (const [nombre, descripcion, efC, efP] of rows)
    out.push(await mkClasif(lista, { nombre, descripcion, efectoCuenta: efC || "", efectoPatrimonio: efP || "" }, dev));
  return out;
}
async function mkClasif(lista, o, dev) { return { id: await sid("clasif", lista + "|" + o.nombre), tipo: "clasif", lista, ajuste: null, objetivo: null, ...o, creado: now(), mod: now(), dev, anulado: false }; }

// ------------------------------------------------------------------ catálogo a partir de los registros
export function buildCatalog(recs) {
  const live = recs.filter((r) => !r.anulado);
  const by = (t) => live.filter((r) => r.tipo === t).sort((a, b) => (Number(a.orden ?? 1e9) || 0) - (Number(b.orden ?? 1e9) || 0) || String(a.nombre ?? "").localeCompare(String(b.nombre ?? ""), "es"));
  const clasif = {}; for (const k of Object.keys(LISTAS)) clasif[k] = by("clasif").filter((c) => c.lista === k);
  const ajustes = {}; for (const [k, d] of Object.entries(AJUSTES_DEF)) ajustes[k] = { ...d, ...(live.find((r) => r.tipo === "ajuste" && r.clave === k) || {}) };
  const cat = { cuentas: by("cuenta"), conceptos: by("concepto"), clasif, suscripciones: by("suscripcion"), activos: by("activo"), ajustes };
  cat.cuenta = new Map(cat.cuentas.map((c) => [c.nombre, c])); cat.concepto = new Map(cat.conceptos.map((c) => [c.nombre, c]));
  cat.activo = new Map(cat.activos.map((c) => [c.nombre, c]));
  cat.trans = new Map(clasif.transaccion.map((c) => [c.nombre, c]));
  if (!ajustes.traspaso.salida || !cat.concepto.has(ajustes.traspaso.salida)) {
    const np = cat.conceptos.filter((c) => effects(cat, c).pat === "Sin efecto");
    ajustes.traspaso.salida = (np.find((c) => /transfer/i.test(c.nombre) && c.sentido === "Salida") || np.find((c) => c.sentido === "Salida"))?.nombre || "";
    ajustes.traspaso.entrada = (np.find((c) => /transfer/i.test(c.nombre) && c.sentido === "Entrada") || np.find((c) => c.sentido === "Entrada"))?.nombre || "";
  }
  cat.vacio = !cat.cuentas.length && !cat.conceptos.length;
  return cat;
}
// efecto de un concepto: en la cuenta (Entrada/Salida) y en el patrimonio (Suma/Resta/Sin efecto)
export function effects(cat, c) {
  if (!c) return { sen: null, pat: "Sin efecto" };
  const t = cat.trans.get(c.transaccion);
  const efC = t?.efectoCuenta || (c.transaccion === "Gasto" ? "Resta" : c.transaccion === "Ingreso" ? "Suma" : "Según concepto");
  const efP = t?.efectoPatrimonio || (c.transaccion === "Gasto" ? "Resta" : c.transaccion === "Ingreso" ? "Suma" : "Sin efecto");
  const sen = efC === "Suma" ? "Entrada" : efC === "Resta" ? "Salida" : c.sentido || null;
  return { sen, pat: efP };
}

// ------------------------------------------------------------------ importación desde el libro de Excel
const s = (v) => (v == null ? "" : String(v).trim());
const n = (v) => (typeof v === "number" ? v : v == null || v === "" ? null : Number(String(v).replace(",", ".")));
export const IMPORT_TABLES = ["tblCuentas", "tblConceptos", "tblTransacciones", "tblCategorias", "tblNaturalezas", "tblTiposOperacion", "tblGrupos", "tblPeriodicidad",
  "tblSuscripciones", "tblActivos", "tblRegistro", "tblInversiones", "tblValoraciones"];
export async function recordsFromExcel(t, dev, { historico = true, catalogos = true } = {}) {
  const out = [], T = now();
  const base = (tipo, id, o) => ({ id, tipo, ...o, origen: "excel", creado: T, mod: T, dev, anulado: false });
  if (catalogos) {
    for (const r of t.tblCuentas?.rows || []) if (s(r["Cuenta"])) out.push(base("cuenta", await sid("cuenta", s(r["Cuenta"])), {
      nombre: s(r["Cuenta"]), entidad: s(r["Entidad"]), tipoCuenta: s(r["Tipo"]), alta: xlDate(r["Fecha alta"]), capital: n(r["Capital inicial"]) || 0,
      estado: s(r["Estado"]) || "Activa", baja: xlDate(r["Fecha baja"]), notas: s(r["Notas"]) }));
    for (const r of t.tblConceptos?.rows || []) if (s(r["Concepto"])) out.push(base("concepto", await sid("concepto", s(r["Concepto"])), {
      nombre: s(r["Concepto"]), transaccion: s(r["Transacción"]), sentido: s(r["Sentido en cuenta"]), categoria: s(r["Categoría"]), naturaleza: s(r["Naturaleza económica"]),
      tipoOp: s(r["Tipo de operación"]), grupo: s(r["Grupo contable"]), periodicidad: s(r["Periodicidad"]), estado: s(r["Estado"]) || "Activo", descripcion: s(r["Descripción"]),
      justificacion: s(r["Justificación presupuesto"]), presupuesto: n(r["Presupuesto manual"]), bloque: s(r["Bloque 50/30/20"]) }));
    for (const [lista, L] of Object.entries(LISTAS)) {
      if (!L.tabla) continue;
      for (const r of t[L.tabla]?.rows || []) { const nm = s(r[L.col]); if (!nm) continue;
        out.push(await mkClasif(lista, { nombre: nm, descripcion: s(r["Descripción"] ?? r["Descripción técnico-económica"]), efectoCuenta: s(r["Efecto en cuenta"]).replace("Suma o resta", "Según concepto"),
          efectoPatrimonio: s(r["Efecto en patrimonio"]), uso: s(r["Uso operativo"]), criterio: s(r["Criterio de imputación"]), ajuste: n(r["Ajuste presupuesto"]), objetivo: n(r["Objetivo presupuesto"]) }, dev)); }
    }
    for (const r of t.tblSuscripciones?.rows || []) if (s(r["Nombre"])) out.push(base("suscripcion", await sid("suscripcion", s(r["Nombre"])), {
      nombre: s(r["Nombre"]), pago: s(r["Tipo de pago"]) || "Mensual", cuantia: n(r["Cuantía"]) || 0, estado: s(r["Estado"]) || "Activa", alta: xlDate(r["Fecha alta"]),
      baja: xlDate(r["Fecha baja o suspensión"]), cuenta: s(r["Cuenta de cargo"]), concepto: s(r["Concepto vinculado"]), notas: s(r["Notas"]), precios: [] }));
    for (const r of t.tblActivos?.rows || []) if (s(r["Activo"])) out.push(base("activo", await sid("activo", s(r["Activo"])), {
      nombre: s(r["Activo"]), tipoActivo: s(r["Tipo de activo"]), cuenta: s(r["Cuenta de corretaje"]), identificador: s(r["Identificador (ticker / ISIN)"]), notas: s(r["Notas"]) }));
  }
  if (historico) {
    const mk = async (tipo, o, row) => base(tipo, "x" + tipo[0] + "-" + (await hash(tipo + "|" + JSON.stringify(o) + "|" + row)), o);
    for (const r of t.tblRegistro?.rows || []) { const o = { titulo: s(r["Título"]), fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), cuenta: s(r["Cuenta"]), concepto: s(r["Concepto"]), importe: n(r["Importe"]) || 0, notas: s(r["Notas"]) };
      if (o.fecha && o.cuenta && o.concepto) out.push(await mk("registro", o, r.__row)); }
    for (const r of t.tblInversiones?.rows || []) { const o = { fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), activo: s(r["Activo"]), operacion: s(r["Operación"]), importe: n(r["Importe"]) || 0, comisiones: n(r["Comisiones"]) || 0, notas: s(r["Notas"]) };
      if (o.fecha && o.activo && o.operacion) out.push(await mk("operacion", o, r.__row)); }
    for (const r of t.tblValoraciones?.rows || []) { const o = { fecha: xlDate(r["Fecha"]), hora: xlTime(r["Hora"]), cuenta: s(r["Cuenta de corretaje"]), activo: s(r["Activo"]), valor: n(r["Valor"]) || 0, notas: s(r["Notas"]) };
      if (o.fecha && o.cuenta && r["Valor"] != null) out.push(await mk("valoracion", o, r.__row)); }
  }
  // listas que el Excel no tiene como tabla: tipos de cuenta y de activo
  for (const lista of ["tipoCuenta", "tipoActivo"]) for (const [nombre] of DEF_CLASIF[lista]) out.push(await mkClasif(lista, { nombre, descripcion: "" }, dev));
  if (!(t.tblTransacciones?.rows?.length)) for (const [nombre, d, c, p] of DEF_CLASIF.transaccion) out.push(await mkClasif("transaccion", { nombre, descripcion: d, efectoCuenta: c, efectoPatrimonio: p }, dev));
  return out;
}
// Al cambiar el nombre de un elemento, actualiza todas las anotaciones y fichas que lo usan
// Lo que recuerda la importación de extractos (2.31.0) guarda nombres de cuentas y conceptos: reglas, números reconocidos, formatos, columnas y lotes
function renombraExtractos(r, kind, de, a) {
  const c = (v) => (Array.isArray(v) ? v.map(c) : v === de ? a : v), vals = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, c(v)])), o = { ...r };
  if (kind === "concepto") { if (r.reglas) o.reglas = r.reglas.map((x) => ({ ...x, concepto: c(x.concepto) })); if (r.importes) o.importes = r.importes.map((x) => ({ ...x, concepto: c(x.concepto) })); }
  else { for (const k of ["ibans", "ultimas"]) if (r[k]) o[k] = vals(r[k]); if (r.mapeos) o.mapeos = Object.fromEntries(Object.entries(r.mapeos).map(([k, v]) => [c(k), v]));
    if (r.importes) o.importes = r.importes.map((x) => ({ ...x, origen: c(x.origen), cuenta: c(x.cuenta) })); if (r.lotes) o.lotes = r.lotes.map((L) => ({ ...L, cuenta: c(L.cuenta) })); }
  return JSON.stringify(o) === JSON.stringify(r) ? null : o;
}
export function cascadeRename(recs, kind, oldName, newName) {
  if (!oldName || oldName === newName) return [];
  const out = [];
  const upd = (r, f) => out.push({ ...r, [f]: newName });
  for (const r of recs) {
    if (r.anulado) continue;
    if (r.tipo === "ajuste" && r.clave === "extractos" && (kind === "cuenta" || kind === "concepto")) { const x = renombraExtractos(r, kind, oldName, newName); if (x) out.push(x); continue; }
    // las metas de ahorro y el plan de ahorro también guardan nombres de cuentas (S5-04)
    if (kind === "cuenta" && r.tipo === "ajuste") { const c = (v) => (v === oldName ? newName : v);
      if (r.clave === "metas" && Array.isArray(r.lista) && r.lista.some((m) => m.cuentas?.includes(oldName))) out.push({ ...r, lista: r.lista.map((m) => (m.cuentas?.includes(oldName) ? { ...m, cuentas: m.cuentas.map(c) } : m)) });
      if (r.clave === "planAhorro" && (r.principal === oldName || r.gastos === oldName)) out.push({ ...r, principal: c(r.principal), gastos: c(r.gastos) }); continue; }
    if (kind === "cuenta") { if ((r.tipo === "registro" || r.tipo === "valoracion" || r.tipo === "suscripcion" || r.tipo === "activo") && r.cuenta === oldName) upd(r, "cuenta"); }
    else if (kind === "concepto") { if ((r.tipo === "registro" || r.tipo === "suscripcion") && r.concepto === oldName) upd(r, "concepto");
      if (r.tipo === "ajuste" && r.clave === "traspaso" && (r.salida === oldName || r.entrada === oldName)) out.push({ ...r, salida: r.salida === oldName ? newName : r.salida, entrada: r.entrada === oldName ? newName : r.entrada }); }
    else if (kind === "activo") { if ((r.tipo === "operacion" || r.tipo === "valoracion") && r.activo === oldName) upd(r, "activo"); }
    else if (LISTAS[kind]?.campo) { if (r.tipo === "concepto" && r[LISTAS[kind].campo] === oldName) upd(r, LISTAS[kind].campo); }
    else if (kind === "tipoCuenta") { if (r.tipo === "cuenta" && r.tipoCuenta === oldName) upd(r, "tipoCuenta"); }
    else if (kind === "tipoActivo") { if (r.tipo === "activo" && r.tipoActivo === oldName) upd(r, "tipoActivo"); }
  }
  return out;
}
export const newId = (tipo) => uid({ cuenta: "kc", concepto: "kn", clasif: "kl", suscripcion: "ks", activo: "ka", ajuste: "aj" }[tipo] || "k");
