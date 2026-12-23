import { $, esc, eur, seur, pct, pc, fdate, MESES } from "../util.js";
import { conNumeros, ocultarNumeros } from "../importacion.js";
import { avisosCard } from "./avisos.js";
import { S, ctx } from "../ctx.js";
import { cerrables } from "../archivo.js";
import { card, kpi, sgn, OK, RED, mountTable, yearOpts, MES3, bar, testigo, toast } from "../ui.js";
import { combo, donut } from "../charts.js";
import { computeKpis } from "../kpis.js";
import { indicadoresDe, pedirAño, datosDe } from "../ipc.js";
import { economicReport } from "../report.js";
import { modal, closeModal, cabecera } from "../ui.js";

// Indicadores de un año con el IPC de ese año y provincia (js/ipc.js) si ya está descargado; lo que falte se pide en segundo plano
// y, al llegar, se vuelve a pintar la pantalla con el dato nuevo
export function kpisFor(y, inicio = false) { const { P, ipc } = indicadoresDe(S, y), k = `${y}|${P.ipc}`;
  // S-8: desde Inicio solo se consulta el INE si no hay caché de la provincia o tiene más de 15 días (las pantallas del IPC
  // consultan al entrar); al terminar se repinta solo si el usuario sigue en la misma pantalla (Q-01)
  if (!ipc) { const prov = S.cat.ajustes.indicadores?.ipcProvincia || "Nacional", d = datosDe(prov), fresca = inicio && d?.consultado && Date.now() - Date.parse(d.consultado) < 15 * 864e5;
    if (!fresca) { const vigente = testigo(); pedirAño(prov, y, () => { S.kpiCache.clear(); if (vigente()) ctx.render(); }); } }
  if (!S.kpiCache.has(k)) S.kpiCache.set(k, computeKpis(S.E, y, P)); return S.kpiCache.get(k); }
