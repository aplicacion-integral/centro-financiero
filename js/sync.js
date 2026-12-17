// Sincronización: cola local → OneDrive (un archivo JSON por anotación) y OneDrive → local (consulta delta).
import { CONFIG } from "./config.js";
import { store } from "./store.js";
import { nube } from "./nube.js";
import { auth } from "./auth.js";
import { fetchT, hash, testToken, compararMod } from "./util.js";
import { claveDe, cerrados, elegible, etiqueta } from "./archivo.js";
import { sincronizarAdjuntos } from "./adjuntos.js";
import { motivoInvalido } from "./validar.js";
import { logEvent } from "./log.js";

let running = null, step = "", stepAt = 0;
const WATCHDOG = 2 * 60000;   // si en 2 minutos no hay ningún avance, la sincronización se da por colgada
let gen = 0;
// Paso en curso, visible en Ajustes › Sincronización mientras sincroniza
function setStep(s, g) { if (g !== undefined && g !== gen) return; step = s; stepAt = Date.now(); emit({ state: "syncing", step, desde: t0 }); }
let t0 = 0;
const listeners = new Set();
export const onSync = (fn) => listeners.add(fn);
const emit = (st) => listeners.forEach((f) => f(st));

export async function syncNow({ reason = "", compactar: forzar = false } = {}) {
  if (running) return running;
  running = (async () => {
    if (await store.getMeta("demo")) return { ok: false, state: "demo" };
    if (!auth.configured()) return { ok: false, state: "noconfig" };
    // Sesión caducada (había cuenta y ya no hay token válido): se avisa también aquí, no solo cuando falla una petición.
    // Antes, al reabrir la aplicación con la sesión caducada, el estado se quedaba «en espera» y el botón de la cabecera
    // («Sin conectar») volvía a llamar a la sincronización, que salía sin hacer nada: nunca se volvía a enlazar.
    if (!auth.signedIn() && !testToken()) { if (auth.caducada()) emit({ state: "signedout", error: "La sesión con Microsoft ha caducado (dura 24 h por norma de Microsoft)." }); return { ok: false, state: "signedout" }; }
    if (!navigator.onLine) return { ok: false, state: "offline" };
    // Los datos y la cola de este dispositivo son de la cuenta «owner»: nunca se suben con el token de otra cuenta (S2-02)
    { const owner = await store.getMeta("owner"), acc = auth.account();
      if (owner && acc && !testToken() && ![acc.id, acc.user].includes(owner)) { const msg = "Los datos de este dispositivo son de otra cuenta de Microsoft: no se sincronizan con la cuenta actual. Vuelva a abrir la aplicación.";
        emit({ state: "error", error: msg }); return { ok: false, state: "error", error: msg }; } }
    t0 = Date.now(); setStep("Preparando");
    let wd;
    try {
      const myGen = ++gen;
      const job = doSync(myGen); job.catch(() => {});
      const job2 = job.then(async (res) => ({ ...res, compactacion: await compactar(myGen, forzar).catch((e) => { if (e.cancelled) throw e; return { hecho: false, error: e.message }; }) }));
      job2.catch(() => {});
      const res = await Promise.race([job2, new Promise((_, rej) => { wd = setInterval(() => { if (Date.now() - stepAt > WATCHDOG) { gen++; rej(Object.assign(new Error(`La sincronización se ha interrumpido: más de 2 minutos sin avanzar en el paso «${step}»`), { timeout: true })); } }, 5000); })]);
      if (!auth.account()?.name && !testToken()) { try { const me = await nube.me(); await auth.setAccount({ name: me.displayName, user: me.userPrincipalName || auth.account()?.user }); } catch {} }
      await store.setMeta("lastSync", new Date().toISOString()); await store.delMeta("lastError");
      emit({ state: "ok", ...res }); return { ok: true, state: "ok", ...res };
    } catch (e) {
      // Solo un fallo de la red (marcado en fetchT) se presenta como «sin conexión»; un error de programación se muestra como tal
      const interno = !e.red && !e.timeout && !e.status && !e.code && (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError);
      const st = e.code === "login_required" ? "signedout" : !navigator.onLine || e.red ? "offline" : "error";
      const msg = e.red && navigator.onLine ? `No se pudo contactar con ${auth.nube()} en el paso «${step}» (${e.message}). Puede deberse a la red, a un bloqueo del navegador o a una extensión.`
        : interno ? `Error interno de la aplicación en el paso «${step}»: ${e.message}` : e.message;
      if (interno) { console.error(e); logEvent("error", { error: `Detalle técnico (sincronización): ${String(e.stack || e.message).slice(0, 500)}` }); }
      await store.setMeta("lastError", { at: new Date().toISOString(), msg, step });
      emit({ state: st === "offline" && navigator.onLine ? "error" : st, error: msg }); return { ok: false, state: st, error: msg };
    } finally { clearInterval(wd); step = ""; }
  })();
  try { return await running; } finally { running = null; }
}

