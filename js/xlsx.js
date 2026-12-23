// Lector mínimo de .xlsx (solo lectura, valores en caché) sin dependencias: zip + XML.
// Límites frente a archivos manipulados (bombas zip, filas o columnas absurdas)
const MAX_ARCHIVO = 30 * 1024 * 1024, MAX_PARTE = 80 * 1024 * 1024, MAX_FILA = 1048576, MAX_COL = 16384, MAX_FILAS_HOJA = 200000;
// Límites añadidos para los extractos (readSheets, S3-07): total descomprimido, hojas, celdas y etiquetas de cada parte
const MAX_TOTAL = 100 * 1024 * 1024, MAX_HOJAS = 20, MAX_CELDAS = 400000;
const noExtracto = (q) => new Error(`El Excel tiene ${q}: es demasiado grande para ser un extracto bancario. Impórtelo por periodos.`);
async function inflateRaw(bytes, z) {
  const ds = new DecompressionStream("deflate-raw"), rd = new Blob([bytes]).stream().pipeThrough(ds).getReader(), trozos = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length;
    if (z?.maxTotal && (z.total += value.length) > z.maxTotal) { rd.cancel(); throw noExtracto("más de 100 MB descomprimidos"); }
    if (n > MAX_PARTE) { rd.cancel(); throw new Error("El archivo descomprimido es demasiado grande (más de 80 MB por parte): no parece un Excel normal."); } trozos.push(value); }
  const out = new Uint8Array(n); let o = 0; for (const t of trozos) { out.set(t, o); o += t.length; } return out;
}
function unzipIndex(buf) {
  if (buf.byteLength > MAX_ARCHIVO) throw new Error("El archivo pasa de 30 MB: es demasiado grande para importarlo.");
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("El archivo no es un .xlsx válido");
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const files = {}, td = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true); const name = td.decode(u8.subarray(p + 46, p + 46 + nl));
    files[name] = { method, csize, off }; p += 46 + nl + el + cl;
  }
  return { u8, dv, files };
}
async function readEntry(z, name) {
  const f = z.files[name]; if (!f) return null;
  const nl = z.dv.getUint16(f.off + 26, true), el = z.dv.getUint16(f.off + 28, true);
  const start = f.off + 30 + nl + el, data = z.u8.subarray(start, start + f.csize);
  const out = f.method === 0 ? data : await inflateRaw(data, z);
  return new TextDecoder().decode(out);
}
const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const tags = (node, t) => [...node.getElementsByTagNameNS("*", t)];
const colNum = (s) => { let n = 0; for (const ch of s) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
const parseRef = (r) => { const m = /^([A-Z]+)(\d+)$/.exec(String(r ?? "").replace(/\$/g, "")); return m ? { c: colNum(m[1]), r: +m[2] } : null; };
// En OOXML el atributo «r» de filas y celdas es opcional: sin él, la fila es la siguiente a la anterior y la celda, la siguiente columna
const filaDe = (row, ant) => (row.hasAttribute("r") ? +row.getAttribute("r") : ant + 1);
const colDe = (c, ant) => (c.hasAttribute("r") ? parseRef(c.getAttribute("r"))?.c ?? NaN : ant + 1);
const resolve = (base, target) => { if (target.startsWith("/")) return target.slice(1); const parts = base.split("/").slice(0, -1); for (const seg of target.split("/")) { if (seg === "..") parts.pop(); else if (seg !== ".") parts.push(seg); } return parts.join("/"); };

export async function readTables(buf, wanted) {
  const z = unzipIndex(buf);
  const ss = []; const sst = await readEntry(z, "xl/sharedStrings.xml");
  if (sst) for (const si of tags(xml(sst), "si")) ss.push(tags(si, "t").map((t) => t.textContent).join(""));
  const wb = xml(await readEntry(z, "xl/workbook.xml")), wbr = xml(await readEntry(z, "xl/_rels/workbook.xml.rels"));
  const relT = {}; for (const r of tags(wbr, "Relationship")) relT[r.getAttribute("Id")] = resolve("xl/workbook.xml", r.getAttribute("Target"));
  const sheets = tags(wb, "sheet").map((s) => ({ name: s.getAttribute("name"), path: relT[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] }));
  const out = {};
  for (const sh of sheets) {
    const relPath = sh.path.replace(/([^/]+)$/, "_rels/$1.rels"); const rels = await readEntry(z, relPath); if (!rels) continue;
    const tblPaths = tags(xml(rels), "Relationship").filter((r) => /\/table$/.test(r.getAttribute("Type"))).map((r) => resolve(sh.path, r.getAttribute("Target")));
    const tbls = [];
    for (const tp of tblPaths) {
      const t = xml(await readEntry(z, tp)).documentElement; const name = t.getAttribute("displayName") || t.getAttribute("name");
      if (wanted && !wanted.includes(name)) continue;
      const [a, b] = String(t.getAttribute("ref") || "").split(":").map(parseRef); if (!a || !b) continue;
      tbls.push({ name, c0: a.c, r0: a.r, c1: b.c, r1: b.r, cols: tags(t, "tableColumn").map((c) => c.getAttribute("name")) });
    }
    if (!tbls.length) continue;
    const sx = xml(await readEntry(z, sh.path)); const grid = new Map(); let maxFila = 0;
    let rAnt = 0;
    for (const row of tags(sx, "row")) {
      const rn = (rAnt = filaDe(row, rAnt)); if (!tbls.some((t) => rn > t.r0 && rn <= t.r1)) continue;
      let cAnt = 0;
      for (const c of tags(row, "c")) {
        const cn = (cAnt = colDe(c, cAnt)); if (!(cn >= 1)) continue; const ty = c.getAttribute("t"); const v = tags(c, "v")[0];
        let val = null;
        if (ty === "s") val = v ? ss[+v.textContent] : null;
        else if (ty === "inlineStr") val = tags(c, "t").map((t) => t.textContent).join("");
        else if (ty === "str") val = v ? v.textContent : null;
        else if (ty === "b") val = v ? v.textContent === "1" : null;
        else if (ty === "e") val = null;
        else if (v && v.textContent !== "") val = Number(v.textContent);
        if (rn > MAX_FILA || cn > MAX_COL) continue;
        if (val !== null && val !== "") { grid.set(rn * 100000 + cn, val); if (rn > maxFila) maxFila = rn; }
      }
    }
    for (const t of tbls) {
      const rows = [];
      const r1 = Math.min(t.r1, maxFila, MAX_FILA);   // solo hasta la última fila que tiene datos
      for (let r = t.r0 + 1; r <= r1; r++) {
        const o = {}; let any = false;
        t.cols.forEach((name, j) => { const v = grid.get(r * 100000 + t.c0 + j); if (v !== undefined) { o[name] = v; any = true; } });
        if (any) { o.__row = r; rows.push(o); }
      }
      out[t.name] = { sheet: sh.name, cols: t.cols, rows };
    }
  }
  return out;
}
// Conversión de fechas y horas de Excel
export const xlDate = (v) => {
  if (v == null || v === "") return "";
  if (typeof v === "string") { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ""; }
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v + 1e-9) * 86400000);
  return d.toISOString().slice(0, 10);
};
export const xlTime = (v) => {
  if (v == null || v === "") return "";
  if (typeof v === "string") { const m = /^(\d{1,2}):(\d{2})/.exec(v); return m ? `${m[1].padStart(2, "0")}:${m[2]}` : ""; }
  const mins = Math.round((v - Math.floor(v)) * 1440) % 1440;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
};
// Lectura genérica de todas las hojas (sin tablas con formato): para extractos bancarios.
// Devuelve [{ name, rows: [[celda, …], …] }]; las fechas llegan como número de serie de Excel (si la celda tiene formato de fecha).
export async function readSheets(buf) {
  const z = unzipIndex(buf); z.maxTotal = MAX_TOTAL; z.total = 0;
  let celdas = 0;
  // Cuenta las etiquetas de una parte antes de interpretarla: construir el documento es lo que bloquea la aplicación
  const contar = (txt, re, max, que) => { let n = 0; for (const _ of txt.matchAll(re)) if (++n > max) throw noExtracto(que); return n; };
  const ss = []; const sst = await readEntry(z, "xl/sharedStrings.xml");
  if (sst) contar(sst, /<(?!\/)/g, MAX_CELDAS * 4, "demasiados textos");
  if (sst) for (const si of tags(xml(sst), "si")) ss.push(tags(si, "t").map((t) => t.textContent).join(""));
  // estilos con formato de fecha, para devolver las fechas como texto ISO
  const fechaStyles = new Set(); const sty = await readEntry(z, "xl/styles.xml");
  if (sty) { const sx = xml(sty); const custom = new Map(tags(sx, "numFmt").map((n) => [+n.getAttribute("numFmtId"), n.getAttribute("formatCode") || ""]));
    const xfs = tags(sx, "cellXfs")[0]; if (xfs) tags(xfs, "xf").forEach((xf, i) => { const id = +xf.getAttribute("numFmtId"); const code = custom.get(id) || "";
      if ((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /(^|[^\\"])(d{1,4}|y{2,4})/i.test(code.replace(/"[^"]*"/g, ""))) fechaStyles.add(i); }); }
  const wb = xml(await readEntry(z, "xl/workbook.xml")), wbr = xml(await readEntry(z, "xl/_rels/workbook.xml.rels"));
  const relT = {}; for (const r of tags(wbr, "Relationship")) relT[r.getAttribute("Id")] = resolve("xl/workbook.xml", r.getAttribute("Target"));
  const out = [], leidas = new Set(), hojas = tags(wb, "sheet");
  if (hojas.length > MAX_HOJAS) throw noExtracto(`más de ${MAX_HOJAS} hojas`);
  for (const s of hojas) {
    const path = relT[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")];
    if (!path || leidas.has(path)) continue; leidas.add(path);   // una misma parte no se lee dos veces
    const txt = await readEntry(z, path); if (!txt) continue;
    celdas += contar(txt, /<(?:\w+:)?c(?=[\s>/])/g, MAX_CELDAS - celdas, `más de ${MAX_CELDAS.toLocaleString("es-ES")} celdas`);
    contar(txt, /<(?:\w+:)?row(?=[\s>/])/g, MAX_FILAS_HOJA, "más de 200.000 filas"); contar(txt, /<(?!\/)/g, MAX_CELDAS * 5, "demasiados elementos");
    const rows = []; let nFilas = 0;
    let rAnt = 0;
    for (const row of tags(xml(txt), "row")) {
      const rn = (rAnt = filaDe(row, rAnt)), arr = []; let cAnt = 0;
      if (!(rn >= 1 && rn <= MAX_FILA)) continue;
      if (++nFilas > MAX_FILAS_HOJA || rn > MAX_FILAS_HOJA) throw new Error("La hoja tiene demasiadas filas para ser un extracto bancario (más de 200.000).");
      for (const c of tags(row, "c")) {
        const cn = (cAnt = colDe(c, cAnt)); if (!(cn >= 1 && cn <= 200)) continue; const ty = c.getAttribute("t"); const v = tags(c, "v")[0]; let val = null;
        if (ty === "s") val = v ? ss[+v.textContent] : null; else if (ty === "inlineStr") val = tags(c, "t").map((t) => t.textContent).join("");
        else if (ty === "str") val = v ? v.textContent : null; else if (ty === "b") val = v ? v.textContent === "1" : null; else if (ty === "e") val = null;
        else if (v && v.textContent !== "") { val = Number(v.textContent); if (fechaStyles.has(+(c.getAttribute("s") || 0)) && val > 20000 && val < 80000) val = xlDate(val); }
        arr[cn - 1] = val;
      }
      rows[rn - 1] = Array.from(arr, (x) => (x === undefined ? null : x));
    }
    out.push({ name: s.getAttribute("name"), rows: Array.from(rows, (x) => x || []) });
  }
  return out;
}
