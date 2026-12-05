import { $, esc, eur, seur, fdate, stamp, MESES, today } from "../util.js";
import { S } from "../ctx.js";
import { card, mountTable, opt, chip, sgn, OK, RED, avisoChip } from "../ui.js";

const f = { mes: today().slice(0, 7), tipo: "registro", cuenta: "", control: "" };
export function recLine(r) {
  const p = S.pending.has(r.id) ? `<em class="pend" title="Pendiente de sincronizar">●</em>` : "";
  if (r.tipo === "registro") { const x = S.E.L.find((l) => l.id === r.id); const v = x?.flow ?? null;
    return `<li class="item" data-id="${r.id}"><div><b>${esc(r.titulo || r.concepto)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)} · ${fdate(r.fecha)} ${r.hora || ""}</small></div><span class="amt" style="color:${!x?.sen ? "#B45309" : x.pat === "Sin efecto" ? "#5B6472" : v >= 0 ? OK : RED}">${!x?.sen ? "¿concepto?" : seur(v)}</span>${p}</li>`; }
  if (r.tipo === "operacion") return `<li class="item" data-id="${r.id}"><div><b>${esc(r.operacion)} · ${esc(r.activo)}</b><small>Inversión · ${fdate(r.fecha)} ${r.hora || ""}${r.comisiones ? " · comisión " + eur(r.comisiones) : ""}</small></div><span class="amt">${eur(r.importe)}</span>${p}</li>`;
  return `<li class="item" data-id="${r.id}"><div><b>Valoración · ${esc(r.activo || "Total de la cuenta")}</b><small>${esc(r.cuenta)} · ${fdate(r.fecha)} ${r.hora || ""}</small></div><span class="amt">${eur(r.valor)}</span>${p}</li>`;
}
export const listHtml = (rs) => (rs.length ? `<ul class="rows items">${rs.map(recLine).join("")}</ul>` : `<p class="hint">No hay anotaciones.</p>`);
export function bindItems(el = document) { el.querySelectorAll(".item[data-id]").forEach((li) => (li.onclick = () => (location.hash = "#/editar/" + li.dataset.id))); }
export function renderMovs(view) {
  const E = S.E, cat = S.cat; const meses = [...new Set(S.recs.filter((r) => r.fecha).map((r) => r.fecha.slice(0, 7)).concat(today().slice(0, 7)))].sort().reverse();
  let rs = S.recs.filter((r) => !r.anulado && ["registro", "operacion", "valoracion"].includes(r.tipo) && (f.mes === "todo" || r.fecha.startsWith(f.mes)));
  if (f.tipo !== "todos") rs = rs.filter((r) => r.tipo === f.tipo);
  if (f.cuenta) rs = rs.filter((r) => r.cuenta === f.cuenta || (r.tipo === "operacion" && cat.activo.get(r.activo)?.cuenta === f.cuenta));
  const byId = new Map(E.L.map((x) => [x.id, x]));
  if (f.control) rs = rs.filter((r) => r.tipo === "registro" && byId.get(r.id)?.control !== "OK");
  rs.sort((a, b) => stamp(b.fecha, b.hora) - stamp(a.fecha, a.hora));
  const nInc = E.L.filter((x) => x.control !== "OK").length;
  view.innerHTML = `<div class="pagehead"><h1>Registro contable</h1><a class="btn" href="#/anotar">+ Anotar</a></div>
    <div class="filters">
    <select id="f-mes"><option value="todo">Todos los meses</option>${meses.map((m) => `<option value="${m}" ${m === f.mes ? "selected" : ""}>${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join("")}</select>
    <select id="f-tipo">${opt([["registro", "Movimientos"], ["operacion", "Operaciones de inversión"], ["valoracion", "Valoraciones"], ["todos", "Todo"]], f.tipo)}</select>
    <select id="f-cta">${opt(cat.cuentas.map((c) => c.nombre), f.cuenta, "Todas las cuentas")}</select>
    <label class="chk"><input type="checkbox" id="f-ctl" ${f.control ? "checked" : ""}> Solo con incidencias (${nInc})</label></div>
    <div id="mv"></div>`;
  const wide = window.innerWidth >= 760 && f.tipo === "registro";
  if (wide) {
    const rows = rs.map((r) => { const x = byId.get(r.id) || {}; return { ...r, tr: x.tr, categoria: x.categoria, v: x.flow, control: x.control, pat: x.pat, pend: S.pending.has(r.id) }; });
    view.querySelector("#mv").innerHTML = card("", `<div id="mvt"></div>`);
    mountTable($("#mvt"), { rows, search: true, pageSize: 100, onRow: (r) => (location.hash = "#/editar/" + r.id), empty: "No hay movimientos con estos filtros.",
      cols: [{ k: "fecha", t: "Fecha", f: (v, r) => `${fdate(v)} <small>${r.hora || ""}</small>`, s: (r) => stamp(r.fecha, r.hora) }, { k: "titulo", t: "Título", f: (v, r) => `<b>${esc(v || r.concepto)}</b>${r.pend ? ' <em class="pend">●</em>' : ""}` },
        { k: "cuenta", t: "Cuenta" }, { k: "concepto", t: "Concepto" }, { k: "tr", t: "Transacción", f: (v) => (v ? chip(v, v === "Gasto" ? "g" : v === "Ingreso" ? "i" : "n") : "") }, { k: "categoria", t: "Categoría" },
        { k: "v", t: "Importe", a: "r", f: (v, r) => `<b style="color:${r.pat === "Sin efecto" ? "#5B6472" : sgn(v)}">${seur(v)}</b>` }, { k: "control", t: "Control", f: (v) => (v ? avisoChip(v) : "") }] });
  } else {
    const days = {}; rs.forEach((r) => (days[r.fecha] ||= []).push(r));
    view.querySelector("#mv").innerHTML = Object.keys(days).length ? Object.entries(days).map(([d, items]) => card(fdate(d), listHtml(items), "day")).join("") : card("", `<p class="hint">No hay anotaciones con estos filtros.</p>`);
    bindItems(view);
  }
  $("#f-mes").onchange = (e) => { f.mes = e.target.value; renderMovs(view); }; $("#f-tipo").onchange = (e) => { f.tipo = e.target.value; renderMovs(view); };
  $("#f-cta").onchange = (e) => { f.cuenta = e.target.value; renderMovs(view); }; $("#f-ctl").onchange = (e) => { f.control = e.target.checked ? "1" : ""; if (f.control) f.mes = "todo"; renderMovs(view); };
}
