import { historia } from "./bancos.js";
import { $, esc, eur, seur, pct, pc, fdate, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, opt, sgn, OK, RED, MES3, yearOpts, cabecera, modal, estadoChip, chip, testigo } from "../ui.js";
import { combo, donut, PIE } from "../charts.js";
import { LISTAS } from "../db.js";
import { patrimonioReal } from "../inflacion.js";
import { serieIndice, datosDe, asegurar, TABLAS } from "../ipc.js";
import { toast } from "../ui.js";

const DIMS = [["categoria", "Categoría"], ["naturaleza", "Naturaleza económica"], ["tipoOp", "Tipo de operación"], ["grupo", "Grupo contable"], ["periodicidad", "Periodicidad"], ["fv", "Fijo / variable"], ["concepto", "Concepto"], ["cuenta", "Cuenta"], ["transaccion", "Transacción"]];
let A0 = new Date().getFullYear();   // año en curso al fijar los años por defecto (si cambia y no se tocaron, se siguen)
const A = { dim: "categoria", trans: "Gasto", y: new Date().getFullYear(), cuenta: "", mes: -1 }, BK = { y: new Date().getFullYear(), cuenta: "", grp: "tipoCuenta", ocultarBaja: false, tipo: "gas", modo: "neto", dim: "cuenta", ioCuenta: "" }, P = { y: new Date().getFullYear(), m0: 0, m1: 11 };
const years = () => [...new Set(S.E.L.map((x) => x.y))];
export function renderAnalisis(view, sub = "general") {
  { const a = new Date().getFullYear(); if (a !== A0) { if (A.y === A0) A.y = a; if (BK.y === A0) BK.y = a; A0 = a; } }
  const head = cabecera({ general: "Categorías", bancos: "Cuentas", patrimonio: "Patrimonio" }[sub] || "Análisis");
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
    <div class="grid kpis k4">${kpi(`Total ${A.trans.toLowerCase()} ${A.y}`, fm(R.tot))}${kpi("Operaciones", R.xs.length)}${kpi("Media mensual", fm(R.tot / R.mesesT), `${fmtMeses(R.mesesT)} meses`)}${kpi(`Elementos de «${dimT}»`, R.list.length)}</div>
    <div class="grid two">${card(`Reparto por ${dimT.toLowerCase()} · ${A.mes < 0 ? A.y : MESES[A.mes] + " " + A.y}`, donut(donutItems, { center: A.trans, key: "reparto-" + A.trans }))}
    ${card("Evolución mensual", combo({ key: "evolucion", labels: MES3, suma: { n: R.mesesT || 12 }, bars: R.list.slice(0, 8).map((r, i) => ({ name: r.k, color: PIE[i], values: r.m })) , lines: [{ name: "Total", color: "#D92D20", values: R.col }] }))}</div>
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
  const hist = BK.cuenta ? historia(BK.cuenta).filter((x) => x.y === BK.y).reverse() : [];
  const G = { tipoCuenta: "Tipo de cuenta", estado: "Estado", entidad: "Entidad", "": "Sin agrupar" };
  const grp = BK.grp ? { key: (r) => r[BK.grp] || "(sin dato)", label: (k, g) => `${esc(k)} <small class="gsub">${g.length} cuenta${g.length === 1 ? "" : "s"}</small>`,
    sums: { ini: (g) => eur(g.reduce((s, r) => s + r.ini, 0)), ent: (g) => eur(g.reduce((s, r) => s + r.ent, 0)), sal: (g) => eur(g.reduce((s, r) => s + r.sal, 0)), fin: (g) => eur(g.reduce((s, r) => s + r.fin, 0)), n: (g) => g.reduce((s, r) => s + r.n, 0) } } : null;
  const shown = BK.ocultarBaja ? rows.filter((r) => r.estado !== "Baja") : rows;
  if (BK.ioCuenta && !shown.some((c) => c.nombre === BK.ioCuenta)) BK.ioCuenta = "";
  view.innerHTML = `${head}<div class="filters f3"><label class="sel">Año <select id="b-y">${yearOpts(years(), BK.y)}</select></label>
    <label class="sel">Agrupar por <select id="b-g">${opt(Object.entries(G), BK.grp)}</select></label><label class="chk"><input type="checkbox" id="b-o" ${BK.ocultarBaja ? "checked" : ""}> Ocultar cuentas de baja</label></div>
    <div class="grid kpis k4">${kpi("Saldo a 01/01", eur(tot("ini")))}${kpi("Entradas del año", eur(tot("ent")), "Incluye traspasos", OK)}${kpi("Salidas del año", eur(tot("sal")), "Incluye traspasos", RED, "#D92D20")}${kpi("Saldo actual / al cierre", eur(tot("fin")), seur(tot("fin") - tot("ini")), "", "#003C32")}</div>
    ${card("Resumen por cuenta (movimientos brutos, con traspasos)", `<div id="b-r"></div>`)}
    ${card("Actividad por cuenta: gastos e ingresos", ioCard(shown))}
    ${card("Saldo a fin de cada mes", `<div id="b-m"></div>`)}
    ${card("Evolución de los saldos", combo({ key: "saldos", labels: MES3, lines: act.slice(0, 7).map((r, i) => ({ name: r.nombre, color: PIE[i], values: r.months.map((m) => m?.saldo ?? null) })) }))}
    ${card("Detalle de una cuenta", `<div class="filters"><select id="b-c">${opt(rows.map((r) => r.nombre), BK.cuenta)}</select></div>
      ${det ? `<div class="grid kpis k4">${kpi("Saldo 01/01", eur(det.ini))}${kpi("Entradas", eur(det.ent), "", OK)}${kpi("Salidas", eur(det.sal), "", RED, "#D92D20")}${kpi("Saldo", eur(det.fin))}</div>
      ${combo({ labels: MES3, bars: [{ name: "Entradas", color: "#73948E", values: det.months.map((m) => m?.ent ?? null) }, { name: "Salidas", color: "#003C32", values: det.months.map((m) => (m ? -m.sal : null)) }], lines: [{ name: "Saldo", color: "#FF6A13", values: det.months.map((m) => m?.saldo ?? null) }] })}<div id="b-h"></div>` : ""}`)}`;
  mountTable($("#b-r"), { rows: shown, sort: { k: "fin", d: -1 }, search: true, group: grp, onRow: (r) => { BK.cuenta = r.nombre; bancos(view, head); },
    cols: [{ k: "nombre", t: "Cuenta", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.tipoCuenta || "")}</small>` }, { k: "estado", t: "Estado", f: estadoChip }, { k: "ini", t: "Saldo 01/01", a: "r", f: eur },
      { k: "ent", t: "Entradas", a: "r", f: eur }, { k: "sal", t: "Salidas", a: "r", f: eur }, { k: "fin", t: "Saldo", a: "r", f: (v) => `<b>${eur(v)}</b>` }, { k: "var", t: "Variación", a: "r", s: (r) => r.fin - r.ini, f: (v, r) => `<span style="color:${sgn(r.fin - r.ini)}">${seur(r.fin - r.ini)}</span>` }, { k: "n", t: "Mov.", a: "r" }, { k: "peso", t: "Peso", a: "r", f: (v) => pc(v) }],
    foot: (c) => ({ nombre: "<b>Total</b>", ini: `<b>${eur(tot("ini"))}</b>`, ent: `<b>${eur(tot("ent"))}</b>`, sal: `<b>${eur(tot("sal"))}</b>`, fin: `<b>${eur(tot("fin"))}</b>`, n: `<b>${tot("n")}</b>` }[c.k]) });
  mountTable($("#b-m"), { rows: act, group: grp ? { key: grp.key, label: grp.label, sums: Object.fromEntries(MES3.map((m, i) => ["m" + i, (g) => g.some((r) => r.months[i]) ? eur(g.reduce((s, r) => s + (r.months[i]?.saldo || 0), 0)).replace(" €", "") : ""])) } : null, cols: [{ k: "nombre", t: "Cuenta", f: (v) => `<b>${esc(v)}</b>` }, ...MES3.map((m, i) => ({ k: "m" + i, t: m, a: "r", s: (r) => r.months[i]?.saldo, f: (v, r) => (r.months[i] ? eur(r.months[i].saldo).replace(" €", "") : "") }))],
    foot: (c) => (c.k === "nombre" ? "<b>Patrimonio</b>" : (() => { const i = +c.k.slice(1); const v = act.reduce((s, r) => s + (r.months[i]?.saldo || 0), 0); return act.some((r) => r.months[i]) ? `<b>${eur(v).replace(" €", "")}</b>` : ""; })()) });
  mountIO(view, head, shown, grp);
  if (det) mountTable($("#b-h"), { rows: hist, search: true, pageSize: 50, onRow: (x) => ctx.editar(x.id), empty: "Sin movimientos en el año.",
    cols: [{ k: "fecha", t: "Fecha", f: (v, x) => `${fdate(v)} <small>${x.hora}</small>`, s: (x) => x.st }, { k: "concepto", t: "Concepto", f: (v, x) => `<b>${esc(x.r.titulo || v)}</b><small>${esc(v)}</small>` }, { k: "flow", t: "Importe", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "saldo", t: S.cat.cuenta.get(BK.cuenta)?.tipoCuenta === "Corretaje" ? "Aportado acumulado" : "Saldo", a: "r", f: eur }] });
  $("#b-y").onchange = (e) => { BK.y = +e.target.value; bancos(view, head); }; $("#b-g").onchange = (e) => { BK.grp = e.target.value; bancos(view, head); }; $("#b-o").onchange = (e) => { BK.ocultarBaja = e.target.checked; bancos(view, head); }; const bc = $("#b-c"); if (bc) bc.onchange = (e) => { BK.cuenta = e.target.value; bancos(view, head); };
}
// ---------------------------------------------------------------- actividad por cuenta (netos o brutos)
// Netos: solo lo que es ingreso o gasto para el patrimonio (transacciones que suman o restan); excluye traspasos entre
// cuentas, compras y ventas de inversión y demás movimientos internos. Brutos: todas las entradas o salidas de la cuenta.
// «Toda la actividad»: entradas en positivo y salidas en negativo.
const esNeto = (x) => S.E.isGas(x) || S.E.isIng(x);
function movsIO(cuentas, y, tipo, modo) {
  return cuentas.flatMap((n) => S.E.history(n)).filter((x) => x.y === y && (modo === "neto"
    ? (tipo === "gas" ? S.E.isGas(x) : tipo === "ing" ? S.E.isIng(x) : esNeto(x))
    : tipo === "gas" ? x.flow < 0 : tipo === "ing" ? x.flow > 0 : true));
}
const valIO = (x, tipo) => (tipo === "todo" ? x.flow : x.imp);
const claveIO = (x, dim) => (dim === "cuenta" ? x.cuenta : dim === "categoria" ? x.categoria || "(sin categoría)" : x.concepto || "(sin concepto)");
const r2c = (v) => Math.round(v * 100) / 100;
function filasIO(cuentas, y, tipo, modo, dim) {
  const m = new Map();
  for (const x of movsIO(cuentas, y, tipo, modo)) { const k = claveIO(x, dim); if (!m.has(k)) m.set(k, { nombre: k, meses: Array(12).fill(0), total: 0, n: 0, categoria: x.categoria || "(sin categoría)", tipoCuenta: "", interno: !esNeto(x) });
    const o = m.get(k), v = valIO(x, tipo); o.meses[x.m] += v; o.total += v; o.n++; if (esNeto(x)) o.interno = false; }
  const tipos = new Map(S.E.cuentas.map((c) => [c.nombre, c]));
  return [...m.values()].map((o) => ({ ...o, meses: o.meses.map(r2c), total: r2c(o.total), ...(dim === "cuenta" ? { tipoCuenta: tipos.get(o.nombre)?.tipoCuenta || "", estado: tipos.get(o.nombre)?.estado, entidad: tipos.get(o.nombre)?.entidad } : {}) }));
}
const mesesTranscurridos = (y) => S.E.mesesDe(y);   // criterio único: ver E.mesesDe
export const fmtMeses = (n) => (Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : n.toFixed(1).replace(".", ","));
const NOMIO = { gas: "Gastos", ing: "Ingresos", todo: "Actividad" };
function ioCard(shown) {
  const y = BK.y, io = BK, ctas = io.ioCuenta ? [io.ioCuenta] : shown.map((c) => c.nombre), nm = mesesTranscurridos(y) || 1;
  const tot = (tipo, modo) => movsIO(ctas, y, tipo, modo).reduce((a, x) => a + valIO(x, tipo), 0);
  let kpis;
  if (io.tipo === "todo") { const e = tot("ing", io.modo), sl = tot("gas", io.modo), q = io.modo === "neto" ? ["Ingresos", "Gastos"] : ["Entradas", "Salidas"];
    kpis = `${kpi(`${q[0]} ${y}`, eur(e), io.modo === "neto" ? "Netos" : "Brutos", OK)}${kpi(`${q[1]} ${y}`, eur(sl), io.modo === "neto" ? "Netos" : "Brutos", RED)}
      ${kpi("Resultado", seur(e - sl), `${q[0].toLowerCase()} − ${q[1].toLowerCase()}`, sgn(e - sl), "#FF6A13")}${kpi("Media mensual", seur((e - sl) / nm), `÷ ${fmtMeses(nm)} meses`)}`; }
  else { const nom = NOMIO[io.tipo], tN = tot(io.tipo, "neto"), tB = tot(io.tipo, "bruto");
    kpis = `${kpi(`${nom} netos ${y}`, eur(tN), "Sin traspasos ni operaciones de inversión", io.tipo === "gas" ? RED : OK, io.modo === "neto" ? "#FF6A13" : "")}
      ${kpi(`${io.tipo === "gas" ? "Salidas" : "Entradas"} brutas ${y}`, eur(tB), "Todo lo que " + (io.tipo === "gas" ? "sale de" : "entra en") + (io.ioCuenta ? " la cuenta" : " las cuentas"), "", io.modo === "bruto" ? "#FF6A13" : "")}
      ${kpi("Movimientos internos", eur(tB - tN), "Traspasos entre sus cuentas, compras y ventas de inversión…")}
      ${kpi("Media mensual", eur((io.modo === "neto" ? tN : tB) / nm), `÷ ${fmtMeses(nm)} meses`)}`; }
  // gráfico: por cuenta (brutos frente a netos) o mes a mes del desglose elegido
  let ch = "";
  if (io.dim === "cuenta" && io.tipo !== "todo") {
    const B = new Map(filasIO(ctas, y, io.tipo, "bruto", "cuenta").map((r) => [r.nombre, r.total])), N = new Map(filasIO(ctas, y, io.tipo, "neto", "cuenta").map((r) => [r.nombre, r.total]));
    const orden = [...B.keys()].sort((a, b) => B.get(b) - B.get(a)).slice(0, 12);
    if (orden.length) ch = combo({ key: "io-" + io.tipo, labels: orden, bars: [{ name: "Brutos", color: "#B9BEC4", values: orden.map((k) => B.get(k)) }, { name: "Netos", color: io.tipo === "gas" ? "#FF6A13" : "#003C32", values: orden.map((k) => N.get(k) || 0) }] });
  } else {
    const F = filasIO(ctas, y, io.tipo, io.modo, io.dim).sort((a, b) => Math.abs(b.total) - Math.abs(a.total)), top = F.slice(0, 6), resto = F.slice(6);
    const series = top.map((r, i) => ({ name: r.nombre, color: PIE[i], values: r.meses }));
    if (resto.length) series.push({ name: "Resto", color: "#D9DDE1", values: MES3.map((_, i) => r2c(resto.reduce((a, r) => a + r.meses[i], 0))) });
    if (series.length) ch = combo({ key: `io-${io.dim}-${io.tipo}`, labels: MES3, suma: { n: nm }, bars: series });
  }
  return `<div class="filters f3"><label class="sel">Cuenta <select id="io-c">${opt([["", "Todas las cuentas"], ...shown.map((c) => [c.nombre, c.nombre])], io.ioCuenta || "")}</select></label>
      <label class="sel">Ver <select id="io-t">${opt([["gas", "Gastos (salidas)"], ["ing", "Ingresos (entradas)"], ["todo", "Toda la actividad (entradas y salidas)"]], io.tipo)}</select></label>
      <label class="sel">Importes <select id="io-m">${opt([["neto", "Netos (sin movimientos internos)"], ["bruto", "Brutos (con movimientos internos)"]], io.modo)}</select></label>
      <label class="sel">Desglosar por <select id="io-d">${opt([["cuenta", "Cuenta"], ["categoria", "Categoría"], ["concepto", "Concepto (agrupado por categoría)"]], io.dim)}</select></label></div>
    <div class="grid kpis k4">${kpis}</div>${ch}<div id="b-io"></div>
    <p class="hint">Netos: solo los movimientos que son ingreso o gasto para su patrimonio. Brutos: todo lo que entra o sale de ${io.ioCuenta ? "la cuenta" : "cada cuenta"}, incluidos los traspasos entre sus cuentas y las compras y ventas de inversión (movimientos internos, que no cambian el patrimonio)${io.tipo === "todo" ? ". En «Toda la actividad» las entradas van en positivo y las salidas en negativo" : ""}. Pulse una fila para ver sus movimientos.</p>`;
}
function mountIO(view, head, shown, grpCta) {
  const y = BK.y, io = BK, ctas = io.ioCuenta ? [io.ioCuenta] : shown.map((c) => c.nombre), nm = mesesTranscurridos(y) || 1;
  const rows = filasIO(ctas, y, io.tipo, io.modo, io.dim), tot = rows.reduce((a, r) => a + r.total, 0), totAbs = rows.reduce((a, r) => a + Math.abs(r.total), 0);
  const firm = io.tipo === "todo", f2 = (v) => (v ? (firm ? seur(v) : eur(v)).replace(" €", "") : ""), fT = (v) => (firm ? `<span style="color:${sgn(v)}">${seur(v)}</span>` : eur(v));
  rows.forEach((r) => { r.media = r.total / nm; r.peso = totAbs ? Math.abs(r.total) / totAbs : 0; MES3.forEach((_, i) => (r["m" + i] = r.meses[i])); });
  const sumas = (g) => Object.fromEntries([...MES3.map((_, i) => ["m" + i, (gg) => `<b>${f2(r2c(gg.reduce((a, r) => a + r["m" + i], 0)))}</b>`]), ["total", (gg) => `<b>${fT(r2c(gg.reduce((a, r) => a + r.total, 0)))}</b>`]]);
  const grp = io.dim === "cuenta" ? (grpCta ? { key: grpCta.key, label: grpCta.label, sums: sumas() } : null)
    : io.dim === "concepto" ? { key: (r) => r.categoria, label: (k, g) => `${esc(k)} <small class="gsub">${g.length} concepto${g.length === 1 ? "" : "s"}</small>`, sums: sumas() } : null;
  const nomCol = { cuenta: "Cuenta", categoria: "Categoría", concepto: "Concepto" }[io.dim];
  mountTable($("#b-io", view), { rows, sort: { k: "total", d: firm ? 1 : -1 }, search: io.dim !== "cuenta", state: (BK.ioTabla ||= {}), empty: `Sin movimientos en ${y}.`, group: grp,
    onRow: (r) => { const xs = movsIO(ctas, y, io.tipo, io.modo).filter((x) => claveIO(x, io.dim) === r.nombre).sort((a, b) => b.st - a.st);
      modal(`${esc(r.nombre)} · ${io.ioCuenta ? esc(io.ioCuenta) + " · " : ""}${io.tipo === "todo" ? `actividad ${io.modo === "neto" ? "neta" : "bruta"}` : `${NOMIO[io.tipo].toLowerCase()} ${io.modo === "neto" ? "netos" : "brutos"}`} ${y}`, `<div id="io-x"></div>`, { wide: true, onMount: (d) => mountTable(d.querySelector("#io-x"), { rows: xs, search: true, pageSize: 50, onRow: (x) => { d.close(); ctx.editar(x.id); },
        cols: [{ k: "fecha", t: "Fecha", f: fdate, s: (x) => x.st }, { k: "cuenta", t: "Cuenta" }, { k: "concepto", t: "Concepto", f: (v, x) => `<b>${esc(x.r.titulo || v)}</b><small>${esc(v)}${esNeto(x) ? "" : " · movimiento interno"}</small>` }, { k: "imp", t: "Importe", a: "r", f: (v, x) => `<span style="color:${sgn(x.flow)}">${seur(x.flow)}</span>` }],
        foot: (c) => (c.k === "fecha" ? "<b>Total</b>" : c.k === "imp" ? `<b>${fT(r.total)}</b>` : "") }) }); },
    cols: [{ k: "nombre", t: nomCol, f: (v, r) => `<b>${esc(v)}</b>${io.dim === "cuenta" ? `<small>${esc(r.tipoCuenta || "")}</small>` : r.interno ? `<small>movimiento interno</small>` : ""}` }, ...MES3.map((m, i) => ({ k: "m" + i, t: m, a: "r", f: f2 })),
      { k: "total", t: "Total", a: "r", f: (v) => `<b>${fT(v)}</b>` }, { k: "media", t: "Media/mes", a: "r", f: (v) => (firm ? seur(v) : eur(v)) }, { k: "peso", t: "Peso", a: "r", f: (v) => pc(v) }],
    foot: (c) => (c.k === "nombre" ? "<b>Total</b>" : c.k === "total" ? `<b>${fT(r2c(tot))}</b>` : c.k === "media" ? `<b>${firm ? seur(tot / nm) : eur(tot / nm)}</b>` : c.k === "peso" ? "" : `<b>${f2(r2c(rows.reduce((a, r) => a + r[c.k], 0)))}</b>`) });
  const re = (k) => (e) => { BK[k] = e.target.value; BK.ioTabla = Object.create(null); bancos(view, head); };
  $("#io-t", view).onchange = re("tipo"); $("#io-m", view).onchange = re("modo"); $("#io-d", view).onchange = re("dim"); $("#io-c", view).onchange = re("ioCuenta");
}
function patrimonio(view, head) {
  const E = S.E, R = E.patrimony(P.y, Math.min(P.m0, P.m1), Math.max(P.m0, P.m1));
  view.innerHTML = `${head}<div class="filters f3"><label class="sel">Año <select id="p-y">${yearOpts(years(), P.y)}</select></label>
    <label class="sel">Desde <select id="p-0">${opt(MESES.map((m, i) => [i, m]), P.m0)}</select></label><label class="sel">Hasta <select id="p-1">${opt(MESES.map((m, i) => [i, m]), P.m1)}</select></label></div>
    <div class="grid kpis k4">${kpi(`Patrimonio a ${fdate(R.prev)}`, eur(R.pini))}${kpi(`Patrimonio a ${fdate(R.b)}`, eur(R.pfin), "", "", "#003C32")}
      ${kpi("Variación", seur(R.varia), R.variaPct != null ? pct(R.variaPct, 1) : "", sgn(R.varia), "#003C32")}${kpi("Ahorro del periodo", seur(R.aho), R.ing > 0 ? "Tasa " + pc(R.aho / R.ing) : "", sgn(R.aho), "#73948E")}</div>
    <div class="grid two">${card("¿De dónde viene la variación?", `<ul class="rows">
        <li><div><b>Ingresos</b><small>Sin no procesables</small></div><span class="amt" style="color:${OK}">${seur(R.ing)}</span></li>
        <li><div><b>Gastos</b><small>Sin no procesables</small></div><span class="amt" style="color:${RED}">${seur(-R.gas)}</span></li>
        <li><div><b>Ganancia / pérdida de las inversiones</b><small>Valor de las cuentas de corretaje sin sus aportaciones</small></div><span class="amt" style="color:${sgn(R.inversion)}">${seur(R.inversion)}</span></li>
        ${Math.abs(R.otros) > 0.004 ? `<li><div><b>Otros ajustes</b><small>No procesables sin pareja y diferencias</small></div><span class="amt">${seur(R.otros)}</span></li>` : ""}
        <li><div><b>Variación del patrimonio</b></div><span class="amt"><b style="color:${sgn(R.varia)}">${seur(R.varia)}</b></span></li></ul>`)}
      ${card("Composición por tipo de cuenta", donut(R.porTipo, { center: "Patrimonio" }))}</div>
    ${card("Evolución mensual", combo({ labels: R.months.map((m) => MES3[m.m]), bars: [{ name: "Ahorro del mes", color: (v) => (v >= 0 ? "#73948E" : "#D92D20"), values: R.months.map((m) => (m.fut ? null : m.aho)) }], lines: [{ name: "Patrimonio", color: "#003C32", values: R.months.map((m) => (m.fut ? null : m.pfin)) }] }))}
    ${card("Patrimonio descontando la inflación", `<div id="p-real"></div>`)}
    ${card("Patrimonio por años", `<div id="p-a"></div>`)}`;
  realCard($("#p-real"), view, head);
  mountTable($("#p-a"), { rows: R.multi, sort: { k: "y", d: -1 }, cols: [{ k: "y", t: "Año", f: (v) => `<b>${v}</b>` }, { k: "ing", t: "Ingresos", a: "r", f: eur }, { k: "gas", t: "Gastos", a: "r", f: eur }, { k: "aho", t: "Ahorro", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "pfin", t: "Patrimonio al cierre", a: "r", f: (v) => `<b>${eur(v)}</b>` }, { k: "n", t: "Operaciones", a: "r" }] });
  $("#p-y").onchange = (e) => { P.y = +e.target.value; patrimonio(view, head); }; $("#p-0").onchange = (e) => { P.m0 = +e.target.value; patrimonio(view, head); }; $("#p-1").onchange = (e) => { P.m1 = +e.target.value; patrimonio(view, head); };
}

// Patrimonio en euros constantes (últimos 36 meses)
function realCard(el, view, head) {
  // 2.29.0: con la serie mensual del índice de la provincia elegida en Salud financiera (Nacional si no se elige), consultada
  // automáticamente al INE; si aún no está, la serie nacional descargada antes (ajuste «ipc») o una estimación con el IPC anual
  const E = S.E, prov = S.cat.ajustes.indicadores?.ipcProvincia || "Nacional", sp = serieIndice(prov), dp = datosDe(prov);
  const hoy = new Date(), desde = (() => { const d = new Date(hoy.getFullYear(), hoy.getMonth() - 37, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })(), hasta = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const usaProv = sp.length >= 13;
  const I = usaProv ? { serie: sp, consultado: dp?.consultado } : S.cat.ajustes.ipc || {}, anual = S.cat.ajustes.indicadores?.ipc ?? 0, R = patrimonioReal(E, I, anual, 36);
  if (!realCard._pedido?.has(prov) && navigator.onLine) { (realCard._pedido = realCard._pedido || new Set()).add(prov); const vigente = testigo(), pr = asegurar(prov, desde, hasta); (realCard._pend = realCard._pend || new Map()).set(prov, pr); pr.finally(() => realCard._pend.delete(prov)).catch(() => {});
    pr.then((n) => { if (!vigente()) return realCard._pedido.delete(prov); if (n && el.isConnected) realCard(el, view, head); }).catch(() => { if (!vigente()) realCard._pedido.delete(prov); }); }
  // Q-09: vuelta a la pantalla con la consulta de antes aún en curso: se repinta cuando termine
  else if (realCard._pend?.has(prov)) { const vig = testigo(); realCard._pend.get(prov).then((n) => { if (n && vig() && el.isConnected) realCard(el, view, head); }, () => {}); }
  const ref = `${MESES[+R.ref.slice(5) - 1].toLowerCase()} de ${R.ref.slice(0, 4)}`;
  el.innerHTML = `${R.estimado ? `<p class="banner warn">Estimación: no se ha descargado la serie del IPC, así que se supone una inflación constante del ${pc(anual, 1)} anual (el IPC de Análisis › Salud financiera). Descargue la serie del INE para usar la inflación real de cada mes.</p>` : ""}
    <div class="grid kpis k4">${kpi("Patrimonio hoy", eur(R.pts[R.pts.length - 1].nominal), `En euros de ${ref}`)}
      ${kpi("Variación nominal (12 meses)", R.varNom12 == null ? "—" : pct(R.varNom12, 1), R.hace12 ? `Desde ${eur(R.hace12.nominal)}` : "", sgn(R.varNom12))}
      ${kpi("Variación real (12 meses)", R.varReal12 == null ? "—" : pct(R.varReal12, 1), "Descontada la inflación", sgn(R.varReal12), "#003C32")}
      ${kpi("Efecto de la inflación en 12 meses", R.perdida12 == null ? "—" : eur(R.perdida12), R.hace12 ? `Lo que habría que añadir a los ${eur(R.hace12.nominal)} de hace 12 meses para conservar su poder de compra` : "", R.perdida12 > 0 ? RED : "")}</div>
    ${combo({ key: "pat-real", labels: R.pts.map((p) => `${MES3[+p.mes.slice(5) - 1]} ${p.mes.slice(2, 4)}`), lines: [{ name: "Nominal", color: "#55595E", values: R.pts.map((p) => p.nominal), puntos: false, dash: true }, { name: `Real (euros de ${ref})`, color: "#003C32", values: R.pts.map((p) => p.real), puntos: false, width: 2.6 }], sinCero: true, height: 260 })}
    <p class="hint">Real = patrimonio de cada fin de mes × IPC de ${ref} ÷ IPC de ese mes. ${R.estimado ? "" : `Fuente: INE, índice general ${usaProv ? `de ${esc(prov)} (tabla ${TABLAS.provincias}, base 2025)` : "nacional (tabla 24077, descargada antes)"}, consultado el ${esc(String(I.consultado || "").slice(0, 10).split("-").reverse().join("/"))}; último dato: ${ref}${R.pts.some((p) => p.provisional) ? ". Los meses posteriores se valoran con el último índice publicado" : ""}.`} La provincia se elige en Análisis › Salud financiera.</p>
    <div class="btns"><button id="p-ipc">${R.estimado ? "Consultar" : "Actualizar"} el IPC de ${esc(prov)} (INE)</button></div>`;
  $("#p-ipc").onclick = async (e) => { const vig = testigo(); e.target.disabled = true; e.target.textContent = "Consultando el INE…";
    try { await asegurar(prov, desde, hasta, { forzar: true }); toast(`IPC de ${prov} actualizado`); if (vig() && el.isConnected) realCard(el, view, head); }
    catch (err) { toast("No se ha podido consultar el INE: " + (err.message || err)); if (vig()) { e.target.disabled = false; e.target.textContent = "Reintentar"; } } };
}
