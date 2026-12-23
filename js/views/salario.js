// Planificar › Subida salarial (2.29.0): simulación de la subida del sueldo del año siguiente con un porcentaje (el 100 % por defecto)
// del IPC de la provincia elegida (diciembre del año base, consultado automáticamente al INE con js/ipc.js), repartida entre las
// nóminas y pagas extras cobradas en el año base. Cálculos en js/salario.js.
// Pestaña propia (y no dentro de Presupuesto): tiene sus propios datos (bruto anual, provincia, IPC, retención) y su propia tabla de
// pagas; Presupuesto trabaja por categorías de gasto. El resultado se puede llevar a «Ingresos previstos» del presupuesto.
import { $, $$, esc, eur, num, round2, plural } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, chip, opt, modal, closeModal, toast, OK, RED, cabecera, testigo } from "../ui.js";
import { PROVINCIAS } from "../indices.js";
import { datosDe, asegurar, nombreMes, TABLAS } from "../ipc.js";
import { conceptosNomina, pagasDelAño, simularSubida, ipcReferencia } from "../salario.js";

export const DEF_SALARIO = { bruto: null, provincia: null, base: null, mes: 12, pct: 1, ipcManual: null, aplicarNegativo: false, conceptos: null, completar: true, nPagas: null, retencion: null };
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const ST = { msg: "", hechas: new Set(), pend: new Map() };   // pend: consultas en curso (Q-09: al volver se engancha a ellas)   // consultas automáticas al INE ya lanzadas en esta sesión (provincia|año)
const p2 = (x, d = 2) => (x == null || !isFinite(x) ? "—" : (x < 0 ? "−" : "") + Math.abs(x).toFixed(d).replace(".", ",") + " %");
const sg = (x, d = 1) => (x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(d).replace(".", ",") + " %");
const deci = (x) => (x == null ? "" : String(round2(x)).replace(".", ","));
// Año base por defecto: el año en curso desde julio; en el primer semestre, el anterior (la subida de enero se calcula con su diciembre)
export const añoBasePorDefecto = (hoy = new Date()) => (hoy.getMonth() >= 6 ? hoy.getFullYear() : hoy.getFullYear() - 1);
function cfg() { return { ...DEF_SALARIO, ...(S.cat.ajustes.salario || {}) }; }
async function guardar(patch) { const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = cfg(); await ctx.saveAjuste("salario", { ...cur, ...patch }); }

// Lee y valida las entradas del formulario: devuelve { patch } o { error }
export function leerEntradas(f) {
  const v = (k) => num(f[k]?.value ?? ""), patch = {};
  const bruto = v("bruto");
  if (String(f.bruto.value).trim() !== "" && (bruto == null || !(bruto > 0) || bruto > 10000000)) return { error: "El bruto anual debe ser un importe mayor que 0 y menor de 10.000.000 €.", campo: "bruto" };
  patch.bruto = bruto;
  const pct = v("pct"); if (pct == null || pct < 0 || pct > 200) return { error: "El porcentaje del IPC debe estar entre 0 y 200.", campo: "pct" };
  patch.pct = round2(pct) / 100;
  const ipc = v("ipcManual"); if (String(f.ipcManual.value).trim() !== "" && (ipc == null || ipc < -20 || ipc > 50)) return { error: "El IPC escrito a mano debe estar entre −20 y 50 %.", campo: "ipcManual" };
  patch.ipcManual = ipc == null ? null : ipc / 100;
  const ret = v("retencion"); if (String(f.retencion.value).trim() !== "" && (ret == null || ret < 0 || ret > 60)) return { error: "La retención de IRPF más Seguridad Social debe estar entre 0 y 60 %.", campo: "retencion" };
  patch.retencion = ret == null ? null : ret / 100;
  patch.aplicarNegativo = !!f.aplicarNegativo.checked;
  return { patch };
}