async function ids() {
  let m = (await store.getMeta("drive")) || {};
  if (!m.rootId || m.webUrl === undefined) { setStep(`Localizando la carpeta de la aplicación en ${auth.nube()}`); const ar = await nube.appRoot(); m.rootId = ar.id; m.webUrl = ar.webUrl; m.rootName = ar.name; }
  if (!m.dataId) setStep("Creando la carpeta «datos»");
  if (!m.dataId) m.dataId = (await nube.ensureFolder(CONFIG.DATA_FOLDER, m.rootId)).id;
  if (!m.archId) { setStep("Creando la carpeta «archivo»");
    m.archId = (await nube.ensureFolder("archivo", m.rootId, "Archivo de Centro Financiero: paquetes de registros por bimestre (b-AAAA-N.json), por año cerrado (a-AAAA.json) y de las bases de datos (catalogo.json). No borre ni edite estos archivos a mano.")).id; }
  await store.setMeta("drive", m); return m;
}

async function doSync(myGen) {
  const alive = () => { if (myGen !== gen) throw Object.assign(new Error("Sincronización anterior cancelada"), { cancelled: true }); };
  const m = await ids();
  const tags = (await store.getMeta("ctags")) || {}, ptags = (await store.getMeta("ptags")) || {};
  // 0) adjuntos: primero los archivos, para que la anotación que los cita no llegue antes que ellos
  await sincronizarAdjuntos(setStep, alive);
  // 1) subir lo pendiente (varias subidas a la vez)
  let sent = 0; const out = await store.outbox(); let k = 0;
  await pool(out, 4, async ({ id, v }) => {
    alive();
    const rec = await store.get(id);
    let item = null; if (rec) { item = await nube.putJson(`${CONFIG.DATA_FOLDER}/${id}.json`, rec); if (!id.startsWith("log-")) sent++; }
    // Solo sale de la cola si nadie lo ha vuelto a guardar durante la subida; si no, se queda para subir la versión nueva
    // (y sin la marca de «ya descargado», para que la consulta de cambios no dé por buena la versión anterior)
    if (await store.dequeueSi(id, v)) { if (item) tags[id] = item.cTag || item.eTag; }
    setStep(`Subiendo ${++k} de ${out.length}`);
    if (k % 50 === 0) await store.setMeta("ctags", tags);
  });
  await store.setMeta("ctags", tags);
  // 2) traer cambios (delta); las descargas van en paralelo y el avance se guarda página a página,
  //    de modo que una interrupción no obliga a empezar de cero
  let link = (await store.getMeta("deltaLink")) || nube.deltaInicio(m);
  let got = 0, gotLog = 0, done = 0;
  const pending = new Set((await store.outbox()).map((o) => o.id));
  // Versión local de cada registro: con pocos archivos se consulta uno a uno; si hay muchos (primera sincronización de un
  // dispositivo nuevo, paquetes del archivo), se lee todo una vez en lugar de abrir una transacción por registro
  let vistos = null, consultas = 0;
  const localDe = async (id) => {
    if (!vistos && ++consultas > 200) vistos = new Map((await store.all()).map((r) => [r.id, { mod: r.mod, dev: r.dev }]));
    if (vistos) return vistos.get(id) || null;
    return store.get(id);
  };
  for (let guard = 0; guard < 500; guard++) {
    let page; setStep(guard ? `Consultando cambios (página ${guard + 1})` : `Consultando cambios en ${auth.nube()}`);
    if (link === "listado") page = null;
    else try { page = await nube.delta(link); }
    catch (e) { if (e.status === 410) { link = nube.deltaInicio(m); continue; } if (e.status === 400 || e.status === 403 || e.status === 501) { link = "listado"; page = null; } else throw e; }
    if (!page) {   // sin consulta delta: listado completo de la carpeta de la aplicación y de la de datos
      const top = await nube.listAll(m.rootId), dat = await nube.listAll(m.dataId), arc = await nube.listAll(m.archId);
      page = { value: [...top.map((i) => ({ ...i, parentReference: { id: m.rootId } })), ...dat.map((i) => ({ ...i, parentReference: { id: m.dataId } })), ...arc.map((i) => ({ ...i, parentReference: { id: m.archId } }))] };
    }
    for (const it of page.value || []) if (it.deleted && it.name?.endsWith(".json")) { delete tags[it.name.slice(0, -5)]; if (it.parentReference?.id === m.archId) delete ptags[it.name.slice(0, -5)]; }
    const esPaquete = (it) => it.parentReference?.id === m.archId && it.name !== "bloqueo.json";
    const todo = (page.value || []).filter((it) => !it.deleted && it.file && it.name.endsWith(".json") &&
      ((it.parentReference?.id === m.dataId && tags[it.name.slice(0, -5)] !== (it.cTag || it.eTag)) || (esPaquete(it) && ptags[it.name.slice(0, -5)] !== (it.cTag || it.eTag))));
    const batch = [], rechazados = [];
    // Último cambio gana: se guarda lo recibido si es más reciente que lo local (salvo un cambio local aún sin subir).
    // Las fechas se comparan como instantes, no como texto; a igualdad, decide el nombre del dispositivo (resultado igual en todos).
    const merge = async (data) => {
      const mal = motivoInvalido(data); if (mal) { rechazados.push(`${String(data?.id).slice(0, 60)}: ${mal}`); return; }
      const local = await localDe(data.id);
      const c = local ? compararMod(data, local) : 1;
      const keepLocal = pending.has(data.id) && local && c <= 0;
      if (!keepLocal && c > 0) { batch.push(data); vistos?.set(data.id, { mod: data.mod, dev: data.dev }); if (!data.id.startsWith("log-")) got++; else gotLog++; }
    };
    // Primero los paquetes, uno a uno; después los archivos sueltos (más recientes), que se comparan ya con lo archivado
    for (const it of todo.filter(esPaquete)) {
      alive(); setStep(`Descargando el paquete «${etiqueta(it.name.slice(0, -5))}»`);
      const data = await download(it); done++;
      if (data && Array.isArray(data.registros)) for (const r of data.registros) if (r && r.id) await merge(r);
      const b = batch.splice(0); if (b.length) await store.putMany(b);
      ptags[it.name.slice(0, -5)] = it.cTag || it.eTag; await store.setMeta("ptags", ptags);
    }
    await pool(todo.filter((it) => !esPaquete(it)), 8, async (it) => {
      alive();
      const id = it.name.slice(0, -5), tag = it.cTag || it.eTag;
      const data = await download(it);
      setStep(`Descargando: ${++done} archivos recibidos`);
      if (data && data.id === id) await merge(data);
      tags[id] = tag;
      // Cada 50 archivos se guardan a la vez los datos recibidos y la marca de «ya descargado» (nunca la marca sin los datos)
      if (done % 50 === 0) { const snap = { ...tags }, b = batch.splice(0); if (b.length) await store.putMany(b); await store.setMeta("ctags", snap); }
    });
    alive();
    if (batch.length) await store.putMany(batch);
    await store.setMeta("ctags", tags);
    if (rechazados.length) logEvent("sync-error", { error: `Se han descartado ${rechazados.length} registro(s) de OneDrive con formato no válido: ${rechazados.slice(0, 5).join("; ")}` });
    if (link === "listado") break;
    if (page["@odata.nextLink"]) { link = page["@odata.nextLink"]; continue; }
    if (page["@odata.deltaLink"]) { link = page["@odata.deltaLink"]; break; }
    break;
  }
  await store.setMeta("ctags", tags); await store.setMeta("ptags", ptags); await store.setMeta("deltaLink", link);
  await store.setMeta("files", Object.keys(tags).length + Object.keys(ptags).length); await store.setMeta("mode", link === "listado" ? "listado completo" : "consulta de cambios (delta)");
  return { sent, got, gotLog };
}


