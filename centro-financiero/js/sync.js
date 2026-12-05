// Sincronización: cola local → OneDrive (un archivo JSON por anotación) y OneDrive → local (consulta delta).
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { graph } from "./graph.js";
import { auth } from "./auth.js";
import { readTables } from "./xlsx.js";
import { TABLES, catalogFromTables } from "./model.js";

let running = null;
const listeners = new Set();
export const onSync = (fn) => listeners.add(fn);
const emit = (st) => listeners.forEach((f) => f(st));

export async function syncNow({ reason = "" } = {}) {
  if (running) return running;
  running = (async () => {
    if (await store.getMeta("demo")) return { ok: false, state: "demo" };
    if (!auth.configured()) return { ok: false, state: "noconfig" };
    if (!auth.signedIn() && !window.__TEST_TOKEN__) return { ok: false, state: "signedout" };
    if (!navigator.onLine) return { ok: false, state: "offline" };
    emit({ state: "syncing" });
    try {
      const res = await doSync();
      await store.setMeta("lastSync", new Date().toISOString());
      emit({ state: "ok", ...res }); return { ok: true, state: "ok", ...res };
    } catch (e) {
      const st = e.code === "login_required" ? "signedout" : !navigator.onLine || e instanceof TypeError ? "offline" : "error";
      emit({ state: st, error: e.message }); return { ok: false, state: st, error: e.message };
    }
  })();
  try { return await running; } finally { running = null; }
}

async function ids() {
  let m = (await store.getMeta("drive")) || {};
  if (!m.rootId) m.rootId = (await graph.appRoot()).id;
  if (!m.dataId) m.dataId = (await graph.ensureFolder(CONFIG.DATA_FOLDER)).id;
  await store.setMeta("drive", m); return m;
}

async function doSync() {
  const m = await ids();
  const tags = (await store.getMeta("ctags")) || {};
  // 1) subir lo pendiente
  let sent = 0;
  for (const { id } of await store.outbox()) {
    const rec = await store.get(id);
    if (rec) { const item = await graph.putJson(`${CONFIG.DATA_FOLDER}/${id}.json`, rec); tags[id] = item.cTag || item.eTag; sent++; }
    await store.dequeue(id);
  }
  await store.setMeta("ctags", tags);
  // 2) traer cambios (delta)
  let link = (await store.getMeta("deltaLink")) || `/me/drive/items/${m.rootId}/delta`;
  let got = 0, excelItem = null;
  const pending = new Set((await store.outbox()).map((o) => o.id));
  for (let guard = 0; guard < 500; guard++) {
    let page;
    try { page = await graph.delta(link); }
    catch (e) { if (e.status === 410) { link = `/me/drive/items/${m.rootId}/delta`; continue; } throw e; }
    const batch = [];
    for (const it of page.value || []) {
      if (it.deleted || !it.file) continue;
      const parent = it.parentReference?.id;
      if (parent === m.dataId && it.name.endsWith(".json")) {
        const id = it.name.slice(0, -5); const tag = it.cTag || it.eTag;
        if (tags[id] === tag) continue;
        const data = await graph.getJson(it.id); tags[id] = tag;
        if (!data || data.id !== id) continue;
        const local = await store.get(id);
        if (pending.has(id) && local && (local.mod || "") >= (data.mod || "")) continue;
        if (!local || (data.mod || "") >= (local.mod || "")) { batch.push(data); got++; }
      } else if (parent === m.rootId && /\.xlsx$/i.test(it.name) && !it.name.startsWith("~$")) {
        if (!excelItem || /centro/i.test(it.name) || it.lastModifiedDateTime > excelItem.lastModifiedDateTime) excelItem = it;
      }
    }
    if (batch.length) await store.putMany(batch);
    if (page["@odata.nextLink"]) { link = page["@odata.nextLink"]; continue; }
    if (page["@odata.deltaLink"]) { link = page["@odata.deltaLink"]; break; }
    break;
  }
  await store.setMeta("ctags", tags); await store.setMeta("deltaLink", link);
  // 3) listas del Excel, si el libro ha cambiado
  let excel = false;
  if (excelItem) {
    const prev = await store.getMeta("excel");
    if (!prev || prev.eTag !== excelItem.eTag || prev.id !== excelItem.id) { await loadExcel(excelItem); excel = true; }
  }
  return { sent, got, excel };
}

export async function loadExcel(item) {
  const buf = await graph.getBytes(item.id);
  const tables = await readTables(buf, TABLES);
  const cat = catalogFromTables(tables);
  await store.setMeta("catalog", cat);
  await store.setMeta("excel", { id: item.id, eTag: item.eTag, name: item.name, leido: new Date().toISOString(), tieneHistorico: (tables.tblRegistro?.rows?.length || 0) + (tables.tblInversiones?.rows?.length || 0) + (tables.tblValoraciones?.rows?.length || 0) });
  return { cat, tables };
}
export async function excelTables() {
  const ex = await store.getMeta("excel"); if (!ex) throw new Error("Aún no se ha leído ningún libro de Excel.");
  return readTables(await graph.getBytes(ex.id), TABLES);
}
// Fuerza volver a buscar el Excel en la próxima sincronización
export async function rescanExcel() { await store.delMeta("excel"); await store.delMeta("deltaLink"); return syncNow({ reason: "excel" }); }
