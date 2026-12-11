// Validación de los registros que llegan de fuera (OneDrive, copias de seguridad) y de los que ya hay en el dispositivo al
// cargarlos: forma, tipos, formatos, campos obligatorios de cada tipo y contenido de los ajustes y del diario.
// Un registro que no la supera se descarta (o, si ya estaba en el dispositivo, se aparta) y se anota en el diario;
// nunca se usa en los cálculos ni se muestra.
import { AJUSTES_DEF } from "./db.js";
const TIPOS = new Set(["registro", "operacion", "valoracion", "cuenta", "concepto", "clasif", "suscripcion", "activo", "ajuste", "cierre", "diario"]);
const NUM = ["importe", "valor", "comisiones", "unidades", "capital", "cuantia", "presupuesto", "objetivo", "ajuste", "precio"];
const PROHIBIDAS = ["__proto__", "constructor", "prototype"];
const ID = /^[A-Za-z0-9._:-]{1,160}$/, FECHA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{1,2}:\d{2}(:\d{2})?$/;
// «mod» siempre en el formato de toISOString() (UTC): así se puede comparar sin ambigüedad entre dispositivos
const MOD = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const CATALOGO = new Set(["cuenta", "concepto", "clasif", "suscripcion", "activo"]);
const vacio = (v) => v == null || v === "";
const esNum = (v) => typeof v === "number" && isFinite(v);
const esObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const esTxt = (v) => typeof v === "string";
const textos = (a) => Array.isArray(a) && a.every(esTxt);
// Primer campo de la lista que no es un número (los vacíos se admiten) o que no es texto (null se admite)
const noNum = (o, ks) => ks.find((k) => !vacio(o[k]) && !esNum(o[k]));
const noTxt = (o, ks) => ks.find((k) => o[k] != null && !esTxt(o[k]));
const entero = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

// ---- contenido de cada ajuste: lo que las pantallas usan como número es número, y lo que usan como texto es texto
const AJ_NUM = {
  presupuesto: ["anoBase", "margen", "ingresosPrevistos"],
  indicadores: ["edad", "ipc", "plazo", "vista"],
  hipotecas: ["edad", "plazo", "supuesto", "otrasDeudas", "reservaMeses", "ahorroManual", "ratioMax", "edadFinMax", "fin2Def", "finPedida", "gastosManual", "ingresos", "precio", "tipoManual"],
  planAhorro: ["horizonte", "transferencia"],
};
const AJ_TXT = {
  presupuesto: ["orden", "verPor"], indicadores: ["vivienda", "ipcProvincia", "ipcMes", "ipcConsultado"], traspaso: ["salida", "entrada"],
  hipotecas: ["territorio", "provincia", "estado", "uso", "orden"], planAhorro: ["principal", "gastos", "dim", "base"], ipc: ["consultado", "nombre"],
};
function motivoAjuste(r) {
  if (!Object.prototype.hasOwnProperty.call(AJUSTES_DEF, r.clave)) return "ajuste desconocido";
  const kn = noNum(r, AJ_NUM[r.clave] || []); if (kn) return `${kn} no numérico`;
  const kt = noTxt(r, AJ_TXT[r.clave] || []); if (kt) return `${kt} no es texto`;
  switch (r.clave) {
    case "presupuesto": if (!vacio(r.anoBase) && !entero(r.anoBase, 1900, 2100)) return "año base no válido"; break;
    case "indicadores": if (r.ipcProvincias != null && !textos(r.ipcProvincias)) return "provincias no válidas"; break;
    case "hipotecas":
      if (r.euribor != null && (!esObj(r.euribor) || !esNum(r.euribor.valor) || noTxt(r.euribor, ["mes", "fuente", "origen", "consultado"]) ||
        (r.euribor.irph != null && (!esObj(r.euribor.irph) || !vacio(r.euribor.irph.valor) && !esNum(r.euribor.irph.valor) || noTxt(r.euribor.irph, ["mes"]))))) return "euríbor no válido";
      if (r.ahorroTipos != null && !textos(r.ahorroTipos)) return "tipos de cuenta no válidos";
      if (r.joven != null && typeof r.joven !== "boolean") return "dato «joven» no válido";
      if (r.bonificada != null && typeof r.bonificada !== "boolean") return "dato «bonificada» no válido";
      if (r.propias != null && (!Array.isArray(r.propias) || r.propias.some((o) => !esObj(o)))) return "ofertas propias no válidas";
      if (r.ofertas != null && !esObj(r.ofertas)) return "ofertas no válidas";
      break;
    case "planAhorro": for (const k of ["overrides", "objetivos"]) if (r[k] != null && !esObj(r[k])) return `${k} no válido`;
      if (r.manuales != null && (!Array.isArray(r.manuales) || r.manuales.some((o) => !esObj(o)))) return "partidas manuales no válidas"; break;
    case "ipc":
      if (!vacio(r.consultado) && !FECHA.test(String(r.consultado).slice(0, 10))) return "fecha de consulta no válida";
      if (r.serie != null && (!Array.isArray(r.serie) || r.serie.some((d) => !esObj(d) || !esTxt(d.mes) || !/^\d{4}-\d{2}$/.test(d.mes) || !esNum(d.v)))) return "serie del IPC no válida"; break;
    case "extractos":
      if (r.reglas != null && (!Array.isArray(r.reglas) || r.reglas.some((x) => !esObj(x) || !esTxt(x.texto) || !esTxt(x.concepto)))) return "reglas no válidas";
      if (r.mapeos != null && (!esObj(r.mapeos) || Object.values(r.mapeos).some((m) => !esObj(m) || !(esNum(m.cabecera) && m.cabecera >= 0) || !Array.isArray(m.textos) || m.textos.some((j) => !esNum(j)) ||
        ["fecha", "importe", "cargo", "abono", "saldo"].some((k) => m[k] != null && !esNum(m[k])) || (m.firma != null && !esTxt(m.firma))))) return "columnas no válidas"; break;
    case "metas":
      if (r.lista != null && (!Array.isArray(r.lista) || r.lista.some((m) => !esObj(m) || noTxt(m, ["id", "nombre", "modo", "notas"]) || noNum(m, ["objetivo", "ahorrado"]) ||
        (!vacio(m.fecha) && !(esTxt(m.fecha) && FECHA.test(m.fecha))) || (m.cuentas != null && !textos(m.cuentas)) ||
        (m.aportaciones != null && (!Array.isArray(m.aportaciones) || m.aportaciones.some((a) => !esObj(a) || !esNum(a.importe) || !esTxt(a.fecha))))))) return "metas no válidas"; break;
    case "renta":
      for (const k of ["intereses", "retenciones", "dividendos"]) if (r[k] != null && !textos(r[k])) return `${k} no válido`; break;
  }
  return "";
}
// ---- eventos del diario: los números son números y los textos, textos (se pintan en Diario, Sincronización y el informe)
const EV_NUM = ["sent", "got", "paquetes", "retirados", "activo", "tam", "nuevos"];
const EV_TXT = ["k", "t", "disp", "desc", "error", "archivo", "resumen", "cuenta", "accion", "tipo", "ref", "inicio", "fin", "sid", "modificado"];
function motivoDiario(r) {
  if (!Array.isArray(r.items)) return "diario sin lista de eventos";
  if (noTxt(r, ["dev", "devKind", "devId"])) return "dispositivo no válido";
  for (const e of r.items) {
    if (!esObj(e) || !esTxt(e.t) || isNaN(Date.parse(e.t)) || !esTxt(e.k)) return "evento del diario no válido";
    const kn = noNum(e, EV_NUM); if (kn) return `evento con ${kn} no numérico`;
    const kt = noTxt(e, EV_TXT); if (kt) return `evento con ${kt} que no es texto`;
    if (e.cambios != null && (!Array.isArray(e.cambios) || e.cambios.some((c) => !esObj(c) || noTxt(c, ["campo", "antes", "despues"])))) return "evento con cambios no válidos";
  }
  return "";
}

