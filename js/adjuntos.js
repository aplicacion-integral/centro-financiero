// Adjuntos de las anotaciones (tiques, facturas, fotos, documentos).
// La anotación guarda solo la ficha {id, nombre, tipo, tam}; el archivo se guarda en el dispositivo (IndexedDB) y se sube a
// OneDrive › Aplicaciones › … › adjuntos. En otro dispositivo se descarga la primera vez que se abre.
import { store } from "./store.js";
import { nube } from "./nube.js";
import { uid } from "./util.js";

export const MAX_MB = 25;
const SIMPLE = 4 * 1024 * 1024;   // hasta 4 MB, subida simple; por encima, por sesión en trozos
const ext = (n) => (/\.[A-Za-z0-9]{1,6}$/.exec(n || "") || [""])[0].toLowerCase();
// El id se valida: nunca puede llevar barras ni «..» (evita salir de la carpeta de adjuntos)
const idOk = (id) => typeof id === "string" && /^a-[A-Za-z0-9-]{1,80}$/.test(id);
export const ruta = (a) => { if (!idOk(a.id)) throw new Error("Adjunto con identificador no válido"); return `adjuntos/${a.id}${ext(a.nombre)}`; };
// Solo imágenes y PDF se abren con su tipo; cualquier otro tipo se trata como binario (nunca como página web o SVG)
const SEGURO = /^(image\/(jpeg|png|webp|gif|heic|heif|avif)|application\/pdf)$/i;
export const tipoSeguro = (t) => (SEGURO.test(t || "") ? t : "application/octet-stream");
export const esImagen = (a) => SEGURO.test(a.tipo || "") && /^image\//.test(a.tipo);
export const tamTxt = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");

// Las fotos grandes (las del móvil ocupan 3–8 MB) se reducen a 2.000 px de lado y JPEG de calidad 0,82: el tique sigue
// leyéndose bien y ocupa diez veces menos. Si el navegador no puede leer la imagen (p. ej., HEIC), se guarda tal cual.
async function reducir(file) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) || file.size < 900 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.82));
    return b && b.size < file.size ? new File([b], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}
// Prepara un archivo elegido o fotografiado: devuelve la ficha y el contenido
export async function preparar(file) {
  const f = await reducir(file);
  if (f.size > MAX_MB * 1048576) throw new Error(`«${file.name}» ocupa ${tamTxt(f.size)}; el máximo es ${MAX_MB} MB.`);
  const nombre = f.name && f.name !== "image.jpg" ? f.name : `foto-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-")}.jpg`;
  return { meta: { id: uid("a"), nombre, tipo: f.type || "application/octet-stream", tam: f.size }, blob: f };
}
// Al guardar la anotación: los nuevos quedan en el dispositivo pendientes de subir; los quitados, pendientes de borrar
export async function confirmar(nuevos, quitados) {
  for (const { meta, blob } of nuevos) await store.putFile({ ...meta, blob, subido: false });
  if (quitados.length) { const rs = quitados.map(ruta); await store.updateMeta("adjBorrar", (q) => [...(q || []), ...rs]); for (const a of quitados) await store.delFile(a.id); }
}
// Contenido de un adjunto: del dispositivo o, si no está, de OneDrive (y se guarda para la próxima vez)
export async function obtener(a) {
  const f = await store.getFile(a.id); if (f?.blob) return f.blob;
  const buf = await nube.getBlobPath(ruta(a)); const blob = new Blob([buf], { type: tipoSeguro(a.tipo) });
  await store.putFile({ ...a, blob, subido: true }); return blob;
}
// En cada sincronización: subir lo pendiente y borrar lo quitado
export async function sincronizarAdjuntos(setStep, alive) {
  const pend = (await store.files()).filter((f) => !f.subido); let k = 0, n = 0;
  for (const f of pend) {
    alive(); setStep(`Subiendo adjuntos: ${++k} de ${pend.length} (${f.nombre})`);
    if (f.blob.size <= SIMPLE) await nube.putBlob(ruta(f), f.blob);
    else await nube.uploadLarge(ruta(f), f.blob, (p) => setStep(`Subiendo «${f.nombre}»: ${Math.round(p * 100)} %`));
    if (await store.getFile(f.id)) await store.putFile({ ...f, subido: true }); n++;   // si se quitó mientras se subía, no se recrea
  }
  // Se quitan de la lista solo las rutas ya borradas: lo que se quite mientras tanto se queda para la próxima vez
  const q = (await store.getMeta("adjBorrar")) || [], hechos = new Set();
  for (const r of q) { alive(); await nube.delPath(r); hechos.add(r); }
  if (hechos.size) await store.updateMeta("adjBorrar", (ahora) => (ahora || []).filter((r) => !hechos.has(r)));
  return n;
}
