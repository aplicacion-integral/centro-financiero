// Planificar › Vivienda (gestiones hipotecarias), dos modos con las mismas ofertas, fórmulas y situación (js/situacion.js):
// · «¿Qué me puedo permitir?» (2.29.0): sin precio, lo que le presta cada banco y la vivienda máxima que le permite.
// · «Comprar una vivienda: ¿cuánto necesito ahorrar?» (2.30.0, sustituye a «Simular una compra concreta»): para el precio indicado,
//   el préstamo máximo de cada banco (financiación máxima o cuota máxima, lo que sea menor), el ahorro necesario desglosado (entrada,
//   impuestos, notaría, registro, gestoría, tasación, otros), cuánto le falta y la fecha en que lo tendría con dos ritmos de ahorro.
//   Cálculo en js/vivienda.js y js/hipoteca.js (ahorroNecesario), compartido con el informe anual en PDF.
import { $, esc, eur, num, round2, MESES, textoColchon } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, chip, opt, modal, closeModal, toast, OK, RED, cabecera, testigo } from "../ui.js";
import { OFERTAS_BASE, FUENTES_IMPUESTOS, FUENTE_GASTOS, PROV_TERR, PROVINCIAS_HIP, gastosCompra, ICO, icoPrecioMax } from "../hipotecas-datos.js";
import { territorio, capacidadOferta, fechaObjetivo } from "../hipoteca.js";
const fechaPara = (x, ritmo) => fechaObjetivo(x.falta, ritmo);
const eurS = (x) => (x < 0 ? "−" + eur(-x) : eur(x));   // con el signo menos tipográfico
import { datosVivienda, calculoCompra, cfgHipotecas, textoFecha } from "../vivienda.js";
import { guardarSituacion, calcularSituacion } from "../situacion.js";
import { indicesBdE } from "../indices.js";
const dec = (x) => String(round2(Number(x) || 0)).replace(".", ",");   // ejemplos con coma decimal (S-1)

