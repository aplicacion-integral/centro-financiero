import { $, esc, eur, seur, pct, pc, num, round2 } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, opt, sgn, chip, toast, estadoChip, cabecera } from "../ui.js";
import { donut } from "../charts.js";
import { LISTAS, PRESUP_LISTAS } from "../db.js";
import { editConcepto } from "./basedatos.js";

export function renderPresupuesto(view) {
  const p = S.cat.ajustes.presupuesto, B = S.E.budget(p), now = new Date().getFullYear();
  const years = [...new Set([...S.E.L.map((x) => x.y), now])].sort((a, b) => b - a);
  const vp = p.verPor || "categoria", campo = LISTAS[vp].campo;
  const cls = Object.entries(B.factors[vp]).map(([k, o]) => ({ k, ...o, id: o.item.id, ajuste: o.item.ajuste, objetivo: o.item.objetivo, n: B.rows.filter((r) => r[campo] === k).length })).filter((r) => r.n || r.ajuste != null || r.objetivo != null);
  const sinClas = B.rows.filter((r) => !r[campo]); if (sinClas.length) cls.push({ k: "(sin clasificar)", baseConceptos: round2(sinClas.reduce((s, r) => s + r.base, 0)), resultante: round2(sinClas.reduce((s, r) => s + r.final, 0)), real: round2(sinClas.reduce((s, r) => s + r.real, 0)), factor: 1, n: sinClas.length, fixed: true });
  view.innerHTML = `${cabecera(`Presupuesto ${esc(B.para)}`, `<p class="hint" style="margin:0">Presupuesto para el año ${esc(B.para)}</p>`)}
  <div class="card"><div class="filters f5">
    <label class="sel">Año base (cálculo) <select id="pp-y">${opt(years.map((y) => [y, y]), B.yb)}</select></label>
    <label class="sel">Margen «por si acaso» <input id="pp-m" inputmode="decimal" value="${String(round2((p.margen || 0) * 100)).replace(".", ",")}"> </label>
    <label class="sel">Ingresos previstos ${esc(B.para)} (opcional) <input id="pp-i" inputmode="decimal" placeholder="${eur(B.ingProy)}" value="${typeof p.ingresosPrevistos === "number" ? String(p.ingresosPrevistos).replace(".", ",") : ""}"></label>
    <label class="sel">Orden de los conceptos <select id="pp-o">${opt(["Menor a mayor gasto", "Mayor a menor gasto"], p.orden)}</select></label>
    <label class="sel">Ver presupuesto por <select id="pp-v">${opt(PRESUP_LISTAS.map((l) => [l, LISTAS[l].s]), vp)}</select></label></div>
    <p class="hint">Margen en %. ${B.yb === now ? (B.pocos ? `El año base está en curso y tiene menos de 3 meses de datos: para no disparar el presupuesto, cada concepto se completa con lo gastado en ${esc(B.yb - 1)} en la parte del año que falta.` : `El año base está en curso: el gasto real se anualiza (×${B.fac.toFixed(3).replace(".", ",")}).`) : ""} El presupuesto se escribe por concepto; los ajustes por clasificación (en % o con un objetivo en €) se aplican encima.</p></div>
  <div class="grid kpis k4">
    ${kpi(`Gasto real ${esc(B.yb)}`, eur(B.realBase), B.yb === now ? "En lo que va de año" : "Año completo")}
    ${kpi("Base por conceptos", eur(B.baseTotal), `Proyección automática ${eur(B.proyTotal)}`)}
    ${kpi("Tras ajustes por clasificación", eur(B.subtotal), seur(B.subtotal - B.baseTotal) + " de ajuste")}
    ${kpi(`Presupuesto total ${esc(B.para)}`, eur(B.total), `Incluye margen ${pc(B.margen, 0)} (${eur(B.margenE)})`, "", "#FF6A13")}
    ${kpi("Ingresos previstos", eur(B.ingPrev), typeof p.ingresosPrevistos === "number" ? "Indicados por usted" : `Proyección de ${esc(B.yb)}`)}
    ${kpi("Ahorro previsto", seur(B.ahorroPrev), B.tasaPrev != null ? "Tasa de ahorro " + pc(B.tasaPrev) : "", sgn(B.ahorroPrev), "#73948E")}
    ${kpi("Gasto mensual previsto", eur(B.total / 12))}${kpi("Conceptos incluidos", B.rows.length)}
  </div>
  <div class="grid two">${card(`Por ${LISTAS[vp].t.toLowerCase()}`, `<div id="pp-c"></div><p class="hint">«Ajuste %» sube o baja todo lo de esa clasificación; «Objetivo €» fija la cifra y reparte en proporción. Se guarda en Ajustes › Clasificaciones.</p>`)}
    ${card("Reparto del presupuesto", donut(cls.map((c) => ({ k: c.k, v: c.resultante })), { center: String(B.para) }))}</div>
  ${card("Detalle por concepto", `<div id="pp-d"></div><p class="hint">Escriba un «Presupuesto manual» para fijar la cifra de un concepto; déjelo vacío para usar la proyección. Pulse el nombre para editar el concepto.</p>`)}`;
  const saveP = async (patch) => { await ctx.saveAjuste("presupuesto", { ...p, ...patch }); };
  $("#pp-y").onchange = (e) => saveP({ anoBase: +e.target.value }); $("#pp-o").onchange = (e) => saveP({ orden: e.target.value }); $("#pp-v").onchange = (e) => saveP({ verPor: e.target.value });
  $("#pp-m").onchange = (e) => { const v = num(e.target.value); saveP({ margen: v == null ? 0 : v / 100 }); };
  $("#pp-i").onchange = (e) => { const v = num(e.target.value); saveP({ ingresosPrevistos: v == null ? null : v }); };
  const inp = (name, id, v, ph = "", lab = "") => `<input class="cell" aria-label="${esc(lab || ({ presupuesto: "Presupuesto", ajuste: "Ajuste %", objetivo: "Objetivo €" }[name] || name))}" data-f="${name}" data-id="${esc(id)}" inputmode="decimal" placeholder="${esc(ph)}" value="${v != null ? esc(String(name === "ajuste" ? round2(v * 100) : v).replace(".", ",")) : ""}">`;
  mountTable($("#pp-c"), { rows: cls, sort: { k: "resultante", d: -1 },
    cols: [{ k: "k", t: "Clasificación", f: (v) => `<b>${esc(v)}</b>` }, { k: "n", t: "Conc.", a: "r" }, { k: "real", t: `Real ${esc(B.yb)}`, a: "r", f: eur }, { k: "baseConceptos", t: "Base conceptos", a: "r", f: eur },
      { k: "ajuste", t: "Ajuste %", a: "r", nos: 1, f: (v, r) => (r.fixed ? "" : inp("ajuste", r.id, v, "0")) }, { k: "objetivo", t: "Objetivo €", a: "r", nos: 1, f: (v, r) => (r.fixed ? "" : inp("objetivo", r.id, v, "—")) },
      { k: "resultante", t: `Presupuesto ${esc(B.para)}`, a: "r", f: (v) => `<b>${eur(v)}</b>` }, { k: "desviacion", t: "Desv. objetivo", a: "r", f: (v) => (v == null ? "" : `<span style="color:${sgn(-v)}">${seur(v)}</span>`) }],
    foot: (c) => ({ k: "<b>Total</b>", real: `<b>${eur(cls.reduce((s, r) => s + r.real, 0))}</b>`, baseConceptos: `<b>${eur(B.baseTotal)}</b>`, resultante: `<b>${eur(B.subtotal)}</b>` }[c.k]) });
  $("#pp-c").addEventListener("change", async (e) => { const t = e.target; if (!t.dataset.id) return; const it = S.recs.find((r) => r.id === t.dataset.id); const v = num(t.value);
    await ctx.saveItem("clasif", { ...it, [t.dataset.f]: v == null ? null : t.dataset.f === "ajuste" ? v / 100 : v }); toast("Ajuste guardado"); });
  mountTable($("#pp-d"), { rows: B.rows, search: true,
    cols: [{ k: "concepto", t: "Concepto", f: (v, r) => `<a class="lnk" data-c="${esc(v)}">${esc(v)}</a><small>${esc(r.categoria)} · ${esc(r.periodicidad)}</small>` }, { k: "estado", t: "Estado", f: estadoChip },
      { k: "just", t: "Justificación", f: (v, r) => `<small class="just">${esc(v)}</small>` }, { k: "real", t: `Real ${esc(B.yb)}`, a: "r", f: eur }, { k: "ant", t: `Real ${esc(B.yb - 1)}`, a: "r", f: eur },
      { k: "variacion", t: "Var.", a: "r", f: (v) => (v == null ? "" : pct(v, 0)) }, { k: "origen", t: "Origen", f: (v) => chip(v, v === "Suscripción" ? "i" : v === "Concepto en pausa" ? "w" : "n") }, { k: "proy", t: "Proyección", a: "r", f: eur },
      { k: "manual", t: "Presupuesto manual", a: "r", nos: 1, f: (v, r) => `<input class="cell" data-m="${esc(r.concepto)}" inputmode="decimal" placeholder="—" value="${v != null ? String(v).replace(".", ",") : ""}">` },
      { k: "factor", t: "Ajuste clasif.", a: "r", f: (v) => (Math.abs(v - 1) < 1e-7 ? "" : pct(v - 1, 1)) }, { k: "final", t: `Presupuesto ${esc(B.para)}`, a: "r", f: (v) => `<b>${eur(v)}</b>` },
      { k: "dif", t: "Dif. vs real", a: "r", f: (v) => `<span style="color:${sgn(-v)}">${seur(v)}</span>` }, { k: "peso", t: "Peso", a: "r", f: (v) => pc(v) }],
    foot: (c) => ({ concepto: "<b>Subtotal</b>", real: `<b>${eur(B.rows.reduce((s, r) => s + r.real, 0))}</b>`, proy: `<b>${eur(B.proyTotal)}</b>`, final: `<b>${eur(B.subtotal)}</b>` }[c.k]) });
  const d = $("#pp-d");
  d.addEventListener("change", async (e) => { const t = e.target; if (!t.dataset.m) return; const c = S.cat.concepto.get(t.dataset.m); const v = num(t.value); await ctx.saveItem("concepto", { ...c, presupuesto: v == null ? null : v }); toast("Presupuesto guardado"); });
  d.addEventListener("click", (e) => { const a = e.target.closest("a[data-c]"); if (a) { e.stopPropagation(); editConcepto(S.cat.concepto.get(a.dataset.c)); } });
}
