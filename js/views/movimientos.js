import { fechaCompleta, $, $$, esc, eur, seur, fdate, stamp, MESES, today, plural } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, mountTable, opt, chip, sgn, OK, RED, avisoChip, kpi, toast, cabecera } from "../ui.js";

const F = { tipo: "todos", fv: "", trans: "", cuenta: "", concepto: "", categoria: "", mes: "", desde: "", hasta: "", incid: false, vista: "mes", show: 300, sel: false };
// Estado de la tabla (grupos plegados, búsqueda, orden): se conserva aunque la vista se vuelva a dibujar
let T = { vista: null, st: {} }; const SEL = new Set();
let FABIERTO = false;   // panel de filtros desplegado en el móvil (en pantallas anchas se ve siempre)
const VISTAS = [["lista", "Lista completa"], ["dia", "Por días"], ["mes", "Por meses"], ["cuenta", "Por cuenta"], ["concepto", "Por concepto"], ["categoria", "Por categoría"], ["tr", "Por transacción"]];
// líneas compactas para otras vistas (inicio, conceptos…)
export function recLine(r) {
  const p = S.pending.has(r.id) ? `<em class="pend" title="Pendiente de sincronizar">●</em>` : "";
  if (r.tipo === "registro") { const x = S.E.L.find((l) => l.id === r.id); const v = x?.flow ?? null;
    return `<li class="item" data-id="${esc(r.id)}"><div><b>${esc(r.titulo || r.concepto)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)} · ${fdate(r.fecha)} ${esc(r.hora || "")}${r.adjuntos?.length ? ` · 📎 ${r.adjuntos.length}` : ""}</small></div><span class="amt" style="color:${!x?.sen ? "#B24A0D" : x.pat === "Sin efecto" ? "#55595E" : v >= 0 ? OK : RED}">${!x?.sen ? "¿concepto?" : seur(v)}</span>${p}</li>`; }
  if (r.tipo === "operacion") return `<li class="item" data-id="${esc(r.id)}"><div><b>${esc(r.operacion)} · ${esc(r.activo)}</b><small>Inversión · ${fdate(r.fecha)} ${esc(r.hora || "")}${r.comisiones ? " · comisión " + eur(r.comisiones) : ""}${r.adjuntos?.length ? ` · 📎 ${r.adjuntos.length}` : ""}</small></div><span class="amt">${eur(r.importe)}</span>${p}</li>`;
  return `<li class="item" data-id="${esc(r.id)}"><div><b>Valoración · ${esc(r.activo || "Total de la cuenta")}</b><small>${esc(r.cuenta)} · ${fdate(r.fecha)} ${esc(r.hora || "")}${r.adjuntos?.length ? ` · 📎 ${r.adjuntos.length}` : ""}</small></div><span class="amt">${eur(r.valor)}</span>${p}</li>`;
}
// Distintivo F / V (fijo o variable); en cursiva cuando se deduce de la periodicidad del concepto
export const fvChip = (r) => (r.fv ? `<span class="fvb ${r.fv === "Fijo" ? "f" : "v"}${r.fvAuto ? " auto" : ""}" title="${r.fv}${r.fvAuto ? " (según la periodicidad del concepto)" : " (marcado en el movimiento)"}">${r.fv[0]}</span>` : "");
export const listHtml = (rs) => (rs.length ? `<ul class="rows items">${rs.map(recLine).join("")}</ul>` : `<p class="hint vacio">No hay anotaciones.</p>`);
export function bindItems(el = document) { el.querySelectorAll(".item[data-id]").forEach((li) => (li.onclick = (e) => { if (e.target.closest("input")) return; ctx.editar(li.dataset.id); })); }