let Y = new Date().getFullYear(), Y0 = Y, completoAbierto = false;   // Y0: año en curso cuando se fijó Y (para seguir al año nuevo si no se ha cambiado)
export function renderHome(view) {
  { const a = new Date().getFullYear(); if (a !== Y0) { if (Y === Y0) Y = a; Y0 = a; } }
  const E = S.E, now = new Date(), Ys = E.year(Y), cm = now.getMonth(), M = E.month(now.getFullYear(), cm);
  const K = kpisFor(Y, true), B = E.budget();
  const years = [...new Set(E.L.map((x) => x.y))];
  const mt = Ys.months.filter((m) => !m.fut), maxAho = Math.max(1, ...mt.map((m) => Math.abs(m.aho)));
  // Inicio › Resumen: a la vista lo esencial (avisos, ingresos, gastos, ahorro, patrimonio, el mes y dos gráficas);
  // el resto del año, en el plegable «Resumen completo del año» (se recuerda abierto o cerrado mientras dure la sesión)
  view.innerHTML = `
  ${cabecera("Resumen general", `<div class="btns" style="margin:0"><label class="sel">Año <select id="h-y">${yearOpts(years, Y)}</select></label><button class="pri" id="h-pdf">Informe PDF</button></div>`)}
  ${!S.demo ? cerrables(S.recs).map((y) => `<div class="banner">El ejercicio ${y} está listo para cerrarse: sus paquetes bimestrales se fundirán en un único archivo anual y se anotarán los saldos a 31/12/${y}. No se borra ningún dato. <button class="pri" data-cierre="${y}" style="margin-left:8px">Cerrar el ejercicio ${y}</button></div>`).join("") : ""}
  ${S.demo ? `<div class="banner">Modo demostración: los datos son ficticios y no se guardan en OneDrive.</div>` : ""}
  ${conNumeros() ? `<div class="banner warn" id="h-num">Hay números de cuenta o de tarjeta escritos en <b>${conNumeros()}</b> ${conNumeros() === 1 ? "registro" : "registros"} (títulos, notas o diario). La aplicación ya no los guarda; en los informes y en el diario salen ocultos. <button class="mini" id="h-ocultar">Ocultar números de cuenta</button></div>` : ""}
  ${E.L.some((x) => x.control === "Concepto no registrado") ? `<div class="banner warn">Hay movimientos con un concepto que no existe en la base de datos y no suman en ningún saldo. Revíselos en Movimientos › Registro.</div>` : ""}
  <div id="h-av"></div>
  <div class="grid kpis k4">
    ${kpi("Ingresos del año", eur(Ys.ing), `Media mensual ${eur(Ys.mesesTrans ? Ys.ing / Ys.mesesTrans : 0)}`, OK)}
    ${kpi("Gastos del año", eur(Ys.gas), `Media mensual ${eur(Ys.mesesTrans ? Ys.gas / Ys.mesesTrans : 0)}`, RED, "#D92D20")}
    ${kpi("Ahorro neto", seur(Ys.aho), Ys.tasa != null ? "Tasa de ahorro " + pc(Ys.tasa) : "", sgn(Ys.aho), "#73948E")}
    ${(() => { const n = E.cuentas.filter((c) => c.estado === "Activa").length, fut = E.cuentas.reduce((t, c) => t + (c.futuro || 0), 0);
      return kpi("Patrimonio actual", eur(E.patrimonio), `${n} cuenta${n === 1 ? "" : "s"} activa${n === 1 ? "" : "s"}${Math.abs(fut) > 0.004 ? ` · ${seur(fut)} anotados con fecha futura, no incluidos` : ""}`, "", "#003C32"); })()}
  </div>
  <h2 class="sec">Resumen de ${MESES[cm].toLowerCase()} ${now.getFullYear()}</h2>
  <div class="grid kpis k5">
    ${kpi("Ingresos", eur(M.ing), "", OK)}${kpi("Gastos", eur(M.gas), "", RED, "#D92D20")}${kpi("Ahorro neto del mes", seur(M.aho), M.ing > 0 ? "Tasa " + pc(M.aho / M.ing) : "", sgn(M.aho), "#73948E")}
    ${kpi("Día con más gasto", M.dGas ? fdate(M.dGas.fecha) : "—", M.dGas ? eur(M.dGas.v) : "")}${kpi("Día con más operaciones", M.dOps ? fdate(M.dOps.fecha) : "—", M.dOps ? `${M.dOps.v} ${M.dOps.v === 1 ? "operación" : "operaciones"}` : "")}
  </div>
  <h2 class="sec">Evolución · ${Y}</h2>
  <div class="grid two">
    ${card("Ingresos, gastos y ahorro acumulado", combo({ labels: MES3, bars: [{ name: "Ingresos", color: "#73948E", values: Ys.months.map((m) => (m.fut ? null : m.ing)) }, { name: "Gastos", color: "#003C32", values: Ys.months.map((m) => (m.fut ? null : m.gas)) }], lines: [{ name: "Ahorro acumulado", color: "#FF6A13", values: Ys.months.map((m) => (m.fut ? null : m.acum)) }] }))}
    ${card("Evolución mensual del patrimonio", combo({ labels: MES3, lines: [{ name: "Patrimonio a fin de mes", color: "#003C32", values: Ys.months.map((m) => m.pfin) }] }))}
  </div>
  <details class="mt card h-full" id="h-full"${completoAbierto ? " open" : ""}><summary><span class="hf-t">Resumen completo del año ${Y}</span><small class="hf-d">Más indicadores, mes a mes, repartos, saldos por cuenta y conceptos con más gasto</small></summary>
  <div class="grid kpis k4">
    ${kpi("Variación del patrimonio", seur(Ys.varia), Ys.pini ? pct(Ys.varia / Ys.pini, 1) + " desde el 31/12/" + (Y - 1) : "", sgn(Ys.varia), "#003C32")}
    ${kpi("Índice de salud financiera", K.salud == null ? "—" : Math.round(K.salud * 100) + " %", `${K.ok} óptimos · ${K.vig} vigilar · ${K.cri} críticos`, K.salud == null ? "" : K.salud >= 0.75 ? OK : K.salud >= 0.5 ? "#B24A0D" : RED, "#003C32")}
    ${kpi("Operaciones realizadas", Ys.n.toLocaleString("es-ES"), `En ${Y}`)}
    ${kpi("Mes con más gasto", Ys.mmax ? MESES[Ys.mmax.m] : "—", Ys.mmax ? eur(Ys.mmax.gas) : "", "", "#D92D20")}
    ${kpi("Día con más gasto", Ys.dmax ? fdate(Ys.dmax.fecha) : "—", Ys.dmax ? eur(Ys.dmax.v) : "", "", "#D92D20")}
    ${kpi("Cuentas activas", E.cuentas.filter((c) => c.estado === "Activa").length, `${E.cuentas.filter((c) => c.estado === "Suspendida").length} suspendidas · ${E.cuentas.filter((c) => c.estado === "Baja").length} de baja`)}
    ${kpi("Suscripciones activas", E.subsActivas.length, `${eur(E.subsMes)} al mes · ${eur(E.subsAno)} al año`)}
    ${kpi(`Presupuesto ${esc(B.para)}`, eur(B.total), `Incluye margen de ${pc(B.margen, 0)}`, "", "#FF6A13")}
  </div>
  <h2 class="sec">Resumen mes a mes · ${Y}</h2>
  ${card("", `<div id="h-mm"></div>`)}
  <h2 class="sec">Reparto · ${Y}</h2>
  <div class="grid three">
    ${card("Gastos por categoría", donut(Ys.gasCat.map((x) => ({ k: x.k, v: x.v })), { center: "Gastos" }))}
    ${card("Ingresos por categoría", donut(Ys.ingCat.map((x) => ({ k: x.k, v: x.v })), { center: "Ingresos" }))}
    ${card("Regla 50/30/20 (sobre ingresos)", donut([{ k: "Necesidades (objetivo 50 %)", v: Ys.nec, color: "#003C32" }, { k: "Deseos (objetivo 30 %)", v: Ys.des, color: "#FF6A13" }, { k: "Ahorro (objetivo 20 %)", v: Math.max(0, Ys.aho), color: "#73948E" }, { k: "Gasto sin clasificar", v: Ys.sinBloque, color: "#D9DDE1" }], { center: "Ingresos", key: "50-30-20" }))}
  </div>
  <div class="grid two">
    ${card("Saldos por cuenta", `<div id="h-cu"></div>`)}
    ${card(`Top 8 conceptos de gasto · ${Y}`, `<div id="h-top"></div>`)}
  </div></details>`;
  $("#h-full").addEventListener("toggle", (e) => { completoAbierto = e.currentTarget.open; });
  try { avisosCard($("#h-av")); } catch (e) { console.error(e); }
  $("#h-y").onchange = (e) => { Y = +e.target.value; Y0 = new Date().getFullYear(); renderHome(view); };
  view.querySelectorAll("[data-cierre]").forEach((b) => (b.onclick = () => ctx.cerrarEjercicio(Number(b.dataset.cierre))));
  if ($("#h-ocultar")) $("#h-ocultar").onclick = async (e) => { const n = conNumeros(); if (!confirm(`Se sustituirán por «[cuenta]» los números de cuenta y de tarjeta de ${n} ${n === 1 ? "registro" : "registros"}. No cambian importes, fechas ni saldos, y no se puede deshacer. ¿Continuar?`)) return;
    e.target.disabled = true; try { const k = await ocultarNumeros(); toast(`Números de cuenta ocultados en ${k} ${k === 1 ? "registro" : "registros"}`); } catch (x) { if (!x?.avisado) toast(x.message); } };
  $("#h-pdf").onclick = () => modal("Informe económico en PDF", `<form id="ef" class="grid2"><label class="f"><span>Año</span><select name="y">${yearOpts(years, Y)}</select></label>
    <div class="full"><label class="chk"><input type="checkbox" name="reg" checked> Incluir el registro completo (todos los movimientos, por mes y por día)</label></div></form>
    <p class="hint">Incluye resumen general, evolución mensual comentada, reparto por categorías y regla 50/30/20, categorías, cuentas, patrimonio, inversión y salud financiera, y «Vivienda: ahorro necesario» si ha guardado un precio en Planificar › Vivienda › «Comprar una vivienda: ¿cuánto necesito ahorrar?» (desglose del ahorro necesario, cuánto le falta y cuándo lo tendría). Se abrirá una ventana: elija «Guardar como PDF».</p>
    <div class="btns"><button class="pri" id="e-go">Generar informe</button><button id="e-mail">✉ Enviar a mi correo</button><button id="e-x">Cancelar</button></div>
    <p class="hint">«Enviar a mi correo» lo manda, como archivo adjunto, a la dirección de la cuenta de Microsoft con la que ha iniciado sesión.</p>`, { onMount: (d) => { d.querySelector("#e-x").onclick = closeModal;
      d.querySelector("#e-mail").onclick = () => { const f = d.querySelector("#ef").elements; closeModal(); ctx.enviarCorreo({ tipo: "economico", params: { y: +f.y.value, registro: f.reg.checked } }); };
      d.querySelector("#e-go").onclick = () => { const f = d.querySelector("#ef").elements; closeModal(); economicReport({ y: +f.y.value, registro: f.reg.checked }); }; } });
  let acc = 0;
  mountTable($("#h-mm"), { rows: Ys.months.map((m) => ({ ...m, mes: MESES[m.m] })), rowClass: (r) => (r.fut ? "fut" : ""),
    cols: [{ k: "mes", t: "Mes", nos: 1 }, { k: "ing", t: "Ingresos", a: "r", f: (v, r) => (r.fut ? "" : eur(v)) }, { k: "gas", t: "Gastos", a: "r", f: (v, r) => (r.fut ? "" : eur(v)) },
      { k: "aho", t: "Ahorro neto", a: "r", f: (v, r) => (r.fut ? "" : `<b style="color:${sgn(v)}">${seur(v)}</b>`) }, { k: "tasa", t: "Tasa de ahorro", a: "r", f: (v, r) => (r.fut ? "" : pc(v)) },
      { k: "acum", t: "Ahorro acumulado", a: "r", f: (v, r) => (r.fut ? "" : seur(v)) }, { k: "pfin", t: "Patrimonio fin de mes", a: "r", f: (v, r) => (r.fut ? "" : eur(v)) },
      { k: "n", t: "Operaciones", a: "r", f: (v, r) => (r.fut ? "" : v) }, { k: "vis", t: "Ahorro visual", nos: 1, w: 120, f: (v, r) => (r.fut ? "" : bar(r.aho, maxAho)) }],
    foot: (c) => ({ mes: "<b>Total</b>", ing: `<b>${eur(Ys.ing)}</b>`, gas: `<b>${eur(Ys.gas)}</b>`, aho: `<b>${seur(Ys.aho)}</b>`, tasa: `<b>${pc(Ys.tasa)}</b>`, pfin: `<b>${eur(Ys.pfin)}</b>`, n: `<b>${Ys.n}</b>` }[c.k]) });
  mountTable($("#h-cu"), { rows: Ys.cuentas, sort: { k: "fin", d: -1 },
    cols: [{ k: "nombre", t: "Cuenta", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.tipo || "")}</small>` }, { k: "estado", t: "Estado", f: (v) => esc(v) },
      { k: "ini", t: `Saldo 01/01`, a: "r", f: eur }, { k: "fin", t: "Saldo actual", a: "r", f: eur }, { k: "varia", t: "Variación", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }],
    foot: (c) => ({ nombre: "<b>Total</b>", ini: `<b>${eur(Ys.pini)}</b>`, fin: `<b>${eur(Ys.pfin)}</b>`, varia: `<b>${seur(Ys.varia)}</b>` }[c.k]) });
  mountTable($("#h-top"), { rows: Ys.topConc, empty: "Sin gastos en el año.",
    cols: [{ k: "k", t: "Concepto", f: (v) => `<b>${esc(v)}</b>` }, { k: "v", t: "Gasto del año", a: "r", f: eur }, { k: "pct", t: "% del gasto", a: "r", f: (v) => pc(v) }, { k: "media", t: "Media mensual", a: "r", f: eur }] });
}
