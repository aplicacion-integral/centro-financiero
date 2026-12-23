// Vista mensual: resumen del mes (gastos, ingresos, ahorro), composición fijos / variables, lista de ingresos
// y tabla de gastos con búsqueda y filtros. Solo cuenta gastos e ingresos reales (sin traspasos ni ajustes).
import { $, esc, eur, seur, pc, fdate, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, sgn, OK, RED, mountTable, chip, cabEntrada } from "../ui.js";
import { donut } from "../charts.js";
import { fvChip } from "./movimientos.js";

let now = new Date();
const MS = { y: now.getFullYear(), m: now.getMonth(), fv: "", cat: "", st: {} };
const r2 = (v) => Math.round(v * 100) / 100;
const suma = (xs) => r2(xs.reduce((s, x) => s + x.imp, 0));

function datosMes(y, m) {
  const E = S.E, xs = E.L.filter((x) => x.y === y && x.m === m && x.sen);
  const gas = xs.filter(E.isGas), ing = xs.filter(E.isIng);
  return { gas, ing, G: suma(gas), I: suma(ing), fijos: suma(gas.filter((x) => x.fv === "Fijo")), vars: suma(gas.filter((x) => x.fv !== "Fijo")) };
}
const mover = (d) => { const t = new Date(MS.y, MS.m + d, 1); MS.y = t.getFullYear(); MS.m = t.getMonth(); MS.st = {}; };
// Variación respecto a otro importe, en texto (sin porcentaje si la base es cero)
const vs = (a, b, txt) => (b ? `${a >= b ? "+" : "−"}${pc(Math.abs(a - b) / b, 0)} ${txt}` : "");

