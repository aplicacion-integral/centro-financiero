// Gestiones Hipotecarias: capacidad de compra con sus datos reales, ranking de ofertas publicadas, endeudamiento,
// sensibilidad al euríbor (±1 punto), ahorro necesario e ingresos netos mínimos.
import { $, esc, eur, num, round2, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, chip, opt, modal, closeModal, toast, OK, RED } from "../ui.js";
import { OFERTAS_BASE, EURIBOR_RESPALDO, FUENTES_IMPUESTOS, FUENTE_GASTOS, PROV_TERR, PROVINCIAS_HIP } from "../hipotecas-datos.js";
import { analizar, territorio, calendario, costeCon } from "../hipoteca.js";
import { combo } from "../charts.js";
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

// Situación financiera a partir del registro contable: media de los últimos 12 meses completos con datos.
// Ingresos y gastos son los netos del registro: no incluyen traspasos entre cuentas ni compras o ventas de inversión.
function situacion(c) {
  const E = S.E, now = new Date(); const meses = [];
  for (let i = 1; i <= 12; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); meses.push([d.getFullYear(), d.getMonth()]); }
  const primero = E.L.length ? E.L.reduce((m, x) => (x.fecha < m ? x.fecha : m), "9999") : null;
  const validos = meses.filter(([y, m]) => primero && `${y}-${String(m + 1).padStart(2, "0")}` >= primero.slice(0, 7));
  const tot = validos.map(([y, m]) => { const a = `${y}-${String(m + 1).padStart(2, "0")}-01`, b = new Date(y, m + 1, 0); return E.totals(a, `${y}-${String(m + 1).padStart(2, "0")}-${String(b.getDate()).padStart(2, "0")}`); });
  const nM = tot.length || 1, ing = tot.reduce((s, t) => s + t.ing, 0) / nM, gas = tot.reduce((s, t) => s + t.gas, 0) / nM;
  const ctas = E.cuentas.filter((k) => k.estado !== "Baja");
  const incl = ctas.filter((k) => (c.ahorroTipos || AHORRO_TIPOS).includes(k.tipoCuenta || "Ordinaria"));
  const saldo = incl.reduce((s, k) => s + Math.max(0, k.saldo), 0);
  const gastos = c.gastosManual ?? gas, ingresos = c.ingresos ?? ing;
  const reserva = (c.reservaMeses || 0) * gastos;
  const desde = validos.length ? validos[validos.length - 1] : null, hasta = validos.length ? validos[0] : null;
  return { ingAuto: ing, gasAuto: gas, gastos, ingresos, ahorroMes: ingresos - gastos, nMeses: tot.length, desde, hasta, saldo, reserva, ctas, incl,
    patrimonio: E.patrimonio, ahorro: c.ahorroManual ?? Math.max(0, saldo - reserva) };
}
// Provincia elegida (o deducida de la comunidad guardada en versiones anteriores, o de la provincia del IPC)
function provinciaDe(c) {
  if (c.provincia && PROV_TERR[c.provincia]) return c.provincia;
  const ipcP = S.cat.ajustes.indicadores?.ipcProvincia;
  if (ipcP && PROV_TERR[ipcP] && (!c.territorio || PROV_TERR[ipcP] === c.territorio)) return ipcP;
  return Object.keys(PROV_TERR).find((p) => PROV_TERR[p] === c.territorio) || "Madrid";
}
const esVar = (r) => r.o.tipo !== "fija";