const pcs = (x, d = 1) => (x == null ? "—" : (x * 100).toFixed(d).replace(".", ",") + " %");
const t3 = (x) => (x == null ? "—" : x.toFixed(3).replace(".", ",") + " %");
const tin = (x) => (x == null ? "—" : String(round2(x)).replace(".", ",") + " %");
const n0 = (x) => (x == null || !isFinite(x) ? "—" : (x < 0 ? "−" : "") + Math.round(Math.abs(x)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " €");

const cfg = cfgHipotecas;
async function guardar(patch) { const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = cfg(); await ctx.saveAjuste("hipotecas", { ...cur, ...patch }); }

// Situación financiera: común con Planificar › Préstamos (js/situacion.js, 2.29.0)
export const situacion = calcularSituacion;
const esVar = (r) => r.o.tipo !== "fija";

export async function renderHipotecas(view) {
  const D = datosVivienda(), { SA, c, sit, edad, eurib, e, perfil, v, offs } = D, prov = c.provincia, c0 = cfg();
  // Sin provincia elegida no se calcula nada: los impuestos de la compra dependen de ella. Se pide una vez y se recuerda (S4-06)
  if (!prov) {
    view.innerHTML = `${cabecera("Vivienda")}${card("¿En qué provincia busca la vivienda?", `<p>Los impuestos de la compra dependen de la provincia. Elíjala una vez; después podrá cambiarla en esta misma pantalla.</p><label class="f"><span>Provincia</span><select id="hp-prov">${opt(PROVINCIAS_HIP, "", "— elija —")}</select></label>`)}`;
    $("#hp-prov").onchange = (ev) => { if (ev.target.value) guardar({ provincia: ev.target.value, territorio: PROV_TERR[ev.target.value] }); }; return;
  }
  const modo = c.modo === "compra" || c.modo === "simular" ? "compra" : "permitir";   // «simular» (2.29.0) pasa a ser «compra»
  const T = territorio(c.territorio);
  const CAP = offs.map((o) => capacidadOferta(o, perfil, e, v, D.gastos)), pMejor = Math.max(0, ...CAP.map((x) => x.P));
  const PERM = modo === "permitir" ? permitir(CAP, c, sit, e) : null, COMPRA = modo === "compra" ? compra(D, calculoCompra(D)) : null;
  const mesTxt = ([y, m]) => `${MESES[m].slice(0, 3).toLowerCase()} ${y}`;

  const cardEur = card("1 · Euríbor a 12 meses", `<div class="grid kpis k4">${kpi("Valor usado", t3(e), `${esc(eurib.fuente || "")}${eurib.mes ? " · " + esc(eurib.mes) : ""}`, "", "#FF6A13")}${kpi("Escenario +1 punto", t3(e + 1))}${kpi("Escenario −1 punto", t3(Math.max(0, e - 1)))}${kpi("IRPH entidades", eurib.irph ? t3(eurib.irph.valor) : "—", eurib.irph ? `Banco de España · ${esc(eurib.irph.mes)}` : "Se obtiene al actualizar en línea")}${kpi("Origen", eurib.origen === "bde" ? "En línea (Banco de España)" : eurib.origen === "bce" ? "En línea (BCE)" : eurib.origen === "manual" ? "Indicado por usted" : "Dato de respaldo", eurib.consultado ? "Consultado el " + new Date(eurib.consultado).toLocaleString("es-ES") : "")}</div>
    <div class="btns"><button id="hp-eon">Actualizar en línea</button><button id="hp-eman">Indicar a mano</button></div><p class="hint" id="hp-emsg">Las revisiones de las hipotecas usan la media mensual oficial del euríbor a un año que publica el Banco de España en el BOE. El IRPH es el tipo medio de los préstamos hipotecarios a más de tres años del conjunto de entidades.</p>`);
  const cardSit = card(`${modo === "compra" ? "3 · Su situación actual" : "2 · Su situación"}`, `<div class="grid kpis k4">
      ${kpi("Ingresos netos al mes", eur(sit.ingresos), c.ingresos != null ? "Indicados por usted" : sit.nMeses ? `Media de ${sit.nMeses} meses (${mesTxt(sit.desde)} – ${mesTxt(sit.hasta)})` : "Sin datos: indíquelos")}
      ${kpi("Gastos netos al mes", eur(sit.gastos), c.gastosManual != null ? "Indicados por usted" : "Media del registro contable")}
      ${kpi("Capacidad de ahorro al mes", eur(sit.ahorroMes), "Ingresos − gastos", sit.ahorroMes >= 0 ? OK : RED)}
      ${kpi("Ahorro disponible para la compra", eur(sit.ahorro), `${c.ahorroManual != null ? "Sus ahorros" : "Saldo de sus cuentas"} − colchón de ${sit.reservaMeses} meses: ${textoColchon(sit)}`, "", "#73948E")}
      ${c.cotitularIng ? kpi("Ingresos con el cotitular", eur(c.ingTotal), `${eur(sit.ingresos)} suyos + ${eur(c.cotitularIng)} del cotitular`) : ""}
      ${kpi("Cuota máxima recomendable", eur(Math.max(0, c.ratioMax * c.ingTotal - (c.otrasDeudas || 0))), `${pcs(c.ratioMax, 0)} de los ingresos${c.cotitularIng ? " (con el cotitular)" : ""}${c.otrasDeudas ? " menos otras deudas" : ""}`)}
      ${kpi("Precio máximo de vivienda", pMejor ? n0(pMejor) : "—", pMejor ? "Con la oferta que más permite" : "Con estos datos no alcanza")}
    </div>
    <p class="hint">Ingresos y gastos netos: la media de los últimos meses completos del registro contable, sin traspasos entre sus cuentas ni compras o ventas de inversión (no son ingresos ni gastos). Puede escribirlos a mano si prefiere otra cifra. Cuotas de deudas actuales: ${c.deudasManual != null ? "indicadas por usted" : SA.det.length ? `${SA.det.length} pago${SA.det.length === 1 ? "" : "s"} periódico${SA.det.length === 1 ? "" : "s"} de préstamo o crédito detectado${SA.det.length === 1 ? "" : "s"} (${eur(SA.deudasAuto)} al mes)` : "ninguna detectada"}. Son los mismos datos que en Planificar › Préstamos: lo que cambie aquí cambia también allí.</p>
    <form id="hp-f1" class="grid2" style="margin-top:12px">
      <label class="f"><span>Ingresos netos al mes (vacío = automático)</span><input name="ingresos" inputmode="decimal" placeholder="${dec(round2(sit.ingAuto))}" value="${esc(c.ingresos ?? "")}"></label>
      <label class="f"><span>Gastos netos al mes (vacío = automático)</span><input name="gastosManual" inputmode="decimal" placeholder="${dec(round2(sit.gasAuto))}" value="${esc(c.gastosManual ?? "")}"></label>
      <label class="f"><span>Ahorros (vacío = saldo de sus cuentas; se les resta el colchón)</span><input name="ahorroManual" inputmode="decimal" placeholder="${dec(round2(sit.saldo))}" value="${esc(c.ahorroManual ?? "")}"></label>
      <label class="f"><span>Colchón de emergencia (meses de gasto que no se tocan; 3–6 recomendado)</span><input name="reservaMeses" inputmode="decimal" value="${esc(c.reservaMeses ?? "")}"></label>
      <label class="f"><span>Cuotas de deudas actuales al mes (vacío = automático)</span><input name="deudasManual" inputmode="decimal" value="${esc(c.deudasManual ?? "")}" placeholder="${dec(SA.deudasAuto)}"></label>
      <label class="f"><span>Ingresos netos de un cotitular al mes (opcional; se suman a los suyos en Vivienda)</span><input name="cotitular" inputmode="decimal" value="${esc(c.cotitular == null ? "" : dec(c.cotitular))}" placeholder="0"></label>
      <label class="f"><span>Edad del titular de más edad</span><input name="edad" inputmode="numeric" value="${esc(edad ?? "")}" placeholder="Años"></label>
      <label class="f"><span>Endeudamiento máximo (% de los ingresos; 35 habitual, 30 prudente, 40 límite alto; el mismo que en Préstamos)</span><input name="ratioMax" inputmode="decimal" value="${esc(String(round2((c.ratioMax || 0.35) * 100)).replace(".", ","))}"></label>
      <label class="f"><span>¿Algún titular tiene 35 años o menos?</span><select name="joven">${opt([["", "Según la edad"], ["si", "Sí"], ["no", "No"]], c.joven == null ? "" : c.joven ? "si" : "no")}</select></label>
      <div class="f"><span>Cuentas que cuentan como ahorro (cálculo automático)</span><div class="checks">${[...new Set(sit.ctas.map((k) => k.tipoCuenta || "Ordinaria"))].map((t) => `<label class="chk"><input type="checkbox" name="ahorroTipos" value="${esc(t)}" ${(c.ahorroTipos || AHORRO_TIPOS).includes(t) ? "checked" : ""}> ${esc(t)}</label>`).join("")}</div></div>
    </form>`);
  const cardViv = card(`${modo === "compra" ? "2 · La vivienda" : "3 · La vivienda"}`, `<form id="hp-f2" class="grid2">
      <label class="f"><span>Provincia</span><select name="provincia">${opt(PROVINCIAS_HIP, prov)}</select></label>
      <label class="f"><span>Tipo de vivienda</span><select name="estado">${opt([["usada", "Segunda mano (ITP)"], ["nueva", `Obra nueva (${T.ivaNombre || "IVA"} + AJD)`], ["protegida", "Obra nueva protegida (IVA reducido + AJD)"]], c.estado)}</select></label>
      <label class="f"><span>Uso</span><select name="uso">${opt([["habitual", "Vivienda habitual"], ["segunda", "Segunda residencia"]], c.uso)}</select></label>
      ${modo === "compra" ? `<label class="f"><span>Precio de compra de la vivienda (€)</span><input name="precio" inputmode="decimal" value="${esc(c.precio == null ? "" : dec(c.precio))}" placeholder="Por ejemplo, 150.000"></label>` : ""}
      <label class="f"><span>Plazo deseado (años)</span><input name="plazo" inputmode="numeric" value="${esc(c.plazo ?? "")}"></label>
      <label class="f"><span>Financiación pedida (% · vacío = la máxima)</span><input name="finPedida" inputmode="decimal" value="${esc(c.finPedida ?? "")}" placeholder="80"></label>
      <details class="adv"${Number(c.supuesto) >= 0 || (c.tipoManual !== "" && c.tipoManual != null) || !c.bonificada ? " open" : ""}><summary>Opciones avanzadas (la aplicación las calcula; cámbielas solo si lo necesita)</summary><div class="grid2">
        ${c.estado === "usada" ? `<label class="f"><span>Supuesto fiscal (ITP)</span><select name="supuesto">${opt([[-1, `General: ${T.escala ? "escala " + T.escala.map(([, t]) => String(t).replace(".", ",")).join("–") + " %" : String(T.itp).replace(".", ",") + " %"}`], ...T.red.map(([d, t], i) => [i, `${String(t).replace(".", ",")} % · ${d}`])], c.supuesto)}</select></label>` : ""}
        <label class="f"><span>Tipo de impuesto a mano (% · opcional)</span><input name="tipoManual" inputmode="decimal" value="${esc(c.tipoManual ?? "")}" placeholder="${T.ivaNombre === "IPSI" && c.estado !== "usada" ? "Obligatorio: tipo de IPSI" : "Solo si conoce su tipo exacto"}"></label>
        <label class="f"><span>Condiciones</span><select name="bonificada">${opt([["1", "Con bonificaciones (contratando lo vinculado)"], ["0", "Sin bonificaciones"]], c.bonificada ? "1" : "0")}</select></label>
        ${modo === "compra" ? gastosForm(c) : ""}</div></details>
    </form><p class="hint">Impuestos de ${esc(c.territorio)}${c.estado === "usada" ? `: ITP ${Number(c.supuesto) >= 0 ? "con tipo reducido" : "general"}` : ""}.${T.nota ? " " + esc(T.nota) : ""}</p>${c.estado === "usada" && Number(c.supuesto) >= 0 ? `<p class="hint">Los tipos reducidos exigen requisitos (edad, renta, valor, primera vivienda) que la aplicación no comprueba: confírmelos con la Hacienda de su comunidad.</p>` : ""}`);
  view.innerHTML = `${cabecera("Gestiones hipotecarias", `<div class="btns" style="margin:0"><button id="hp-of">Ofertas (${offs.length})</button></div>`)}
  <div class="seg modos" id="hp-modo" role="tablist" aria-label="Modo de cálculo"><button type="button" role="tab" data-m="permitir" aria-selected="${modo === "permitir"}" class="${modo === "permitir" ? "on" : ""}">¿Qué me puedo permitir?</button><button type="button" role="tab" data-m="compra" aria-selected="${modo === "compra"}" class="${modo === "compra" ? "on" : ""}">Comprar una vivienda: ¿cuánto necesito ahorrar?</button></div>
  <p class="hint">${modo === "permitir" ? "Con su situación actual, qué le puede prestar cada banco, a qué cuota y qué vivienda le permite, sin indicar ningún precio." : "Con el precio de la vivienda que quiere comprar: cuánto le prestaría cada banco, cuánto tiene que aportar usted (entrada, impuestos y gastos, desglosados), cuánto le falta y cuándo lo tendría."}</p>
  ${PERM ? PERM.top : COMPRA.top}
  <div class="banner">Cálculo con las ofertas <b>publicadas</b> por las entidades (fuente y fecha en cada una) y con sus datos del registro contable. Es una estimación: el banco fija las condiciones finales según su perfil y su tasación.</div>
  ${modo === "compra" ? `${cardEur}${cardViv}${cardSit}${COMPRA ? COMPRA.tabla : ""}` : `${cardEur}${cardSit}${cardViv}${PERM.tabla}`}
  ${card("Fuentes y supuestos", `<ul class="vl"><li>Ofertas: ${esc([...new Set(offs.flatMap((o) => String(o.fuente || "").split("; ")).filter(Boolean))].join("; "))}.</li><li>${conAmt(FUENTES_IMPUESTOS.itp)}.</li><li>${conAmt(FUENTES_IMPUESTOS.ajd)}.</li><li>${conAmt(FUENTES_IMPUESTOS.iva)}.</li><li>${conAmt(FUENTE_GASTOS)}</li>
    <li>Ley 5/2019, de contratos de crédito inmobiliario, art. 14.1.e (según Consumo Responde, «Los gastos de formalización del préstamo hipotecario», modificada el 12/12/2025): el banco paga la gestoría, la notaría de la escritura de préstamo y la inscripción de la hipoteca en el registro; la tasación la paga el comprador. La notaría y el registro de la compraventa y sus impuestos (ITP o IVA + AJD) son del comprador.</li>
    <li>Se supone que la tasación coincide con el precio y que la base del impuesto es el precio (Hacienda aplica el mayor entre el precio y el valor de referencia del Catastro).</li>
    <li>Endeudamiento: cuota de la hipoteca más otras deudas, entre ingresos netos. Las entidades suelen exigir que no pase del ${An("30–35 %")}.</li>
    <li>Plazo: el menor entre el deseado, el máximo de la entidad y la edad límite al terminar (${c.edadFinMax} años salvo que la entidad publique otra).</li></ul>`)}`;

  // ---- eventos
  const val = (f, n) => f.elements[n]?.value;
  const nOrNull = (x) => (x == null || String(x).trim() === "" ? null : num(String(x)));
  $("#hp-f1").addEventListener("change", async (ev) => { const f = ev.currentTarget, n = ev.target.name;
    if (n === "cotitular") { const x = nOrNull(val(f, "cotitular")); if (String(val(f, "cotitular")).trim() !== "" && (x == null || x < 0 || x > 1000000)) { ev.target.setAttribute("aria-invalid", "true"); return toast("Escriba los ingresos netos al mes del cotitular en euros"); }
      return guardar({ cotitular: x == null || x === 0 ? null : x }); }
    if (["edad", "ratioMax", "joven"].includes(n)) { const rp = nOrNull(val(f, "ratioMax")); if (rp == null || rp < 10 || rp > 60) { ev.target.setAttribute("aria-invalid", "true"); return toast("Endeudamiento máximo entre el 10 y el 60 %"); }
      if (n === "ratioMax") return guardarSituacion({ ratio: round2(rp) / 100 });   // común con Préstamos (S-3)
      return guardar({ edad: nOrNull(val(f, "edad")), joven: val(f, "joven") === "" ? null : val(f, "joven") === "si" }); }
    for (const k of ["ingresos", "gastosManual", "ahorroManual", "reservaMeses", "deudasManual"]) { const x = val(f, k); if (x != null && String(x).trim() !== "" && nOrNull(x) == null) { ev.target.setAttribute("aria-invalid", "true"); return toast("Escriba un número"); } }
    await guardarSituacion({ ingresos: nOrNull(val(f, "ingresos")), gastosManual: nOrNull(val(f, "gastosManual")), ahorroManual: nOrNull(val(f, "ahorroManual")), reservaMeses: nOrNull(val(f, "reservaMeses")) ?? 3,
      deudasManual: nOrNull(val(f, "deudasManual")), ahorroTipos: [...f.querySelectorAll("input[name=ahorroTipos]:checked")].map((o) => o.value) }); });
  view.querySelectorAll("#hp-modo [data-m]").forEach((bt) => bt.addEventListener("click", () => { if (bt.dataset.m !== modo) guardar({ modo: bt.dataset.m }); }));
  $("#hp-cord")?.addEventListener("change", (ev) => guardar({ ordenCap: ev.target.value }));
  view.querySelectorAll("tr[data-c]").forEach((tr) => tr.addEventListener("click", () => detalleCap(CAP[Number(tr.dataset.c)], c, sit, e)));
  $("#hp-f2").addEventListener("change", (ev) => { const f = ev.currentTarget;
    if (ev.target.name === "precio" || ev.target.name?.startsWith("g_")) { const x = val(f, ev.target.name); if (String(x).trim() !== "" && (nOrNull(x) == null || nOrNull(x) < (ev.target.name === "precio" ? 1000 : 0) || nOrNull(x) > 20000000)) { ev.target.setAttribute("aria-invalid", "true"); return toast(ev.target.name === "precio" ? "Escriba el precio de la vivienda en euros (por ejemplo, 280.000)" : "Escriba un importe en euros"); } }
    const pv = val(f, "provincia"), terr = PROV_TERR[pv] || c.territorio, terrCambia = terr !== c.territorio;
    guardar({ provincia: pv, territorio: terr, estado: val(f, "estado"), uso: val(f, "uso"), supuesto: terrCambia ? -1 : Number(val(f, "supuesto") ?? -1), tipoManual: val(f, "tipoManual")?.trim() ? num(val(f, "tipoManual")) : "",
      precio: modo === "compra" ? nOrNull(val(f, "precio")) : c0.precio ?? null, ...(modo === "compra" ? { gastos: Object.fromEntries(G_CAMPOS.map(([k]) => [k, nOrNull(val(f, "g_" + k))]).filter(([, x]) => x != null && x >= 0)) } : {}), plazo: nOrNull(val(f, "plazo")) || 30, finPedida: nOrNull(val(f, "finPedida")), bonificada: val(f, "bonificada") === "1" }); });
  $("#hp-ord")?.addEventListener("change", (e) => guardar({ orden: e.target.value }));
  view.querySelectorAll("tr[data-n]").forEach((tr) => tr.addEventListener("click", () => detalleCompra(COMPRA.R.filas[Number(tr.dataset.n)], D)));
  view.querySelectorAll("tr[data-q]").forEach((tr) => tr.addEventListener("click", () => detalle8020(COMPRA.R.q[Number(tr.dataset.q)], D)));
  view.querySelectorAll("#hp-esc [data-e]").forEach((bt) => bt.addEventListener("click", () => { if (bt.dataset.e !== D.escenario) guardar({ escenario: bt.dataset.e }); }));
  $("#hp-eon").onclick = () => euriborEnLinea();
  $("#hp-eman").onclick = () => modal("Euríbor a mano", `<form id="em" class="grid2"><label class="f"><span>Valor (%)</span><input name="v" inputmode="decimal" value="${esc(String(eurib.valor).replace(".", ","))}"></label><label class="f"><span>Mes (AAAA-MM)</span><input name="m" value="${esc(eurib.mes || "")}"></label><div class="btns"><button class="pri">Guardar</button></div></form>`,
    { onMount: (d) => ($("#em", d).onsubmit = async (ev) => { ev.preventDefault(); const x = num($("#em", d).elements.v.value); if (x == null) return; closeModal(); await guardar({ euribor: { valor: x, mes: $("#em", d).elements.m.value.trim(), fuente: "Indicado por usted", origen: "manual" } }); }) });
  $("#hp-of").onclick = () => editorOfertas(c);
}

// ------------------------------------------------------------------ Comprar una vivienda: ¿cuánto necesito ahorrar? (2.30.0)
const G_CAMPOS = [["notaria", "Notaría (escritura de compraventa)"], ["registro", "Registro de la Propiedad (compraventa)"], ["gestoria", "Gestoría (opcional)"], ["tasacion", "Tasación (la pide el banco)"], ["otros", "Otros gastos (agencia, reformas…)"]];
function gastosForm(c) {
  const auto = c.precio > 0 ? gastosCompra(c.precio) : null, g = c.gastos || {};
  return `<fieldset class="full"><legend>Gastos de la compraventa (vacío = estimación automática)</legend><div class="grid2">${G_CAMPOS.map(([k, t]) => `<label class="f"><span>${t}</span><input name="g_${k}" inputmode="decimal" value="${typeof g[k] === "number" ? esc(dec(g[k])) : ""}" placeholder="${k === "otros" ? "0" : auto ? dec(auto[k]) : "Según el precio"}"></label>`).join("")}</div>
    <p class="hint">${conAmt(FUENTE_GASTOS)}</p></fieldset>`;
}
const LIM_TXT = { financiacion: "la financiación máxima de la entidad", cuota: "su cuota máxima (endeudamiento)" };
// Modo discreto (Q-01 de la 2.30.0): toda cifra de dinero, porcentaje o fecha de dinero va en .amt, también dentro de frases y aclaraciones
const A = (x) => `<span class="amt">${x}</span>`;
const nb = (x) => String(x).replace(/ (€|%)/g, "\u00a0$1");   // «35 %» y «670 €» sin partir entre líneas
const An = (x) => A(nb(x));
// Texto que puede traer cifras (motivos de las entidades): se escapa y cada cifra se envuelve en .amt
const conAmt = (t) => esc(t).replace(/\d[\d.,]*\s?(€|%)/g, (m) => An(m));
const chipA = (t, k) => `<span class="chip ${k}">${conAmt(t)}</span>`;
const anos = (k) => (k === 12 ? "el primer año" : `los ${k / 12} primeros años`);
// Por qué el banco presta lo que presta, en una frase (el caso de «ningún banco es viable»); también en el informe PDF
export function porQue(x, sit, c) {
  if (!x.posible) return `No es posible con esta oferta: ${x.motivos.map(conAmt).join("; ")}.`;
  const fin = `el ${An(x.fin + " %")} del precio (${An(n0(x.Lfin))})`, cuota = `con ${An(pcs(c.ratioMax || 0.35, 0))} de ${An(eur(x.ingresos))}${c.cotitularIng ? " (con el cotitular)" : ""} = ${An(eur(x.cuotaMax))} al mes de cuota, al ${An(tin(x.tIni))} y ${x.plazo} años, ${An(n0(x.Lcuota))}`;
  return x.limita === "cuota" ? `El banco le prestaría ${An(n0(x.L))}: lo que permite ${cuota}, menos que ${fin}. El resto del precio, más impuestos y gastos, tiene que salir de sus ahorros. Para que el banco financie el ${An(x.fin + " %")} (${An(n0(x.Lfin))}) necesitaría unos ingresos netos de ${An(eur(x.ingresosParaFin))} al mes.`
    : `El banco le prestaría ${An(n0(x.L))}: ${fin}, su financiación máxima (por cuota le permitiría ${An(n0(x.Lcuota))}). El resto del precio, más impuestos y gastos, tiene que salir de sus ahorros.`;
}
// Lista desglosada (pantalla y detalle de cada banco). R: resultado de calculoCompra (para los ritmos)
export function desgloseCompra(x, sit, c, R, fechas) {
  const li = (t, sub, v, cls = "") => `<li class="${cls}"><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div><span class="amt">${v}</span></li>`, g = x.compra.gastos, imp = x.compra.impuestos;
  const falta = x.falta, fr = fechas || { real: null, manual: null };
  return `<ul class="rows desglose compra">
    ${li("Salario neto", x.ingresos > 0 ? (c.cotitularIng ? `Al mes: ${An(eur(sit.ingresos))} suyos + ${An(eur(c.cotitularIng))} del cotitular` : "Al mes") : "Sin datos: indíquelo en «Su situación actual»", eur(x.ingresos))}
    ${li("Precio de la vivienda", "", n0(x.P))}
    ${li("Préstamo del banco", !x.posible ? "No es posible con esta oferta" : x.estandar ? `${esc(x.o.banco)} · ${x.plazo} años · ${An(x.fin + " %")} del precio (operación estándar, sin el límite de la cuota)` : `${esc(x.o.banco)} · ${x.plazo} años · limitado por ${LIM_TXT[x.limita]}`, n0(x.L))}
    <li class="sep"><div><b>Ahorro necesario</b><small>Lo que tiene que poner usted</small></div><span></span></li>
    ${li("Entrada (ahorro efectivo)", "Precio − préstamo", n0(x.entrada))}
    ${x.posible && x.limita === "cuota" && x.entradaExtra > 0.5 ? `${li(`· Entrada mínima del ${An((100 - x.fin) + " %")}`, "La que pide cualquier banco", n0(x.entradaMin), "sub")}${li("· Entrada adicional por el límite de la cuota", `Para que el banco financie el ${An(x.fin + " %")} necesitaría unos ingresos netos de ${An(eur(x.ingresosParaFin))} al mes`, n0(x.entradaExtra), "sub")}` : ""}
    ${imp.partes.map(([t, v]) => li("Impuestos", conAmt(t), v == null ? "Indíquelo" : n0(v))).join("")}
    ${li("Notaría", "Escritura de compraventa", n0(g.notaria))}${li("Registro de la Propiedad", "Inscripción de la compraventa", n0(g.registro))}
    ${li("Gestoría", "Opcional", n0(g.gestoria))}${li("Tasación", "La paga el comprador (Ley 5/2019)", n0(g.tasacion))}
    ${li("Comisión de apertura", x.apertura ? "De la entidad, sobre el préstamo" : "Esta oferta no la cobra", n0(x.apertura))}
    ${li("Otros", x.otros ? "Indicados por usted (agencia, reformas…)" : "Ninguno indicado", n0(x.otros))}
    ${li("TOTAL ahorro necesario", "", `<b>${n0(x.necesario)}</b>`, "tot")}
    ${li("Ahorro que tiene", `${c.ahorroManual != null ? "Sus ahorros" : "Saldo de sus cuentas"} − colchón de ${sit.reservaMeses} meses de gasto: ${textoColchon(sit, An)}`, n0(x.disponible))}
    ${li(falta > 0.005 ? "Le falta" : "Le sobra", "", `<b>${n0(Math.abs(falta))}</b>`, falta > 0.005 ? "mal" : "bien")}
    <li class="sep"><div><b>La hipoteca</b></div><span></span></li>
    ${li("Cuota mensual", x.o.tipo === "fija" ? "Fija todo el plazo" : x.L > 0 ? `${An(n0(x.c0))} ${anos(x.k)}; después, con el euríbor actual` : "Sin préstamo", x.L > 0 ? n0(x.c0) + (Math.round(x.cRev) !== Math.round(x.c0) ? " → " + n0(x.cRev) : "") : "—")}
    ${li("Total pagado al banco", x.L > 0 ? `Cuotas ${An(n0(x.cuotas))}${x.apertura ? ` + apertura ${An(n0(x.apertura))}` : ""}; de ello, intereses ${An(n0(x.intereses))}` : "", n0(x.totalBanco))}
    ${li("Endeudamiento", `Cuota${c.otrasDeudas ? " + otras deudas" : ""} ÷ ingresos netos (máximo ${An(pcs(c.ratioMax || 0.35, 0))})`, pcs(x.endeud))}
    <li class="sep"><div><b>¿Cuándo lo tendría?</b></div><span></span></li>
    ${li("Con su ahorro medio real", `${An(eurS(R.ritmos.real))} al mes (media de su registro)`, textoFecha(fr.real))}
    ${li("Con sus ingresos − gastos", R.ritmos.aMano ? `${An(eurS(R.ritmos.manual))} al mes (con lo que ha escrito a mano)` : `${An(eurS(R.ritmos.manual))} al mes (no ha escrito ingresos ni gastos a mano: igual que el real)`, textoFecha(fr.manual))}
  </ul>
  <p class="hint">Supuestos: los ahorros no generan rentabilidad, no hay inflación y el precio de la vivienda y las condiciones de la oferta no cambian. Tasación = precio.</p>`;
}
// Selector de escenario (2.30.1): lo que le concedería el banco (con el límite de la cuota) u operación estándar 80/20
const escSel = (e) => `<div class="seg modos esc" id="hp-esc" role="tablist" aria-label="Escenario"><button type="button" role="tab" data-e="banco" aria-selected="${e === "banco"}" class="${e === "banco" ? "on" : ""}">Lo que le concedería el banco</button><button type="button" role="tab" data-e="8020" aria-selected="${e === "8020"}" class="${e === "8020" ? "on" : ""}">Operación estándar 80/20</button></div>`;
const SEM = { verde: "i", ambar: "w", rojo: "g" };
const semChip = (v) => `<span class="chip ${SEM[v.nivel]}">${conAmt(v.texto)}</span>`;
// «Qué haría falta para que el banco la apruebe» (operación 80/20 de una oferta)
function quehaHTML(q, D) {
  const { s, pm, ico } = q, c = D.c, ing = s.ingresos, li = (t, sub, v, cls = "") => `<li class="${cls}"><div><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</div><span class="amt">${v}</span></li>`;
  const pIco = icoPrecioMax(c.territorio);
  return `<ul class="rows desglose compra queha">
    ${li(`Ingresos netos necesarios (${An("35 %")})`, `Cuota ${An(n0(s.cRef))}${s.deudas ? ` + otras deudas ${An(eur(s.deudas))}` : ""} ÷ ${An("35 %")}, redondeado al céntimo hacia arriba`, eur(q.nec35))}
    ${li(`Ingresos netos necesarios (${An("40 %")})`, `Solo algunas entidades llegan al ${An("40 %")}`, eur(q.nec40))}
    ${li("Sus ingresos netos", "Los del titular, al mes", eur(q.propios))}
    ${q.cotInd ? `${li("Ingresos del cotitular indicado", "Escritos en «Su situación actual»", eur(q.cotInd))}${li(q.falta35 > 0 ? "Les faltan entre los dos" : "Entre los dos les basta", q.falta35 > 0 ? `Para quedar en el ${An("35 %")} (en el ${An("40 %")}: ${An(eur(q.falta40))})` : `Llegan al ${An("35 %")}`, eur(q.falta35))}` : ""}
    ${li("Un cotitular tendría que aportar", q.cot35 > 0 ? `Ingresos netos al mes para quedar en el ${An("35 %")}: necesarios − sus ingresos (en el ${An("40 %")}: ${An(eur(q.cot40))})` : "No necesita cotitular: sus ingresos ya bastan", eur(q.cot35))}
    ${li(`A ${pm.plazo} años (el plazo más largo de ${esc(s.o.banco)}${D.edad != null ? " con su edad" : ""})`, `Cuota ${An(n0(pm.cRef))} · endeudamiento ${An(pcs(pm.endeud))} · ${conAmt(q.vPlazo.texto)}`, `${n0(pm.cRef)}/mes`)}
    ${li("Precio máximo con 80/20 a su sueldo", `Con el ${An(pcs(c.ratioMax || 0.35, 0))} de endeudamiento: ${An(n0(q.pmax))} a ${s.plazo} años${pm.plazo !== s.plazo ? `; ${An(n0(q.pmaxPlazo))} a ${pm.plazo} años` : ""}`, n0(q.pmax))}
    ${c.uso !== "habitual" ? `</ul><p class="hint" id="hp-ico-no">El <b>aval ICO</b> es solo para la compra de la primera vivienda habitual: no aplica a una segunda residencia.</p>` : `<li class="sep"><div><b>Con aval ICO (primera vivienda)</b><small>Financiación del ${An("100 %")}: sin entrada, pero con más préstamo y más cuota</small></div><span></span></li>
    ${li("Préstamo con aval ICO", `El ${An("100 %")} del precio`, n0(ico.L))}
    ${li("Cuota con aval ICO", `Endeudamiento ${An(pcs(ico.endeud))} · ${conAmt(q.vIco.texto)}`, `${n0(ico.cRef)}/mes`)}
    ${li("Ahorro necesario con aval ICO", "Solo impuestos y gastos de compra (y apertura)", n0(ico.necesario))}
  </ul>
  <p class="hint"><b>Aval ICO.</b> ${conAmt(ICO.quien)} ${conAmt(ICO.aval)} ${conAmt(ICO.plazo)} ${conAmt(ICO.limites)}${pIco ? ` Precio máximo en ${esc(c.territorio)}: ${An(n0(pIco))}${s.P > pIco ? ` (esta vivienda, de ${An(n0(s.P))}, lo supera)` : ""}.` : ""} El aval reduce la entrada, pero aumenta el préstamo, la cuota y los intereses. Los requisitos los comprueba la entidad. Fuentes: ${ICO.fuentes.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${conAmt(t)}</a>`).join("; ")}.</p>`}`;
}
function compra8020(D, R) {
  const { c, sit } = D, q = R.best8, b = q?.s;
  const ord = { necesario: (x, y) => x.s.necesario - y.s.necesario, cuota: (x, y) => x.s.cRef - y.s.cRef, total: (x, y) => x.s.totalBanco - y.s.totalBanco, endeud: (x, y) => (x.s.endeud ?? 9) - (y.s.endeud ?? 9) }[c.orden] || ((x, y) => x.s.cRef - y.s.cRef);
  // desempate por la cuota (y la recomendada, la de menor cuota, primero entre iguales)
  const filas = R.q.map((x, n) => ({ x, n })).sort((p1, p2) => (p2.x.s.posible && p2.x.s.L > 0) - (p1.x.s.posible && p1.x.s.L > 0) || (Math.abs(ord(p1.x, p2.x)) > 0.005 ? ord(p1.x, p2.x) : 0) || (p2.x === q) - (p1.x === q) || p1.x.s.cRef - p2.x.s.cRef);
  const res = !b ? `<div class="reco bad" id="hp-cmp-res"><div><b>Ninguna oferta publicada permite esta operación</b> (edad, préstamo mínimo o ingresos mínimos de las entidades).</div></div>`
    : `<div class="reco${q.v.nivel === "verde" ? "" : q.v.nivel === "ambar" ? " warn" : " bad"}" id="hp-cmp-res"><div><b>Operación estándar 80/20 con ${esc(b.o.banco)} · ${conAmt(b.o.producto)}:</b> préstamo de ${An(n0(b.L))} (el ${An(b.fin + " %")}), entrada de ${An(n0(b.entrada))} y ahorro necesario de ${An(n0(b.necesario))} (tiene ${An(n0(b.disponible))}${b.falta > 0.005 ? `: le faltan ${An(n0(b.falta))}` : ": le basta"}).
      La cuota sería de ${An(n0(b.cRef))} al mes, el ${An(pcs(b.endeud))} de sus ingresos netos (${An(eur(b.ingresos))}). <br><b>Veredicto:</b> ${semChip(q.v)}${q.v.nivel !== "verde" ? ` Para quedar en el ${An("35 %")} necesitaría${q.cotInd ? "n entre los dos" : ""} ${An(eur(q.nec35))} netos al mes: ${q.cotInd ? `sus ingresos (${An(eur(q.propios))}) y los del cotitular indicado (${An(eur(q.cotInd))}) suman ${An(eur(q.propios + q.cotInd))}; les faltan ${An(eur(q.falta35))}. Un cotitular tendría que aportar ${An(eur(q.cot35))}.` : `un cotitular con ${An(eur(q.cot35))}.`}` : q.cot35 > 0 ? "" : " No necesita cotitular."}</div></div>`;
  const top = card("Comprar una vivienda: ¿cuánto necesito ahorrar?", `${escSel("8020")}${res}${b ? `<div class="grid kpis k4">${kpi("Ahorro necesario", n0(b.necesario), `Entrada del ${100 - b.fin} % + impuestos + gastos`, "", "#FF6A13")}${kpi("Tiene", n0(b.disponible), `Tras el colchón: ${textoColchon(sit)}`, "", "#73948E")}
      ${kpi(b.falta > 0.005 ? "Le falta" : "Le sobra", n0(Math.abs(b.falta)), b.falta > 0.005 ? textoFecha(R.fechas8.real) : "Tiene la entrada", b.falta > 0.005 ? RED : OK)}${kpi("Cuota mensual", n0(b.cRef), `Endeudamiento ${pcs(b.endeud)}`, q.v.nivel === "verde" ? OK : RED)}</div>
    <p class="hint">Escenario 80/20: el banco financia el ${An(b.fin + " %")} del precio y usted pone el resto, sin tener en cuenta el límite de la cuota. No es lo que le concederían hoy: el veredicto dice si las entidades la aprobarían con sus ingresos. <a href="#/planificar/vivienda/bancos">Ver el desglose, qué haría falta y la tabla por banco</a>.</p>` : ""}`, "", "");
  const tabla = `<section id="sec-bancos">${b ? card(`Desglose 80/20 con ${esc(b.o.banco)} · ${conAmt(b.o.producto)}`, desgloseCompra(b, sit, c, R, R.fechas8)) + card(`Qué haría falta para que el banco la apruebe · ${esc(b.o.banco)}`, quehaHTML(q, D)) : ""}
    ${card("Operación 80/20 en cada banco", `<div class="filters"><label class="sel">Ordenar por <select id="hp-ord">${opt([["cuota", "Cuota"], ["necesario", "Ahorro necesario"], ["total", "Total pagado al banco"], ["endeud", "Endeudamiento"]], ["necesario", "cuota", "total", "endeud"].includes(c.orden) ? c.orden : "cuota")}</select></label></div>
    <div class="tbl"><table id="hp-8020"><thead><tr><th>Entidad</th><th>Tipo</th><th class="num">Plazo</th><th class="r">Préstamo</th><th class="r">Ahorro necesario</th><th class="r">Cuota</th><th class="num">Endeud.</th><th class="r">Ingresos necesarios (${An("35 %")})</th><th>Veredicto</th></tr></thead><tbody>
    ${filas.map(({ x, n }) => { const s = x.s, ok = s.posible && s.L > 0; return `<tr class="click${ok ? "" : " dim"}${x === q ? " hlrow" : ""}" data-q="${n}" data-id="${esc(s.o.id)}"><td><b>${esc(s.o.banco)}</b><br><small>${conAmt(s.o.producto)}</small></td><td>${esc(s.o.tipo)}</td><td class="num">${s.plazo} a.</td>
      <td class="r">${ok ? n0(s.L) : "—"}</td><td class="r">${ok ? n0(s.necesario) : "—"}</td><td class="r">${ok ? n0(s.cRef) : "—"}</td><td class="num">${ok ? An(pcs(s.endeud)) : "—"}</td><td class="r">${ok ? eur(x.nec35) : "—"}</td>
      <td>${!s.posible ? chipA(s.motivos[0], "g") : semChip(x.v)}</td></tr>`; }).join("")}</tbody></table></div>
    <p class="hint">Veredicto por el endeudamiento (cuota + otras deudas entre ingresos netos): hasta el ${An("35 %")}, lo habitual; del ${An("35 %")} al ${An("40 %")}, solo algunas entidades; por encima del ${An("40 %")}, la mayoría no la aprobaría. Pulse una fila para ver su desglose y qué haría falta.</p>
    <p class="banner warn">Estimación con las ofertas <b>publicadas</b>: el banco decide con su perfil, la tasación de la vivienda y su historial en la CIRBE.</p>`)}</section>`;
  return { top, tabla, R };
}
function detalle8020(q, D) {
  const R = calculoCompra(D), fechas = { real: fechaPara(q.s, R.ritmos.real), manual: fechaPara(q.s, R.ritmos.manual) };
  modal(`${esc(q.s.o.banco)} · ${conAmt(q.s.o.producto)} · 80/20`, `<p><b>Veredicto:</b> ${semChip(q.v)} Cuota de ${An(n0(q.s.cRef))}, el ${An(pcs(q.s.endeud))} de sus ingresos netos.</p>${desgloseCompra(q.s, D.sit, D.c, R, fechas)}<h3>Qué haría falta para que el banco la apruebe</h3>${quehaHTML(q, D)}`, { wide: true });
}
function compra(D, R) {
  const { c, sit } = D;
  if (R && D.escenario === "8020") return compra8020(D, R);
  if (!R) return { top: card("Comprar una vivienda: ¿cuánto necesito ahorrar?", `<p class="hint" id="hp-cmp-vacio">Escriba el <b>precio de compra</b> de la vivienda en «2 · La vivienda» para calcular cuánto tiene que ahorrar.</p>`, "", ""), tabla: "", R };
  const b = R.best, ord = { necesario: (x, y) => x.necesario - y.necesario, cuota: (x, y) => x.cRef - y.cRef, total: (x, y) => x.totalBanco - y.totalBanco, endeud: (x, y) => (x.endeud ?? 9) - (y.endeud ?? 9) }[c.orden] || ((x, y) => x.necesario - y.necesario);
  const filas = R.filas.map((x, n) => ({ x, n })).sort((p, q) => (q.x.posible && q.x.L > 0) - (p.x.posible && p.x.L > 0) || ord(p.x, q.x));
  const fechasIguales = !R.ritmos.aMano;
  const res = !b ? `<div class="reco bad" id="hp-cmp-res"><div><b>Con sus datos, ninguna oferta publicada le prestaría dinero para esta vivienda.</b> ${c.ingTotal > 0 ? "" : "Indique su salario neto. "}Revise la edad, el plazo o los ingresos mínimos que piden las entidades.</div></div>`
    : `<div class="reco${b.viable ? "" : " warn"}" id="hp-cmp-res"><div>${b.viable ? `<b>Ya tiene los ahorros: la operación es viable hoy</b> con ${esc(b.o.banco)} · ${esc(b.o.producto)}.` : `<b>Para comprar una vivienda de ${An(n0(R.P))} necesita ahorrar ${An(n0(b.necesario))}</b> (con ${esc(b.o.banco)} · ${esc(b.o.producto)}); tiene ${An(n0(b.disponible))}: <b>le faltan ${An(n0(b.falta))}</b>.`}
      ${b.viable ? "" : fechasIguales ? ` Con su ahorro medio real (${An(eurS(R.ritmos.real))} al mes) lo tendría: <b>${An(esc(textoFecha(R.fechas.real)))}</b> (no ha escrito ingresos ni gastos a mano).`
        : ` Con su ahorro medio real (${An(eurS(R.ritmos.real))} al mes): <b>${An(esc(textoFecha(R.fechas.real)))}</b>; con sus ingresos − gastos (${An(eurS(R.ritmos.manual))} al mes): <b>${An(esc(textoFecha(R.fechas.manual)))}</b>.`}
      <br>${porQue(b, sit, c)}</div></div>`;
  const top = card("Comprar una vivienda: ¿cuánto necesito ahorrar?", `${escSel("banco")}${res}${b ? `<div class="grid kpis k4">${kpi("Ahorro necesario", n0(b.necesario), "Entrada + impuestos + gastos", "", "#FF6A13")}${kpi("Tiene", n0(b.disponible), `Tras el colchón: ${textoColchon(sit)}`, "", "#73948E")}
      ${kpi(b.falta > 0.005 ? "Le falta" : "Le sobra", n0(Math.abs(b.falta)), b.viable ? "Operación viable hoy" : textoFecha(R.fechas.real), b.falta > 0.005 ? RED : OK)}${kpi("Cuota mensual", n0(b.cRef), `Endeudamiento ${pcs(b.endeud)}`)}</div>
    <p class="hint">${R.viables} de ${R.filas.length} ofertas son viables hoy con sus ahorros. <a href="#/planificar/vivienda/bancos">Ver el desglose y la tabla por banco</a>.</p>` : ""}`, "", "");
  const tabla = `<section id="sec-bancos">${b ? card(`Desglose con la mejor oferta: ${esc(b.o.banco)} · ${esc(b.o.producto)}`, desgloseCompra(b, sit, c, R, R.fechas)) : ""}
    ${card("Lo que pide cada banco", `<div class="filters"><label class="sel">Ordenar por <select id="hp-ord">${opt([["necesario", "Ahorro necesario"], ["cuota", "Cuota"], ["total", "Total pagado al banco"], ["endeud", "Endeudamiento"]], ["necesario", "cuota", "total", "endeud"].includes(c.orden) ? c.orden : "necesario")}</select></label></div>
    <div class="tbl"><table id="hp-cmp"><thead><tr><th>Entidad</th><th>Tipo</th><th class="num">Plazo</th><th class="r">Préstamo</th><th class="r">Ahorro necesario</th><th class="r">Le falta</th><th class="r">Cuota</th><th class="r">Total al banco</th><th class="num">Endeud.</th><th>Estado</th></tr></thead><tbody>
    ${filas.map(({ x, n }) => `<tr class="click${x.posible && x.L > 0 ? "" : " dim"}${x === b ? " hlrow" : ""}" data-n="${n}" data-id="${esc(x.o.id)}"><td><b>${esc(x.o.banco)}</b><br><small>${conAmt(x.o.producto)}</small></td><td>${esc(x.o.tipo)}</td><td class="num">${x.plazo} a.</td>
      <td class="r">${x.posible ? n0(x.L) : "—"}</td><td class="r">${x.posible ? n0(x.necesario) : "—"}</td><td class="r">${x.posible ? (x.falta > 0.005 ? n0(x.falta) : "0 €") : "—"}</td><td class="r">${x.L > 0 ? n0(x.cRef) : "—"}</td><td class="r">${x.L > 0 ? n0(x.totalBanco) : "—"}</td>
      <td class="num">${x.L > 0 ? An(pcs(x.endeud)) : "—"}</td><td>${!x.posible ? chipA(x.motivos[0], "g") : x.viable ? chip(x === b ? "Mejor · viable hoy" : "Viable hoy", "i") : chip(x === b ? "Mejor · le falta ahorro" : "Le falta ahorro", "w")}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Préstamo = el menor entre la financiación máxima de la entidad (${c.finPedida ? `o la que pide usted, ${An(c.finPedida + " %")}` : "% del precio"}) y lo que permite su cuota máxima al tipo y plazo de cada oferta. Ahorro necesario = precio − préstamo + impuestos + gastos de compraventa + comisión de apertura. Pulse una fila para ver su desglose.</p>
    <p class="banner warn">Estimación con las ofertas <b>publicadas</b>: el banco decide con su perfil, la tasación de la vivienda y su historial en la CIRBE.</p>`)}</section>`;
  return { top, tabla, R };
}
function detalleCompra(x, D) {
  const R = calculoCompra(D), fechas = { real: fechaPara(x, R.ritmos.real), manual: fechaPara(x, R.ritmos.manual) };
  modal(`${esc(x.o.banco)} · ${conAmt(x.o.producto)}`, `<p>${porQue(x, D.sit, D.c)}</p>${desgloseCompra(x, D.sit, D.c, R, fechas)}<p class="hint">Fuente de la oferta: ${esc(x.o.fuente || "")}${x.o.fecha ? ` (${esc(x.o.fecha)})` : ""}.</p>`, { wide: true });
}

// ------------------------------------------------------------------ ¿Qué me puedo permitir? (2.29.0): por cada oferta publicada,
// sin precio, lo que le prestarían, la cuota, la vivienda máxima y la aportación, y qué limita (mismas fórmulas que la simulación)
const LIMITA = { cuota: ["Préstamo: su sueldo; el resto, su ahorro", "w"], ahorro: ["Los ahorros para la entrada", "w"], edad: ["El plazo por la edad", "g"], minimo: ["El importe mínimo de la entidad", "g"], ingresos: ["Los ingresos mínimos de la entidad", "g"] };
const pctil = (xs, q) => { const v = [...xs].sort((a, b) => a - b); if (!v.length) return 0; const i = (v.length - 1) * q, a = Math.floor(i); return v[a] + (v[Math.min(a + 1, v.length - 1)] - v[a]) * (i - a); };
function permitir(CAP, c, sit, e) {
  const ok = CAP.filter((x) => x.P > 0), ord = c.ordenCap || "precio";
  const F = { precio: (a, b) => b.P - a.P, cuota: (a, b) => a.cuota - b.cuota, aporte: (a, b) => a.aporte - b.aporte, prestamo: (a, b) => b.L - a.L }[ord] || ((a, b) => b.P - a.P);
  const filas = CAP.map((x, i) => ({ x, i })).sort((a, b) => (b.x.P > 0) - (a.x.P > 0) || F(a.x, b.x));
  const best = ok.length ? ok.reduce((m, x) => (x.P > m.P ? x : m)) : null;
  const z1 = Math.round(pctil(ok.map((x) => x.P), 0.25) / 1000) * 1000, z2 = Math.round(pctil(ok.map((x) => x.P), 0.75) / 1000) * 1000;
  const cuotaMax = Math.max(0, (c.ratioMax || 0.35) * c.ingTotal - (c.otrasDeudas || 0));
  const lim = (x) => { const [t, k] = LIMITA[x.limita] || ["—", "s"]; return chip(t, k) + (x.recorte && x.P > 0 ? `<br><small>Plazo recortado a ${x.plazo} años ${x.recorte === "edad" ? "por la edad" : "por la entidad"}</small>` : ""); };
  const resumen = best ? `<div class="reco" id="hp-cap-res"><div><b>Con su situación actual, puede aspirar a una vivienda de hasta ~${n0(best.P)}</b> (con ${esc(best.o.banco)} · ${esc(best.o.producto)}: le prestarían <span class="amt">${n0(best.L)}</span> a ${best.plazo} años, con una cuota de <span class="amt">${n0(best.cuota)}</span> al mes, y necesita aportar <span class="amt">${n0(best.aporte)}</span>).
      ${ok.length > 1 ? (z1 === z2 ? ` La mayoría de ofertas le permiten alrededor de <b>${n0(z1)}</b>.` : ` La mayoría de ofertas le permiten entre <b>${n0(z1)}</b> y <b>${n0(z2)}</b>.`) : ""} ${ok.length < CAP.length ? `${CAP.length - ok.length} de ${CAP.length} ofertas no son posibles con sus datos.` : ""}</div></div>`
    : `<div class="reco bad" id="hp-cap-res"><div><b>Con su situación actual, ninguna oferta publicada le permite comprar.</b> ${c.ingTotal > 0 ? "" : "Indique sus ingresos netos. "}Revise el colchón de emergencia, los ahorros o el plazo.</div></div>`;
  const top = card("¿Qué me puedo permitir?", `${resumen}
    <div class="grid kpis k4">${kpi("Cuota máxima admisible", n0(cuotaMax) + "/mes", `${pcs(c.ratioMax || 0.35, 0)} de ${eur(c.ingTotal)}${c.otrasDeudas ? ` − ${eur(c.otrasDeudas)} de deudas` : ""}`, "", "#FF6A13")}
      ${kpi("Ahorros disponibles", n0(sit.ahorro), `Tras el colchón: ${textoColchon(sit)}`, "", "#73948E")}
      ${kpi("Vivienda máxima", best ? n0(best.P) : "—", best ? esc(best.o.banco) : "Con estos datos no alcanza")}
      ${kpi("Ofertas posibles", `${ok.length} de ${CAP.length}`)}</div>
    <p class="hint">Con los datos de «Su situación» y «La vivienda», más abajo. <a href="#/planificar/vivienda/bancos">Ver la tabla por banco</a>.</p>`, "", "");
  const tabla = `<section id="sec-bancos">${card("Lo que le ofrece cada banco", `<div class="filters"><label class="sel">Ordenar por <select id="hp-cord">${opt([["precio", "Vivienda máxima"], ["prestamo", "Lo que le prestan"], ["cuota", "Cuota"], ["aporte", "Aportación necesaria"]], ord)}</select></label></div>
    <div class="tbl"><table id="hp-cap"><thead><tr><th>Entidad</th><th>Tipo</th><th class="r">Le pueden prestar</th><th class="r">Cuota al mes</th><th class="r">Vivienda hasta</th><th class="r">Necesita aportar</th><th class="num">Plazo</th><th class="r">Con euríbor +1</th><th>Qué limita</th></tr></thead><tbody>
    ${filas.map(({ x, i }) => `<tr class="click${x.P > 0 ? "" : " dim"}" data-c="${i}" data-id="${esc(x.o.id)}"><td><b>${esc(x.o.banco)}</b><br><small>${conAmt(x.o.producto)}</small></td><td>${esc(x.o.tipo)}</td>
      <td class="r">${x.P > 0 ? n0(x.L) : "—"}</td><td class="r">${x.P > 0 ? n0(x.cuota) : "—"}</td><td class="r"><b>${x.P > 0 ? n0(x.P) : "No alcanza"}</b></td><td class="r">${x.P > 0 ? n0(x.aporte) : "—"}</td>
      <td class="num">${x.plazo} a.</td><td class="r">${x.pMas != null ? n0(x.pMas) : "—"}</td><td>${lim(x)}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Para cada oferta: préstamo = el menor entre la financiación máxima de la entidad (% del precio) y su préstamo máximo por la cuota (la cuota más sus otras deudas no pasa del ${An(pcs(c.ratioMax || 0.35, 0))} de sus ingresos netos; en variables y mixtas, con la mayor entre la cuota inicial y la de después con el euríbor actual, ${An(t3(e))}). La vivienda máxima es el mayor precio cuyo ahorro necesario (precio − préstamo + impuestos y gastos de compra de ${esc(c.territorio)} + comisión de apertura) cabe en sus ahorros disponibles: cuando el préstamo lo marca su sueldo, cada euro más de ahorro sube la vivienda máxima. Plazo: el que permiten la entidad y la edad. «Con euríbor +1»: la vivienda máxima si el euríbor sube un punto. Son las mismas fórmulas y ofertas que «Comprar una vivienda: ¿cuánto necesito ahorrar?»; pulse una fila para ver el detalle.</p>
    <p class="banner warn">Estimación con las ofertas <b>publicadas</b>: el banco decide con su perfil, la tasación de la vivienda y su historial en la CIRBE (Central de Información de Riesgos del Banco de España).</p>`)}</section>`;
  return { top, tabla };
}
function detalleCap(x, c, sit, e) {
  const [lt] = LIMITA[x.limita] || ["—"];
  const cuerpo = x.P > 0 ? `<div class="grid kpis k3">${kpi("Vivienda hasta", n0(x.P), `Limita: ${lt.toLowerCase()}`, "", "#FF6A13")}${kpi("Le pueden prestar", n0(x.L), `${x.limita === "cuota" ? "Su préstamo máximo por la cuota" : `${x.fin} % del precio`} · ${x.plazo} años`)}${kpi("Cuota", n0(x.cuota) + "/mes", `Endeudamiento ${pcs(x.endeud)} (máximo ${pcs(c.ratioMax || 0.35, 0)})`)}
      ${kpi("Necesita aportar", n0(x.aporte), `Tiene ${n0(sit.ahorro)}`)}${kpi("Con la entrada mínima", n0(x.pCuota), `Vivienda con su préstamo máximo y el ${100 - x.fin} % de entrada`)}${kpi("Si sus ingresos no limitaran", n0(x.pAhorro), "Vivienda máxima solo por sus ahorros")}</div>
    ${x.limita === "cuota" ? `<p class="hint">Su préstamo máximo lo marca su sueldo (${An(n0(x.Lcuota))}); por encima de ${An(n0(x.pCuota))}, el resto del precio lo pone su ahorro: cada euro más de ahorro sube la vivienda máxima.</p>` : ""}
    <ul class="rows"><li><div><b>Entrada</b><small>Precio − préstamo</small></div><span class="amt">${n0(x.P - x.L)}</span></li><li><div><b>Impuestos y gastos de compra</b><small>${esc(c.territorio)}</small></div><span class="amt">${n0(x.a.compra.total + x.a.otros)}</span></li>${x.a.apertura ? `<li><div><b>Comisión de apertura</b></div><span class="amt">${n0(x.a.apertura)}</span></li>` : ""}</ul>
    ${x.pMas != null ? `<p class="hint">Si el euríbor sube un punto (${An(t3(e + 1))}), la vivienda máxima con esta oferta baja a ${An(n0(x.pMas))}.</p>` : ""}
    <div class="btns"><button class="pri" id="hp-sim" data-p="${x.P}">Calcular el ahorro necesario para ${An(n0(x.P))}</button></div>`
    : `<p>Con sus datos esta oferta no es posible: limita ${lt.toLowerCase()}.${x.o.minPrestamo ? ` Préstamo mínimo: ${An(n0(x.o.minPrestamo))}.` : ""}${x.o.ingresosMin ? ` Ingresos mínimos: ${An(n0(x.o.ingresosMin))} al mes.` : ""}</p>`;
  modal(`${esc(x.o.banco)} · ${conAmt(x.o.producto)}`, `${cuerpo}<p class="hint">Fuente: ${esc(x.o.fuente || "")}${x.o.fecha ? ` (${esc(x.o.fecha)})` : ""}.</p>`, { onMount: (d) => { const b = $("#hp-sim", d); if (b) b.onclick = async () => { closeModal(); await guardar({ modo: "compra", precio: Number(b.dataset.p) }); }; } });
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
  const numK = new Set(["tinIni", "tinIniSin", "mesesIni", "dif", "difSin", "taeBon", "taeSin", "fin", "plazoMax", "apertura", "aperturaPct", "minPrestamo"]);
  const F = [["banco", "Entidad"], ["producto", "Producto"], ["tinIni", "TIN inicial bonificado (%)"], ["tinIniSin", "TIN inicial sin bonificar (%)"], ["mesesIni", "Meses del periodo inicial (variable/mixta)"], ["dif", "Diferencial bonificado (%)"], ["difSin", "Diferencial sin bonificar (%)"],
    ["taeBon", "TAE bonificada (%)"], ["taeSin", "TAE sin bonificar (%)"], ["fin", "Financiación máxima (%)"], ["plazoMax", "Plazo máximo (años)"], ["apertura", "Comisión de apertura (€)"], ["aperturaPct", "Comisión de apertura (% del préstamo)"], ["minPrestamo", "Préstamo mínimo (€)"], ["vinc", "Vinculaciones"], ["notas", "Observaciones"], ["fuente", "Fuente"], ["fecha", "Fecha (AAAA-MM-DD)"]];
  const x = o || { tipo: "fija", fecha: new Date().toISOString().slice(0, 10), fuente: "Oferta recibida por el usuario" };
  modal(o ? "Editar oferta" : "Nueva oferta", `<form id="of" class="grid2"><label class="f"><span>Tipo</span><select name="tipo">${opt([["fija", "Fija"], ["variable", "Variable"], ["mixta", "Mixta"]], x.tipo)}</select></label>
    ${F.map(([k, l]) => `<label class="f"><span>${l}</span><input name="${k}" ${numK.has(k) ? 'inputmode="decimal"' : ""} value="${esc(x[k] == null ? "" : typeof x[k] === "number" ? String(x[k]).replace(".", ",") : x[k])}"></label>`).join("")}
    <div class="btns"><button class="pri">Guardar</button>${o ? `<button type="button" id="of-hide">${o.oculta ? "Volver a mostrar" : "Ocultar"}</button>` : ""}${o?.ref ? `<button type="button" id="of-reset">Volver al dato de referencia</button>` : o ? `<button type="button" id="of-del">Eliminar</button>` : ""}</div></form>`, { wide: true, onMount: (d) => {
      const f = $("#of", d);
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
