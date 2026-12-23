// Extractos en PDF con texto (2.31.0): se lee la posición de cada fragmento, se agrupa por líneas y se reparte en las columnas de la
// fila de títulos (Fecha, Concepto, Importe, Saldo). Un PDF mal leído no se anota a medias: si una fila no se entiende o el saldo no
// encadena de una fila a la siguiente, se rechaza entero. pdf.js (js/vendor/pdfjs, Apache-2.0) solo se carga al elegir un PDF.
import { detectarColumnas, aplicarMapeo, parseFecha } from "./extracto.js";
import { round2 } from "./util.js";

const MAX_PDF = 15 * 1024 * 1024, MAX_PAGINAS = 300, MAX_FRAGMENTOS = 400000, MAX_MS = 60000;
const TITULO = "Fecha|Concepto|Importe|Saldo";
const mal = (t) => Object.assign(new Error(t), { nuestro: true });

export async function leerPDF(buf) {
  if (buf.byteLength > MAX_PDF) throw mal("El PDF pasa de 15 MB: un extracto bancario con texto no debería ocupar tanto.");
  const pdf = await import("./vendor/pdfjs/pdf.min.js");
  // el proceso que lee el PDF es propio: así se puede terminar de verdad si tarda demasiado (S4-08)
  const proceso = new Worker(new URL("./vendor/pdfjs/pdf.worker.min.js", import.meta.url), { type: "module" }), worker = new pdf.PDFWorker({ port: proceso, verbosity: 0 });
  const tarea = pdf.getDocument({ worker, data: new Uint8Array(buf), disableFontFace: true, useSystemFonts: false, useWasm: false, enableXfa: false, stopAtErrors: true, verbosity: 0 });
  let t; const limite = new Promise((_, no) => { t = setTimeout(() => no(mal("El PDF tarda demasiado en leerse. Descargue el extracto en CSV, Excel o Norma 43.")), MAX_MS); });
  try { return { formato: "pdf", tablas: [{ nombre: "PDF", filas: comprobar(await Promise.race([lineas(await Promise.race([tarea.promise, limite])), limite])) }] }; }
  catch (e) {
    if (e?.nuestro) throw e;
    if (e?.name === "PasswordException") throw mal("El PDF está protegido con contraseña. Quítesela o descargue el extracto en CSV, Excel o Norma 43.");
    throw mal("El PDF está dañado o no se puede leer. Descargue el extracto en CSV, Excel o Norma 43.");
  } finally { clearTimeout(t); limite.catch(() => {}); Promise.race([tarea.destroy().catch(() => {}), new Promise((ok) => setTimeout(ok, 300))]).then(() => proceso.terminate()); }
}