export function renderMes(view) {
  // si la app sigue abierta al cambiar de día, «Mes actual» se actualiza (y el mes mostrado, si era el actual)
  { const n2 = new Date(); if (n2.toDateString() !== now.toDateString()) { if (MS.y === now.getFullYear() && MS.m === now.getMonth()) { MS.y = n2.getFullYear(); MS.m = n2.getMonth(); MS.st = {}; } now = n2; } }
  const E = S.E, D = datosMes(MS.y, MS.m), ant = (() => { const t = new Date(MS.y, MS.m - 1, 1); return datosMes(t.getFullYear(), t.getMonth()); })();
  const aho = r2(D.I - D.G), tasa = D.I > 0 ? aho / D.I : null;
  // meses con movimientos, para el selector (más el actual)
  const meses = [...new Set([...E.L.map((x) => `${x.y}-${String(x.m + 1).padStart(2, "0")}`), `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`, `${MS.y}-${String(MS.m + 1).padStart(2, "0")}`])].sort().reverse();
  const cur = `${MS.y}-${String(MS.m + 1).padStart(2, "0")}`, futuro = new Date(MS.y, MS.m, 1) > now;
  const cats = [...new Set(D.gas.map((x) => x.categoria || "(sin categoría)"))].sort((a, b) => a.localeCompare(b, "es"));
  if (MS.cat && !cats.includes(MS.cat)) MS.cat = "";
  const filas = D.gas.filter((x) => (!MS.fv || x.fv === MS.fv) && (!MS.cat || (x.categoria || "(sin categoría)") === MS.cat))
    .map((x) => ({ id: x.id, dia: +x.fecha.slice(8, 10), st: x.st, fecha: x.fecha, hora: x.hora, fv: x.fv, fvAuto: x.fvAuto, categoria: x.categoria || "(sin categoría)", concepto: x.concepto, titulo: x.r.titulo || x.concepto, cuenta: x.cuenta, imp: x.imp, notas: x.r.notas || "" }));
  const totF = r2(filas.reduce((s, r) => s + r.imp, 0));
  view.innerHTML = `${cabEntrada()}<div class="pagehead ms-head"><div class="ms-nav"><button class="mn-round" id="ms-prev" title="Mes anterior" aria-label="Mes anterior">‹</button>
      <select id="ms-sel" aria-label="Mes">${opt(meses.map((k) => [k, `${MESES[+k.slice(5) - 1]} ${k.slice(0, 4)}`]), cur)}</select>
      <button class="mn-round" id="ms-next" title="Mes siguiente" aria-label="Mes siguiente">›</button>${cur !== `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}` ? `<button class="mini" id="ms-hoy">Mes actual</button>` : ""}</div>
      <div class="btns" style="margin:0"><button class="pri" id="ms-new">+ Anotar</button></div></div>
    ${futuro ? `<div class="banner">Mes futuro: solo aparecen las anotaciones ya registradas con esa fecha.</div>` : ""}
    <div class="grid three ms-top">
      ${card("Resumen", `<div class="grid kpis ms-k">${kpi("Gastos", eur(D.G), vs(D.G, ant.G, "que el mes anterior"), RED, "#D92D20")}${kpi("Ingresos", eur(D.I), vs(D.I, ant.I, "que el mes anterior"), OK)}${kpi("Ahorro", seur(aho), tasa == null ? "Sin ingresos en el mes" : `${pc(tasa, 0)} de los ingresos`, sgn(aho), "#73948E")}</div>
        ${D.I > 0 ? donut([{ k: "Gasto", v: Math.min(D.G, D.I), color: "#D92D20" }, { k: "Ahorro", v: Math.max(0, aho), color: "#73948E" }], { center: "Ingresos", key: "mes-resumen" }) : ""}
        ${aho < 0 && D.I > 0 ? `<p class="hint">Los gastos superan a los ingresos en ${eur(-aho)}: el anillo reparte solo los ingresos, que se han gastado por completo.</p>` : D.I > 0 ? `<p class="hint">El anillo reparte los ingresos del mes entre lo gastado y lo ahorrado.</p>` : D.G > 0 ? `<p class="hint">Sin ingresos en el mes: el gasto se ha cubierto con saldo de las cuentas.</p>` : ""}`)}
      ${card("Composición del gasto", `<div class="grid kpis ms-k">${kpi("Fijos", eur(D.fijos), D.G ? `${pc(D.fijos / D.G, 0)} del gasto` : "", "", "#003C32")}${kpi("Variables", eur(D.vars), D.G ? `${pc(D.vars / D.G, 0)} del gasto` : "", "", "#FF6A13")}</div>
        ${D.G ? donut([{ k: "Fijos", v: D.fijos, color: "#003C32" }, { k: "Variables", v: D.vars, color: "#FF6A13" }], { center: "Gastos", key: "mes-fv" }) : `<p class="hint vacio">Sin gastos en el mes.</p>`}
        <p class="hint">Fijo o variable según la periodicidad del concepto («Recurrente fijo» = fijo), salvo que el movimiento lo indique.</p>`)}
      ${card(`Ingresos (${D.ing.length})`, D.ing.length ? `<ul class="rows items">${[...D.ing].sort((a, b) => b.st - a.st).map((x) => `<li class="item" data-id="${esc(x.id)}"><div><b>${esc(x.r.titulo || x.concepto)}</b><small>${fdate(x.fecha)} · ${esc(x.cuenta)}</small></div>${fvChip(x)}<span class="amt" style="color:${OK}">+${eur(x.imp)}</span></li>`).join("")}</ul>` : `<p class="hint vacio">Sin ingresos en el mes.</p>`)}
    </div>
    ${card(`Gastos (${D.gas.length}) <span class="gsub">Total ${eur(D.G)}</span>`, `<div class="filters ms-f">
        <div class="seg" role="group" aria-label="Fijo o variable">${[["", "Todos"], ["Fijo", "Fijos"], ["Variable", "Variables"]].map(([v, t]) => `<label><input type="radio" name="ms-fv" value="${v}" ${MS.fv === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div>
        <label class="sel">Categoría <select id="ms-cat">${opt(cats, MS.cat, "Todas las categorías")}</select></label></div>
      ${MS.fv || MS.cat ? `<p class="total">Selección: <b>${eur(totF)}</b> · ${filas.length} gasto${filas.length === 1 ? "" : "s"}${D.G ? ` · ${pc(totF / D.G, 1)} del gasto del mes` : ""}</p>` : ""}
      <div id="ms-t"></div>`)}`;
  mountTable($("#ms-t"), { rows: filas, search: true, state: MS.st, sort: { k: "dia", d: -1 }, empty: "No hay gastos con estos filtros.", onRow: (r) => ctx.editar(r.id),
    cols: [{ k: "dia", t: "Día", s: (r) => r.st, f: (v, r) => `${v} <small>${esc(r.hora)}</small>` }, { k: "fv", t: "F/V", f: (v, r) => fvChip(r) }, { k: "categoria", t: "Categoría" }, { k: "concepto", t: "Concepto" },
      { k: "titulo", t: "Descripción", f: (v, r) => `<b>${esc(v)}</b>${r.notas ? `<small>${esc(r.notas)}</small>` : ""}` }, { k: "cuenta", t: "Cuenta" }, { k: "imp", t: "Importe", a: "r", f: (v) => `<b>${eur(v)}</b>` }],
    foot: (c, j, xs) => (c.k === "dia" ? "<b>Total</b>" : c.k === "imp" ? `<b>${eur(xs.reduce((s, r) => s + r.imp, 0))}</b>` : "") });
  view.querySelectorAll(".ms-top .item[data-id]").forEach((li) => (li.onclick = () => ctx.editar(li.dataset.id)));
  $("#ms-prev").onclick = () => { mover(-1); renderMes(view); }; $("#ms-next").onclick = () => { mover(1); renderMes(view); };
  $("#ms-hoy") && ($("#ms-hoy").onclick = () => { MS.y = now.getFullYear(); MS.m = now.getMonth(); MS.st = {}; renderMes(view); });
  $("#ms-sel").onchange = (e) => { MS.y = +e.target.value.slice(0, 4); MS.m = +e.target.value.slice(5) - 1; MS.st = {}; renderMes(view); };
  $("#ms-cat").onchange = (e) => { MS.cat = e.target.value; renderMes(view); };
  view.querySelectorAll('input[name="ms-fv"]').forEach((i) => (i.onchange = () => { MS.fv = i.value; renderMes(view); }));
  $("#ms-new").onclick = () => ctx.anotar();
}