// Ejecuta fn sobre la lista con «n» tareas a la vez
async function pool(list, n, fn) {
  let i = 0; const run = async () => { while (i < list.length) { const x = list[i++]; await fn(x); } };
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, run));
}
// Descarga de un archivo: primero por su enlace directo de descarga (más rápido, sin pasar por Graph); si falla, por Graph
let directOk = true;
async function download(it) {
  const u = it["@microsoft.graph.downloadUrl"];
  if (u && directOk) {
    try { const { r, body } = await fetchT(u, {}, 30000, "json"); if (r.ok) return body; }
    catch (e) { if (e.red) directOk = false; }   // el navegador no permite el enlace directo: se usa Graph en adelante
  }
  return nube.getJson(it.id);
}

// ------------------------------------------------------------------ compactación del archivo
// Tras una sincronización completa y sin nada pendiente: los archivos sueltos de los bimestres ya vencidos (15 días de margen),
// del catálogo y de los años cerrados se agrupan en paquetes en «archivo»; los bimestres de un año cerrado se funden en uno.
// Orden de seguridad: 1) se sube el paquete con todo lo que hay en local para ese periodo; 2) se vuelve a descargar y se
// comprueba (número de registros y huella) y que no falte nada del paquete anterior; 3) solo entonces se borran los archivos
// sueltos, y cada uno solo si sigue siendo la versión incluida en el paquete (If-Match). Si algo falla, no se borra nada.
async function compactar(myGen, forzar) {
  const alive = () => { if (myGen !== gen) throw Object.assign(new Error("Compactación cancelada"), { cancelled: true }); };
  if ((await store.outbox()).length) return { hecho: false, motivo: "hay anotaciones pendientes de subir" };
  const hoyTxt = new Date().toISOString().slice(0, 10), ult = await store.getMeta("lastCompact");
  const m = (await store.getMeta("drive")) || {}; if (!m.archId) return { hecho: false };
  const tags = (await store.getMeta("ctags")) || {}, ptags = (await store.getMeta("ptags")) || {};
  const nSueltos = Object.keys(tags).length;
  // Como mucho una revisión al día, salvo que hayan cambiado los archivos sueltos (p. ej., tras una importación)
  if (!forzar && ult?.revisado === hoyTxt && ult?.sueltos === nSueltos) return { hecho: false, motivo: "ya revisado hoy" };
  const recs = await store.all(), byId = new Map(recs.map((r) => [r.id, r])), cerr = cerrados(recs);
  const grupos = new Map();   // clave del paquete → ids sueltos que se pueden retirar
  for (const id of Object.keys(tags)) {
    const r = byId.get(id); if (!r) continue; const c = claveDe(r, cerr);
    if (c && elegible(c, r)) (grupos.get(c) || grupos.set(c, []).get(c)).push(id);
  }
  // Años cerrados que aún tienen paquetes bimestrales: se funden en el paquete anual
  const fundir = new Map();
  for (const k of Object.keys(ptags)) { const mm = /^b-(\d{4})-\d$/.exec(k); if (mm && cerr.has(Number(mm[1]))) { const a = `a-${mm[1]}`; (fundir.get(a) || fundir.set(a, []).get(a)).push(k); if (!grupos.has(a)) grupos.set(a, []); } }
  await store.setMeta("lastCompact", { ...(ult || {}), revisado: hoyTxt, sueltos: nSueltos });
  if (!grupos.size) return { hecho: false, motivo: "nada que compactar" };
  if (!(await bloquear())) return { hecho: false, motivo: "otro dispositivo está compactando" };
  let paquetes = 0, retirados = 0;
  try {
    setStep(`Compactando: comprobando los archivos sueltos en ${auth.nube()}`);
    const vivos = new Map((await nube.listAll(m.dataId)).filter((i) => i.file && i.name.endsWith(".json")).map((i) => [i.name.slice(0, -5), i]));
    const dev = (await store.getMeta("device")) || "";
    for (const [clave, sueltos] of grupos) {
      alive(); setStep(`Compactando «${etiqueta(clave)}»: preparando el paquete`);
      const regs = recs.filter((r) => claveDe(r, cerr) === clave).sort((a, b) => (a.id < b.id ? -1 : 1));
      // El paquete nuevo debe contener todo lo del paquete anterior (y lo de los bimestres que se funden)
      const previos = [...(ptags[clave] ? [clave] : []), ...(fundir.get(clave) || [])];
      const ids = new Set(regs.map((r) => r.id));
      for (const k of previos) {
        const old = await nube.getPath(`archivo/${k}.json`).catch((e) => { if (e.status === 404) return null; throw e; });
        const falta = (old?.registros || []).filter((r) => !ids.has(r.id));
        if (falta.length) throw new Error(`Compactación detenida: el paquete «${etiqueta(k)}» tiene ${falta.length} registros que no están en este dispositivo. No se ha borrado nada.`);
      }
      const huella = await hash(JSON.stringify(regs));
      setStep(`Compactando «${etiqueta(clave)}»: subiendo ${regs.length} registros`);
      const item = await nube.putJson(`archivo/${clave}.json`, { formato: 1, clave, etiqueta: etiqueta(clave), creado: new Date().toISOString(), dispositivo: dev, version: CONFIG.VERSION, n: regs.length, huella, registros: regs });
      setStep(`Compactando «${etiqueta(clave)}»: verificando el paquete`);
      const back = await nube.getJson(item.id);
      if (!back || back.n !== regs.length || !Array.isArray(back.registros) || back.registros.length !== regs.length || (await hash(JSON.stringify(back.registros))) !== huella)
        throw new Error(`La verificación del paquete «${etiqueta(clave)}» ha fallado. No se ha borrado nada.`);
      ptags[clave] = item.cTag || item.eTag; await store.setMeta("ptags", ptags); paquetes++;
      // Retirada de los sueltos: solo los que siguen en la versión que este dispositivo tiene (la que va en el paquete)
      const quitar = sueltos.filter((id) => { const it = vivos.get(id); if (!it) { delete tags[id]; return false; } return (it.cTag || it.eTag) === tags[id]; });
      let k = 0;
      await pool(quitar, 4, async (id) => {
        alive(); const it = vivos.get(id);
        if (await nube.delItem(it.id, it.eTag)) { delete tags[id]; retirados++; }
        setStep(`Compactando «${etiqueta(clave)}»: ${++k} de ${quitar.length} archivos sueltos retirados`);
        if (k % 50 === 0) await store.setMeta("ctags", tags);
      });
      await store.setMeta("ctags", tags);
      for (const k2 of fundir.get(clave) || []) { await nube.delPath(`archivo/${k2}.json`); delete ptags[k2]; }
      await store.setMeta("ptags", ptags);
    }
    await store.setMeta("files", Object.keys(tags).length + Object.keys(ptags).length);
    await store.setMeta("lastCompact", { at: new Date().toISOString(), revisado: hoyTxt, sueltos: Object.keys(tags).length, paquetes, retirados });
    return { hecho: true, paquetes, retirados };
  } finally { await desbloquear(); }
}
// Aviso en OneDrive para que dos dispositivos no compacten a la vez (caduca a los 30 minutos)
// Tras escribirlo se vuelve a leer: solo se compacta si el aviso que hay es el propio (si dos dispositivos lo sobrescriben a la
// vez, solo uno lo ve suyo). Si no se puede leer el aviso existente, no se toma (podría estar vigente).
let lockId = "", lockItem = null;
async function bloquear() {
  lockId = Math.random().toString(36).slice(2); lockItem = null;
  const body = { dispositivo: (await store.getMeta("device")) || "", at: new Date().toISOString(), id: lockId };
  let item = null;
  try { item = await nube.putJson("archivo/bloqueo.json", body, { fail: true }); } catch (e) { if (e.status !== 409) throw e; }
  if (!item) {
    let cur; try { cur = await nube.getPath("archivo/bloqueo.json"); } catch (e) { if (e.status !== 404) return false; cur = null; }
    if (cur && Date.now() - Date.parse(cur.at) < 30 * 60000) return false;
    item = await nube.putJson("archivo/bloqueo.json", body);
  }
  const back = await nube.getPath("archivo/bloqueo.json").catch(() => null);
  if (!back || back.id !== lockId) return false;
  lockItem = item; return true;
}
// Se borra solo si sigue siendo el propio aviso (If-Match con su eTag)
async function desbloquear() { try { if (lockItem?.id) await nube.delItem(lockItem.id, lockItem.eTag); } catch {} lockItem = null; }