export function renderSalario(view) {
  const c = cfg(), ind = S.cat.ajustes.indicadores || {}, prov = c.provincia || ind.ipcProvincia || "Nacional";
  const hoy = new Date(), base = c.base || añoBasePorDefecto(hoy), sig = base + 1, mes = c.mes || 12;
  const d = datosDe(prov), ref = ipcReferencia(d?.meses, base, mes);
  const manual = c.ipcManual != null, ipcFr = manual ? c.ipcManual : ref ? ref.va / 100 : null;
  const disp = conceptosNomina(S.E, S.cat, base), selec = Array.isArray(c.conceptos) ? c.conceptos.filter((k) => disp.some((x) => x.concepto === k)) : disp.map((x) => x.concepto);
  const pagas = pagasDelAño(S.E, S.cat, base, selec, { completar: c.completar !== false });
  const r = simularSubida({ bruto: c.bruto, ipc: ipcFr, pct: c.pct ?? 1, aplicarNegativo: c.aplicarNegativo, pagas, nPagas: c.nPagas, retencion: c.retencion });
  const provs = [...new Set([...(ind.ipcProvincias || PROVINCIAS), prov])];
  const nPrev = pagas.filter((x) => x.previsto).length;

  // estado del IPC de referencia
  let estado;
  if (manual) estado = `<p class="banner">IPC escrito a mano: <b>${sg(c.ipcManual * 100)}</b>. Deje el campo vacío para usar el dato oficial del INE de ${esc(prov)}.</p>`;
  else if (ref && !ref.provisional) estado = `<p class="hint" id="sl-ipc">IPC ${esc(prov)}, ${nombreMes(ref.mes)}: <b>${sg(ref.va)}</b> de variación anual · INE (tabla ${TABLAS.provincias}). ${mes === 12 ? "Dato definitivo de diciembre." : "Mes elegido por usted (la referencia habitual es diciembre)."}</p>`;
  else if (ref) estado = `<p class="banner warn" id="sl-ipc"><b>Provisional: ${nombreMes(ref.mes)}</b> (${sg(ref.va)} de variación anual en ${esc(prov)}); se actualizará solo cuando el INE publique ${MESES[mes - 1].toLowerCase()}.</p>`;
  else estado = `<p class="banner warn" id="sl-ipc">${ST.msg ? esc(ST.msg) : `Consultando el IPC de ${esc(prov)} (${base}) en el INE…`} Mientras tanto puede escribir el IPC a mano.</p>`;

  const sinBruto = !(c.bruto > 0);
  const filasHTML = r ? r.filas.map((x) => `<tr${x.previsto ? ' class="dim"' : ""}><td>${MESES[x.mes]}</td><td>${esc(x.concepto)}${x.extra ? " " + chip("Paga extra", "i") : ""}</td><td>${x.previsto ? chip("Prevista", "w") : chip("Cobrada", "i")}</td>
    <td class="r">${eur(x.neto)}</td><td class="r">${eur(x.neto2)}</td><td class="r">${eur(x.dif)}</td></tr>`).join("") : "";

  view.innerHTML = `${cabecera("Subida salarial")}
  <div class="banner">Simulación de la subida salarial de ${sig} con el ${p2((c.pct ?? 1) * 100, 0)} del IPC de su provincia. No es un cálculo de nómina: la empresa, el convenio, el IRPF y las cotizaciones de ${sig} pueden cambiar el resultado.</div>
  ${card(`1 · Sus datos`, `<form id="sl-f" class="grid2">
      <label class="f"><span>Sueldo bruto anual ${base} (€)</span><input name="bruto" inputmode="decimal" placeholder="Por ejemplo, 20.000" value="${esc(deci(c.bruto))}"></label>
      <label class="f"><span>Provincia (IPC)</span><select name="provincia" id="sl-p">${opt(provs, prov)}</select></label>
      <label class="f"><span>Año base</span><select name="base" id="sl-y">${opt([hoy.getFullYear() - 1, hoy.getFullYear()].map((a) => [a, `${a} → subida de ${a + 1}`]), base)}</select></label>
      <label class="f"><span>Mes del IPC de referencia</span><select name="mes" id="sl-m">${opt(MESES.map((n, i) => [i + 1, i === 11 ? `${n} (habitual)` : n]), mes)}</select></label>
      <label class="f"><span>Porcentaje del IPC que se aplica (%)</span><input name="pct" inputmode="decimal" value="${esc(deci((c.pct ?? 1) * 100))}"></label>
      <label class="f"><span>IPC a mano (%) · vacío = dato del INE</span><input name="ipcManual" inputmode="decimal" value="${esc(c.ipcManual == null ? "" : deci(c.ipcManual * 100))}"></label>
      <label class="f"><span>Retención IRPF + Seguridad Social (%) · opcional</span><input name="retencion" inputmode="decimal" placeholder="Por ejemplo, 21" value="${esc(c.retencion == null ? "" : deci(c.retencion * 100))}"></label>
      <label class="f"><span>Número de pagas</span><select name="nPagas" id="sl-n">${opt([["", `Detectadas (${pagas.length})`], [12, "12"], [14, "14"], [15, "15"]], c.nPagas ?? "")}</select></label>
      <label class="chk full"><input type="checkbox" name="aplicarNegativo" ${c.aplicarNegativo ? "checked" : ""}> Si el IPC es negativo, aplicar también la bajada (por defecto, con IPC negativo la subida es 0)</label>
    </form>${estado}
    ${manual || ref ? "" : `<div class="btns"><button id="sl-r">Reintentar la consulta al INE</button></div>`}`)}
  ${card(`2 · Resultado para ${sig}`, sinBruto ? `<p class="hint" id="sl-vacio">Escriba su sueldo bruto anual de ${base} para calcular la subida.</p>` : !r ? `<p class="hint">Falta el IPC de referencia: espere a la consulta al INE o escríbalo a mano.</p>` : `<div class="grid kpis k4" id="sl-k">
      ${kpi("IPC de referencia", sg(r.ipc * 100), manual ? "Escrito a mano" : `${esc(prov)} · ${nombreMes(ref.mes)}${ref.provisional ? " (provisional)" : ""}`)}
      ${kpi("Subida salarial", p2(r.s * 100), r.anulada ? `IPC negativo: sin subida (el ${p2(r.pct * 100, 0)} daría ${p2(r.teorica * 100)})` : `${p2(r.pct * 100, 0)} × ${p2(r.ipc * 100, 1)}`, "", "#FF6A13")}
      ${kpi(`Bruto anual ${sig}`, eur(r.bruto2), `${base}: ${eur(r.bruto1)}`)}
      ${kpi("Diferencia anual (bruto)", eur(r.difAnual), `${eur(r.difMes)} al mes (anual ÷ 12)`, r.difAnual >= 0 ? OK : RED)}
      ${r.nPagas ? kpi(`Bruto por paga ${sig}`, eur(r.porPaga2), `${r.nPagas} pagas · ${base}: ${eur(r.porPaga1)} (${eur(r.difPaga)} más)`) : ""}
      ${r.retencion != null && r.nPagas ? kpi(`Neto por paga ${sig} (estimado desde el bruto)`, eur(r.netoPaga2), `Con ${p2(r.retencion * 100, 1)} de retención · ${base}: ${eur(r.netoPaga1)}`) : ""}
      ${r.retencion != null ? kpi(`Neto anual ${sig} (estimado desde el bruto)`, eur(r.netoAnual2), `Bruto ${eur(r.bruto2)} − ${p2(r.retencion * 100, 1)}`) : ""}</div>
    ${r.anulada ? `<p class="banner warn">El IPC de referencia es negativo: por defecto no se aplica ninguna bajada (subida del 0 %). Marque la casilla de arriba si quiere simularla.</p>` : ""}`)}
  ${card(`3 · Reparto por nóminas y pagas extras`, `${disp.length ? `<div class="filters" id="sl-c">${disp.map((x) => `<label class="chk"><input type="checkbox" value="${esc(x.concepto)}" ${selec.includes(x.concepto) ? "checked" : ""}> ${esc(x.concepto)} <small>(${x.n} ${plural(x.n, "cobro")} en ${base}${x.extra ? ", paga extra" : ""})</small></label>`).join("")}
      <label class="chk"><input type="checkbox" id="sl-comp" ${c.completar !== false ? "checked" : ""}> Completar las pagas que faltan del año</label></div>
    <p class="hint">Se toman los movimientos de ${base} de los conceptos marcados (los de nómina y pagas extras: por su nombre o su categoría). Una paga = lo cobrado de un concepto en un mes. ${nPrev ? `${nPrev} ${plural(nPrev, "paga prevista", "pagas previstas")}: mensualidades que faltan tras la última cobrada (con su último importe) y pagas extras que en ${base - 1} llegaron en un mes que aún no se ha registrado.` : ""} Pagas detectadas: <b id="sl-nd">${pagas.length}</b>${c.nPagas ? `; para el bruto por paga se usan ${c.nPagas} (elegidas por usted)` : ""}.</p>`
    : `<p class="hint">No hay movimientos de nómina en ${base}: no se encuentra ningún concepto de ingreso con «Nómina», «Salario», «Sueldo» o «Paga extra» en el nombre o en la categoría.</p>`}
    ${r && r.filas.length ? `<div class="tbl"><table id="sl-tab"><thead><tr><th>Mes</th><th>Concepto</th><th>Estado</th><th class="r">Neto ${base}</th><th class="r">Neto ${sig} estimado</th><th class="r">Diferencia</th></tr></thead>
      <tbody>${filasHTML}</tbody><tfoot><tr><th colspan="3">Total (${r.filas.length} ${plural(r.filas.length, "paga")})</th><td class="r"><b>${eur(r.neto1)}</b></td><td class="r"><b>${eur(r.neto2)}</b></td><td class="r"><b>${eur(r.difNeto)}</b></td></tr></tfoot></table></div>
      <p class="hint">Neto ${sig} estimado = neto cobrado en ${base} × (1 + ${p2(r.s * 100)}). Es una aproximación: en ${sig} cambian las tablas de IRPF y las bases y los tipos de cotización a la Seguridad Social (con sus topes), y la retención puede subir al subir el sueldo, de modo que el neto real puede crecer algo menos que el bruto.${r.retencion != null ? " El neto estimado desde el bruto usa la retención que ha escrito, igual en todas las pagas." : " Si escribe su retención de IRPF más Seguridad Social, se estima también el neto desde el bruto."}</p>` : ""}`)}
  ${r && r.filas.length ? card(`4 · Presupuesto ${sig}`, tarjetaPresupuesto(r, sig, selec)) : ""}
  <p class="hint">IPC: INE, índice general de la provincia (variación anual del mes de referencia), consultado automáticamente y guardado en este dispositivo; también en Análisis › Salud financiera › <a href="#/analisis/salud">IPC de su provincia</a>.</p>`;

  bind(view, c, prov, base, r, ref, manual);
}