export function motivoInvalido(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "no es un objeto";
  if (typeof r.id !== "string" || !ID.test(r.id)) return "identificador no válido";
  if (!TIPOS.has(r.tipo)) return "tipo desconocido";
  for (const k of Object.keys(r)) if (PROHIBIDAS.includes(k)) return "clave prohibida";
  for (const k of ["fecha", "alta", "baja"]) if (r[k] != null && r[k] !== "" && (typeof r[k] !== "string" || !FECHA.test(r[k]))) return `${k} no válida`;
  if (r.hora != null && r.hora !== "" && (typeof r.hora !== "string" || !HORA.test(r.hora))) return "hora no válida";
  for (const k of NUM) if (r[k] != null && r[k] !== "" && (typeof r[k] !== "number" || !isFinite(r[k]))) return `${k} no numérico`;
  if (r.mod != null && (typeof r.mod !== "string" || !MOD.test(r.mod) || !(Date.parse(r.mod) <= Date.now() + 864e5))) return "fecha de modificación no válida";
  if (r.adjuntos != null && (!Array.isArray(r.adjuntos) || r.adjuntos.some((a) => !a || typeof a.id !== "string" || !/^a-[A-Za-z0-9-]{1,80}$/.test(a.id)))) return "adjunto no válido";
  for (const k of ["titulo", "notas", "nombre", "concepto", "cuenta", "activo", "categoria", "operacion", "clave", "tipoCuenta", "transaccion", "estado", "dev"]) if (r[k] != null && typeof r[k] !== "string") return `${k} no es texto`;
  // Campos obligatorios de cada tipo (un registro anulado ya no se usa en ningún cálculo: basta con su identificador y su tipo)
  if (!r.anulado) {
    if (r.tipo === "registro" && !r.fecha) return "falta la fecha";
    if (r.tipo === "operacion" && (!r.fecha || !r.operacion || !r.activo)) return "faltan la fecha, el activo o la operación";
    if (r.tipo === "valoracion" && (!r.fecha || !r.cuenta)) return "faltan la fecha o la cuenta";
    if (CATALOGO.has(r.tipo) && !String(r.nombre ?? "").trim()) return "falta el nombre";
    if (r.tipo === "clasif" && (typeof r.lista !== "string" || !r.lista)) return "falta la lista";
    if (r.tipo === "ajuste") { const m = motivoAjuste(r); if (m) return m; }
  }
  if (r.tipo === "diario") { const m = motivoDiario(r); if (m) return m; }
  return "";
}
export const esValido = (r) => !motivoInvalido(r);