// Fragmentos de cada página → filas de celdas, con la fila de títulos una sola vez
async function lineas(doc) {
  if (doc.numPages > MAX_PAGINAS) throw mal(`El PDF tiene ${doc.numPages} páginas (como mucho ${MAX_PAGINAS}): impórtelo por periodos.`);
  const filas = []; let cols = null, titulos = "", n = 0;
  for (let p = 1; p <= doc.numPages; p++) {
    const pag = await doc.getPage(p), { items } = await pag.getTextContent(); pag.cleanup();
    if ((n += items.length) > MAX_FRAGMENTOS) throw mal("El PDF es demasiado grande para ser un extracto bancario: impórtelo por periodos.");
    const ls = porLineas(items); let ultima = null, yUlt = 0;
    for (const l of ls) {
      const txt = l.celdas.map((c) => c.t), M = l.celdas.length >= 3 && detectarColumnas([txt]);
      if (M) { const k = txt.join("|").toLowerCase(); if (!cols) filas.push(txt); else if (k !== titulos) throw mal("Las columnas del PDF cambian de una página a otra. Descargue el extracto en CSV, Excel o Norma 43.");
        titulos = k; cols = { M, h: l.celdas }; ultima = null; continue; }
      if (!cols) { filas.push([txt.join(" ")]); continue; }                 // antes de los títulos: titular, IBAN, periodo
      const { h, M: m } = cols, fila = h.map(() => ""), esValor = (j) => j >= 0 && [m.importe, m.cargo, m.abono, m.saldo].includes(j);
      for (const c of l.celdas) {
        const f = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4}$/.test(c.t) && parseFecha(c.t), v = !f && /^[-+−(]?\d[\d.]*,\d{2}\)?-?\s*(€|EUR)?$/.test(c.t);
        // una fecha va a la columna de fecha más cercana; un importe, a la de valores más cercana (por cualquiera de sus bordes); lo demás, a la de texto
        const dist = (x) => Math.min(Math.abs(x.x - c.x), Math.abs(x.fin - c.fin), Math.abs((x.x + x.fin - c.x - c.fin) / 2));
        const js = h.map((_, j) => j).filter((j) => (f ? /fecha|f\.|date|valor/i.test(h[j].t) : v ? esValor(j) : !esValor(j) && j !== m.fecha));
        const j = js.sort((a, b) => dist(h[a]) - dist(h[b]))[0]; if (j == null) continue;
        fila[j] = fila[j] ? `${fila[j]} ${c.t}` : c.t;
      }
      const valores = [m.importe, m.cargo, m.abono, m.saldo].some((j) => j >= 0 && fila[j]);
      if (!fila[m.fecha] && !valores) {                                       // continuación de una descripción en varias líneas, o pie de página
        if (ultima && yUlt - l.y <= l.alto * 1.6) { for (const j of m.textos) if (fila[j]) ultima[j] = `${ultima[j]} ${fila[j]}`.trim(); yUlt = l.y; } continue; }
      filas.push(fila); ultima = fila; yUlt = l.y;
    }
  }
  if (!n || !filas.length) throw mal("El PDF no tiene texto (parece escaneado): la aplicación no puede leer imágenes. Descargue el extracto en CSV, Excel, Norma 43 o en el PDF original del banco.");
  if (!cols) throw mal(`No se encuentra en el PDF una tabla con las columnas ${TITULO.replaceAll("|", ", ")}. Descargue el extracto en CSV, Excel o Norma 43.`);
  return filas;
}
function porLineas(items) {
  const xs = items.filter((i) => i.str && i.str.trim()).map((i) => ({ t: i.str.trim(), x: i.transform[4], y: i.transform[5], fin: i.transform[4] + i.width, alto: Math.abs(i.height || i.transform[3]) || 8 })).sort((a, b) => b.y - a.y || a.x - b.x);
  const ls = []; for (const i of xs) { const l = ls[ls.length - 1]; if (l && Math.abs(l.y - i.y) <= 2.5) l.xs.push(i); else ls.push({ y: i.y, alto: i.alto, xs: [i] }); }
  for (const l of ls) { l.celdas = [];
    for (const i of l.xs.sort((a, b) => a.x - b.x)) { const c = l.celdas[l.celdas.length - 1], hueco = c ? i.x - c.fin : 0;
      if (c && hueco < i.alto * 0.7) { c.t += (hueco > i.alto * 0.12 ? " " : "") + i.t; c.fin = i.fin; } else l.celdas.push({ t: i.t, x: i.x, fin: i.fin }); } }
  return ls;
}
// Todas las filas se entienden y cada saldo sale del anterior, en un sentido o en el otro
function comprobar(filas) {
  const i = filas.findIndex((f) => f.length >= 3 && detectarColumnas([f])), M = { ...detectarColumnas([filas[i]]), cabecera: i };
  if (M.saldo < 0) throw mal("El PDF no trae la columna de saldo, así que no se puede comprobar que se ha leído bien. Descargue el extracto en CSV, Excel o Norma 43.");
  const { movs, descartadas } = aplicarMapeo(filas, M);
  if (!movs.length) throw mal("El PDF no contiene movimientos reconocibles.");
  const cadena = (inv) => { for (let k = 1; k < movs.length; k++) { const a = movs[k - 1], b = movs[k]; if (Math.abs(inv ? round2(a.saldo - a.importe - b.saldo) : round2(a.saldo + b.importe - b.saldo)) >= 0.005) return false; } return true; };
  if (descartadas.length || movs.some((m) => m.saldo == null) || !(cadena(true) || cadena(false)))
    throw mal("El PDF no se ha podido leer con seguridad: el saldo no encadena de una fila a la siguiente. No se ha importado nada; descargue el extracto en CSV, Excel o Norma 43.");
  return filas;
}
