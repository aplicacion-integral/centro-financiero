// Importación de extractos bancarios: lectura (CSV, PDF con texto (js/extracto-pdf.js), Excel .xlsx, tabla HTML con extensión .xls y Norma 43 / Cuaderno 43
// de la AEB), normalización de fechas e importes, propuesta de concepto (reglas del usuario e historial) y detección de
// movimientos ya anotados. Funciones puras salvo la lectura de archivos; la interfaz está en views/importar.js.
import { readSheets, xlDate } from "./xlsx.js";
import { round2, sha256 } from "./util.js";
import { sinNumeros, numerosDeCuenta } from "./numeros.js";
export { sinNumeros, numerosDeCuenta };

// ---------------------------------------------------------------- lectura
export function decodificar(buf) {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) return new TextDecoder("utf-8").decode(u8.subarray(3));
  try { return new TextDecoder("utf-8", { fatal: true }).decode(u8); } catch { return new TextDecoder("windows-1252").decode(u8); }   // muchos bancos exportan en Latin-1
}
// Devuelve { formato, tablas: [{ nombre, filas }] } o, para Norma 43, { formato: "n43", n43 }
export async function leerArchivo(file) {
  if (file.size > 30 * 1024 * 1024) throw new Error("El archivo pasa de 30 MB: un extracto bancario no debería ocupar tanto.");
  const buf = await file.arrayBuffer(), u8 = new Uint8Array(buf);
  if (u8[0] === 0x50 && u8[1] === 0x4b) { const hojas = await readSheets(buf); return { formato: "xlsx", tablas: hojas.map((h) => ({ nombre: h.name, filas: h.rows })) }; }
  if (u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46) return (await import("./extracto-pdf.js")).leerPDF(buf);   // %PDF
  if (u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0)
    throw new Error("Es un Excel antiguo (.xls binario), que la aplicación no puede leer. Ábralo con Excel y guárdelo como .xlsx, o descargue el extracto en CSV o Norma 43.");
  const txt = decodificar(buf);
  if (esNorma43(txt)) return { formato: "n43", n43: norma43(txt) };
  if (/^\s*</.test(txt) && /<table/i.test(txt)) return { formato: "html", tablas: tablasHTML(txt) };
  return { formato: "csv", tablas: [{ nombre: file.name, filas: csv(txt) }] };
}
export function csv(txt) {
  const lineas = txt.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim()).slice(0, 40);
  // Las comillas solo abren un campo entrecomillado al principio del campo (RFC 4180); en medio («O"DONNELL») son texto
  const cuenta = (l, d) => { let n = 0, q = false, vacio = true; for (let i = 0; i < l.length; i++) { const ch = l[i];
    if (q) { if (ch === '"') { if (l[i + 1] === '"') i++; else q = false; } continue; }
    if (ch === '"' && vacio) { q = true; vacio = false; } else if (ch === d) { n++; vacio = true; } else if (ch !== " " && ch !== "\t") vacio = false; } return n; };
  // separador: el que aparece un número de veces más constante (y mayor) en las primeras líneas
  const sep = [";", "\t", ",", "|"].map((d) => { const c = lineas.map((l) => cuenta(l, d)); const moda = c.sort((a, b) => c.filter((x) => x === b).length - c.filter((x) => x === a).length)[0];
    return { d, moda, k: lineas.filter((l) => cuenta(l, d) === moda).length }; }).filter((x) => x.moda > 0).sort((a, b) => b.k - a.k || b.moda - a.moda)[0]?.d || ";";
  const filas = []; let fila = [], campo = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += ch; continue; }
    if (ch === '"' && !campo.trim()) { q = true; campo = ""; } else if (ch === sep) { fila.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.map((f) => f.map((c) => c.trim())).filter((f) => f.some((c) => c !== ""));
}
// Límites (S3-07): se cuentan las etiquetas antes de construir el documento, que es lo que bloquea con archivos manipulados
const MAX_TABLAS = 50, MAX_ANIDADAS = 4, MAX_CELDAS_HTML = 400000;
export function tablasHTML(txt) {
  let n = 0, nivel = 0, celdas = 0;
  for (const m of txt.matchAll(/<(\/?)(table|t[dh])(?=[\s>/])/gi)) {
    if (m[2].length > 2) { if (m[1]) nivel = Math.max(0, nivel - 1); else { n++; nivel++; } } else if (!m[1]) celdas++;
    if (n > MAX_TABLAS || nivel > MAX_ANIDADAS) throw new Error("El archivo tiene demasiadas tablas, o tablas unas dentro de otras: no parece un extracto bancario.");
    if (celdas > MAX_CELDAS_HTML) throw new Error("La tabla del archivo es demasiado grande para ser un extracto bancario: impórtelo por periodos.");
  }
  const doc = new DOMParser().parseFromString(txt, "text/html");
  return [...doc.querySelectorAll("table")].map((t, i) => ({ nombre: `Tabla ${i + 1}`, filas: [...t.rows].map((r) => [...r.cells].map((c) => c.textContent.replace(/\s+/g, " ").trim())) }))
    .filter((t) => t.filas.length > 1);
}

