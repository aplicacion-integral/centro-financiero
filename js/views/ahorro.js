// Plan de ahorro: repartos desde la cuenta principal, gastos de la cuenta de gastos y simulación del patrimonio.
// Los objetivos y la transferencia se recalculan al instante mientras se escribe; se guardan con «Guardar escenario».
import { $, esc, num } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, toast, OK, RED, cabecera as cabPag } from "../ui.js";
import { combo } from "../charts.js";
import { PLAN_DEF, sugerirCuentas, ventanas, repartos, consumoCuenta, simular } from "../plan.js";

const e2 = (x) => (x == null || !isFinite(x) ? "—" : (x < -0.004 ? "−" : "") + Math.abs(x).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" }) + " €");
const e0 = (x) => (x == null || !isFinite(x) ? "—" : (x < -0.4 ? "−" : "") + Math.round(Math.abs(x)).toLocaleString("es-ES", { useGrouping: "always" }) + " €");
const sg = (x) => (x > 0.004 ? "+" : "") + e2(x);
const vIn = (x) => (x == null ? "" : String(Math.round(x * 100) / 100).replace(".", ","));
const fd = (f) => f.slice(8, 10) + "/" + f.slice(5, 7) + "/" + f.slice(2, 4);

function cfg() {
  const { id, tipo, creado, mod, dev, clave, anulado, ...g } = S.cat.ajustes.planAhorro || {};
  const c = { ...PLAN_DEF, ...g };
  if (!(Number.isFinite(c.horizonte) && c.horizonte >= 1)) c.horizonte = PLAN_DEF.horizonte;   // nunca un texto ni un cero
  c.principal ||= g.origen || ""; c.gastos ||= g.destino || "";   // nombres de la versión anterior
  if (!c.principal || !c.gastos) { const s = sugerirCuentas(S.E); c.principal ||= s.principal; c.gastos ||= s.gastos; c.sugeridas = true; }
  return c;
}
async function guardar(c) {
  const y = scrollY; const { sugeridas, origen, destino, margenIni, margenMin, paso, reto, inicio, redondeo, diasArrastre, meses, ...limpio } = c;
  await ctx.saveAjuste("planAhorro", limpio); requestAnimationFrame(() => scrollTo(0, y));
}

let EST = null;   // estado en pantalla (objetivos y transferencia que se están probando)

export function renderAhorro(view) {
  const c = cfg(), E = S.E;
  const ctas = E.cuentas.filter((k) => k.estado !== "Baja").map((k) => k.nombre), ordinarias = E.cuentas.filter((k) => k.estado !== "Baja" && (k.tipoCuenta || "Ordinaria") !== "Corretaje").map((k) => k.nombre);
  const V = ventanas(E, [c.principal, c.gastos].filter(Boolean));
  const R = repartos(E, c.principal, V, c), fG = R.find((r) => r.clase === "traspaso" && r.destino === c.gastos);
  const C = consumoCuenta(E, c.gastos, c.principal, V, c.dim);
  const objs = c.objetivos?.[c.dim] || {};
  EST = { c, V, R, fG, C, base: c.base || "media", objetivos: Object.fromEntries((C?.filas || []).map((f) => [f.nombre, objs[f.nombre] ?? valorBase(f, c.base || "media")])),
    transferencia: c.transferencia ?? fG?.programado ?? fG?.real ?? C?.recibidoMes ?? 0 };

  const cabecera = `<form id="pa-f" class="grid2">
      <label class="f"><span>Cuenta principal (donde se cobra la nómina)</span><select name="principal">${opt(["", ...ctas], c.principal)}</select></label>
      <label class="f"><span>Cuenta de gastos (la transferencia que quiere reducir)</span><select name="gastos">${opt(["", ...ordinarias], c.gastos)}</select></label>
      <label class="f"><span>Desglosar los gastos por</span><select name="dim">${opt([["concepto", "Concepto"], ["categoria", "Categoría"]], c.dim)}</select></label>
      <label class="f"><span>Simular a</span><select name="horizonte">${opt([[2, "2 meses"], [6, "6 meses"], [12, "12 meses"]], c.horizonte)}</select></label>
    </form>${c.sugeridas ? `<p class="hint">Cuentas propuestas por la aplicación: la que más ingresos recibe y la cuenta ordinaria que más transferencias recibe de ella. Compruébelas.</p>` : ""}`;
  if (!c.principal || !c.gastos || c.principal === c.gastos || !V.length) {
    view.innerHTML = `${cabPag("Plan de ahorro")}${card('<span class="paso">Paso 1</span> Cuentas', cabecera)}<div class="banner">${!V.length ? "No hay movimientos suficientes en estas cuentas." : "Elija la cuenta principal y la cuenta de gastos (deben ser distintas)."}</div>`;
    return bindCab(view, c);
  }
  const periodo = `${V.length} mes${V.length > 1 ? "es" : ""} (${fd(V[0].desde)} – ${fd(V[V.length - 1].hasta)})`;

  // ---- 2 · repartos
  const totProg = R.reduce((s, r) => s + (r.programado || 0), 0), totReal = R.reduce((s, r) => s + (r.real || 0), 0);
  const filaR = (r) => { const dif = r.real != null && r.programado != null ? r2(r.real - r.programado) : null, esG = r === fG;
    return `<tr${esG ? ' class="hlrow"' : ""}><td><b>${esc(r.destino)}</b>${esG ? ` ${chip("Cuenta de gastos", "w")}` : ""}<br><small>${esc(r.clase === "gasto" ? "Gasto fijo desde la principal" : r.manual ? "Añadido a mano" : "Traspaso · " + r.tipoCuenta)}</small></td>
      <td class="num"><input class="pa-ov" data-k="${esc(r.key)}" inputmode="decimal" value="${vIn(r.programado)}" placeholder="${r.detectado == null ? "irregular" : vIn(r.detectado)}" style="width:7.5em;text-align:right"></td>
      <td class="num">${r.real == null ? "—" : e2(r.real)}</td>
      <td class="num" style="color:${dif > 0.5 ? RED : "inherit"}">${dif == null ? "—" : sg(dif)}</td>
      <td class="num">${r.nApoyos ? `${r.nApoyos} en ${r.mesesApoyo} mes${r.mesesApoyo > 1 ? "es" : ""}` : r.clase === "traspaso" && r.detectado == null ? "importes variables" : "—"}</td>
      <td>${r.manual ? `<button type="button" class="mini pa-delm" data-d="${esc(r.destino)}">Quitar</button>` : ""}</td></tr>`; };
  const alerta = fG && fG.programado != null && fG.real > fG.programado * 1.02
    ? `<div class="reco bad"><div><b>Tiene programados ${e2(fG.programado)} al mes a «${esc(c.gastos)}», pero en realidad le pasa de media ${e2(fG.real)}: ${e2(fG.real - fG.programado)} más cada mes.</b> Son ${fG.nApoyos} transferencias de apoyo en ${fG.mesesApoyo} de los ${V.length} meses.
        <details class="mt"><summary>Ver las transferencias de apoyo</summary><ul>${fG.detalle.filter((d) => d.apoyo).map((d) => `<li>${fd(d.fecha)} · ${e2(d.imp)}</li>`).join("")}</ul></details></div></div>`
    : fG && fG.programado == null ? `<div class="reco warn"><div>No se ha encontrado un importe fijo en las transferencias a «${esc(c.gastos)}». Escriba en «Programado» el importe que tiene programado para comparar.</div></div>`
    : fG ? `<div class="reco"><div>Las transferencias a «${esc(c.gastos)}» se ajustan a lo programado (${e2(fG.programado)} al mes).</div></div>` : `<div class="reco warn"><div>No hay transferencias desde «${esc(c.principal)}» a «${esc(c.gastos)}» en el periodo.</div></div>`;

  // ---- 3 · gastos de la cuenta de gastos
  const bc = (k) => (EST.base === k ? ' class="num pa-base"' : ' class="num"');
  const filaG = (f) => `<tr data-n="${esc(f.nombre)}"><td>${f.otros ? `<i>${esc(f.nombre)}</i><br><small>Traspasos a otras cuentas, retiradas, devoluciones, bizums recibidos…</small>` : esc(f.nombre)}</td>
      <td class="num">${f.meses == null ? "—" : `${f.meses} de ${V.length}`}</td><td${bc("media")}>${e2(f.media)}</td><td${bc("ultimo")}>${e2(f.ultimo)}</td><td class="num">${e2(f.total)}</td>
      <td${bc("mediaTodas")}>${f.mediaTodas == null ? "—" : e2(f.mediaTodas)}</td><td${bc("ultimoTodas")}>${f.ultimoTodas == null ? "—" : e2(f.ultimoTodas)}</td>
      <td class="num"><input class="pa-obj" data-n="${esc(f.nombre)}" inputmode="decimal" value="${vIn(EST.objetivos[f.nombre])}" style="width:7.5em;text-align:right"></td>
      <td class="num pa-ah"></td></tr>`;

  view.innerHTML = `${cabPag("Plan de ahorro")}
  <div class="banner">Objetivo: reducir poco a poco lo que pasa cada mes de «${esc(c.principal)}» a «${esc(c.gastos)}», recortando los gastos que se pagan desde esa cuenta. Análisis de los últimos ${periodo}.</div>
  ${card('<span class="paso">Paso 1</span> Cuentas', cabecera)}
  ${card(`<span class="paso">Paso 2</span> Repartos mensuales desde «${esc(c.principal)}»`, `<div class="tbl"><table><thead><tr><th>Destino</th><th class="num">Programado al mes</th><th class="num">Real medio al mes</th><th class="num">Diferencia</th><th class="num">Transferencias de apoyo</th><th></th></tr></thead>
      <tbody>${R.map(filaR).join("")}</tbody><tfoot><tr><td><b>Total repartido</b></td><td class="num"><b>${e2(totProg)}</b></td><td class="num"><b>${e2(totReal)}</b></td><td class="num">${sg(totReal - totProg)}</td><td colspan="2"></td></tr></tfoot></table></div>
    ${alerta}
    <form id="pa-man" class="filters pa-bar" style="margin-top:10px"><label class="sel">Añadir reparto a mano <input name="destino" placeholder="Destino o concepto" style="width:13em"></label><label class="sel">Importe al mes (€) <input name="importe" inputmode="decimal" style="width:7em"></label><button class="mini">Añadir</button></form>
    <p class="hint">Se detectan solos los traspasos desde «${esc(c.principal)}» a cada cuenta y los gastos que se repiten cada mes desde ella. «Programado» es el importe que se repite (±2 %) en al menos la mitad de los meses; puede corregirlo escribiendo otro. Lo transferido de más en un mes cuenta como apoyo. «Real medio» = todo lo transferido ÷ ${V.length} meses.</p>`)}
  ${card(`<span class="paso">Paso 3</span> Gastos de «${esc(c.gastos)}»`, C ? `<div class="filters pa-bar"><label class="sel">Base del objetivo <select id="pa-base">${opt([["media", "Media mensual de esta cuenta"], ["ultimo", `Último mes de esta cuenta (${C.ultimoEt})`], ["mediaTodas", "Media mensual de todas las cuentas"], ["ultimoTodas", `Último mes de todas las cuentas (${C.ultimoEt})`]], EST.base)}</select></label>
      <label class="sel">Recortar sobre la base (%) <input id="pa-pct" inputmode="decimal" value="10" style="width:5em"></label><button type="button" class="mini" id="pa-apl">Aplicar</button><button type="button" class="mini" id="pa-rst">Igualar a la base</button></div>
    <div class="tbl"><table id="pa-gt"><thead><tr><th rowspan="2">${c.dim === "concepto" ? "Concepto" : "Categoría"}</th><th colspan="4" class="num pa-th">«${esc(c.gastos)}»</th><th colspan="2" class="num pa-th">Todas las cuentas</th><th rowspan="2" class="num">Objetivo mensual</th><th rowspan="2" class="num">Ahorro al mes<br><small>frente a la media</small></th></tr>
      <tr><th class="num">Meses con gasto</th><th class="num">Media mensual</th><th class="num">Último mes<br><small>${C.ultimoEt}</small></th><th class="num">Total del periodo</th><th class="num">Media mensual</th><th class="num">Último mes<br><small>${C.ultimoEt}</small></th></tr></thead>
      <tbody>${C.filas.map(filaG).join("")}</tbody><tfoot><tr><td><b>Total</b><br><small>de las partidas de la tabla</small></td><td></td><td class="num"><b>${e2(C.consumoMes)}</b></td><td class="num"><b>${e2(C.consumoUltimo)}</b></td><td class="num"><b>${e2(C.consumoTotal)}</b></td><td class="num"><b>${e2(C.filas.reduce((a, f) => a + (f.mediaTodas || 0), 0))}</b><br><small>de ${e2(C.gastosTodasMes)} de gasto total</small></td><td class="num"><b>${e2(C.filas.reduce((a, f) => a + (f.ultimoTodas || 0), 0))}</b><br><small>de ${e2(C.gastosTodasUltimo)}</small></td><td class="num"><b id="pa-tobj"></b></td><td class="num"><b id="pa-tah"></b></td></tr></tfoot></table></div>
    <p class="hint">Escriba en «Objetivo mensual» lo que quiere gastar en cada partida, o elija una base (media o último mes, de esta cuenta o de todas) y aplíquele un recorte: la simulación se recalcula al instante. «Último mes» es el último mes completo (${C.ultimoEt}). Las columnas de todas las cuentas suman los gastos de esa partida pagados desde cualquier cuenta; si las usa como base, el objetivo incluirá también lo que hoy paga desde otras cuentas. Consumo = todo lo que sale de la cuenta menos lo que entra en ella que no venga de «${esc(c.principal)}». De media ha recibido ${e2(C.recibidoMes)} al mes desde la cuenta principal.</p>` : "")}
  ${card('<span class="paso">Paso 4</span> Simulación', `<div class="filters pa-bar"><label class="sel">Transferir cada mes a «${esc(c.gastos)}» (€) <input id="pa-tr" inputmode="decimal" value="${vIn(EST.transferencia)}" style="width:8em"></label>
      <button type="button" class="mini" id="pa-ajt">Ajustar a los gastos objetivo</button><button type="button" class="pri" id="pa-save">Guardar escenario</button></div><div id="pa-sim"></div>`)}`;
  bindCab(view, c); bindResto(view, c); refrescar(view);
}
const r2 = (x) => Math.round(x * 100) / 100;
const chip = (t, k) => `<span class="chip ${k}">${t}</span>`;

// Recalcula totales y simulación con los objetivos y la transferencia que hay en pantalla (sin guardar)
function refrescar(view) {
  const { c, V, fG, C } = EST; if (!C) return;
  let tObj = 0;
  view.querySelectorAll("#pa-gt tbody tr").forEach((tr) => { const n = tr.dataset.n, f = C.filas.find((x) => x.nombre === n), o = EST.objetivos[n] ?? f.media; tObj += o;
    const a = f.media - o, td = tr.querySelector(".pa-ah"); td.textContent = sg(a); td.style.color = a > 0.004 ? OK : a < -0.004 ? RED : "inherit"; });
  tObj = r2(tObj); $("#pa-tobj", view).textContent = e2(tObj); const tA = r2(C.consumoMes - tObj); $("#pa-tah", view).textContent = sg(tA); $("#pa-tah", view).style.color = tA > 0 ? OK : tA < 0 ? RED : "inherit";
  const transfActual = fG?.real ?? C.recibidoMes, tr = EST.transferencia;
  const Sm = simular(S.E, { V, h: c.horizonte, consumoActual: C.consumoMes, consumoObjetivo: tObj, transfActual, transfNueva: tr, saldoGastos: C.saldo });
  const fin = Sm.filas[Sm.filas.length - 1];
  const aviso = Sm.deficit > 0.004
    ? `<div class="reco bad"><div><b>Con ${e2(tr)} al mes no llega:</b> los gastos objetivo son ${e2(tObj)}, así que la cuenta de gastos pierde ${e2(Sm.deficit)} cada mes. ${Sm.mesesHastaCero != null && Sm.mesesHastaCero < c.horizonte ? `Con su saldo actual (${e2(C.saldo)}) aguantaría unos ${Sm.mesesHastaCero} mes${Sm.mesesHastaCero === 1 ? "" : "es"}; después harían falta transferencias de apoyo.` : `Su saldo actual (${e2(C.saldo)}) lo cubre durante ${esc(c.horizonte)} meses, pero no indefinidamente.`} Para no necesitar apoyos, recorte ${e2(Sm.deficit)} más al mes o suba la transferencia a ${e2(tObj)}.</div></div>`
    : tr - tObj > 5 ? `<div class="reco warn"><div>Con ${e2(tr)} al mes y unos gastos de ${e2(tObj)}, sobran ${e2(tr - tObj)} cada mes en la cuenta de gastos: puede bajar la transferencia hasta ${e2(tObj)}.</div></div>`
    : `<div class="reco"><div><b>La transferencia cubre justo los gastos objetivo.</b></div></div>`;
  const ch = combo({ key: "plan-sim", height: 240, sinCero: true, labels: Sm.filas.map((f) => f.et), lines: [
    { name: "Patrimonio como ahora", color: "#9A9FA5", dash: true, values: Sm.filas.map((f) => f.base) },
    { name: "Patrimonio con los recortes", color: "#003C32", values: Sm.filas.map((f) => f.escenario) }] });
  const ch2 = combo({ key: "plan-cuentas", height: 200, labels: Sm.filas.map((f) => f.et), bars: [{ name: `Saldo de «${c.gastos}»`, color: "#FF6A13", values: Sm.filas.map((f) => f.saldoGastos) }],
    lines: [{ name: `Se queda en «${c.principal}» (acumulado)`, color: "#003C32", values: Sm.filas.map((f) => f.quedaPrincipal) }] });
  $("#pa-sim", view).innerHTML = `<div class="grid kpis k4">
      ${kpi("Transferencia real ahora", e2(transfActual) + "/mes", fG?.programado != null ? `Programada: ${e2(fG.programado)}` : "Media de los últimos meses")}
      ${kpi("Nueva transferencia", e2(tr) + "/mes", `${sg(tr - transfActual)} al mes respecto a lo real`, "", "#FF6A13")}
      ${kpi("Gastos objetivo", e2(tObj) + "/mes", `Ahora ${e2(C.consumoMes)} · recorte ${sg(Sm.recorte)}`, Sm.recorte > 0 ? OK : Sm.recorte < 0 ? RED : "")}
      ${kpi("Ahorro medio al mes", e2(Sm.ahorro), "Ingresos − gastos de los últimos meses")}
      ${kpi("Patrimonio hoy", e0(Sm.P0))}
      ${kpi(`En ${esc(c.horizonte)} meses, como ahora`, e0(fin.base), `${sg(Sm.ahorro * c.horizonte)}`)}
      ${kpi(`En ${esc(c.horizonte)} meses, con los recortes`, e0(fin.escenario), `${sg((Sm.ahorro + Sm.recorte) * c.horizonte)}`, "", "#003C32")}
      ${kpi("Diferencia a favor", e0(Sm.ganancia), `${e2(Sm.recorte)} al mes × ${esc(c.horizonte)} meses`, Sm.ganancia > 0 ? OK : Sm.ganancia < 0 ? RED : "")}</div>
    ${aviso}${ch}${ch2}
    <details class="mt"><summary>Mes a mes</summary><div class="tbl"><table><thead><tr><th>Mes</th><th class="num">Patrimonio como ahora</th><th class="num">Con los recortes</th><th class="num">Saldo de «${esc(c.gastos)}»</th><th class="num">Se queda en «${esc(c.principal)}»</th></tr></thead><tbody>
      ${Sm.filas.map((f) => `<tr><td>${f.et}</td><td class="num">${e0(f.base)}</td><td class="num"><b>${e0(f.escenario)}</b></td><td class="num" style="color:${f.saldoGastos < 0 ? RED : "inherit"}">${e2(f.saldoGastos)}</td><td class="num">${sg(f.quedaPrincipal)}</td></tr>`).join("")}</tbody></table></div></details>
    <p class="hint">Cómo se calcula: el patrimonio parte del de hoy y suma cada mes su ahorro medio (ingresos − gastos de los últimos ${V.length} meses, sin traspasos entre sus cuentas ni revalorización de inversiones). Con los recortes, el ahorro aumenta lo que bajan los gastos de «${esc(c.gastos)}». Pasar menos dinero a esa cuenta no cambia por sí solo el patrimonio (el dinero se queda en «${esc(c.principal)}»): lo que lo hace crecer es gastar menos. Por eso la transferencia debe acompañar a los gastos objetivo; si es menor, la cuenta de gastos se irá vaciando y acabarán haciendo falta apoyos.</p>`;
}

function bindCab(view, c) {
  $("#pa-f", view)?.addEventListener("change", (ev) => { const f = ev.currentTarget, n = { ...c, principal: f.elements.principal.value, gastos: f.elements.gastos.value, dim: f.elements.dim.value, horizonte: +f.elements.horizonte.value };
    if (n.gastos !== c.gastos || n.principal !== c.principal) n.transferencia = null;
    if (ev.target.name === "horizonte" && EST?.C) { EST.c.horizonte = n.horizonte; refrescar(view); guardar({ ...n, base: EST.base, objetivos: objetivosGuardar(c), transferencia: EST.transferencia }); return; }
    guardar(n); });
}
const objetivosGuardar = (c) => ({ ...(c.objetivos || {}), [c.dim]: { ...EST.objetivos } });
const valorBase = (f, base) => f[base] ?? f.media;   // «Otros movimientos netos» no tiene columnas de todas las cuentas
function bindResto(view, c) {
  view.querySelectorAll(".pa-obj").forEach((i) => i.addEventListener("input", () => { const v = num(i.value); EST.objetivos[i.dataset.n] = v == null ? 0 : v; refrescar(view); }));
  $("#pa-tr", view)?.addEventListener("input", (e) => { EST.transferencia = num(e.target.value) ?? 0; refrescar(view); });
  $("#pa-ajt", view)?.addEventListener("click", () => { const t = Object.values(EST.objetivos).reduce((s, v) => s + v, 0); EST.transferencia = Math.ceil(t / 5) * 5; $("#pa-tr", view).value = vIn(EST.transferencia); refrescar(view); });
  const aplicarBase = (p) => { for (const f of EST.C.filas) { EST.objetivos[f.nombre] = r2(valorBase(f, EST.base) * (1 - p)); const i = view.querySelector(`.pa-obj[data-n="${CSS.escape(f.nombre)}"]`); if (i) i.value = vIn(EST.objetivos[f.nombre]); } refrescar(view); };
  $("#pa-base", view)?.addEventListener("change", (e) => { EST.base = e.target.value;
    view.querySelectorAll("#pa-gt td.pa-base").forEach((td) => td.classList.remove("pa-base"));
    const col = { media: 2, ultimo: 3, mediaTodas: 5, ultimoTodas: 6 }[EST.base]; view.querySelectorAll("#pa-gt tbody tr").forEach((tr) => tr.children[col]?.classList.add("pa-base")); aplicarBase(0); });
  $("#pa-apl", view)?.addEventListener("click", () => aplicarBase((num($("#pa-pct", view).value) || 0) / 100));
  $("#pa-rst", view)?.addEventListener("click", () => aplicarBase(0));
  $("#pa-save", view)?.addEventListener("click", async () => { await guardar({ ...c, base: EST.base, objetivos: objetivosGuardar(c), transferencia: EST.transferencia }); toast("Escenario guardado"); });
  view.querySelectorAll(".pa-ov").forEach((i) => i.addEventListener("change", () => { const v = num(i.value), ov = { ...(c.overrides || {}) }; if (v == null) delete ov[i.dataset.k]; else ov[i.dataset.k] = v;
    guardar({ ...c, overrides: ov, base: EST.base, objetivos: objetivosGuardar(c), transferencia: EST.transferencia }); }));
  $("#pa-man", view)?.addEventListener("submit", (e) => { e.preventDefault(); const f = e.currentTarget, d = f.elements.destino.value.trim(), v = num(f.elements.importe.value);
    if (!d || v == null) return toast("Indique el destino y el importe");
    guardar({ ...c, manuales: [...(c.manuales || []).filter((m) => m.destino !== d), { destino: d, importe: v }], base: EST.base, objetivos: objetivosGuardar(c), transferencia: EST.transferencia }); });
  view.querySelectorAll(".pa-delm").forEach((b) => b.addEventListener("click", () => guardar({ ...c, manuales: (c.manuales || []).filter((m) => m.destino !== b.dataset.d), base: EST.base, objetivos: objetivosGuardar(c), transferencia: EST.transferencia })));
}
