import { CONFIG } from "./config.js";
import { $, $$, esc, uid, testToken, plural } from "./util.js";
import { store } from "./store.js";
import { auth } from "./auth.js";
import { sinNumeros, limpiarRegistro } from "./numeros.js";
import { readTables } from "./xlsx.js";
import { syncNow, onSync } from "./sync.js";
import { cerrados, fechaDe } from "./archivo.js";
import { nube } from "./nube.js";
import { S, ctx } from "./ctx.js";
import { buildCatalog, recordsFromExcel, defaultRecords, cascadeRename, IMPORT_TABLES } from "./db.js";
import { engine } from "./engine.js";
import { card, toast, modal, closeModal, fijarEntrada, entradaActual, cabEntrada, fijarPantalla } from "./ui.js";
import { ENTRADAS, ENTRADA, redirigir } from "./nav.js";
import { motivoInvalido } from "./validar.js";
import { renderHome } from "./views/home.js";
import { renderForm, leerBorrador, borrarBorrador } from "./views/anotar.js";
import { renderMovs } from "./views/movimientos.js";
import { renderBancos } from "./views/bancos.js";
import { renderMes } from "./views/mes.js";
import { renderImportar } from "./views/importar.js";
import { renderPrevision } from "./views/prevision.js";
import { renderMetas } from "./views/metas.js";
import { renderRenta } from "./views/renta.js";
import { renderAvisos, actualizarCampana } from "./views/avisos.js";
import { renderAnalisis } from "./views/analisis.js";
import { renderInv } from "./views/inversion.js";
import { renderPresupuesto } from "./views/presupuesto.js";
import { renderHipotecas } from "./views/hipotecas.js";
import { renderPrestamos } from "./views/prestamos.js";
import { renderSalario } from "./views/salario.js";
import { renderAhorro } from "./views/ahorro.js";
import { renderInfo } from "./views/info.js";
import { renderMenu } from "./views/menu.js";
import { renderIndicadores } from "./views/indicadores.js";
import { renderDatos } from "./views/basedatos.js";
import { renderAjustes } from "./views/ajustes.js";
import { renderDiario } from "./views/diario.js";
import { initLog, logEvent } from "./log.js";
import { iniciarTirar } from "./tirar.js";
import { cargarCache } from "./ipc.js";
import { economicReport, journalReport } from "./report.js";
import { enviarInforme } from "./correo.js";
import { eur, round2, stamp } from "./util.js";

const view = () => $("#view");
// ------------------------------------------------------------------ datos
async function reload() {
  const todos = await store.all(); S.pending = new Set((await store.outbox()).map((o) => o.id)); S.demo = !!(await store.getMeta("demo"));
  calcular(todos);
}
// ------------------------------------------------------------------ modo seguro
// Un registro dañado (llegado de OneDrive, de una copia o de una versión con un error) nunca debe dejar la aplicación en
// blanco: los que no superan la validación se apartan; si aun así el cálculo falla, se buscan los registros que lo hacen
// fallar y también se apartan. La aplicación sigue con el resto y avisa (franja superior) con la forma de resolverlo.
// Si ni así se puede calcular, se muestra la pantalla de modo seguro (copia de seguridad, descartar, sincronización).
const construir = (recs) => { const cat = buildCatalog(recs); return { cat, E: engine(recs, cat) }; };
const CAT_TIPOS = new Set(["cuenta", "concepto", "clasif", "suscripcion", "activo", "ajuste"]);
function aislar(recs) {
  const falla = (xs) => { try { construir(xs); return null; } catch (e) { return e; } };
  const malos = [];
  // Búsqueda por mitades: acepta los trozos con los que el cálculo funciona y aparta, uno a uno, los que lo hacen fallar
  const bisecar = (xs, prueba) => { const ok = [];
    const partir = (ys) => { if (!ys.length) return; const e = prueba([...ok, ...ys]); if (!e) { ok.push(...ys); return; }
      if (ys.length === 1) { malos.push({ r: ys[0], motivo: "hace fallar el cálculo: " + e.message }); return; } const m = ys.length >> 1; partir(ys.slice(0, m)); partir(ys.slice(m)); };
    partir(xs); return ok; };
  // las fichas, en orden de dependencia (una suscripción usa un concepto y una cuenta; los ajustes, de todo): así se culpa a la que depende
  const ORDEN = { clasif: 0, cuenta: 1, concepto: 2, activo: 3, suscripcion: 4, ajuste: 5 };
  let C = recs.filter((x) => CAT_TIPOS.has(x.tipo)).sort((a, b) => ORDEN[a.tipo] - ORDEN[b.tipo]), M = recs.filter((x) => !CAT_TIPOS.has(x.tipo));
  if (falla(M)) M = bisecar(M, (ms) => falla(ms));                                  // movimientos que fallan por sí solos
  if (falla([...C, ...M])) C = bisecar(C, (cs) => falla([...cs, ...M]));             // fichas (cuentas, conceptos, ajustes…): se culpan antes que los movimientos
  if (falla([...C, ...M])) M = bisecar(M, (ms) => falla([...C, ...ms]));             // movimientos que fallan con esas fichas
  return { ok: [...C, ...M], malos };
}
function calcular(todos) {
  const ok = [], malos = [];
  for (const r of todos) { const m = motivoInvalido(r); if (m) malos.push({ r, motivo: m }); else ok.push(r); }
  let res = null, fallo = null, usar = ok;
  try { res = construir(ok); }
  catch (e) {
    console.error(e); const a = aislar(ok); malos.push(...a.malos); usar = a.ok;
    try { res = construir(usar); } catch (e2) { console.error(e2); fallo = e2; }
  }
  if (!res) { usar = []; try { res = construir([]); } catch { res = { cat: null, E: null }; } }
  S.recs = usar; S.apartados = malos; S.fallo = fallo; S.cat = res.cat; S.E = res.E; S.kpiCache.clear();
  anotarApartados();
}
const yaAnotados = new Set();
function anotarApartados() {
  const nuevos = S.apartados.filter((a) => !yaAnotados.has(String(a.r?.id)));
  if (S.fallo && !yaAnotados.has("#fallo")) { yaAnotados.add("#fallo"); logEvent("error", { error: "Modo seguro: no se pueden calcular los datos (" + String(S.fallo.message).slice(0, 200) + ")" }); }
  if (!nuevos.length) return; nuevos.forEach((a) => yaAnotados.add(String(a.r?.id)));
  logEvent("error", { error: `Modo seguro: se han apartado ${nuevos.length} registro(s) dañado(s) de este dispositivo: ${nuevos.slice(0, 5).map((a) => `${String(a.r?.id).slice(0, 60)} (${a.motivo})`).join("; ")}` });
}
const resumenApartados = () => S.apartados.slice(0, 50).map((a) => `<li><b>${esc(String(a.r?.id ?? "(sin identificador)").slice(0, 80))}</b> · ${esc(String(a.r?.tipo ?? "").slice(0, 20))}<small>${esc(String(a.motivo).slice(0, 200))}</small></li>`).join("")
  + (S.apartados.length > 50 ? `<li><small>… y ${S.apartados.length - 50} más</small></li>` : "");
