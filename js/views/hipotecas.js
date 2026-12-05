// Gestiones Hipotecarias: capacidad de compra con sus datos reales, ranking de ofertas publicadas, endeudamiento,
// sensibilidad al euríbor (±1 punto), ahorro necesario e ingresos netos mínimos.
import { $, esc, eur, num, round2, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, chip, opt, modal, closeModal, toast, OK, RED } from "../ui.js";
import { OFERTAS_BASE, TERRITORIOS, EURIBOR_RESPALDO, FUENTES_IMPUESTOS, FUENTE_GASTOS } from "../hipotecas-datos.js";
import { analizar, costesCompra, territorio } from "../hipoteca.js";
import { indicesBdE } from "../indices.js";

const AHORRO_TIPOS = ["Ordinaria", "Remunerada", "Ahorro", "Efectivo"];   // por defecto, el dinero disponible (no inversión)
const DEF = { territorio: "País Vasco · Bizkaia", estado: "usada", uso: "habitual", supuesto: -1, tipoManual: "", precio: null, plazo: 30, finPedida: null, bonificada: true,
  ingresos: null, otrasDeudas: 0, edad: null, joven: null, reservaMeses: 3, ahorroTipos: AHORRO_TIPOS, ahorroManual: null, ratioMax: 0.35, edadFinMax: 75, fin2Def: 70,
  euribor: null, ofertas: {}, propias: [], orden: "coste" };
const pcs = (x, d = 1) => (x == null ? "—" : (x * 100).toFixed(d).replace(".", ",") + " %");
const t3 = (x) => (x == null ? "—" : x.toFixed(3).replace(".", ",") + " %");
const tin = (x) => (x == null ? "—" : String(round2(x)).replace(".", ",") + " %");
const n0 = (x) => (x == null || !isFinite(x) ? "—" : (x < 0 ? "−" : "") + Math.round(Math.abs(x)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " €");

function cfg() { return { ...DEF, ...(S.cat.ajustes.hipotecas || {}) }; }
async function guardar(patch) { const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = cfg(); await ctx.saveAjuste("hipotecas", { ...cur, ...patch }); }

// Ofertas vigentes: las de referencia con sus correcciones, menos las ocultas, más las propias
function ofertas(c) {
  const base = OFERTAS_BASE.map((o) => ({ ...o, ...(c.ofertas[o.id] || {}), origen: c.ofertas[o.id] ? "corregida" : "referencia" }));
  return [...base, ...(c.propias || []).map((o) => ({ ...o, origen: "propia" }))].filter((o) => !o.oculta);
}

// Situación financiera a partir del registro contable: media de los últimos 12 meses completos con datos
function situacion(c) {
  const E = S.E, now = new Date(); const meses = [];
  for (let i = 1; i <= 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); meses.push([d.getFullYear(), d.getMonth()]); }
  const primero = E.L.length ? E.L.reduce((m, x) => (x.fecha < m ? x.fecha : m), "9999") : null;
  const validos = meses.filter(([y, m]) => primero && `${y}-${String(m + 1).padStart(2, "0")}` >= primero.slice(0, 7));
  const tot = validos.map(([y, m]) => { const a = `${y}-${String(m + 1).padStart(2, "0")}-01`, b = new Date(y, m + 1, 0); const t = E.totals(a, `${y}-${String(m + 1).padStart(2, "0")}-${String(b.getDate()).padStart(2, "0")}`); return t; });
  const nM = tot.length || 1, ing = tot.reduce((s, t) => s + t.ing, 0) / nM, gas = tot.reduce((s, t) => s + t.gas, 0) / nM;
  const ctas = E.cuentas.filter((k) => k.estado !== "Baja");
  const incl = ctas.filter((k) => (c.ahorroTipos || AHORRO_TIPOS).includes(k.tipoCuenta || "Ordinaria"));
  const saldo = incl.reduce((s, k) => s + Math.max(0, k.saldo), 0);
  const reserva = (c.reservaMeses || 0) * gas;
  const desde = validos.length ? validos[validos.length - 1] : null, hasta = validos.length ? validos[0] : null;
  return { ingAuto: ing, gasAuto: gas, ahorroMes: ing - gas, nMeses: tot.length, desde, hasta, saldo, reserva, ctas, incl,
    ingresos: c.ingresos ?? ing, ahorro: c.ahorroManual ?? Math.max(0, saldo - reserva) };
}

