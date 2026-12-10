// Validación de los registros que llegan de fuera (OneDrive, copias de seguridad): forma, tipos y formatos.
// Un registro que no la supera se descarta y se anota en el diario; nunca se guarda ni se muestra.
const TIPOS = new Set(["registro", "operacion", "valoracion", "cuenta", "concepto", "clasif", "suscripcion", "activo", "ajuste", "cierre", "diario"]);
const NUM = ["importe", "valor", "comisiones", "unidades", "capital", "cuantia", "presupuesto", "objetivo", "ajuste", "precio"];
const PROHIBIDAS = ["__proto__", "constructor", "prototype"];
const ID = /^[A-Za-z0-9._:-]{1,160}$/, FECHA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{1,2}:\d{2}(:\d{2})?$/;
export function motivoInvalido(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return "no es un objeto";
  if (typeof r.id !== "string" || !ID.test(r.id)) return "identificador no válido";
  if (!TIPOS.has(r.tipo)) return "tipo desconocido";
  for (const k of Object.keys(r)) if (PROHIBIDAS.includes(k)) return "clave prohibida";
  for (const k of ["fecha", "alta", "baja"]) if (r[k] != null && r[k] !== "" && (typeof r[k] !== "string" || !FECHA.test(r[k]))) return `${k} no válida`;
  if (r.hora != null && r.hora !== "" && (typeof r.hora !== "string" || !HORA.test(r.hora))) return "hora no válida";
  for (const k of NUM) if (r[k] != null && r[k] !== "" && (typeof r[k] !== "number" || !isFinite(r[k]))) return `${k} no numérico`;
  if (r.mod != null && (typeof r.mod !== "string" || !(Date.parse(r.mod) <= Date.now() + 864e5))) return "fecha de modificación no válida";
  if (r.adjuntos != null && (!Array.isArray(r.adjuntos) || r.adjuntos.some((a) => !a || typeof a.id !== "string" || !/^a-[A-Za-z0-9-]{1,80}$/.test(a.id)))) return "adjunto no válido";
  for (const k of ["titulo", "notas", "nombre", "concepto", "cuenta", "activo", "categoria"]) if (r[k] != null && typeof r[k] !== "string") return `${k} no es texto`;
  return "";
}
export const esValido = (r) => !motivoInvalido(r);