export async function renderHipotecas(view) {
  const c0 = cfg(), prov = provinciaDe(c0), c = { ...c0, provincia: prov, territorio: PROV_TERR[prov] };
  const sit = situacion(c), edad = [c.edad, S.cat.ajustes.indicadores?.edad].find((x) => typeof x === "number" && Number.isFinite(x)) ?? null;
  const eurib = c.euribor || { ...EURIBOR_RESPALDO, origen: "respaldo" }, e = eurib.valor;
  const T = territorio(c.territorio), offs = ofertas(c);
  const perfil = { ingresos: sit.ingresos, otrasDeudas: c.otrasDeudas || 0, ahorro: sit.ahorro, edad, joven: c.joven ?? (edad != null && edad <= 35), plazo: c.plazo, ratioMax: c.ratioMax,
    edadFinMax: c.edadFinMax, bonificada: c.bonificada, uso: c.uso, fin2Def: c.fin2Def, finPedida: c.finPedida };
  const v = { territorio: c.territorio, estado: c.estado, supuesto: c.estado === "usada" ? Number(c.supuesto) : -1, tipoManual: c.tipoManual };
  // Precio de cálculo: el indicado o, si no hay, el máximo alcanzable con la mejor oferta
  const maxes = offs.map((o) => analizar(o, 200000, perfil, e, v).pMax);
  const pMejor = Math.max(0, ...maxes), P = c.precio || pMejor;
  const R = P > 0 ? offs.map((o) => analizar(o, P, perfil, e, v)) : [];
  const ord = { coste: (a, b) => a.costeTotal - b.costeTotal, cuota: (a, b) => a.cRef - b.cRef, tae: (a, b) => (c.bonificada ? a.o.taeBon - b.o.taeBon : a.o.taeSin - b.o.taeSin), precio: (a, b) => b.pMax - a.pMax }[c.orden] || ((a, b) => a.costeTotal - b.costeTotal);
  R.sort((a, b) => (b.viable - a.viable) || (a.viable ? 0 : a.motivos.length - b.motivos.length) || ord(a, b));
  // Fija o variable: se comparan la fija viable más barata y la variable/mixta viable más barata por coste total.
  // Se elige la variable solo si también sale más barata con el euríbor un punto más alto; si no, la fija.
  const viables = R.filter((r) => r.viable), porCoste = (a, b) => a.costeTotal - b.costeTotal;
  const bF = viables.filter((r) => !esVar(r)).sort(porCoste)[0] || null, bV = viables.filter(esVar).sort(porCoste)[0] || null;
  const escV = bV ? { menos: costeCon(bV, Math.max(0, e - 1)), act: costeCon(bV, e), mas: costeCon(bV, e + 1) } : null;
  let reco = null, best = null, motivoReco = "";
  if (bF && bV) { reco = escV.mas < bF.costeTotal ? "variable" : "fija"; best = reco === "variable" ? bV : bF;
    motivoReco = reco === "variable" ? `La variable sale más barata incluso si el euríbor sube un punto (${n0(escV.mas)} frente a ${n0(bF.costeTotal)} de la fija).`
      : escV.act < bF.costeTotal ? `Con el euríbor actual la variable costaría ${n0(bF.costeTotal - escV.act)} menos, pero si sube un punto costaría ${n0(escV.mas - bF.costeTotal)} más que la fija: la fija elimina ese riesgo.`
      : `La fija sale más barata ya con el euríbor actual (${n0(bF.costeTotal)} frente a ${n0(escV.act)}).`; }
  else if (bF) { reco = "fija"; best = bF; motivoReco = "Es la única modalidad viable con sus datos."; }
  else if (bV) { reco = "variable"; best = bV; motivoReco = "Es la única modalidad viable con sus datos."; }
  const cercana = !best && R.length ? [...R].sort((a, b) => a.motivos.length - b.motivos.length || porCoste(a, b))[0] : null;
  const mesTxt = ([y, m]) => `${MESES[m].slice(0, 3).toLowerCase()} ${y}`;

  view.innerHTML = `<div class="pagehead"><h1>Gestiones Hipotecarias</h1><div class="btns" style="margin:0"><button id="hp-of">Ofertas (${offs.length})</button></div></div>
  <div class="banner">Cálculo con las ofertas <b>publicadas</b> por las entidades (fuente y fecha en cada una) y con sus datos del registro contable. Es una estimación: el banco fija las condiciones finales según su perfil y su tasación.</div>
  ${card("1 · Euríbor a 12 meses", `<div class="grid kpis k4">${kpi("Valor usado", t3(e), `${esc(eurib.fuente || "")}${eurib.mes ? " · " + esc(eurib.mes) : ""}`, "", "#FF6A13")}${kpi("Escenario +1 punto", t3(e + 1))}${kpi("Escenario −1 punto", t3(Math.max(0, e - 1)))}${kpi("IRPH entidades", eurib.irph ? t3(eurib.irph.valor) : "—", eurib.irph ? `Banco de España · ${esc(eurib.irph.mes)}` : "Se obtiene al actualizar en línea")}${kpi("Origen", eurib.origen === "bde" ? "En línea (Banco de España)" : eurib.origen === "bce" ? "En línea (BCE)" : eurib.origen === "manual" ? "Indicado por usted" : "Dato de respaldo", eurib.consultado ? "Consultado el " + new Date(eurib.consultado).toLocaleString("es-ES") : "")}</div>
    <div class="btns"><button id="hp-eon">Actualizar en línea</button><button id="hp-eman">Indicar a mano</button></div><p class="hint" id="hp-emsg">Las revisiones de las hipotecas usan la media mensual oficial del euríbor a un año que publica el Banco de España en el BOE. El IRPH es el tipo medio de los préstamos hipotecarios a más de tres años del conjunto de entidades.</p>`)}
  ${card("2 · Su situación", `<div class="grid kpis k4">
      ${kpi("Ingresos netos al mes", eur(sit.ingresos), c.ingresos != null ? "Indicados por usted" : sit.nMeses ? `Media de ${sit.nMeses} meses (${mesTxt(sit.desde)} – ${mesTxt(sit.hasta)})` : "Sin datos: indíquelos")}
      ${kpi("Gastos netos al mes", eur(sit.gastos), c.gastosManual != null ? "Indicados por usted" : "Media del registro contable")}
      ${kpi("Capacidad de ahorro al mes", eur(sit.ahorroMes), "Ingresos − gastos", sit.ahorroMes >= 0 ? OK : RED)}
      ${kpi("Ahorro disponible para la compra", eur(sit.ahorro), c.ahorroManual != null ? "Indicado por usted" : `${eur(sit.saldo)} en cuentas − reserva de ${c.reservaMeses} meses (${eur(sit.reserva)})`, "", "#73948E")}
      ${kpi("Cuota máxima recomendable", eur(Math.max(0, c.ratioMax * sit.ingresos - (c.otrasDeudas || 0))), `${pcs(c.ratioMax, 0)} de los ingresos${c.otrasDeudas ? " menos otras deudas" : ""}`)}
      ${kpi("Precio máximo de vivienda", pMejor ? n0(pMejor) : "—", pMejor ? "Con la oferta que más permite" : "Con estos datos no alcanza")}
    </div>
    <p class="hint">Ingresos y gastos netos: la media de los últimos meses completos del registro contable, sin traspasos entre sus cuentas ni compras o ventas de inversión (no son ingresos ni gastos). Puede escribirlos a mano si prefiere otra cifra.</p>
    <form id="hp-f1" class="grid2" style="margin-top:12px">
      <label class="f"><span>Ingresos netos al mes (vacío = automático)</span><input name="ingresos" inputmode="decimal" placeholder="${round2(sit.ingAuto)}" value="${esc(c.ingresos ?? "")}"></label>
      <label class="f"><span>Gastos netos al mes (vacío = automático)</span><input name="gastosManual" inputmode="decimal" placeholder="${round2(sit.gasAuto)}" value="${esc(c.gastosManual ?? "")}"></label>
      <label class="f"><span>Ahorro para la compra (vacío = automático)</span><input name="ahorroManual" inputmode="decimal" placeholder="${round2(Math.max(0, sit.saldo - sit.reserva))}" value="${esc(c.ahorroManual ?? "")}"></label>
      <label class="f"><span>Reserva de seguridad (meses de gasto que no se tocan)</span><input name="reservaMeses" inputmode="decimal" value="${esc(c.reservaMeses ?? "")}"></label>
      <label class="f"><span>Otras deudas al mes (préstamos, tarjetas…)</span><input name="otrasDeudas" inputmode="decimal" value="${esc(c.otrasDeudas || "")}" placeholder="0"></label>
      <label class="f"><span>Edad del titular de más edad</span><input name="edad" inputmode="numeric" value="${esc(edad ?? "")}" placeholder="Años"></label>
      <label class="f"><span>Endeudamiento máximo</span><select name="ratioMax">${opt([[0.3, "30 % (prudente)"], [0.35, "35 % (habitual)"], [0.4, "40 % (límite alto)"]], c.ratioMax)}</select></label>
      <label class="f"><span>¿Algún titular tiene 35 años o menos?</span><select name="joven">${opt([["", "Según la edad"], ["si", "Sí"], ["no", "No"]], c.joven == null ? "" : c.joven ? "si" : "no")}</select></label>
      <div class="f"><span>Cuentas que cuentan como ahorro (cálculo automático)</span><div class="checks">${[...new Set(sit.ctas.map((k) => k.tipoCuenta || "Ordinaria"))].map((t) => `<label class="chk"><input type="checkbox" name="ahorroTipos" value="${esc(t)}" ${(c.ahorroTipos || AHORRO_TIPOS).includes(t) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div></div>
    </form>`)}
  ${card("3 · La vivienda", `<form id="hp-f2" class="grid2">
      <label class="f"><span>Provincia</span><select name="provincia">${opt(PROVINCIAS_HIP, prov)}</select></label>
      <label class="f"><span>Tipo de vivienda</span><select name="estado">${opt([["usada", "Segunda mano (ITP)"], ["nueva", `Obra nueva (${T.ivaNombre || "IVA"} + AJD)`], ["protegida", "Obra nueva protegida (IVA reducido + AJD)"]], c.estado)}</select></label>
      <label class="f"><span>Uso</span><select name="uso">${opt([["habitual", "Vivienda habitual"], ["segunda", "Segunda residencia"]], c.uso)}</select></label>
      <label class="f"><span>Precio de la vivienda (vacío = máximo alcanzable)</span><input name="precio" inputmode="decimal" value="${esc(c.precio ?? "")}" placeholder="${pMejor ? Math.round(pMejor) : ""}"></label>
      <label class="f"><span>Plazo deseado (años)</span><input name="plazo" inputmode="numeric" value="${esc(c.plazo ?? "")}"></label>
      <label class="f"><span>Financiación pedida (% · vacío = la máxima)</span><input name="finPedida" inputmode="decimal" value="${esc(c.finPedida ?? "")}" placeholder="80"></label>
      <details class="adv"${Number(c.supuesto) >= 0 || (c.tipoManual !== "" && c.tipoManual != null) || !c.bonificada ? " open" : ""}><summary>Opciones avanzadas (la aplicación las calcula; cámbielas solo si lo necesita)</summary><div class="grid2">
        ${c.estado === "usada" ? `<label class="f"><span>Supuesto fiscal (ITP)</span><select name="supuesto">${opt([[-1, `General: ${T.escala ? "escala " + T.escala.map(([, t]) => String(t).replace(".", ",")).join("–") + " %" : String(T.itp).replace(".", ",") + " %"}`], ...T.red.map(([d, t], i) => [i, `${String(t).replace(".", ",")} % · ${d}`])], c.supuesto)}</select></label>` : ""}
        <label class="f"><span>Tipo de impuesto a mano (% · opcional)</span><input name="tipoManual" inputmode="decimal" value="${esc(c.tipoManual ?? "")}" placeholder="${T.ivaNombre === "IPSI" && c.estado !== "usada" ? "Obligatorio: tipo de IPSI" : "Solo si conoce su tipo exacto"}"></label>
        <label class="f"><span>Condiciones</span><select name="bonificada">${opt([["1", "Con bonificaciones (contratando lo vinculado)"], ["0", "Sin bonificaciones"]], c.bonificada ? "1" : "0")}</select></label></div></details>
    </form><p class="hint">Impuestos de ${esc(c.territorio)}${c.estado === "usada" ? `: ITP ${Number(c.supuesto) >= 0 ? "con tipo reducido" : "general"}` : ""}.${T.nota ? " " + esc(T.nota) : ""}</p>${c.estado === "usada" && Number(c.supuesto) >= 0 ? `<p class="hint">Los tipos reducidos exigen requisitos (edad, renta, valor, primera vivienda) que la aplicación no comprueba: confírmelos con la Hacienda de su comunidad.</p>` : ""}`)}
  ${P > 0 && best ? resultado(best, reco, motivoReco, bF, bV, escV, P, c, sit, e) : ""}
  ${P > 0 && !best && cercana ? card(`Resultado para una vivienda de ${n0(P)}`, `<div class="reco bad"><div><b>Ningún banco es viable con estos datos.</b> Como referencia se usa la oferta más cercana a serlo: <b>${esc(cercana.o.banco)}</b> · ${esc(cercana.o.producto)}. No se cumple: ${cercana.motivos.map(esc).join("; ")}.</div></div>
    <div class="grid kpis k3">${kpi("Hipoteca", n0(cercana.L), `Lo que pondría el banco: ${cercana.fin} % de ${n0(P)} · ${cercana.plazo} años`, "", "#FF6A13")}
      ${kpi("Cuota", n0(cercana.c0) + (Math.round(cercana.cRev) !== Math.round(cercana.c0) ? " → " + n0(cercana.cRev) : "") + "/mes", cercana.o.tipo === "fija" ? "Fija todo el plazo" : `Tras ${cercana.k / 12} año${cercana.k > 12 ? "s" : ""}, con el euríbor actual`)}
      ${kpi("Endeudamiento", pcs(cercana.endeud), `Máximo ${pcs(c.ratioMax, 0)}`, cercana.endeud > c.ratioMax ? RED : OK)}</div>`) : ""}
  ${R.length ? card("Ofertas ordenadas", `<div class="filters"><label class="sel">Ordenar por <select id="hp-ord">${opt([["coste", "Coste total (intereses + gastos)"], ["cuota", "Cuota"], ["tae", "TAE publicada"], ["precio", "Precio máximo que permite"]], c.orden)}</select></label></div>
    <div class="tbl"><table><thead><tr><th>Entidad</th><th>Tipo</th><th class="num">Plazo</th><th class="num">Interés</th><th class="num">TAE</th><th class="num">Cuota</th><th class="num">Euríbor ±1</th><th class="num">Endeud.</th><th class="num">Aporte nec.</th><th class="num">Ingresos mín.</th><th class="num">Precio máx.</th><th class="num">Coste total</th><th>Estado</th></tr></thead><tbody>
    ${R.map((r, i) => `<tr class="click" data-i="${i}"><td><b>${esc(r.o.banco)}</b><br><small>${esc(r.o.producto)}</small></td><td>${r.o.tipo}</td><td class="num">${r.plazo} a.</td>
      <td class="num">${tin(r.tIni)}${r.o.tipo !== "fija" ? `<br><small>${r.k / 12} a. · E+${tin(r.dif)}</small>` : ""}</td><td class="num">${tin(c.bonificada ? r.o.taeBon : r.o.taeSin)}</td>
      <td class="num">${n0(r.c0)}${r.o.tipo !== "fija" ? `<br><small>luego ${n0(r.cRev)}</small>` : ""}</td>
      <td class="num">${r.o.tipo === "fija" ? "—" : `${n0(r.cMas)}<br><small>${n0(r.cMenos)}</small>`}</td>
      <td class="num" style="color:${r.endeud > c.ratioMax ? RED : "inherit"}">${pcs(r.endeud)}</td><td class="num" style="color:${r.ahorroNec > sit.ahorro ? RED : "inherit"}">${n0(r.ahorroNec)}</td>
      <td class="num">${n0(r.sueldoMin)}</td><td class="num">${r.pMax ? n0(r.pMax) : "No alcanza"}</td><td class="num">${n0(r.costeTotal)}</td>
      <td>${r === best ? chip("Recomendada", "i") : r.viable ? chip("Viable", "s") : chip(r.motivos[0], "g")}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Interés: TIN ${c.bonificada ? "bonificado" : "sin bonificar"} del periodo inicial y, en variables y mixtas, años del periodo inicial y diferencial posterior. Cuota «luego»: tras el periodo inicial con el euríbor actual; «Euríbor ±1»: esa misma cuota con un punto más (arriba) o menos (abajo). Endeudamiento y ingresos mínimos se calculan con la cuota más alta de las dos. Coste total: intereses de todo el plazo con el euríbor constante, impuestos, gastos y comisión de apertura; no incluye el coste de los seguros y productos vinculados (sí incluido en la TAE publicada, calculada para el ejemplo de cada entidad). Con plazos distintos (cada entidad tiene su máximo) el coste total no es directamente comparable: a menor plazo, menos intereses pero cuota más alta. Pulse una fila para ver el detalle.</p>`) : ""}
  ${card("Fuentes y supuestos", `<ul class="vl"><li>Ofertas: ${esc([...new Set(offs.map((o) => o.fuente))].join("; "))}.</li><li>${esc(FUENTES_IMPUESTOS.itp)}.</li><li>${esc(FUENTES_IMPUESTOS.ajd)}.</li><li>${esc(FUENTES_IMPUESTOS.iva)}.</li><li>${esc(FUENTE_GASTOS)}</li>
    <li>Desde la Ley 5/2019, el banco paga la notaría, el registro, la gestoría y el impuesto de la escritura de hipoteca; el comprador paga los de la compraventa y la tasación.</li>
    <li>Se supone que la tasación coincide con el precio y que la base del impuesto es el precio (Hacienda aplica el mayor entre el precio y el valor de referencia del Catastro).</li>
    <li>Endeudamiento: cuota de la hipoteca más otras deudas, entre ingresos netos. Las entidades suelen exigir que no pase del 30–35 %.</li>
    <li>Plazo: el menor entre el deseado, el máximo de la entidad y la edad límite al terminar (${c.edadFinMax} años salvo que la entidad publique otra).</li></ul>`)}`;

  // ---- eventos
  const val = (f, n) => f.elements[n]?.value;
  const nOrNull = (x) => (x == null || String(x).trim() === "" ? null : num(String(x)));
  $("#hp-f1").addEventListener("change", (ev) => { const f = ev.currentTarget; guardar({ ingresos: nOrNull(val(f, "ingresos")), gastosManual: nOrNull(val(f, "gastosManual")), otrasDeudas: nOrNull(val(f, "otrasDeudas")) || 0, reservaMeses: nOrNull(val(f, "reservaMeses")) ?? 0,
    ahorroManual: nOrNull(val(f, "ahorroManual")), edad: nOrNull(val(f, "edad")), ratioMax: Number(val(f, "ratioMax")), joven: val(f, "joven") === "" ? null : val(f, "joven") === "si",
    ahorroTipos: [...f.querySelectorAll("input[name=ahorroTipos]:checked")].map((o) => o.value) }); });
  $("#hp-f2").addEventListener("change", (ev) => { const f = ev.currentTarget; const pv = val(f, "provincia"), terr = PROV_TERR[pv] || c.territorio, terrCambia = terr !== c.territorio;
    guardar({ provincia: pv, territorio: terr, estado: val(f, "estado"), uso: val(f, "uso"), supuesto: terrCambia ? -1 : Number(val(f, "supuesto") ?? -1), tipoManual: val(f, "tipoManual")?.trim() ? num(val(f, "tipoManual")) : "",
      precio: nOrNull(val(f, "precio")), plazo: nOrNull(val(f, "plazo")) || 30, finPedida: nOrNull(val(f, "finPedida")), bonificada: val(f, "bonificada") === "1" }); });
  $("#hp-ord")?.addEventListener("change", (e) => guardar({ orden: e.target.value }));
  view.querySelectorAll("tr[data-i]").forEach((tr) => tr.addEventListener("click", () => detalle(R[Number(tr.dataset.i)], c, sit)));
  $("#hp-eon").onclick = () => euriborEnLinea();
  $("#hp-eman").onclick = () => modal("Euríbor a mano", `<form id="em" class="grid2"><label class="f"><span>Valor (%)</span><input name="v" inputmode="decimal" value="${esc(String(eurib.valor).replace(".", ","))}"></label><label class="f"><span>Mes (AAAA-MM)</span><input name="m" value="${esc(eurib.mes || "")}"></label><div class="btns"><button class="pri">Guardar</button></div></form>`,
    { onMount: (d) => ($("#em", d).onsubmit = async (ev) => { ev.preventDefault(); const x = num($("#em", d).elements.v.value); if (x == null) return; closeModal(); await guardar({ euribor: { valor: x, mes: $("#em", d).elements.m.value.trim(), fuente: "Indicado por usted", origen: "manual" } }); }) });
  $("#hp-of").onclick = () => editorOfertas(c);
}

// ------------------------------------------------------------------ resultado: puntos 1 a 8
function resultado(best, reco, motivoReco, bF, bV, escV, P, c, sit, e) {
  const r = best, cp = r.compra, aporte = r.ahorroNec, sobra = sit.ahorro - aporte, ano0 = new Date().getFullYear();
  // 8 · Evolución anual del patrimonio hasta pagar la deuda: dinero + vivienda (valor de compra, constante) − deuda pendiente
  const cal = calendario(r, e), Ptot = sit.patrimonio, din0 = Ptot - aporte;
  const filas = [{ et: "Hoy", ano: ano0, cuotas: 0, intereses: 0, amortizado: 0, deuda: r.L, dinero: din0, neto: din0 + P - r.L, sin: Ptot }];
  let din = din0; cal.forEach((a, i) => { din += 12 * sit.ahorroMes - a.cuotas; filas.push({ et: String(ano0 + i + 1), ano: ano0 + i + 1, cuotas: a.cuotas, intereses: a.intereses, amortizado: a.amortizado, deuda: a.pendiente, dinero: din, neto: din + P - a.pendiente, sin: Ptot + 12 * (i + 1) * sit.ahorroMes }); });
  const negativo = filas.find((f) => f.dinero < 0);
  const ch = combo({ key: "hip-evolucion", height: 260, labels: filas.map((f) => f.et), lines: [
    { name: "Patrimonio neto con la compra", color: "#003C32", puntos: filas.length <= 31, values: filas.map((f) => f.neto) },
    { name: "Sin comprar (como ahora)", color: "#9A9FA5", dash: true, puntos: false, values: filas.map((f) => f.sin) },
    { name: "Dinero (cuentas e inversiones)", color: "#73948E", puntos: false, values: filas.map((f) => f.dinero) },
    { name: "Deuda pendiente", color: "#D92D20", puntos: false, values: filas.map((f) => f.deuda) },
    { name: "Valor de la vivienda", color: "#FF6A13", dash: "2 4", puntos: false, width: 1.6, values: filas.map(() => P) }] });
  const li = (t, sub, x, b) => `<li><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div><span class="amt">${b ? "<b>" + n0(x) + "</b>" : n0(x)}</span></li>`;
  const filaFV = (x, nombre, esc3) => x ? `<tr${x === best ? ' class="hlrow"' : ""}><td><b>${nombre}</b><br><small>${esc(x.o.banco)} · ${esc(x.o.producto)}</small></td><td class="num">${n0(x.c0)}${esVar(x) ? `<br><small>luego ${n0(x.cRev)}</small>` : ""}</td>
      <td class="num">${n0(esc3 ? esc3.menos : x.costeTotal)}</td><td class="num"><b>${n0(esc3 ? esc3.act : x.costeTotal)}</b></td><td class="num">${n0(esc3 ? esc3.mas : x.costeTotal)}</td><td>${x === best ? chip("Recomendada", "i") : ""}</td></tr>` : `<tr><td><b>${nombre}</b></td><td colspan="5" class="muted">Ninguna oferta viable de este tipo</td></tr>`;
  return card(`Resultado para una vivienda de ${n0(P)}`, `<div class="grid kpis k4">
      ${kpi("1 · Mejor opción", esc(r.o.banco), esc(r.o.producto), "", "#FF6A13")}
      ${kpi("2 · Tipo recomendado", reco === "fija" ? "Fija" : r.o.tipo === "mixta" ? "Mixta (con euríbor)" : "Variable (con euríbor)", reco === "fija" ? "Sin depender del euríbor" : `Euríbor + ${tin(r.dif)} tras ${r.k / 12} año${r.k > 12 ? "s" : ""}`)}
      ${kpi("3 · Aporte total necesario", n0(aporte), sobra >= 0 ? `Tiene ${n0(sit.ahorro)}: suficiente (sobran ${n0(sobra)})` : `Tiene ${n0(sit.ahorro)}: faltan ${n0(-sobra)}`, sobra >= 0 ? OK : RED, "#73948E")}
      ${kpi("4 · Endeudamiento", pcs(r.endeud), `Máximo ${pcs(c.ratioMax, 0)}${esVar(r) ? ` · con euríbor +1: ${pcs(r.endeudMas)}` : ""}`, r.endeud > c.ratioMax ? RED : OK)}
      ${kpi("5 · Hipoteca (lo que pone el banco)", n0(r.L), `${r.fin} % del precio · ${r.plazo} años`)}
      ${kpi("Cuota mensual", n0(r.c0) + (Math.round(r.cRev) !== Math.round(r.c0) ? " → " + n0(r.cRev) : ""), r.o.tipo === "fija" ? "Fija todo el plazo" : `Tras ${r.k / 12} año${r.k > 12 ? "s" : ""}, con el euríbor actual${esVar(r) ? ` (±1 punto: ${n0(r.cMenos)} – ${n0(r.cMas)})` : ""}`)}
      ${kpi("6 · Ingresos netos mínimos", n0(r.sueldoMin) + "/mes", `Con un aporte inicial de ${n0(aporte)}, para no pasar del ${pcs(c.ratioMax, 0)} de endeudamiento`)}
      ${kpi("Coste total", n0(r.costeTotal), `Intereses ${n0(r.intereses)} + impuestos y gastos ${n0(cp.total + (r.o.apertura || 0))}`)}</div>
    <h3>2 · ¿Fija o variable?</h3>
    <div class="reco"><div><b>Recomendación: ${reco === "fija" ? "cuota fija" : "cuota variable o mixta"}.</b> ${esc(motivoReco)}</div></div>
    <div class="tbl"><table><thead><tr><th>Mejor oferta viable de cada tipo</th><th class="num">Cuota</th><th class="num">Coste total · euríbor −1</th><th class="num">Coste total · euríbor actual (${t3(e)})</th><th class="num">Coste total · euríbor +1</th><th></th></tr></thead><tbody>
      ${filaFV(bF, "Fija", null)}${filaFV(bV, "Variable o mixta", escV)}</tbody></table></div>
    <p class="hint">El euríbor futuro no se conoce: se supone constante durante todo el plazo en cada escenario. La fija no cambia con el euríbor. Coste total = intereses + impuestos + gastos de compra + comisión de apertura${bF && bV && bF.plazo !== bV.plazo ? `; atención: los plazos son distintos (${bF.plazo} y ${bV.plazo} años), y a más plazo más intereses` : ""}.</p>
    <h3>7 · Lo que hay que poner al comprar</h3>
    <ul class="rows">
      ${li("Precio de la vivienda", "", P)}
      ${li("− Hipoteca: lo que pone el banco", `${r.fin} % del precio`, r.L)}
      ${li("= Entrada", `${100 - r.fin} % del precio no financiado`, P - r.L)}
      ${cp.impuestos.partes.map(([t, x]) => `<li><div><b>+ Impuestos</b><small>${esc(t)}</small></div><span class="amt">${x == null ? "Indíquelo" : n0(x)}</span></li>`).join("")}
      ${li("+ Notaría (compraventa)", "Estimación según el precio", cp.gastos.notaria)}
      ${li("+ Registro de la Propiedad", "Estimación según el precio", cp.gastos.registro)}
      ${li("+ Gestoría", "Estimación", cp.gastos.gestoria)}
      ${li("+ Tasación", "La paga el comprador", cp.gastos.tasacion)}
      ${r.o.apertura ? li("+ Comisión de apertura", esc(r.o.banco), r.o.apertura) : ""}
      ${li("= Aporte total necesario", `Disponible: ${n0(sit.ahorro)}`, aporte, true)}
      <li><div><b>${sobra >= 0 ? "Le sobran" : "Le faltan"}</b><small>${sobra >= 0 ? "Quedan como colchón después de comprar" : "Habría que ahorrarlos antes de comprar o pedir más financiación"}</small></div><span class="amt" style="color:${sobra >= 0 ? OK : RED}"><b>${n0(Math.abs(sobra))}</b></span></li></ul>
    <p class="hint">Lo paga el banco (Ley 5/2019): notaría, registro y gestoría de la escritura de hipoteca y su impuesto (AJD).</p>
    <h3>8 · Evolución del patrimonio hasta pagar la hipoteca</h3>
    ${negativo ? `<div class="reco bad"><div>Con un ahorro de ${eur(sit.ahorroMes)} al mes y una cuota de ${n0(r.cRef)}, el dinero disponible se agota en ${negativo.et === "Hoy" ? "el momento de la compra" : negativo.et}: la cuota supera lo que ahorra cada mes.</div></div>` : ""}
    ${ch}
    <details class="mt"><summary>Tabla año a año (${cal.length} años)</summary><div class="tbl"><table><thead><tr><th>Año</th><th class="num">Cuotas pagadas</th><th class="num">Intereses</th><th class="num">Capital amortizado</th><th class="num">Deuda pendiente</th><th class="num">Dinero</th><th class="num">Patrimonio neto</th><th class="num">Sin comprar</th></tr></thead><tbody>
      ${filas.map((f) => `<tr><td><b>${f.et}</b></td><td class="num">${f.cuotas ? n0(f.cuotas) : "—"}</td><td class="num">${f.intereses ? n0(f.intereses) : "—"}</td><td class="num">${f.amortizado ? n0(f.amortizado) : "—"}</td><td class="num">${n0(f.deuda)}</td><td class="num" style="color:${f.dinero < 0 ? RED : "inherit"}">${n0(f.dinero)}</td><td class="num"><b>${n0(f.neto)}</b></td><td class="num">${n0(f.sin)}</td></tr>`).join("")}</tbody></table></div></details>
    <p class="hint">Supuestos: se parte de su patrimonio actual (${n0(Ptot)}, todas las cuentas e inversiones) menos el aporte de la compra; cada año se suma su ahorro actual (${eur(sit.ahorroMes)} al mes × 12) y se restan las cuotas pagadas. Patrimonio neto = dinero + valor de la vivienda (precio de compra, sin revalorización) − deuda pendiente. ${esVar(r) ? "Euríbor constante en el valor actual. " : ""}No incluye rentabilidad del dinero ahorrado, inflación, subidas de sueldo ni gastos de la vivienda (IBI, comunidad, seguros). «Sin comprar» es la referencia de seguir como ahora; la diferencia con el patrimonio con la compra son los intereses, impuestos y gastos pagados, sin contar el valor de disponer de la vivienda ni su posible revalorización.</p>`);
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
