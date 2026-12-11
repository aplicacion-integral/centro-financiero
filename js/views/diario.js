import { $, esc, fdate, today, fechaCompleta } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, opt, chip, modal, closeModal, toast, OK, RED } from "../ui.js";
import { journalEvents, journalReport } from "../report.js";

const D = { tipo: "todo", desde: "", hasta: "", dev: "" };
const TIPOS = [["todo", "Todo"], ["accesos", "Accesos"], ["sync", "Sincronización OneDrive"], ["excel", "Sincronización Excel"], ["actividad", "Actividad"], ["errores", "Solo errores"]];
const KIND = { error: "sync", sesion: "accesos", login: "sync", sync: "sync", compactacion: "sync", "sync-error": "sync", excel: "excel", "excel-error": "excel", actividad: "actividad", importacion: "actividad" };
const dur = (s) => (s = Number(s) || 0, s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.round(s / 60)} min` : `${s} s`);
const hora = (t) => new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
function detalle(e) {
  switch (e.k) {
    case "sesion": return `Sesión en ${esc(e.disp)} · de ${hora(e.inicio)} a ${hora(e.fin)} · <b>${dur(e.activo)}</b> activa`;
    case "login": return `Inicio de sesión de Microsoft: <b>${esc(e.cuenta || "")}</b>`;
    case "sync": return `Sincronización correcta: ${esc(e.sent ?? 0)} enviados, ${esc(e.got ?? 0)} recibidos`;
    case "compactacion": return `Archivo compactado: ${esc(e.paquetes ?? 0)} paquetes actualizados, ${esc(e.retirados ?? 0)} archivos sueltos retirados de OneDrive`;
    case "error": return `<span style="color:${RED}">${esc(e.error)}</span>`;
    case "sync-error": return `<span style="color:${RED}">${esc(e.error)}</span>`;
    case "excel": return `Importado <b>${esc(e.archivo)}</b>: ${esc(e.resumen || "")}`;
    case "excel-error": return `<span style="color:${RED}">${esc(e.archivo ? e.archivo + ": " : "")}${esc(e.error)}</span>`;
    case "importacion": return esc(e.desc || "");
    default: return `${esc(e.desc || "")}${e.cambios?.length ? `<small>${e.cambios.map((c) => `${esc(c.campo)}: ${esc(c.antes)} → ${esc(c.despues)}`).join(" · ")}</small>` : ""}`;
  }
}
const label = { error: ["Error de la aplicación", "g"], sesion: ["Acceso", "s"], login: ["Inicio de sesión", "s"], sync: ["OneDrive", "i"], "sync-error": ["Error OneDrive", "g"], compactacion: ["Archivo", "i"], excel: ["Excel", "i"], "excel-error": ["Error Excel", "g"], actividad: ["Actividad", "n"], importacion: ["Importación", "n"] };
export function renderDiario(view) {
  const all = journalEvents();
  let ev = all;
  if (D.tipo === "errores") ev = ev.filter((e) => e.k.endsWith("error")); else if (D.tipo !== "todo") ev = ev.filter((e) => KIND[e.k] === D.tipo);
  if (D.desde) ev = ev.filter((e) => e.t.slice(0, 10) >= D.desde); if (D.hasta) ev = ev.filter((e) => e.t.slice(0, 10) <= D.hasta);
  if (D.dev) ev = ev.filter((e) => e.devId === D.dev);
  const devs = [...new Map(all.map((e) => [e.devId, `${e.devName || "Dispositivo"} · ${(e.devKind || "").split(" · ")[0]}`])).entries()];
  const ses = ev.filter((e) => e.k === "sesion");
  view.innerHTML = `<div class="pagehead"><h1>Diario del sistema</h1><button class="pri" id="d-pdf">Descargar informe PDF</button></div>
  <div class="card filtros"><div class="filters f4">
    <label class="sel">Ver <select id="d-t">${opt(TIPOS, D.tipo)}</select></label>
    <label class="sel">Desde <input type="date" id="d-d" value="${esc(D.desde)}"></label><label class="sel">Hasta <input type="date" id="d-h" value="${esc(D.hasta)}"></label>
    <label class="sel">Dispositivo <select id="d-v">${opt(devs, D.dev, "Todos")}</select></label></div></div>
  <div class="grid kpis k5">${kpi("Sesiones", ses.length, dur(ses.reduce((s, e) => s + (e.activo || 0), 0)) + " de uso activo")}${kpi("Desde el móvil", ses.filter((e) => /^(Móvil|Tableta)/.test(e.disp)).length)}${kpi("Desde el ordenador", ses.filter((e) => /^Ordenador/.test(e.disp)).length)}
    ${kpi("Errores de OneDrive", ev.filter((e) => e.k === "sync-error").length, "", ev.some((e) => e.k === "sync-error") ? RED : OK)}${kpi("Errores del Excel", ev.filter((e) => e.k === "excel-error").length, "", ev.some((e) => e.k === "excel-error") ? RED : OK)}${kpi("Actividades", ev.filter((e) => e.k === "actividad" || e.k === "importacion").length)}</div>
  ${card("", `<div id="d-t2"></div>`)}<p class="hint">Cada dispositivo guarda su diario en OneDrive y se combina aquí. Las sesiones cuentan solo el tiempo con la aplicación en pantalla.</p>`;
  mountTable($("#d-t2"), { rows: ev, search: true, empty: "Sin registros en el diario con estos filtros.",
    group: { key: (e) => e.t.slice(0, 10), label: (k, g) => `${fdate(k)} <small class="gsub">${g.length} registro${g.length === 1 ? "" : "s"}</small>`, order: (a, b) => b.localeCompare(a) },
    cols: [{ k: "t", t: "Hora", f: (v) => hora(v) }, { k: "k", t: "Tipo", f: (v) => chip(...(label[v] || [v, "n"])) }, { k: "accion", t: "Acción", f: (v, e) => esc(v || (e.k === "sesion" ? "Uso" : "")) }, { k: "desc", t: "Detalle", s: (e) => e.desc || e.error || e.archivo || "", f: (v, e) => `<span class="wrap">${detalle(e)}</span>` },
      { k: "devName", t: "Dispositivo", f: (v, e) => `${esc(v || "")}<small>${esc((e.devKind || "").split(" · ").slice(0, 2).join(" · "))}</small>` }] });
  const ch = (id, k) => ($(id).onchange = (e) => { if (e.target.type === "date" && (!fechaCompleta(e.target.value) || e.target.value === (D[k] || ""))) return; D[k] = e.target.value; renderDiario(view); }); ch("#d-t", "tipo"); ch("#d-d", "desde"); ch("#d-h", "hasta"); ch("#d-v", "dev");
  $("#d-pdf").onclick = () => {
    const first = all.length ? all[all.length - 1].t.slice(0, 10) : today();
    modal("Informe PDF del diario", `<form id="ef" class="grid2"><label class="f"><span>Desde</span><input type="date" name="desde" value="${D.desde || first}"></label><label class="f"><span>Hasta</span><input type="date" name="hasta" value="${D.hasta || today()}"></label>
      <div class="full"><label class="chk"><input type="checkbox" name="accesos" checked> Diario de accesos</label><label class="chk"><input type="checkbox" name="sync" checked> Diario de sincronizaciones con OneDrive</label>
      <label class="chk"><input type="checkbox" name="excel" checked> Sincronización con el Excel</label><label class="chk"><input type="checkbox" name="actividad" checked> Diario de actividad</label></div></form>
      <div class="btns"><button class="pri" id="e-go">Generar PDF</button><button id="e-mail">✉ Enviar a mi correo</button><button id="e-x">Cancelar</button></div>`, { onMount: (d) => {
        $("#e-x", d).onclick = closeModal;
        $("#e-mail", d).onclick = () => { const f = $("#ef", d).elements; const partes = ["accesos", "sync", "excel", "actividad"].filter((k) => f[k].checked); if (!partes.length) return toast("Elija al menos un apartado.");
          closeModal(); ctx.enviarCorreo({ tipo: "diario", params: { desde: f.desde.value, hasta: f.hasta.value, partes } }); };
        $("#e-go", d).onclick = () => { const f = $("#ef", d).elements; const partes = ["accesos", "sync", "excel", "actividad"].filter((k) => f[k].checked); if (!partes.length) return toast("Elija al menos un apartado.");
          closeModal(); journalReport({ desde: f.desde.value, hasta: f.hasta.value, partes }); };
      } });
  };
}
