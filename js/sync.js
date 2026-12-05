// Sincronización: cola local → OneDrive (un archivo JSON por anotación) y OneDrive → local (consulta delta).
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { graph } from "./graph.js";
import { auth } from "./auth.js";

let running = null, step = "", stepAt = 0;
const WATCHDOG = 4 * 60000;   // una sincronización no puede quedarse «colgada» más de 4 minutos
// Paso en curso, visible en Ajustes › Sincronización mientras sincroniza
function setStep(s) { step = s; stepAt = Date.now(); emit({ state: "syncing", step, desde: t0 }); }
let t0 = 0;
export const syncStep = () => (step ? { step, desde: stepAt } : null);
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
    t0 = Date.now(); setStep("Preparando");
    let wd;
    try {
      const res = await Promise.race([doSync(), new Promise((_, rej) => { wd = setTimeout(() => rej(Object.assign(new Error(`La sincronización se ha interrumpido: llevaba más de 4 minutos en el paso «${step}»`), { timeout: true })), WATCHDOG); })]);
      if (!auth.account()?.name && !window.__TEST_TOKEN__) { try { const me = await graph.me(); await auth.setAccount({ name: me.displayName, user: me.userPrincipalName || auth.account()?.user }); } catch {} }
      await store.setMeta("lastSync", new Date().toISOString()); await store.delMeta("lastError");
      emit({ state: "ok", ...res }); return { ok: true, state: "ok", ...res };
    } catch (e) {
      const st = e.code === "login_required" ? "signedout" : !navigator.onLine || e instanceof TypeError ? "offline" : "error";
      const msg = e instanceof TypeError && navigator.onLine ? `No se pudo contactar con OneDrive en el paso «${step}» (${e.message}). Puede deberse a la red, a un bloqueo del navegador o a una extensión.` : e.message;
      await store.setMeta("lastError", { at: new Date().toISOString(), msg, step });
      emit({ state: st === "offline" && navigator.onLine ? "error" : st, error: msg }); return { ok: false, state: st, error: msg };
    } finally { clearTimeout(wd); step = ""; }
  })();
  try { return await running; } finally { running = null; }
}

async function ids() {
  let m = (await store.getMeta("drive")) || {};
  if (!m.rootId || !m.webUrl) { setStep("Localizando la carpeta de la aplicación en OneDrive"); const ar = await graph.appRoot(); m.rootId = ar.id; m.webUrl = ar.webUrl; m.rootName = ar.name; }
  if (!m.dataId) setStep("Creando la carpeta «datos»");
  if (!m.dataId) m.dataId = (await graph.ensureFolder(CONFIG.DATA_FOLDER, m.rootId)).id;
  await store.setMeta("drive", m); return m;
}

async function doSync() {
  const m = await ids();
  const tags = (await store.getMeta("ctags")) || {};
  // 1) subir lo pendiente
  let sent = 0; const out = await store.outbox(); let k = 0;
  for (const { id } of out) {
    setStep(`Subiendo ${++k} de ${out.length}`);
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
    let page; setStep(guard ? `Consultando cambios (página ${guard + 1})` : "Consultando cambios en OneDrive");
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
        setStep(`Descargando ${it.name}`);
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

