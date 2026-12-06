// Acceso a Google Drive (API v3), limitado a la carpeta privada de la aplicación («appDataFolder», permiso drive.appdata).
// Ofrece las mismas operaciones que graph.js y devuelve los elementos con la misma forma que OneDrive
// (id, name, file/folder, parentReference.id, cTag/eTag = versión del archivo, deleted), de modo que la sincronización,
// el archivo y la compactación funcionan igual con los dos proveedores.
// Diferencias que se resuelven aquí:
//  · Drive identifica los archivos por id, no por ruta: se mantiene un índice «carpeta/nombre → id» (persistente).
//  · Consulta de cambios: changes.list con un «pageToken»; la primera vez se listan las carpetas completas.
//  · Drive v3 no admite borrar con If-Match: antes de borrar se comprueba que la versión no ha cambiado.
//  · No hay «crear si no existe» atómico: el aviso de bloqueo se comprueba consultando antes de crearlo.
import { auth } from "./auth.js";
import { store } from "./store.js";
import { fetchT } from "./util.js";

const API = "https://www.googleapis.com/drive/v3", UP = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder", F = "id,name,version,mimeType,parents,size";
const TIMEOUT = () => window.__TEST_TIMEOUT__ || 30000;
const SIMPLE = 5 * 1024 * 1024;   // hasta 5 MB, subida en una petición; por encima, subida reanudable

