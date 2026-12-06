// Plan de ahorro y estabilización (funciones puras).
// Escenario: a final de mes se transfiere desde la cuenta de la nómina (origen) a la cuenta de gastos diarios (destino)
// el dinero del mes siguiente. Lo que sobra se queda en la cuenta de gastos y se descuenta de la siguiente transferencia.
//
// · Consumo del mes en la cuenta de gastos = todo lo que sale menos lo que entra que no sea la transferencia desde la
//   cuenta de la nómina (gastos, bizums, devoluciones…). Equivale a: transferencias recibidas − (saldo final − saldo inicial).
// · Transferencias: entradas en la cuenta de gastos emparejadas con una salida de la cuenta de la nómina (mismo traspaso,
//   o misma fecha e importe en datos importados). Las hechas los días 1 a 5 se cuentan como del final del mes anterior.
// · Consumo de referencia = media de los últimos N meses completos × (1 − reto)^meses desde el inicio (reto opcional).
// · Margen: empieza en el inicial y, por cada mes completo desde el inicio del plan, baja un paso si el dinero alcanzó
//   (sobrante ≥ 0) o sube un paso si faltó, sin salir de [mínimo, inicial].
// · Transferencia propuesta = consumo de referencia × (1 + margen) − saldo previsto a fin de mes, redondeada hacia arriba.
//   Saldo previsto = saldo de hoy − lo que previsiblemente queda por gastar este mes (referencia − consumo ya hecho).
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const r2 = (x) => Math.round(x * 100) / 100;
export const PLAN_DEF = { origen: "", destino: "", meses: 6, margenIni: 0.15, margenMin: 0.05, paso: 0.01, reto: 0, inicio: null, redondeo: 10, diasArrastre: 5 };

// Cuentas sugeridas: origen = la que más ingresos recibe; destino = la que más transferencias recibe de ella cerca de fin de mes
export function sugerirCuentas(E) {
  const ing = new Map(); for (const x of E.L) if (E.isIng(x)) ing.set(x.cuenta, (ing.get(x.cuenta) || 0) + x.imp);
  const origen = [...ing].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const cnt = new Map(); for (const t of transferencias(E, origen, null)) { const d = +t.fecha.slice(8); if (d >= 20 || d <= 5) cnt.set(t.cuenta, (cnt.get(t.cuenta) || 0) + 1); }
  const destino = [...cnt].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  return { origen, destino };
}

// Transferencias desde «origen» (a «destino», o a cualquier cuenta si destino es null)
export function transferencias(E, origen, destino) {
  if (!origen) return [];
  const porGrupo = new Map(); for (const x of E.L) if (x.r.grupo) { if (!porGrupo.has(x.r.grupo)) porGrupo.set(x.r.grupo, []); porGrupo.get(x.r.grupo).push(x); }
  const usados = new Set(), out = [];
  const salidas = E.L.filter((y) => y.cuenta === origen && y.flow < 0 && !E.isGas(y));
  for (const x of E.L) {
    if (x.flow <= 0 || x.cuenta === origen || (destino && x.cuenta !== destino) || E.isIng(x)) continue;
    let par = null;
    if (x.r.grupo) par = (porGrupo.get(x.r.grupo) || []).find((y) => y !== x && y.cuenta === origen && y.flow < 0);
    else par = salidas.find((y) => !usados.has(y.id) && !y.r.grupo && y.fecha === x.fecha && Math.abs(y.imp - x.imp) < 0.005);
    if (par) { usados.add(par.id); out.push(x); }
  }
  return out;
}

