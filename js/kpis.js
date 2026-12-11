// Cuadro de mando de indicadores: los mismos 37 KPI de la pestaña Indicadores del libro.
import { round2 } from "./util.js";
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (f(x) || 0), 0);
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const SRC = {
  caixa: ["CaixaBank · Regla 50/30/20", "https://www.caixabank.es/particular/cuentas-bancarias/regla-50-30-20-p.html"],
  bde: ["Banco de España · Gestión de las finanzas personales", "https://clientebancario.bde.es/f/webcb/RCL/ActualidadEducacionFinanciera/Iniciativas/Gestiondelasfinanzaspersonales.pdf"],
  ine_ahorro: ["INE · Cuentas no financieras, 2T 2026 (ahorro hogares 18,7 %)", "https://ine.es/dyngs/Prensa/CTNFSI2T26.htm"],
  ine_ipc: ["INE · IPC octubre 2026 (4,9 %)", "https://ine.es/dyngs/Prensa/IPC1026.pdf"],
  ine_epf: ["INE · Encuesta de Presupuestos Familiares 2024", "https://ine.es/dyngs/Prensa/EPF2024.htm"],
  bde_hip: ["Banco de España (vía Onda Vasca) · esfuerzo hipotecario 30-35 %", "https://www.ondavasca.com/tu-hipoteca-no-deberia-superar-este-porcentaje-de-tu-sueldo-segun-el-banco-de-espana/"],
  fid: ["Fidelity · Savings by age (1x a los 30 … 10x a los 67)", "https://www.fidelity.com/viewpoints/retirement/how-much-do-i-need"],
  cfi: ["Corporate Finance Institute · Cash runway", "https://corporatefinanceinstitute.com/resources/valuation/cash-runway-explained/"],
  doj: ["U.S. Department of Justice · Herfindahl-Hirschman Index", "https://www.justice.gov/atr/herfindahl-hirschman-index"],
  ped: ["Pedowitz Group · Acceptable budget variance (5 % / 10 %)", "https://www.pedowitzgroup.com/what-variance-is-acceptable-in-marketing-budgets"],
  ecb: ["BCE · Tipos de interés de las entidades de crédito, ago-2026", "https://www.ecb.europa.eu/press/pdf/mfi/ecb.mir2610~8e4898ad10.es.pdf"],
  int: ["Criterio interno de la aplicación (control de calidad)", null],
  dietz: ["Wikipedia · Modified Dietz method", "https://en.wikipedia.org/wiki/Modified_Dietz_method"],
  cnmv_perfil: ["CNMV · Conozca su perfil como inversor", "https://cnmv.es/DocPortal/Publicaciones/Fichas/GR12_Perfil_Inversor_CAca.PDF"],
  cnmv_bolsa: ["CNMV · Guía «Cómo invertir en bolsa»", "https://cnmv.es/docportal/publicaciones/guias/guia_como_invertir_en_bolsa.pdf"],
  bde_cripto: ["CNMV y Banco de España · Riesgo de las criptomonedas", "https://www.bde.es/wbe/es/noticias-eventos/actualidad-banco-espana/notas-banco-espana/comunicado-conjunto-cnmv-y-banco-espana-sobre-riesgo-criptomonedas-como-inversion.html"],
  aeat_fifo: ["Agencia Tributaria · Transmisión de valores cotizados (FIFO)", "https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2024/c11-ganancias-perdidas-patrimoniales/determinacion-importe-ganancias-perdidas-patrimon-especificas/transmisiones-onerosas-valores-admitidos-negociacion/general-transmisiones-onerosas-valores-cotizados.html"],
};
const div = (a, b) => (b ? a / b : null);
export function computeKpis(E, y, P) {
  const cat = E.cat, now = new Date(), L = E.L;
  const ini = `${y}-01-01`, fin = E.cut(y) < ini ? ini : E.cut(y);
  // Fechas siempre como texto «AAAA-MM-DD» y cálculos en UTC: sin desfases de un día por el huso horario ni por los bisiestos
  const U = (f) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)), isoU = (t) => new Date(t).toISOString().slice(0, 10);
  const diasAno = (yy) => ((yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0 ? 366 : 365);
  const dias = (U(fin) - U(ini)) / 86400000 + 1, meses = E.mesesDe ? E.mesesDe(y) : dias / diasAno(y) * 12;
  // Para las medias mensuales, al menos un mes: el 2 de enero, 300 € de gasto no son 4.562 €/mes
  const mesesMedia = meses > 0 ? Math.max(1, meses) : 0;
  const T = E.totals(ini, fin), ing = T.ing, gas = T.gas, aho = T.aho;
  // mismo día k años antes o después; el 29/02 pasa al 28/02 en años no bisiestos (antes saltaba al 1/03)
  const shift = (d, k) => { const yy = +d.slice(0, 4) + k, mm = +d.slice(5, 7), dd = Math.min(+d.slice(8, 10), new Date(Date.UTC(yy, mm, 0)).getUTCDate()); return `${yy}-${d.slice(5, 7)}-${String(dd).padStart(2, "0")}`; };
  const Tp = E.totals(shift(ini, -1), shift(fin, -1));
  const firstDate = L.length ? L[0].fecha : null, cov = !!firstDate && firstDate <= shift(ini, -1);
  const g = (pred) => sum(T.xs.filter((x) => E.isGas(x) && pred(x)), (x) => x.imp);
  const nec = g((x) => x.bloque === "Necesidad"), des = g((x) => x.bloque === "Deseo"), sincl = round2(gas - nec - des);
  const viv = g((x) => x.tipoOp === P.vivienda), cg = (c) => g((x) => x.categoria === c);
  const pini = E.patrimonioDay(`${y - 1}-12-31`), pfin = E.patrimonioDay(fin);
  // Saldos al cierre del periodo: los de hoy solo si el periodo llega hasta hoy (antes, un año cerrado usaba los de hoy)
  const alDia = fin >= E.today;
  const bal = (types) => sum(E.cuentas.filter((c) => types.includes(c.tipoCuenta)), (c) => (alDia ? c.saldo : E.balanceDay(c.nombre, fin)));
  const fondos = alDia ? E.patrimonio : E.patrimonioDay(fin), vista = bal(["Ordinaria", "Efectivo", "Tarjeta / monedero"]), remu = bal(["Remunerada", "Ahorro"]), liq = fondos - bal(["Inversión", "Corretaje"]);
  const intr = sum(T.xs.filter((x) => E.isIng(x) && x.categoria === "Rendimientos financieros"), (x) => x.imp);
  const d12 = (() => { const s = isoU(U(shift(fin, -1)) + 86400000); return firstDate && firstDate > s ? (firstDate > fin ? fin : firstDate) : s; })();
  const m12 = Math.min(12, ((U(fin) - U(d12)) / 86400000 + 1) / ((U(fin) - U(shift(fin, -1))) / 86400000) * 12), T12 = E.totals(d12, fin);
  const nec12 = sum(T12.xs.filter((x) => E.isGas(x) && x.bloque === "Necesidad"), (x) => x.imp);
  const ing12a = m12 > 0 ? T12.ing / m12 * 12 : 0, gm12 = m12 > 0 ? T12.gas / m12 : 0, nm12 = m12 > 0 ? nec12 / m12 : 0;
  const subs = E.subsAno;
  const ingCat = Object.create(null); T.xs.filter(E.isIng).forEach((x) => (ingCat[x.categoria] = (ingCat[x.categoria] || 0) + x.imp)); const ingtop = Math.max(0, ...Object.values(ingCat));
  const gasCat = Object.create(null); T.xs.filter(E.isGas).forEach((x) => (gasCat[x.categoria] = (gasCat[x.categoria] || 0) + x.imp));
  const hhi = gas > 0 ? sum(Object.values(gasCat), (v) => (v / gas * 100) ** 2) : null;
  const nreg = L.length, nok = L.filter((x) => x.control === "OK").length;
  // Sin traspasos o sin suscripciones no hay nada que valorar: «Sin datos» en lugar de un «Óptimo» que inflaría el índice
  const np = L.some((x) => x.pat === "Sin efecto") ? round2(sum(L.filter((x) => x.pat === "Sin efecto"), (x) => x.flow)) : null;
  const subav = E.suscripciones.length ? E.suscripciones.filter((s) => s.aviso !== "OK").length : null;
  // Último registro real: lo anotado con fecha futura (cargos programados) no cuenta
  const ult = (() => { for (let i = L.length - 1; i >= 0; i--) if (L[i].fecha <= E.today) return L[i].fecha; return null; })();
  const bp = cat.ajustes.presupuesto; const presok = (Number.isInteger(bp.anoBase) ? bp.anoBase : now.getFullYear()) === y - 1; const pres = presok ? E.budget().subtotal : null;
  const edad = P.edad; const obj = !edad ? null : edad <= 30 ? 1 : edad <= 40 ? 1 + (edad - 30) * 0.2 : edad <= 50 ? 3 + (edad - 40) * 0.3 : edad <= 60 ? 6 + (edad - 50) * 0.2 : edad <= 67 ? 8 + (edad - 60) * 2 / 7 : 10;
  const ipcp = P.ipc * dias / diasAno(y), imm = mesesMedia > 0 ? ing / mesesMedia : 0;
  // inversión
  const brokers = cat.cuentas.filter((c) => c.tipoCuenta === "Corretaje").map((c) => c.nombre);
  const ivAt = (d) => sum(brokers, (b) => E.balanceDay(b, d));
  function require_st(d) { const [a, b, c] = d.split("-").map(Number); return Date.UTC(a, b - 1, c, 23, 59) / 60000; }
  const dIni = `${y - 1}-12-31`;
  const ivini = ivAt(dIni), ivfin = ivAt(fin), apini = sum(brokers, (b) => E.aportAt(b, require_st(dIni))), apfin = sum(brokers, (b) => E.aportAt(b, require_st(fin)));
  const ivres = (ivfin - apfin) - (ivini - apini);
  const ivfw = sum(L.filter((x) => x.fecha >= ini && x.fecha <= fin && brokers.includes(x.cuenta)), (x) => x.flow * ((new Date(fin) - new Date(x.fecha)) / 86400000 + 0.5) / dias);
  const ivdz = ivini + ivfw > 0 ? ivres / (ivini + ivfw) : null;
  const ivnow = alDia ? sum(E.cuentas.filter((c) => c.tipoCuenta === "Corretaje"), (c) => c.saldo) : ivfin, apnow = alDia ? sum(brokers, (b) => E.aportAt(b, 1e12)) : apfin;
  const pos = E.positions(), mvnow = sum(pos, (p) => p.valor), mvmax = Math.max(0, ...pos.filter((p) => !["ETF / Índice", "Fondo de inversión"].includes(p.tipoActivo)).map((p) => p.valor));
  const mvcri = sum(pos.filter((p) => p.tipoActivo === "Criptomoneda"), (p) => p.valor);
  const opsP = E.ops.filter((o) => o.fecha >= ini && o.fecha <= fin), opvol = sum(opsP.filter((o) => o.operacion !== "Dividendo"), (o) => o.importe), opcom = sum(opsP, (o) => o.comisiones);
  const latn = sum(pos, (p) => p.latente), costn = sum(pos, (p) => p.coste);
  const bks = E.brokers(y).filter((b) => b.aportado > 0); const pxold = bks.length ? Math.max(...bks.map((b) => (b.ultima ? Math.floor((now - new Date(b.ultima.fecha)) / 86400000) : 9999))) : null;
  const B = { y, ini, fin, dias, meses, ing, gas, aho, nec, des, viv, fondos, liq, pini, pfin, ing12a, gm12, nm12, subs, hhi, ipcp };
  const K = [
    ["A", "RENTABILIDAD Y AHORRO", "Equivale a la cuenta de resultados de una empresa"],
    ["A1", "Tasa de ahorro", "Parte de los ingresos que no se gasta. Ahorro neto ÷ ingresos del periodo (sin no procesables).", "Margen neto", div(aho, ing), "pct", "≥ 20 % óptimo · ≥ 10 % mínimo", 0.2, 0.1, 1, "caixa"],
    ["A2", "Ratio de cobertura de gastos", "Cuántas veces cubren los ingresos los gastos. Por debajo de 1 se consume patrimonio.", "Ratio de cobertura", div(ing, gas), "x", "≥ 1,25x · ≥ 1,00x", 1.25, 1, 1, "bde"],
    ["A3", "Ahorro neto mensual", "Ahorro neto ÷ meses del periodo.", "Free cash flow mensual", meses >= 1 ? aho / meses : null, "eur", "≥ 20 % del ingreso mensual · ≥ 10 %", 0.2 * imm, 0.1 * imm, 1, "caixa"],
    ["A4", "Tasa de ahorro frente a hogares de España", "Su tasa de ahorro frente a la de los hogares españoles (18,7 % de su renta disponible, 2T 2026).", "Benchmark sectorial", div(aho, ing), "pct", "18,7 % (media de hogares, INE)", 0.187, null, 3, "ine_ahorro"],
    ["A5", "Crecimiento interanual del gasto", "Variación del gasto frente al mismo periodo del año anterior (requiere registros de ese periodo completo).", "Crecimiento de OPEX vs inflación", Tp.gas > 0 && cov ? gas / Tp.gas - 1 : null, "spct", "≤ IPC · ≤ IPC + 5 pp", P.ipc, P.ipc + 0.05, -1, "ine_ipc"],
    ["A6", "Crecimiento interanual de los ingresos", "Variación de los ingresos frente al mismo periodo del año anterior.", "Crecimiento real de ingresos", Tp.ing > 0 && cov ? ing / Tp.ing - 1 : null, "spct", "≥ IPC · ≥ 0 %", P.ipc, 0, 1, "ine_ipc"],
    ["B", "ESTRUCTURA DEL GASTO", "Equivale al análisis de la estructura de costes"],
    ["B1", "Peso de las necesidades", "Gasto en conceptos «Necesidad» ÷ ingresos.", "Costes fijos / estructurales", div(nec, ing), "pct", "≤ 50 % · ≤ 60 %", 0.5, 0.6, -1, "caixa"],
    ["B2", "Peso de los deseos", "Gasto en conceptos «Deseo» ÷ ingresos (ocio, restauración, caprichos).", "Gasto discrecional", div(des, ing), "pct", "≤ 30 % · ≤ 40 %", 0.3, 0.4, -1, "caixa"],
    ["B3", "Esfuerzo en vivienda", `Gasto del tipo de operación «${P.vivienda}» ÷ ingresos.`, "Ratio de carga hipotecaria", div(viv, ing), "pct", "≤ 30 % óptimo · ≤ 35 % límite", 0.3, 0.35, -1, "bde_hip"],
    ["B4", "Peso de las suscripciones", "Coste anual de suscripciones activas ÷ ingresos anualizados (12 meses).", "Gasto recurrente comprometido", ing12a > 0 ? subs / ing12a : null, "pct", "≤ 5 % · ≤ 8 % (criterio propuesto)", 0.05, 0.08, -1, "int"],
    ["B5", "Concentración del gasto (HHI)", "Suma de los cuadrados de la cuota (%) de cada categoría en el gasto.", "Índice Herfindahl-Hirschman", hhi, "int", "< 1.000 diversificado · 1.000-1.800 moderado", 1000, 1800, -1, "doj"],
    ["B6", "Peso de vivienda y suministros", "Categoría «Vivienda y suministros» ÷ gasto total.", "Benchmark sectorial", div(cg("Vivienda y suministros"), gas), "pct", "32,4 % (hogar medio, EPF 2024)", 0.324, null, 3, "ine_epf"],
    ["B7", "Peso de alimentación", "Categoría «Alimentación» ÷ gasto total.", "Benchmark sectorial", div(cg("Alimentación"), gas), "pct", "15,8 % (hogar medio, EPF 2024)", 0.158, null, 3, "ine_epf"],
    ["B8", "Peso de transporte", "Categoría «Transporte» ÷ gasto total.", "Benchmark sectorial", div(cg("Transporte"), gas), "pct", "11,4 % (hogar medio, EPF 2024)", 0.114, null, 3, "ine_epf"],
    ["B9", "Peso de restauración", "Categoría «Restauración» ÷ gasto total.", "Benchmark sectorial", div(cg("Restauración"), gas), "pct", "9,9 % (hogar medio, EPF 2024)", 0.099, null, 3, "ine_epf"],
    ["C", "LIQUIDEZ Y SOLVENCIA", "Equivale al análisis del balance"],
    ["C1", "Fondo de emergencia", "Meses de gastos esenciales que cubren los fondos líquidos. Fondos líquidos ÷ necesidades medias mensuales (12 meses).", "Días de caja / quick ratio", nm12 > 0 ? liq / nm12 : null, "meses", "3-6 meses de gastos fijos", 6, 3, 1, "bde"],
    ["C2", "Autonomía financiera (runway)", "Meses que podría mantener su gasto sin ingresos. Fondos totales ÷ gasto medio mensual (12 meses).", "Cash runway", gm12 > 0 ? fondos / gm12 : null, "meses", "≥ 12 meses · ≥ 6 meses", 12, 6, 1, "cfi"],
    ["C3", "Patrimonio en veces el ingreso anual", "Patrimonio al cierre ÷ ingresos anualizados (12 meses).", "Net worth / income", ing12a > 0 ? pfin / ing12a : null, "x", obj ? `Objetivo a su edad: ${obj.toFixed(1).replace(".", ",")}x` : "1x a los 30 · 3x a los 40 · 6x a los 50 · 10x a los 67 (indique su edad)", obj, obj ? obj * 0.75 : null, 1, "fid"],
    ["C4", "Crecimiento del patrimonio en el periodo", "Variación del dinero total entre el inicio y el cierre del periodo.", "Crecimiento del equity", pini > 0 ? pfin / pini - 1 : null, "spct", "≥ IPC del periodo · ≥ 0 %", ipcp, 0, 1, "ine_ipc"],
    ["C5", "Rentabilidad del ahorro remunerado", "Intereses cobrados anualizados ÷ saldo en cuentas remuneradas y de ahorro.", "Rentabilidad de la tesorería", remu > 0 && mesesMedia > 0 ? intr / mesesMedia * 12 / remu : null, "pct2", "≥ tipo de depósitos a plazo · ≥ tipo a la vista", P.plazo, P.vista, 1, "ecb"],
    ["C6", "Rentabilidad real del ahorro remunerado", "(1 + rentabilidad) ÷ (1 + IPC) − 1.", "Rentabilidad real", remu > 0 && mesesMedia > 0 ? (1 + intr / mesesMedia * 12 / remu) / (1 + P.ipc) - 1 : null, "spct", "≥ 0 %", 0, -0.02, 1, "ine_ipc"],
    ["C7", "Peso del dinero a la vista", "Saldo a la vista (ordinarias, efectivo, tarjetas) ÷ fondos totales.", "Caja ociosa", div(vista, fondos), "pct", "Informativo: compárelo con el fondo de emergencia", null, null, 0, "ecb"],
    ["C8", "Dependencia de la fuente principal de ingreso", "Ingresos de la categoría de ingreso principal ÷ ingresos totales.", "Concentración de clientes", div(ingtop, ing), "pct", "Informativo: > 90 % = alta dependencia", null, null, 0, "int"],
    ["D", "CONTROL PRESUPUESTARIO Y CALIDAD DEL DATO", "Equivale al control de gestión y la auditoría interna"],
    ["D1", "Desviación presupuestaria", "Gasto real ÷ (presupuesto × fracción del año) − 1. Requiere un presupuesto preparado con el año anterior como base.", "Budget variance", presok && pres > 0 ? gas / (pres * dias / diasAno(y)) - 1 : null, "spct", "± 5 % aceptable · ± 10 % revisar", 0.05, 0.1, -2, "ped"],
    ["D2", "Calidad del registro", "Movimientos sin incidencias ÷ movimientos registrados.", "Data accuracy", div(nok, nreg), "pct", "100 % · ≥ 98 %", 1, 0.98, 1, "int"],
    ["D3", "Traspasos sin pareja", "Entradas − salidas no procesables. Un traspaso completo suma cero.", "Partidas pendientes de conciliación", np, "eur", "0,00 € · ≤ 50 €", 0, 50, -2, "int"],
    ["D4", "Suscripciones con avisos", "Suscripciones con datos incompletos, sin concepto o con cargos que no cuadran.", "Incidencias de contratos", subav, "int", "0 avisos · ≤ 1", 0, 1, -1, "int"],
    ["D5", "Días desde el último registro", "Días desde la última operación registrada.", "Periodicidad de cierre contable", ult ? Math.floor((new Date(E.today) - new Date(ult)) / 86400000) : null, "dias", "≤ 7 días · ≤ 31", 7, 31, -1, "int"],
    ["D6", "Gasto sin clasificar en 50/30/20", "Gasto de conceptos sin marca «Necesidad» o «Deseo» ÷ gasto total.", "Cobertura de la clasificación", div(sincl, gas), "pct", "0 % · ≤ 5 %", 0, 0.05, -1, "int"],
    ["E", "INVERSIONES (BOLSA, FONDOS Y CRIPTOMONEDAS)", "Equivale al control de una cartera de inversión"],
    ["E1", "Rentabilidad de la inversión en el periodo", "Ganancia sin aportaciones ni retiradas ÷ capital medio invertido (Dietz modificado).", "Modified Dietz", ivdz, "spct", "≥ IPC del periodo · ≥ 0 %", ipcp, 0, 1, "dietz"],
    ["E2", "Rentabilidad acumulada sobre lo aportado", "(Valor actual − aportaciones netas) ÷ aportaciones netas.", "MOIC − 1", apnow > 0 ? ivnow / apnow - 1 : null, "spct", "≥ 0 % · ≥ −5 %", 0, -0.05, 1, "dietz"],
    ["E3", "Peso de la inversión en el patrimonio", "Valor de las cuentas de corretaje ÷ fondos totales.", "Asignación a renta variable", brokers.length ? div(ivnow, fondos) : null, "pct", "Informativo: según su perfil de riesgo", null, null, 0, "cnmv_perfil"],
    ["E4", "Concentración en la mayor posición", "Mayor posición en un solo emisor ÷ valor de la cartera (ETF y fondos excluidos).", "Concentración por emisor", mvnow > 0 ? mvmax / mvnow : null, "pct", "≤ 20 % · ≤ 35 % (criterio propuesto)", 0.2, 0.35, -1, "cnmv_bolsa"],
    ["E5", "Peso de las criptomonedas", "Valor en criptomonedas ÷ valor de las posiciones.", "Exposición especulativa", mvnow > 0 ? mvcri / mvnow : null, "pct", "≤ 5 % · ≤ 10 % (criterio propuesto)", 0.05, 0.1, -1, "bde_cripto"],
    ["E6", "Coste de operar", "Comisiones ÷ importe comprado y vendido en el periodo.", "Coste de transacción", opvol > 0 ? opcom / opvol : null, "pct2", "≤ 0,5 % · ≤ 1 % (criterio propuesto)", 0.005, 0.01, -1, "cnmv_bolsa"],
    ["E7", "Ganancia latente sobre el coste", "Ganancia no realizada ÷ coste vivo de las posiciones abiertas.", "Unrealized P&L", costn > 0 ? latn / costn : null, "spct", "Informativo (al declarar, Hacienda exige FIFO)", null, null, 0, "aeat_fifo"],
    ["E8", "Antigüedad de la última valoración", "Días desde la última valoración total de la cuenta de corretaje peor actualizada.", "Mark-to-market", pxold, "dias", "≤ 7 días · ≤ 31 días", 7, 31, -1, "int"],
  ];
  const rows = K.map((k) => {
    if (k.length === 3) return { head: true, code: k[0], name: k[1], note: k[2] };
    const [code, name, desc, eq, v, fmt, ref, green, amber, dir, src] = k;
    let st = "Sin datos";
    if (v == null || !isFinite(v)) st = "Sin datos";
    else if (dir === 0 || green == null) st = "Informativo";
    else if (dir === 3) st = "Media";
    else if (dir === 1) st = v >= green ? "Óptimo" : amber != null && v >= amber ? "Vigilar" : "Crítico";
    else if (dir === -2) st = Math.abs(v) <= green ? "Óptimo" : Math.abs(v) <= amber ? "Vigilar" : "Crítico";
    else st = v <= green ? "Óptimo" : v <= amber ? "Vigilar" : "Crítico";
    return { code, name, desc, eq, v, fmt, ref, green, amber, dir, src, st, pp: dir === 3 && v != null ? (v - green) * 100 : null };
  });
  const ks = rows.filter((r) => !r.head), ok = ks.filter((r) => r.st === "Óptimo").length, vig = ks.filter((r) => r.st === "Vigilar").length, cri = ks.filter((r) => r.st === "Crítico").length;
  // El índice solo se calcula con un mínimo de 6 indicadores valorables (con menos, un par de «Óptimo» daría una cifra engañosa)
  return { rows, ok, vig, cri, sd: ks.filter((r) => r.st === "Sin datos").length, salud: ok + vig + cri >= 6 ? (ok + 0.5 * vig) / (ok + vig + cri) : null, base: B };
}
