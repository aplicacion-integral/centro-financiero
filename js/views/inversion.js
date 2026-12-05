import { $, esc, eur, seur, pct, pc, fdate, MESES } from "../util.js";
import { S } from "../ctx.js";
import { card, kpi, mountTable, sgn, MES3, estadoChip } from "../ui.js";
import { combo, donut } from "../charts.js";

export function renderInv(view) {
  const bs = S.E.brokers(); const m = new Date().getMonth();
  if (!bs.length) { view.innerHTML = `<div class="pagehead"><h1>Inversión</h1></div>` + card("", `<p class="hint">No hay cuentas de tipo «Corretaje». Créela en <a href="#/datos/cuentas">Base de datos › Cuentas</a> y sus activos en <a href="#/datos/activos">Activos</a>.</p>`); return; }
  view.innerHTML = `<div class="pagehead"><h1>Inversión</h1><div class="btns"><a class="btn" href="#/anotar/valoracion">Anotar valoración</a><a class="btn ghost" href="#/anotar/operacion">Compra / venta</a></div></div>` + bs.map((b, bi) => {
    const mm = b.mensual.slice(0, m + 1); const pos = b.posiciones.filter((p) => p.estado !== "Sin operaciones");
    return `${card(esc(b.cuenta), `<div class="grid kpis k4">${kpi("Vale ahora", eur(b.valor), b.ultima ? `Valoración del ${fdate(b.ultima.fecha)} ${b.ultima.hora}` : "Sin valoraciones: valor a coste")}${kpi("Aportado por usted", eur(b.aportado), "Neto: aportaciones − retiradas")}${kpi("Ganancia / pérdida", seur(b.ganancia), b.rent != null ? pct(b.rent) + " sobre lo aportado" : "", sgn(b.ganancia), "#1BEB83")}${kpi("Efectivo sin invertir", eur(b.efectivo), Math.abs(b.noAsignado) > 0.004 ? "No asignado a activos: " + seur(b.noAsignado) : "")}</div>`)}
    <div class="grid two">${card("Lo que vale frente a lo aportado", combo({ labels: mm.map((_, i) => MES3[i]), bars: [{ name: "Aportado", color: "#C9D1DA", values: mm.map((x) => x?.aportado ?? null) }], lines: [{ name: "Valor", color: "#00003C", values: mm.map((x) => x?.valor ?? null) }] }))}
    ${card("Ganancia acumulada en cada valoración", b.historial.length ? combo({ labels: b.historial.slice(-12).map((h) => fdate(h.fecha).slice(0, 5)), bars: [{ name: "Cambio", color: (v) => (v >= 0 ? "#1BEB83" : "#F87171"), values: b.historial.slice(-12).map((h) => h.cambio) }], lines: [{ name: "Ganancia acumulada", color: "#003C32", values: b.historial.slice(-12).map((h) => h.resultado) }] }) : `<p class="hint">Anote valoraciones para ver la evolución.</p>`)}</div>
    <div class="grid two">${card("Posiciones", `<div id="ip${bi}"></div>`)}${card("Reparto del valor", donut(pos.map((p) => ({ k: p.nombre, v: p.valor })).concat(b.efectivo > 0 ? [{ k: "Efectivo", v: b.efectivo }] : []), { center: "Valor" }))}</div>
    ${card("Valoraciones anotadas", `<div id="iv${bi}"></div>`)}`;
  }).join("");
  bs.forEach((b, bi) => {
    mountTable($("#ip" + bi), { rows: b.posiciones.filter((p) => p.estado !== "Sin operaciones"), empty: "Sin operaciones.", onRow: () => (location.hash = "#/datos/activos"),
      cols: [{ k: "nombre", t: "Activo", f: (v, p) => `<b>${esc(v)}</b><small>${esc(p.tipoActivo)} · ${p.valorado ? "valorado " + fdate(p.valorado.fecha) : "a coste"}</small>` }, { k: "coste", t: "Coste", a: "r", f: eur }, { k: "valor", t: "Valor", a: "r", f: eur },
        { k: "latente", t: "Latente", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "rd", t: "Realizado + div.", a: "r", s: (p) => p.realizado + p.dividendos, f: (v, p) => `<span style="color:${sgn(p.realizado + p.dividendos)}">${seur(p.realizado + p.dividendos)}</span>` }, { k: "estado", t: "Estado", f: estadoChip }] });
    mountTable($("#iv" + bi), { rows: [...b.historial].reverse(), pageSize: 30, onRow: (h) => (location.hash = "#/editar/" + h.id), empty: "Sin valoraciones.",
      cols: [{ k: "fecha", t: "Fecha", f: (v, h) => `${fdate(v)} <small>${h.hora}</small>` }, { k: "valor", t: "Valor", a: "r", f: eur }, { k: "aportado", t: "Aportado", a: "r", f: eur }, { k: "resultado", t: "Ganancia", a: "r", f: (v) => `<b style="color:${sgn(v)}">${seur(v)}</b>` }, { k: "cambio", t: "Cambio", a: "r", f: (v) => (v == null ? "—" : `<span style="color:${sgn(v)}">${seur(v)}</span>`) }] });
  });
}
