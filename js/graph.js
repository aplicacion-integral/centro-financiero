// Acceso a OneDrive (Microsoft Graph), limitado a la carpeta de la aplicación (Aplicaciones/<nombre de la app>).
import { CONFIG } from "./config.js";
import { auth } from "./auth.js";
async function call(path, opt = {}, raw = false) {
  const token = await auth.getToken();
  const url = path.startsWith("http") ? path : CONFIG.GRAPH + path;
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
    if (r.status === 429 || r.status === 503) { await new Promise((s) => setTimeout(s, (Number(r.headers.get("Retry-After")) || 2 ** i) * 1000)); continue; }
    if (!r.ok) { let m = r.statusText; try { const j = await r.json(); m = j.error?.message || m; } catch {} const e = new Error(`OneDrive ${r.status}: ${m}`); e.status = r.status; throw e; }
    return raw ? r : r.status === 204 ? null : r.json();
  }
  throw new Error("OneDrive no responde (demasiadas peticiones). Se reintentará más tarde.");
}
const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
export const graph = {
  me: () => call("/me?$select=displayName,userPrincipalName"),
  appRoot: () => call("/me/drive/special/approot"),
  async ensureFolder(name) {
    try { return await call(`/me/drive/special/approot:/${enc(name)}`); }
    catch (e) { if (e.status !== 404) throw e; }
    return call("/me/drive/special/approot/children", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }) });
  },
  putJson: (relPath, obj) => call(`/me/drive/special/approot:/${enc(relPath)}:/content`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj, null, 1) }),
  getJson: async (itemId) => (await call(`/me/drive/items/${itemId}/content`, {}, true)).json(),
  getBytes: async (itemId) => (await call(`/me/drive/items/${itemId}/content`, {}, true)).arrayBuffer(),
  children: (itemId) => call(`/me/drive/items/${itemId}/children?$top=200&$select=id,name,file,folder,eTag,cTag,lastModifiedDateTime,size`),
  delta: (link) => call(link || "/me/drive/special/approot/delta"),
};
