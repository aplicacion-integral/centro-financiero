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
  hipotecas: ["cotitular", "edad", "plazo", "supuesto", "otrasDeudas", "reservaMeses", "ahorroManual", "ratioMax", "edadFinMax", "fin2Def", "finPedida", "gastosManual", "ingresos", "precio", "tipoManual"],
  planAhorro: ["horizonte", "transferencia"],
  prestamos: ["ingresos", "gastosManual", "ahorroManual", "reservaMeses", "deudasManual", "ratio", "tinRef", "importe", "plazo", "tin", "aperturaPct", "aperturaEur", "otros", "antMes", "antImporte"],
  situacion: ["ingresos", "gastosManual", "ahorroManual", "reservaMeses", "deudasManual", "ratio"],
  salario: ["bruto", "base", "mes", "pct", "ipcManual", "nPagas", "retencion"],
};
const AJ_TXT = {
  presupuesto: ["orden", "verPor"], indicadores: ["vivienda", "ipcProvincia", "ipcMes", "ipcConsultado"], traspaso: ["salida", "entrada"],
  hipotecas: ["territorio", "provincia", "estado", "uso", "orden", "modo", "ordenCap", "escenario"], planAhorro: ["principal", "gastos", "dim", "base"], ipc: ["consultado", "nombre"], prestamos: ["orden"], salario: ["provincia"],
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
      if (!vacio(r.cotitular) && !(r.cotitular >= 0 && r.cotitular <= 1e6)) return "ingresos del cotitular no válidos";
      if (r.escenario != null && r.escenario !== "banco" && r.escenario !== "8020") return "escenario no válido";
      if (r.gastos != null && (!esObj(r.gastos) || Object.values(r.gastos).some((x) => x != null && !(esNum(x) && x >= 0)))) return "gastos de compraventa no válidos";
      break;
    case "prestamos":
      if (r.ahorroTipos != null && !textos(r.ahorroTipos)) return "tipos de cuenta no válidos";
      if (r.propias != null && (!Array.isArray(r.propias) || r.propias.some((o) => !esObj(o) || noTxt(o, ["id", "banco", "producto", "req", "notas", "fuente", "fecha"]) || noNum(o, ["tin", "tae", "min", "max", "plazoMax", "aperturaPct", "aperturaEur"])))) return "ofertas de préstamo no válidas";
      break;
    case "situacion":
      if (r.ahorroTipos != null && !textos(r.ahorroTipos)) return "tipos de cuenta no válidos";
      if (!vacio(r.reservaMeses) && !(r.reservaMeses >= 0 && r.reservaMeses <= 60)) return "colchón de emergencia no válido";
      if (!vacio(r.ratio) && !(r.ratio > 0 && r.ratio <= 1)) return "endeudamiento máximo no válido";
      break;
    case "salario":
      if (!vacio(r.bruto) && !(r.bruto > 0 && r.bruto <= 1e7)) return "bruto anual no válido";
      if (!vacio(r.base) && !entero(r.base, 1900, 2100)) return "año base no válido";
      if (!vacio(r.mes) && !entero(r.mes, 1, 12)) return "mes no válido";
      if (!vacio(r.pct) && !(r.pct >= 0 && r.pct <= 2)) return "porcentaje del IPC no válido";
      if (!vacio(r.ipcManual) && !(r.ipcManual >= -0.2 && r.ipcManual <= 0.5)) return "IPC no válido";
      if (!vacio(r.nPagas) && !entero(r.nPagas, 1, 20)) return "número de pagas no válido";
      if (!vacio(r.retencion) && !(r.retencion >= 0 && r.retencion <= 0.6)) return "retención no válida";
      if (r.conceptos != null && !textos(r.conceptos)) return "conceptos no válidos";
      for (const k of ["aplicarNegativo", "completar"]) if (r[k] != null && typeof r[k] !== "boolean") return `dato «${k}» no válido`;
      break;
    case "planAhorro": for (const k of ["overrides", "objetivos"]) if (r[k] != null && !esObj(r[k])) return `${k} no válido`;
      if (r.manuales != null && (!Array.isArray(r.manuales) || r.manuales.some((o) => !esObj(o)))) return "partidas manuales no válidas"; break;
    case "ipc":
      if (!vacio(r.consultado) && !FECHA.test(String(r.consultado).slice(0, 10))) return "fecha de consulta no válida";
      if (r.serie != null && (!Array.isArray(r.serie) || r.serie.some((d) => !esObj(d) || !esTxt(d.mes) || !/^\d{4}-\d{2}$/.test(d.mes) || !esNum(d.v)))) return "serie del IPC no válida"; break;
    case "extractos":
      if (r.reglas != null && (!Array.isArray(r.reglas) || r.reglas.some((x) => !esObj(x) || !esTxt(x.texto) || !esTxt(x.concepto)))) return "reglas no válidas";
      if (r.mapeos != null && (!esObj(r.mapeos) || Object.values(r.mapeos).some((m) => !esObj(m) || !(esNum(m.cabecera) && m.cabecera >= 0) || !Array.isArray(m.textos) || m.textos.some((j) => !esNum(j)) ||
        ["fecha", "importe", "cargo", "abono", "saldo"].some((k) => m[k] != null && !esNum(m[k])) || (m.firma != null && !esTxt(m.firma))))) return "columnas no válidas";
      // 2.31.0 (opcionales; la 2.30.x los ignora): números de cuenta aprendidos, última cuenta por formato, revisar antes de importar y lotes
      if (r.ibans != null && (!esObj(r.ibans) || Object.entries(r.ibans).some(([k, v]) => !/^(H[0-9a-f]{5}|N\d{8}-[0-9a-f]{5}|M\d{8}|E\d{18})$/.test(k) || !(esTxt(v) || (textos(v) && v.length <= 10))))) return "números de cuenta no válidos";   // de las primeras 2.31.0: solo se admite para pasarlo al dispositivo y quitarlo del ajuste (S4-04)
      if (r.sal != null && !/^[0-9a-f]{32}$/.test(r.sal)) return "clave de los números de cuenta no válida";
      if (r.ultimas != null && (!esObj(r.ultimas) || Object.keys(r.ultimas).length > 200 || Object.entries(r.ultimas).some(([k, v]) => k.length > 160 || PROHIBIDAS.includes(k) || !(esTxt(v) || (textos(v) && v.length <= 10))))) return "formatos no válidos";
      if (r.importes != null) { const vistas = new Set();   // reglas del usuario «importe → destino»: una sola por cuenta de origen e importe
        if (!Array.isArray(r.importes) || r.importes.length > 200) return "reglas de importe no válidas";
        for (const x of r.importes) { if (!esObj(x) || !/^i-[A-Za-z0-9-]{1,60}$/.test(x.id || "") || corto(x, ["origen", "cuenta", "concepto"]) || !x.origen || !esNum(x.importe) || !(x.importe > 0 && x.importe < 1e9) || !x.cuenta === !x.concepto || x.cuenta === x.origen ||
            (!vacio(x.desde) && !(esTxt(x.desde) && FECHA.test(x.desde))) || (!vacio(x.creada) && !(esTxt(x.creada) && MOD.test(x.creada))) || (x.anteriores != null && typeof x.anteriores !== "boolean")) return "regla de importe no válida";
          const k = `${x.origen}|${Math.round(x.importe * 100)}`; if (vistas.has(k)) return "dos reglas con la misma cuenta e importe"; vistas.add(k); } }
      if (r.revisar != null && typeof r.revisar !== "boolean") return "opción de revisión no válida";
      if (r.lotes != null && (!Array.isArray(r.lotes) || r.lotes.length > 50 || r.lotes.some((L) => motivoLote(L)))) return "historial de importaciones no válido";
      break;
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

// Lote de importación de extractos (2.31.0)
const LOTE = /^l-[A-Za-z0-9-]{1,60}$/;
const corto = (o, ks, n = 300) => ks.find((k) => o[k] != null && (!esTxt(o[k]) || o[k].length > n));
const filaLote = (d) => esObj(d) && !corto(d, ["texto", "motivo"]) && !noNum(d, ["importe"]) && (vacio(d.fecha) || (esTxt(d.fecha) && FECHA.test(d.fecha)));
function motivoLote(L) {
  if (!esObj(L) || !LOTE.test(L.id || "")) return "lote";
  if (corto(L, ["archivo", "formato", "cuenta", "origenCuenta", "motivoCuenta"])) return "texto";
  for (const k of ["desde", "hasta"]) if (!vacio(L[k]) && !(esTxt(L[k]) && FECHA.test(L[k]))) return k;
  for (const k of ["fecha", "deshecho"]) if (!vacio(L[k]) && !(esTxt(L[k]) && MOD.test(L[k]))) return k;
  if (noNum(L, ["leidos", "anadidos", "contrapartidas", "descartadosN", "reincluidos", "pendientes", "traspasos", "ilegibles", "posiblesN", "sugeridos", "anteriores", "comercio", "saldoAntes"])) return "número";
  if (L.saldo != null && (!esObj(L.saldo) || corto(L.saldo, ["estado"]) || noNum(L.saldo, ["dif", "saldoFin", "finalApp", "difFinal"]))) return "saldo";
  for (const k of ["descartados", "posibles"]) if (L[k] != null && (!Array.isArray(L[k]) || L[k].length > 400 || !L[k].every(filaLote))) return k;
  if (L.propios != null && !(Array.isArray(L.propios) && L.propios.length <= 300 && L.propios.every((q) => Array.isArray(q) && q.length === 3 && /^[0-9a-f]{8}$/.test(q[0]) && typeof q[1] === "number" && Math.abs(q[1]) <= 1e9 && /^\d{4}-\d{2}-\d{2}$/.test(q[2])))) return "propios";
  if (L.vistos != null && !(esTxt(L.vistos) && L.vistos.length <= 160000 && /^(?:[0-9a-f]{8})*$/.test(L.vistos))) return "vistos";
  if (L.fk != null && !(esTxt(L.fk) && /^[0-9a-f]{8}$/.test(L.fk))) return "formato";
  if (L.modificados != null && (!Array.isArray(L.modificados) || L.modificados.length > 5000 || L.modificados.some((d) => !esObj(d) || !ID.test(d.id || "") || corto(d, ["concepto", "grupo", "puesto", "puestoGrupo", "notas", "creada"])))) return "modificados";
  if (L.inicio != null && (!esObj(L.inicio) || noNum(L.inicio, ["capital", "puestoCapital"]) || ["alta", "puestaAlta"].some((k) => !vacio(L.inicio[k]) && !(esTxt(L.inicio[k]) && FECHA.test(L.inicio[k]))))) return "saldo inicial";
  if (L.aprendido != null && (!Array.isArray(L.aprendido) || L.aprendido.length > 50 || L.aprendido.some((a) => !esObj(a) || !["ibans", "ultimas", "mapeos"].includes(a.en) || !esTxt(a.k) || a.k.length > 300 || PROHIBIDAS.includes(a.k) || (a.antes != null && !(a.en === "mapeos" ? esObj(a.antes) : esTxt(a.antes) || (textos(a.antes) && a.antes.length <= 10)))))) return "aprendido";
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
  if (r.textoBanco != null && (typeof r.textoBanco !== "string" || r.textoBanco.length > 400)) return "texto del banco no válido";
  if (r.fechaBanco != null && (typeof r.fechaBanco !== "string" || !FECHA.test(r.fechaBanco))) return "fecha del banco no válida";
  for (const k of ["importeBanco", "saldoBanco"]) if (r[k] != null && !(typeof r[k] === "number" && Math.abs(r[k]) <= 1e9)) return `${k} no válido`;
  if (r.formatoBanco != null && !(typeof r.formatoBanco === "string" && /^[0-9a-f]{8}$/.test(r.formatoBanco))) return "formato del banco no válido";
  if (r.ligado != null && (r.tipo !== "registro" || typeof r.ligado !== "string" || !LOTE.test(r.ligado))) return "extracto ligado no válido";
  if (r.lote != null && (r.tipo !== "registro" || typeof r.lote !== "string" || !LOTE.test(r.lote))) return "lote de importación no válido";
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
