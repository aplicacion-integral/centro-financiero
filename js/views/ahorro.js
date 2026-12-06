// Plan de ahorro y estabilización: bajar poco a poco la transferencia de fin de mes a la cuenta de gastos diarios.
import { $, esc, num } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, toast, OK, RED } from "../ui.js";
import { combo } from "../charts.js";
import { plan, sugerirCuentas, PLAN_DEF } from "../plan.js";

const e0 = (x) => (x == null || !isFinite(x) ? "—" : (x < -0.004 ? "−" : "") + Math.abs(x).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" }) + " €");
const e00 = (x) => (x == null || !isFinite(x) ? "—" : (x < -0.4 ? "−" : "") + Math.round(Math.abs(x)).toLocaleString("es-ES", { useGrouping: "always" }) + " €");
const pc = (x, d = 0) => (x == null ? "—" : (x * 100).toFixed(d).replace(".", ",") + " %");
const fd = (f) => f.slice(8, 10) + "/" + f.slice(5, 7);

function cfg() {
  const { id, tipo, creado, mod, dev, clave, anulado, ...g } = S.cat.ajustes.planAhorro || {};
  const c = { ...PLAN_DEF, ...g };
  if (!c.origen || !c.destino) { const s = sugerirCuentas(S.E); c.origen ||= s.origen; c.destino ||= s.destino; c.sugeridas = true; }
  return c;
}
async function guardar(patch) { const { sugeridas, ...c } = cfg(); await ctx.saveAjuste("planAhorro", { ...c, ...patch }); }

export function renderAhorro(view) {
  const c = cfg(), P = plan(S.E, c);
  const ctas = S.E.cuentas.filter((k) => k.estado !== "Baja" && k.tipoCuenta !== "Corretaje").map((k) => k.nombre);
  const hoy = new Date(), mesAct = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  const meses12 = Array.from({ length: 13 }, (_, i) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() - 12 + i, 1); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, d.toLocaleDateString("es-ES", { month: "long", year: "numeric" })]; });
  const form = `<form id="pa-f" class="grid2">
      <label class="f"><span>Cuenta donde se cobra la nómina (origen)</span><select name="origen">${opt(["", ...ctas], c.origen)}</select></label>
      <label class="f"><span>Cuenta de gastos diarios (destino)</span><select name="destino">${opt(["", ...ctas], c.destino)}</select></label>
      <label class="f"><span>Meses para calcular el consumo de referencia</span><select name="meses">${opt([[3, "Últimos 3 meses"], [6, "Últimos 6 meses"], [12, "Últimos 12 meses"]], c.meses)}</select></label>
      <label class="f"><span>Inicio del plan</span><select name="inicio">${opt(meses12, c.inicio || mesAct)}</select></label>
      <label class="f"><span>Margen de seguridad inicial (%)</span><input name="margenIni" inputmode="decimal" value="${String(c.margenIni * 100).replace(".", ",")}"></label>
      <label class="f"><span>Margen mínimo (%)</span><input name="margenMin" inputmode="decimal" value="${String(c.margenMin * 100).replace(".", ",")}"></label>
      <label class="f"><span>Bajada del margen cada mes que alcanza (puntos)</span><input name="paso" inputmode="decimal" value="${String(c.paso * 100).replace(".", ",")}"></label>
      <label class="f"><span>Redondear la transferencia a</span><select name="redondeo">${opt([[1, "1 €"], [5, "5 €"], [10, "10 €"], [50, "50 €"]], c.redondeo)}</select></label>
      <label class="f"><span>Reto: reducir el consumo un % cada mes (opcional)</span><input name="reto" inputmode="decimal" value="${String((c.reto || 0) * 100).replace(".", ",")}" placeholder="0"></label>
    </form>${c.sugeridas ? `<p class="hint">Cuentas propuestas por la aplicación (la que más ingresos recibe y la que más transferencias recibe de ella a fin de mes). Compruébelas y cámbielas si no son las correctas.</p>` : ""}`;
  if (!P.ok) { view.innerHTML = `<div class="pagehead"><h1>Plan de ahorro</h1></div>${card("Configuración", form)}<div class="banner">${esc(P.motivo)}</div>`; return bind(view); }

  const ch = combo({ key: "plan-ahorro", labels: [...P.meses.map((m) => m.et + (m.completo ? "" : " (en curso)")), ...P.prox.map((p) => p.et)],
    bars: [{ name: "Transferencia recibida", color: "#FF6A13", values: [...P.meses.map((m) => m.tIn), ...P.prox.map(() => null)] },
      { name: "Consumo del mes", color: "#003C32", values: [...P.meses.map((m) => m.consumo), ...P.prox.map(() => null)] },
      { name: "Transferencia propuesta", color: "#73948E", values: [...P.meses.map((m) => (m.completo ? null : P.propuesta)), ...P.prox.map((p) => p.transferencia)] }],
    lines: [{ name: "Sobrante antes de la transferencia", color: "#FF6A13", values: [...P.meses.map((m) => (m.completo ? m.sobrante : null)), ...P.prox.map((p) => p.saldoAntes)] }] });
  const ahorroCol = P.ahorroMes == null ? "" : P.ahorroMes > 0 ? OK : P.ahorroMes < 0 ? RED : "";
  view.innerHTML = `<div class="pagehead"><h1>Plan de ahorro</h1></div>
  <div class="banner">Estrategia: de «${esc(c.origen)}» (nómina) se pasa a final de mes a «${esc(c.destino)}» (gastos diarios) solo lo necesario para el mes siguiente más un margen que se va reduciendo. Lo que sobra se queda en la cuenta y se descuenta de la siguiente transferencia.</div>
  ${card("Transferencia de este fin de mes", `<div class="grid kpis k4">
      ${kpi("Transferencia propuesta", e00(P.propuesta), `De ${esc(c.origen)} a ${esc(c.destino)}`, "", "#73948E")}
      ${kpi("Transferencia habitual", e00(P.habitual), P.habitual == null ? "No se han encontrado transferencias" : "Media de las últimas transferencias de cierre")}
      ${kpi("Ahorro respecto a lo habitual", P.ahorroMes == null ? "—" : e00(P.ahorroMes) + " este mes", P.ahorroAno == null ? "" : `${e00(P.ahorroAno)} en los próximos 12 cierres, según la previsión`, ahorroCol)}
      ${kpi("Margen actual", pc(P.margen), `Empieza en ${pc(c.margenIni)} y baja ${String(c.paso * 100).replace(".", ",")} punto${c.paso === 0.01 ? "" : "s"} cada mes que alcanza (mínimo ${pc(c.margenMin)})`)}</div>
    <h3>Cómo se calcula</h3>
    <ul class="rows">
      <li><div><b>Consumo de referencia</b><small>Media de ${P.ref0} mes${P.ref0 > 1 ? "es" : ""} completo${P.ref0 > 1 ? "s" : ""}: ${e0(P.consumoMedio)}${c.reto ? ` · con el reto del ${pc(c.reto, 1)} mensual (${P.mesesPlan} mes${P.mesesPlan === 1 ? "" : "es"} de plan)` : ""}. El mes más alto fue de ${e0(P.consumoMax)}.</small></div><span class="amt">${e0(P.ref)}</span></li>
      <li><div><b>+ Margen de seguridad (${pc(P.margen)})</b><small>Para imprevistos del mes</small></div><span class="amt">${e0(P.objetivo - P.ref)}</span></li>
      <li><div><b>= Dinero necesario al empezar el mes</b><small>Saldo objetivo en ${esc(c.destino)}</small></div><span class="amt"><b>${e0(P.objetivo)}</b></span></li>
      <li><div><b>− Saldo previsto a fin de mes</b><small>Saldo de hoy ${e0(P.saldoHoy)} − lo que previsiblemente queda por gastar este mes ${e0(P.pendiente)} (referencia ${e0(P.ref)} − ya consumido ${e0(P.consumoYa)})</small></div><span class="amt">${e0(P.saldoPrev)}</span></li>
      <li><div><b>= Transferencia propuesta</b><small>Redondeada hacia arriba a ${c.redondeo} €</small></div><span class="amt"><b>${e00(P.propuesta)}</b></span></li></ul>
    ${P.faltaron ? `<div class="reco warn"><div>En ${P.faltaron} de los últimos ${P.ref0} meses el consumo superó el dinero necesario que ahora se propone (${e0(P.objetivo)}). Si se repite, el plan subirá el margen automáticamente; también puede aumentar el margen mínimo.</div></div>` : ""}`)}
  ${card("Evolución y previsión", `${ch}<p class="hint">Los 6 meses siguientes suponen que cada mes se consume la referencia${c.reto ? " (reducida por el reto)" : ""} y que el margen sigue bajando hasta el mínimo. Cada «mes» va del día ${c.diasArrastre + 1} al día ${c.diasArrastre} del mes siguiente, para que la transferencia de cierre cuente en el mes que cierra aunque se haga los primeros días del siguiente.</p>`)}
  ${card("Mes a mes", `<div class="tbl"><table><thead><tr><th>Mes</th><th>Periodo</th><th class="num">Saldo al empezar</th><th class="num">Consumo</th><th class="num">Sobrante</th><th class="num">Transferencia recibida</th><th class="num">Saldo final</th><th class="num">Margen del plan</th><th>Resultado</th></tr></thead><tbody>
    ${P.meses.map((m) => `<tr><td><b>${m.et}</b></td><td><small>${fd(m.desde)} – ${fd(m.hasta)}</small></td><td class="num">${e0(m.sIni)}</td><td class="num">${e0(m.consumo)}</td>
      <td class="num" style="color:${m.completo && m.sobrante < 0 ? RED : "inherit"}">${m.completo ? e0(m.sobrante) : "—"}</td><td class="num">${e0(m.tIn)}${m.nTr > 1 ? `<br><small>${m.nTr} transferencias</small>` : ""}</td><td class="num">${e0(m.sFin)}</td>
      <td class="num">${m.margen == null ? "—" : pc(m.margen)}</td><td>${!m.completo ? `<span class="chip s">En curso</span>` : m.margen == null ? "" : m.alcanzo ? `<span class="chip i">Alcanzó</span>` : `<span class="chip g">Faltó</span>`}</td></tr>`).join("")}</tbody></table></div>
    <h3>Próximos cierres (previsión)</h3>
    <div class="tbl"><table><thead><tr><th>Cierre de</th><th class="num">Consumo previsto</th><th class="num">Margen</th><th class="num">Quedará antes de transferir</th><th class="num">Transferencia</th></tr></thead><tbody>
    ${P.prox.map((p) => `<tr><td>${p.et}</td><td class="num">${e0(p.consumo)}</td><td class="num">${pc(p.margen)}</td><td class="num">${e0(p.saldoAntes)}</td><td class="num"><b>${e00(p.transferencia)}</b></td></tr>`).join("")}</tbody></table></div>`)}
  ${card("Configuración", form)}
  ${card("Cómo funciona y qué esperar", `<ul class="vl">
    <li><b>Consumo</b>: todo lo que sale de la cuenta de gastos en el mes (compras, bares, bizums…) menos lo que entra en ella que no sea la transferencia de la nómina (devoluciones, bizums recibidos). Los traspasos entre cuentas no se cuentan como gasto en el resto de la aplicación, pero aquí sí, porque es dinero que sale de la cuenta de gastos.</li>
    <li><b>Transferencias de cierre</b>: se reconocen los traspasos de «${esc(c.origen)}» a «${esc(c.destino)}» (${P.nTrs} encontrados). En datos importados sin emparejar, se aceptan una salida y una entrada del mismo día e importe.</li>
    <li><b>Margen</b>: cada mes completo desde el inicio del plan en que el dinero alcanzó (sobrante ≥ 0), el margen baja un paso; si faltó, sube un paso. Nunca baja del mínimo ni sube del inicial, y la transferencia nunca deja la cuenta por debajo del consumo de referencia.</li>
    <li><b>De dónde sale el ahorro</b>: como el sobrante se queda en la cuenta y se descuenta, a la larga la transferencia se iguala a lo que se consume. El ahorro real llega por dos vías: el colchón que deja de acumularse en la cuenta de gastos (el margen que baja) y, sobre todo, gastar menos al disponer de menos. Si el consumo baja, la referencia (media de los últimos meses) baja con él y la transferencia propuesta también. El <b>reto</b> opcional acelera esto proponiendo cada mes un consumo algo menor que el real; úselo con prudencia, porque puede dejar la cuenta corta.</li>
    <li>Lo que deja de transferirse se queda en la cuenta de la nómina; para que sea ahorro de verdad, conviene moverlo a la cuenta de ahorro o inversión que tenga asignada.</li></ul>`)}`;
  bind(view);
}

function bind(view) {
  const f = $("#pa-f", view); if (!f) return;
  f.addEventListener("change", async () => {
    const v = (n) => f.elements[n].value, pct = (n, def) => { const x = num(v(n)); return x == null ? def : Math.max(0, x) / 100; };
    const patch = { origen: v("origen"), destino: v("destino"), meses: +v("meses"), inicio: v("inicio"), redondeo: +v("redondeo"),
      margenIni: pct("margenIni", PLAN_DEF.margenIni), margenMin: pct("margenMin", PLAN_DEF.margenMin), paso: pct("paso", PLAN_DEF.paso), reto: Math.min(0.2, pct("reto", 0)) };
    if (patch.margenMin > patch.margenIni) patch.margenMin = patch.margenIni;
    await guardar(patch); toast("Plan guardado");
  });
}
