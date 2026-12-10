// Inversión: brókeres (juntos o por separado), posiciones con títulos y precios, movimientos entre el bróker y el resto de
// cuentas y ganancias o pérdidas por la variación de los precios.
import { $, esc, eur, seur, pct, pc, fdate, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, sgn, MES3, estadoChip, opt, modal, closeModal } from "../ui.js";
import { combo, donut } from "../charts.js";

const F = { broker: "", y: new Date().getFullYear(), por: "activo" };
const num6 = (x) => (x == null ? "—" : (Math.round(x * 1e4) / 1e4).toLocaleString("es-ES", { maximumFractionDigits: 4 }));
const sumN = (xs) => (xs.every((x) => x == null) ? null : xs.reduce((s, x) => s + (x || 0), 0));

export function renderInv(view) {
  const E = S.E, todos = E.brokers(F.y), now = new Date();
  if (!todos.length) { view.innerHTML = `<div class="pagehead"><h1>Inversión</h1></div>` + card("", `<p class="hint">No hay cuentas de tipo «Corretaje». Créela en <a href="#/datos/cuentas">Base de datos › Cuentas</a>: es la cuenta del bróker desde la que comprará y venderá.</p>`); return; }
  if (F.broker && !todos.some((b) => b.cuenta === F.broker)) F.broker = "";
  const bs = F.broker ? todos.filter((b) => b.cuenta === F.broker) : todos;
  const years = [...new Set([...E.L.map((x) => x.y), ...E.ops.map((o) => Number(o.fecha.slice(0, 4))), now.getFullYear()])].sort((a, b) => b - a);
  const nM = F.y === now.getFullYear() ? now.getMonth() + 1 : 12;
  // agregado (todos los brókeres o uno)
  const M = Array.from({ length: nM }, (_, m) => { const xs = bs.map((b) => b.mensual[m]).filter(Boolean); if (!xs.length) return null;
    const o = {}; for (const k of ["valor", "aportado", "resultado", "entradas", "salidas", "pyg", "efectivo"]) o[k] = sumN(xs.map((x) => x[k])); return o; });
  const pos = bs.flatMap((b) => b.posiciones.map((p) => ({ ...p, broker: b.cuenta }))).filter((p) => p.estado !== "Sin operaciones");
  const T = { valor: sumN(bs.map((b) => b.valor)), aportado: sumN(bs.map((b) => b.aportado)), efectivo: sumN(bs.map((b) => b.efectivo)) };
  T.ganancia = T.valor - T.aportado;
  const latente = pos.reduce((s, p) => s + p.latente, 0), realiz = pos.reduce((s, p) => s + p.realizado + p.dividendos, 0), pygAno = M.reduce((s, x) => s + (x?.pyg || 0), 0);
  const entAno = M.reduce((s, x) => s + (x?.entradas || 0), 0), salAno = M.reduce((s, x) => s + (x?.salidas || 0), 0);
  let acc = 0; const pygAcc = M.map((x) => (x ? (acc += x.pyg) : null));
  // reparto del valor
  const reparto = F.por === "broker" ? bs.map((b) => ({ k: b.cuenta, v: b.valor }))
    : (() => { const m = new Map(); for (const p of pos) { const k = F.por === "tipo" ? p.tipoActivo || "Otro" : p.nombre; m.set(k, (m.get(k) || 0) + p.valor); } if (T.efectivo > 0) m.set("Efectivo sin invertir", T.efectivo); return [...m].map(([k, v]) => ({ k, v })); })();
  const lab = F.broker ? esc(F.broker) : "todos los brókeres";

  view.innerHTML = `<div class="pagehead"><h1>Inversión</h1><div class="btns" style="margin:0"><button class="pri" data-an="operacion">Comprar / vender</button><button data-an="valoracion">Anotar precio o valor</button></div></div>
  <div class="card"><div class="filters">
    <label class="sel">Bróker <select id="iv-b">${opt([["", "Todos juntos"], ...todos.map((b) => [b.cuenta, b.cuenta])], F.broker)}</select></label>
    <label class="sel">Año <select id="iv-y">${opt(years.map((y) => [y, y]), F.y)}</select></label>
    <label class="sel">Reparto por <select id="iv-p">${opt([["activo", "Activo"], ["tipo", "Tipo de activo"], ["broker", "Bróker"]], F.por)}</select></label></div></div>
  <div class="grid kpis k4">
    ${kpi("Vale ahora", eur(T.valor), lab, "", "#FF6A13")}${kpi("Aportado por usted", eur(T.aportado), "Neto: aportaciones − retiradas")}
    ${kpi("Ganancia / pérdida total", seur(T.ganancia), T.aportado > 0 ? pct(T.ganancia / T.aportado) + " sobre lo aportado" : "", sgn(T.ganancia), "#73948E")}
    ${kpi("Efectivo disponible", eur(T.efectivo), "Para comprar sin traspasar más", T.efectivo < -0.005 ? "#D92D20" : "")}
    ${kpi("Ganancia latente", seur(latente), "Posiciones abiertas, a último precio", sgn(latente))}${kpi("Realizada + dividendos", seur(realiz), "Ventas y cobros ya hechos", sgn(realiz))}
    ${kpi(`Resultado de ${F.y} por precios`, seur(pygAno), "Variación del valor sin contar traspasos", sgn(pygAno))}${kpi(`Traspasos ${F.y}`, `${eur(entAno)} / ${eur(salAno)}`, "Entradas al bróker / salidas")}</div>
  <div class="grid two">
    ${card(`Movimientos entre el bróker y sus cuentas · ${F.y}`, combo({ labels: M.map((_, i) => MES3[i]), bars: [{ name: "Entradas al bróker", color: "#FF6A13", values: M.map((x) => x?.entradas ?? null) }, { name: "Salidas a otras cuentas", color: "#D92D20", values: M.map((x) => (x ? -x.salidas : null)) }], lines: [{ name: "Aportado acumulado", color: "#003C32", values: M.map((x) => x?.aportado ?? null) }] }))}
    ${card(`Ganancias y pérdidas por variación de precios · ${F.y}`, combo({ labels: M.map((_, i) => MES3[i]), bars: [{ name: "Resultado del mes", color: (v) => (v >= 0 ? "#73948E" : "#D92D20"), values: M.map((x) => x?.pyg ?? null) }], lines: [{ name: "Acumulado del año", color: "#003C32", values: pygAcc }] }))}</div>
  <div class="grid two">
    ${card("Lo que vale frente a lo aportado", combo({ labels: M.map((_, i) => MES3[i]), bars: [{ name: "Aportado", color: "#D9DDE1", values: M.map((x) => x?.aportado ?? null) }], lines: [{ name: "Valor", color: "#003C32", values: M.map((x) => x?.valor ?? null) }, { name: "Efectivo", color: "#FF6A13", values: M.map((x) => x?.efectivo ?? null) }] }))}
    ${card(`Reparto del valor por ${{ activo: "activo", tipo: "tipo de activo", broker: "bróker" }[F.por]}`, donut(reparto, { center: "Valor" }))}</div>
  ${card("Posiciones", `<div id="iv-pos"></div><p class="hint">Pulse un activo para ver la evolución de su precio y sus operaciones. Con títulos y precio, el valor es títulos × último precio; las posiciones antiguas sin títulos se valoran con su última valoración en euros.</p>`)}
  ${card(`Mes a mes · ${F.y}`, `<div id="iv-mes"></div>`)}
  ${card("Movimientos del bróker", `<div id="iv-mov"></div>`)}`;

  view.querySelectorAll("[data-an]").forEach((b) => (b.onclick = () => ctx.anotar(b.dataset.an)));
  $("#iv-b").onchange = (e) => { F.broker = e.target.value; renderInv(view); };
  $("#iv-y").onchange = (e) => { F.y = Number(e.target.value); renderInv(view); };
  $("#iv-p").onchange = (e) => { F.por = e.target.value; renderInv(view); };
  mountTable($("#iv-pos"), { rows: pos, empty: "Todavía no hay operaciones.", onRow: (p) => historiaActivo(p),
    cols: [{ k: "nombre", t: "Activo", f: (v, p) => `<b>${esc(v)}</b><small>${esc(p.identificador || "")}${p.identificador ? " · " : ""}${esc(p.tipoActivo || "")}</small>` },
      ...(F.broker ? [] : [{ k: "broker", t: "Bróker" }]),
      { k: "unidades", t: "Títulos", a: "r", f: num6 }, { k: "precioMedio", t: "Precio medio", a: "r", f: (v) => (v == null ? "—" : eur(v)) },
      { k: "ultimoPrecio", t: "Último precio", a: "r", f: (v, p) => (v == null ? "—" : `${eur(v)}<small>${p.valorado ? fdate(p.valorado.fecha) : ""}</small>`) },
      { k: "valor", t: "Valor", a: "r", f: eur }, { k: "coste", t: "Invertido", a: "r", f: eur },
      { k: "latente", t: "Latente", a: "r", f: (v, p) => `<span style="color:${sgn(v)}">${seur(v)}</span><small>${p.coste > 0 ? pct(v / p.coste) : ""}</small>` },
      { k: "rd", t: "Realizado + div.", a: "r", s: (p) => p.realizado + p.dividendos, f: (v, p) => `<span style="color:${sgn(p.realizado + p.dividendos)}">${seur(p.realizado + p.dividendos)}</span>` },
      { k: "estado", t: "Estado", f: estadoChip }] });
  mountTable($("#iv-mes"), { rows: M.map((x, m) => (x ? { m, ...x, neto: x.entradas - x.salidas } : null)).filter(Boolean), empty: "Sin datos.",
    cols: [{ k: "m", t: "Mes", f: (v) => MESES[v] }, { k: "entradas", t: "Entradas", a: "r", f: eur }, { k: "salidas", t: "Salidas", a: "r", f: eur }, { k: "neto", t: "Neto traspasado", a: "r", f: seur },
      { k: "valor", t: "Valor a fin de mes", a: "r", f: eur }, { k: "efectivo", t: "Efectivo", a: "r", f: eur }, { k: "pyg", t: "Resultado por precios", a: "r", f: (v) => `<b style="color:${sgn(v)}">${seur(v)}</b>` }] });
  // movimientos: traspasos, compras/ventas, precios y valoraciones de los brókeres elegidos
  const cs = new Set(bs.map((b) => b.cuenta)), actsC = new Set(S.cat.activos.filter((a) => cs.has(a.cuenta)).map((a) => a.nombre));
  const mov = [
    ...bs.flatMap((b) => b.movimientos.map((x) => ({ id: x.id, fecha: x.fecha, hora: x.hora, st: x.st, broker: b.cuenta, tipo: x.flow >= 0 ? "Entrada" : "Salida", desc: x.titulo || x.concepto, imp: x.flow }))),
    ...E.ops.filter((o) => cs.has(o.cuenta)).map((o) => ({ id: o.id, fecha: o.fecha, hora: o.hora, st: o.st, broker: o.cuenta, tipo: o.operacion, desc: `${o.activo}${o.unidades ? ` · ${num6(o.unidades)} × ${eur(o.precio ?? o.importe / o.unidades)}` : ""}${o.comisiones ? ` · comisión ${eur(o.comisiones)}` : ""}`, imp: o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0) })),
    ...E.vals.filter((v) => (v.activo ? actsC.has(v.activo) : cs.has(v.cuenta))).map((v) => ({ id: v.id, fecha: v.fecha, hora: v.hora, st: v.st, broker: v.cuenta, tipo: v.activo ? (v.precio != null ? "Precio" : "Valoración activo") : "Valoración cuenta", desc: v.activo ? `${v.activo}${v.precio != null ? " · " + eur(v.precio) + " por título" : " · " + eur(v.valor)}` : `Valor total ${eur(v.valor)}`, imp: null })),
  ].sort((a, b) => b.st - a.st);
  mountTable($("#iv-mov"), { rows: mov, pageSize: 25, search: true, onRow: (r) => ctx.editar(r.id), empty: "Sin movimientos.",
    cols: [{ k: "fecha", t: "Fecha", f: (v, r) => `${fdate(v)} <small>${esc(r.hora || "")}</small>`, s: (r) => r.st }, ...(F.broker ? [] : [{ k: "broker", t: "Bróker" }]), { k: "tipo", t: "Tipo" }, { k: "desc", t: "Detalle" },
      { k: "imp", t: "Efectivo", a: "r", f: (v) => (v == null ? "—" : `<span style="color:${sgn(v)}">${seur(v)}</span>`) }] });
}

