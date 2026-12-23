import { $, esc, eur, pc, num, round2 } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, yearOpts, OK, RED, toast, cabecera, testigo } from "../ui.js";
import { SRC } from "../kpis.js";
import { kpisFor } from "./home.js";
import { PROVINCIAS, ipcPorProvincia } from "../indices.js";
import { tendencia } from "../tendencia.js";
import { combo } from "../charts.js";
import { indicadoresDe, mesDelAño, datosDe, asegurar, nombreMes, TABLAS, cargarCache } from "../ipc.js";

let Y = new Date().getFullYear();
const IPV = { prov: null, y: new Date().getFullYear(), m: null, msg: "" };   // sección «IPC de su provincia»
const fmtV = (v, f) => { if (v == null || !isFinite(v)) return "—"; const n = (d) => v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
  return { pct: pc(v), pct2: pc(v, 2), spct: (v > 0 ? "+" : "") + pc(v), x: n(2) + "x", eur: n(2) + " €", int: n(0), meses: n(1) + " meses", dias: n(0) + " días" }[f] || n(2); };
const stc = { Óptimo: "i", Vigilar: "w", Crítico: "g", Informativo: "s", Media: "s", "Sin datos": "n" };
export function renderIndicadores(view) {
  const P = S.cat.ajustes.indicadores, K = kpisFor(Y), years = [...new Set(S.E.L.map((x) => x.y))];
  const tipos = S.cat.clasif.tipoOp.map((t) => t.nombre);
  view.innerHTML = `${cabecera("Salud financiera")}
  <div class="card"><div class="filters f6">
    <label class="sel">Año <select id="k-y">${yearOpts(years, Y)}</select></label>
    <label class="sel">Su edad (opcional) <input data-p="edad" inputmode="numeric" value="${esc(P.edad ?? "")}"></label>
    <label class="sel">Provincia (IPC) <select id="k-prov">${opt([...new Set([...(P.ipcProvincias || PROVINCIAS)])], P.ipcProvincia || "Nacional")}</select></label>
    <label class="sel">${indicadoresDe(S, Y).ipc ? "IPC anual a mano % (no se usa mientras haya dato del INE)" : "IPC anual %"} <input data-p="ipc" data-pct="1" inputmode="decimal" value="${String(round2(P.ipc * 100)).replace(".", ",")}"></label>
    <label class="sel">Depósitos a plazo % <input data-p="plazo" data-pct="1" inputmode="decimal" value="${String(round2(P.plazo * 100)).replace(".", ",")}"></label>
    <label class="sel">Cuentas a la vista % <input data-p="vista" data-pct="1" inputmode="decimal" value="${String(round2(P.vista * 100)).replace(".", ",")}"></label>
    <label class="sel">Tipo de operación «vivienda» <select data-p="vivienda">${opt(tipos, P.vivienda)}</select></label></div>
    <div class="btns" style="margin-top:4px"><button id="k-ipc">Actualizar IPC en línea (INE)</button></div>
    <p class="hint" id="k-ipcmsg">${P.ipcMes ? `IPC: variación anual del índice general en ${esc(P.ipcProvincia || "Nacional")}, ${esc(P.ipcMes)} (INE${P.ipcConsultado ? ", consultado el " + new Date(P.ipcConsultado).toLocaleDateString("es-ES") : ""}).` : indicadoresDe(S, Y).ipc ? `El IPC a mano no se usa: para ${Y} se usa el dato del INE (véase abajo). Solo se usaría si no hubiera dato del INE.` : "IPC indicado a mano. Elija su provincia y pulse «Actualizar IPC en línea» para usar el dato oficial del INE."}</p>
    <p class="hint">Periodo analizado: ${K.base.ini.split("-").reverse().join("/")} → ${K.base.fin.split("-").reverse().join("/")} (${K.base.meses.toFixed(1).replace(".", ",")} meses). Los valores de referencia (IPC y tipos) son los del momento de la versión; actualícelos cuando cambien.</p></div>
  <div class="grid kpis k5">${kpi("Índice de salud financiera", K.salud == null ? "—" : Math.round(K.salud * 100) + " %", "Óptimo = 1 · Vigilar = 0,5 · Crítico = 0", K.salud == null ? "" : K.salud >= 0.75 ? OK : K.salud >= 0.5 ? "#B24A0D" : RED, "#003C32")}
    ${kpi("Óptimos", K.ok, "", OK, "#73948E")}${kpi("Vigilar", K.vig, "", "#B24A0D", "#FF6A13")}${kpi("Críticos", K.cri, "", RED, "#D92D20")}${kpi("Sin datos", K.sd, "Faltan registros para calcularlos")}</div>
  <p class="hint" id="k-ipcy">${(() => { const i = indicadoresDe(S, Y).ipc; return i ? `Para ${Y} se usa: ${esc(i.texto)}.` : `Para ${Y} se usa el IPC anual indicado arriba (${pc(P.ipc || 0)}): el del mes correspondiente de ${esc(P.ipcProvincia || "Nacional")} aún no se ha podido consultar.`; })()}</p>
  ${(() => { const iT = indicadoresDe(S, new Date().getFullYear()).ipc; return tarjetaTendencia(iT ? iT.dato.va / 100 : P.ipc || 0, iT ? iT.texto : `IPC anual indicado arriba (${pc(P.ipc || 0)})`); })()}
  ${tarjetaIPC(P)}
  ${card("Cuadro de mando", `<div class="tbl"><table class="kpit"><thead><tr><th>Código</th><th>Indicador</th><th>Qué mide y cómo se calcula</th><th>Equivalente profesional</th><th class="r">Valor</th><th>Referencia / objetivo</th><th>Estado</th><th>Fuente</th></tr></thead><tbody>
    ${K.rows.map((r) => r.head ? `<tr class="kh"><td>${r.code}</td><td colspan="7"><b>${r.name}</b> <small>${r.note}</small></td></tr>` : `<tr><td class="muted">${r.code}</td><td><b>${esc(r.name)}</b></td><td class="wrap"><small>${esc(r.desc)}</small></td><td class="wrap"><small><i>${esc(r.eq)}</i></small></td>
      <td class="r"><b>${fmtV(r.v, r.fmt)}</b></td><td class="wrap"><small>${esc(r.ref)}</small></td><td><span class="chip ${stc[r.st]}">${r.st === "Media" ? (r.pp >= 0 ? "+" : "") + r.pp.toFixed(1).replace(".", ",") + " pp vs media" : r.st}</span></td>
      <td class="wrap"><small>${SRC[r.src][1] ? `<a href="${SRC[r.src][1]}" target="_blank" rel="noopener">${esc(SRC[r.src][0])}</a>` : esc(SRC[r.src][0])}</small></td></tr>`).join("")}</tbody></table></div>`)}`;
  $("#k-y").onchange = (e) => { Y = +e.target.value; renderIndicadores(view); };
  const actualizarIPC = async (prov, silencioso) => {
    const msg = $("#k-ipcmsg"); if (!silencioso && msg) msg.textContent = "Consultando el INE…";
    try { const d = await ipcPorProvincia(prov);
      await ctx.saveAjuste("indicadores", { ...S.cat.ajustes.indicadores, ipc: round2(d.valor) / 100, ipcProvincia: prov, ipcMes: d.mes, ipcConsultado: new Date().toISOString(), ...(d.disponibles.length ? { ipcProvincias: ["Nacional", ...d.disponibles.filter((x) => x !== "Nacional").sort((a, b) => a.localeCompare(b, "es"))] } : {}) });
      if (!silencioso) toast(`IPC de ${d.territorio}: ${String(d.valor).replace(".", ",")} % (${d.mes})`);
    } catch (e) { if (!silencioso && $("#k-ipcmsg")) $("#k-ipcmsg").textContent = `No se ha podido consultar el INE (${e.name === "AbortError" ? "sin respuesta" : e.message}). Se mantiene el IPC actual; puede escribirlo a mano.`; }
  };
  $("#k-prov").onchange = (e) => { IPV.prov = null; actualizarIPC(e.target.value); };
  bindIPC(view, P);
  $("#k-ipc").onclick = () => actualizarIPC($("#k-prov").value);
  // Puesta al día automática (como mucho una vez por sesión) si el dato tiene más de 15 días y ya se consultó en línea alguna vez
  if (P.ipcConsultado && !renderIndicadores._auto && Date.now() - Date.parse(P.ipcConsultado) > 15 * 864e5) { renderIndicadores._auto = true; actualizarIPC(P.ipcProvincia || "Nacional", true); }
  view.querySelectorAll("[data-p]").forEach((el) => (el.onchange = async () => { let v = el.tagName === "SELECT" ? el.value : num(el.value); if (el.dataset.pct && v != null) v = v / 100;
    await ctx.saveAjuste("indicadores", { ...P, [el.dataset.p]: v }); toast("Guardado"); }));
}