export function plan(E, c0 = {}, now = new Date()) {
  const c = { ...PLAN_DEF, ...c0 };
  if (!c.origen || !c.destino || c.origen === c.destino) return { ok: false, c, motivo: "Elija la cuenta de la nómina y la cuenta de gastos diarios (deben ser distintas)." };
  const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate()), D = c.destino;
  const trs = transferencias(E, c.origen, D);
  // Mes al que se imputa una transferencia: los días 1..diasArrastre pertenecen al cierre del mes anterior
  const mesDe = (f) => { const d = new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8)); if (d.getDate() <= c.diasArrastre) d.setDate(0); return ym(d); };
  const primero = E.L.find((x) => x.cuenta === D)?.fecha;
  if (!primero) return { ok: false, c, motivo: `La cuenta «${D}» no tiene movimientos.` };
  // Meses: los últimos 12 completos + el actual. Cada mes va del día (diasArrastre + 1) al día diasArrastre del mes siguiente,
  // para que la transferencia de fin de mes (aunque se haga el día 1–5) quede en el mes que cierra.
  const meses = [];
  for (let i = 12; i >= 0; i--) {
    const ini = new Date(hoy.getFullYear(), hoy.getMonth() - i, c.diasArrastre + 1), fin = new Date(hoy.getFullYear(), hoy.getMonth() - i + 1, c.diasArrastre);
    if (ini > hoy) continue;
    const completo = fin < hoy, fIni = iso(ini), fFin = iso(completo ? fin : hoy);
    if (fFin < primero) continue;
    const prev = new Date(ini); prev.setDate(prev.getDate() - 1);
    const sIni = E.balanceDay(D, iso(prev)), sFin = E.balanceDay(D, fFin);
    const tr = trs.filter((t) => t.fecha >= fIni && t.fecha <= fFin), tIn = r2(tr.reduce((s, t) => s + t.imp, 0));
    const xs = E.L.filter((x) => x.cuenta === D && x.fecha >= fIni && x.fecha <= fFin);
    const gasto = r2(xs.filter(E.isGas).reduce((s, x) => s + x.imp, 0));
    const consumo = r2(tIn - (sFin - sIni));                 // todo lo que se ha ido de la cuenta, neto de otras entradas
    const sobrante = r2(sIni - consumo);                     // lo que quedaba antes de recibir la transferencia de cierre
    const d0 = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    meses.push({ clave: ym(d0), et: `${MES3[d0.getMonth()]} ${String(d0.getFullYear()).slice(2)}`, desde: fIni, hasta: fFin, completo, sIni: r2(sIni), sFin: r2(sFin), tIn, nTr: tr.length, gasto, consumo, sobrante });
  }
  const comp = meses.filter((m) => m.completo), act = meses.find((m) => !m.completo) || null;
  const ref0 = comp.slice(-c.meses); if (!ref0.length) return { ok: false, c, meses, motivo: "Hace falta al menos un mes completo de datos en la cuenta de gastos." };
  const consumoMedio = r2(ref0.reduce((s, m) => s + m.consumo, 0) / ref0.length), consumoMax = Math.max(...ref0.map((m) => m.consumo));
  if (consumoMedio <= 0) return { ok: false, c, meses, motivo: `En «${D}» no hay consumo neto en los últimos meses (sale menos dinero del que entra fuera de las transferencias). No parece la cuenta de gastos diarios: elija la cuenta desde la que se pagan los gastos del día a día.` };
  const inicio = c.inicio || ym(hoy);
  // Evolución del margen desde el inicio del plan
  let margen = c.margenIni; const hist = [];
  for (const m of comp) { if (m.clave < inicio) { m.margen = null; continue; } m.margen = margen; m.alcanzo = m.sobrante >= -0.005;
    margen = m.alcanzo ? Math.max(c.margenMin, margen - c.paso) : Math.min(c.margenIni, margen + c.paso); hist.push(m); }
  const mesesPlan = Math.max(0, (hoy.getFullYear() - +inicio.slice(0, 4)) * 12 + hoy.getMonth() - (+inicio.slice(5, 7) - 1));
  const ref = r2(consumoMedio * Math.pow(1 - (c.reto || 0), mesesPlan));
  const saldoHoy = r2(E.balanceDay(D, iso(hoy)));
  const consumoYa = act ? act.consumo : 0, pendiente = r2(Math.max(0, ref - consumoYa));
  const saldoPrev = r2(saldoHoy - pendiente), objetivo = r2(ref * (1 + margen));
  const R = (x) => Math.max(0, Math.ceil(x / (c.redondeo || 1) - 1e-9) * (c.redondeo || 1));
  const propuesta = R(objetivo - saldoPrev);
  const ultimas = comp.filter((m) => m.tIn > 0).slice(-3), habitual = ultimas.length ? r2(ultimas.reduce((s, m) => s + m.tIn, 0) / ultimas.length) : null;
  const ahorroMes = habitual == null ? null : r2(habitual - propuesta);
  // Previsión de los próximos 6 cierres suponiendo que cada mes se consume la referencia y el margen sigue bajando
  const prox = []; let s = saldoPrev + propuesta, mg = margen, rf = ref;
  for (let k = 1; k <= 11; k++) { const d = new Date(hoy.getFullYear(), hoy.getMonth() + k, 1); rf = r2(rf * (1 - (c.reto || 0))); s = r2(s - rf); mg = Math.max(c.margenMin, mg - c.paso);
    const obj = r2(rf * (1 + mg)), t = R(obj - s); prox.push({ et: `${MES3[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, consumo: rf, margen: mg, saldoAntes: s, transferencia: t, objetivo: obj }); s = r2(s + t); }
  return { ok: true, c, meses, comp, act, ref0: ref0.length, consumoMedio, consumoMax, ref, margen, saldoHoy, consumoYa, pendiente, saldoPrev, objetivo, propuesta, habitual, ahorroMes,
    ahorroAno: habitual == null ? null : r2(habitual * 12 - propuesta - prox.reduce((a, p) => a + p.transferencia, 0)), prox: prox.slice(0, 6), inicio, mesesPlan, faltaron: ref0.filter((m) => m.consumo > objetivo).length, nTrs: trs.length };
}