function exportarTodo() {   // copia de seguridad con todo, incluidos los registros apartados (tal como están)
  const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), version: CONFIG.VERSION, registros: [...S.recs, ...S.apartados.map((a) => a.r)] }, null, 1)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `centro-financiero-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Descartar: cada registro apartado se sustituye por una anulación (id y tipo, sin datos), que se sincroniza y sustituye
// también la versión dañada en los demás dispositivos. Los que ni siquiera tienen un id o un tipo válidos se borran de este dispositivo.
async function descartarApartados() {
  const xs = S.apartados.map((a) => a.r); if (!xs.length) return;
  if (!confirm(`Se descartarán ${xs.length} registro(s) dañado(s): se anulan aquí y en sus demás dispositivos. Si los necesita, descargue antes la copia de seguridad.\n\n¿Descartarlos?`)) return;
  const anul = [], borrar = [];
  for (const r of xs) { const t = r && { id: r.id, tipo: r.tipo, anulado: true, ...(r.tipo === "diario" ? { items: [] } : {}) }; if (t && !motivoInvalido(t)) anul.push(t); else if (r && r.id != null) borrar.push(r.id); }
  for (const id of borrar) { try { await store.del(id); await store.dequeue(id); } catch {} }
  logEvent("actividad", { accion: "Registros dañados descartados", desc: `${xs.length}: ${xs.slice(0, 10).map((r) => String(r?.id).slice(0, 60)).join(", ")}` });
  yaAnotados.clear();
  if (anul.length) await save(anul, { log: false }); else { await reload(); render(); }
  toast(`${xs.length} registro(s) descartado(s)`);
}
function verApartados() {
  modal("Registros apartados (modo seguro)", `<p>Estos registros de este dispositivo están dañados y no se usan en ningún cálculo. El resto de sus datos funciona con normalidad. No se ha borrado nada.</p>
    <ul class="rows">${resumenApartados()}</ul>
    <p class="hint">Puede descargar una copia de seguridad con todo (incluidos estos registros) y después descartarlos. Si se los ha traído la sincronización, revise también Ajustes › Sincronización y diario.</p>
    <div class="btns"><button id="sg-exp">Descargar copia de seguridad</button><button class="pri" id="sg-desc">Descartar los registros apartados</button><a class="btn ghost" href="#/ajustes/sincronizacion" id="sg-sync">Ajustes › Sincronización y diario</a></div>`,
  { onMount: (d) => { d.querySelector("#sg-exp").onclick = exportarTodo; d.querySelector("#sg-desc").onclick = async () => { closeModal(); await descartarApartados(); }; d.querySelector("#sg-sync").onclick = () => closeModal(); } });
}
// Franja de aviso encima de la pantalla mientras haya registros apartados
function pintarAvisoSeguro() {
  let b = document.getElementById("cf-seguro");
  if (!S.apartados.length || S.fallo) { b?.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "cf-seguro"; b.className = "banner warn"; b.setAttribute("role", "alert"); (document.getElementById("cf-sesion") || view()).before(b); }
  b.innerHTML = `<b>Modo seguro:</b> se ha${S.apartados.length === 1 ? "" : "n"} apartado ${S.apartados.length} registro${S.apartados.length === 1 ? "" : "s"} dañado${S.apartados.length === 1 ? "" : "s"} que no se usa${S.apartados.length === 1 ? "" : "n"} en los cálculos. <button class="mini" id="cf-seguro-ver">Ver y resolver</button>`;
  b.querySelector("#cf-seguro-ver").onclick = verApartados;
}
// Pantalla completa de modo seguro: los datos no se pueden calcular ni apartando registros
function renderSeguro(v) {
  v.innerHTML = card("Modo seguro", `<p>La aplicación no ha podido calcular sus datos y ha arrancado en modo seguro para no quedarse en blanco. No se ha borrado nada.</p>
    <p class="hint">Error: ${esc(String(S.fallo?.message || S.fallo || "").slice(0, 300))}</p>
    ${S.apartados.length ? `<p>Registros apartados por estar dañados:</p><ul class="rows">${resumenApartados()}</ul>` : ""}
    <div class="btns"><button id="sg-exp">Descargar copia de seguridad</button>${S.apartados.length ? `<button class="pri" id="sg-desc">Descartar los registros apartados</button>` : ""}<button id="sg-re">Reintentar</button><a class="btn ghost" href="#/ajustes/sincronizacion">Ajustes › Sincronización y diario</a></div>
    <p class="hint">Si el problema ha llegado con la sincronización, en Ajustes › Sincronización y diario puede cerrar la sesión o restablecer la conexión. La copia de seguridad incluye todos los registros, también los dañados.</p>`);
  $("#sg-exp").onclick = exportarTodo; $("#sg-re").onclick = async () => { await reload(); render(); };
  $("#sg-desc") && ($("#sg-desc").onclick = descartarApartados);
}
const NOMBRE = { registro: "Movimiento", operacion: "Operación de inversión", valoracion: "Valoración", cuenta: "Cuenta", concepto: "Concepto", clasif: "Clasificación", suscripcion: "Suscripción", activo: "Activo", ajuste: "Ajustes", cierre: "Cierre de ejercicio" };
const CAMPOS = { titulo: "título", fecha: "fecha", hora: "hora", cuenta: "cuenta", concepto: "concepto", importe: "importe", notas: "notas", activo: "activo", operacion: "operación", comisiones: "comisiones", valor: "valor", nombre: "nombre",
  estado: "estado", capital: "capital inicial", tipoCuenta: "tipo", entidad: "entidad", transaccion: "transacción", categoria: "categoría", naturaleza: "naturaleza", tipoOp: "tipo de operación", grupo: "grupo contable", periodicidad: "periodicidad",
  bloque: "bloque 50/30/20", presupuesto: "presupuesto", cuantia: "cuantía", pago: "tipo de pago", alta: "alta", baja: "baja", ajuste: "ajuste %", objetivo: "objetivo €", margen: "margen", descripcion: "descripción", justificacion: "justificación", adjuntos: "adjuntos", fv: "fijo / variable" };
function describe(r) {
  if (r.tipo === "registro") return `${r.titulo || r.concepto} · ${r.concepto} · ${eur(r.importe)} · ${r.cuenta} · ${r.fecha} ${r.hora || ""}`;
  if (r.tipo === "operacion") return `${r.operacion} de ${r.activo} · ${eur(r.importe)} (comisión ${eur(r.comisiones || 0)}) · ${r.fecha} ${r.hora || ""}`;
  if (r.tipo === "valoracion") return `${r.cuenta} · ${r.activo || "total de la cuenta"} · ${eur(r.valor)} · ${r.fecha} ${r.hora || ""}`;
  if (r.tipo === "ajuste") return `Ajustes de ${r.clave}`;
  if (r.tipo === "cierre") return `Cierre del ejercicio ${r.anio}: ${r.registros || 0} registros archivados · patrimonio a 31/12 ${eur(r.patrimonio || 0)}`;
  return `${NOMBRE[r.tipo] || r.tipo}: ${r.nombre || ""}`;
}
const fmtV = (v) => (v == null || v === "" ? "—" : typeof v === "number" ? String(v).replace(".", ",") : Array.isArray(v) ? `${v.length} elementos` : String(v));
function activity(recs) {
  if (recs.length > 25) return;
  for (const r of recs) {
    if (r.tipo === "diario") continue;
    const old = S.recs.find((x) => x.id === r.id);
    const accion = !old || old.anulado ? "Alta" : r.anulado ? "Anulación" : "Modificación";
    const cambios = accion === "Modificación" ? Object.keys(CAMPOS).filter((k) => JSON.stringify(old[k] ?? "") !== JSON.stringify(r[k] ?? "")).map((k) => ({ campo: CAMPOS[k], antes: fmtV(old[k]), despues: fmtV(r[k]) })) : [];
    if (accion === "Modificación" && !cambios.length) continue;
    logEvent("actividad", { accion: `${accion} · ${NOMBRE[r.tipo] || r.tipo}`, tipo: r.tipo, ref: r.id, desc: describe(r), cambios });
  }
}
// conservarMod: al restaurar una copia se mantiene la fecha de modificación de cada registro (si no, lo restaurado pasaría
// a ser «lo más reciente» y pisaría en la fusión los cambios posteriores hechos en otros dispositivos)
async function save(recs, { log = true, conservarMod = false } = {}) {
  // Otra pestaña ha cambiado de cuenta: no se escribe en los datos ni en la cola de la otra cuenta (S2-02)
  if (S.owner && ((await store.getMeta("owner")) || null) !== S.owner) { toast("La sesión ha cambiado de cuenta en otra pestaña: se recarga la aplicación."); location.reload(); throw Object.assign(new Error("cuenta cambiada"), { avisado: true }); }
  try {
    const now = new Date().toISOString(), dev = (await store.getMeta("device")) || "dispositivo";
    // Los números de cuenta y de tarjeta no se guardan (S4-01): se ocultan en todos los textos libres de cualquier registro, y se avisa. Lo aprendido
    // de los extractos sobre números de cuenta nunca va en el ajuste que se sincroniza (S4-04)
    let ocultos = 0; recs = [].concat(recs).map((r) => { const x = limpiarRegistro(r); if (x !== r && r.tipo !== "diario") ocultos++; if (r?.id !== "aj-extractos" || (!x.sal && !x.ibans)) return x; const { sal, ibans, ...o } = x; return o; });
    if (ocultos && log) setTimeout(() => toast(`Se ha ocultado ${ocultos === 1 ? "un número de cuenta o de tarjeta" : `números de cuenta o de tarjeta en ${ocultos} registros`}: la aplicación no los guarda.`), 900);
    recs = recs.map((r) => ({ ...r, mod: conservarMod && typeof r.mod === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(r.mod) && Date.parse(r.mod) <= Date.now() ? r.mod : now, dev, creado: r.creado || now }));
    // Nada sale de aquí hacia OneDrive sin superar la misma validación que se exige a lo que llega
    for (const r of recs) { const m = motivoInvalido(r); if (m) throw new Error(`registro ${String(r.id).slice(0, 60)} no válido (${m})`); }
    if (log) activity(recs);
    await store.putMany(recs); if (!S.demo) await store.queue(recs.map((r) => r.id));
    const cerr = cerrados(S.recs), ys = [...new Set(recs.map((r) => r.tipo !== "cierre" && fechaDe(r)).filter(Boolean).map((f) => Number(f.slice(0, 4))).filter((y) => cerr.has(y)))];
    if (ys.length) toast(`El ejercicio ${ys.join(", ")} está cerrado: el cambio se guarda y se incorporará a su archivo en la próxima compactación.`);
    await reloadLocal(recs);
  } catch (e) {
    console.error(e); toast("No se ha podido guardar: " + e.message); logEvent("error", { error: "No se ha podido guardar: " + String(e.message).slice(0, 300) });
    e.avisado = true; throw e;
  }
  render(); scheduleSync();
}
// Tras guardar, no hace falta releer toda la base de datos del dispositivo: se actualiza la copia en memoria con lo guardado
// (con 80.000 movimientos, releerla costaba más de un segundo en cada anotación). Lo guardado ya está validado.
async function reloadLocal(recs) {
  const ids = new Set(recs.map((r) => r.id));
  if (S.apartados.length) S.apartados = S.apartados.filter((a) => !ids.has(a.r?.id));
  const idx = new Map(S.recs.map((r, i) => [r.id, i]));
  for (const r of recs) { const i = idx.get(r.id); if (i == null) S.recs.push(r); else S.recs[i] = r; }
  S.pending = new Set((await store.outbox()).map((o) => o.id));
  try { const res = construir(S.recs); S.cat = res.cat; S.E = res.E; S.fallo = null; S.kpiCache.clear(); }
  catch (e) { console.error(e); calcular([...S.recs, ...S.apartados.map((a) => a.r)]); }
}
// Cierre de ejercicio: anota los saldos a 31/12 y funde los seis paquetes bimestrales del año en uno solo
async function cerrarEjercicio(y) {
  const fin = `${y}-12-31`, E = S.E;
  const n = S.recs.filter((r) => !r.anulado && ["registro", "operacion", "valoracion"].includes(r.tipo) && (r.fecha || "").startsWith(y + "-")).length;
  const saldos = S.cat.cuentas.map((c) => ({ cuenta: c.nombre, tipo: c.tipoCuenta || "", saldo: round2(E.balanceDay(c.nombre, fin)),
    ...(c.tipoCuenta === "Corretaje" ? { aportado: round2(E.aportAt(c.nombre, stamp(fin, "23:59"))) } : {}) }));
  const pat = round2(E.patrimonioDay(fin));
  if (!confirm(`Cerrar el ejercicio ${y}\n\n· ${n} movimientos, operaciones y valoraciones pasarán a un único archivo anual en OneDrive.\n· Se anotarán los saldos a 31/12/${y} (patrimonio ${eur(pat)}).\n· No se borra ningún dato: ${y} seguirá visible y comparable con todo su detalle.\n\n¿Continuar?`)) return;
  await save([{ id: `cierre-${y}`, tipo: "cierre", anio: y, fecha: fin, saldos, patrimonio: pat, registros: n, anulado: false }]);
  toast(`Cerrando el ejercicio ${y}…`);
  const r = await syncNow({ compactar: true }); await reload(); render();
  toast(r.ok && !r.compactacion?.error ? `Ejercicio ${y} cerrado y archivado.` : `El cierre queda anotado; el archivo se completará en la próxima sincronización. ${r.error || r.compactacion?.error || ""}`);
}
async function saveItem(tipo, rec) {
  if (rec.nombre) rec = { ...rec, nombre: sinNumeros(rec.nombre, true) };
  const old = S.recs.find((r) => r.id === rec.id); const kind = tipo === "clasif" ? rec.lista : tipo;
  const casc = old && old.nombre && rec.nombre && old.nombre !== rec.nombre ? cascadeRename(S.recs, kind, old.nombre, rec.nombre) : [];
  if (casc.length && !confirm(`Al cambiar el nombre se actualizarán ${casc.length} registros que usan «${old.nombre}». ¿Continuar?`)) return;
  await save([{ ...rec, tipo, anulado: false }, ...casc]);
}
async function saveAjuste(clave, o) { const { id, tipo, creado, mod, dev, ...rest } = o; await save([{ ...rest, id: `aj-${clave}`, tipo: "ajuste", clave, anulado: false, creado: S.recs.find((r) => r.id === `aj-${clave}`)?.creado }]); }
let syncT; function scheduleSync(ms = 800) { clearTimeout(syncT); syncT = setTimeout(() => syncNow().then(afterSync), ms); }
async function afterSync(r) {
  // Lo anotado mientras se sincronizaba se envía enseguida, sin esperar al temporizador de 2 minutos
  if (r?.ok && (await store.outbox()).some((o) => !o.id.startsWith("log-"))) scheduleSync(1000);
  if (!(r && (r.got || r.sent))) return paintSync();
  await reload();
  // Con una ventana emergente abierta o escribiendo en un formulario no se redibuja (se perdería lo escrito); se hará al cerrarla
  const ocupado = document.querySelector("dialog#modal[open]") || ["anotar", "editar"].includes(route().r);
  if (ocupado) { S.pendienteRender = true; paintSync(); return; }
  const y = window.scrollY; render(); window.scrollTo(0, y);
}
let liveT; onSync((st) => { S.sync = st; paintSync();
  if (S.cat?.vacio && st.state !== "syncing" && !location.hash.startsWith("#/ajustes")) render();
  if (location.hash.startsWith("#/ajustes/sincronizacion")) { if (st.state !== "syncing") { clearTimeout(liveT); liveT = null; render(); } else if (!liveT) liveT = setTimeout(() => { liveT = null; render(); }, 700); }
  if (st.state === "ok" && (st.sent || st.got)) logEvent("sync", { sent: st.sent, got: st.got });
  if (st.state === "ok" && st.compactacion?.hecho) logEvent("compactacion", { paquetes: st.compactacion.paquetes, retirados: st.compactacion.retirados });
  if (st.state === "ok" && st.compactacion?.error) logEvent("sync-error", { error: "Compactación del archivo: " + st.compactacion.error });
  if (st.state === "error" || st.state === "signedout") { if (lastErr !== st.error) logEvent("sync-error", { error: st.state === "signedout" ? "La sesión de Microsoft ha caducado: hay que volver a entrar" : st.error }); lastErr = st.error; } else if (st.state === "ok") lastErr = null; });
let lastErr = null;
async function persistLog(rec) { rec = { ...limpiarRegistro(rec), mod: new Date().toISOString() }; await store.put(rec); if (!S.demo) { await store.queue(rec.id); S.pending.add(rec.id); }
  const i = S.recs.findIndex((r) => r.id === rec.id); if (i >= 0) S.recs[i] = rec; else S.recs.push(rec); paintSync(); }
// Informe por correo a la propia cuenta
async function enviarCorreo(accion) {
  if (S.demo || !auth.signedIn()) return toast("Para enviar informes por correo hay que iniciar sesión con su cuenta de Microsoft.");
  toast("Preparando el informe…");
  try {
    const doc = accion.tipo === "economico" ? economicReport({ ...accion.params, salida: "html" }) : journalReport({ ...accion.params, salida: "html" });
    const r = await enviarInforme(doc, accion);
    if (r.enviado) { toast(`Informe enviado a ${r.to}`); logEvent("actividad", { accion: "Informe enviado por correo", desc: `${doc.title} → ${r.to}` }); }
  } catch (e) { toast("No se ha enviado: " + e.message); logEvent("sync-error", { error: "Envío por correo: " + e.message }); }
}
// Al cerrar una ventana emergente se aplican los datos recibidos mientras estaba abierta
window.addEventListener("modalcerrado", () => { if (S.pendienteRender) { S.pendienteRender = false; const y = window.scrollY; render(); window.scrollTo(0, y); } });
// Anotar y editar en ventana emergente, desde cualquier pantalla
// (cuenta: identificador de la cuenta fija, desde Movimientos › Mis bancos)
function anotar(tab = "movimiento", { cuenta = "" } = {}) { const c = cuenta && S.cat.cuentas.find((x) => x.id === cuenta); if (cuenta && !c) return toast("La cuenta no existe.");
  modal(c ? `Anotar en ${esc(c.nombre)}` : "Nueva anotación", `<div id="fm-c"></div>`, { small: true, onMount: (d) => renderForm(d.querySelector("#fm-c"), null, tab, { modal: true, cuenta }) }); }
function editar(id, { cuenta = "" } = {}) { const r = S.recs.find((x) => x.id === id); if (!r) return toast("La anotación no existe.");
  modal("Editar anotación", `<div id="fm-c"></div>`, { small: true, onMount: (d) => renderForm(d.querySelector("#fm-c"), id, null, { modal: true, cuenta }) }); }
Object.assign(ctx, { reconectar: (o) => reconectar(o), anotar, editar, enviarCorreo, cerrarEjercicio, logout, save, saveItem, saveAjuste, reload: async () => { await reload(); render(); }, render: () => render(), scheduleSync, startDemo, importExcel });

async function logout() {
  const pend = [...S.pending].filter((id) => !id.startsWith("log-")).length;
  if (pend && !confirm(`Hay ${pend === 1 ? "1 anotación sin enviar a OneDrive que se perderá" : `${pend} anotaciones sin enviar a OneDrive que se perderán`} si cierra la sesión ahora. ¿Cerrar igualmente?`)) return;
  if (!pend && !confirm("Se cerrará la sesión y se borrarán los datos guardados en este dispositivo (siguen en su OneDrive). ¿Continuar?")) return;
  await auth.logout(); await store.clearAll();
  // También se borra lo que queda en el almacenamiento del navegador (borradores, última pantalla, avisos descartados…),
  // salvo el tema y el modo discreto, y se cierra la sesión de Microsoft para que nadie pueda volver a entrar con un clic.
  continuidad.parado = true;   // que al salir no se vuelva a guardar la última pantalla
  try { for (const k of Object.keys(localStorage)) if (k.startsWith("cf-") && !["cf-tema", "cf-discreto"].includes(k)) localStorage.removeItem(k); sessionStorage.clear(); } catch {}
  const vuelta = location.origin + location.pathname;
  if (!S.demo && auth.configured() && !testToken()) location.assign(`${CONFIG.AUTHORITY}/oauth2/v2.0/logout?post_logout_redirect_uri=${encodeURIComponent(vuelta)}`);
  else { location.hash = "#/inicio"; location.reload(); }
}
// ------------------------------------------------------------------ navegación
const I = { inicio: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", anotar: "M12 5v14M5 12h14", movimientos: "M4 6h16M4 12h16M4 18h10", analisis: "M3 3v18h18M7 15l4-4 3 3 5-6",
  planificar: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13", inversion: "M4 19V9m6 10V5m6 14v-7m4 7H2", menu: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  ayuda: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  ajustes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 12a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 2h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z", mas: "M5 12h.01M12 12h.01M19 12h.01" };
// Navegación 2.27.0 (js/nav.js): seis entradas con sus pestañas. Barra inferior del móvil: Inicio · Movimientos · ＋ · Análisis · Más;
// la hoja «Más» muestra solo lo que no está en la barra inferior (Menú principal, Planificar, Inversión, Ajustes y Ayuda).
const EN_BARRA = new Set(["inicio", "movimientos", "analisis"]);
const icon = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
// Las direcciones antiguas se traducen aquí, antes que nada (también antes de la comprobación de base de datos vacía):
// se sustituye la dirección con replaceState (sin entrada nueva en el historial, así «Atrás» no entra en bucle) y se pinta el destino.
function route() {
  let h = location.hash.replace(/^#\/?/, "") || "inicio";
  const nuevo = redirigir(h); if (nuevo != null) { h = nuevo; history.replaceState(null, "", "#/" + h); }
  const [r, a, ...rest] = h.split("/"); const de = (x) => { try { return decodeURIComponent(x); } catch { return x; } };   // dirección mal codificada (S5-05)
  return { r, a: de(a || ""), b: de(rest.join("/")) }; }
// Pestaña activa de una entrada (la primera si no se indica o no existe)
const pestanaDe = (r, a) => { const e = ENTRADA[r]; return !e ? "" : e.tabs.some(([k]) => k === a) ? a : e.tabs[0][0]; };
function shell() {
  // Barra lateral: «＋ Nueva anotación» y las seis entradas (las pestañas, solo bajo la activa). «Menú principal» y «Ayuda» solo
  // aparecen en la hoja «Más» del móvil (clase nav-mas); las entradas de la barra inferior no se repiten en ella (nav-bb).
  $("#nav").innerHTML = `<a href="#anotar" id="nav-new" class="nav-new" role="button">${icon(I.anotar)}<span>Nueva anotación</span></a>`
    + `<a href="#/menu" data-k="menu" class="nav-mas">${icon(I.menu)}<span>Menú principal</span></a>`
    + ENTRADAS.map((e) => `<a href="#/${e.k}" data-k="${e.k}"${EN_BARRA.has(e.k) ? ' class="nav-bb"' : ""} title="${esc(e.q)}">${icon(I[e.k])}<span>${esc(e.t)}</span></a><div class="subnav" data-k="${e.k}">${e.tabs.map(([s, st]) => `<a href="#/${e.k}/${s}" data-s="${e.k}/${s}">${esc(st)}</a>`).join("")}</div>`).join("")
    + `<a href="#/ajustes/ayuda" data-k="ayuda" class="nav-mas">${icon(I.ayuda)}<span>Ayuda</span></a>`;
  const bb = ([k, t]) => `<a href="#/${k}" data-k="${k}">${icon(I[k])}<span>${t}</span></a>`;
  $("#bottom").innerHTML = [["inicio", "Inicio"], ["movimientos", "Movimientos"]].map(bb).join("")
    + `<a href="#anotar" data-k="anotar" class="bb-new" role="button" aria-label="Nueva anotación">${icon(I.anotar)}<span>Anotar</span></a>` + bb(["analisis", "Análisis"])
    + `<a href="#" id="more" data-k="mas" role="button" aria-expanded="false" aria-controls="nav">${icon(I.mas)}<span>Más</span></a>`;
  const br = document.querySelector(".brand"); br.style.cursor = "pointer"; br.title = "Menú"; br.onclick = (e) => { if (e.target.closest("a")) return; location.hash = "#/menu"; };
  $("#saltar") && ($("#saltar").onclick = (e) => { e.preventDefault(); $("#view").focus(); });
  $("#more").onclick = (e) => { e.preventDefault(); $("#more").setAttribute("aria-expanded", document.body.classList.toggle("navopen")); };
  $("#scrim").onclick = () => document.body.classList.remove("navopen");
  window.addEventListener("hashchange", () => { document.body.classList.remove("navopen"); render(); });
  window.addEventListener("online", () => scheduleSync(200)); window.addEventListener("offline", paintSync);
  // Ojo: modo discreto (difumina importes, gráficos y las gráficas con datos del menú principal). Se recuerda en este dispositivo.
  const ojo = () => { const on = !!window.cfPrefs?.discreto(), e = $("#eyebtn"); e.setAttribute("aria-pressed", on); e.title = on ? "Mostrar importes" : "Ocultar importes";
    e.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${on ? '<path d="M3 3l18 18"/>' : ""}</svg>`; };
  $("#bellbtn").onclick = () => { location.hash = "#/inicio/avisos"; };
  ojo(); $("#eyebtn").onclick = () => { window.cfPrefs?.setDiscreto(!window.cfPrefs.discreto()); ojo(); toast(window.cfPrefs.discreto() ? "Importes ocultos. Pulse el ojo para mostrarlos." : "Importes visibles"); };
  window.addEventListener("cf-prefs", ojo);
  $("#syncbtn").addEventListener("click", () => { if (S.sync.state === "signedout" || (!S.demo && auth.caducada())) reconectar(); else syncNow().then(afterSync); });
  // Solo se vuelve a dibujar el registro si cambia entre vista de tabla y de lista (no con cada cambio de tamaño)
  let rt, ancho = window.innerWidth >= 760; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { const w = window.innerWidth >= 760; if (w !== ancho) { ancho = w; const q = route(); if (q.r === "movimientos" && pestanaDe(q.r, q.a) === "registro") render(); } }, 300); });
  // «＋ Anotar» de la barra inferior del móvil y «＋ Nueva anotación» de la barra lateral abren la ventana emergente
  document.addEventListener("click", (e) => { const a = e.target.closest('#bottom a[data-k="anotar"], #nav-new'); if (a) { e.preventDefault(); document.body.classList.remove("navopen"); anotar(); } });
}
// Volver a conectar con Microsoft tras caducar la sesión: a nivel superior, con prompt=none y la cuenta conocida (login_hint),
// para que vuelva sin pedir nada si la sesión de Microsoft sigue viva. Los datos y la cola de cambios no se tocan.
function reconectar({ auto = false } = {}) {
  const hint = auth.account()?.user || "";
  if (auto) try { localStorage.setItem("cf-recon-auto", String(Date.now())); } catch {}
  return auth.login(hint, [], { silencioso: !!hint, auto });
}
// Aviso fijo mientras la sesión esté caducada
function pintarAvisoSesion() {
  let b = document.getElementById("cf-sesion");
  const ver = !S.demo && auth.configured() && (S.sync.state === "signedout" || auth.caducada()) && !document.body.classList.contains("info-on");
  if (!ver) { b?.remove(); return; }
  const n = [...S.pending].filter((id) => !id.startsWith("log-")).length;
  if (!b) { b = document.createElement("div"); b.id = "cf-sesion"; b.className = "banner warn"; b.setAttribute("role", "alert"); view().before(b); }
  b.innerHTML = `<strong>La sesión con Microsoft ha caducado</strong> (dura 24 h por norma de Microsoft). ${n === 1 ? "Su cambio pendiente está guardado en este dispositivo y se enviará" : n ? `Sus ${n} cambios pendientes están guardados en este dispositivo y se enviarán` : "Sus datos están guardados en este dispositivo y se sincronizarán"} al volver a conectar. <button class="mini pri" id="cf-sesion-btn" type="button">Volver a conectar</button>`;
  b.querySelector("#cf-sesion-btn").onclick = () => reconectar();
}
function paintSync() {
  const b = $("#syncbtn"); if (!b) return; const n = [...S.pending].filter((id) => !id.startsWith("log-")).length;
  let cls = "ok", txt = "Sincronizado";
  const renovar = "Volver a entrar";
  if (S.demo) { cls = "demo"; txt = "Demostración"; }
  else if (auth.configured() && auth.caducada() && !testToken()) { cls = "warn"; txt = renovar; }
  else if (!auth.configured() || (!auth.signedIn() && !testToken())) { cls = "off"; txt = n ? `Sin conectar · ${n}` : "Sin conectar"; }
  else if (!navigator.onLine) { cls = "off"; txt = n ? `Sin conexión · ${n} pendiente${n > 1 ? "s" : ""}` : "Sin conexión"; }
  else if (S.sync.state === "syncing") { cls = "busy"; txt = "Sincronizando…"; } else if (S.sync.state === "signedout") { cls = "warn"; txt = renovar; }
  else if (S.sync.state === "error") { cls = "warn"; txt = "Error · reintentar"; } else if (n) { cls = "warn"; txt = `${n} pendiente${n > 1 ? "s" : ""}`; }
  b.className = "sync " + cls; b.innerHTML = `<i></i><span>${txt}</span>`; b.title = S.sync.error || "";
  pintarAvisoSesion();
  paintFoot(cls, txt);
}
// Cabecera: usuario conectado y su estado (bajo los botones de la derecha) y versión (bajo el logotipo)
function paintFoot(cls, txt) {
  const f = $("#f-user"); if (!f) return; const acc = auth.account();
  const who = S.demo ? "Modo demostración" : acc ? esc(acc.name || acc.user || "Cuenta de Microsoft") + (acc.user && acc.name ? ` <span class="lg">(${esc(acc.user)})</span>` : "") : "Sin sesión iniciada";
  const ses = S.demo ? "" : !acc ? "" : auth.signedIn() || testToken() ? "Sesión iniciada" : "Sesión caducada";
  const det = S.demo ? "Datos de ejemplo, sin sincronizar" : `${ses ? `${ses} · ` : ""}${esc(txt)}`;
  f.innerHTML = `<i class="${cls}"></i><b>${who}</b><span class="fu-x"> · ${det}</span>`; f.title = (S.sync.error || det).replace(/<[^>]*>/g, "");
  const v = $("#f-ver"); if (v) { v.textContent = "v" + CONFIG.VERSION; v.setAttribute("aria-label", "Versión " + CONFIG.VERSION + ": historial de versiones"); }
}
// El reloj cambia el dato de su nodo de texto (mutación characterData): así no despierta cada segundo a los observadores
// de childList (accesibilidad y gráficos), y no trabaja con la aplicación en segundo plano.
function tick() { const el = $("#f-clock"); if (!el || document.hidden) return; const d = new Date();
  // Bajo el logotipo: en el móvil día/mes y hora (sin segundos); en pantallas medias, fecha corta; en el ordenador, fecha larga
  const w = innerWidth, hora = d.toLocaleTimeString("es-ES", w < 700 ? { hour: "2-digit", minute: "2-digit" } : undefined);
  const txt = w < 700 ? `${d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" })} · ${hora}` : `${d.toLocaleDateString("es-ES", w < 1200 ? { day: "2-digit", month: "2-digit", year: "numeric" } : { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · ${hora}`, tn = el.firstChild;
  if (tn && tn.nodeType === 3 && !tn.nextSibling) { if (tn.data !== txt) tn.data = txt; } else el.textContent = txt; }