// ------------------------------------------------------------------ IPC de su provincia (2.29.0): índice y variaciones de un mes
// consultados automáticamente al INE (js/ipc.js), guardados en este dispositivo
const v1 = (x) => (x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(1).replace(".", ",") + " %");
// Q-03: un mes que el INE todavía no ha publicado (o un año sin ningún mes publicado) no se queda en «Consultando…»
function sinPublicar(d, dm, prov) {
  if (IPV.enCurso === `${prov}|${IPV.y}`) return "";
  const ks = d ? Object.keys(d.meses).filter((k) => d.meses[k].i > 0).sort() : [], ult = ks[ks.length - 1];
  if (!ult) return IPV.hechas?.has(`${prov}|${IPV.y}`) ? `El INE no ha devuelto datos de ${esc(prov)} para ${IPV.y}.` : "";
  if (dm.mes && dm.mes > ult) return `El INE aún no ha publicado ${nombreMes(dm.mes)}; último dato: ${nombreMes(ult)}.`;
  if (!dm.mes) return `El INE aún no ha publicado ningún mes de ${IPV.y}; último dato: ${nombreMes(ult)}.`;
  return `No hay dato de ${nombreMes(dm.mes)} para ${esc(prov)}.`;
}
function tarjetaIPC(P) {
  const prov = IPV.prov || P.ipcProvincia || "Nacional", hoy = new Date(), años = []; for (let a = hoy.getFullYear(); a >= 2002; a--) años.push(a);
  const d = datosDe(prov), dm = IPV.m ? { mes: `${IPV.y}-${String(IPV.m).padStart(2, "0")}` } : mesDelAño(prov, IPV.y), x = dm.mes ? d?.meses[dm.mes] : null;
  return card("IPC de su provincia", `<div class="filters f4">
      <label class="sel">Provincia <select id="ipv-p">${opt([...new Set([...(P.ipcProvincias || PROVINCIAS)])], prov)}</select></label>
      <label class="sel">Año <select id="ipv-y">${opt(años.map((a) => [a, a]), IPV.y)}</select></label>
      <label class="sel">Mes <select id="ipv-m">${opt([["", IPV.y < hoy.getFullYear() ? "Diciembre (año cerrado)" : "Último publicado"], ...["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"].map((n, i) => [i + 1, n])], IPV.m ?? "")}</select></label></div>
    ${x ? `<div class="grid kpis k4">${kpi("Índice (base 2025 = 100)", x.i != null ? x.i.toLocaleString("es-ES", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : "—", `${esc(prov)} · ${nombreMes(dm.mes)}`)}
      ${kpi("Variación mensual", v1(x.vm))}${kpi("Variación anual", v1(x.va), "Frente al mismo mes del año anterior", "", "#FF6A13")}${kpi("Variación en lo que va de año", v1(x.vac), "Desde diciembre del año anterior")}</div>`
      : `<p class="hint" id="ipv-msg">${IPV.msg ? esc(IPV.msg) : sinPublicar(d, dm, prov) || `Consultando el INE para ${esc(prov)} (${IPV.y})…`}</p>`}
    <p class="hint" id="ipv-sal">¿Su subida de sueldo depende del IPC? <a href="#/planificar/salario">Simule la subida salarial de ${hoy.getFullYear() + (hoy.getMonth() >= 6 ? 1 : 0)} con el IPC de ${esc(prov)}</a> (Planificar › Subida salarial).</p>
    <p class="hint">Fuente: INE, IPC base 2025, índice general (tabla ${TABLAS.provincias}, provincias y nacional, con la serie continua desde enero de 2002). Se consulta automáticamente y se guarda en este dispositivo${d?.consultado ? `; última consulta: ${new Date(d.consultado).toLocaleString("es-ES")}` : ""}. Las variaciones son las oficiales del INE cuando vienen en la tabla; si no, se calculan con el índice.</p>`, "", "");
}
function bindIPC(view, P) {
  const prov = () => IPV.prov || P.ipcProvincia || "Nacional";
  // Q-01: la respuesta (o el fallo) puede llegar cuando el usuario ya está en otra pantalla: entonces no se pinta nada (el dato queda
  // guardado y la próxima visita lo muestra; la consulta se puede repetir al volver)
  const vigente = testigo();
  const pedir = (forzar = false) => { IPV.msg = ""; const clave = `${prov()}|${IPV.y}`; IPV.enCurso = clave;
    const pr = asegurar(prov(), `${IPV.y}-01`, `${IPV.y}-12`, { forzar }); IPV.pend = { clave, pr };
    pr.then(() => { IPV.enCurso = null; if (!vigente()) return IPV.hechas.delete(clave); renderIndicadores(view); })
      .catch((e) => { IPV.enCurso = null; IPV.msg = `No se ha podido consultar el INE (${navigator.onLine ? e.message : "sin conexión"}). ${datosDe(prov()) ? "Se muestran los datos guardados." : "Puede escribir el IPC a mano arriba."}`; if (!vigente()) return IPV.hechas.delete(clave); renderIndicadores(view); }); };
  $("#ipv-p", view).onchange = (e) => { IPV.prov = e.target.value; IPV.msg = ""; renderIndicadores(view); };
  $("#ipv-y", view).onchange = (e) => { IPV.y = +e.target.value; IPV.msg = ""; renderIndicadores(view); };
  $("#ipv-m", view).onchange = (e) => { IPV.m = e.target.value ? +e.target.value : null; renderIndicadores(view); };
  // una consulta automática por provincia y año en cada sesión (sin bucles si el INE aún no ha publicado ningún mes de ese año)
  const d = datosDe(prov()), clave = `${prov()}|${IPV.y}`; IPV.hechas = IPV.hechas || new Set();
  const falta = !d || !Object.keys(d.meses).some((k) => k.startsWith(`${IPV.y}-`)) || (IPV.m && !d.meses[`${IPV.y}-${String(IPV.m).padStart(2, "0")}`]);
  if (!IPV.hechas.has(clave) && falta) { IPV.hechas.add(clave); pedir(); }
  // Q-09: vuelta a la pantalla con la consulta de antes aún en curso: se repinta cuando termine
  else if (IPV.enCurso === clave && IPV.pend?.clave === clave) { const fin = () => { if (vigente()) renderIndicadores(view); }; IPV.pend.pr.then(fin, fin); }
}

// ------------------------------------------------------------------ tendencia del patrimonio a 12 meses
const EST = { sube: ["Sube", OK, "i"], estable: ["Se estabiliza", "#B24A0D", "w"], baja: ["Baja", RED, "g"] };
const pcf = (x, d = 1) => (x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x * 100).toFixed(d).replace(".", ",") + " %");
const e0 = (x) => (x == null || !isFinite(x) ? "—" : (x < 0 ? "−" : "") + Math.round(Math.abs(x)).toLocaleString("es-ES", { useGrouping: "always" }) + " €");
function tarjetaTendencia(ipc, fuenteIpc = "") {   // Q-08: el mismo IPC que los indicadores del año en curso
  const T = tendencia(S.E, ipc), tit = "Tendencia del patrimonio a 12 meses";
  if (!T.ok) return card(tit, `<p class="hint">${esc(T.motivo)} La tendencia se calcula con el patrimonio al cierre de cada mes.</p>`);
  const [eT, eC] = EST[T.estado] || ["—", ""], ipcTxt = pcf(ipc).replace("+", "");
  const labels = [...T.pts.map((p) => p.et), ...T.fut.map((f) => f.et)], np = T.pts.length, nul = (k) => Array(k).fill(null);
  const ch = combo({ key: "tendencia", height: 260, labels,
    lines: [{ name: "Patrimonio real", color: "#003C32", values: [...T.pts.map((p) => p.y), ...nul(12)] },
      { name: "Recta de tendencia", color: "#FFAD7D", dash: "3 3", puntos: false, width: 1.6, values: [...T.pts.map((p) => T.R.f(p.x)), ...nul(12)] },
      { name: "Previsión", color: "#FF6A13", dash: true, puntos: false, width: 2.6, values: [...nul(np - 1), T.P0, ...T.fut.map((f) => f.tend)] },
      { name: "Rango alto (80 %)", color: "#FFC3A1", dash: "2 4", puntos: false, width: 1.6, values: [...nul(np - 1), T.P0, ...T.fut.map((f) => f.alto)] },
      { name: "Rango bajo (80 %)", color: "#FFC3A1", dash: "2 4", puntos: false, width: 1.6, values: [...nul(np - 1), T.P0, ...T.fut.map((f) => f.bajo)] },
      ...(T.aho != null ? [{ name: "Según el ahorro medio", color: "#73948E", dash: "8 3", puntos: false, values: [...nul(np - 1), T.P0, ...T.fut.map((f) => f.flujo)] }] : [])] });
  const fila = (k, rango, texto) => `<tr${T.estado === k ? ' class="hlrow"' : ""}><td><span class="chip ${EST[k][2]}">${EST[k][0]}</span></td><td class="num">${rango}</td><td class="wrap">${texto}</td><td>${T.estado === k ? "<b>◀ Usted está aquí</b>" : ""}</td></tr>`;
  const ritmo = T.R.b, dif = T.aho != null ? ritmo - T.aho : null;
  return card(tit, `<div class="grid kpis k4">
      ${kpi("Índice de crecimiento", pcf(T.I), "Anual, según la tendencia de sus últimos meses", eC, "#FF6A13")}
      ${kpi("Estado", eT, `Comparado con el IPC (${ipcTxt})`, eC)}
      ${kpi("Patrimonio hoy", e0(T.P0), `Ritmo: ${e0(ritmo)} al mes`)}
      ${kpi("Previsión a 12 meses (tendencia)", e0(T.P12), `Rango probable: ${e0(T.fut[11].bajo)} – ${e0(T.fut[11].alto)}`, "", "#003C32")}
      ${kpi("Según su ahorro medio", T.aho == null ? "—" : e0(T.fut[11].flujo), T.aho == null ? "" : `${e0(T.aho)} al mes · índice ${pcf(T.Iflujo)}`, "", "#73948E")}
      ${kpi("Fiabilidad de la tendencia", T.fiable ? "Buena" : "Baja", `R² = ${T.R.r2.toFixed(2).replace(".", ",")} con ${T.R.n} puntos${T.fiable ? "" : " (los datos oscilan o hay pocos meses)"}`, T.fiable ? OK : "#B24A0D")}
      ${kpi("Necesario para superar el IPC", T.necesario == null ? "—" : e0(T.necesario) + "/mes", T.necesario == null ? "" : ritmo >= T.necesario ? `Lo supera en ${e0(ritmo - T.necesario)} al mes` : `Le faltan ${e0(T.necesario - ritmo)} al mes`, T.necesario == null ? "" : ritmo >= T.necesario ? OK : RED)}
      ${kpi("Revalorización y otros", dif == null ? "—" : e0(dif) + "/mes", "Diferencia entre la tendencia y el ahorro (inversiones, ajustes…)")}</div>
    ${ch}
    <h3>Cómo leer el índice</h3>
    <div class="tbl"><table><thead><tr><th>Tendencia</th><th class="num">Índice anual</th><th>Qué significa</th><th></th></tr></thead><tbody>
      ${fila("sube", `${ipcTxt} o más`, "Su patrimonio crece más deprisa que los precios: gana poder adquisitivo. Lo está haciendo bien; mantenga el ritmo.")}
      ${fila("estable", `de 0 % a ${ipcTxt}`, "Crece, pero menos que los precios: en términos reales se mantiene o pierde algo. Conviene aumentar el ahorro o reducir gastos.")}
      ${fila("baja", "menos de 0 %", "Su patrimonio disminuye: gasta más de lo que ingresa o sus inversiones pierden valor. Hay que corregirlo.")}</tbody></table></div>
    <details class="mt"><summary>Previsión mes a mes</summary><div class="tbl"><table><thead><tr><th>Mes</th><th class="num">Tendencia</th><th class="num">Rango bajo</th><th class="num">Rango alto</th><th class="num">Según el ahorro medio</th></tr></thead><tbody>
      ${T.fut.map((f) => `<tr><td>${f.et}</td><td class="num">${e0(f.tend)}</td><td class="num">${e0(f.bajo)}</td><td class="num">${e0(f.alto)}</td><td class="num">${e0(f.flujo)}</td></tr>`).join("")}</tbody></table></div></details>
    <p class="hint" id="tend-ipc">IPC de comparación: ${esc(fuenteIpc)} (el del año en curso, también si arriba elige otro año para los indicadores).</p>
    <p class="hint">Método. <b>Tendencia</b>: recta de mínimos cuadrados sobre el patrimonio al cierre de cada uno de los últimos ${T.pts.length - 1} meses completos y el de hoy; la <b>previsión</b> parte del patrimonio real de hoy y avanza 12 meses con la pendiente de esa recta; recoge todo lo que mueve el patrimonio (ahorro, revalorización de inversiones, compras extraordinarias). El <b>rango</b> es el intervalo de predicción del 80 % de esa regresión: con los datos actuales, el patrimonio estará dentro de él 8 de cada 10 veces si se mantiene el comportamiento reciente. <b>Según el ahorro medio</b>: patrimonio de hoy más la media mensual de ingresos menos gastos de los últimos ${T.meses} meses completos (sin traspasos entre cuentas ni operaciones de inversión) y sin revalorización. <b>Índice</b> = 12 × aumento mensual de la tendencia ÷ patrimonio de hoy; se compara con el IPC indicado arriba (${ipcTxt}). Es una extrapolación del pasado reciente, no una garantía: un gasto o ingreso extraordinario cambia la recta, y la fiabilidad baja cuando el R² es inferior a 0,5 o hay menos de 6 meses. No depende del año elegido arriba: siempre mira los últimos 12 meses.</p>`);
}
