// Planificar › Préstamos (2.29.0): cuánto puede pedir con sus datos reales (o los que indique a mano), simulador de un préstamo
// personal (cuota con sistema francés, TAE con la comisión de apertura, coste total, endeudamiento, cuadro de amortización y
// amortización anticipada) y ofertas publicadas por las entidades (fuente y fecha en cada una), con la posibilidad de añadir las suyas.
// Cálculos en js/prestamo.js; ofertas en js/prestamos-datos.js; situación financiera con el mismo criterio que Vivienda.
import { $, esc, eur, num, round2, textoColchon } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, chip, opt, modal, closeModal, toast, OK, RED, cabecera } from "../ui.js";
import { situacionActual, guardarSituacion, deudasDetectadas } from "../situacion.js";
import { simular, capacidad, endeudamiento, importeMax, cuota, anticipada } from "../prestamo.js";
import { OFERTAS_PRESTAMO, FUENTES_PRESTAMOS } from "../prestamos-datos.js";
const dec = (x) => String(round2(Number(x) || 0)).replace(".", ",");   // ejemplos con coma decimal (S-1)

const AHORRO_TIPOS = ["Ordinaria", "Remunerada", "Ahorro", "Efectivo"];
export const DEF_PRESTAMOS = { ingresos: null, gastosManual: null, ahorroManual: null, reservaMeses: 3, ahorroTipos: AHORRO_TIPOS, deudasManual: null, ratio: 0.35, tinRef: null,
  importe: 15000, plazo: 60, tin: null, aperturaPct: 0, aperturaEur: 0, otros: 0, antMes: 12, antImporte: null, orden: "coste", propias: [] };
let antAbierto = false, cuadroAbierto = false;   // plegables abiertos o cerrados mientras dure la sesión
const pct = (x, d = 2) => (x == null || !isFinite(x) ? "—" : x.toFixed(d).replace(".", ",") + " %");
const pc0 = (x) => (x == null || !isFinite(x) ? "—" : Math.round(x * 100) + " %");
const meses = (n) => (n % 12 === 0 ? `${n / 12} ${n === 12 ? "año" : "años"}` : `${n} meses`);
function cfg() { return { ...DEF_PRESTAMOS, ...(S.cat.ajustes.prestamos || {}) }; }
async function guardar(patch) { const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = cfg(); await ctx.saveAjuste("prestamos", { ...cur, ...patch }); }

export { deudasDetectadas };   // (2.29.0: ahora en js/situacion.js, común con Vivienda)
// Ofertas vigentes: las publicadas más las propias
function ofertas(c) { return [...OFERTAS_PRESTAMO.map((o) => ({ ...o, origen: "referencia" })), ...(c.propias || []).map((o) => ({ ...o, origen: "propia" }))]; }
const mediana = (xs) => { const v = xs.filter((x) => isFinite(x)).sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : 7; };

