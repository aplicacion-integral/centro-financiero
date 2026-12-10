// Resumen para la declaración de la Renta: cifras del año anotadas en la aplicación, agrupadas como las pide el IRPF.
import { $, $$, esc, eur, seur, fdate } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, chip, mountTable, sgn, toast } from "../ui.js";
import { resumenRenta, conceptosIntereses } from "../renta.js";

const RN = { y: new Date().getFullYear() - 1 };
const AEAT_FIFO = "https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2024/c11-ganancias-perdidas-patrimoniales/determinacion-importe-ganancias-perdidas-patrimon-especificas/transmisiones-onerosas-valores-admitidos-negociacion/general-transmisiones-onerosas-valores-cotizados.html";
const AEAT_PERD = "https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/ganancias-perdidas-patrimoniales-que-no-bi/perdidas-patrimoniales-que-no-se-tales.html";

export function renderRenta(view) {
  const E = S.E, cfg = S.cat.ajustes.renta || {};
  const anos = [...new Set([...E.L.map((x) => x.y), ...E.ops.map((o) => +o.fecha.slice(0, 4))])].sort((a, b) => b - a);
  if (!anos.includes(RN.y) && anos.length) RN.y = anos.find((a) => a < new Date().getFullYear()) ?? anos[0];
  const R = resumenRenta(E, RN.y, cfg);
  const ingConc = E.conceptos.filter((c) => c.transaccion === "Ingreso").map((c) => c.nombre), gasConc = E.conceptos.filter((c) => c.transaccion === "Gasto").map((c) => c.nombre);
  view.innerHTML = `<div class="pagehead"><h1>Resumen para la Renta</h1><div class="filters" style="margin:0"><label class="sel">Ejercicio <select id="rn-y">${opt(anos.map((a) => [String(a), String(a)]), String(RN.y))}</select></label></div></div>
    <div class="banner">Cifras del ejercicio ${RN.y} según lo anotado en la aplicación, para cotejarlas con los datos fiscales y el borrador de la Agencia Tributaria. No sustituye al borrador ni es asesoramiento fiscal: lo que vale es lo que comunican los bancos y brókeres a Hacienda.</div>
    <div class="grid kpis k4">${kpi("Intereses", eur(R.intereses.total), `${R.intereses.n} abonos`, "", "#003C32")}${kpi("Dividendos", eur(R.dividendos.bruto), `${R.dividendos.lista.length} cobros`, "", "#73948E")}${kpi("Ganancias y pérdidas", seur(R.saldoGP), `${R.ventas.length} ventas`, sgn(R.saldoGP), "#FF6A13")}${kpi("Retenciones anotadas", eur(R.retenciones.total), R.retenciones.n ? `${R.retenciones.n} cargos` : "Ningún concepto elegido")}</div>
    ${card("Rendimientos del capital mobiliario: intereses", `${R.intereses.n ? `<ul class="rows">${Object.entries(R.intereses.porCuenta).map(([c, v]) => `<li><div><b>${esc(c)}</b></div><span class="amt">${eur(v)}</span></li>`).join("")}</ul>` : `<p class="hint">No hay intereses anotados en ${RN.y} con los conceptos elegidos.</p>`}
      <details class="mt"><summary>Conceptos que cuentan como intereses (${R.conceptosInt.length})</summary><p class="hint">${Array.isArray(cfg.intereses) ? "Elegidos por usted." : "Detectados automáticamente por su nombre o categoría (intereses, remuneración, rendimiento, cupón). Marque los correctos para fijarlos."}</p>
        <div class="chips" id="rn-int">${ingConc.map((c) => `<label class="chk"><input type="checkbox" value="${esc(c)}" ${R.conceptosInt.includes(c) ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div></details>
      <p class="hint">Los bancos suelen practicar una retención del 19 % sobre los intereses; si anota los intereses netos, el importe íntegro será mayor. Compruebe ambos en los datos fiscales.</p>`)}
    ${card("Dividendos", R.dividendos.lista.length ? `<div id="rn-div"></div><p class="hint">Importes tal como se anotaron en las operaciones de inversión. La retención en origen (y, en valores extranjeros, la doble imposición) no se registra en la aplicación: tómela del certificado del bróker.</p>` : `<p class="hint">No hay dividendos anotados en ${RN.y}.</p>`)}
    ${card("Ganancias y pérdidas por venta de valores (FIFO)", R.ventas.length ? `<div class="grid kpis k3">${kpi("Ganancias", eur(R.ganancias), "", "#003C32")}${kpi("Pérdidas computables", eur(R.perdidas), "", R.perdidas ? "#D92D20" : "")}${kpi("Pérdidas diferidas (recompra)", eur(R.diferidas), "Regla de los dos meses")}</div>
      ${R.sinCalcular ? `<p class="banner warn">${R.sinCalcular} venta${R.sinCalcular === 1 ? "" : "s"} no se ${R.sinCalcular === 1 ? "puede" : "pueden"} calcular con FIFO porque faltan títulos en las operaciones; revise el motivo en la tabla.</p>` : ""}
      <div id="rn-v"></div>
      <p class="hint">Valor de transmisión = importe de la venta menos comisiones; valor de adquisición = coste de los títulos más antiguos (incluidas las comisiones de compra), porque la ley obliga a considerar vendidos primero los adquiridos antes (<a href="${AEAT_FIFO}" target="_blank" rel="noopener">criterio FIFO, art. 37.2 de la Ley del IRPF</a>). Una pérdida no se computa en el año si se compraron valores homogéneos en los dos meses anteriores o posteriores a la venta (un año si no cotizan en un mercado regulado de la UE); se integra cuando se vendan esos valores (<a href="${AEAT_PERD}" target="_blank" rel="noopener">art. 33.5 f y g</a>). La aplicación aplica el plazo de dos meses: compruébelo si el valor no cotiza en la UE. Los traspasos entre fondos de inversión no tributan y la aplicación no los distingue de una venta.</p>`
      : `<p class="hint">No hay ventas de valores anotadas en ${RN.y}.</p>`)}
    ${card("Retenciones anotadas", `<p class="hint">Si anota las retenciones de Hacienda como gastos (por ejemplo, «Retención IRPF»), marque aquí sus conceptos para sumarlas.</p><div class="chips" id="rn-ret">${gasConc.map((c) => `<label class="chk"><input type="checkbox" value="${esc(c)}" ${(cfg.retenciones || []).includes(c) ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div>`)}`;
  if (R.dividendos.lista.length) mountTable($("#rn-div"), { rows: R.dividendos.lista, cols: [{ k: "fecha", t: "Fecha", f: (v) => fdate(v) }, { k: "activo", t: "Valor" }, { k: "cuenta", t: "Cuenta" }, { k: "importe", t: "Importe", a: "r", f: (v) => eur(v) }, { k: "comisiones", t: "Comisiones", a: "r", f: (v) => (v ? eur(v) : "") }],
    foot: (c, j, xs) => (c.k === "fecha" ? "<b>Total</b>" : c.k === "importe" ? `<b>${eur(xs.reduce((s, r) => s + r.importe, 0))}</b>` : c.k === "comisiones" ? `<b>${eur(xs.reduce((s, r) => s + r.comisiones, 0))}</b>` : "") });
  if (R.ventas.length) mountTable($("#rn-v"), { rows: R.ventas, cols: [{ k: "fecha", t: "Fecha", f: (v) => fdate(v) }, { k: "activo", t: "Valor", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.cuenta)} · ${esc(r.operacion.toLowerCase())}${r.unidades ? ` · ${String(+r.unidades.toFixed(6)).replace(".", ",")} títulos` : ""}</small>` },
    { k: "transmision", t: "Transmisión", a: "r", f: (v) => eur(v) }, { k: "adquisicion", t: "Adquisición", a: "r", f: (v, r) => (v == null ? "—" : `${eur(v)}${r.lotes.length > 1 ? `<small>${r.lotes.length} lotes</small>` : r.lotes.length ? `<small>compra del ${fdate(r.lotes[0].fecha)}</small>` : ""}`) },
    { k: "resultado", t: "Resultado", a: "r", f: (v, r) => (v == null ? `<small>${esc(r.motivo)}</small>` : `<b style="color:${sgn(v)}">${seur(v)}</b>${r.recompra?.length ? `<small>${chip("Recompra en ±2 meses", "w")} ${r.recompra.map((c) => fdate(c.fecha)).join(", ")} · diferida ${eur(-r.diferida)}${r.computable ? `, computable ${eur(-r.computable)}` : ""}</small>` : ""}`) }],
    foot: (c, j, xs) => (c.k === "fecha" ? "<b>Total</b>" : ["transmision", "adquisicion", "resultado"].includes(c.k) ? `<b>${seur(xs.filter((r) => r.resultado != null).reduce((s, r) => s + (r[c.k] || 0), 0))}</b>` : "") });
  $("#rn-y").onchange = (e) => { RN.y = +e.target.value; renderRenta(view); };
  const guarda = async (k, sel) => { await ctx.saveAjuste("renta", { ...cfg, [k]: $$(`${sel} input:checked`).map((i) => i.value) }); toast("Guardado"); };
  $$("#rn-int input").forEach((i) => (i.onchange = () => guarda("intereses", "#rn-int")));
  $$("#rn-ret input").forEach((i) => (i.onchange = () => guarda("retenciones", "#rn-ret")));
}
