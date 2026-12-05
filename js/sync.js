// Sincronización: cola local → OneDrive (un archivo JSON por anotación) y OneDrive → local (consulta delta).
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { graph } from "./graph.js";
import { auth } from "./auth.js";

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
  if (!m.rootId || !m.webUrl) { const ar = await graph.appRoot(); m.rootId = ar.id; m.webUrl = ar.webUrl; m.rootName = ar.name; }
  if (!m.dataId) m.dataId = (await graph.ensureFolder(CONFIG.DATA_FOLDER, m.rootId)).id;
  await store.setMeta("drive", m); return m;
}

async function doSync() {
  const m = await ids();
  const tags = (await store.getMeta("ctags")) || {};
  // 1) subir lo pendiente
  let sent = 0;
  for (const { id } of await store.outbox()) {
    const rec = await store.get(id);
    if (rec) { const item = await graph.putJson(`${CONFIG.DATA_FOLDER}/${id}.json`, rec); tags[id] = item.cTag || item.eTag; if (!id.startsWith("log-")) sent++; }
    await store.dequeue(id);
  }
  await store.setMeta("ctags", tags);
  // 2) traer cambios (delta)
  let link = (await store.getMeta("deltaLink")) || `/me/drive/items/${m.rootId}/delta`;
  let got = 0, gotLog = 0;
  const pending = new Set((await store.outbox()).map((o) => o.id));
  for (let guard = 0; guard < 500; guard++) {
    let page;
    if (link === "listado") page = null;
    else try { page = await graph.delta(link); }
    catch (e) { if (e.status === 410) { link = `/me/drive/items/${m.rootId}/delta`; continue; } if (e.status === 400 || e.status === 403 || e.status === 501) { link = "listado"; page = null; } else throw e; }
    if (!page) {   // sin consulta delta: listado completo de la carpeta de la aplicación y de la de datos
      const top = await graph.listAll(m.rootId), dat = await graph.listAll(m.dataId);
      page = { value: [...top.map((i) => ({ ...i, parentReference: { id: m.rootId } })), ...dat.map((i) => ({ ...i, parentReference: { id: m.dataId } }))] };
    }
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
        if (!local || (data.mod || "") >= (local.mod || "")) { batch.push(data); if (!id.startsWith("log-")) got++; else gotLog++; }
      }
    }
    if (batch.length) await store.putMany(batch);
    if (link === "listado") break;
    if (page["@odata.nextLink"]) { link = page["@odata.nextLink"]; continue; }
    if (page["@odata.deltaLink"]) { link = page["@odata.deltaLink"]; break; }
    break;
  }
  await store.setMeta("ctags", tags); await store.setMeta("deltaLink", link);
  await store.setMeta("files", Object.keys(tags).length); await store.setMeta("mode", link === "listado" ? "listado completo" : "consulta de cambios (delta)");
  return { sent, got, gotLog };
}