export function renderPrestamos(view) {
  const SA = situacionActual(), c = { ...cfg(), ...SA.c }, { sit, det, deudasAuto, deudas } = SA;
  const ratio = c.ratio || 0.35, offs = ofertas(c), tinRef = c.tinRef ?? round2(mediana(OFERTAS_PRESTAMO.map((o) => o.tin)));
  const cap = capacidad({ ingresos: sit.ingresos, deudas, ratio, ahorroMes: sit.ahorroMes });
  const colchon3 = 3 * sit.gastos, colchon6 = 6 * sit.gastos;
  const tinSim = c.tin ?? tinRef, sim = simular({ importe: c.importe, plazo: c.plazo, tin: tinSim, aperturaPct: c.aperturaPct, aperturaEur: c.aperturaEur, otros: c.otros });
  const end = endeudamiento(sim.cuota, deudas, sit.ingresos, ratio), trasCuota = sit.ahorroMes - sim.cuota;
  const semaforo = { verde: chip("Dentro de su límite", "i"), ambar: chip("Por encima de su límite", "w"), rojo: chip("Endeudamiento excesivo", "g") }[end.nivel];
  const ant = c.antImporte > 0 ? anticipada(sim, c.antMes, c.antImporte) : null;
  // ofertas: cuota y coste con el importe y el plazo del simulador
  const filas = offs.map((o) => { const ap = (o.aperturaPct || 0) * sim.C / 100 + (o.aperturaEur || 0), s = simular({ importe: sim.C, plazo: sim.n, tin: o.tin, aperturaEur: ap });
    const fuera = [o.min && sim.C < o.min ? `importe mínimo ${eur(o.min)}` : "", o.max && sim.C > o.max ? `importe máximo ${eur(o.max)}` : "", o.plazoMax && sim.n > o.plazoMax ? `plazo máximo ${meses(o.plazoMax)}` : ""].filter(Boolean);
    return { o, s, ap, fuera, supera: s.cuota > cap.porRatio + 0.005 }; });
  const ORD = { coste: (a, b) => a.s.coste - b.s.coste, cuota: (a, b) => a.s.cuota - b.s.cuota, tae: (a, b) => (a.o.tae ?? 99) - (b.o.tae ?? 99), tin: (a, b) => a.o.tin - b.o.tin };
  filas.sort((a, b) => (a.fuera.length > 0) - (b.fuera.length > 0) || (ORD[c.orden] || ORD.coste)(a, b));
  const anual = []; for (let a = 0; a * 12 < sim.cuadro.length; a++) { const xs = sim.cuadro.slice(a * 12, a * 12 + 12); anual.push({ a: a + 1, cuotas: xs.reduce((s, f) => s + f.cuota, 0), int: xs.reduce((s, f) => s + f.intereses, 0), am: xs.reduce((s, f) => s + f.amortizado, 0), pend: xs[xs.length - 1].pendiente }); }
  const F = FUENTES_PRESTAMOS, enlace = (f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.t)}</a>`;
  const mesTxt = (ym) => (ym ? `${String(ym[1] + 1).padStart(2, "0")}/${ym[0]}` : "");

  view.innerHTML = `${cabecera("Préstamos")}
  <div class="banner">Estimación con sus datos del registro contable (o los que indique a mano) y con ofertas <b>publicadas</b> por las entidades. No es asesoramiento financiero ni una oferta: la entidad estudia su solvencia y fija las condiciones finales.</div>
  ${card("1 · Su situación", `<div class="grid kpis k4">
      ${kpi("Ingresos netos al mes", eur(sit.ingresos), c.ingresos != null ? "Indicados por usted" : sit.nMeses ? `Media de ${sit.nMeses} meses (${mesTxt(sit.desde)} – ${mesTxt(sit.hasta)})` : "Sin datos: indíquelos")}
      ${kpi("Gastos netos al mes", eur(sit.gastos), c.gastosManual != null ? "Indicados por usted" : "Media del registro contable")}
      ${kpi("Ahorro al mes", eur(sit.ahorroMes), "Ingresos − gastos", sit.ahorroMes >= 0 ? OK : RED)}
      ${kpi("Ahorros disponibles", eur(sit.ahorro), `${c.ahorroManual != null ? "Sus ahorros" : "Saldo de sus cuentas"} − colchón de ${sit.reservaMeses} meses: ${textoColchon(sit)}`)}
      ${kpi("Cuotas de deudas actuales", eur(deudas), c.deudasManual != null ? "Indicadas por usted" : det.length ? `${det.length} pago${det.length === 1 ? "" : "s"} periódico${det.length === 1 ? "" : "s"} detectado${det.length === 1 ? "" : "s"}` : "Ninguna detectada")}</div>
    ${det.length ? `<ul class="rows">${det.map((d) => `<li><div><b>${esc(d.titulo)}</b><small>${esc(d.concepto)} · ${esc(d.cuenta)} · ${esc(String(d.periodo || "").toLowerCase())}</small></div><span class="amt">${eur(d.mensual)} al mes</span></li>`).join("")}</ul>` : ""}
    <p class="hint">Ingresos y gastos: media de los últimos meses completos del registro (hasta 12), sin traspasos entre sus cuentas ni compras o ventas de inversión, como en Vivienda. Las cuotas de deudas actuales salen de los pagos periódicos del registro cuyo concepto, categoría o título habla de préstamo, hipoteca, crédito o financiación; si no aparecen o no son correctas, escríbalas a mano. Cualquier dato escrito a mano sustituye al calculado (vacío = automático).</p>
    <form id="pr-f1" class="grid2" style="margin-top:12px">
      <label class="f"><span>Ingresos netos al mes (vacío = automático)</span><input name="ingresos" inputmode="decimal" placeholder="${dec(round2(sit.ingAuto))}" value="${esc(c.ingresos ?? "")}"></label>
      <label class="f"><span>Gastos netos al mes (vacío = automático)</span><input name="gastosManual" inputmode="decimal" placeholder="${dec(round2(sit.gasAuto))}" value="${esc(c.gastosManual ?? "")}"></label>
      <label class="f"><span>Ahorros (vacío = saldo de sus cuentas; se les resta el colchón)</span><input name="ahorroManual" inputmode="decimal" placeholder="${dec(round2(sit.saldo))}" value="${esc(c.ahorroManual ?? "")}"></label>
      <label class="f"><span>Cuotas de deudas actuales al mes (vacío = automático)</span><input name="deudasManual" inputmode="decimal" placeholder="${dec(deudasAuto)}" value="${esc(c.deudasManual ?? "")}"></label>
      <label class="f"><span>Colchón de emergencia (meses de gasto que no se tocan; 3–6 recomendado)</span><input name="reservaMeses" inputmode="decimal" value="${esc(c.reservaMeses ?? "")}"></label>
    </form>`)}
  ${card("2 · ¿Cuánto puedo pedir?", `<div class="grid kpis k4">
      ${kpi("Cuota máxima por endeudamiento", eur(cap.porRatio), `${pc0(ratio)} de ${eur(sit.ingresos)}${deudas ? ` − ${eur(deudas)} de deudas` : ""}`, "", "#FF6A13")}
      ${kpi("Cuota prudente", eur(cap.prudente), "Sin superar lo que ahorra cada mes", cap.prudente > 0 ? OK : RED)}
      ${kpi("Colchón de emergencia", `${eur(colchon3)} – ${eur(colchon6)}`, "3 a 6 meses de gastos (recomendación general)")}
      ${kpi("Sus ahorros", eur(sit.ahorroBase), sit.ahorroBase >= colchon3 ? "Cubren el colchón mínimo" : "No llegan al colchón mínimo", sit.ahorroBase >= colchon3 ? OK : RED)}</div>
    <form id="pr-f2" class="grid2"><label class="f"><span>Endeudamiento máximo (% de los ingresos, 30–40; el mismo que en Vivienda)</span><input name="ratioPct" inputmode="decimal" value="${String(round2(ratio * 100)).replace(".", ",")}"></label>
      <label class="f"><span>TIN de referencia (%) · vacío = mediana de las ofertas (${String(round2(mediana(OFERTAS_PRESTAMO.map((o) => o.tin)))).replace(".", ",")} %)</span><input name="tinRef" inputmode="decimal" value="${esc(c.tinRef ?? "")}"></label></form>
    ${ratio > 0.4 ? `<p class="banner warn">Un endeudamiento por encima del 40 % de los ingresos es alto: la mayoría de las entidades no lo aceptan y deja poco margen para imprevistos.</p>` : ""}
    <p class="hint">No hay un límite legal: el 35 % (y como mucho el 40 %) de los ingresos netos en el total de cuotas de deudas es la referencia habitual de las entidades (${enlace(F.ratio)}; ${enlace(F.ratio2)}). Cuota máxima = ${pc0(ratio)} × ingresos netos − cuotas actuales. La cuota prudente tampoco supera su ahorro mensual real, para no tener que tirar de ahorros cada mes. ${sit.ahorroBase < colchon3 ? "Sus ahorros no llegan a 3 meses de gastos: antes de endeudarse conviene tener ese colchón." : ""}</p>
    <div class="tbl"><table><thead><tr><th>Plazo</th><th class="r">Importe máximo por endeudamiento</th><th class="r">Importe prudente</th></tr></thead><tbody>
      ${Array.from({ length: 10 }, (_, k) => k + 1).map((a) => `<tr><td>${a} ${a === 1 ? "año" : "años"}</td><td class="r">${eur(importeMax(cap.porRatio, tinRef, a * 12))}</td><td class="r">${eur(importeMax(cap.prudente, tinRef, a * 12))}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">Con un TIN de ${pct(tinRef)} y sin comisiones. Las entidades también ponen sus propios importes máximos (véanse las ofertas).</p>`)}
  ${card("3 · Simulador", `<form id="pr-f3" class="grid2">
      <label class="f"><span>Importe (€)</span><input name="importe" inputmode="decimal" value="${esc(c.importe ?? "")}"></label>
      <label class="f"><span>Plazo (meses)</span><input name="plazo" inputmode="numeric" value="${esc(c.plazo ?? "")}"></label>
      <label class="f"><span>TIN (%) · vacío = el de referencia</span><input name="tin" inputmode="decimal" value="${esc(c.tin ?? "")}" placeholder="${String(tinRef).replace(".", ",")}"></label>
      <label class="f"><span>Comisión de apertura (% del importe)</span><input name="aperturaPct" inputmode="decimal" value="${esc(c.aperturaPct || "")}" placeholder="0"></label>
      <label class="f"><span>Comisión de apertura (€)</span><input name="aperturaEur" inputmode="decimal" value="${esc(c.aperturaEur || "")}" placeholder="0"></label>
      <label class="f"><span>Otros gastos al firmar (€)</span><input name="otros" inputmode="decimal" value="${esc(c.otros || "")}" placeholder="0"></label></form>
    <div class="grid kpis k4" id="pr-res">
      ${kpi("Cuota al mes", eur(sim.cuota), `${meses(sim.n)} al ${pct(tinSim)} TIN`, "", "#FF6A13")}
      ${kpi("TAE", pct(sim.tae), sim.gastosIni ? `Con ${eur(sim.gastosIni)} de comisión y gastos` : "Sin comisiones")}
      ${kpi("Total a devolver", eur(sim.total), "Suma de las cuotas")}
      ${kpi("Intereses", eur(sim.intereses))}
      ${kpi("Coste total", eur(sim.coste), "Intereses + comisión + gastos")}
      ${kpi("Endeudamiento con este préstamo", pc0(end.e), `${semaforo} Máximo ${pc0(ratio)}`, end.nivel === "verde" ? OK : RED)}
      ${kpi("Ahorro mensual después", eur(trasCuota), trasCuota >= 0 ? "Lo que le queda cada mes" : "La cuota supera su ahorro mensual", trasCuota >= 0 ? OK : RED)}</div>
    ${end.nivel !== "verde" ? `<p class="banner warn">Con esta cuota sus deudas pasarían del ${pc0(ratio)} de sus ingresos${end.nivel === "rojo" ? " e incluso del 40 %" : ""}: es probable que la entidad no lo conceda o que le cueste llegar a fin de mes. Pruebe un importe menor o un plazo más largo.</p>` : ""}
    <details class="mt" id="pr-cua"${cuadroAbierto ? " open" : ""}><summary>Cuadro de amortización (${sim.n} cuotas)</summary>
      <div class="tbl"><table><thead><tr><th>Año</th><th class="r">Cuotas</th><th class="r">Intereses</th><th class="r">Capital amortizado</th><th class="r">Pendiente</th></tr></thead><tbody>
      ${anual.map((f) => `<tr><td>${f.a}</td><td class="r">${eur(f.cuotas)}</td><td class="r">${eur(f.int)}</td><td class="r">${eur(f.am)}</td><td class="r">${eur(f.pend)}</td></tr>`).join("")}</tbody></table></div>
      <details class="mt"><summary>Mes a mes</summary><div class="tbl"><table><thead><tr><th>Mes</th><th class="r">Cuota</th><th class="r">Intereses</th><th class="r">Capital</th><th class="r">Pendiente</th></tr></thead><tbody>
      ${sim.cuadro.map((f) => `<tr><td>${f.mes}</td><td class="r">${eur(f.cuota)}</td><td class="r">${eur(f.intereses)}</td><td class="r">${eur(f.amortizado)}</td><td class="r">${eur(f.pendiente)}</td></tr>`).join("")}</tbody></table></div></details></details>
    <details class="mt" id="pr-ant"${c.antImporte > 0 || antAbierto ? " open" : ""}><summary>Amortización anticipada</summary>
      <form id="pr-f4" class="grid2"><label class="f"><span>Después de pagar la cuota del mes</span><input name="antMes" inputmode="numeric" value="${esc(c.antMes ?? "")}"></label>
        <label class="f"><span>Importe que devuelve (€)</span><input name="antImporte" inputmode="decimal" value="${esc(c.antImporte ?? "")}" placeholder="Por ejemplo, 3000"></label></form>
      ${ant ? `<div class="grid kpis k4">${kpi("Capital pendiente", eur(ant.pendiente), `Tras la cuota ${ant.mes}`)}${kpi("Compensación máxima", eur(ant.compensacion), `${String(ant.porcentaje).replace(".", ",")} % de lo devuelto (quedan ${ant.quedan} meses)`)}
        ${kpi("Ahorro reduciendo plazo", eur(ant.reducirPlazo.ahorro), `Termina ${ant.quedan - ant.reducirPlazo.meses} meses antes`, OK)}${kpi("Ahorro reduciendo cuota", eur(ant.reducirCuota.ahorro), `Nueva cuota ${eur(ant.reducirCuota.cuota)}`, OK)}</div>` : ""}
      ${ant && c.antImporte > ant.amortiza + 0.005 ? `<p class="banner warn" id="pr-ant-rec">Tras la cuota ${ant.mes} solo quedan <b class="amt">${eur(ant.pendiente)}</b> por devolver: se calcula con esa cifra (liquidación total), no con los ${eur(c.antImporte)} indicados.</p>` : ""}
      <p class="hint">Puede devolver todo o parte en cualquier momento. La entidad puede cobrar como mucho el 1 % de lo devuelto si quedan más de 12 meses, o el 0,5 % si quedan 12 o menos (si su contrato lo prevé), y debe descontarle la parte proporcional de los intereses y de la comisión de apertura (${enlace(F.anticipada)}).</p></details>`)}
  ${card("4 · Ofertas publicadas", `<div class="filters" style="margin-bottom:8px"><label class="sel">Ordenar por <select id="pr-ord">${opt([["coste", "Coste total"], ["cuota", "Cuota"], ["tae", "TAE publicada"], ["tin", "TIN"]], c.orden)}</select></label><button id="pr-new" type="button">Añadir una oferta propia</button></div>
    <p class="hint">Cuota y coste para ${eur(sim.C)} a ${meses(sim.n)}. Los tipos publicados son «desde»: los obtienen los perfiles más solventes y el tipo final depende de su perfil. Las filas marcadas superan su cuota máxima; las ofertas en las que no encaja el importe o el plazo van al final.</p>
    <div class="tbl"><table id="pr-tab"><thead><tr><th>Entidad</th><th class="r">TIN</th><th class="r">TAE publicada</th><th>Importe · plazo máx.</th><th class="r">Apertura</th><th class="r">Cuota</th><th class="r">Coste total</th><th></th></tr></thead><tbody>
    ${filas.map(({ o, s, ap, fuera, supera }) => `<tr class="${supera ? "hlrow" : ""}${fuera.length ? " dim" : ""}" data-of="${esc(o.id)}"><td><b>${esc(o.banco)}</b><small>${esc(o.producto || "")}${o.origen === "propia" ? " · propia" : ""}</small></td>
      <td class="r">${pct(o.tin)}</td><td class="r">${o.tae != null ? pct(o.tae) : "—"}</td><td>${o.min ? eur(o.min) + " – " : "hasta "}${o.max ? eur(o.max) : "—"} · ${o.plazoMax ? meses(o.plazoMax) : "plazo no indicado"}</td>
      <td class="r">${o.aperturaTxt ? esc(o.aperturaTxt) : o.aperturaPct == null && !o.aperturaEur ? "no indicada" : ap ? eur(ap) : "0 €"}</td><td class="r">${eur(s.cuota)}</td><td class="r">${eur(s.coste)}</td>
      <td>${fuera.length ? chip("No encaja: " + fuera.join(", "), "n") : supera ? chip("Supera su cuota máxima", "w") : chip("Encaja", "i")} <button class="mini" type="button" data-ver="${esc(o.id)}">Detalle</button></td></tr>`).join("")}</tbody></table></div>`)}
  ${card("5 · Lo que conviene saber", `<ul class="rows">
      <li><div><b>TIN y TAE</b><small>El TIN es el interés que paga sobre lo que debe. La TAE añade la comisión de apertura y los productos obligatorios, y sirve para comparar: compare por TAE y por total a devolver, no por la cuota (${enlace(F.tae)}; ${enlace(F.comparar)}).</small></div></li>
      <li><div><b>Oferta vinculante: 14 días</b><small>Si la pide, la entidad debe mantenerle las condiciones al menos 14 días naturales (${enlace(F.derechos)}).</small></div></li>
      <li><div><b>Desistimiento: 14 días</b><small>Puede echarse atrás en los 14 días naturales siguientes a la firma sin dar explicaciones ni pagar penalización: devuelve el capital y los intereses del tiempo que lo ha tenido (${enlace(F.desistir)}).</small></div></li>
      <li><div><b>Amortización anticipada</b><small>Puede devolver todo o parte antes de tiempo; la compensación máxima es del 1 % (0,5 % si queda un año o menos) y se le descuenta la parte de intereses y comisión de apertura (${enlace(F.anticipada)}).</small></div></li>
      <li><div><b>Préstamo responsable y CIRBE</b><small>La entidad está obligada a estudiar su solvencia y consulta la Central de Información de Riesgos del Banco de España (CIRBE), donde constan sus préstamos vigentes: suma todas sus cuotas para calcular su endeudamiento.</small></div></li></ul>
    <p class="hint">Estimación orientativa, no asesoramiento financiero. Ofertas: fuente y fecha en el detalle de cada una.</p>`)}`;

  const leerNum = (s) => { s = String(s).trim(); return s === "" ? null : num(s); };
  const bind = (id, fn) => { const f = $(id); f && f.addEventListener("change", (e) => fn(e.target, f)); };
  bind("#pr-f1", (t) => { const v = leerNum(t.value); if (t.value.trim() !== "" && v == null) return toast("Escriba un número"); guardarSituacion({ [t.name]: t.name === "reservaMeses" ? v ?? 3 : v }); });
  bind("#pr-f2", (t) => { const v = leerNum(t.value); if (t.name === "ratioPct") { if (v == null || v < 10 || v > 60) return toast("Endeudamiento máximo entre el 10 y el 60 %"); return guardarSituacion({ ratio: round2(v) / 100 }); } guardar({ tinRef: v }); });
  bind("#pr-f3", (t) => { const v = leerNum(t.value); if (t.value.trim() !== "" && (v == null || v < 0)) return toast("Escriba un número positivo");
    if (t.name === "plazo") { if (!(v >= 1 && v <= 480)) return toast("Plazo entre 1 y 480 meses"); return guardar({ plazo: Math.round(v) }); }
    if (t.name === "importe" && !(v > 0)) return toast("Indique el importe"); guardar({ [t.name]: t.name === "tin" ? v : v ?? 0 }); });
  bind("#pr-f4", (t) => { const v = leerNum(t.value); guardar({ [t.name]: t.name === "antMes" ? Math.round(v || 1) : v }); });
  $("#pr-ant").addEventListener("toggle", (e) => { antAbierto = e.currentTarget.open; }); $("#pr-cua").addEventListener("toggle", (e) => { cuadroAbierto = e.currentTarget.open; });
  $("#pr-ord").onchange = (e) => guardar({ orden: e.target.value });
  $("#pr-new").onclick = () => formPropia(c, null);
  view.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => { const f = filas.find((x) => x.o.id === b.dataset.ver); if (f) detalle(f, c, sim); }));
}

function detalle({ o, s, ap }, c, sim) {
  modal(`${esc(o.banco)} · ${esc(o.producto || "")}`, `<div class="grid kpis k4">${kpi("Cuota", eur(s.cuota), `${eur(sim.C)} · ${sim.n} meses`)}${kpi("TAE calculada", pct(s.tae), o.tae != null ? `Publicada ${pct(o.tae)}` : "")}
      ${kpi("Intereses", eur(s.intereses))}${kpi("Coste total", eur(s.coste), ap ? `Con ${eur(ap)} de apertura` : "Sin comisión de apertura")}</div>
    <ul class="rows"><li><div><b>Condiciones</b><small>TIN ${pct(o.tin)} · ${o.min ? `de ${eur(o.min)} ` : ""}${o.max ? `hasta ${eur(o.max)}` : ""} · plazo máximo ${o.plazoMax ? meses(o.plazoMax) : "no indicado"} · comisión de apertura ${o.aperturaTxt ? esc(o.aperturaTxt) : o.aperturaPct ? pct(o.aperturaPct) : o.aperturaEur ? eur(o.aperturaEur) : o.aperturaPct === 0 ? "no tiene" : "no indicada"}</small></div></li>
      ${o.req ? `<li><div><b>Requisitos</b><small>${esc(o.req)}</small></div></li>` : ""}${o.notas ? `<li><div><b>Observaciones</b><small>${esc(o.notas)}</small></div></li>` : ""}
      <li><div><b>Fuente</b><small>${esc(o.fuente || "Indicada por usted")}${o.fecha ? " · " + esc(o.fecha) : ""}</small></div></li></ul>
    ${o.origen === "propia" ? `<div class="btns"><button id="pp-ed">Editar</button><button class="danger" id="pp-del">Eliminar</button></div>` : ""}`,
  { wide: true, onMount: (d) => {
    $("#pp-ed", d) && ($("#pp-ed", d).onclick = () => formPropia(c, o));
    $("#pp-del", d) && ($("#pp-del", d).onclick = async () => { await guardar({ propias: (c.propias || []).filter((p) => p.id !== o.id) }); closeModal(); toast("Oferta eliminada"); });
  } });
}
const CAMPOS = [["banco", "Entidad"], ["producto", "Producto"], ["tin", "TIN (%)"], ["tae", "TAE (%)"], ["min", "Importe mínimo (€)"], ["max", "Importe máximo (€)"], ["plazoMax", "Plazo máximo (meses)"],
  ["aperturaPct", "Comisión de apertura (%)"], ["aperturaEur", "Comisión de apertura (€)"], ["req", "Requisitos"], ["notas", "Observaciones"], ["fuente", "Fuente"], ["fecha", "Fecha (AAAA-MM-DD)"]];
const NUMS = new Set(["tin", "tae", "min", "max", "plazoMax", "aperturaPct", "aperturaEur"]);
function formPropia(c, o) {
  const x = o || { fecha: new Date().toISOString().slice(0, 10), fuente: "Oferta recibida por el usuario" };
  modal(o ? "Editar oferta" : "Nueva oferta de préstamo", `<form id="pp" class="grid2">${CAMPOS.map(([k, l]) => `<label class="f"><span>${l}</span><input name="${k}" ${NUMS.has(k) ? 'inputmode="decimal"' : ""} value="${esc(x[k] == null ? "" : typeof x[k] === "number" ? String(x[k]).replace(".", ",") : x[k])}"></label>`).join("")}
    <div class="btns"><button class="pri">Guardar</button></div></form>`, { wide: true, onMount: (d) => {
    const f = $("#pp", d);
    f.onsubmit = async (e) => { e.preventDefault(); const r = {};
      for (const [k] of CAMPOS) { const s = f.elements[k].value.trim().slice(0, 300); r[k] = NUMS.has(k) ? (s === "" ? null : num(s)) : s; }
      if (!r.banco || r.tin == null || !(r.tin >= 0) || r.tin > 100) return toast("Indique al menos la entidad y el TIN");
      const list = [...(c.propias || [])], i = o ? list.findIndex((p) => p.id === o.id) : -1, rec = { ...(o ? { id: o.id } : { id: "p-" + Date.now().toString(36) }), ...r };
      if (i >= 0) list[i] = rec; else list.push(rec); await guardar({ propias: list }); closeModal(); toast("Oferta guardada"); };
  } });
}