function historiaActivo(p) {
  const E = S.E, pts = E.preciosDe(p.nombre), os = E.ops.filter((o) => o.activo === p.nombre);
  const last = pts.slice(-40);
  modal(`${esc(p.nombre)}${p.identificador ? " · " + esc(p.identificador) : ""}`, `<div class="grid kpis k4">${kpi("Títulos", num6(p.unidades))}${kpi("Precio medio", p.precioMedio == null ? "—" : eur(p.precioMedio))}${kpi("Último precio", p.ultimoPrecio == null ? "—" : eur(p.ultimoPrecio), p.valorado ? fdate(p.valorado.fecha) : "")}${kpi("Valor", eur(p.valor), seur(p.latente) + " latente", sgn(p.latente))}</div>
    ${last.length > 1 ? combo({ labels: last.map((x) => fdate(x.fecha).slice(0, 5)), lines: [{ name: "Precio por título", color: "#FF6A13", values: last.map((x) => x.precio) }], bars: [] }) : `<p class="hint">Anote precios del activo (Anotar › Precio / valoración) para ver su evolución.</p>`}
    <h3>Operaciones</h3><ul class="rows">${os.map((o) => `<li><div><b>${esc(o.operacion)}${o.unidades ? ` · ${num6(o.unidades)} títulos a ${eur(o.precio ?? o.importe / o.unidades)}` : ""}</b><small>${fdate(o.fecha)} ${esc(o.hora || "")}${o.comisiones ? " · comisión " + eur(o.comisiones) : ""}</small></div><span class="amt">${eur(o.importe)}</span></li>`).join("") || `<li><div class="hint">Sin operaciones.</div></li>`}</ul>
    <div class="btns"><button class="pri" data-an="valoracion">Anotar precio</button><button data-an="operacion">Comprar / vender</button></div>`, { wide: true, onMount: (d) => d.querySelectorAll("[data-an]").forEach((b) => (b.onclick = () => { closeModal(); ctx.anotar(b.dataset.an); })) });
}
