import { CONFIG } from "./config.js";
import { $, $$, esc, uid, testToken } from "./util.js";
import { store } from "./store.js";
import { auth } from "./auth.js";
import { readTables } from "./xlsx.js";
import { syncNow, onSync } from "./sync.js";
import { cerrados, fechaDe } from "./archivo.js";
import { nube } from "./nube.js";
import { S, ctx } from "./ctx.js";
import { buildCatalog, recordsFromExcel, defaultRecords, cascadeRename, IMPORT_TABLES } from "./db.js";
import { engine } from "./engine.js";
import { card, toast, modal } from "./ui.js";
import { renderHome } from "./views/home.js";
import { renderForm, leerBorrador } from "./views/anotar.js";
import { renderMovs } from "./views/movimientos.js";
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
import { renderAhorro } from "./views/ahorro.js";
import { renderInfo } from "./views/info.js";
import { renderMenu } from "./views/menu.js";
import { renderIndicadores } from "./views/indicadores.js";
import { renderDatos } from "./views/basedatos.js";
import { renderAjustes } from "./views/ajustes.js";
import { renderDiario } from "./views/diario.js";
import { initLog, logEvent } from "./log.js";
import { economicReport, journalReport } from "./report.js";
import { enviarInforme } from "./correo.js";
import { eur, round2, stamp } from "./util.js";

