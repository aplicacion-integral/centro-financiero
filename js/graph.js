// Acceso a OneDrive (Microsoft Graph), limitado a la carpeta de la aplicación (Aplicaciones/<nombre de la app>).
import { CONFIG } from "./config.js";
import { auth } from "./auth.js";
import { fetchT, testTimeout } from "./util.js";
const TIMEOUT = () => testTimeout() || 30000;
async function call(path, opt = {}, read = "json") {
  // El token solo se envía a Microsoft Graph: los enlaces de paginación (nextLink/deltaLink) se comprueban antes de usarlos
  if (/^https?:/i.test(path) && !path.startsWith("https://graph.microsoft.com/")) throw new Error("Dirección no permitida para Microsoft Graph");
  const token = await auth.getToken();
  const url = path.startsWith("http") ? path : CONFIG.GRAPH + path;
  const where = (opt.method || "GET") + " " + url.replace(CONFIG.GRAPH, "").split("?")[0].replace(/[0-9A-F]{16}![0-9A-Za-z]+/gi, "…");
  for (let i = 0; i < 4; i++) {
    let r, body;
    try { const { timeout, ...o2 } = opt; const res = await fetchT(url, { ...o2, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } }, timeout || TIMEOUT(), null);
      r = res;
      if (r.status === 429 || r.status === 503) { const ra = Math.min(Number(r.headers.get("Retry-After")) || 2 ** i, 20); await new Promise((s) => setTimeout(s, ra * 1000)); continue; }
      if (!r.ok) { let m = r.statusText; try { const j = await r.json(); m = j.error?.message || m; } catch {} const e = new Error(`OneDrive ${r.status}: ${m} (${where})`); e.status = r.status; throw e; }
      return r.status === 204 ? null : read === "buf" ? await withTimeout(r.arrayBuffer(), opt.timeout) : await withTimeout(r.json(), opt.timeout);
    } catch (e) {
      if (e.timeout) { if (i < 1) continue; const er = new Error(`OneDrive no responde: ${e.message} (${where})`); er.timeout = true; throw er; }
      throw e;
    }
  }
  throw new Error(`OneDrive no responde (demasiadas peticiones) (${where}). Se reintentará más tarde.`);
}
function withTimeout(p, ms = TIMEOUT()) { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => { const e = new Error(`sin respuesta en ${ms / 1000} s al leer la respuesta`); e.timeout = true; rej(e); }, ms); })]).finally(() => clearTimeout(t)); }
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
export const graph = {
  me: () => call("/me?$select=displayName,userPrincipalName"),
  appRoot: () => call("/me/drive/special/approot"),
  // Graph ya no admite crear carpetas con POST en special/approot/children: la carpeta se crea subiendo un archivo dentro.
  async ensureFolder(name, rootId, texto) {
    try { return await call(`/me/drive/special/approot:/${enc(name)}`); }
    catch (e) { if (e.status !== 404) throw e; }
    try {
      await call(`/me/drive/special/approot:/${enc(name)}/LEEME.txt:/content`, { method: "PUT", headers: { "Content-Type": "text/plain" },
        body: texto || "Carpeta de datos de Centro Financiero: un archivo .json por anotación. No borre ni edite estos archivos a mano." });
      return await call(`/me/drive/special/approot:/${enc(name)}`);
    } catch (e) {
      if (!rootId) throw e;
      return call(`/me/drive/items/${rootId}/children`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "replace" }) });
    }
  },
  async listAll(itemId) {
    let url = `/me/drive/items/${itemId}/children?$top=200`, out = [];   // sin $select: así incluye el enlace directo de descarga
    while (url) { const p = await call(url); out.push(...(p.value || [])); url = p["@odata.nextLink"] || null; }
    return out;
  },
  putJson: (relPath, obj, { fail = false } = {}) => call(`/me/drive/special/approot:/${enc(relPath)}:/content${fail ? "?@microsoft.graph.conflictBehavior=fail" : ""}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj, null, 1) }),
  getJson: (itemId) => call(`/me/drive/items/${itemId}/content`),
  getPath: (relPath) => call(`/me/drive/special/approot:/${enc(relPath)}:/content`),
  // Borra un archivo solo si no ha cambiado desde que se leyó (If-Match): devuelve false si otro dispositivo lo modificó
  async delItem(itemId, eTag) {
    try { await call(`/me/drive/items/${itemId}`, { method: "DELETE", headers: eTag ? { "If-Match": eTag } : {} }); return true; }
    catch (e) { if (e.status === 404) return true; if (e.status === 412) return false; throw e; }
  },
  async delPath(relPath) {
    try { await call(`/me/drive/special/approot:/${enc(relPath)}`, { method: "DELETE" }); return true; }
    catch (e) { if (e.status === 404) return true; throw e; }
  },
  // Adjuntos: subida simple (hasta 4 MB) o por sesión en trozos (archivos mayores); descarga binaria por ruta
  putBlob: (relPath, blob) => call(`/me/drive/special/approot:/${enc(relPath)}:/content`, { method: "PUT", headers: { "Content-Type": blob.type || "application/octet-stream" }, body: blob, timeout: 180000 }),
  async uploadLarge(relPath, blob, onProgress) {
    const s = await call(`/me/drive/special/approot:/${enc(relPath)}:/createUploadSession`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "replace" } }) });
    const CH = 320 * 1024 * 10; let pos = 0, last = null;
    while (pos < blob.size) {
      const end = Math.min(pos + CH, blob.size);
      const r = await fetchT(s.uploadUrl, { method: "PUT", headers: { "Content-Range": `bytes ${pos}-${end - 1}/${blob.size}` }, body: blob.slice(pos, end) }, 180000, null);
      if (!r.ok && r.status !== 202) throw new Error(`OneDrive ${r.status} al subir un adjunto grande`);
      last = r.status === 202 ? null : await r.json().catch(() => null); pos = end; onProgress && onProgress(pos / blob.size);
    }
    return last;
  },
  getBlobPath: (relPath) => call(`/me/drive/special/approot:/${enc(relPath)}:/content`, { timeout: 180000 }, "buf"),
  getBytes: (itemId) => call(`/me/drive/items/${itemId}/content`, {}, "buf"),
  children: (itemId) => call(`/me/drive/items/${itemId}/children?$top=200&$select=id,name,file,folder,eTag,cTag,lastModifiedDateTime,size`),
  delta: (link) => call(link || "/me/drive/special/approot/delta"),
  deltaInicio: (m) => `/me/drive/items/${m.rootId}/delta`,
  async reiniciar() {},
};