// Q-02: ingresos previstos coherentes con la tabla: las nóminas netas estimadas del año siguiente (las 14 pagas de la tabla, también
// las previstas) más los demás ingresos del año base tal como se han registrado (intereses, devoluciones, Hacienda…).
export function propuestaPresupuesto(r, base, conceptos) {
  const sel = new Set(conceptos); let otros = 0;
  for (const x of S.E.L) if (x.y === base && S.E.isIng(x) && !sel.has(x.concepto)) otros += x.imp;
  otros = round2(otros); return { nominas: r.neto2, otros, total: round2(r.neto2 + otros) };
}
function tarjetaPresupuesto(r, sig, selec) {
  const pr = propuestaPresupuesto(r, sig - 1, selec);
  let B = null; try { B = S.E.budget(S.cat.ajustes.presupuesto); } catch (e) { console.error(e); }
  const desglose = `<ul class="rows desglose"><li><div><b>Nóminas netas estimadas de ${sig}</b><small>Total de la tabla (${r.filas.length} ${plural(r.filas.length, "paga")}, también las previstas)</small></div><span class="amt">${eur(pr.nominas)}</span></li>
    <li><div><b>+ Otros ingresos de ${sig - 1}</b><small>Los demás ingresos registrados en ${sig - 1} (intereses, devoluciones, Hacienda…), sin las nóminas</small></div><span class="amt">${eur(pr.otros)}</span></li>
    <li><div><b>= Ingresos previstos de ${sig}</b></div><span class="amt"><b>${eur(pr.total)}</b></span></li></ul>`;
  const actual = B ? `<p class="hint">Ahora, en Presupuesto ${esc(B.para)}: <span class="amt">${eur(B.ingPrev)}</span> de ingresos previstos (${typeof S.cat.ajustes.presupuesto?.ingresosPrevistos === "number" ? "indicados por usted" : `proyección de lo registrado en ${esc(B.yb)}`}).</p>` : "";
  return `${desglose}${actual}<div class="btns"><button class="pri" id="sl-pres" data-v="${pr.total}">Usar en el presupuesto ${sig}</button></div>`;
}