setInterval(tick, 1000); tick();
let anclaHecha = "";
// Pantalla pintada la última vez («entrada/pestaña», o la ruta si no es una entrada) y si el pintado en curso es un repintado de esa misma
let pantallaPintada = null, repintado = false, tipoNav = "";
// Tipo de la última navegación (API Navigation, solo Chromium): en «Atrás» y «Adelante» el navegador restaura él la posición
window.navigation?.addEventListener?.("navigate", (e) => { tipoNav = e.navigationType || ""; });
// Baja a una sección de una pestaña larga y la deja justo bajo la cabecera de la aplicación
function bajarA(el) { if (el.tagName === "DETAILS") el.open = true; const alto = document.querySelector("header.top")?.offsetHeight || 0; window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - alto - 8); }
// Índice «En esta página»: el clic baja a la sección sin volver a pintar la pestaña (también si se pulsa dos veces el mismo
// enlace tras subir a mano, cuando no habría «hashchange»); la dirección se actualiza con el ancla (replaceState) para la continuidad.
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("#view .sec-idx a[href^='#/']"); if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute("href"), el = document.getElementById("sec-" + href.split("/").pop()); if (!el) return;
  e.preventDefault(); if (location.hash !== href) history.replaceState(null, "", href); anclaHecha = href; continuidad.marcar(); bajarA(el);
});
// Carril de pestañas: la pestaña activa siempre a la vista (desplazamiento horizontal del carril, sin mover la página).
// En Chromium ya lo hace scroll-initial-target (styles.css); Safari y Firefox lo necesitan aquí.
function centrarPestana(c) { const a = c?.querySelector("a.on"); if (!a || c.scrollWidth <= c.clientWidth + 1) return;
  const cr = c.getBoundingClientRect(), ar = a.getBoundingClientRect(); c.scrollLeft += ar.left + ar.width / 2 - (cr.left + cr.width / 2); }
