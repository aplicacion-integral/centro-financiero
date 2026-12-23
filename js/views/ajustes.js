import { $, esc, today, compararMod, testToken } from "../util.js";
import { motivoInvalido } from "../validar.js";
import { S, ctx } from "../ctx.js";
import { CONFIG } from "../config.js";
import { store } from "../store.js";
import { auth } from "../auth.js";
import { syncNow } from "../sync.js";
import { card, field, opt, toast, cabecera, testigo } from "../ui.js";
import { APP_VERSIONS, EXCEL_VERSIONS } from "../versions.js";
import { effects } from "../db.js";
import { journalEvents } from "../report.js";
import { claveDe, cerrados, elegible, etiqueta, fechaPaquete, cerrables } from "../archivo.js";
import { currentDevice, setDeviceName, logEvent } from "../log.js";
import { mountTable, kpi, chip } from "../ui.js";
import { fdate } from "../util.js";

export async function renderAjustes(view, sub = "general") {
  // Ajustes › General · Sincronización y diario · Ayuda (las pestañas de «Mis datos» las pinta basedatos.js)
  const head = cabecera({ general: "General", sincronizacion: "Sincronización", ayuda: "Ayuda" }[sub] || "Ajustes");
  if (sub === "ayuda") { view.innerHTML = head + ayuda(); return; }
  if (sub === "sincronizacion") return sincro(view, head);
  const vigente = testigo();   // Q-01: no pintar si, mientras se leía el almacenamiento, el usuario ha ido a otra pantalla
  const last = await store.getMeta("lastSync"), dev = (await store.getMeta("device")) || "", tc = S.cat.ajustes.traspaso, acc = auth.account(), abrirMenu = await store.getMeta("abrirMenu");
  if (!vigente()) return;
  const np = S.cat.conceptos.filter((c) => effects(S.cat, c).pat === "Sin efecto").map((c) => c.nombre);
  view.innerHTML = `${head}
  ${card(`Conexión con ${auth.nube()}`, S.demo ? `<p>Está en <b>modo demostración</b>. Los datos son de ejemplo y solo están en este dispositivo.</p><div class="btns"><button class="pri" id="s-real" ${auth.configured() ? "" : "disabled"}>Salir de la demostración y conectar</button><button id="s-demo">Reiniciar la demostración</button></div>`
    : `<p>${acc ? `Conectado como <b>${esc(acc.name || "")}</b> (${esc(acc.user || "")}).` : "Sin sesión iniciada."} ${last ? "Última sincronización: " + new Date(last).toLocaleString("es-ES") + "." : ""}</p>
       <p class="hint">Sus datos están en OneDrive › Aplicaciones › Centro Financiero (o el nombre con que registró la aplicación), en las carpetas «${CONFIG.DATA_FOLDER}» (cambios recientes, un archivo por anotación) y «archivo» (paquetes por bimestre y año).</p>
       <div class="btns"><button class="pri" id="s-sync">Sincronizar ahora</button>${acc ? `<button id="s-out">Cerrar sesión</button>` : `<button id="s-in">Iniciar sesión</button>`}</div>`)}
  ${card("Importar desde el libro de Excel", `<p>Elija su archivo «Centro de Control Financiero.xlsx». Se importan las bases de datos (cuentas, conceptos, clasificaciones, suscripciones y activos) y, si lo marca, el histórico de movimientos, operaciones y valoraciones. Lo que ya exista con el mismo nombre no se sobrescribe y nada se duplica.</p>
     <label class="chk"><input type="checkbox" id="imp-h" checked> Importar también el histórico</label><div class="btns"><label class="btn" for="imp-f">Elegir archivo .xlsx…</label><input type="file" id="imp-f" accept=".xlsx" hidden></div>`)}
  ${card("Traspasos entre cuentas", `<div class="row2">${field("Concepto de salida", `<select id="tc-s">${opt(np, tc.salida)}</select>`)}${field("Concepto de entrada", `<select id="tc-e">${opt(np, tc.entrada)}</select>`)}</div><p class="hint">Conceptos con transacción sin efecto en el patrimonio (No procesable).</p>`)}
  ${card("Apariencia", `<div class="row2">${field("Tema", `<select id="s-tema">${opt([["auto", "Automático (según el sistema)"], ["claro", "Claro"], ["oscuro", "Oscuro"]], window.cfPrefs?.tema() || "auto")}</select>`, "«Automático» sigue el modo claro u oscuro del móvil o del ordenador.")}
    ${field("Importes", `<select id="s-disc">${opt([["0", "Visibles"], ["1", "Ocultos (modo discreto)"]], window.cfPrefs?.discreto() ? "1" : "0")}</select>`, "También con el ojo de la barra superior. Difumina importes, gráficos y las gráficas con datos del menú principal.")}</div><p class="hint">Se aplica en este dispositivo.</p>`)}
  ${card("Pantalla de inicio", field("Al abrir la aplicación", `<select id="s-menu">${opt([["1", "Mostrar el menú principal"], ["0", "Ir directamente al resumen (Inicio)"]], abrirMenu === false ? "0" : "1")}</select>`, "Se aplica en este dispositivo."))}
  ${card("Este dispositivo", `${field("Nombre", `<input id="s-dev" value="${esc(dev)}" placeholder="Por ejemplo: Móvil, Portátil">`, "Aparece en cada anotación para saber desde dónde se hizo.")}
     <div class="btns"><button id="s-export">Descargar copia de seguridad (JSON)</button><label class="btn ghost" for="s-restore">Restaurar una copia…</label><input type="file" id="s-restore" accept=".json,application/json" hidden></div>
     <p class="hint">Restaurar añade los registros de la copia que no existen aquí y actualiza los que en la copia son más recientes; no borra nada. Antes de aplicar nada se muestra un resumen.</p>`)}
  <p class="hint center">Centro Financiero ${CONFIG.VERSION} · ${S.recs.length} registros en este dispositivo · ${S.pending.size} pendientes de enviar</p>`;
  const on = (id, fn) => $(id)?.addEventListener("click", fn);
  on("#s-demo", () => ctx.startDemo());
  on("#s-real", async () => { if (!confirm("Se borrarán los datos de ejemplo de este dispositivo y volverá a la pantalla de bienvenida para conectar con OneDrive. ¿Continuar?")) return; await store.clearAll(); location.hash = "#/inicio"; location.reload(); });
  on("#s-sync", async () => { const vig = testigo(); await syncNow(); await ctx.reload(); if (vig()) renderAjustes(view); });
  on("#s-out", () => ctx.logout());
  on("#s-in", () => (auth.account()?.user ? ctx.reconectar() : auth.login()));
  $("#imp-f").onchange = (e) => e.target.files[0] && ctx.importExcel(e.target.files[0], $("#imp-h").checked);
  $("#tc-s").onchange = $("#tc-e").onchange = async () => { await ctx.saveAjuste("traspaso", { salida: $("#tc-s").value, entrada: $("#tc-e").value }); toast("Guardado"); };
  $("#s-tema").onchange = (e) => { window.cfPrefs?.setTema(e.target.value); toast("Tema aplicado"); };
  $("#s-disc").onchange = (e) => { window.cfPrefs?.setDiscreto(e.target.value === "1"); window.dispatchEvent(new Event("cf-prefs")); toast("Guardado"); };
  $("#s-menu").onchange = async (e) => { await store.setMeta("abrirMenu", e.target.value === "1"); toast("Guardado"); };
  $("#s-dev").onchange = async (e) => { await store.setMeta("device", e.target.value.trim()); setDeviceName(e.target.value.trim()); toast("Guardado"); };
  $("#s-restore").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    if (f.size > 100 * 1024 * 1024) return toast("El archivo pasa de 100 MB: no parece una copia de esta aplicación.");
    let data; try { data = JSON.parse(await f.text()); } catch { return toast("El archivo no es un JSON válido."); }
    const regs = Array.isArray(data?.registros) ? data.registros : null; if (!regs) return toast("El archivo no es una copia de seguridad del Centro Financiero.");
    // Antes de comparar, se trae lo último de OneDrive: así no se restaura encima de un cambio posterior hecho en otro dispositivo
    if (!S.demo && auth.configured() && (auth.signedIn() || testToken())) {
      if (navigator.onLine) { toast("Comprobando primero los cambios de OneDrive…"); const r0 = await syncNow(); if (r0?.ok) await ctx.reload(); else if (!confirm(`No se ha podido sincronizar antes de restaurar (${r0?.error || r0?.state || "sin conexión"}). Si otro dispositivo cambió algo después de hacerse la copia y aún no ha llegado aquí, podría quedar oculto por lo restaurado. ¿Continuar igualmente?`)) return; }
      else if (!confirm("Está sin conexión: no se puede comprobar si hay cambios más recientes en OneDrive. ¿Restaurar igualmente?")) return;
    }
    const loc = new Map([...S.recs, ...S.apartados.map((a) => a.r)].filter((r) => r && r.id != null).map((r) => [r.id, r])), malos = [], nuevos = [], masRecientes = []; let iguales = 0;
    for (const r of regs) { const m = motivoInvalido(r); if (m) { malos.push(m); continue; } const l = loc.get(r.id);
      if (!l) nuevos.push(r); else if (compararMod(r, l) > 0 || motivoInvalido(l)) masRecientes.push(r); else iguales++; }
    if (!nuevos.length && !masRecientes.length) return toast(`Nada que restaurar: ${iguales} registros ya están igual o más actualizados aquí${malos.length ? `; ${malos.length} descartados por formato no válido` : ""}.`);
    if (!confirm(`Copia del ${data.exportado ? new Date(data.exportado).toLocaleString("es-ES") : "(fecha desconocida)"}${data.version ? ` · versión ${data.version}` : ""}\n\n· ${nuevos.length} registros nuevos se añadirán\n· ${masRecientes.length} registros se actualizarán (en la copia son más recientes)\n· ${iguales} se dejan como están${malos.length ? `\n· ${malos.length} se descartan por formato no válido` : ""}\n\nNo se borra nada. ¿Restaurar?`)) return;
    logEvent("actividad", { accion: "Restauración de copia", desc: `${nuevos.length} nuevos, ${masRecientes.length} actualizados${malos.length ? `, ${malos.length} descartados` : ""}` });
    // Se conserva la fecha de modificación de la copia: lo restaurado no pasa por delante de cambios posteriores de otros dispositivos
    await ctx.save([...nuevos, ...masRecientes], { log: false, conservarMod: true }); toast(`Copia restaurada: ${nuevos.length + masRecientes.length} registros`);
  };
  // La copia lleva también los registros apartados por el modo seguro (tal como están), y la URL temporal se libera después
  on("#s-export", () => { const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), version: CONFIG.VERSION, registros: [...S.recs, ...S.apartados.map((x) => x.r)] }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `centro-financiero-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
}
const block = (title, list) => `<h2 class="sec">${title}</h2>` + list.map((x) => card(`<span class="ver">${x.v}</span> ${esc(x.t)}`, `<p class="hint">${x.f}</p><ul class="vl">${x.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`)).join("");
const versiones = () => block("Aplicación", APP_VERSIONS) + block("Libro de Excel", EXCEL_VERSIONS);
// Ajustes › Ayuda: manual, «Más información» e historial de versiones (antes Ajustes › Historial de versiones)
const ayuda = () => `${card("Manual de uso", `<p>Guía completa de la aplicación, por entradas y pestañas, con un índice y la opción de descargarla en PDF.</p><div class="btns"><a class="btn pri" href="#/info/manual">Abrir el manual</a></div>`)}
  ${card("Más información", `<ul class="rows"><li><a href="#/info/sobre">Sobre la herramienta</a></li><li><a href="#/info/privacidad">Política de privacidad</a></li><li><a href="#/info/condiciones">Condiciones del servicio</a></li><li><a href="#/info/derechos">Derechos y licencias</a></li></ul>`)}
  <section id="sec-versiones" class="seccion"><div class="pagehead pagesec"><h2>Historial de versiones</h2></div>${versiones()}</section>`;

async function sincro(view, head) {
  const vigente = testigo();
  const acc = auth.account(), drive = (await store.getMeta("drive")) || {}, last = await store.getMeta("lastSync"), files = await store.getMeta("files"), mode = await store.getMeta("mode");
  const lastErrMeta = await store.getMeta("lastError"), arch = S.demo ? "" : await archivoCard();
  if (!vigente()) return;
  // Un diario dañado no debe impedir llegar a «Cerrar sesión» ni a «Restablecer conexión»
  let ev = []; try { ev = journalEvents(); } catch (e) { console.error(e); }
  const lastErr = ev.find((e) => e.k === "sync-error") || (lastErrMeta ? { t: lastErrMeta.at, error: lastErrMeta.msg, devName: "" } : null), lastOk = ev.find((e) => e.k === "sync");
  const ex = ev.filter((e) => e.k === "excel" || e.k === "excel-error"), base = ev.find((e) => e.k === "excel");
  const devs = [...new Map(ev.filter((e) => e.k === "sesion").map((e) => [e.devId, e])).values()];
  const st = S.sync.state, stTxt = { ok: "Sincronizado", syncing: "Sincronizando…", error: "Con errores", signedout: "Sesión caducada: vuelva a entrar", offline: "Sin conexión", demo: "Modo demostración", idle: "En espera" }[st] || st;
  const dv = currentDevice();
  view.innerHTML = `${head}
  ${card("Cuenta vinculada", S.demo ? `<p>Modo demostración: no hay ninguna cuenta vinculada.</p>` : acc ? `<div class="grid kpis k4">${kpi("Cuenta de Microsoft", esc(acc.name || "—"), esc(acc.user || ""))}${kpi("Estado de la sesión", auth.signedIn() ? "Iniciada" : "Caducada", auth.signedIn() ? "" : "Pulse «Volver a entrar» arriba", auth.signedIn() ? "#003C32" : "#D92D20")}${kpi("Este dispositivo", esc(dv?.name || "Sin nombre"), esc(dv?.label || ""))}</div>
     <div class="btns"><button id="s-out">Cerrar sesión en este dispositivo</button></div>` : `<p>No hay ninguna cuenta vinculada en este dispositivo.</p><div class="btns"><button class="pri" id="s-in">Iniciar sesión con Microsoft</button></div>`)}
  ${card(`Sincronización con ${auth.nube()}`, `<div class="grid kpis k4">${kpi("Estado", stTxt, st === "syncing" && S.sync.step ? esc(S.sync.step) + (S.sync.desde ? ` · desde las ${new Date(S.sync.desde).toLocaleTimeString("es-ES")}` : "") : S.sync.error ? esc(S.sync.error) : "", st === "ok" ? "#003C32" : st === "error" || st === "signedout" ? "#D92D20" : "")}${kpi("Última sincronización", last ? new Date(last).toLocaleString("es-ES") : "Nunca")}
     ${kpi("Pendientes de enviar", esc(S.pending.size), S.pending.size ? "Se enviarán al recuperar la conexión" : "Todo enviado")}${kpi(`Archivos en ${auth.nube()}`, esc(files ?? "—"), mode ? "Modo: " + mode : "")}</div>
     <ul class="rows"><li><div><b>Carpeta de la aplicación</b><small>OneDrive › Aplicaciones › ${esc(drive.rootName || "Centro Financiero")} › ${CONFIG.DATA_FOLDER}</small></div>${drive.webUrl ? `<a class="btn ghost" href="${esc(drive.webUrl)}" target="_blank" rel="noopener">Abrir en OneDrive</a>` : ""}</li>
       <li><div><b>Último cambio sincronizado</b><small>${lastOk ? `${new Date(lastOk.t).toLocaleString("es-ES")} · ${esc(lastOk.sent ?? 0)} enviados, ${esc(lastOk.got ?? 0)} recibidos · ${esc(lastOk.devName)}` : "—"}</small></div></li>
       <li><div><b>Último error</b><small>${lastErr ? `${new Date(lastErr.t).toLocaleString("es-ES")} · ${esc(lastErr.error)} · ${esc(lastErr.devName)}` : "Ninguno"}</small></div></li></ul>
     <div class="btns"><button class="pri" id="s-sync">Sincronizar ahora</button><button id="s-reset">Restablecer conexión</button><a class="btn ghost" href="#/ajustes/sincronizacion/diario">Ver el diario</a></div>
     <p class="hint">«Restablecer conexión» vuelve a localizar la carpeta en ${auth.nube()} y la recorre entera, sin tocar sus datos. Úselo si la sincronización falla de forma repetida.</p>`)}
  ${arch}
  ${card("Libro de Excel de base", base ? `<div class="grid kpis k4">${kpi("Archivo", esc(base.archivo), base.tam ? (base.tam / 1024).toFixed(0) + " KB" : "")}${kpi("Modificado", base.modificado ? new Date(base.modificado).toLocaleString("es-ES") : "—", "Fecha del archivo")}${kpi("Importado", new Date(base.t).toLocaleString("es-ES"), esc(base.devName || ""))}${kpi("Estado", "Importado", "Sin conexión automática")}</div>
     <p>${esc(base.resumen || "")}</p><p class="hint">El libro no se sincroniza solo: la aplicación es ahora la base de datos principal. Si añade datos en el Excel, vuelva a importarlo en Ajustes › General; solo entrará lo nuevo.</p><h3>Historial de importaciones</h3><div id="s-ex"></div>`
    : `<p>Aún no se ha importado ningún libro de Excel.</p><p class="hint">Puede importarlo en Ajustes › General.</p>`)}
  ${card("Dispositivos que usan la aplicación", devs.length ? `<ul class="rows">${devs.map((e) => `<li><div><b>${esc(e.devName || "Sin nombre")}</b><small>${esc(e.disp)}</small></div><span class="amt"><small>Último uso ${new Date(e.fin).toLocaleString("es-ES")}</small></span></li>`).join("")}</ul>` : `<p class="hint">Sin datos todavía.</p>`)}`;
  const on = (id, fn) => $(id)?.addEventListener("click", fn);
  on("#s-sync", async () => { await syncNow(); await ctx.reload(); });
  on("#s-comp", async () => { await syncNow({ compactar: true }); await ctx.reload(); });
  document.querySelectorAll("[data-cierre]").forEach((b) => b.addEventListener("click", () => ctx.cerrarEjercicio(Number(b.dataset.cierre)))); on("#s-out", () => ctx.logout());
  on("#s-reset", async () => { for (const k of ["drive", "deltaLink", "lastError"]) await store.delMeta(k); await syncNow(); await ctx.reload(); }); on("#s-in", () => (auth.account()?.user ? ctx.reconectar() : auth.login()));
  if ($("#s-ex")) mountTable($("#s-ex"), { rows: ex, cols: [{ k: "t", t: "Fecha", f: (v) => new Date(v).toLocaleString("es-ES") }, { k: "archivo", t: "Archivo" }, { k: "k", t: "Resultado", f: (v, e) => (v === "excel" ? chip("Correcto", "i") + " " + esc(e.resumen || "") : chip("Error", "g") + " " + esc(e.error)) }, { k: "devName", t: "Dispositivo" }] });
}

// Archivo en OneDrive: qué está empaquetado, qué sigue suelto y cuándo se empaquetará
async function archivoCard() {
  const tags = (await store.getMeta("ctags")) || {}, ptags = (await store.getMeta("ptags")) || {}, lc = await store.getMeta("lastCompact");
  const cerr = cerrados(S.recs), byId = new Map(S.recs.map((r) => [r.id, r])), G = new Map();
  const g = (k) => G.get(k) || G.set(k, { k, n: 0, sueltos: 0, listos: 0 }).get(k);
  for (const r of S.recs) { const k = claveDe(r, cerr); if (k) g(k).n++; }
  for (const id of Object.keys(tags)) { const r = byId.get(id); const k = r && claveDe(r, cerr); if (k) { g(k).sueltos++; if (elegible(k, r)) g(k).listos++; } }
  const orden = (k) => (k === "catalogo" ? "0" : k.startsWith("a-") ? "1" + k.slice(2) + "9" : "1" + k.slice(2, 6) + k.slice(7));
  const rows = [...G.values()].sort((a, b) => (orden(b.k) < orden(a.k) ? -1 : 1));
  const estado = (x) => {
    const pk = !!ptags[x.k];
    if (!x.sueltos) return pk ? chip("Empaquetado", "i") : chip("Sin archivos", "n");
    if (x.listos) return chip(`${pk ? "Empaquetado; " : ""}${x.listos} sueltos se empaquetarán en la próxima compactación`, "n");
    const f = fechaPaquete(x.k);
    return f ? chip(`${pk ? "Empaquetado; " : ""}Se empaquetará a partir del ${f.toLocaleDateString("es-ES")}`, "n") : chip(`${pk ? "Empaquetado; " : ""}${x.sueltos} cambios recientes, se empaquetarán a partir de mañana`, "n");
  };
  const sueltos = Object.keys(tags).length, paquetes = Object.keys(ptags).length;
  const cy = cerrables(S.recs);
  return card(`Archivo en ${auth.nube()}`, `<div class="grid kpis k4">${kpi("Paquetes", paquetes, "En la carpeta «archivo»")}${kpi("Archivos sueltos", sueltos, "En la carpeta «datos»")}${kpi("Última compactación", lc?.at ? new Date(lc.at).toLocaleString("es-ES") : "Nunca", lc?.at ? `${lc.paquetes || 0} paquetes, ${lc.retirados || 0} sueltos retirados` : "")}${kpi("Ejercicios cerrados", cerr.size ? [...cerr].sort().join(", ") : "Ninguno", cy.length ? `Listo para cerrar: ${cy.join(", ")}` : "")}</div>
    <p class="hint">Cada bimestre se empaqueta en un solo archivo 15 días después de terminar (enero–febrero, el 15 de marzo; noviembre–diciembre, el 15 de enero). Antes de retirar los archivos sueltos se comprueba que el paquete se ha guardado bien y está completo; si algo no cuadra, no se borra nada. La compactación se hace sola tras sincronizar, como mucho una vez al día.</p>
    <div class="tbl"><table><thead><tr><th>Periodo</th><th class="num">Registros</th><th class="num">Sueltos</th><th>Estado</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(etiqueta(x.k))}</td><td class="num">${x.n}</td><td class="num">${x.sueltos}</td><td>${estado(x)}</td></tr>`).join("")}</tbody></table></div>
    <div class="btns"><button id="s-comp">Compactar ahora</button>${cy.map((y) => `<button class="pri" data-cierre="${y}">Cerrar el ejercicio ${y}</button>`).join("")}</div>`);
}