function allRows() {
  const E = S.E, cat = S.cat, saldo = new Map(), pat = E.patrimonioMovs();
  for (const c of cat.cuentas) for (const h of E.history(c.nombre)) saldo.set(h.id, h.saldo);
  const out = E.L.map((x) => ({ id: x.id, tipo: "registro", fecha: x.fecha, hora: x.hora, st: x.st, titulo: x.r.titulo || x.concepto, cuenta: x.cuenta, concepto: x.concepto, tr: x.tr || "(sin concepto)", categoria: x.categoria,
    v: x.flow, neutral: x.pat === "Sin efecto", ing: E.isIng(x) ? x.imp : 0, gas: E.isGas(x) ? x.imp : 0, saldo: saldo.get(x.id), pat: pat.get(x.id), control: x.control, notas: x.r.notas || "", fv: x.pat === "Sin efecto" ? "" : x.fv, fvAuto: x.fvAuto }));
  for (const o of E.ops) out.push({ id: o.id, tipo: "operacion", fecha: o.fecha, hora: o.hora || "", st: o.st, titulo: `${o.operacion} · ${o.activo}`, cuenta: o.cuenta, concepto: o.activo, tr: "Inversión", categoria: cat.activo.get(o.activo)?.tipoActivo || "",
    v: o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0), pat: pat.get(o.id), neutral: true, ing: 0, gas: 0, control: "OK", notas: o.notas || "" });
  for (const v of E.vals) out.push({ id: v.id, tipo: "valoracion", fecha: v.fecha, hora: v.hora || "", st: v.st, titulo: `Valoración · ${v.activo || "Total de la cuenta"}`, cuenta: v.cuenta, concepto: v.activo || "Total de la cuenta", tr: "Valoración", categoria: "",
    v: null, valor: v.valor, pat: pat.get(v.id), neutral: true, ing: 0, gas: 0, control: "OK", notas: v.notas || "" });
  return out;
}
// Abre el Registro con un filtro (2.31.0, desde Importar: los movimientos «Pendiente de revisar» de gasto e ingreso)
export function verRegistro(filtro = {}, conceptos = null) {
  Object.assign(F, { tipo: "todos", fv: "", trans: "", cuenta: "", concepto: "", categoria: "", mes: "", desde: "", hasta: "", incid: false }, filtro, { concepto: conceptos ? "" : filtro.concepto || "", concs: conceptos || null });
  location.hash = "#/movimientos/registro";
}
export function renderMovs(view) {
  const cat = S.cat; const all = allRows();
  const meses = [...new Set(all.map((r) => r.fecha.slice(0, 7)).concat(today().slice(0, 7)))].sort().reverse();
  let rs = all;
  if (F.tipo !== "todos") rs = rs.filter((r) => r.tipo === F.tipo);
  if (F.trans) rs = rs.filter((r) => r.tr === F.trans);
  if (F.fv) rs = rs.filter((r) => r.fv === F.fv);
  if (F.cuenta) rs = rs.filter((r) => r.cuenta === F.cuenta);
  if (F.concepto) rs = rs.filter((r) => r.concepto === F.concepto);
  if (F.concs?.length) rs = rs.filter((r) => F.concs.includes(r.concepto));   // 2.31.0: «Ver los pendientes» de Importar
  if (F.categoria) rs = rs.filter((r) => r.categoria === F.categoria);
  if (F.desde || F.hasta) rs = rs.filter((r) => (!F.desde || r.fecha >= F.desde) && (!F.hasta || r.fecha <= F.hasta));
  else if (F.mes) rs = rs.filter((r) => r.fecha.startsWith(F.mes));
  if (F.incid) rs = rs.filter((r) => r.control !== "OK");
  rs.sort((a, b) => b.st - a.st);
  const sum = (k) => rs.reduce((s, r) => s + (r[k] || 0), 0); const ent = rs.reduce((s, r) => s + (r.v > 0 && r.tipo === "registro" ? r.v : 0), 0), sal = rs.reduce((s, r) => s + (r.v < 0 && r.tipo === "registro" ? -r.v : 0), 0);
  const trs = [...new Set(all.map((r) => r.tr))].sort();
  const nInc = all.filter((r) => r.control !== "OK").length;
  const activos = Object.values(F).some((v, i) => false) || F.trans || F.cuenta || F.concepto || F.categoria || F.mes || F.desde || F.hasta || F.incid || F.fv || F.tipo !== "todos" || F.concs?.length;
  const puestos = [F.concs?.length ? "Pendientes de revisar" : "", { registro: "Movimientos", operacion: "Operaciones de inversión", valoracion: "Valoraciones" }[F.tipo], F.trans, F.fv && `${F.fv}s`, F.cuenta, F.concepto, F.categoria, F.desde || F.hasta ? [F.desde && `desde el ${fdate(F.desde)}`, F.hasta && `hasta el ${fdate(F.hasta)}`].filter(Boolean).join(" ") : F.mes && `${MESES[+F.mes.slice(5) - 1]} ${F.mes.slice(0, 4)}`, F.incid && "Con incidencias"].filter(Boolean);
  const nAct = [F.concs?.length, F.trans, F.cuenta, F.concepto, F.categoria, F.mes || F.desde || F.hasta, F.incid, F.fv, F.tipo !== "todos"].filter(Boolean).length;
  view.innerHTML = `${cabecera("Registro", `<div class="btns" style="margin:0"><button id="m-sel" class="${F.sel ? "pri" : ""}">${F.sel ? "Terminar selección" : "☐ Seleccionar"}</button><a class="btn" href="#/movimientos/importar">Importar extracto</a><button class="pri" id="m-new">+ Anotar</button></div>`)}
  ${F.sel ? `<div class="selbar"><b id="sel-n">${SEL.size} seleccionado${SEL.size === 1 ? "" : "s"}</b><button id="sel-all">Seleccionar los ${rs.length} que se ven</button><button id="sel-none">Quitar selección</button><button class="danger" id="sel-del">Eliminar seleccionados</button></div>` : ""}
  <details class="card filtros fpanel" id="f-panel" ${window.innerWidth >= 760 || FABIERTO ? "open" : ""}>
    <summary><span class="fp-t">Filtros</span>${nAct ? `<em class="fp-n" title="Filtros activos">${nAct}</em>` : ""}<small class="fp-v">${esc(VISTAS.find((v) => v[0] === F.vista)?.[1] || "")} · ${rs.length.toLocaleString("es-ES")} registro${rs.length === 1 ? "" : "s"}</small></summary>
    <div class="filters f6">
      <label class="sel">Tipo <select id="f-tipo">${opt([["todos", "Todo"], ["registro", "Movimientos"], ["operacion", "Operaciones de inversión"], ["valoracion", "Valoraciones"]], F.tipo)}</select></label>
      <label class="sel">Transacción <select id="f-tr">${opt(trs, F.trans, "Todas")}</select></label>
      <label class="sel">Fijo / variable <select id="f-fv">${opt([["Fijo", "Solo fijos"], ["Variable", "Solo variables"]], F.fv, "Todos")}</select></label>
      <label class="sel">Cuenta <select id="f-cta">${opt(cat.cuentas.map((c) => c.nombre), F.cuenta, "Todas")}</select></label>
      <label class="sel">Concepto <input id="f-con" list="f-dl" value="${esc(F.concepto)}" placeholder="Todos"><datalist id="f-dl">${[...cat.conceptos.map((c) => c.nombre), ...cat.activos.map((a) => a.nombre)].map((n) => `<option value="${esc(n)}">`).join("")}</datalist></label>
      <label class="sel">Categoría <select id="f-cat">${opt([...new Set(all.map((r) => r.categoria).filter(Boolean))].sort(), F.categoria, "Todas")}</select></label>
      <label class="sel">Mes <select id="f-mes" ${F.desde || F.hasta ? "disabled" : ""}>${opt(meses.map((m) => [m, `${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}`]), F.mes, "Todos los meses")}</select></label>
      <label class="sel">Desde <input type="date" id="f-d" value="${F.desde}"></label>
      <label class="sel">Hasta <input type="date" id="f-h" value="${F.hasta}"></label>
      <label class="sel">Ver <select id="f-v">${opt(VISTAS, F.vista)}</select></label>
      <label class="chk"><input type="checkbox" id="f-inc" ${F.incid ? "checked" : ""}> Solo con incidencias (${nInc})</label>
      ${activos ? `<button id="f-clr" class="mini">Quitar filtros</button>` : ""}
    </div></details>
  ${puestos.length ? `<p class="banner f-puestos" id="f-puestos"><span>Filtro activo: <b>${puestos.map(esc).join(" · ")}</b></span> <button class="mini" id="f-quitar">Quitar</button></p>` : ""}
  <div class="grid kpis k5">${kpi("Registros", rs.length.toLocaleString("es-ES"))}${kpi("Ingresos", eur(sum("ing")), "Sin no procesables", OK)}${kpi("Gastos", eur(sum("gas")), "Sin no procesables", RED, "#D92D20")}${kpi("Entradas en cuentas", eur(ent), "Incluye traspasos")}${kpi("Salidas de cuentas", eur(sal), "Incluye traspasos")}</div>
  <div id="mv"></div>`;
  const wide = window.innerWidth >= 760;
  const keyF = { dia: (r) => r.fecha, mes: (r) => r.fecha.slice(0, 7), cuenta: (r) => r.cuenta || "(sin cuenta)", concepto: (r) => r.concepto || "(sin concepto)", categoria: (r) => r.categoria || "(sin categoría)", tr: (r) => r.tr }[F.vista];
  const labF = (k, g) => { const t = F.vista === "dia" ? fdate(k) : F.vista === "mes" ? `${MESES[+k.slice(5) - 1]} ${k.slice(0, 4)}` : esc(k);
    const i = g.reduce((s, r) => s + r.ing, 0), ga = g.reduce((s, r) => s + r.gas, 0);
    return `${t} <small class="gsub">${g.length} registro${g.length === 1 ? "" : "s"}${i ? ` · ingresos ${eur(i)}` : ""}${ga ? ` · gastos ${eur(ga)}` : ""}</small>`; };
  const ordF = ["dia", "mes"].includes(F.vista) ? (a, b) => b.localeCompare(a) : (a, b) => a.localeCompare(b, "es");
  const sumV = (g) => { const n = g.reduce((s, r) => s + (r.tipo === "registro" && !r.neutral ? r.v : 0), 0); return n ? `<span style="color:${sgn(n)}">${seur(n)}</span>` : ""; };
  const nAdj = new Map(S.recs.filter((x) => x.adjuntos?.length).map((x) => [x.id, x.adjuntos.length])), clip = (id) => (nAdj.get(id) ? ` <span class="clip" title="Adjuntos">📎 ${nAdj.get(id)}</span>` : "");
  if (T.vista !== F.vista) T = { vista: F.vista, st: {} };
  const grupos = new Map(); rs.forEach((r) => { const k = keyF ? keyF(r) : "Todos"; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r.id); });
  const gchk = (k) => (F.sel ? `<input type="checkbox" class="gsel" data-g="${esc(k)}" title="Seleccionar todo el grupo" ${grupos.get(k)?.every((id) => SEL.has(id)) ? "checked" : ""}>` : "");
  const rchk = (id) => (F.sel ? `<input type="checkbox" class="rsel" data-id="${id}" ${SEL.has(id) ? "checked" : ""}>` : "");
  if (wide) {
    $("#mv").innerHTML = card("", `<div id="mvt"></div>`);
    mountTable($("#mvt"), { rows: rs, search: true, pageSize: keyF ? 0 : 100, state: T.st, onRow: (r) => (F.sel ? toggle(r.id) : ctx.editar(r.id)), empty: "No hay registros con estos filtros.",
      group: keyF ? { key: keyF, label: (k, g) => gchk(k) + labF(k, g), order: ordF, sums: { v: sumV } } : null,
      cols: [...(F.sel ? [{ k: "_s", t: "", nos: true, f: (v, r) => rchk(r.id) }] : []), { k: "fecha", t: "Fecha", f: (v, r) => `${fdate(v)} <small>${esc(r.hora || "")}</small>`, s: (r) => r.st }, { k: "titulo", t: "Título", f: (v, r) => `<b>${esc(v)}</b>${clip(r.id)}${S.pending.has(r.id) ? ' <em class="pend" title="Pendiente de sincronizar">●</em>' : ""}${r.notas ? `<small>${esc(r.notas)}</small>` : ""}` },
        { k: "cuenta", t: "Cuenta" }, { k: "concepto", t: "Concepto" }, { k: "tr", t: "Transacción", f: (v) => chip(v, v === "Gasto" ? "g" : v === "Ingreso" ? "i" : v === "Inversión" || v === "Valoración" ? "s" : "n") }, { k: "categoria", t: "Categoría" }, { k: "fv", t: "F/V", f: (v, r) => fvChip(r) },
        { k: "v", t: "Importe", a: "r", s: (r) => r.v ?? r.valor, f: (v, r) => (r.tipo === "valoracion" ? `<span class="muted">${eur(r.valor)}</span>` : `<b style="color:${r.neutral ? "#55595E" : sgn(v)}">${seur(v)}</b>`) },
        { k: "pat", t: "Patrimonio", a: "r", f: (v, r) => (v == null ? "" : `<span title="Patrimonio total tras esta anotación${r.saldo != null ? ` · saldo de ${esc(r.cuenta)}: ${eur(r.saldo)}` : ""}">${eur(v)}</span>`) }, { k: "control", t: "Control", f: (v) => (v === "OK" ? "" : avisoChip(v)) }] });
  } else {
    const groups = new Map(); const lim = rs.slice(0, F.show);
    lim.forEach((r) => { const k = keyF ? keyF(r) : "Todos"; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    const ks = [...groups.keys()].sort(keyF ? ordF : () => 0);
    $("#mv").innerHTML = (rs.length ? ks.map((k) => card(keyF ? gchk(k) + labF(k, groups.get(k)) : "", `<ul class="rows items">${groups.get(k).map((r) => `<li class="item" data-id="${esc(r.id)}">${rchk(r.id)}<div><b>${esc(r.titulo)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)} · ${fdate(r.fecha)} ${esc(r.hora || "")}${clip(r.id)}</small></div>${fvChip(r)}<span class="amt" style="color:${r.neutral ? "#55595E" : sgn(r.v)}">${r.tipo === "valoracion" ? eur(r.valor) : seur(r.v)}</span>${S.pending.has(r.id) ? '<em class="pend">●</em>' : ""}</li>`).join("")}</ul>`, "day")).join("") : card("", `<p class="hint vacio">No hay registros con estos filtros.</p>`))
      + (rs.length > F.show ? `<div class="btns center"><button id="more-r">Mostrar más (${rs.length - F.show} restantes)</button></div>` : "");
    if (F.sel) $("#mv").querySelectorAll(".item[data-id]").forEach((li) => (li.onclick = (e) => { if (!e.target.closest("input")) toggle(li.dataset.id); })); else bindItems($("#mv")); $("#more-r") && ($("#more-r").onclick = () => { F.show += 300; renderMovs(view); });
  }
  $("#f-panel").ontoggle = (e) => { if (window.innerWidth < 760) FABIERTO = e.target.open; };
  const ch = (id, k, fn = (e) => e.target.value) => ($(id).onchange = (e) => { if (e.target.type === "date" && (!fechaCompleta(e.target.value) || e.target.value === (F[k] || ""))) return; F[k] = fn(e); F.show = 300; renderMovs(view); });
  ch("#f-tipo", "tipo"); ch("#f-tr", "trans"); ch("#f-fv", "fv"); ch("#f-cta", "cuenta"); ch("#f-con", "concepto"); ch("#f-cat", "categoria"); ch("#f-mes", "mes"); ch("#f-d", "desde"); ch("#f-h", "hasta"); ch("#f-v", "vista"); ch("#f-inc", "incid", (e) => e.target.checked);
  for (const q of ["#f-clr", "#f-quitar"]) $(q) && ($(q).onclick = () => { Object.assign(F, { tipo: "todos", fv: "", trans: "", cuenta: "", concepto: "", categoria: "", mes: "", desde: "", hasta: "", incid: false, concs: null }); renderMovs(view); });
  // ---- selección múltiple y borrado
  const sync = () => { $$("#mv input.rsel").forEach((c) => (c.checked = SEL.has(c.dataset.id))); $$("#mv input.gsel").forEach((c) => (c.checked = (grupos.get(c.dataset.g) || []).every((id) => SEL.has(id))));
    const n = $("#sel-n"); if (n) n.textContent = `${SEL.size} seleccionado${SEL.size === 1 ? "" : "s"}`; };
  function toggle(id) { SEL.has(id) ? SEL.delete(id) : SEL.add(id); sync(); }
  $("#mv").addEventListener("change", (e) => { const c = e.target;
    if (c.classList.contains("rsel")) { c.checked ? SEL.add(c.dataset.id) : SEL.delete(c.dataset.id); sync(); }
    if (c.classList.contains("gsel")) { for (const id of grupos.get(c.dataset.g) || []) c.checked ? SEL.add(id) : SEL.delete(id); sync(); } });
  $("#m-new").onclick = () => ctx.anotar();
  $("#m-sel").onclick = () => { F.sel = !F.sel; if (!F.sel) SEL.clear(); renderMovs(view); };
  $("#sel-all") && ($("#sel-all").onclick = () => { rs.forEach((r) => SEL.add(r.id)); sync(); });
  $("#sel-none") && ($("#sel-none").onclick = () => { SEL.clear(); sync(); });
  $("#sel-del") && ($("#sel-del").onclick = async () => {
    if (!SEL.size) return toast("No hay nada seleccionado.");
    // los traspasos se eliminan siempre con su otra fila, para que no quede dinero «a medias»
    const ids = new Set(SEL), grupos = new Set(S.recs.filter((x) => x.tipo === "registro" && x.grupo && ids.has(x.id)).map((x) => x.grupo));
    for (const r of S.recs) if (r.tipo === "registro" && r.grupo && grupos.has(r.grupo)) ids.add(r.id);
    const recs = S.recs.filter((r) => ids.has(r.id) && !r.anulado), extra = recs.length - SEL.size;
    if (!confirm(`¿Eliminar ${recs.length} ${plural(recs.length, "anotación", "anotaciones")}${extra > 0 ? ` (incluye ${extra} fila${extra === 1 ? "" : "s"} de traspasos cuya otra parte estaba seleccionada)` : ""}?\n\nDejarán de contar en los saldos, el patrimonio y los análisis.`)) return;
    SEL.clear(); F.sel = false; await ctx.save(recs.map((r) => ({ ...r, anulado: true }))); toast(`${recs.length} ${plural(recs.length, "anotación eliminada", "anotaciones eliminadas")}`);
  });
}