function bind(view, c, prov, base, r, ref, manual) {
  const vigente = testigo(), f = $("#sl-f", view), repintar = () => { if (vigente()) renderSalario(view); };
  // los campos de texto se validan y se guardan al salir de ellos; los desplegables y casillas, al cambiar
  f.addEventListener("change", async (e) => {
    const n = e.target.name;
    if (["provincia", "base", "mes", "nPagas"].includes(n)) {
      const v = e.target.value; ST.msg = "";
      return guardar({ [n]: n === "provincia" ? v : v === "" ? null : +v });
    }
    const L = leerEntradas(f); if (L.error) { f[L.campo]?.setAttribute("aria-invalid", "true"); toast(`No se ha guardado: ${L.error}`); return; }
    await guardar(L.patch);
  });
  const cs = $("#sl-c", view);
  if (cs) cs.addEventListener("change", (e) => {
    if (e.target.id === "sl-comp") return guardar({ completar: e.target.checked });
    guardar({ conceptos: $$("input[type=checkbox]:not(#sl-comp)", cs).filter((x) => x.checked).map((x) => x.value) });
  });
  const pres = $("#sl-pres", view);
  if (pres) pres.onclick = () => {
    const v = Number(pres.dataset.v);
    const B0 = (() => { try { return S.E.budget(S.cat.ajustes.presupuesto); } catch { return null; } })(), cambiaBase = !B0 || B0.yb !== base;
    modal("Usar en el presupuesto", `<p>Los <b>ingresos previstos</b> de ${base + 1} en Presupuesto pasarán a ser <b class="amt">${eur(v)}</b>: las nóminas netas estimadas de ${base + 1} (el total de la tabla) más los demás ingresos registrados en ${base}.</p>
      ${cambiaBase ? `<p>El <b>año base</b> del presupuesto pasará a ser ${base}${B0 ? ` (ahora es ${esc(B0.yb)})` : ""}, para que el presupuesto sea el de ${base + 1}.</p>` : ""}
      <p class="hint">Es una cifra simulada: puede cambiarla o borrarla después en Planificar › Presupuesto.</p>
      <div class="btns"><button class="pri" id="sl-ok">Usar esta cifra</button><button id="sl-no">Cancelar</button></div>`, { small: true, onMount: (d) => {
      $("#sl-no", d).onclick = closeModal;
      $("#sl-ok", d).onclick = async () => { const p = S.cat.ajustes.presupuesto || {}; const { id, tipo, creado, mod, dev, clave, anulado, ...cur } = p;
        await ctx.saveAjuste("presupuesto", { ...cur, anoBase: base, ingresosPrevistos: v }); closeModal(); toast(`Ingresos previstos de ${base + 1}: ${eur(v)}`); };
    } });
  };
  const clave = `${prov}|${base}`;
  // consulta automática al INE: una vez por provincia y año en cada sesión si falta el mes de referencia (sin bloquear la pantalla)
  const pedir = (forzar) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false && !forzar) { ST.msg = `Sin conexión: no se puede consultar el IPC de ${prov}.`; queueMicrotask(repintar); return; }
    const pr = asegurar(prov, `${base}-01`, `${base}-12`, { forzar }); ST.pend.set(clave, pr); pr.finally(() => ST.pend.delete(clave)).catch(() => {});
    pr.then((nuevo) => { ST.msg = ""; if (!vigente()) return ST.hechas.delete(clave); if (nuevo || forzar) repintar(); })
      .catch((e) => { ST.msg = `No se ha podido consultar el INE (${navigator.onLine ? e.message : "sin conexión"}).${datosDe(prov) ? " Se usan los datos guardados." : ""}`; if (!vigente()) return ST.hechas.delete(clave); repintar(); });
  };
  const rr = $("#sl-r", view); if (rr) rr.onclick = () => { ST.msg = ""; pedir(true); };
  if (!manual && !ST.hechas.has(clave) && (!ref || ref.provisional)) { ST.hechas.add(clave); pedir(false); }
  // Q-09: si se salió y se ha vuelto antes de que respondiera el INE, la consulta de antes sigue en curso: se repinta al terminar
  else if (ST.pend.has(clave)) { const fin = () => { if (vigente()) repintar(); }; ST.pend.get(clave).then(fin, fin); }
}
