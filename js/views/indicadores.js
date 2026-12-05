import { $, esc, eur, pc, num, round2 } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, yearOpts, OK, RED, toast } from "../ui.js";
import { SRC } from "../kpis.js";
import { kpisFor } from "./home.js";
import { PROVINCIAS, ipcPorProvincia } from "../indices.js";

let Y = new Date().getFullYear();
const fmtV = (v, f) => { if (v == null || !isFinite(v)) return "—"; const n = (d) => v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
  return { pct: pc(v), pct2: pc(v, 2), spct: (v > 0 ? "+" : "") + pc(v), x: n(2) + "x", eur: n(2) + " €", int: n(0), meses: n(1) + " meses", dias: n(0) + " días" }[f] || n(2); };
const stc = { Óptimo: "i", Vigilar: "w", Crítico: "g", Informativo: "s", Media: "s", "Sin datos": "n" };
export function renderIndicadores(view) {
  const P = S.cat.ajustes.indicadores, K = kpisFor(Y), years = [...new Set(S.E.L.map((x) => x.y))];
  const tipos = S.cat.clasif.tipoOp.map((t) => t.nombre);
  view.innerHTML = `<div class="pagehead"><h1>Indicadores (KPI)</h1></div>
  <div class="card"><div class="filters f6">
    <label class="sel">Año <select id="k-y">${yearOpts(years, Y)}</select></label>
    <label class="sel">Su edad (opcional) <input data-p="edad" inputmode="numeric" value="${P.edad ?? ""}"></label>
    <label class="sel">Provincia (IPC) <select id="k-prov">${opt([...new Set([...(P.ipcProvincias || PROVINCIAS)])], P.ipcProvincia || "Nacional")}</select></label>
    <label class="sel">IPC anual % <input data-p="ipc" data-pct="1" inputmode="decimal" value="${String(round2(P.ipc * 100)).replace(".", ",")}"></label>
    <label class="sel">Depósitos a plazo % <input data-p="plazo" data-pct="1" inputmode="decimal" value="${String(round2(P.plazo * 100)).replace(".", ",")}"></label>
    <label class="sel">Cuentas a la vista % <input data-p="vista" data-pct="1" inputmode="decimal" value="${String(round2(P.vista * 100)).replace(".", ",")}"></label>
    <label class="sel">Tipo de operación «vivienda» <select data-p="vivienda">${opt(tipos, P.vivienda)}</select></label></div>
    <div class="btns" style="margin-top:4px"><button id="k-ipc">Actualizar IPC en línea (INE)</button></div>
    <p class="hint" id="k-ipcmsg">${P.ipcMes ? `IPC: variación anual del índice general en ${esc(P.ipcProvincia || "Nacional")}, ${esc(P.ipcMes)} (INE${P.ipcConsultado ? ", consultado el " + new Date(P.ipcConsultado).toLocaleDateString("es-ES") : ""}).` : "IPC indicado a mano. Elija su provincia y pulse «Actualizar IPC en línea» para usar el dato oficial del INE."}</p>
    <p class="hint">Periodo analizado: ${K.base.ini.split("-").reverse().join("/")} → ${K.base.fin.split("-").reverse().join("/")} (${K.base.meses.toFixed(1).replace(".", ",")} meses). Los valores de referencia (IPC y tipos) son los del momento de la versión; actualícelos cuando cambien.</p></div>
  <div class="grid kpis k5">${kpi("Índice de salud financiera", K.salud == null ? "—" : Math.round(K.salud * 100) + " %", "Óptimo = 1 · Vigilar = 0,5 · Crítico = 0", K.salud == null ? "" : K.salud >= 0.75 ? OK : K.salud >= 0.5 ? "#B45309" : RED, "#003C32")}
    ${kpi("Óptimos", K.ok, "", OK, "#1BEB83")}${kpi("Vigilar", K.vig, "", "#B45309", "#F59E0B")}${kpi("Críticos", K.cri, "", RED, "#B42318")}${kpi("Sin datos", K.sd, "Faltan registros para calcularlos")}</div>
  ${card("Cuadro de mando", `<div class="tbl"><table class="kpit"><thead><tr><th>Código</th><th>Indicador</th><th>Qué mide y cómo se calcula</th><th>Equivalente profesional</th><th class="r">Valor</th><th>Referencia / objetivo</th><th>Estado</th><th>Fuente</th></tr></thead><tbody>
    ${K.rows.map((r) => r.head ? `<tr class="kh"><td>${r.code}</td><td colspan="7"><b>${r.name}</b> <small>${r.note}</small></td></tr>` : `<tr><td class="muted">${r.code}</td><td><b>${esc(r.name)}</b></td><td class="wrap"><small>${esc(r.desc)}</small></td><td class="wrap"><small><i>${esc(r.eq)}</i></small></td>
      <td class="r"><b>${fmtV(r.v, r.fmt)}</b></td><td class="wrap"><small>${esc(r.ref)}</small></td><td><span class="chip ${stc[r.st]}">${r.st === "Media" ? (r.pp >= 0 ? "+" : "") + r.pp.toFixed(1).replace(".", ",") + " pp vs media" : r.st}</span></td>
      <td class="wrap"><small>${SRC[r.src][1] ? `<a href="${SRC[r.src][1]}" target="_blank" rel="noopener">${esc(SRC[r.src][0])}</a>` : esc(SRC[r.src][0])}</small></td></tr>`).join("")}</tbody></table></div>`)}`;
  $("#k-y").onchange = (e) => { Y = +e.target.value; renderIndicadores(view); };
  const actualizarIPC = async (prov, silencioso) => {
    const msg = $("#k-ipcmsg"); if (!silencioso && msg) msg.textContent = "Consultando el INE…";
    try { const d = await ipcPorProvincia(prov);
      await ctx.saveAjuste("indicadores", { ...S.cat.ajustes.indicadores, ipc: round2(d.valor) / 100, ipcProvincia: prov, ipcMes: d.mes, ipcConsultado: new Date().toISOString(), ...(d.disponibles.length ? { ipcProvincias: ["Nacional", ...d.disponibles.filter((x) => x !== "Nacional").sort((a, b) => a.localeCompare(b, "es"))] } : {}) });
      if (!silencioso) toast(`IPC de ${d.territorio}: ${String(d.valor).replace(".", ",")} % (${d.mes})`);
    } catch (e) { if (!silencioso && $("#k-ipcmsg")) $("#k-ipcmsg").textContent = `No se ha podido consultar el INE (${e.name === "AbortError" ? "sin respuesta" : e.message}). Se mantiene el IPC actual; puede escribirlo a mano.`; }
  };
  $("#k-prov").onchange = (e) => actualizarIPC(e.target.value);
  $("#k-ipc").onclick = () => actualizarIPC($("#k-prov").value);
  // Puesta al día automática (como mucho una vez por sesión) si el dato tiene más de 15 días y ya se consultó en línea alguna vez
  if (P.ipcConsultado && !renderIndicadores._auto && Date.now() - Date.parse(P.ipcConsultado) > 15 * 864e5) { renderIndicadores._auto = true; actualizarIPC(P.ipcProvincia || "Nacional", true); }
  view.querySelectorAll("[data-p]").forEach((el) => (el.onchange = async () => { let v = el.tagName === "SELECT" ? el.value : num(el.value); if (el.dataset.pct && v != null) v = v / 100;
    await ctx.saveAjuste("indicadores", { ...P, [el.dataset.p]: v }); toast("Guardado"); }));
}
