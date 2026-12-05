// Archivo en OneDrive: los registros se empaquetan para no acumular archivos sueltos.
//  · b-AAAA-N  bimestre N (1 = enero–febrero … 6 = noviembre–diciembre), se empaqueta 15 días después de terminar
//  · a-AAAA    año cerrado: fusión de sus seis bimestres (cierre de ejercicio, con confirmación)
//  · catalogo  cuentas, conceptos, clasificaciones, suscripciones y activos
// Los ajustes y los registros de cierre se quedan siempre como archivos sueltos (son pocos).
export const MARGEN = 15;          // días de margen tras el fin del bimestre
export const MARGEN_SUELTOS = 1;   // catálogo y años cerrados: cambios sueltos con más de un día
export const CATALOGO = new Set(["cuenta", "concepto", "clasif", "suscripcion", "activo"]);
const FECHADOS = new Set(["registro", "operacion", "valoracion", "diario"]);
export const BIM = ["Enero–febrero", "Marzo–abril", "Mayo–junio", "Julio–agosto", "Septiembre–octubre", "Noviembre–diciembre"];

export function fechaDe(r) {
  if (r.tipo === "diario") return (/^log-(\d{4}-\d{2}-\d{2})/.exec(r.id) || [])[1] || null;
  return /^\d{4}-\d{2}-\d{2}/.test(r.fecha || "") ? r.fecha : null;
}
export const cerrados = (recs) => new Set(recs.filter((r) => r.tipo === "cierre" && !r.anulado).map((r) => Number(r.anio)));
export function claveDe(r, cerr) {
  if (CATALOGO.has(r.tipo)) return "catalogo";
  if (!FECHADOS.has(r.tipo)) return null;
  const f = fechaDe(r); if (!f) return null;
  const y = Number(f.slice(0, 4));
  return cerr.has(y) ? `a-${y}` : `b-${y}-${Math.ceil(Number(f.slice(5, 7)) / 2)}`;
}
export function etiqueta(clave) {
  let m;
  if (clave === "catalogo") return "Bases de datos";
  if ((m = /^b-(\d{4})-(\d)$/.exec(clave))) return `${BIM[m[2] - 1]} ${m[1]}`;
  if ((m = /^a-(\d{4})$/.exec(clave))) return `Año ${m[1]} (cerrado)`;
  return clave;
}
// Fecha desde la que un bimestre puede empaquetarse
export function fechaPaquete(clave) {
  const m = /^b-(\d{4})-(\d)$/.exec(clave); if (!m) return null;
  const d = new Date(Number(m[1]), 2 * Number(m[2]), 0); d.setDate(d.getDate() + MARGEN); d.setHours(0, 0, 0, 0); return d;
}
export function elegible(clave, r, hoy = new Date()) {
  if (!clave) return false;
  if (clave.startsWith("b-")) return hoy >= fechaPaquete(clave);
  return (hoy - new Date(r.mod || 0)) / 864e5 >= MARGEN_SUELTOS;
}
// Años que pueden cerrarse: anteriores al actual, con movimientos, sin cerrar, a partir del 15 de enero siguiente
export function cerrables(recs, hoy = new Date()) {
  const cerr = cerrados(recs), ys = new Set();
  for (const r of recs) if (!r.anulado && (r.tipo === "registro" || r.tipo === "operacion" || r.tipo === "valoracion")) { const f = fechaDe(r); if (f) ys.add(Number(f.slice(0, 4))); }
  return [...ys].filter((y) => !cerr.has(y) && hoy >= fechaPaquete(`b-${y}-6`)).sort();
}
