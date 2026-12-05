import { $, esc, eur, seur, pct, pc, fdate, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, opt, sgn, OK, RED, MES3, yearOpts, subtabs, modal, estadoChip, chip } from "../ui.js";
import { combo, donut, PIE } from "../charts.js";
import { LISTAS } from "../db.js";

const DIMS = [["categoria", "Categoría"], ["naturaleza", "Naturaleza económica"], ["tipoOp", "Tipo de operación"], ["grupo", "Grupo contable"], ["periodicidad", "Periodicidad"], ["concepto", "Concepto"], ["cuenta", "Cuenta"], ["transaccion", "Transacción"]];
const A = { dim: "categoria", trans: "Gasto", y: new Date().getFullYear(), cuenta: "", mes: -1 }, BK = { y: new Date().getFullYear(), cuenta: "", grp: "tipoCuenta", ocultarBaja: false }, P = { y: new Date().getFullYear(), m0: 0, m1: 11 };
const years = () => [...new Set(S.E.L.map((x) => x.y))];
export function renderAnalisis(view, sub = "general") {
  const head = `<div class="pagehead"><h1>Análisis</h1></div>${subtabs("analisis", [["general", "Análisis general"], ["bancos", "Bancos"], ["patrimonio", "Patrimonio"]], sub)}`;
  if (sub === "bancos") return bancos(view, head); if (sub === "patrimonio") return patrimonio(view, head); return general(view, head);
}
function general(view, head) {
  const E = S.E, trs = ["Gasto", "Ingreso", ...S.cat.clasif.transaccion.map((t) => t.nombre).filter((t) => t !== "Gasto" && t !== "Ingreso"), "Todas"];
  const R = E.analysis(A), dimT = DIMS.find((d) => d[0] === A.dim)[1];
  const donutItems = R.list.map((r) => ({ k: r.k, v: Math.abs(A.mes < 0 ? r.total : r.m[A.mes]) }));
  const signed = A.trans === "Todas" || !["Gasto", "Ingreso"].includes(A.trans);
  const fm = signed ? seur : eur;
  view.innerHTML = `${head}<div class="filters f5">
    <label class="sel">Ver por <select id="a-dim">${opt(DIMS, A.dim)}</select></label>
    <label class="sel">Transacción <select id="a-tr">${opt(trs, A.trans)}</select></label>
    <label class="sel">Año <select id="a-y">${yearOpts(years(), A.y)}</select></label>
    <label class="sel">Cuenta <select id="a-cta">${opt(S.cat.cuentas.map((c) => c.nombre), A.cuenta, "Todas las cuentas")}</select></label>
    <label class="sel">Quesito <select id="a-mes">${opt([[-1, "Año completo"], ...MESES.map((m, i) => [i, m])], A.mes)}</select></label></div>
    ${signed ? `<div class="banner">Con «${esc(A.trans)}» los importes llevan signo según su efecto en la cuenta (entradas + / salidas −). Incluye las operaciones no procesables (traspasos y ajustes).</div>` : ""}
    <div class="grid kpis k4">${kpi(`Total ${A.trans.toLowerCase()} ${A.y}`, fm(R.tot))}${kpi("Operaciones", R.xs.length)}${kpi("Media mensual", fm(R.tot / R.mesesT), `${R.mesesT} meses`)}${kpi(`Elementos de «${dimT}»`, R.list.length)}</div>
    <div class="grid two">${card(`Reparto por ${dimT.toLowerCase()} · ${A.mes < 0 ? A.y : MESES[A.mes] + " " + A.y}`, donut(donutItems, { center: A.trans, key: "reparto-" + A.trans }))}
    ${card("Evolución mensual", combo({ key: "evolucion", labels: MES3, bars: R.list.slice(0, 5).map((r, i) => ({ name: r.k, color: PIE[i], values: r.m })) , lines: [{ name: "Total", color: "#B42318", values: R.col }] }))}</div>
    ${card(`Detalle por ${dimT.toLowerCase()} y mes`, `<div id="a-t"></div><p class="hint">Pulse una fila para ver sus movimientos.</p>`)}`;
  mountTable($("#a-t"), { rows: R.list, search: true, sort: { k: "total", d: -1 }, onRow: (r) => detalle(r, R),
    cols: [{ k: "k", t: dimT, f: (v) => `<b>${esc(v)}</b>` }, ...MES3.map((m, i) => ({ k: "m" + i, t: m, a: "r", s: (r) => r.m[i], f: (v, r) => (r.m[i] ? fm(r.m[i]).replace(" €", "") : "·") })),
      { k: "total", t: "Total", a: "r", f: (v) => `<b>${fm(v)}</b>` }, { k: "pct", t: "%", a: "r", f: (v) => pc(v) }, { k: "media", t: "Media", a: "r", f: fm }, { k: "n", t: "Nº", a: "r" }],
    foot: (c) => (c.k === "k" ? "<b>Total</b>" : c.k === "total" ? `<b>${fm(R.tot)}</b>` : c.k.startsWith("m") && c.k !== "media" ? `<b>${fm(R.col[+c.k.slice(1)]).replace(" €", "")}</b>` : c.k === "n" ? `<b>${R.xs.length}</b>` : "") });
  const on = (id, k, num) => ($(id).onchange = (e) => { A[k] = num ? +e.target.value : e.target.value; general(view, head); });
  on("#a-dim", "dim"); on("#a-tr", "trans"); on("#a-y", "y", 1); on("#a-cta", "cuenta"); on("#a-mes", "mes", 1);
}
function detalle(r, R) {
  const key = (x) => (A.dim === "concepto" ? x.concepto : A.dim === "cuenta" ? x.cuenta : A.dim === "transaccion" ? x.tr : x[A.dim]) || "(sin clasificar)";
  const xs = R.xs.filter((x) => key(x) === r.k).sort((a, b) => b.st - a.st);
  modal(esc(r.k), `<div id="dm"></div>`, { wide: true, onMount: (d) => mountTable(d.querySelector("#dm"), { rows: xs, search: true, onRow: (x) => { d.close(); ctx.editar(x.id); },
    cols: [{ k: "fecha", t: "Fecha", f: fdate, s: (x) => x.st }, { k: "titulo", t: "Título", s: (x) => x.r.titulo || x.concepto, f: (v, x) => esc(x.r.titulo || x.concepto) }, { k: "cuenta", t: "Cuenta" }, { k: "concepto", t: "Concepto" }, { k: "imp", t: "Importe", a: "r", f: (v, x) => `<span style="color:${sgn(x.flow)}">${seur(x.flow)}</span>` }] }) });
}
function bancos(view, head) {
  const E = S.E, rows = E.banks(BK.y); const act = rows.filter((r) => r.estado !== "Baja" || r.n || Math.abs(r.fin) > 0.004);
  const tot = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  if (!BK.cuenta || !rows.some((r) => r.nombre === BK.cuenta)) BK.cuenta = act[0]?.nombre || "";
  const det = rows.find((r) => r.nombre === BK.cuenta);
  const hist = BK.cuenta ? E.history(BK.cuenta).filter((x) => x.y === BK.y).reverse() : [];
  const G = { tipoCuenta: "Tipo de cuenta", estado: "Estado", entidad: "Entidad", "": "Sin agrupar" };
  const grp = BK.grp ? { key: (r) => r[BK.grp] || "(sin dato)", label: (k, g) => `${esc(k)} <small class="gsub">${g.length} cuenta${g.length === 1 ? "" : "s"}</small>`,
    sums: { ini: (g) => eur(g.reduce((s, r) => s + r.ini, 0)), ent: (g) => eur(g.reduce((s, r) => s + r.ent, 0)), sal: (g) => eur(g.reduce((s, r) => s + r.sal, 0)), fin: (g) => eur(g.reduce((s, r) => s + r.fin, 0)), n: (g) => g.reduce((s, r) => s + r.n, 0) } } : null;
  const shown = BK.ocultarBaja ? rows.filter((r) => r.estado !== "Baja") : rows;
  view.innerHTML = `${head}<div class="filters f3"><label class="sel">Año <select id="b-y">${yearOpts(years(), BK.y)}</select></label>
    <label class="sel">Agrupar por <select id="b-g">${opt(Object.entries(G), BK.grp)}</select></label><label class="chk"><input type="checkbox" id="b-o" ${BK.ocultarBaja ? "checked" : ""}> Ocultar cuentas de baja</label></div>
    <div class="grid kpis k4">${kpi("Saldo a 01/01", eur(tot("ini")))}${kpi("Entradas del año", eur(tot("ent")), "Incluye traspasos", OK)}${kpi("Salidas del año", eur(tot("sal")), "Incluye traspasos", RED, "#B42318")}${kpi("Saldo actual / al cierre", eur(tot("fin")), seur(tot("fin") - tot("ini")), "", "#00003C")}</div>
    ${card("Resumen por cuenta (movimientos brutos, con traspasos)", `<div id="b-r"></div>`)}
    ${card("Saldo a fin de cada mes", `<div id="b-m"></div>`)}
    ${card("Evolución de los saldos", combo({ key: "saldos", labels: MES3, lines: act.slice(0, 7).map((r, i) => ({ name: r.nombre, color: PIE[i], values: r.months.map((m) => m?.saldo ?? null) })) }))}
    ${card("Detalle de una cuenta", `<div class="filters"><select id="b-c">${opt(rows.map((r) => r.nombre), BK.cuenta)}</select></div>
      ${det ? `<div class="grid kpis k4">${kpi("Saldo 01/01", eur(det.ini))}${kpi("Entradas", eur(det.ent), "", OK)}${kpi("Salidas", eur(det.sal), "", RED, "#B42318")}${kpi("Saldo", eur(det.fin))}</div>
      ${combo({ labels: MES3, bars: [{ name: "Entradas", color: "#1BEB83", values: det.months.map((m) => m?.ent ?? null) }, { name: "Salidas", color: "#00003C", values: det.months.map((m) => (m ? -m.sal : null)) }], lines: [{ name: "Saldo", color: "#0071FF", values: det.months.map((m) => m?.saldo ?? null) }] })}<div id="b-h"></div>` : ""}`)}`;
  mountTable($("#b-r"), { rows: shown, sort: { k: "fin", d: -1 }, search: true, group: grp, onRow: (r) => { BK.cuenta = r.nombre; bancos(view, head); },
    cols: [{ k: "nombre", t: "Cuenta", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.tipoCuenta || "")}</small>` }, { k: "estado", t: "Estado", f: estadoChip }, { k: "ini", t: "Saldo 01/01", a: "r", f: eur },
      { k: "ent", t: "Entradas", a: "r", f: eur }, { k: "sal", t: "Salidas", a: "r", f: eur }, { k: "fin", t: "Saldo", a: "r", f: (v) => `<b>${eur(v)}</b>` }, { k: "var", t: "Variación", a: "r", s: (r) => r.fin - r.ini, f: (v, r) => `<span style="color:${sgn(r.fin - r.ini)}">${seur(r.fin - r.ini)}</span>` }, { k: "n", t: "Mov.", a: "r" }, { k: "peso", t: "Peso", a: "r", f: (v) => pc(v) }],
    foot: (c) => ({ nombre: "<b>Total</b>", ini: `<b>${eur(tot("ini"))}</b>`, ent: `<b>${eur(tot("ent"))}</b>`, sal: `<b>${eur(tot("sal"))}</b>`, fin: `<b>${eur(tot("fin"))}</b>`, n: `<b>${tot("n")}</b>` }[c.k]) });
  mountTable($("#b-m"), { rows: act, group: grp ? { key: grp.key, label: grp.label, sums: Object.fromEntries(MES3.map((m, i) => ["m" + i, (g) => g.some((r) => r.months[i]) ? eur(g.reduce((s, r) => s + (r.months[i]?.saldo || 0), 0)).replace(" €", "") : ""])) } : null, cols: [{ k: "nombre", t: "Cuenta", f: (v) => `<b>${esc(v)}</b>` }, ...MES3.map((m, i) => ({ k: "m" + i, t: m, a: "r", s: (r) => r.months[i]?.saldo, f: (v, r) => (r.months[i] ? eur(r.months[i].saldo).replace(" €", "") : "") }))],
    foot: (c) => (c.k === "nombre" ? "<b>Patrimonio</b>" : (() => { const i = +c.k.slice(1); const v = act.reduce((s, r) => s + (r.months[i]?.saldo || 0), 0); return act.some((r) => r.months[i]) ? `<b>${eur(v).replace(" €", "")}</b>` : ""; })()) });
  if (det) mountTable($("#b-h"), { rows: hist, search: true, pageSize: 50, onRow: (x) => ctx.editar(x.id), empty: "Sin movimientos en el año.",
    cols: [{ k: "fecha", t: "Fecha", f: (v, x) => `${fdate(v)} <small>${x.hora}</small>`, s: (x) => x.st }, { k: "concepto", t: "Concepto", f: (v, x) => `<b>${esc(x.r.titulo || v)}</b><small>${esc(v)}</small>` }, { k: "flow", t: "Importe", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "saldo", t: "Saldo", a: "r", f: eur }] });
  $("#b-y").onchange = (e) => { BK.y = +e.target.value; bancos(view, head); }; $("#b-g").onchange = (e) => { BK.grp = e.target.value; bancos(view, head); }; $("#b-o").onchange = (e) => { BK.ocultarBaja = e.target.checked; bancos(view, head); }; const bc = $("#b-c"); if (bc) bc.onchange = (e) => { BK.cuenta = e.target.value; bancos(view, head); };
}
function patrimonio(view, head) {
  const E = S.E, R = E.patrimony(P.y, Math.min(P.m0, P.m1), Math.max(P.m0, P.m1));
  view.innerHTML = `${head}<div class="filters f3"><label class="sel">Año <select id="p-y">${yearOpts(years(), P.y)}</select></label>
    <label class="sel">Desde <select id="p-0">${opt(MESES.map((m, i) => [i, m]), P.m0)}</select></label><label class="sel">Hasta <select id="p-1">${opt(MESES.map((m, i) => [i, m]), P.m1)}</select></label></div>
    <div class="grid kpis k4">${kpi(`Patrimonio a ${fdate(R.prev)}`, eur(R.pini))}${kpi(`Patrimonio a ${fdate(R.b)}`, eur(R.pfin), "", "", "#00003C")}
      ${kpi("Variación", seur(R.varia), R.variaPct != null ? pct(R.variaPct, 1) : "", sgn(R.varia), "#003C32")}${kpi("Ahorro del periodo", seur(R.aho), R.ing > 0 ? "Tasa " + pc(R.aho / R.ing) : "", sgn(R.aho), "#1BEB83")}</div>
    <div class="grid two">${card("¿De dónde viene la variación?", `<ul class="rows">
        <li><div><b>Ingresos</b><small>Sin no procesables</small></div><span class="amt" style="color:${OK}">${seur(R.ing)}</span></li>
        <li><div><b>Gastos</b><small>Sin no procesables</small></div><span class="amt" style="color:${RED}">${seur(-R.gas)}</span></li>
        <li><div><b>Ganancia / pérdida de las inversiones</b><small>Valor de las cuentas de corretaje sin sus aportaciones</small></div><span class="amt" style="color:${sgn(R.inversion)}">${seur(R.inversion)}</span></li>
        ${Math.abs(R.otros) > 0.004 ? `<li><div><b>Otros ajustes</b><small>No procesables sin pareja y diferencias</small></div><span class="amt">${seur(R.otros)}</span></li>` : ""}
        <li><div><b>Variación del patrimonio</b></div><span class="amt"><b style="color:${sgn(R.varia)}">${seur(R.varia)}</b></span></li></ul>`)}
      ${card("Composición por tipo de cuenta", donut(R.porTipo, { center: "Patrimonio" }))}</div>
    ${card("Evolución mensual", combo({ labels: R.months.map((m) => MES3[m.m]), bars: [{ name: "Ahorro del mes", color: (v) => (v >= 0 ? "#1BEB83" : "#F87171"), values: R.months.map((m) => (m.fut ? null : m.aho)) }], lines: [{ name: "Patrimonio", color: "#00003C", values: R.months.map((m) => (m.fut ? null : m.pfin)) }] }))}
    ${card("Patrimonio por años", `<div id="p-a"></div>`)}`;
  mountTable($("#p-a"), { rows: R.multi, sort: { k: "y", d: -1 }, cols: [{ k: "y", t: "Año", f: (v) => `<b>${v}</b>` }, { k: "ing", t: "Ingresos", a: "r", f: eur }, { k: "gas", t: "Gastos", a: "r", f: eur }, { k: "aho", t: "Ahorro", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "pfin", t: "Patrimonio al cierre", a: "r", f: (v) => `<b>${eur(v)}</b>` }, { k: "n", t: "Operaciones", a: "r" }] });
  $("#p-y").onchange = (e) => { P.y = +e.target.value; patrimonio(view, head); }; $("#p-0").onchange = (e) => { P.m0 = +e.target.value; patrimonio(view, head); }; $("#p-1").onchange = (e) => { P.m1 = +e.target.value; patrimonio(view, head); };
}
