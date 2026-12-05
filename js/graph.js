// Acceso a OneDrive (Microsoft Graph), limitado a la carpeta de la aplicación (Aplicaciones/<nombre de la app>).
import { CONFIG } from "./config.js";
import { auth } from "./auth.js";
async function call(path, opt = {}, raw = false) {
  const token = await auth.getToken();
  const url = path.startsWith("http") ? path : CONFIG.GRAPH + path;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
    if (r.status === 429 || r.status === 503) { await new Promise((s) => setTimeout(s, (Number(r.headers.get("Retry-After")) || 2 ** i) * 1000)); continue; }
    if (!r.ok) { let m = r.statusText; try { const j = await r.json(); m = j.error?.message || m; } catch {} const where = (opt.method || "GET") + " " + url.replace(CONFIG.GRAPH, "").split("?")[0].replace(/[0-9A-F]{16}![0-9A-Za-z]+/gi, "…"); const e = new Error(`OneDrive ${r.status}: ${m} (${where})`); e.status = r.status; throw e; }
    return raw ? r : r.status === 204 ? null : r.json();
  }
  throw new Error("OneDrive no responde (demasiadas peticiones). Se reintentará más tarde.");
}
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
export const graph = {
  me: () => call("/me?$select=displayName,userPrincipalName"),
  appRoot: () => call("/me/drive/special/approot"),
  // Graph ya no admite crear carpetas con POST en special/approot/children: la carpeta se crea subiendo un archivo dentro.
  async ensureFolder(name, rootId) {
    try { return await call(`/me/drive/special/approot:/${enc(name)}`); }
    catch (e) { if (e.status !== 404) throw e; }
    try {
      await call(`/me/drive/special/approot:/${enc(name)}/LEEME.txt:/content`, { method: "PUT", headers: { "Content-Type": "text/plain" },
        body: "Carpeta de datos de Centro Financiero: un archivo .json por anotación. No borre ni edite estos archivos a mano." });
      return await call(`/me/drive/special/approot:/${enc(name)}`);
    } catch (e) {
      if (!rootId) throw e;
      return call(`/me/drive/items/${rootId}/children`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "replace" }) });
    }
  },
  async listAll(itemId) {
    let url = `/me/drive/items/${itemId}/children?$top=200&$select=id,name,file,folder,eTag,cTag,lastModifiedDateTime,size,parentReference`, out = [];
    while (url) { const p = await call(url); out.push(...(p.value || [])); url = p["@odata.nextLink"] || null; }
    return out;
  },
  putJson: (relPath, obj) => call(`/me/drive/special/approot:/${enc(relPath)}:/content`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj, null, 1) }),
  getJson: async (itemId) => (await call(`/me/drive/items/${itemId}/content`, {}, true)).json(),
  getBytes: async (itemId) => (await call(`/me/drive/items/${itemId}/content`, {}, true)).arrayBuffer(),
  children: (itemId) => call(`/me/drive/items/${itemId}/children?$top=200&$select=id,name,file,folder,eTag,cTag,lastModifiedDateTime,size`),
  delta: (link) => call(link || "/me/drive/special/approot/delta"),
};