// ---------------------------------------------------------------- Norma 43 (Cuaderno 43 AEB)
// Registros de 80 posiciones: 11 cabecera de cuenta, 22 movimiento, 23 conceptos complementarios, 33 final de cuenta, 88 fin de fichero.
// Movimiento (22): fecha de operación 11-16 (AAMMDD), fecha valor 17-22, concepto común 23-24, clave debe/haber 28 (1 = debe,
// 2 = haber), importe 29-42 (14 dígitos con 2 decimales), nº de documento 43-52, referencia 1 53-64, referencia 2 65-80.
// Complementario (23): código de dato 3-4, conceptos 5-42 y 43-80.
const esNorma43 = (txt) => { const ls = txt.replace(/\r/g, "").split("\n").filter((l) => l.trim()); return ls.length >= 2 && /^11\d{4}/.test(ls[0]) && ls.slice(0, 50).every((l) => /^(11|22|23|24|33|88)/.test(l)); };
const f6 = (s) => (/^\d{6}$/.test(s) ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}` : "");
const imp14 = (s) => (/^\d{14}$/.test(s) ? Number(s) / 100 : null);
export function norma43(txt) {
  const cuentas = []; let cta = null, mov = null;
  for (const raw of txt.replace(/\r/g, "").split("\n")) {
    const l = raw.padEnd(80, " "), t = l.slice(0, 2), P = (a, b) => l.slice(a - 1, b);   // posiciones 1-indexadas e inclusivas
    if (t === "11") { cta = { entidad: P(3, 6), oficina: P(7, 10), cuenta: P(11, 20), desde: f6(P(21, 26)), hasta: f6(P(27, 32)), saldoIni: imp14(P(34, 47)) == null ? null : (P(33, 33) === "1" ? -1 : 1) * imp14(P(34, 47)), movs: [] }; cuentas.push(cta); mov = null; }
    else if (t === "22" && cta) { const v = imp14(P(29, 42)); mov = { fecha: f6(P(11, 16)), fechaValor: f6(P(17, 22)), concepto: P(23, 24), importe: v == null ? null : (P(28, 28) === "1" ? -v : v), doc: P(43, 52).trim(), ref1: P(53, 64).trim(), ref2: P(65, 80).trim(), textos: [] }; cta.movs.push(mov); }
    else if (t === "23" && mov) mov.textos.push(P(5, 42).trim(), P(43, 80).trim());
    else if (t === "33" && cta) { const v = imp14(P(60, 73)); cta.saldoFin = v == null ? null : (P(59, 59) === "1" ? -1 : 1) * v; mov = null; }   // final de cuenta: saldo final (2.31.0)
  }
  for (const c of cuentas) for (const m of c.movs) m.texto = [...m.textos, m.ref2].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() || CONCEPTO_COMUN[m.concepto] || "Movimiento";
  for (const c of cuentas) for (const m of c.movs) Object.assign(m, limpiar(m.texto));
  return cuentas;
}
// Conceptos comunes del baremo interbancario (anexo de la norma), solo como texto de respaldo cuando el banco no envía descripción
const CONCEPTO_COMUN = { "01": "Talones - reintegros", "02": "Abonarés - entregas - ingresos", "03": "Domiciliados - recibos - letras - pagos por su cuenta", "04": "Giros - transferencias - traspasos - cheques",
  "05": "Amortizaciones préstamos, créditos, etc.", "06": "Remesas efectos", "07": "Suscripciones - div. pasivos - canjes", "08": "Div. cupones - prima junta - amortizaciones", "09": "Operaciones de bolsa y/o compra/venta valores",
  "10": "Cheques gasolina", "11": "Cajero automático", "12": "Tarjetas de crédito - tarjetas débito", "13": "Operaciones extranjero", "14": "Devoluciones e impagados", "15": "Nóminas - seguros sociales",
  "16": "Timbres - corretaje - póliza", "17": "Intereses - comisiones - custodia - gastos e impuestos", "98": "Anulaciones - correcciones asiento", "99": "Varios" };

const limpiar = (t) => { t = String(t).slice(0, 2000); const nums = /\d{4}/.test(t) ? numerosDeCuenta(t) : []; return { texto: sinNumeros(t), ...(nums.length ? { nums } : {}) }; };   // nums: solo en memoria, para reconocer un traspaso a una cuenta propia

// ---------------------------------------------------------------- columnas y valores
const sinTildes = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const cab = (s) => sinTildes(s).toLowerCase().trim();
const PISTAS = { fecha: /^(f(echa)?\.? ?(de )?(operaci|movim|contable)|fecha$|^date|^f\.? ?oper)/, valor: /valor/, importe: /^(importe|cantidad|amount|importe \(?eur|importe eur|movimiento$)/,
  cargo: /(cargo|debe|gastos?$|salida|reintegro|debito)/, abono: /(abono|haber|ingresos?$|entrada|credito)/, saldo: /(saldo|disponible|balance)/, texto: /(concepto|descrip|detalle|movimiento|observ|referencia|beneficiario|ordenante|comercio|informacion)/ };
// Fila de cabecera: la primera (de las 30 primeras) con al menos una fecha y un importe reconocibles
export function detectarColumnas(filas) {
  for (let i = 0; i < Math.min(30, filas.length); i++) {
    const h = (filas[i] || []).map(cab); if (h.filter(Boolean).length < 2) continue;
    const idx = (re, excl = []) => h.findIndex((x, j) => x && re.test(x) && !excl.includes(j));
    const fecha = h.findIndex((x) => x && PISTAS.fecha.test(x) && !PISTAS.valor.test(x)) >= 0 ? h.findIndex((x) => x && PISTAS.fecha.test(x) && !PISTAS.valor.test(x)) : h.findIndex((x) => x && /fecha/.test(x));
    const saldo = idx(PISTAS.saldo), importe = h.findIndex((x, j) => x && PISTAS.importe.test(x) && j !== saldo);
    const cargo = importe < 0 ? idx(PISTAS.cargo, [saldo]) : -1, abono = importe < 0 ? idx(PISTAS.abono, [saldo]) : -1;
    if (fecha < 0 || (importe < 0 && (cargo < 0 || abono < 0))) continue;
    const textos = h.map((x, j) => (x && PISTAS.texto.test(x) && ![fecha, importe, cargo, abono, saldo].includes(j) && !/fecha/.test(x) ? j : -1)).filter((j) => j >= 0);
    return { cabecera: i, fecha, textos: textos.length ? textos : h.map((x, j) => j).filter((j) => ![fecha, importe, cargo, abono, saldo].includes(j) && !/fecha/.test(h[j]) && h[j]).slice(0, 1), importe, cargo, abono, saldo, invertir: false };
  }
  return null;
}
export function parseImporte(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  let s = String(v).replace(/[€\s ]|EUR/gi, ""); if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
  if (/^[-−]/.test(s)) { neg = !neg; s = s.slice(1); } else if (/^\+/.test(s)) s = s.slice(1);
  const c = s.lastIndexOf(","), p = s.lastIndexOf(".");
  if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (c >= 0) s = s.replace(/\.(?=\d{3})/g, "").replace(",", ".");
  else if (p >= 0 && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");   // 1.234 son miles; 0.125 es 0,125
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s); return neg ? -n : n;
}
export function parseFecha(v) {
  if (v == null || v === "") return "";
  if (typeof v === "number") return v > 20000 && v < 80000 ? xlDate(v) : /^\d{8}$/.test(String(v)) ? parseFecha(String(v)) : "";
  const s = String(v).trim(); let m;
  const ok = (y, mo, d) => { const dt = new Date(Date.UTC(y, mo - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : ""; };
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return ok(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s))) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return ok(y, +m[2], +m[1]); }   // día/mes/año (uso español)
  if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return ok(+m[1], +m[2], +m[3]);
  return "";
}
// Comisión e impuesto en columnas propias, aparte del importe: lo que se mueve en la cuenta es la suma de los tres. Con saldo, decide el encadenado entre filas. Sin
// él, solo si están las dos columnas y vienen con signo (alguna en negativo y ninguna comisión en positivo). Una columna «comisión» suelta puede ser solo
// informativa: no se suma sin la prueba del saldo. Devuelve las columnas que hay que sumar
const RE_COMISION = /^(comision(es)?|fees?|commissions?)$/, RE_IMPUESTO = /^(impuestos?|tax(es)?|retencion(es)?)$/;
export function columnasQueSuman(filas, M) {
  const h = (filas[M.cabecera] || []).map(cab), usada = (j) => [M.fecha, M.importe, M.cargo, M.abono, M.saldo, ...M.textos].includes(j), c = h.findIndex((x, j) => RE_COMISION.test(x) && !usada(j)), t = h.findIndex((x, j) => RE_IMPUESTO.test(x) && !usada(j)), cols = [c, t].filter((j) => j >= 0);
  if (!cols.length || !(M.importe >= 0) || !PISTAS.importe.test(h[M.importe] || "")) return [];
  const xs = filas.slice(M.cabecera + 1).filter((f) => f && parseFecha(f[M.fecha])), v = (f, j) => parseImporte(f[j]) || 0, extra = (f) => cols.reduce((s, j) => s + v(f, j), 0); if (!xs.some((f) => cols.some((j) => v(f, j)))) return [];
  if (M.saldo >= 0) { const pasos = (l, con) => l.reduce((n, f, i) => { if (!i) return n; const a = parseImporte(l[i - 1][M.saldo]), b = parseImporte(f[M.saldo]); return n + (a != null && b != null && Math.abs(a + (M.invertir ? -1 : 1) * (v(f, M.importe) + (con ? extra(f) : 0)) - b) < 0.005 ? 1 : 0); }, 0), rev = [...xs].reverse(), mejor = (con) => Math.max(pasos(xs, con), pasos(rev, con)), con = mejor(true), sin = mejor(false); if (con !== sin) return con > sin ? cols : []; }
  return c >= 0 && t >= 0 && !xs.some((f) => v(f, c) > 0) && xs.some((f) => v(f, c) < 0 || v(f, t) < 0) ? cols : [];
}
// Filas → movimientos { fecha, texto, importe (con signo: + entra, − sale), saldo }
export function aplicarMapeo(filas, M) {
  const out = [], descartadas = [], suman = columnasQueSuman(filas, M);
  for (let i = M.cabecera + 1; i < filas.length; i++) {
    const f = filas[i] || []; if (!f.some((x) => x != null && x !== "")) continue;
    const fecha = parseFecha(f[M.fecha]);
    let imp = M.importe >= 0 ? parseImporte(f[M.importe]) : (() => { const c = parseImporte(f[M.cargo]), a = parseImporte(f[M.abono]); return c == null && a == null ? null : (a || 0) - Math.abs(c || 0); })();
    const solo = imp; for (const j of suman) { const x = parseImporte(f[j]); if (x) imp = round2((imp || 0) + x); }
    if (imp != null && M.invertir) imp = -imp;
    const texto = M.textos.map((j) => f[j]).filter((x) => x != null && String(x).trim()).map(String).join(" · ").replace(/\s+/g, " ").trim();
    if (!fecha || imp == null || imp === 0) { if (f.filter((x) => x != null && x !== "").length >= 2) descartadas.push({ fila: i + 1, motivo: !fecha ? "fecha no reconocida" : imp === 0 ? "importe cero" : "importe no reconocido", datos: sinNumeros(f.filter((x) => x != null && x !== "").slice(0, 4).join(" | ")) }); continue; }
    out.push({ fecha, ...limpiar(texto || "Movimiento"), importe: round2(imp), ...(solo !== null && suman.some((j) => parseImporte(f[j])) ? { sinSumar: round2(M.invertir ? -solo : solo) } : {}), saldo: M.saldo >= 0 ? parseImporte(f[M.saldo]) : null, fila: i + 1 });
  }
  return { movs: out, descartadas, suman };
}

// ---------------------------------------------------------------- conceptos: reglas e historial
const GENERICAS = new Set(["COMPRA", "COMPRAS", "TARJ", "TARJETA", "PAGO", "PAGOS", "EN", "DE", "DEL", "LA", "EL", "LOS", "LAS", "CON", "POR", "Y", "A", "SL", "SA", "SLU", "CARGO", "ADEUDO", "ABONO", "OPERACION", "MOVIL", "CONTACTLESS", "APPLE", "GOOGLE", "PAY", "BIZUM", "RECIBO", "TRANSFERENCIA", "TRANSF", "INMEDIATA", "SEPA", "FAVOR", "ES", "ESP", "ESPANA", "N", "NUM", "REF", "FECHA", "OP"]);
// Se recuerda el resultado de cada texto: en un extracto grande se piden muchas veces los mismos (S4-05)
export const memo = (fn, max = 50000) => { const M = new Map(); return (s) => { let v = M.get(s); if (v === undefined) { if (M.size > max) M.clear(); v = fn(s); M.set(s, v); } return v; }; };
export const normTexto = memo((s) => sinTildes(s).replace(/\[cuenta\]/gi, " ").toUpperCase().replace(/[^A-Z0-9]+/g, " ").split(" ").filter((w) => w && !(/\d/.test(w) && w.length >= 3)).join(" ").trim());
export const claveTexto = memo((s) => normTexto(s).split(" ").filter((w) => w.length >= 3 && !GENERICAS.has(w)).slice(0, 2).join(" "));
// Índice de historial: clave del título → recuento de conceptos usados, separado por sentido (entrada/salida)
export function indiceHistorial(E) {
  const idx = new Map();
  for (const x of E.L) { if (!x.c || !x.flow || (x.r.auto && x.r.auto === x.concepto)) continue; const k = claveTexto(x.r.titulo || ""); if (!k) continue; const key = (x.flow > 0 ? "+" : "-") + k;
    if (!idx.has(key)) idx.set(key, new Map()); const m = idx.get(key); m.set(x.concepto, (m.get(x.concepto) || 0) + 1); }
  return idx;
}
// Propuesta de concepto: 1) reglas del usuario (texto contenido en el movimiento), 2) historial, 3) nada
export function sugerirConcepto(mov, reglas, idx, conceptosValidos) {
  const n = normTexto(mov.texto), signo = mov.importe > 0 ? "+" : "-", vale = (c) => conceptosValidos(c, mov.importe);
  for (const r of reglas || []) { const t = normTexto(r.texto); if (t && (` ${n} `).includes(` ${t} `) || (t && n.includes(t))) { if (vale(r.concepto)) return { concepto: r.concepto, origen: "regla", regla: r.texto }; } }
  const k = claveTexto(mov.texto), m = k && idx.get(signo + k);
  if (m) { const [c, nveces] = [...m].filter(([c]) => vale(c)).sort((a, b) => b[1] - a[1])[0] || []; if (c) return { concepto: c, origen: "historial", veces: nveces }; }
  return { concepto: "", origen: "" };
}
// Huella estable de un movimiento de extracto, para no importarlo dos veces aunque se cambie su concepto o fecha después.
// Hay dos: «ext» (32 bits, la de la 2.30.x, que esas versiones siguen reconociendo) y «huella» (128 bits, desde la 2.31.0), que es
// la que decide cuando el registro la tiene. Ninguna usa la referencia del banco: solo cuenta, fecha, importe, texto y repetición.
// En la larga, la cuenta es su identificador, no su nombre, que puede cambiar (Q-05); en las primeras 2.31.0 era el nombre, y también se reconoce.
const baseHuella = (cuenta, m, n) => [cuenta, m.fecha, m.importe.toFixed(2), normTexto(m.texto), n].join("|");
export const huella = (cuenta, m, n) => `x${baseHuella(cuenta, m, n).split("").reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7).toString(36)}`;
// El texto de la huella larga no quita las palabras con cifras («PAGO B0» y «PAGO C1» son distintos): solo tildes, signos y espacios
export const huellaLarga = async (cuenta, m, n) => `h${(await sha256([cuenta, m.fecha, m.importe.toFixed(2), sinTildes(m.texto).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim(), n].join("|"))).slice(0, 32)}`;