export async function renderHipotecas(view) {
  const c = cfg(), sit = situacion(c), edad = c.edad ?? S.cat.ajustes.indicadores?.edad ?? null;
  const eurib = c.euribor || { ...EURIBOR_RESPALDO, origen: "respaldo" };
  const T = territorio(c.territorio), offs = ofertas(c);
  const perfil = { ingresos: sit.ingresos, otrasDeudas: c.otrasDeudas || 0, ahorro: sit.ahorro, edad, joven: c.joven ?? (edad != null && edad <= 35), plazo: c.plazo, ratioMax: c.ratioMax,
    edadFinMax: c.edadFinMax, bonificada: c.bonificada, uso: c.uso, fin2Def: c.fin2Def, finPedida: c.finPedida };
  const v = { territorio: c.territorio, estado: c.estado, supuesto: c.estado === "usada" ? Number(c.supuesto) : -1, tipoManual: c.tipoManual };
  // Precio de cálculo: el indicado o, si no hay, el máximo alcanzable con la mejor oferta
  const maxes = offs.map((o) => analizar(o, 200000, perfil, eurib.valor, v).pMax);
  const pMejor = Math.max(0, ...maxes), P = c.precio || pMejor;
  const R = P > 0 ? offs.map((o) => analizar(o, P, perfil, eurib.valor, v)) : [];
  const ord = { coste: (a, b) => a.costeTotal - b.costeTotal, cuota: (a, b) => a.cRef - b.cRef, tae: (a, b) => (c.bonificada ? a.o.taeBon - b.o.taeBon : a.o.taeSin - b.o.taeSin), precio: (a, b) => b.pMax - a.pMax }[c.orden] || ((a, b) => a.costeTotal - b.costeTotal);
  R.sort((a, b) => (b.viable - a.viable) || ord(a, b));
  const best = R.find((r) => r.viable) || R[0];
  const mesTxt = ([y, m]) => `${MESES[m].slice(0, 3).toLowerCase()} ${y}`;
  const compra = P > 0 ? costesCompra(P, v) : null;

  view.innerHTML = `<div class="pagehead"><h1>Gestiones Hipotecarias</h1><div class="btns" style="margin:0"><button id="hp-of">Ofertas (${offs.length})</button></div></div>
  <div class="banner">Cálculo con las ofertas <b>publicadas</b> por las entidades (fuente y fecha en cada una) y con sus datos del registro contable. Es una estimación: el banco fija las condiciones finales según su perfil y su tasación.</div>
  ${card("Euríbor a 12 meses", `<div class="grid kpis k4">${kpi("Valor usado", t3(eurib.valor), `${esc(eurib.fuente || "")}${eurib.mes ? " · " + esc(eurib.mes) : ""}`, "", "#0071FF")}${kpi("Escenario +1 punto", t3(eurib.valor + 1))}${kpi("Escenario −1 punto", t3(Math.max(0, eurib.valor - 1)))}${kpi("IRPH entidades", eurib.irph ? t3(eurib.irph.valor) : "—", eurib.irph ? `Banco de España · ${esc(eurib.irph.mes)}` : "Se obtiene al actualizar en línea")}${kpi("Origen", eurib.origen === "bde" ? "En línea (Banco de España)" : eurib.origen === "bce" ? "En línea (BCE)" : eurib.origen === "manual" ? "Indicado por usted" : "Dato de respaldo", eurib.consultado ? "Consultado el " + new Date(eurib.consultado).toLocaleString("es-ES") : "")}</div>
    <div class="btns"><button id="hp-eon">Actualizar en línea</button><button id="hp-eman">Indicar a mano</button></div><p class="hint" id="hp-emsg">Las revisiones de las hipotecas usan la media mensual oficial del euríbor a un año que publica el Banco de España en el BOE. El IRPH es el tipo medio de los préstamos hipotecarios a más de tres años del conjunto de entidades.</p>`)}
  ${card("Su situación", `<div class="grid kpis k4">
      ${kpi("Ingresos netos al mes", eur(sit.ingresos), c.ingresos != null ? "Indicados por usted" : sit.nMeses ? `Media de ${sit.nMeses} meses (${mesTxt(sit.desde)} – ${mesTxt(sit.hasta)})` : "Sin datos: indíquelos")}
      ${kpi("Gasto medio al mes", eur(sit.gasAuto), "Registro contable")}
      ${kpi("Capacidad de ahorro al mes", eur(sit.ahorroMes), "Ingresos − gastos", sit.ahorroMes >= 0 ? OK : RED)}
      ${kpi("Ahorro disponible para la compra", eur(sit.ahorro), c.ahorroManual != null ? "Indicado por usted" : `${eur(sit.saldo)} en cuentas − reserva de ${c.reservaMeses} meses (${eur(sit.reserva)})`, "", "#1BEB83")}
      ${kpi("Cuota máxima recomendable", eur(Math.max(0, c.ratioMax * sit.ingresos - (c.otrasDeudas || 0))), `${pcs(c.ratioMax, 0)} de los ingresos${c.otrasDeudas ? " menos otras deudas" : ""}`)}
      ${kpi("Precio máximo de vivienda", pMejor ? n0(pMejor) : "—", pMejor ? "Con la oferta que más permite" : "Con estos datos no alcanza")}
    </div>
    <form id="hp-f1" class="grid2" style="margin-top:12px">
      <label class="f"><span>Ingresos netos al mes (vacío = automático)</span><input name="ingresos" inputmode="decimal" placeholder="${round2(sit.ingAuto)}" value="${c.ingresos ?? ""}"></label>
      <label class="f"><span>Otras deudas al mes (préstamos, tarjetas…)</span><input name="otrasDeudas" inputmode="decimal" value="${c.otrasDeudas || ""}" placeholder="0"></label>
      <label class="f"><span>Reserva de seguridad (meses de gasto que no se tocan)</span><input name="reservaMeses" inputmode="decimal" value="${c.reservaMeses}"></label>
      <label class="f"><span>Ahorro para la compra (vacío = automático)</span><input name="ahorroManual" inputmode="decimal" placeholder="${round2(Math.max(0, sit.saldo - sit.reserva))}" value="${c.ahorroManual ?? ""}"></label>
      <label class="f"><span>Edad del titular de más edad</span><input name="edad" inputmode="numeric" value="${edad ?? ""}" placeholder="Años"></label>
      <label class="f"><span>Endeudamiento máximo</span><select name="ratioMax">${opt([[0.3, "30 % (prudente)"], [0.35, "35 % (habitual)"], [0.4, "40 % (límite alto)"]], c.ratioMax)}</select></label>
      <label class="f"><span>¿Algún titular tiene 35 años o menos?</span><select name="joven">${opt([["", "Según la edad"], ["si", "Sí"], ["no", "No"]], c.joven == null ? "" : c.joven ? "si" : "no")}</select></label>
      <div class="f"><span>Cuentas que cuentan como ahorro</span><div class="checks">${[...new Set(sit.ctas.map((k) => k.tipoCuenta || "Ordinaria"))].map((t) => `<label class="chk"><input type="checkbox" name="ahorroTipos" value="${esc(t)}" ${(c.ahorroTipos || AHORRO_TIPOS).includes(t) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div></div>
    </form>`)}
  ${card("La vivienda", `<form id="hp-f2" class="grid2">
      <label class="f"><span>Comunidad autónoma</span><select name="territorio">${opt(TERRITORIOS.map((t) => t.nombre), c.territorio)}</select></label>
      <label class="f"><span>Tipo de vivienda</span><select name="estado">${opt([["usada", "Segunda mano (ITP)"], ["nueva", `Obra nueva (${T.ivaNombre || "IVA"} + AJD)`], ["protegida", "Obra nueva protegida (IVA reducido + AJD)"]], c.estado)}</select></label>
      <label class="f"><span>Uso</span><select name="uso">${opt([["habitual", "Vivienda habitual"], ["segunda", "Segunda residencia"]], c.uso)}</select></label>
      ${c.estado === "usada" ? `<label class="f"><span>Supuesto fiscal (ITP)</span><select name="supuesto">${opt([[-1, `General: ${T.escala ? "escala " + T.escala.map(([, t]) => String(t).replace(".", ",")).join("–") + " %" : String(T.itp).replace(".", ",") + " %"}`], ...T.red.map(([d, t], i) => [i, `${String(t).replace(".", ",")} % · ${d}`])], c.supuesto)}</select></label>` : ""}
      <label class="f"><span>Tipo de impuesto a mano (% · opcional)</span><input name="tipoManual" inputmode="decimal" value="${c.tipoManual ?? ""}" placeholder="${T.ivaNombre === "IPSI" && c.estado !== "usada" ? "Obligatorio: tipo de IPSI" : "Solo si conoce su tipo exacto"}"></label>
      <label class="f"><span>Precio de la vivienda (vacío = máximo alcanzable)</span><input name="precio" inputmode="decimal" value="${c.precio ?? ""}" placeholder="${pMejor ? Math.round(pMejor) : ""}"></label>
      <label class="f"><span>Plazo deseado (años)</span><input name="plazo" inputmode="numeric" value="${c.plazo}"></label>
      <label class="f"><span>Financiación pedida (% · vacío = la máxima)</span><input name="finPedida" inputmode="decimal" value="${c.finPedida ?? ""}" placeholder="80"></label>
      <label class="f"><span>Condiciones</span><select name="bonificada">${opt([["1", "Con bonificaciones (contratando lo vinculado)"], ["0", "Sin bonificaciones"]], c.bonificada ? "1" : "0")}</select></label>
    </form>${T.nota ? `<p class="hint">${esc(T.nota)}</p>` : ""}${c.estado === "usada" && Number(c.supuesto) >= 0 ? `<p class="hint">Los tipos reducidos exigen requisitos (edad, renta, valor, primera vivienda) que la aplicación no comprueba: confírmelos con la Hacienda de su comunidad.</p>` : ""}`)}
  ${P > 0 && best ? card(`Resultado para una vivienda de ${n0(P)}`, `<div class="grid kpis k4">
      ${kpi("Mejor opción viable", best.viable ? esc(best.o.banco) : "Ninguna", best.viable ? esc(best.o.producto) : esc(best.motivos[0] || ""), best.viable ? "" : RED, "#0071FF")}
      ${kpi("Hipoteca", n0(best.L), `${best.fin} % financiado · ${best.plazo} años`)}
      ${kpi("Cuota", n0(best.c0) + (Math.round(best.cRev) !== Math.round(best.c0) ? " → " + n0(best.cRev) : ""), best.o.tipo === "fija" ? "Fija todo el plazo" : `Tras ${best.k / 12} año${best.k > 12 ? "s" : ""}, con el euríbor actual`)}
      ${kpi("Endeudamiento", pcs(best.endeud), `Máximo ${pcs(c.ratioMax, 0)}`, best.endeud > c.ratioMax ? RED : OK)}
      ${kpi("Ahorro necesario", n0(best.ahorroNec), `Tiene ${n0(sit.ahorro)}`, best.ahorroNec > sit.ahorro ? RED : OK, "#1BEB83")}
      ${kpi("Ingresos netos mínimos", n0(best.sueldoMin) + "/mes", `Para no pasar del ${pcs(c.ratioMax, 0)}`)}
      ${kpi("Euríbor +1 punto", best.o.tipo === "fija" ? "No le afecta" : n0(best.cMas), best.o.tipo === "fija" ? "Cuota fija" : `${best.cMas - best.cRev >= 0 ? "+" : ""}${n0(best.cMas - best.cRev)} al mes`)}
      ${kpi("Euríbor −1 punto", best.o.tipo === "fija" ? "No le afecta" : n0(best.cMenos), best.o.tipo === "fija" ? "Cuota fija" : `${n0(best.cMenos - best.cRev)} al mes`)}
    </div>
    <h3>Lo que hay que poner al comprar</h3>
    <ul class="rows"><li><div><b>Entrada</b><small>${100 - best.fin} % del precio no financiado</small></div><span class="amt">${n0(P - best.L)}</span></li>
      ${compra.impuestos.partes.map(([t, x]) => `<li><div><b>Impuestos</b><small>${esc(t)}</small></div><span class="amt">${x == null ? "Indíquelo" : n0(x)}</span></li>`).join("")}
      <li><div><b>Notaría, registro, gestoría y tasación</b><small>Estimación: ${n0(compra.gastos.notaria)} + ${n0(compra.gastos.registro)} + ${n0(compra.gastos.gestoria)} + ${n0(compra.gastos.tasacion)}</small></div><span class="amt">${n0(compra.gastosTotal)}</span></li>
      ${best.o.apertura ? `<li><div><b>Comisión de apertura</b><small>${esc(best.o.banco)}</small></div><span class="amt">${n0(best.o.apertura)}</span></li>` : ""}
      <li><div><b>Total necesario</b><small>Disponible: ${n0(sit.ahorro)}</small></div><span class="amt"><b>${n0(best.ahorroNec)}</b></span></li></ul>`) : ""}
  ${R.length ? card("Ofertas ordenadas", `<div class="filters"><label class="sel">Ordenar por <select id="hp-ord">${opt([["coste", "Coste total (intereses + gastos)"], ["cuota", "Cuota"], ["tae", "TAE publicada"], ["precio", "Precio máximo que permite"]], c.orden)}</select></label></div>
    <div class="tbl"><table><thead><tr><th>Entidad</th><th>Tipo</th><th class="num">Plazo</th><th class="num">Interés</th><th class="num">TAE</th><th class="num">Cuota</th><th class="num">Euríbor ±1</th><th class="num">Endeud.</th><th class="num">Ahorro nec.</th><th class="num">Ingresos mín.</th><th class="num">Precio máx.</th><th class="num">Coste total</th><th>Estado</th></tr></thead><tbody>
    ${R.map((r, i) => `<tr class="click" data-i="${i}"><td><b>${esc(r.o.banco)}</b><br><small>${esc(r.o.producto)}</small></td><td>${r.o.tipo}</td><td class="num">${r.plazo} a.</td>
      <td class="num">${tin(r.tIni)}${r.o.tipo !== "fija" ? `<br><small>${r.k / 12} a. · E+${tin(r.dif)}</small>` : ""}</td><td class="num">${tin(c.bonificada ? r.o.taeBon : r.o.taeSin)}</td>
      <td class="num">${n0(r.c0)}${r.o.tipo !== "fija" ? `<br><small>luego ${n0(r.cRev)}</small>` : ""}</td>
      <td class="num">${r.o.tipo === "fija" ? "—" : `${n0(r.cMas)}<br><small>${n0(r.cMenos)}</small>`}</td>
      <td class="num" style="color:${r.endeud > c.ratioMax ? RED : "inherit"}">${pcs(r.endeud)}</td><td class="num" style="color:${r.ahorroNec > sit.ahorro ? RED : "inherit"}">${n0(r.ahorroNec)}</td>
      <td class="num">${n0(r.sueldoMin)}</td><td class="num">${r.pMax ? n0(r.pMax) : "No alcanza"}</td><td class="num">${n0(r.costeTotal)}</td>
      <td>${r.viable ? chip("Viable", "i") : chip(r.motivos[0], "g")}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Interés: TIN ${c.bonificada ? "bonificado" : "sin bonificar"} del periodo inicial y, en variables y mixtas, años del periodo inicial y diferencial posterior. Cuota «luego»: tras el periodo inicial con el euríbor actual; «Euríbor ±1»: esa misma cuota con un punto más (arriba) o menos (abajo). Endeudamiento y ingresos mínimos se calculan con la cuota más alta de las dos. Coste total: intereses de todo el plazo con el euríbor constante, impuestos, gastos y comisión de apertura; no incluye el coste de los seguros y productos vinculados (sí incluido en la TAE publicada, calculada para el ejemplo de cada entidad). Con plazos distintos (cada entidad tiene su máximo) el coste total no es directamente comparable: a menor plazo, menos intereses pero cuota más alta. Pulse una fila para ver el detalle.</p>`) : ""}
  ${card("Fuentes y supuestos", `<ul class="vl"><li>Ofertas: ${esc([...new Set(offs.map((o) => o.fuente))].join("; "))}.</li><li>${esc(FUENTES_IMPUESTOS.itp)}.</li><li>${esc(FUENTES_IMPUESTOS.ajd)}.</li><li>${esc(FUENTES_IMPUESTOS.iva)}.</li><li>${esc(FUENTE_GASTOS)}</li>
    <li>Desde la Ley 5/2019, el banco paga la notaría, el registro, la gestoría y el impuesto de la escritura de hipoteca; el comprador paga los de la compraventa y la tasación.</li>
    <li>Se supone que la tasación coincide con el precio y que la base del impuesto es el precio (Hacienda aplica el mayor entre el precio y el valor de referencia del Catastro).</li>
    <li>Endeudamiento: cuota de la hipoteca más otras deudas, entre ingresos netos. Las entidades suelen exigir que no pase del 30–35 %.</li>
    <li>Plazo: el menor entre el deseado, el máximo de la entidad y la edad límite al terminar (${c.edadFinMax} años salvo que la entidad publique otra).</li></ul>`)}`;

  // ---- eventos
  const val = (f, n) => f.elements[n]?.value;
  const nOrNull = (x) => (x == null || String(x).trim() === "" ? null : num(String(x)));
  $("#hp-f1").addEventListener("change", (e) => { const f = e.currentTarget; guardar({ ingresos: nOrNull(val(f, "ingresos")), otrasDeudas: nOrNull(val(f, "otrasDeudas")) || 0, reservaMeses: nOrNull(val(f, "reservaMeses")) ?? 0,
    ahorroManual: nOrNull(val(f, "ahorroManual")), edad: nOrNull(val(f, "edad")), ratioMax: Number(val(f, "ratioMax")), joven: val(f, "joven") === "" ? null : val(f, "joven") === "si",
    ahorroTipos: [...f.querySelectorAll("input[name=ahorroTipos]:checked")].map((o) => o.value) }); });
  $("#hp-f2").addEventListener("change", (e) => { const f = e.currentTarget; const terrCambia = val(f, "territorio") !== c.territorio;
    guardar({ territorio: val(f, "territorio"), estado: val(f, "estado"), uso: val(f, "uso"), supuesto: terrCambia ? -1 : Number(val(f, "supuesto") ?? -1), tipoManual: val(f, "tipoManual")?.trim() ? num(val(f, "tipoManual")) : "",
      precio: nOrNull(val(f, "precio")), plazo: nOrNull(val(f, "plazo")) || 30, finPedida: nOrNull(val(f, "finPedida")), bonificada: val(f, "bonificada") === "1" }); });
  $("#hp-ord")?.addEventListener("change", (e) => guardar({ orden: e.target.value }));
  view.querySelectorAll("tr[data-i]").forEach((tr) => tr.addEventListener("click", () => detalle(R[Number(tr.dataset.i)], c, sit)));
  $("#hp-eon").onclick = () => euriborEnLinea();
  $("#hp-eman").onclick = () => modal("Euríbor a mano", `<form id="em" class="grid2"><label class="f"><span>Valor (%)</span><input name="v" inputmode="decimal" value="${String(eurib.valor).replace(".", ",")}"></label><label class="f"><span>Mes (AAAA-MM)</span><input name="m" value="${esc(eurib.mes || "")}"></label><div class="btns"><button class="pri">Guardar</button></div></form>`,
    { onMount: (d) => ($("#em", d).onsubmit = async (ev) => { ev.preventDefault(); const x = num($("#em", d).elements.v.value); if (x == null) return; closeModal(); await guardar({ euribor: { valor: x, mes: $("#em", d).elements.m.value.trim(), fuente: "Indicado por usted", origen: "manual" } }); }) });
  $("#hp-of").onclick = () => editorOfertas(c);
}

// Euríbor a un año e IRPH: primero el Banco de España (tipos oficiales del BOE); si no responde, el BCE
async function euriborEnLinea() {
  const msg = $("#hp-emsg"); msg.textContent = "Consultando el Banco de España…";
  try {
    const { euribor, irph } = await indicesBdE();
    await guardar({ euribor: { valor: euribor.valor, mes: euribor.mes, fuente: "Banco de España (tipo oficial de referencia)", origen: "bde", consultado: new Date().toISOString(), irph } });
    return toast(`Euríbor ${String(euribor.valor).replace(".", ",")} % (${euribor.mes})${irph ? ` · IRPH ${String(irph.valor).replace(".", ",")} %` : ""}`);
  } catch (e1) {
    msg.textContent = `Banco de España no disponible (${e1.name === "AbortError" ? "sin respuesta" : e1.message}); probando el BCE…`;
    try {
      const url = "https://data-api.ecb.europa.eu/service/data/FM/M.U2.EUR.RT.MM.EURIBOR1YD_.HSTA?lastNObservations=3&format=csvdata";
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(url, { signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) throw new Error("respuesta " + r.status);
      const lines = (await r.text()).trim().split(/\r?\n/), head = lines[0].split(","), iT = head.indexOf("TIME_PERIOD"), iV = head.indexOf("OBS_VALUE");
      const obs = lines.slice(1).map((l) => l.split(",")).map((x) => [x[iT], Number(x[iV])]).filter(([p, v]) => p && isFinite(v)).sort();
      if (!obs.length) throw new Error("sin datos");
      const [mes, valor] = obs[obs.length - 1];
      const d = new Date(), lim = new Date(d.getFullYear(), d.getMonth() - 3, 1).toISOString().slice(0, 7);
      if (mes < lim) throw new Error(`el último dato publicado es de ${mes}, demasiado antiguo`);
      await guardar({ euribor: { valor: round2(valor * 1000) / 1000, mes, fuente: "Banco Central Europeo (portal de datos)", origen: "bce", consultado: new Date().toISOString() } });
      toast(`Euríbor actualizado: ${String(valor).replace(".", ",")} % (${mes})`);
    } catch (e) {
      msg.textContent = `No se ha podido consultar en línea (Banco de España: ${e1.message}; BCE: ${e.name === "AbortError" ? "sin respuesta" : e.message}). Se mantiene el valor actual; puede indicarlo a mano.`;
    }
  }
}

function detalle(r, c, sit) {
  const o = r.o, años = (m) => (m / 12).toLocaleString("es-ES");
  modal(`${esc(o.banco)} · ${esc(o.producto)}`, `<div class="grid kpis k4">
      ${kpi("Hipoteca", n0(r.L), `${r.fin} % de ${n0(r.P)} · ${r.plazo} años`)}${kpi("Cuota inicial", n0(r.c0), o.tipo === "fija" ? `${tin(r.tIni)} fijo` : `${tin(r.tIni)} durante ${años(r.k)} años`)}
      ${o.tipo !== "fija" ? kpi("Cuota después", n0(r.cRev), `Euríbor actual + ${tin(r.dif)}`) : kpi("Intereses totales", n0(r.intereses))}
      ${kpi("Coste total", n0(r.costeTotal), "Intereses + impuestos + gastos")}
      ${o.tipo !== "fija" ? kpi("Con euríbor +1", n0(r.cMas), `Endeudamiento ${pcs(r.endeudMas)}`) + kpi("Con euríbor −1", n0(r.cMenos)) + kpi("Intereses totales", n0(r.intereses), "Euríbor constante") : ""}
      ${kpi("Endeudamiento", pcs(r.endeud), `Máximo ${pcs(c.ratioMax, 0)}`, r.endeud > c.ratioMax ? RED : OK)}${kpi("Ingresos netos mínimos", n0(r.sueldoMin) + "/mes")}
      ${kpi("Ahorro necesario", n0(r.ahorroNec), `Disponible ${n0(sit.ahorro)}`, r.ahorroNec > sit.ahorro ? RED : OK)}${kpi("Precio máximo con esta oferta", r.pMax ? n0(r.pMax) : "No alcanza")}
      ${kpi("TAE publicada", `${tin(o.taeBon)} / ${tin(o.taeSin)}`, "Bonificada / sin bonificar")}</div>
    ${r.viable ? `<p class="banner">Con los datos indicados, esta oferta es viable.</p>` : `<p class="banner warn">${r.motivos.map(esc).join(" · ")}</p>`}
    <ul class="rows"><li><div><b>Vinculaciones para el tipo bonificado</b><small>${esc(o.vinc || "—")}</small></div></li>
      <li><div><b>Condiciones</b><small>Financiación máxima ${o.fin || 80} %${o.fin2 ? ` (segunda vivienda ${o.fin2} %)` : ""}${o.finJoven ? ` · jóvenes hasta ${o.finJoven} %` : ""} · plazo máximo ${o.plazoMax || "—"} años${o.minPrestamo ? ` · préstamo mínimo ${n0(o.minPrestamo)}` : ""}${o.ingresosMin ? ` · ingresos mínimos ${n0(o.ingresosMin)}/mes` : ""} · comisión de apertura ${o.apertura ? n0(o.apertura) : "no tiene"}</small></div></li>
      ${o.notas ? `<li><div><b>Observaciones</b><small>${esc(o.notas)}</small></div></li>` : ""}
      <li><div><b>Fuente</b><small>${esc(o.fuente || "Indicada por usted")}${o.fecha ? " · " + esc(o.fecha) : ""}${o.origen === "corregida" ? " · corregida por usted" : ""}</small></div></li></ul>`, { wide: true });
}

// Editor de ofertas: corregir, ocultar o añadir
function editorOfertas(c) {
  const todas = [...OFERTAS_BASE.map((o) => ({ ...o, ...(c.ofertas[o.id] || {}), ref: true })), ...(c.propias || [])];
  modal("Ofertas de hipoteca", `<p class="hint">Las ofertas de referencia llevan su fuente y fecha. Puede corregirlas con lo que le ofrezca su banco, ocultarlas o añadir las suyas; los cambios se guardan en su OneDrive.</p>
    <div class="tbl"><table><thead><tr><th>Entidad</th><th>Tipo</th><th class="num">TIN</th><th class="num">Dif.</th><th>Fecha</th><th></th></tr></thead><tbody>
    ${todas.map((o, i) => `<tr><td>${o.oculta ? "<s>" : ""}<b>${esc(o.banco)}</b> · ${esc(o.producto)}${o.oculta ? "</s>" : ""}</td><td>${o.tipo}</td><td class="num">${tin(o.tinIni)}</td><td class="num">${o.tipo === "fija" ? "—" : "E+" + tin(o.dif)}</td><td>${esc(o.fecha || "")}</td>
      <td><button class="sm" data-ed="${i}">Editar</button></td></tr>`).join("")}</tbody></table></div>
    <div class="btns"><button class="pri" id="of-new">Añadir oferta</button></div>`, { wide: true, onMount: (d) => {
      d.querySelectorAll("[data-ed]").forEach((b) => (b.onclick = () => formOferta(c, todas[Number(b.dataset.ed)])));
      $("#of-new", d).onclick = () => formOferta(c, null);
    } });
}
function formOferta(c, o) {
  const F = [["banco", "Entidad"], ["producto", "Producto"], ["tinIni", "TIN inicial bonificado (%)"], ["tinIniSin", "TIN inicial sin bonificar (%)"], ["mesesIni", "Meses del periodo inicial (variable/mixta)"], ["dif", "Diferencial bonificado (%)"], ["difSin", "Diferencial sin bonificar (%)"],
    ["taeBon", "TAE bonificada (%)"], ["taeSin", "TAE sin bonificar (%)"], ["fin", "Financiación máxima (%)"], ["plazoMax", "Plazo máximo (años)"], ["apertura", "Comisión de apertura (€)"], ["minPrestamo", "Préstamo mínimo (€)"], ["vinc", "Vinculaciones"], ["notas", "Observaciones"], ["fuente", "Fuente"], ["fecha", "Fecha (AAAA-MM-DD)"]];
  const x = o || { tipo: "fija", fecha: new Date().toISOString().slice(0, 10), fuente: "Oferta recibida por el usuario" };
  modal(o ? "Editar oferta" : "Nueva oferta", `<form id="of" class="grid2"><label class="f"><span>Tipo</span><select name="tipo">${opt([["fija", "Fija"], ["variable", "Variable"], ["mixta", "Mixta"]], x.tipo)}</select></label>
    ${F.map(([k, l]) => `<label class="f"><span>${l}</span><input name="${k}" value="${esc(x[k] == null ? "" : typeof x[k] === "number" ? String(x[k]).replace(".", ",") : x[k])}"></label>`).join("")}
    <div class="btns"><button class="pri">Guardar</button>${o ? `<button type="button" id="of-hide">${o.oculta ? "Volver a mostrar" : "Ocultar"}</button>` : ""}${o?.ref ? `<button type="button" id="of-reset">Volver al dato de referencia</button>` : o ? `<button type="button" id="of-del">Eliminar</button>` : ""}</div></form>`, { wide: true, onMount: (d) => {
      const f = $("#of", d), numK = new Set(["tinIni", "tinIniSin", "mesesIni", "dif", "difSin", "taeBon", "taeSin", "fin", "plazoMax", "apertura", "minPrestamo"]);
      const leer = () => { const r = { tipo: f.elements.tipo.value }; for (const [k] of F) { const s = f.elements[k].value.trim(); r[k] = numK.has(k) ? (s === "" ? null : num(s)) : s; } return r; };
      const save = async (patch) => {
        if (o?.ref) { const ov = { ...c.ofertas, [o.id]: { ...(c.ofertas[o.id] || {}), ...patch } }; await guardar({ ofertas: ov }); }
        else { const list = [...(c.propias || [])]; const i = o ? list.findIndex((p) => p.id === o.id) : -1; const rec = { ...(o || { id: "u-" + Date.now().toString(36) }), ...patch }; if (i >= 0) list[i] = rec; else list.push(rec); await guardar({ propias: list }); }
        closeModal(); toast("Oferta guardada");
      };
      f.onsubmit = (e) => { e.preventDefault(); const r = leer(); if (!r.banco || r.tinIni == null) return toast("Indique al menos la entidad y el TIN"); if (r.tipo !== "fija" && (r.mesesIni == null || r.dif == null)) return toast("En variable o mixta indique los meses del periodo inicial y el diferencial"); save(r); };
      $("#of-hide", d) && ($("#of-hide", d).onclick = () => save({ oculta: !o.oculta }));
      $("#of-reset", d) && ($("#of-reset", d).onclick = async () => { const ov = { ...c.ofertas }; delete ov[o.id]; await guardar({ ofertas: ov }); closeModal(); toast("Restaurada la oferta de referencia"); });
      $("#of-del", d) && ($("#of-del", d).onclick = async () => { await guardar({ propias: (c.propias || []).filter((p) => p.id !== o.id) }); closeModal(); toast("Oferta eliminada"); });
    } });
}
