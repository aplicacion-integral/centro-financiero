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
    Promise.resolve(fn(s)).then((v) => (out = v));
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  });
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export const store = {
  all: () => tx("records", "readonly", (s) => req(s.getAll())),
  get: (id) => tx("records", "readonly", (s) => req(s.get(id))),
  put: (rec) => tx("records", "readwrite", (s) => { s.put(rec); }),
  putMany: (recs) => tx("records", "readwrite", (s) => { recs.forEach((r) => s.put(r)); }),
  outbox: () => tx("outbox", "readonly", (s) => req(s.getAll())),
  queue: (ids) => tx("outbox", "readwrite", (s) => { [].concat(ids).forEach((id) => s.put({ id, t: Date.now() })); }),
  dequeue: (id) => tx("outbox", "readwrite", (s) => { s.delete(id); }),
  getMeta: (k) => tx("meta", "readonly", (s) => req(s.get(k))),
  setMeta: (k, v) => tx("meta", "readwrite", (s) => { s.put(v, k); }),
  delMeta: (k) => tx("meta", "readwrite", (s) => { s.delete(k); }),
  putFile: (f) => tx("files", "readwrite", (s) => { s.put(f); }),
  getFile: (id) => tx("files", "readonly", (s) => req(s.get(id))),
  delFile: (id) => tx("files", "readwrite", (s) => { s.delete(id); }),
  files: () => tx("files", "readonly", (s) => req(s.getAll())),
  async clearAll() { for (const n of ["records", "outbox", "meta", "files"]) await tx(n, "readwrite", (s) => { s.clear(); }); },
};