async function call(url, opt = {}, read = "json") {
  const token = await auth.getToken();
  const where = (opt.method || "GET") + " " + url.replace(API, "").replace(UP, "").split("?")[0];
  for (let i = 0; i < 5; i++) {
    let r;
    try { const { timeout, ...o2 } = opt; r = await fetchT(url, { ...o2, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } }, timeout || TIMEOUT(), null); }
    catch (e) { if (e.timeout && i < 1) continue; if (e.timeout) { const er = new Error(`Google Drive no responde: ${e.message} (${where})`); er.timeout = true; throw er; } throw e; }
    if (r.status === 429 || r.status >= 500 || (r.status === 403 && /rate|quota/i.test(r.statusText))) { await new Promise((s) => setTimeout(s, Math.min(2 ** i, 16) * 1000)); continue; }
    if (r.status === 401) { const e = new Error("El acceso a Google Drive ha caducado. Pulse «Renovar acceso»."); e.code = "login_required"; e.status = 401; throw e; }
    if (!r.ok) { let m = r.statusText; try { const j = await r.json(); m = j.error?.message || m; } catch {} const e = new Error(`Google Drive ${r.status}: ${m} (${where})`); e.status = r.status; throw e; }
    if (read === "resp") return r;
    return r.status === 204 ? null : read === "buf" ? r.arrayBuffer() : read === "text" ? r.text() : r.json();
  }
  throw new Error(`Google Drive no responde (demasiadas peticiones) (${where}). Se reintentará más tarde.`);
}
const qs = (o) => new URLSearchParams(o).toString();
const lit = (s) => `'${String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

// ------------------------------------------------------------------ índice carpeta/nombre → archivo
let IDX = null, rootId = null, guardarT = null;
async function idx() {
  if (!IDX) { const m = (await store.getMeta("gidx")) || {}; IDX = { porRuta: new Map(Object.entries(m.porRuta || {})), porId: new Map(Object.entries(m.porId || {})) }; }
  return IDX;
}
function guardarIdx() { clearTimeout(guardarT); guardarT = setTimeout(() => store.setMeta("gidx", { porRuta: Object.fromEntries(IDX.porRuta), porId: Object.fromEntries(IDX.porId) }), 400); }
async function anotar(f) {   // f: archivo de la API con id, name, parents, version
  const I = await idx(), p = f.parents?.[0] || ""; const antes = I.porId.get(f.id);
  if (antes && antes.k !== `${p}/${f.name}`) I.porRuta.delete(antes.k);
  I.porRuta.set(`${p}/${f.name}`, f.id); I.porId.set(f.id, { k: `${p}/${f.name}`, name: f.name, parent: p }); guardarIdx();
}
async function olvidar(id) { const I = await idx(), a = I.porId.get(id); if (a) { if (I.porRuta.get(a.k) === id) I.porRuta.delete(a.k); I.porId.delete(id); guardarIdx(); } }
// Forma «OneDrive» de un archivo de Drive
const item = (f) => ({ id: f.id, name: f.name, ...(f.mimeType === FOLDER ? { folder: {} } : { file: {} }), parentReference: { id: f.parents?.[0] || "" },
  cTag: String(f.version ?? ""), eTag: String(f.version ?? ""), size: Number(f.size) || 0 });

async function raiz() { if (!rootId) rootId = (await store.getMeta("drive"))?.rootId || (await call(`${API}/files/appDataFolder?fields=id`)).id; return rootId; }
async function buscar(parent, name, soloCarpeta) {
  const q = `name = ${lit(name)} and ${lit(parent)} in parents and trashed = false${soloCarpeta ? ` and mimeType = '${FOLDER}'` : ""}`;
  const r = await call(`${API}/files?${qs({ spaces: "appDataFolder", q, fields: `files(${F})`, pageSize: 10 })}`);
  const f = (r.files || [])[0]; if (f) await anotar(f); return f || null;
}
const carpetas = new Map();
async function carpeta(name) {   // id de una subcarpeta de la raíz de la aplicación (se crea si no existe)
  if (carpetas.has(name)) return carpetas.get(name);
  const root = await raiz(), I = await idx(); let id = I.porRuta.get(`${root}/${name}`);
  if (!id) { const f = (await buscar(root, name, true)) || (await crear(root, name, null, FOLDER)); id = f.id; }
  carpetas.set(name, id); return id;
}
async function resolver(rel) {   // «datos/x.json» → { parent, name, id (si se conoce) }
  const partes = rel.split("/"), name = partes.pop(); const parent = partes.length ? await carpeta(partes.join("/")) : await raiz();
  return { parent, name, id: (await idx()).porRuta.get(`${parent}/${name}`) || null };
}
async function idDe(rel) { const r = await resolver(rel); if (r.id) return r.id; const f = await buscar(r.parent, r.name); return f?.id || null; }

// ------------------------------------------------------------------ subida de contenido
async function crear(parent, name, body, mime) {
  let f;
  if (mime === FOLDER) f = await call(`${API}/files?fields=${F}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, parents: [parent], mimeType: FOLDER }) });
  else if (body.size > SIMPLE) f = await reanudable(`${UP}/files?uploadType=resumable&fields=${F}`, "POST", { name, parents: [parent] }, body);
  else {
    const b = "cf" + Math.random().toString(36).slice(2);
    const cuerpo = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parent] })}\r\n--${b}\r\nContent-Type: ${body.type || "application/octet-stream"}\r\n\r\n`, body, `\r\n--${b}--`]);
    f = await call(`${UP}/files?uploadType=multipart&fields=${F}`, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${b}` }, body: cuerpo, timeout: 180000 });
  }
  await anotar(f); return f;
}
async function actualizar(id, body) {
  const f = body.size > SIMPLE ? await reanudable(`${UP}/files/${id}?uploadType=resumable&fields=${F}`, "PATCH", {}, body)
    : await call(`${UP}/files/${id}?uploadType=media&fields=${F}`, { method: "PATCH", headers: { "Content-Type": body.type || "application/octet-stream" }, body, timeout: 180000 });
  await anotar(f); return f;
}
async function reanudable(url, method, meta, body, onProgress) {
  const r = await call(url, { method, headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": body.type || "application/octet-stream", "X-Upload-Content-Length": String(body.size) }, body: JSON.stringify(meta) }, "resp");
  const loc = r.headers.get("Location"); if (!loc) throw new Error("Google Drive no ha devuelto la dirección de subida del archivo grande.");
  const res = await fetchT(loc, { method: "PUT", headers: { "Content-Type": body.type || "application/octet-stream" }, body }, 300000, null);
  if (!res.ok) throw new Error(`Google Drive ${res.status} al subir un archivo grande`);
  onProgress && onProgress(1); return res.json();
}
async function subir(rel, body, { fail = false } = {}) {
  const r = await resolver(rel);
  if (fail) { const ya = await buscar(r.parent, r.name); if (ya) { const e = new Error("Ya existe"); e.status = 409; throw e; } return item(await crear(r.parent, r.name, body)); }
  if (r.id) { try { return item(await actualizar(r.id, body)); } catch (e) { if (e.status !== 404) throw e; await olvidar(r.id); } }
  // No está en el índice: puede existir creado desde otro dispositivo
  const ya = await buscar(r.parent, r.name);
  return item(ya ? await actualizar(ya.id, body) : await crear(r.parent, r.name, body));
}

// ------------------------------------------------------------------ operaciones (mismas que graph.js)
export const gdrive = {
  async me() { const u = await call("https://www.googleapis.com/oauth2/v3/userinfo"); return { displayName: u.name || u.email, userPrincipalName: u.email }; },
  async appRoot() { const id = await raiz(); return { id, name: "Carpeta privada de la aplicación en Google Drive", webUrl: "" }; },
  async ensureFolder(name) { return { id: await carpeta(name) }; },
  async listAll(folderId) {
    let pageToken = "", out = [];
    do {
      const r = await call(`${API}/files?${qs({ spaces: "appDataFolder", q: `${lit(folderId)} in parents and trashed = false`, fields: `nextPageToken,files(${F})`, pageSize: 1000, ...(pageToken ? { pageToken } : {}) })}`);
      for (const f of r.files || []) { await anotar(f); out.push(item(f)); }
      pageToken = r.nextPageToken || "";
    } while (pageToken);
    return out;
  },
  putJson: (rel, obj, opt) => subir(rel, new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" }), opt),
  getJson: (id) => call(`${API}/files/${id}?alt=media`),
  async getPath(rel) { const id = await idDe(rel); if (!id) { const e = new Error("No existe"); e.status = 404; throw e; } return call(`${API}/files/${id}?alt=media`); },
  // Borra solo si la versión sigue siendo la indicada (equivalente a If-Match); false si otro dispositivo lo modificó
  async delItem(id, version) {
    try {
      if (version) { const f = await call(`${API}/files/${id}?fields=version`); if (String(f.version) !== String(version)) return false; }
      await call(`${API}/files/${id}`, { method: "DELETE" }); await olvidar(id); return true;
    } catch (e) { if (e.status === 404) { await olvidar(id); return true; } throw e; }
  },
  async delPath(rel) {
    const id = await idDe(rel); if (!id) return true;
    try { await call(`${API}/files/${id}`, { method: "DELETE" }); } catch (e) { if (e.status !== 404) throw e; }
    await olvidar(id); return true;
  },
  putBlob: (rel, blob) => subir(rel, blob),
  async uploadLarge(rel, blob, onProgress) { const r = await subir(rel, blob); onProgress && onProgress(1); return r; },
  async getBlobPath(rel) { const id = await idDe(rel); if (!id) { const e = new Error("No existe"); e.status = 404; throw e; } return call(`${API}/files/${id}?alt=media`, { timeout: 180000 }, "buf"); },
  // Consulta de cambios con la forma de la «delta» de OneDrive. «gd:inicio» = primera vez: se toma el punto de partida
  // y se listan completas las carpetas de la aplicación; después, solo los cambios desde ese punto.
  deltaInicio: () => "gd:inicio",
  async delta(link) {
    const tk = String(link).replace(/^gd:/, "");
    if (tk === "inicio") {
      const start = (await call(`${API}/changes/startPageToken?${qs({ spaces: "appDataFolder" })}`)).startPageToken;
      const m = (await store.getMeta("drive")) || {}, root = await raiz(), value = [];
      for (const id of [root, m.dataId, m.archId].filter(Boolean)) value.push(...(await gdrive.listAll(id)));
      return { value, "@odata.deltaLink": "gd:" + start };
    }
    let r;
    try { r = await call(`${API}/changes?${qs({ pageToken: tk, spaces: "appDataFolder", includeRemoved: "true", pageSize: 1000, fields: `nextPageToken,newStartPageToken,changes(removed,fileId,file(${F},trashed))` })}`); }
    catch (e) { if (e.status === 400 || e.status === 404) { const er = new Error("Punto de cambios no válido: se vuelve a leer todo"); er.status = 410; throw er; } throw e; }
    const I = await idx(), value = [];
    for (const c of r.changes || []) {
      if (c.removed || c.file?.trashed) { const a = I.porId.get(c.fileId); value.push({ id: c.fileId, name: a?.name || "", deleted: {}, parentReference: { id: a?.parent || "" } }); await olvidar(c.fileId); }
      else if (c.file) { await anotar(c.file); value.push(item(c.file)); }
    }
    return { value, ...(r.nextPageToken ? { "@odata.nextLink": "gd:" + r.nextPageToken } : {}), ...(r.newStartPageToken ? { "@odata.deltaLink": "gd:" + r.newStartPageToken } : {}) };
  },
  // Al cerrar la sesión o restablecer la conexión
  async reiniciar() { IDX = null; rootId = null; carpetas.clear(); await store.delMeta("gidx"); },
};
