// Almacén local (IndexedDB): registros, cola de envío y metadatos. Funciona sin conexión.
const DB = "centro-financiero", VER = 2;
let dbp;
function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "id" });
      if (!db.objectStoreNames.contains("outbox")) db.createObjectStore("outbox", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: "id" });   // adjuntos (fotos y documentos)
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode); const s = t.objectStore(store); let out;
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    // Si fn falla (p. ej., un registro sin id en putMany), se anula la transacción entera: nada a medias
    const anular = (e) => { try { t.abort(); } catch {} rej(e); };
    let r0; try { r0 = fn(s); } catch (e) { anular(e); return; }
    Promise.resolve(r0).then((v) => (out = v), anular);
  });
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const store = {
  all: () => tx("records", "readonly", (s) => req(s.getAll())),
  get: (id) => tx("records", "readonly", (s) => req(s.get(id))),
  put: (rec) => tx("records", "readwrite", (s) => { s.put(rec); }),
  putMany: (recs) => tx("records", "readwrite", (s) => { recs.forEach((r) => s.put(r)); }),
  outbox: () => tx("outbox", "readonly", (s) => req(s.getAll())),
  del: (id) => tx("records", "readwrite", (s) => { s.delete(id); }),
  // Cada vez que se encola un registro se le da una marca de versión (v): al terminar de subirlo, solo se quita de la cola
  // si la marca sigue siendo la misma (si se volvió a guardar mientras se subía, se queda para subir la versión nueva)
  queue: (ids) => tx("outbox", "readwrite", (s) => { const t = Date.now(); [].concat(ids).forEach((id) => s.put({ id, t, v: `${t}-${Math.random().toString(36).slice(2, 10)}` })); }),
  dequeue: (id) => tx("outbox", "readwrite", (s) => { s.delete(id); }),
  dequeueSi: (id, v) => tx("outbox", "readwrite", (s) => new Promise((ok, ko) => { const g = s.get(id);
    g.onsuccess = () => { const e = g.result; if (e && e.v === v) { s.delete(id); ok(true); } else ok(!e); }; g.onerror = () => ko(g.error); })),
  getMeta: (k) => tx("meta", "readonly", (s) => req(s.get(k))),
  setMeta: (k, v) => tx("meta", "readwrite", (s) => { s.put(v, k); }),
  // Lee y escribe un metadato en una sola transacción (sin que otra escritura se cuele entre la lectura y la escritura)
  updateMeta: (k, fn) => tx("meta", "readwrite", (s) => new Promise((ok, ko) => { const g = s.get(k); g.onsuccess = () => { const v = fn(g.result); s.put(v, k); ok(v); }; g.onerror = () => ko(g.error); })),
  delMeta: (k) => tx("meta", "readwrite", (s) => { s.delete(k); }),
  putFile: (f) => tx("files", "readwrite", (s) => { s.put(f); }),
  getFile: (id) => tx("files", "readonly", (s) => req(s.get(id))),
  delFile: (id) => tx("files", "readwrite", (s) => { s.delete(id); }),
  files: () => tx("files", "readonly", (s) => req(s.getAll())),
  async clearAll() { for (const n of ["records", "outbox", "meta", "files"]) await tx(n, "readwrite", (s) => { s.clear(); }); },
};