const view = () => $("#view");
// ------------------------------------------------------------------ datos
async function reload() {
  S.recs = await store.all(); S.pending = new Set((await store.outbox()).map((o) => o.id)); S.demo = !!(await store.getMeta("demo"));
  S.cat = buildCatalog(S.recs); S.E = engine(S.recs, S.cat); S.kpiCache.clear();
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
async function save(recs, { log = true } = {}) {
  const now = new Date().toISOString(), dev = (await store.getMeta("device")) || "dispositivo";
  recs = [].concat(recs).map((r) => ({ ...r, mod: now, dev, creado: r.creado || now }));
  if (log) activity(recs);
  await store.putMany(recs); if (!S.demo) await store.queue(recs.map((r) => r.id));
  const cerr = cerrados(S.recs), ys = [...new Set(recs.map((r) => r.tipo !== "cierre" && fechaDe(r)).filter(Boolean).map((f) => Number(f.slice(0, 4))).filter((y) => cerr.has(y)))];
  if (ys.length) toast(`El ejercicio ${ys.join(", ")} está cerrado: el cambio se guarda y se incorporará a su archivo en la próxima compactación.`);
  await reloadLocal(recs); render(); scheduleSync();
}
// Tras guardar, no hace falta releer toda la base de datos del dispositivo: se actualiza la copia en memoria con lo guardado
// (con 80.000 movimientos, releerla costaba más de un segundo en cada anotación)
async function reloadLocal(recs) {
  const idx = new Map(S.recs.map((r, i) => [r.id, i]));
  for (const r of recs) { const i = idx.get(r.id); if (i == null) S.recs.push(r); else S.recs[i] = r; }
  S.pending = new Set((await store.outbox()).map((o) => o.id));
  S.cat = buildCatalog(S.recs); S.E = engine(S.recs, S.cat); S.kpiCache.clear();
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
  const old = S.recs.find((r) => r.id === rec.id); const kind = tipo === "clasif" ? rec.lista : tipo;
  const casc = old && old.nombre && rec.nombre && old.nombre !== rec.nombre ? cascadeRename(S.recs, kind, old.nombre, rec.nombre) : [];
  if (casc.length && !confirm(`Al cambiar el nombre se actualizarán ${casc.length} registros que usan «${old.nombre}». ¿Continuar?`)) return;
  await save([{ ...rec, tipo, anulado: false }, ...casc]);
}
async function saveAjuste(clave, o) { const { id, tipo, creado, mod, dev, ...rest } = o; await save([{ ...rest, id: `aj-${clave}`, tipo: "ajuste", clave, anulado: false, creado: S.recs.find((r) => r.id === `aj-${clave}`)?.creado }]); }
let syncT; function scheduleSync(ms = 800) { clearTimeout(syncT); syncT = setTimeout(() => syncNow().then(afterSync), ms); }
async function afterSync(r) {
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
async function persistLog(rec) { rec = { ...rec, mod: new Date().toISOString() }; await store.put(rec); if (!S.demo) { await store.queue(rec.id); S.pending.add(rec.id); }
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
function anotar(tab = "movimiento") { modal("Nueva anotación", `<div id="fm-c"></div>`, { small: true, onMount: (d) => renderForm(d.querySelector("#fm-c"), null, tab, { modal: true }) }); }
function editar(id) { const r = S.recs.find((x) => x.id === id); if (!r) return toast("La anotación no existe.");
  modal("Editar anotación", `<div id="fm-c"></div>`, { small: true, onMount: (d) => renderForm(d.querySelector("#fm-c"), id, null, { modal: true }) }); }
Object.assign(ctx, { anotar, editar, enviarCorreo, cerrarEjercicio, logout, save, saveItem, saveAjuste, reload: async () => { await reload(); render(); }, render: () => render(), scheduleSync, startDemo, importExcel });

async function logout() {
  const pend = [...S.pending].filter((id) => !id.startsWith("log-")).length;
  if (pend && !confirm(`Hay ${pend} anotaciones sin enviar a OneDrive que se perderán si cierra la sesión ahora. ¿Cerrar igualmente?`)) return;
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
const I = { inicio: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z", anotar: "M12 5v14M5 12h14", movimientos: "M4 6h16M4 12h16M4 18h10", mes: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17h3", importar: "M12 3v12M7 10l5 5 5-5M4 19h16", prevision: "M3 17l5-5 4 3 8-8M15 7h5v5", metas: "M12 2a10 10 0 1 0 10 10M12 6a6 6 0 1 0 6 6M12 10a2 2 0 1 0 2 2M14 10l7-7", renta: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h4", avisos: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0", analisis: "M3 3v18h18M7 15l4-4 3 3 5-6",
  inversion: "M4 19V9m6 10V5m6 14v-7m4 7H2", presupuesto: "M4 4h16v16H4zM4 9h16M9 9v11", ahorro: "M4 6h4v4h4v4h4v4h4M17 4h4v4", hipotecas: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6", menu: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", indicadores: "M12 3a9 9 0 1 0 9 9M12 12l6-6M12 3v3", datos: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  ajustes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 12a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 2h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z", mas: "M5 12h.01M12 12h.01M19 12h.01", diario: "M6 3h12v18H6zM9 7h6M9 11h6M9 15h4" };
const NAV = [["menu", "Menú"], ["inicio", "Inicio"], ["movimientos", "Registro contable"], ["mes", "Vista mensual"], ["importar", "Importar extracto"], ["analisis", "Análisis", [["general", "Análisis general"], ["bancos", "Bancos"], ["patrimonio", "Patrimonio"]]],
  ["inversion", "Inversión"], ["presupuesto", "Presupuesto"], ["ahorro", "Plan de ahorro"], ["metas", "Metas de ahorro"], ["prevision", "Previsión y periódicos", [["saldo", "Previsión de saldo"], ["periodicos", "Pagos periódicos"]]], ["indicadores", "Indicadores"], ["hipotecas", "Gestiones Hipotecarias"], ["renta", "Resumen para la Renta"], ["avisos", "Avisos"], ["datos", "Base de datos", [["cuentas", "Cuentas"], ["conceptos", "Conceptos"], ["clasificaciones", "Clasificaciones"], ["suscripciones", "Suscripciones"], ["activos", "Activos"]]],
  ["diario", "Diario"], ["ajustes", "Ajustes", [["general", "General"], ["sincronizacion", "Sincronización"], ["versiones", "Historial de versiones"]]]];
const icon = (d) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function route() { const h = location.hash.replace(/^#\/?/, "") || "inicio"; const [r, a, ...rest] = h.split("/"); return { r, a: decodeURIComponent(a || ""), b: decodeURIComponent(rest.join("/")) }; }
function shell() {
  $("#nav").innerHTML = NAV.map(([k, t, subs]) => `<a href="#/${k}" data-k="${k}">${icon(I[k])}<span>${t}</span></a>${subs ? `<div class="subnav" data-k="${k}">${subs.map(([s, st]) => `<a href="#/${k}/${s}" data-s="${k}/${s}">${st}</a>`).join("")}</div>` : ""}`).join("");
  $("#bottom").innerHTML = [["inicio", "Inicio"], ["anotar", "Anotar"], ["movimientos", "Registro"], ["analisis", "Análisis"]].map(([k, t]) => `<a href="#/${k}" data-k="${k}">${icon(I[k])}<span>${t}</span></a>`).join("") + `<a href="#" id="more" data-k="mas" role="button" aria-expanded="false" aria-controls="nav">${icon(I.mas)}<span>Más</span></a>`;
  const br = document.querySelector(".brand"); br.style.cursor = "pointer"; br.title = "Menú"; br.onclick = (e) => { if (e.target.closest("a")) return; location.hash = "#/menu"; };
  $("#saltar") && ($("#saltar").onclick = (e) => { e.preventDefault(); $("#view").focus(); });
  $("#more").onclick = (e) => { e.preventDefault(); $("#more").setAttribute("aria-expanded", document.body.classList.toggle("navopen")); };
  $("#scrim").onclick = () => document.body.classList.remove("navopen");
  window.addEventListener("hashchange", () => { document.body.classList.remove("navopen"); render(); });
  window.addEventListener("online", () => scheduleSync(200)); window.addEventListener("offline", paintSync);
  // Ojo: modo discreto (difumina importes, gráficos y los dibujos del menú). Se recuerda en este dispositivo.
  const ojo = () => { const on = !!window.cfPrefs?.discreto(), e = $("#eyebtn"); e.setAttribute("aria-pressed", on); e.title = on ? "Mostrar importes" : "Ocultar importes";
    e.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${on ? '<path d="M3 3l18 18"/>' : ""}</svg>`; };
  $("#bellbtn").onclick = () => { location.hash = "#/avisos"; };
  ojo(); $("#eyebtn").onclick = () => { window.cfPrefs?.setDiscreto(!window.cfPrefs.discreto()); ojo(); toast(window.cfPrefs.discreto() ? "Importes ocultos. Pulse el ojo para mostrarlos." : "Importes visibles"); };
  window.addEventListener("cf-prefs", ojo);
  $("#syncbtn").addEventListener("click", () => { if (S.sync.state === "signedout" || (auth.caducado() && !testToken())) auth.login(auth.account()?.user); else syncNow().then(afterSync); });
  // Solo se vuelve a dibujar el registro si cambia entre vista de tabla y de lista (no con cada cambio de tamaño)
  let rt, ancho = window.innerWidth >= 760; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { const w = window.innerWidth >= 760; if (w !== ancho) { ancho = w; if (route().r === "movimientos") render(); } }, 300); });
  // «Anotar» de la barra inferior del móvil abre la ventana emergente
  document.addEventListener("click", (e) => { const a = e.target.closest('#bottom a[data-k="anotar"]'); if (a) { e.preventDefault(); anotar(); } });
}
function paintSync() {
  const b = $("#syncbtn"); if (!b) return; const n = [...S.pending].filter((id) => !id.startsWith("log-")).length;
  let cls = "ok", txt = "Sincronizado";
  const renovar = "Volver a entrar";
  if (S.demo) { cls = "demo"; txt = "Demostración"; } else if (auth.configured() && auth.caducado() && !testToken()) { cls = "warn"; txt = n ? `${renovar} · ${n} pendiente${n > 1 ? "s" : ""}` : renovar; }
  else if (!auth.configured() || (!auth.signedIn() && !testToken())) { cls = "off"; txt = n ? `Sin conectar · ${n}` : "Sin conectar"; }
  else if (!navigator.onLine) { cls = "off"; txt = n ? `Sin conexión · ${n} pendiente${n > 1 ? "s" : ""}` : "Sin conexión"; }
  else if (S.sync.state === "syncing") { cls = "busy"; txt = "Sincronizando…"; } else if (S.sync.state === "signedout") { cls = "warn"; txt = renovar; }
  else if (S.sync.state === "error") { cls = "warn"; txt = "Error · reintentar"; } else if (n) { cls = "warn"; txt = `${n} pendiente${n > 1 ? "s" : ""}`; }
  b.className = "sync " + cls; b.innerHTML = `<i></i><span>${txt}</span>`; b.title = S.sync.error || "";
  paintFoot(cls, txt);
}
// Pie de página: usuario conectado y su estado, fecha y hora, versión
function paintFoot(cls, txt) {
  const f = $("#f-user"); if (!f) return; const acc = auth.account();
  const who = S.demo ? "Modo demostración" : acc ? esc(acc.name || acc.user || "Cuenta de Microsoft") + (acc.user && acc.name ? ` <span class="lg">(${esc(acc.user)})</span>` : "") : "Sin sesión iniciada";
  const ses = S.demo ? "" : !acc ? "" : auth.signedIn() || testToken() ? "Sesión iniciada" : "Sesión caducada";
  f.innerHTML = `<i class="${cls}"></i><b>${who}</b>${S.demo ? " · Datos de ejemplo, sin sincronizar" : `${ses ? ` · ${ses}` : ""} · ${esc(txt)}`}`; f.title = S.sync.error || "";
  $("#f-ver").textContent = "Versión " + CONFIG.VERSION;
}
function tick() { const el = $("#f-clock"); if (!el) return; const d = new Date();
  const fecha = d.toLocaleDateString("es-ES", { weekday: innerWidth < 700 ? undefined : "long", day: "numeric", month: innerWidth < 700 ? "2-digit" : "long", year: "numeric" });
  el.textContent = `${fecha} · ${d.toLocaleTimeString("es-ES")}`; }
setInterval(tick, 1000); tick();
function render() {
  const { r, a, b } = route(); const R = r === "editar" ? "anotar" : r;
  $$("#nav > a, #bottom a").forEach((x) => { const on = x.dataset.k === R; x.classList.toggle("on", on); on ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"); });
  $("#more")?.setAttribute("aria-expanded", document.body.classList.contains("navopen"));
  $$("#nav .subnav").forEach((x) => x.classList.toggle("open", x.dataset.k === R));
  $$("#nav .subnav a").forEach((x) => x.classList.toggle("on", x.dataset.s === `${R}/${a || { analisis: "general", datos: "cuentas", ajustes: "general", prevision: "saldo" }[R]}`));
  if (!["inicio", "anotar", "movimientos", "analisis"].includes(R)) $("#more")?.classList.add("on");
  paintSync();
  document.body.classList.toggle("menu-on", R === "menu" && !!S.cat && !S.cat.vacio);
  document.body.classList.toggle("info-on", R === "info");
  const v = view();
  if (R === "info") { renderInfo(v, a); scrollTo(0, 0); return; }
  if (!S.cat || S.cat.vacio) { if (r === "ajustes") return renderAjustes(v, a || "general");
    // tras «Empezar desde cero» (ya hay clasificaciones) se deja entrar en la base de datos para crear cuentas y conceptos
    if (r === "datos" && S.recs.some((x) => x.tipo === "clasif" && !x.anulado)) return renderDatos(v, a || "cuentas", b);
    return renderWelcome(v); }
  try {
    ({ menu: () => renderMenu(v), inicio: () => renderHome(v), anotar: () => renderForm(v, null, a), editar: () => renderForm(v, a), movimientos: () => renderMovs(v), mes: () => renderMes(v), importar: () => renderImportar(v), prevision: () => renderPrevision(v, a || "saldo"), metas: () => renderMetas(v), renta: () => renderRenta(v), avisos: () => renderAvisos(v), analisis: () => renderAnalisis(v, a || "general"),
       inversion: () => renderInv(v), presupuesto: () => renderPresupuesto(v), ahorro: () => renderAhorro(v), indicadores: () => renderIndicadores(v), hipotecas: () => renderHipotecas(v), datos: () => renderDatos(v, a || "cuentas", b), ajustes: () => renderAjustes(v, a || "general"), diario: () => renderDiario(v) }[r] || (() => renderHome(v)))();
  } catch (e) { console.error(e); v.innerHTML = card("Se ha producido un error", `<p>${esc(e.message)}</p><pre class="hint">${esc(e.stack || "")}</pre>`); }
  // la campana se calcula después de pintar, para no retrasar la pantalla
  setTimeout(() => { try { actualizarCampana(); } catch (e) { console.error(e); } }, 0);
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
  $("#w-empty").onclick = async () => { const recs = (await defaultRecords((await store.getMeta("device")) || "")).filter((r) => !S.recs.some((x) => x.id === r.id)); await save(recs); location.hash = "#/datos/cuentas"; toast("Bases de datos creadas. Empiece por dar de alta sus cuentas."); };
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
    const recs = await recordsFromExcel(t, (await store.getMeta("device")) || "importación", { historico });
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
new MutationObserver(() => { for (const el of document.querySelectorAll(PULSABLE)) if (!el.hasAttribute("tabindex")) { el.tabIndex = 0; if (el.tagName === "LI") el.setAttribute("role", "button"); } })
  .observe(document.body, { childList: true, subtree: true });
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(PULSABLE) && !e.target.closest("input, select, textarea")) { e.preventDefault(); e.target.click(); }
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
// ------------------------------------------------------------------ arranque
(async function boot() {
  shell();
  let loggedIn = null;
  try { await auth.load(); const t = await auth.handleRedirect(); if (t) { loggedIn = t.account?.user || "";
      // Si entra otra cuenta en este navegador, se borran los datos locales de la anterior (siguen a salvo en su nube)
      const owner = await store.getMeta("owner"), me = t.account?.id || loggedIn;
      if (owner && owner !== me) { const guardar = {}; for (const k of ["token"]) guardar[k] = await store.getMeta(k); await store.clearAll(); for (const [k, v] of Object.entries(guardar)) if (v != null) await store.setMeta(k, v); toast("Se ha cambiado de cuenta: se han cargado los datos de la nueva cuenta."); }
      await store.setMeta("owner", me); if (!(await store.getMeta("device"))) await store.setMeta("device", /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Móvil" : "Ordenador"); } }
  catch (e) { toast("Inicio de sesión: " + e.message); }
  await store.delMeta("catalog"); await store.delMeta("excel");
  // Al abrir la aplicación (o al volver de iniciar sesión) sin una sección concreta, se entra por el menú
  // Continuidad: si el sistema cerró la aplicación en segundo plano hace poco (menos de 30 minutos), se vuelve a la
  // misma pantalla y posición en lugar de empezar de cero; si no, se entra por el menú (o por Inicio, según Ajustes).
  const C = continuidad.leer(), sinRuta = !location.hash || location.hash === "#" || location.hash === "#/";
  if (sinRuta && C.reciente && C.ruta && !/^#\/(editar|anotar)/.test(C.ruta)) history.replaceState(null, "", C.ruta);
  else if (sinRuta && (await store.getMeta("abrirMenu")) !== false) history.replaceState(null, "", "#/menu");
  await reload(); render(); window.cfSplash?.fin();   // la bienvenida animada se cierra cuando ya hay algo que mostrar
  if (sinRuta && C.reciente && C.scroll) requestAnimationFrame(() => window.scrollTo(0, C.scroll));
  // Una anotación que se estaba escribiendo cuando se cerró la aplicación se vuelve a abrir con lo escrito
  const Bo = leerBorrador(); if (Bo?.modal && Date.now() - Bo.at < continuidad.MAX && S.cat && !S.cat.vacio) (Bo.id ? editar(Bo.id) : anotar(Bo.tab));
  continuidad.vigilar();
  await initLog(persistLog); if (loggedIn != null) logEvent("login", { cuenta: loggedIn });
  if (!S.demo && auth.configured() && auth.signedIn() && !auth.account()?.name)   // nombre de la cuenta para el pie y Ajustes
    nube.me().then((me) => auth.setAccount({ name: me.displayName, user: me.userPrincipalName || auth.account()?.user })).then(paintSync).catch(() => {});
  if (!S.demo && auth.configured() && (auth.signedIn() || testToken())) {
    if (S.cat.vacio) view().innerHTML = card("", `<p>Conectando con ${auth.nube()} y descargando sus datos…</p>`);
    const r = await syncNow(); await reload(); render();
    if (!r.ok && S.cat.vacio) view().innerHTML = card("No se pudo conectar", `<p>${esc(r.error || r.state)}</p><div class="btns"><button class="pri" id="reintentar">Reintentar</button></div>`), $("#reintentar") && ($("#reintentar").onclick = () => location.reload());
  }
  // Si se acaba de conceder el permiso de correo, se completa el envío que lo pidió
  const cp = await store.getMeta("correoPendiente");
  if (cp) { await store.delMeta("correoPendiente"); if (loggedIn != null && Date.now() - cp.at < 15 * 60000 && !S.cat.vacio) enviarCorreo(cp); }
  setInterval(() => { if (document.visibilityState === "visible") syncNow().then(afterSync); }, 120000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleSync(300); });
  if ("serviceWorker" in navigator && !testToken() && (location.protocol === "https:" || location.hostname === "localhost")) {
    // Versión nueva: si la página acaba de abrirse se recarga sola; si ya se está usando, se avisa para no perder lo que se esté haciendo
    const habia = !!navigator.serviceWorker.controller, t0 = Date.now(); let recargada = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!habia || recargada) return;
      if (Date.now() - t0 < 8000) { recargada = true; location.reload(); return; }
      const b = document.createElement("div"); b.className = "banner"; b.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:120px;z-index:60;box-shadow:0 8px 24px rgba(0,0,0,.2)";
      b.innerHTML = 'Hay una versión nueva de la aplicación. <button class="pri" style="margin-left:8px;padding:6px 12px">Actualizar ahora</button>'; b.querySelector("button").onclick = () => location.reload(); document.body.appendChild(b); });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => { reg.update(); document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && reg.update()); });
  }
})();