function selectorFoco(v) {
  const a = document.activeElement; if (!a || a === v || !v.contains(a) || !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(a.tagName)) return null;
  if (a.id) return "#" + CSS.escape(a.id);
  const f = a.form || a.closest("form"); if (f?.id && a.name) return `#${CSS.escape(f.id)} [name="${CSS.escape(a.name)}"]${a.type === "checkbox" || a.type === "radio" ? `[value="${CSS.escape(a.value)}"]` : ""}`;
  return null;
}
function render() {
  const { r, a, b } = route(); const R = r === "editar" ? "anotar" : r;
  const ent = ENTRADA[r], tab = pestanaDe(r, a);
  $$("#nav > a, #bottom a").forEach((x) => { const on = x.dataset.k === R; x.classList.toggle("on", on); on ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"); });
  $("#more")?.setAttribute("aria-expanded", document.body.classList.contains("navopen"));
  $$("#nav .subnav").forEach((x) => x.classList.toggle("open", x.dataset.k === R));
  $$("#nav .subnav a").forEach((x) => { const on = x.dataset.s === `${R}/${tab}`; x.classList.toggle("on", on); on ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"); });
  if (!EN_BARRA.has(R) && R !== "anotar") $("#more")?.classList.add("on");
  // Una pantalla, un nombre: el título de la ventana repite pestaña y entrada
  document.title = ent ? `${ent.tabs.find(([k]) => k === tab)[1]} · ${ent.t} · Centro Financiero` : R === "menu" ? "Menú principal · Centro Financiero" : "Centro Financiero";
  fijarEntrada(ent ? { k: r, titulo: ent.t, tab, tabs: ent.tabs, seccion: false } : null);
  paintSync();
  document.body.classList.toggle("menu-on", R === "menu" && !!S.cat && !S.cat.vacio);
  document.body.classList.toggle("info-on", R === "info");
  const v = view();
  // Posición y foco: un repintado de la misma pantalla (datos nuevos, «Sincronizar ahora», cambio de estado…) conserva la posición;
  // al ir a otra pantalla se empieza arriba (salvo ancla, que baja a su sección, y salvo «Atrás»/«Adelante», que restaura el navegador),
  // y si el foco estaba en la pantalla anterior (p. ej., se cambió de pestaña con el teclado) pasa a la pestaña activa o al h1.
  // Cada cuenta de Movimientos › Mis bancos es una pantalla: el tercer segmento es su identificador, no un ancla
  const deCuenta = r === "movimientos" && tab === "bancos" && !!b, pantalla = deCuenta ? `${r}/${tab}/${b}` : ent ? `${r}/${tab}` : R, y0 = window.scrollY, h0 = location.hash;
  repintado = pantalla === pantallaPintada;
  const focoEnVista = !repintado && v.contains(document.activeElement) && document.activeElement !== v;
  // S-6 (2.29.0 r1): al repintar la misma pantalla (p. ej., tras guardar un campo al salir con Tab), el foco vuelve al campo en el que
  // estaba el usuario, identificado por su id o por el formulario y el nombre
  const focoAntes = repintado ? selectorFoco(v) : null;
  if (!repintado && pantallaPintada != null && (!b || deCuenta) && tipoNav !== "traverse") window.scrollTo(0, 0);
  pantallaPintada = pantalla; tipoNav = ""; fijarPantalla(pantalla);
  pintarAvisoSeguro();
  if (R === "info") { renderInfo(v, a); scrollTo(0, 0); return; }
  if (S.fallo && r !== "ajustes") return renderSeguro(v);
  if (!S.cat || S.cat.vacio) { if (r !== "ajustes") return renderWelcome(v);
    // tras «Empezar desde cero» (ya hay clasificaciones) se deja entrar en Mis cuentas, Conceptos y Clasificaciones para darlos de alta
    if (["cuentas", "conceptos", "clasificaciones"].includes(tab) && !S.recs.some((x) => x.tipo === "clasif" && !x.anulado)) return renderWelcome(v); }
  let hecho;
  try {
    hecho = ent ? pintarEntrada(v, r, tab, b) : ({ menu: () => renderMenu(v), anotar: () => renderForm(v, null, a), editar: () => renderForm(v, a) }[r] || (() => { fijarEntrada({ k: "inicio", titulo: "Inicio", tab: "resumen", tabs: ENTRADA.inicio.tabs, seccion: false }); renderHome(v); }))();
  } catch (e) { console.error(e); v.innerHTML = card("Se ha producido un error", `<p>${esc(e.message)}</p><pre class="hint">${esc(e.stack || "")}</pre>`); }
  if (focoAntes) { const vuelve = () => { const a = document.activeElement; if (a && a !== document.body && v.contains(a)) return; const el = v.querySelector(focoAntes); if (el && !el.disabled) el.focus({ preventScroll: true }); };
    vuelve(); if (hecho && typeof hecho.then === "function") Promise.resolve(hecho).catch(() => {}).then(vuelve); }
  if (focoEnVista) { const t = v.querySelector("[data-foco]") || v.querySelector(":scope > .tabs a.on"), h1 = v.querySelector("h1");
    if (t) t.focus({ preventScroll: true }); else if (h1) { if (!h1.hasAttribute("tabindex")) h1.tabIndex = -1; h1.focus({ preventScroll: true }); } }
  // Repintado con partes asíncronas (pestañas compuestas): al terminar se vuelve a la posición de partida si algo la ha movido
  if (repintado && hecho && typeof hecho.then === "function") Promise.resolve(hecho).catch(() => {}).then(() => { if (location.hash === h0 && Math.abs(window.scrollY - y0) > 1) window.scrollTo(0, y0); });
  // Ancla (tercer segmento: …/pagos/periodicos): se baja a esa sección una vez por dirección, cuando la pestaña ya está pintada
  if (b && !deCuenta && anclaHecha !== location.hash) { const h = location.hash; Promise.resolve(hecho).catch(() => {}).then(() => { if (location.hash !== h) return; const el = document.getElementById("sec-" + b); if (!el) return;
    anclaHecha = h; bajarA(el); }); }
  else if (!b) anclaHecha = "";
  // la campana se calcula después de pintar, para no retrasar la pantalla
  setTimeout(() => { try { actualizarCampana(); } catch (e) { console.error(e); } }, 0);
}
// Pestaña que reúne varias pantallas: la cabecera de la entrada y, debajo, una sección por pantalla (id «sec-…», que sirve de ancla);
// cada pantalla pinta su título como h2 de su sección. Devuelve una promesa que se cumple cuando todas están pintadas.
// Debajo del carril va un índice de la pestaña (maquetación 2.27.0): enlaces a las anclas de cada sección con la dirección de siempre
// (…/pestaña/ancla), que el enrutado ya sabe bajar; es solo marcado, sin lógica nueva.
const NOMBRE_SEC = { saldo: "Previsión de saldo", periodicos: "Recibos y pagos periódicos", suscripciones: "Mis suscripciones", metas: "Metas de ahorro", plan: "Plan de ahorro", sincronizacion: "Sincronización", diario: "Diario del sistema" };
function compuesta(v, partes) {
  const e = entradaActual(), idx = partes.length > 1 && e ? `<nav class="sec-idx" aria-label="Secciones de ${esc(e.tabs.find(([k]) => k === e.tab)?.[1] || e.titulo)}"><span class="sec-idx-t" aria-hidden="true">En esta página</span>${partes.map(([id], i) => `<a href="#/${e.k}/${e.tab}/${id}"><i aria-hidden="true">${i + 1}</i>${esc(NOMBRE_SEC[id] || id)}</a>`).join("")}</nav>` : "";
  // En un repintado de la misma pestaña cada sección nueva reserva la altura que tenía hasta que termina de pintarse: si una sección
  // asíncrona (Sincronización) quedara vacía un momento, el anclaje de desplazamiento del navegador movería la página (Q-01 de la 2.27.0)
  const alto = Object.create(null); if (repintado) for (const [id] of partes) { const x = v.querySelector(":scope > #sec-" + id); if (x) alto[id] = x.offsetHeight; }
  v.innerHTML = cabEntrada() + idx + partes.map(([id]) => `<section id="sec-${id}" class="seccion"></section>`).join("");
  entradaActual().seccion = true;
  return Promise.all(partes.map(([id, fn]) => { const el = v.querySelector("#sec-" + id); if (alto[id]) el.style.minHeight = alto[id] + "px";
    const libera = () => { el.style.minHeight = ""; };
    try { return Promise.resolve(fn(el)).catch((e) => console.error(e)).finally(libera); } catch (e) { console.error(e); libera(); } }));
}
function pintarEntrada(v, r, tab, b) {
  const P = {
    inicio: { resumen: () => renderHome(v), avisos: () => renderAvisos(v) },
    movimientos: { registro: () => renderMovs(v), bancos: () => renderBancos(v, b), mes: () => renderMes(v), importar: () => renderImportar(v) },
    analisis: { general: () => renderAnalisis(v, "general"), bancos: () => renderAnalisis(v, "bancos"), patrimonio: () => renderAnalisis(v, "patrimonio"), salud: () => renderIndicadores(v) },
    planificar: { pagos: () => compuesta(v, [["saldo", (el) => renderPrevision(el, "saldo")], ["periodicos", (el) => renderPrevision(el, "periodicos")], ["suscripciones", (el) => renderDatos(el, "suscripciones")]]),
      presupuesto: () => renderPresupuesto(v), ahorro: () => compuesta(v, [["metas", (el) => renderMetas(el)], ["plan", (el) => renderAhorro(el)]]), vivienda: () => renderHipotecas(v), prestamos: () => renderPrestamos(v), salario: () => renderSalario(v) },
    inversion: { cartera: () => renderInv(v), activos: () => renderDatos(v, "activos"), renta: () => renderRenta(v) },
    ajustes: { general: () => renderAjustes(v, "general"), cuentas: () => renderDatos(v, "cuentas", b), conceptos: () => renderDatos(v, "conceptos", b), clasificaciones: () => renderDatos(v, "clasificaciones", b),
      sincronizacion: () => compuesta(v, [["sincronizacion", (el) => renderAjustes(el, "sincronizacion")], ["diario", (el) => renderDiario(el)]]), ayuda: () => renderAjustes(v, "ayuda") },
  };
  return P[r][tab]();
}

// ------------------------------------------------------------------ bienvenida, demostración e importación
function renderWelcome(v) {
  const signed = auth.signedIn() || testToken();
  v.innerHTML = `<div class="welcome">${card("Bienvenido al Centro Financiero", `
    <p>Aplicación gratuita para llevar sus finanzas personales en el móvil y en el ordenador, con los datos guardados en su propio OneDrive y disponibles sin conexión:</p>
    <ul class="wl"><li>Registro de gastos, ingresos, traspasos e inversiones, con adjuntos.</li><li>Análisis por categorías, cuentas y patrimonio, presupuesto e indicadores de salud financiera.</li>
      <li>Tendencia del patrimonio, plan de ahorro y simulador de hipotecas con datos oficiales.</li><li>Informes en PDF.</li></ul>
    <p class="legales"><a href="#/info/sobre">Más información</a> · <a href="privacidad.html">Política de privacidad</a> · <a href="condiciones.html">Condiciones del servicio</a></p>
    ${!S.demo && auth.configured() && !signed ? `<div class="btns"><button class="pri" id="w-login">Conectar con OneDrive</button></div>
      <p class="hint">Inicie sesión con su cuenta de Microsoft. Si ya usa la aplicación en otro dispositivo, al conectar se descargarán sus datos. ¿Usa Gmail y no tiene cuenta de Microsoft? Puede <a href="https://signup.live.com/" target="_blank" rel="noopener">crearla gratis con su misma dirección de Gmail</a> (incluye OneDrive) o desde la propia pantalla de inicio de sesión, en «Crear una».</p><hr>` : ""}
    ${signed ? `<p class="banner">Sesión de Microsoft iniciada. ${S.sync.state === "syncing" ? "Comprobando si hay datos en su OneDrive…" : S.sync.state === "ok" ? "Su OneDrive no tiene datos todavía: elija cómo empezar." : S.sync.state === "error" ? "No se ha podido leer su OneDrive: " + esc(S.sync.error || "") : "Aún no hay bases de datos: elija cómo empezar."}</p>` : ""}
    <h3>Empezar</h3>
    <div class="btns"><label class="btn" for="w-file">Importar mi libro de Excel…</label><input type="file" id="w-file" accept=".xlsx" hidden><button id="w-empty">Empezar desde cero</button><button id="w-demo">Probar con datos de ejemplo</button></div>
    <label class="chk"><input type="checkbox" id="w-h" checked> Al importar el Excel, traer también el histórico de movimientos</label>`)}</div>`;
  $("#w-login")?.addEventListener("click", () => auth.login());
  $("#w-demo").addEventListener("click", startDemo);
  $("#w-file").onchange = (e) => e.target.files[0] && importExcel(e.target.files[0], $("#w-h").checked);
  $("#w-empty").onclick = async () => { const recs = (await defaultRecords((await store.getMeta("device")) || "")).filter((r) => !S.recs.some((x) => x.id === r.id)); await save(recs); location.hash = "#/ajustes/cuentas"; toast("Bases de datos creadas. Empiece por dar de alta sus cuentas."); };
}
// Los datos de ejemplo se desplazan meses enteros para que su último movimiento caiga lo más cerca posible de hoy (sin pasarse):
// así la previsión, los pagos periódicos, los avisos y la vista del mes muestran algo, sea cual sea la fecha.
function actualizarDemo(recs) {
  const ult = recs.filter((r) => r.tipo === "registro" && r.fecha).map((r) => r.fecha).sort().pop(); if (!ult) return recs;
  const hoy = new Date(), [uy, um, ud] = ult.split("-").map(Number);
  let k = (hoy.getFullYear() - uy) * 12 + (hoy.getMonth() + 1 - um); if (ud > hoy.getDate()) k--; if (k <= 0) return recs;
  const mueve = (f) => { if (typeof f !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return f; const [y, m, d] = f.split("-").map(Number); const t = new Date(y, m - 1 + k, 1), ult = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, ult)).padStart(2, "0")}`; };
  return recs.map((r) => (["registro", "operacion", "valoracion", "suscripcion"].includes(r.tipo) ? { ...r, fecha: mueve(r.fecha), alta: mueve(r.alta), baja: mueve(r.baja), ...(Array.isArray(r.precios) ? { precios: r.precios.map((p) => ({ ...p, desde: mueve(p.desde) })) } : {}) } : r));
}
async function startDemo() {
  view().innerHTML = card("", `<p>Cargando el libro de ejemplo…</p>`);
  const t = await readTables(await (await fetch("demo/demo.xlsx")).arrayBuffer(), IMPORT_TABLES);
  await store.clearAll(); await store.setMeta("demo", true); await store.setMeta("device", "Este dispositivo");
  await store.putMany(actualizarDemo(await recordsFromExcel(t, "ejemplo"))); await reload(); location.hash = "#/inicio"; render(); toast("Datos de ejemplo cargados");
}
async function importExcel(file, historico) {
  try {
    toast("Leyendo el libro…");
    const t = await readTables(await file.arrayBuffer(), IMPORT_TABLES);
    if (!t.tblConceptos && !t.tblCuentas) throw new Error("El archivo no parece un Centro de Control Financiero (no tiene las tablas tblCuentas ni tblConceptos).");
    const recs = (await recordsFromExcel(t, (await store.getMeta("device")) || "importación", { historico })).map((r) => { const o = { ...r }; for (const k of ["nombre", "cuenta", "concepto", "activo", "categoria"]) if (typeof o[k] === "string") o[k] = sinNumeros(o[k], true); return o; });
    const live = S.recs.filter((r) => !r.anulado), have = new Set(S.recs.map((r) => r.id));
    const nameKey = (r) => `${r.tipo}|${r.lista || ""}|${(r.nombre || "").toLowerCase()}`; const names = new Set(live.filter((r) => r.nombre).map(nameKey));
    const nuevos = recs.filter((r) => !have.has(r.id) && !(r.nombre && names.has(nameKey(r))));
    const cnt = (tp) => nuevos.filter((r) => r.tipo === tp).length;
    if (!nuevos.length) { toast("No hay nada nuevo que importar: todo ya estaba."); logEvent("excel", { archivo: file.name, tam: file.size, modificado: file.lastModified ? new Date(file.lastModified).toISOString() : null, resumen: `Sin cambios: los ${recs.length} elementos del libro ya estaban`, nuevos: 0 }); return; }
    if (!confirm(`Se importarán:\n· ${cnt("cuenta")} cuentas, ${cnt("concepto")} conceptos, ${cnt("clasif")} clasificaciones, ${cnt("suscripcion")} suscripciones y ${cnt("activo")} activos\n· ${cnt("registro")} movimientos, ${cnt("operacion")} operaciones y ${cnt("valoracion")} valoraciones\n\n${recs.length - nuevos.length} elementos ya existían y no se tocan. ¿Continuar?`)) return;
    const resumen = `${cnt("cuenta")} cuentas, ${cnt("concepto")} conceptos, ${cnt("clasif")} clasificaciones, ${cnt("suscripcion")} suscripciones, ${cnt("activo")} activos, ${cnt("registro")} movimientos, ${cnt("operacion")} operaciones y ${cnt("valoracion")} valoraciones nuevas; ${recs.length - nuevos.length} ya existían`;
    await save(nuevos, { log: false }); logEvent("excel", { archivo: file.name, tam: file.size, modificado: file.lastModified ? new Date(file.lastModified).toISOString() : null, resumen, nuevos: nuevos.length });
    logEvent("importacion", { accion: "Importación desde Excel", desc: `${file.name}: ${resumen}` }); location.hash = "#/inicio"; toast(`${nuevos.length} elementos importados`);
  } catch (e) { toast("Error al importar: " + e.message); console.error(e); logEvent("excel-error", { archivo: file?.name || "", error: e.message }); }
}

// ------------------------------------------------------------------ accesibilidad con teclado
// Toda fila o tarjeta pulsable (.item, cabeceras de grupo, mosaicos) se puede alcanzar con el tabulador y abrir con Intro o Espacio.
const PULSABLE = "li.item, tr.item, tr.grp, .mn-tile:not(a), .adj-th";
const hacerPulsable = (el) => { if (!el.hasAttribute("tabindex")) { el.tabIndex = 0; if (el.tagName === "LI") el.setAttribute("role", "button"); } };
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches(PULSABLE)) hacerPulsable(n); n.querySelectorAll(PULSABLE).forEach(hacerPulsable);
  if (n.matches(".tabs") && n.parentElement?.id === "view") requestAnimationFrame(() => centrarPestana(n)); } })
  .observe(document.body, { childList: true, subtree: true });
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(PULSABLE) && !e.target.closest("input, select, textarea")) { e.preventDefault(); e.target.click(); }
});
// La tecla decimal del teclado numérico escribe una coma, como en Excel: en los campos de importes y, en los de búsqueda, si lo escrito hasta el cursor es solo
// un número. Con Bloq Num quitado es «Supr» y no se toca. insertText conserva la selección y «Deshacer», y dispara «input»
document.addEventListener("keydown", (e) => {
  if (e.code !== "NumpadDecimal" || e.key === "Delete" || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
  const c = e.target; if (c?.tagName !== "INPUT" || c.readOnly || c.disabled) return;
  const a = c.selectionStart, b = c.selectionEnd; if (a == null) return;
  const busca = c.type === "search" || c.id === "mn-q"; if (c.inputMode !== "decimal" && !(busca && /^\s*[-+−]?\d[\d.,]*$/.test(c.value.slice(0, a)))) return;
  e.preventDefault(); if ((c.value.slice(0, a) + c.value.slice(b)).includes(",")) return;
  if (!document.execCommand("insertText", false, ",")) { c.setRangeText(",", a, b, "end"); c.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: "," })); }
});
// ------------------------------------------------------------------ continuidad en segundo plano
// Una aplicación web no puede impedir que el sistema la cierre cuando está en segundo plano (lo decide el móvil o el
// navegador para ahorrar memoria y batería). Lo que sí hace es no perder nada: al pasar a segundo plano guarda la
// pantalla y la posición, y si al volver la página se ha recargado, las restaura sin la animación de bienvenida.
const continuidad = { MAX: 30 * 60000,
  leer() { try { const at = +localStorage.getItem("cf-activo") || 0; return { reciente: Date.now() - at < this.MAX, ruta: localStorage.getItem("cf-ruta") || "", scroll: +localStorage.getItem("cf-scroll") || 0 }; } catch { return {}; } },
  parado: false,
  marcar() { if (this.parado) return; try { localStorage.setItem("cf-activo", String(Date.now())); localStorage.setItem("cf-ruta", location.hash || ""); localStorage.setItem("cf-scroll", String(Math.round(window.scrollY))); } catch {} },
  vigilar() { const m = () => this.marcar(); document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && m()); window.addEventListener("pagehide", m);
    window.addEventListener("hashchange", m); setInterval(() => document.visibilityState === "visible" && m(), 15000); m(); } };
// ------------------------------------------------------------------ errores no capturados
// Un fallo que nadie captura (p. ej., IndexedDB rechaza una escritura) se avisa y se anota en el diario, en lugar de perderse.
window.addEventListener("unhandledrejection", (ev) => { const e = ev.reason; if (e?.avisado) { ev.preventDefault(); return; } if (e?.cancelled) return;
  const msg = String(e?.message || e || "error desconocido").slice(0, 300); toast("Se ha producido un error: " + msg); try { logEvent("error", { error: msg }); } catch {} });
// ------------------------------------------------------------------ cambio de cuenta (S2-01 y S2-02)
// Al entrar otra cuenta se borran los datos locales de la anterior (siguen en su nube), conservando el token nuevo, y se avisa
// a las demás pestañas para que se recarguen y no sigan guardando ni subiendo con la cuenta anterior.
const canal = "BroadcastChannel" in window ? new BroadcastChannel("cf-sesion") : null;
canal && (canal.onmessage = (e) => { if (e.data?.tipo === "cuenta" && e.data.owner !== S.owner) location.reload(); });
async function cambiarDeCuenta(tokNuevo) { const t = tokNuevo || (await store.getMeta("token")); await store.clearAll(); if (t) await auth.setToken(t); }
// Ha entrado otra cuenta y hay cambios de la anterior sin enviar: por defecto no se pierde nada
function preguntarCambioCuenta({ anterior, nuevo, pend, me }) {
  const a = esc(anterior?.user || "la cuenta anterior"), n = esc(nuevo?.account?.user || "otra cuenta");
  modal("Ha entrado con otra cuenta", `<p>Ha entrado con <b>${n}</b>, pero en este dispositivo hay <b>${pend === 1 ? "1 cambio sin enviar" : `${pend} cambios sin enviar`}</b> de <b>${a}</b>, que todavía no ${pend === 1 ? "está" : "están"} en ningún OneDrive.</p>
    <p class="hint">Mientras no elija, no se borra nada y se sigue trabajando con ${a} (sin sincronizar).</p>
    <div class="btns"><button id="cc-copia">Descargar copia de seguridad</button><button class="pri" id="cc-ant">Volver a entrar con ${a}</button></div>
    <hr><p class="hint">Si descarta, ${pend === 1 ? "el cambio pendiente se borrará" : `los ${pend} cambios pendientes se borrarán`} de este dispositivo y se cargarán los datos de ${n}. Descargue antes la copia si ${pend === 1 ? "lo" : "los"} quiere conservar.</p>
    <div class="btns"><button class="danger" id="cc-desc">Descartar los cambios y continuar con ${n}</button></div>`,
  { onMount: (d) => {
    d.querySelector("#cc-copia").onclick = exportarTodo;
    d.querySelector("#cc-ant").onclick = () => { closeModal(); auth.login(anterior?.user || "", [], { silencioso: !!anterior?.user }); };
    d.querySelector("#cc-desc").onclick = async () => { closeModal(); await cambiarDeCuenta(nuevo); await store.setMeta("owner", me); canal?.postMessage({ tipo: "cuenta", owner: me });
      logEvent("actividad", { accion: "Cambio de cuenta", desc: `${pend} ${plural(pend, "cambio pendiente", "cambios pendientes")} de la cuenta anterior ${plural(pend, "descartado", "descartados")}` }); location.reload(); };
  } });
}
// ------------------------------------------------------------------ arranque
(async function boot() {
  shell(); iniciarTirar();
  let loggedIn = null;
  const vueltaMs = /[?&](code|error)=/.test(location.search);   // esta carga es la vuelta de Microsoft: nunca se reintenta sola
  let autoFallido = false, cambio = null;
  try { await auth.load(); const anterior = auth.account(); const t = await auth.handleRedirect();
    // El intento silencioso no ha podido: si lo pidió el usuario, se repite una vez con la selección de cuenta; si fue automático, queda el aviso
    if (t && "repetir" in t) { if (t.repetir) { await auth.login(t.hint, t.extra, { seleccionar: true }); return; } autoFallido = true; }
    else if (t) { loggedIn = t.account?.user || "";
      // Si entra otra cuenta en este navegador, se borran los datos locales de la anterior (siguen a salvo en su nube)
      const owner = await store.getMeta("owner"), me = t.account?.id || loggedIn;
      // Con cambios sin enviar de la cuenta anterior no se borra nada (S2-01): la pestaña sigue con la cuenta anterior (sesión
      // caducada, sin subir nada) y se pregunta qué hacer en una ventana de la aplicación. El token nuevo solo queda en memoria.
      const pend = owner && owner !== me ? (await store.outbox()).filter((o) => !String(o.id).startsWith("log-")).length : 0;
      if (pend) { cambio = { anterior, nuevo: await store.getMeta("token"), pend, me }; await auth.setToken({ access_token: null, refresh_token: null, exp: 0, account: anterior }); loggedIn = null; }
      else { if (owner && owner !== me) { await cambiarDeCuenta(); canal?.postMessage({ tipo: "cuenta", owner: me }); toast("Se ha cambiado de cuenta: se han cargado los datos de la nueva cuenta."); }
      await store.setMeta("owner", me); if (!(await store.getMeta("device"))) await store.setMeta("device", /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Móvil" : "Ordenador"); } } }
  catch (e) { toast("Inicio de sesión: " + String(e.message).slice(0, 300)); }
  S.owner = (await store.getMeta("owner")) || null;   // cuenta con la que trabaja esta pestaña (S2-02)
  await store.delMeta("catalog"); await store.delMeta("excel");
  // Al abrir la aplicación (o al volver de iniciar sesión) sin una sección concreta, se entra por el menú
  // Continuidad: si el sistema cerró la aplicación en segundo plano hace poco (menos de 30 minutos), se vuelve a la
  // misma pantalla y posición en lugar de empezar de cero; si no, se entra por el menú (o por Inicio, según Ajustes).
  const C = continuidad.leer(), sinRuta = !location.hash || location.hash === "#" || location.hash === "#/";
  if (sinRuta && C.reciente && C.ruta && !/^#\/(editar|anotar)/.test(C.ruta)) history.replaceState(null, "", C.ruta);
  else if (sinRuta && (await store.getMeta("abrirMenu")) !== false) history.replaceState(null, "", "#/menu");
  // Pase lo que pase al leer los datos, la bienvenida animada se cierra y se muestra algo (en el peor caso, el modo seguro)
  try { await cargarCache(); } catch {}   // IPC por provincia guardado en este dispositivo (js/ipc.js)
  try { await reload(); } catch (e) { console.error(e); S.fallo = e; if (!S.cat) try { const r0 = construir([]); S.cat = r0.cat; S.E = r0.E; } catch {} }
  try { render(); } catch (e) { console.error(e); } window.cfSplash?.fin();
  if (cambio) preguntarCambioCuenta(cambio);
  if (sinRuta && C.reciente && C.scroll) requestAnimationFrame(() => window.scrollTo(0, C.scroll));
  // Una anotación que se estaba escribiendo cuando se cerró la aplicación se vuelve a abrir con lo escrito
  // (si hay también uno de una cuenta de Mis bancos, el más reciente)
  const Bg = leerBorrador(), Bc = leerBorrador(true), Bo = Bc && (!Bg?.modal || Bc.at > Bg.at) ? Bc : Bg, oB = { cuenta: Bo?.cuenta || "" };
  if (!S.fallo && Bo?.modal && Date.now() - Bo.at < continuidad.MAX && S.cat && !S.cat.vacio) { if (oB.cuenta && !S.cat.cuentas.some((c) => c.id === oB.cuenta && (Bo.id || c.estado === "Activa"))) { borrarBorrador(true); toast("Se ha descartado lo que estaba escribiendo: esa cuenta ya no admite anotaciones."); } else (Bo.id ? editar(Bo.id, oB) : anotar(Bo.tab, oB)); }
  continuidad.vigilar();
  await initLog(persistLog); if (loggedIn != null) logEvent("login", { cuenta: loggedIn });
  import("./importacion.js").then((m) => m.migrarCuentas()).catch(() => {});   // números de cuenta de las primeras 2.31.0 → comprobación (S3-09)
  if (!S.demo && auth.configured() && auth.signedIn() && !auth.account()?.name)   // nombre de la cuenta para el pie y Ajustes
    nube.me().then((me) => auth.setAccount({ name: me.displayName, user: me.userPrincipalName || auth.account()?.user })).then(paintSync).catch(() => {});
  if (!S.demo && auth.configured() && (auth.signedIn() || testToken() || auth.caducada())) {
    if (S.cat?.vacio && !auth.caducada()) view().innerHTML = card("", `<p>Conectando con ${auth.nube()} y descargando sus datos…</p>`);
    const r = await syncNow(); await reload(); render(); if (r?.ok) afterSync({ ok: true });
    if (!r.ok && S.cat?.vacio && r.state !== "signedout") view().innerHTML = card("No se pudo conectar", `<p>${esc(r.error || r.state)}</p><div class="btns"><button class="pri" id="reintentar">Reintentar</button></div>`), $("#reintentar") && ($("#reintentar").onclick = () => location.reload());
    // Sesión caducada al abrir: un único intento automático y silencioso (prompt=none) por apertura, nunca en la vuelta de
    // Microsoft ni más de uno cada 15 minutos (sin bucles), y solo con conexión. Si Microsoft no devuelve la sesión sin pedir
    // nada, se queda el aviso «Volver a conectar»; nunca se abre sola la pantalla de inicio de sesión.
    let ultimo = 0; try { ultimo = +localStorage.getItem("cf-recon-auto") || 0; } catch {}
    // S2-05: además, solo si hubo una sesión válida en los últimos 14 días (pasado ese tiempo lo normal es que Microsoft tampoco
    // tenga la sesión abierta y el viaje sería en balde), con la aplicación a la vista y tras comprobar en 3 s que Microsoft
    // responde (un portal cautivo o una red sin salida dejarían al usuario en una página de error en lugar de sus datos).
    const sesionOk = +(await store.getMeta("sesionOk")) || 0, reciente = !sesionOk || Date.now() - sesionOk < 14 * 864e5;
    if (auth.caducada() && !vueltaMs && !autoFallido && navigator.onLine && reciente && auth.account()?.user && Date.now() - ultimo > 15 * 60000 && document.visibilityState === "visible") {
      const vivo = await Promise.race([fetch(`${CONFIG.AUTHORITY}/v2.0/.well-known/openid-configuration`, { cache: "no-store", credentials: "omit" }).then((r) => r.ok).catch(() => false), new Promise((ok) => setTimeout(() => ok(false), 3000))]);
      if (vivo && document.visibilityState === "visible") { const b = document.getElementById("cf-sesion"); if (b) b.innerHTML = "<strong>Reconectando con Microsoft…</strong>";
        await new Promise((ok) => setTimeout(ok, 400)); reconectar({ auto: true }); return; } }
  }
  // Si se acaba de conceder el permiso de correo, se completa el envío que lo pidió
  const cp = await store.getMeta("correoPendiente");
  if (cp) { await store.delMeta("correoPendiente"); if (loggedIn != null && Date.now() - cp.at < 15 * 60000 && S.cat && !S.cat.vacio) enviarCorreo(cp); }
  setInterval(() => { if (document.visibilityState === "visible") syncNow().then(afterSync); }, 120000);
  // Al volver a primer plano: si la vuelta de Microsoft se completó en otra pestaña o ventana, se recoge la sesión nueva
  document.addEventListener("visibilitychange", async () => { if (document.visibilityState !== "visible") return;
    if (!S.demo && auth.caducada()) { const antes = auth.account()?.id; if (await auth.recargar()) {
      // la sesión nueva es de otra cuenta (se entró con otra en otra pestaña): se recarga en vez de adoptarla (S2-02)
      if (auth.account()?.id !== antes || ((await store.getMeta("owner")) || null) !== S.owner) { location.reload(); return; }
      S.sync = { state: "idle" }; paintSync(); scheduleSync(100); return; } }
    scheduleSync(300); });
  if ("serviceWorker" in navigator && !testToken() && (location.protocol === "https:" || location.hostname === "localhost")) {
    // Versión nueva: si la página acaba de abrirse se recarga sola; si ya se está usando, se avisa para no perder lo que se esté haciendo
    const habia = !!navigator.serviceWorker.controller, t0 = Date.now(); let recargada = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!habia || recargada) return; S.versionNueva = true;   // «deslizar para actualizar» recarga entonces
      if (Date.now() - t0 < 8000) { recargada = true; location.reload(); return; }
      const b = document.createElement("div"); b.className = "banner"; b.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:120px;z-index:60;box-shadow:0 8px 24px rgba(0,0,0,.2)";
      b.innerHTML = 'Hay una versión nueva de la aplicación. <button class="pri" style="margin-left:8px;padding:6px 12px">Actualizar ahora</button>'; b.querySelector("button").onclick = () => location.reload(); document.body.appendChild(b); });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => { if (!reg) return; reg.update().catch(() => {}); document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update().catch(() => {})); })
      .catch((e) => console.warn("Service worker no registrado:", e));   // sin service worker la aplicación funciona igual (solo no abre sin conexión)
  }
})();
