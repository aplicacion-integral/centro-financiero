// Previsión de saldo por cuenta (30, 60 y 90 días) y pagos periódicos detectados (con los que no están dados de alta y las subidas de precio).
import { $, $$, esc, eur, seur, fdate, pc, round2, uid } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, sgn, chip, mountTable, toast, cabecera, RED } from "../ui.js";
import { combo } from "../charts.js";
import { prever, detectarPeriodicos, candidataSuscripcion } from "../prevision.js";
import { newId } from "../db.js";

const PV = { variable: true, horiz: 90, cuenta: "" };
let verTodas = false;   // «Todas las series periódicas detectadas» empieza plegada; se recuerda mientras dure la sesión
const PAL = ["#003C32", "#FF6A13", "#73948E", "#B24A0D", "#55595E", "#2E7D6B", "#D92D20", "#9A9FA5"];
const anual = (s) => s.importe * (s.P.meses ? 12 / s.P.meses : 365.25 / s.P.d);
const ign = () => { try { return JSON.parse(localStorage.getItem("cf-per-ign") || "[]"); } catch { return []; } };

// Planificar › Próximos pagos reúne la previsión de saldo («saldo») y los pagos periódicos detectados («periodicos»), cada uno en su sección
export function renderPrevision(view, sub = "saldo") {
  view.innerHTML = `${cabecera(sub === "periodicos" ? "Recibos y pagos periódicos" : "Previsión de saldo")}<div class="pv-c"></div>`;
  (sub === "periodicos" ? periodicos : saldo)(view.querySelector(".pv-c"), view, sub);
}
function saldo(el, view) {
  const R = prever(S.E, { horizonte: PV.horiz, variable: PV.variable }), C = R.cuentas;
  if (!C.length) { el.innerHTML = card("", `<p class="hint">No hay cuentas con saldo ni movimientos previstos.</p>`); return; }
  const neg = C.filter((c) => c.negativo), tot = (k) => round2(C.reduce((s, c) => s + c[k], 0));
  const vis = PV.cuenta ? C.filter((c) => c.cuenta === PV.cuenta) : C;
  const labels = C[0].puntos.map((p) => fdate(p.fecha).slice(0, 5));
  const ev30 = R.eventos.filter((e) => e.fecha <= C[0].puntos[Math.min(30, PV.horiz)].fecha && (!PV.cuenta || e.cuenta === PV.cuenta));
  el.innerHTML = `${neg.length ? `<div class="banner warn"><b>Atención:</b> ${neg.map((c) => `${esc(c.cuenta)} quedaría en negativo el ${fdate(c.negativo.fecha)} (${eur(c.negativo.saldo)})`).join("; ")}. Revise los cargos previstos o haga un traspaso antes de esa fecha.</div>` : `<div class="banner">Ninguna cuenta queda en negativo en los próximos ${PV.horiz} días con lo previsto.</div>`}
    <div class="filters"><label class="sel">Cuenta <select id="pv-c">${opt(C.map((c) => c.cuenta), PV.cuenta, "Todas las cuentas")}</select></label>
      <label class="sel">Horizonte <select id="pv-h">${opt([["30", "30 días"], ["60", "60 días"], ["90", "90 días"]], String(PV.horiz))}</select></label>
      <label class="chk"><input type="checkbox" id="pv-v" ${PV.variable ? "checked" : ""}> Incluir el gasto variable estimado</label></div>
    ${card("Saldo previsto por cuenta", `<div class="tbl"><table><thead><tr><th>Cuenta</th><th class="num">Hoy</th><th class="num">En 30 días</th>${PV.horiz >= 60 ? `<th class="num">En 60 días</th>` : ""}${PV.horiz >= 90 ? `<th class="num">En 90 días</th>` : ""}<th class="num">Mínimo</th><th class="num">Gasto variable/día</th></tr></thead><tbody>
      ${vis.map((c) => `<tr class="${c.negativo ? "hlrow" : ""}"><td><b>${esc(c.cuenta)}</b></td><td class="r">${eur(c.saldo0)}</td><td class="r" style="color:${sgn(c.d30)}">${eur(c.d30)}</td>${PV.horiz >= 60 ? `<td class="r" style="color:${sgn(c.d60)}">${eur(c.d60)}</td>` : ""}${PV.horiz >= 90 ? `<td class="r" style="color:${sgn(c.d90)}">${eur(c.d90)}</td>` : ""}<td class="r" style="color:${sgn(c.min.saldo)}">${eur(c.min.saldo)}<small>${fdate(c.min.fecha)}</small></td><td class="r">${c.varDia ? eur(c.varDia) : "—"}</td></tr>`).join("")}</tbody>
      ${!PV.cuenta && C.length > 1 ? `<tfoot><tr><td><b>Total</b></td><td class="r"><b>${eur(tot("saldo0"))}</b></td><td class="r"><b>${eur(tot("d30"))}</b></td>${PV.horiz >= 60 ? `<td class="r"><b>${eur(tot("d60"))}</b></td>` : ""}${PV.horiz >= 90 ? `<td class="r"><b>${eur(tot("d90"))}</b></td>` : ""}<td></td><td class="r"><b>${eur(tot("varDia"))}</b></td></tr></tfoot>` : ""}</table></div>
      <div id="pv-ch"></div>`)}
    ${card(`Movimientos previstos en los próximos 30 días <span class="gsub">${ev30.length}</span>`, `<div id="pv-ev"></div>`)}
    <details class="mt card"><summary>Cómo se calcula</summary><p>Se parte del saldo de hoy de cada cuenta y se suman, en su fecha, (1) los movimientos ya anotados con fecha futura, (2) los próximos cargos de las suscripciones activas (desde el último cargo anotado, según su periodicidad de pago) y (3) los pagos, ingresos y traspasos periódicos detectados en el historial que no son suscripciones (sección «Recibos y pagos periódicos», más abajo). Con la casilla marcada se resta además, cada día, el <b>gasto variable estimado</b>: lo gastado en la cuenta en los últimos 90 días fuera de esas series y suscripciones, dividido entre 90. No se prevén ingresos irregulares, así que la previsión es prudente. Es una estimación: cualquier gasto o ingreso extraordinario la cambia.</p></details>`;
  el.querySelector("#pv-ch").innerHTML = combo({ key: "prevision", labels, lines: vis.map((c, i) => ({ name: c.cuenta, color: PAL[i % PAL.length], values: c.puntos.map((p) => p.saldo), puntos: false, width: 2.4 })), height: 280, sinCero: false });
  mountTable($("#pv-ev"), { rows: ev30, empty: "No hay movimientos previstos.", cols: [{ k: "fecha", t: "Fecha", f: (v) => fdate(v) }, { k: "cuenta", t: "Cuenta" }, { k: "texto", t: "Descripción", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.concepto)}${r.periodo ? ` · ${r.periodo.toLowerCase()}` : ""}${r.fijo === false ? " · importe medio" : ""}</small>` },
    { k: "origen", t: "Origen", f: (v) => chip(v, v === "Suscripción" ? "i" : v === "Anotado" ? "n" : "") }, { k: "importe", t: "Importe", a: "r", f: (v) => `<b style="color:${sgn(v)}">${seur(v)}</b>` }] });
  $("#pv-c").onchange = (e) => { PV.cuenta = e.target.value; saldo(el, view); };
  $("#pv-h").onchange = (e) => { PV.horiz = +e.target.value; saldo(el, view); };
  $("#pv-v").onchange = (e) => { PV.variable = e.target.checked; saldo(el, view); };
}
function periodicos(el, view) {
  const ser = detectarPeriodicos(S.E), ig = new Set(ign());
  const act = ser.filter((s) => s.activa), nuevos = act.filter((s) => candidataSuscripcion(s) && !ig.has(s.key)), subidas = act.filter((s) => s.cambio && s.cambio.ahora > s.cambio.antes);
  const subsCambio = S.E.suscripciones.filter((s) => s.estado === "Activa" && s.cambios.length > 1).map((s) => ({ s, c: s.cambios[s.cambios.length - 1] })).filter((x) => x.c.antes != null && x.c.cuantia > x.c.antes && x.c.desde >= isoMenos(400));
  el.innerHTML = `${card(`Pagos periódicos sin dar de alta <span class="gsub">${nuevos.length}</span>`, nuevos.length ? `<p class="hint">Cargos de importe fijo que se repiten con regularidad y no figuran como suscripción. Darlos de alta permite verlos en «Mis suscripciones» (más abajo), en el presupuesto y en la previsión con su precio exacto.</p><div id="pv-nu"></div>` : `<p class="hint">No se han encontrado pagos periódicos sin dar de alta.</p>`)}
    ${card(`Subidas de precio <span class="gsub">${subidas.length + subsCambio.length}</span>`, subidas.length + subsCambio.length ? `<ul class="rows">${[...subsCambio.map(({ s, c }) => `<li><div><b>${esc(s.nombre)}</b><small>Suscripción · desde el ${fdate(c.desde)}</small></div><span class="amt" style="color:${RED}">${eur(c.antes)} → ${eur(c.cuantia)} (${pc(c.cuantia / c.antes - 1, 1)})</span></li>`),
      ...subidas.filter((s) => !s.sub).map((s) => `<li><div><b>${esc(s.titulo)}</b><small>${esc(s.cuenta)} · ${s.periodo.toLowerCase()} · desde el ${fdate(s.cambio.desde)}</small></div><span class="amt" style="color:${RED}">${eur(s.cambio.antes)} → ${eur(s.cambio.ahora)} (${pc(s.cambio.pct, 1)})</span></li>`)].join("")}</ul>` : `<p class="hint">No se han detectado subidas de precio en los cargos periódicos del último año.</p>`)}
    <details class="mt card pv-todas"${verTodas ? " open" : ""}><summary>Todas las series periódicas detectadas <span class="gsub">${act.length} activas · ${ser.length - act.length} terminadas</span></summary><div id="pv-all"></div></details>
    ${ig.size ? `<p class="hint">${ig.size} serie${ig.size === 1 ? "" : "s"} marcada${ig.size === 1 ? "" : "s"} como «no es una suscripción». <button class="mini" id="pv-ig0">Volver a mostrarlas</button></p>` : ""}
    <details class="mt card"><summary>Cómo se detectan</summary><p>Se agrupan las anotaciones de los últimos 25 meses por cuenta, concepto y palabras clave del título. Un grupo es periódico si tiene al menos tres anotaciones en fechas distintas y al menos el 70 % de los intervalos encaja con una periodicidad (semanal, quincenal, mensual, bimestral, trimestral, semestral o anual, con un margen de días). El importe es la mediana de los tres últimos y se considera fijo si no varían más de un 2 %. Una serie está activa si el último cargo no se ha retrasado más de media periodicidad. Una subida de precio es un último importe más de un 1 % por encima de los dos anteriores, que eran iguales.</p></details>`;
  if (nuevos.length) mountTable($("#pv-nu"), { rows: nuevos, cols: [{ k: "titulo", t: "Pago", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)}</small>` }, { k: "periodo", t: "Periodicidad" }, { k: "n", t: "Cargos", a: "r" },
    { k: "importe", t: "Importe", a: "r", f: (v, r) => `${eur(v)}${r.fijo ? "" : "<small>importe medio</small>"}` }, { k: "anual", t: "Al año", a: "r", s: (r) => anual(r), f: (v, r) => eur(anual(r)) }, { k: "proxima", t: "Próximo", f: (v) => fdate(v) },
    { k: "acc", t: "", f: (v, r) => `<button class="mini pri" data-alta="${esc(r.key)}">Dar de alta</button> <button class="mini" data-ign="${esc(r.key)}">No es una suscripción</button>` }] });
  el.querySelector(".pv-todas").addEventListener("toggle", (e) => { verTodas = e.currentTarget.open; });
  mountTable($("#pv-all"), { rows: ser, search: true, sort: { k: "anual", d: -1 }, cols: [{ k: "titulo", t: "Serie", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)}</small>` }, { k: "periodo", t: "Periodicidad" },
    { k: "importe", t: "Importe", a: "r", f: (v, r) => `<span style="color:${r.signo > 0 ? "#003C32" : ""}">${r.signo > 0 ? "+" : "−"}${eur(v)}</span>${r.fijo ? "" : "<small>medio</small>"}` }, { k: "anual", t: "Al año", a: "r", s: (r) => anual(r), f: (v, r) => eur(anual(r)) },
    { k: "ultima", t: "Último", f: (v) => fdate(v) }, { k: "estado", t: "Estado", s: (r) => (r.activa ? 0 : 1), f: (v, r) => (r.sub ? chip("Suscripción", "i") : r.activa ? chip("Activa", "i") : chip("Terminada", "g")) }] });
  $$("[data-ign]").forEach((b) => (b.onclick = () => { localStorage.setItem("cf-per-ign", JSON.stringify([...new Set([...ign(), b.dataset.ign])])); periodicos(el, view); }));
  $("#pv-ig0") && ($("#pv-ig0").onclick = () => { localStorage.removeItem("cf-per-ign"); periodicos(el, view); });
  $$("[data-alta]").forEach((b) => (b.onclick = async () => {
    const s = nuevos.find((x) => x.key === b.dataset.alta); const pago = { Mensual: "Mensual", Bimestral: "Bimestral", Trimestral: "Trimestral", Semestral: "Semestral", Anual: "Anual" }[s.periodo];
    if (!pago) { toast(`Las suscripciones admiten pagos mensuales a anuales; esta serie es ${s.periodo.toLowerCase()}.`); return; }
    let nombre = s.titulo.slice(0, 60); if (S.cat.suscripciones.some((x) => x.nombre === nombre)) nombre = `${nombre} (${s.cuenta})`;
    await ctx.save([{ id: newId("suscripcion"), tipo: "suscripcion", nombre, concepto: s.concepto, cuenta: s.cuenta, cuantia: s.importe, pago, estado: "Activa", alta: s.ultima, baja: "", precios: [], notas: `Detectada automáticamente (${s.n} cargos)`, anulado: false }]);
    toast(`«${nombre}» dada de alta como suscripción`);
  }));
}
const isoMenos = (d) => { const t = new Date(Date.now() - d * 86400000); return t.toISOString().slice(0, 10); };
