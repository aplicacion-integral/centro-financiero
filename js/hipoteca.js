// Motor de cálculo de «Gestiones Hipotecarias» (funciones puras, sin interfaz).
// Préstamo francés de cuota constante. Variable y mixta: periodo inicial a tipo fijo y, después, euríbor + diferencial
// sobre el capital pendiente. Los tipos se expresan en % anual (TIN); el interés mensual es TIN / 12.
import { TERRITORIOS, gastosCompra } from "./hipotecas-datos.js";

const r2 = (x) => Math.round(x * 100) / 100;
const miles = (x) => Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
// Cuota mensual de un préstamo L a n meses con TIN anual t (%)
export function cuota(L, t, n) {
  if (L <= 0 || n <= 0) return 0;
  const i = Math.max(0, t) / 1200;
  return i === 0 ? L / n : (L * i) / (1 - Math.pow(1 + i, -n));
}
// Capital pendiente tras k cuotas
export function pendiente(L, t, n, k) {
  const i = Math.max(0, t) / 1200, c = cuota(L, t, n);
  if (i === 0) return L - c * k;
  return L * Math.pow(1 + i, k) - (c * (Math.pow(1 + i, k) - 1)) / i;
}

// ------------------------------------------------------------------ impuestos de compra
export const territorio = (nombre) => TERRITORIOS.find((t) => t.nombre === nombre) || TERRITORIOS.find((t) => t.nombre === "Comunidad de Madrid");
function escala(P, esc, modo) {
  if (modo === "total") { const t = esc.find(([h]) => P <= h) || esc[esc.length - 1]; return (P * t[1]) / 100; }
  if (modo === "exceso") { const [[h, t1], [, t2]] = esc; return (Math.min(P, h) * t1 + Math.max(0, P - h) * t2) / 100; }
  let out = 0, desde = 0;   // progresivo
  for (const [h, t] of esc) { if (P > desde) out += ((Math.min(P, h) - desde) * t) / 100; desde = h; }
  return out;
}
// v: { territorio, estado: "usada" | "nueva" | "protegida", supuesto: índice del tipo reducido o -1, tipoManual }
export function impuestos(P, v) {
  const T = territorio(v.territorio);
  if (v.estado === "nueva" || v.estado === "protegida") {
    const base = T.iva === undefined ? 10 : T.iva;   // IVA del 10 % salvo Canarias (IGIC) y Ceuta/Melilla (IPSI, a mano)
    const ivaTipo = v.tipoManual != null && v.tipoManual !== "" ? Number(v.tipoManual) : v.estado === "protegida" && !T.ivaNombre ? 4 : base;
    const iva = ivaTipo == null ? null : (P * ivaTipo) / 100, ajd = (P * T.ajd) / 100;
    return { total: (iva || 0) + ajd, partes: [[`${T.ivaNombre || "IVA"} ${ivaTipo == null ? "(indíquelo)" : fmt(ivaTipo) + " %"}`, iva], [`AJD ${fmt(T.ajd)} %`, ajd]], incompleto: iva == null };
  }
  let itp, etiqueta;
  if (v.tipoManual != null && v.tipoManual !== "") { itp = (P * Number(v.tipoManual)) / 100; etiqueta = `ITP ${fmt(Number(v.tipoManual))} % (indicado por usted)`; }
  else if (v.supuesto >= 0 && T.red[v.supuesto]) { const t = T.red[v.supuesto][1]; itp = (P * t) / 100; etiqueta = `ITP ${fmt(t)} % (tipo reducido)`; }
  else if (T.escala) { itp = escala(P, T.escala, T.modo); etiqueta = `ITP ${fmt(r2((itp / P) * 100))} % efectivo (escala)`; }
  else { itp = (P * T.itp) / 100; etiqueta = `ITP ${fmt(T.itp)} %`; }
  return { total: itp, partes: [[etiqueta, itp]], incompleto: false };
}
const fmt = (x) => String(r2(x)).replace(".", ",");

// Coste total de comprar (impuestos + gastos del comprador), sin la entrada
export function costesCompra(P, v, ajustesGastos = {}) {
  const g = gastosCompra(P), imp = impuestos(P, v);
  const gastos = { ...g, ...Object.fromEntries(Object.entries(ajustesGastos).filter(([, x]) => x != null && x !== "")) };
  const gt = gastos.notaria + gastos.registro + gastos.gestoria + gastos.tasacion;
  return { impuestos: imp, gastos, total: imp.total + gt, gastosTotal: gt };
}

// ------------------------------------------------------------------ análisis de una oferta
// perfil: { ingresos, otrasDeudas, ahorro, edad, joven (≤35), plazo (años), ratioMax (0–1), edadFinMax, bonificada (bool),
//           uso: "habitual" | "segunda", fin2Def (%), finPedida (% o null) }
// euribor en %; P = precio de la vivienda; v = datos fiscales
export function analizar(o, P, perfil, euribor, v, ajGastos) {
  const bon = perfil.bonificada !== false;
  const edadLim = Math.min(o.edadFin || perfil.edadFinMax || 75, perfil.edadFinMax || 99);
  const plazo = Math.max(0, Math.min(perfil.plazo || 30, o.plazoMax || 40, perfil.edad ? edadLim - perfil.edad : 99));
  const n = plazo * 12;
  let finMax = perfil.uso === "segunda" ? (o.fin2 || perfil.fin2Def || 70) : (perfil.joven && o.finJoven ? o.finJoven : o.fin || 80);
  const fin = perfil.finPedida ? Math.min(perfil.finPedida, finMax) : finMax;
  const L = (P * fin) / 100;
  const tIni = bon ? o.tinIni : (o.tinIniSin ?? o.tinIni), dif = bon ? o.dif : (o.difSin ?? o.dif);
  const k = o.tipo === "fija" ? n : Math.min(n, o.mesesIni || 0);
  const tras = (e) => Math.max(0, e + (dif || 0));   // tipo tras el periodo inicial (nunca negativo)
  const c0 = cuota(L, tIni, n);
  let cRev = c0, cMas = c0, cMenos = c0, intereses;
  if (o.tipo !== "fija" && k < n) {
    const Lk = pendiente(L, tIni, n, k), m = n - k;
    cRev = cuota(Lk, tras(euribor), m); cMas = cuota(Lk, tras(euribor + 1), m); cMenos = cuota(Lk, tras(euribor - 1), m);
    intereses = c0 * k + cRev * m - L;
  } else intereses = c0 * n - L;
  const cRef = Math.max(c0, cRev);   // cuota de referencia para el endeudamiento: la mayor de las dos (criterio prudente)
  const compra = costesCompra(P, v, ajGastos);
  const apert = aperturaDe(o, L), ahorroNec = P - L + compra.total + apert;
  const endeud = perfil.ingresos > 0 ? (cRef + (perfil.otrasDeudas || 0)) / perfil.ingresos : null;
  const endeudMas = perfil.ingresos > 0 ? (Math.max(c0, cMas) + (perfil.otrasDeudas || 0)) / perfil.ingresos : null;
  const sueldoMin = (cRef + (perfil.otrasDeudas || 0)) / (perfil.ratioMax || 0.35);
  const motivos = [];
  if (plazo <= 0) motivos.push("La edad no permite ningún plazo con esta entidad");
  if (o.minPrestamo && L < o.minPrestamo) motivos.push(`Préstamo mínimo de ${miles(o.minPrestamo)} €`);
  if (o.ingresosMin && perfil.ingresos < o.ingresosMin) motivos.push(`Pide ingresos de al menos ${miles(o.ingresosMin)} € al mes`);
  if (ahorroNec > perfil.ahorro) motivos.push(`Faltan ${miles(ahorroNec - perfil.ahorro)} € de ahorro`);
  if (endeud != null && endeud > (perfil.ratioMax || 0.35)) motivos.push(`Endeudamiento del ${Math.round(endeud * 100)} % (máximo ${Math.round((perfil.ratioMax || 0.35) * 100)} %)`);
  return { o, P, L, fin, finMax, plazo, n, k, tIni, dif, c0, cRev, cMas, cMenos, cRef, intereses, compra, ahorroNec, endeud, endeudMas, sueldoMin,
    apertura: apert, costeTotal: intereses + compra.total + apert, viable: !motivos.length, motivos, pMax: precioMaximo(o, perfil, euribor, v, ajGastos) };
}

// Precio máximo de vivienda con una oferta: el mayor P que cumple a la vez el ahorro disponible y el endeudamiento máximo.
// Ambas condiciones empeoran al subir el precio, así que se busca por bisección.
export function precioMaximo(o, perfil, euribor, v, ajGastos) {
  if (o.ingresosMin && perfil.ingresos < o.ingresosMin) return 0;
  const cabe = (P) => { const a = analizarBase(o, P, perfil, euribor, v, ajGastos); return a.ahorroNec <= perfil.ahorro && (perfil.ingresos > 0 ? a.cRef + (perfil.otrasDeudas || 0) <= (perfil.ratioMax || 0.35) * perfil.ingresos : false) && a.plazo > 0; };
  // Con préstamo mínimo, el precio más bajo posible es el que lo alcanza; por debajo la oferta no existe
  const fin = analizarBase(o, 100000, perfil, euribor, v, ajGastos).fin;
  let lo = Math.max(1000, o.minPrestamo ? Math.ceil((o.minPrestamo * 100) / fin) : 1000), hi = 5000000;
  if (!cabe(lo)) return 0;
  if (cabe(hi)) return hi;
  for (let it = 0; it < 60 && hi - lo > 50; it++) { const mid = (lo + hi) / 2; if (cabe(mid)) lo = mid; else hi = mid; }
  return Math.floor(lo / 500) * 500;
}
function analizarBase(o, P, perfil, euribor, v, ajGastos) {
  const bon = perfil.bonificada !== false;
  const edadLim = Math.min(o.edadFin || perfil.edadFinMax || 75, perfil.edadFinMax || 99);
  const plazo = Math.max(0, Math.min(perfil.plazo || 30, o.plazoMax || 40, perfil.edad ? edadLim - perfil.edad : 99)), n = plazo * 12;
  const finMax = perfil.uso === "segunda" ? (o.fin2 || perfil.fin2Def || 70) : (perfil.joven && o.finJoven ? o.finJoven : o.fin || 80);
  const fin = perfil.finPedida ? Math.min(perfil.finPedida, finMax) : finMax, L = (P * fin) / 100;
  const tIni = bon ? o.tinIni : (o.tinIniSin ?? o.tinIni), dif = bon ? o.dif : (o.difSin ?? o.dif);
  const k = o.tipo === "fija" ? n : Math.min(n, o.mesesIni || 0), c0 = cuota(L, tIni, n);
  let cRev = c0; if (o.tipo !== "fija" && k < n) cRev = cuota(pendiente(L, tIni, n, k), Math.max(0, euribor + (dif || 0)), n - k);
  return { plazo, fin, cRef: Math.max(c0, cRev), ahorroNec: P - L + costesCompra(P, v, ajGastos).total + aperturaDe(o, L) };
}

// ------------------------------------------------------------------ calendario de pagos y coste con otro euríbor
// Cuadro de amortización mes a mes de un análisis «r» (de analizar) con el euríbor «e» constante tras el periodo inicial,
// agregado por años: cuotas pagadas, intereses, capital amortizado y capital pendiente al final de cada año.
export function calendario(r, e) {
  const { L, n, k, tIni, dif, o } = r; if (!(L > 0) || !(n > 0)) return [];
  const tras = Math.max(0, e + (dif || 0)), c0 = cuota(L, tIni, n), Lk = o.tipo !== "fija" && k < n ? pendiente(L, tIni, n, k) : 0, c1 = Lk ? cuota(Lk, tras, n - k) : c0;
  const anos = []; let P = L, A = null;
  for (let m = 0; m < n; m++) {
    const variable = o.tipo !== "fija" && m >= k, t = variable ? tras : tIni, c = variable ? c1 : c0;
    const int = (P * t) / 1200, am = Math.min(P, c - int); P = Math.max(0, P - am);
    if (m % 12 === 0) anos.push((A = { ano: m / 12 + 1, cuotas: 0, intereses: 0, amortizado: 0, pendiente: 0, cuotaMes: c }));
    A.cuotas += c; A.intereses += int; A.amortizado += am; A.pendiente = P;
  }
  return anos;
}
export const interesesCon = (r, e) => calendario(r, e).reduce((s, a) => s + a.intereses, 0);
// Comisión de apertura en euros: importe fijo (apertura, €) y/o porcentaje del préstamo (aperturaPct, %); 2.29.0
export const aperturaDe = (o, L) => (Number(o.apertura) || 0) + ((Number(o.aperturaPct) || 0) * (L || 0)) / 100;
// Coste total (intereses + impuestos + gastos + apertura) con un euríbor distinto del actual
export const costeCon = (r, e) => interesesCon(r, e) + r.compra.total + aperturaDe(r.o, r.L);

// ------------------------------------------------------------------ ¿qué me puedo permitir? (2.29.0; 2.30.1: mismo cálculo que «¿cuánto necesito ahorrar?»)
// Precio máximo de vivienda con una oferta = el mayor P cuyo ahorro necesario (ahorroNecesario: préstamo = mín(financiación máxima × P,
// préstamo máximo por cuota)) cabe en el ahorro disponible. Así, cuando el préstamo ya lo limita la cuota, cada euro de ahorro de más
// sube el precio (≈ 1 / (1 + impuestos y gastos %)). Hasta la 2.30.0 se suponía siempre la entrada mínima (préstamo = % × P) y el
// ahorro de más no subía el precio (fallo informado por el usuario).
// Mayor precio, en múltiplos de 500 €, que cumple la condición (monótona: si un precio cumple, cumplen los menores desde «lo»).
// Búsqueda binaria exacta sobre los múltiplos de 500 € (2.30.1 r1, Q-04: antes la bisección paraba a 50 € y a veces daba 500 € menos).
// Si el primer múltiplo de 500 € por encima de «lo» ya no cumple pero «lo» sí (préstamo mínimo justo), se devuelve «lo».
function mayorP(cumple, lo = 1000, hi = 5000000) {
  let a = Math.ceil(lo / 500), b = Math.floor(hi / 500);
  if (!cumple(a * 500)) return cumple(lo) ? Math.ceil(lo) : 0;
  if (cumple(b * 500)) return b * 500;
  while (b - a > 1) { const m = (a + b) >> 1; if (cumple(m * 500)) a = m; else b = m; }
  return a * 500;
}
export function precioMaximoAhorro(o, perfil, euribor, v, ajGastos = {}) {
  const a0 = ahorroNecesario(o, 100000, perfil, euribor, v, ajGastos), ahorro = perfil.ahorro || 0;
  if (a0.plazo <= 0 || (o.ingresosMin && (perfil.ingresos || 0) < o.ingresosMin) || !(a0.Lcuota > 0)) return 0;
  if (o.minPrestamo && a0.Lcuota < o.minPrestamo) return 0;
  const lo = Math.max(1000, o.minPrestamo ? Math.ceil((o.minPrestamo * 100) / a0.fin) : 1000);
  return mayorP((P) => { const a = ahorroNecesario(o, P, perfil, euribor, v, ajGastos); return a.posible && a.necesario <= ahorro + 0.005; }, lo);
}
export function capacidadOferta(o, perfil, euribor, v, ajGastos = {}) {
  const ing = perfil.ingresos || 0, a0 = ahorroNecesario(o, 100000, perfil, euribor, v, ajGastos);
  const plazoDeseado = perfil.plazo || 30, plazoMaxEnt = Math.min(plazoDeseado, o.plazoMax || 40);
  const porEdad = a0.plazo < plazoMaxEnt, recorte = a0.plazo < plazoDeseado ? (porEdad ? "edad" : "entidad") : null;
  const P = precioMaximoAhorro(o, perfil, euribor, v, ajGastos), a = P > 0 ? ahorroNecesario(o, P, perfil, euribor, v, ajGastos) : null;
  // Referencias: la vivienda máxima con la entrada mínima (préstamo = % × precio = el máximo por cuota) y la que permitirían los
  // ahorros si los ingresos no limitaran (préstamo = % × precio)
  const pCuota = a0.Lcuota > 0 ? Math.floor((a0.Lcuota * 100) / a0.fin / 500) * 500 : 0;
  const loMin = Math.max(1000, o.minPrestamo ? Math.ceil((o.minPrestamo * 100) / a0.fin) : 1000);   // mismo límite inferior que precioMaximoAhorro (Q-01)
  const pAhorro = mayorP((Q) => { const x = ahorroNecesario(o, Q, { ...perfil, ingresos: 1e9, otrasDeudas: 0 }, euribor, v, ajGastos); return x.posible && x.necesario <= (perfil.ahorro || 0) + 0.005; }, loMin);
  let limita;
  if (o.ingresosMin && ing < o.ingresosMin) limita = "ingresos";
  else if (a0.plazo <= 0) limita = "edad";
  else if (!P && o.minPrestamo && a0.Lcuota < o.minPrestamo) limita = "minimo";
  else limita = a && a.limita === "cuota" ? "cuota" : "ahorro";
  const pMas = o.tipo !== "fija" && P > 0 ? precioMaximoAhorro(o, perfil, euribor + 1, v, ajGastos) : null;
  return { o, P, a, L: a ? a.L : 0, cuota: a ? a.cRef : 0, c0: a ? a.c0 : 0, aporte: a ? a.necesario : 0, endeud: a ? a.endeud : null, plazo: a0.plazo, fin: a0.fin,
    cuotaMax: a0.cuotaMax, Lcuota: a0.Lcuota, pCuota, pAhorro, limita, recorte, pMas };
}

// ------------------------------------------------------------------ ahorro necesario para comprar a un precio (2.30.0)
// Para una oferta y un precio P: préstamo máximo = mín(% de financiación de la oferta × P (tasación = precio), lo que permite la cuota
// máxima: (ratio × ingresos − otras deudas) ÷ cuota por euro prestado al tipo y plazo de la oferta); ahorro necesario = P − préstamo
// + impuestos + gastos de compraventa (notaría, registro, gestoría, tasación, otros) + comisión de apertura. Viable hoy si el ahorro
// disponible (ya sin el colchón de emergencia) llega. En variables y mixtas la cuota de referencia es la mayor entre la del periodo
// inicial y la de después con el euríbor actual (la cuota es proporcional al préstamo, así que basta la cuota de 1 €).
// opts (2.30.1): sinLimite → préstamo = financiación máxima × precio aunque la cuota supere el endeudamiento (operación estándar
// 80/20); fin → otra financiación (100 con aval ICO); plazoMax → el plazo más largo de la entidad que permite la edad.
export function ahorroNecesario(o, P, perfil, euribor, v, ajGastos = {}, opts = {}) {
  const b = analizarBase(o, 100000, opts.plazoMax ? { ...perfil, plazo: 99 } : perfil, euribor, v, ajGastos), ratio = perfil.ratioMax || 0.35, deudas = perfil.otrasDeudas || 0, ing = perfil.ingresos || 0;
  if (opts.fin) b.fin = opts.fin;
  const cuotaMax = Math.max(0, ratio * ing - deudas), n = b.plazo * 12;
  const bon = perfil.bonificada !== false, tIni = bon ? o.tinIni : (o.tinIniSin ?? o.tinIni), dif = bon ? o.dif : (o.difSin ?? o.dif);
  const k = o.tipo === "fija" ? n : Math.min(n, o.mesesIni || 0);
  const ref1 = (() => { if (n <= 0) return Infinity; const c0 = cuota(1, tIni, n); if (o.tipo === "fija" || k >= n) return c0; return Math.max(c0, cuota(pendiente(1, tIni, n, k), Math.max(0, euribor + (dif || 0)), n - k)); })();
  const Lfin = (P * b.fin) / 100, Lcuota = isFinite(ref1) && ref1 > 0 ? cuotaMax / ref1 : 0;
  let L = Math.max(0, opts.sinLimite ? Lfin : Math.min(Lfin, Lcuota)); const motivos = [];
  if (b.plazo <= 0) motivos.push("La edad no permite ningún plazo con esta entidad");
  if (o.ingresosMin && ing < o.ingresosMin) motivos.push(`Pide ingresos de al menos ${miles(o.ingresosMin)} € al mes`);
  if (o.minPrestamo && L < o.minPrestamo) motivos.push(`Préstamo mínimo de ${miles(o.minPrestamo)} €`);
  if (motivos.length) L = 0;
  L = Math.floor(L * 100) / 100;
  const compra = costesCompra(P, v, ajGastos), otros = Number(ajGastos.otros) || 0, apertura = aperturaDe(o, L);
  const c0 = cuota(L, tIni, n), varia = o.tipo !== "fija" && k < n, cRev = L > 0 && varia ? cuota(pendiente(L, tIni, n, k), Math.max(0, euribor + (dif || 0)), n - k) : c0;
  const cuotas = L > 0 ? (varia ? c0 * k + cRev * (n - k) : c0 * n) : 0;
  const cRef = Math.max(c0, cRev), entrada = P - L, necesario = entrada + compra.total + otros + apertura;
  const disponible = perfil.ahorro || 0, falta = necesario - disponible;
  return { o, P, L, Lfin, Lcuota, limita: Lfin <= Lcuota ? "financiacion" : "cuota", fin: b.fin, plazo: b.plazo, n, k, tIni, dif, cuotaMax,
    entrada, compra, otros, apertura, necesario, disponible, falta, viable: !motivos.length && falta <= 0.005, posible: !motivos.length, motivos,
    c0, cRev, cRef, cuotas, intereses: L > 0 ? cuotas - L : 0, totalBanco: L > 0 ? cuotas + apertura : 0,
    endeud: ing > 0 ? (cRef + deudas) / ing : null, ingresos: ing, deudas, ratio, ref1, estandar: !!opts.sinLimite,
    // ingresos netos con los que el banco financiaría el máximo (cuota de la financiación máxima + otras deudas, entre el ratio)
    ingresosParaFin: isFinite(ref1) ? (ref1 * Lfin + deudas) / ratio : null, entradaMin: P - Lfin, entradaExtra: Math.max(0, Lfin - L) };
}
// Fecha en la que se reúne lo que falta con un ritmo de ahorro mensual (sin rentabilidad, sin inflación, precio constante)
export function fechaObjetivo(falta, ritmo, hoy = new Date()) {
  if (!(falta > 0.005)) return { estado: "ya", meses: 0, fecha: null };
  if (!(ritmo > 0)) return { estado: "no", meses: null, fecha: null };
  const meses = Math.ceil(falta / ritmo), f = new Date(hoy.getFullYear(), hoy.getMonth() + meses, 1);
  return { estado: "fecha", meses, fecha: f };
}

// ------------------------------------------------------------------ operación estándar 80/20 y «qué haría falta» (2.30.1)
// Veredicto de endeudamiento (referencias habituales de las entidades): ≤ 35 % habitual; 35–40 % solo algunas; > 40 % la mayoría no
export function veredicto(endeud) {
  if (endeud == null) return { nivel: "rojo", texto: "Sin ingresos no se puede valorar" };
  return endeud <= 0.35 ? { nivel: "verde", texto: "Dentro de lo habitual (hasta el 35 %)" }
    : endeud <= 0.40 ? { nivel: "ambar", texto: "Solo algunas entidades la aprobarían (35–40 %)" }
    : { nivel: "rojo", texto: "La mayoría de entidades no la aprobaría (más del 40 %)" };
}
// Para la operación 80/20 de una oferta: ingresos netos necesarios al 35 % y al 40 %, lo que tendría que aportar un cotitular,
// cuota y endeudamiento al plazo más largo de la entidad (respetando la edad), precio máximo con 80/20 a su sueldo y el escenario
// con aval ICO (financiación del 100 %: sin entrada, pero con más cuota).
export function queHariaFalta(o, P, perfil, euribor, v, ajGastos = {}) {
  const s = ahorroNecesario(o, P, perfil, euribor, v, ajGastos, { sinLimite: true }), ing = perfil.ingresos || 0, deudas = perfil.otrasDeudas || 0;
  // Ingresos necesarios redondeados al céntimo hacia arriba (Q-06: con la cifra mostrada se queda dentro del límite)
  const nec = (r) => Math.ceil(((s.cRef + deudas) / r) * 100 - 1e-7) / 100, nec35 = nec(0.35), nec40 = nec(0.40);
  // Q-05: la aportación de un cotitular se calcula sobre los ingresos PROPIOS del titular; si ya hay un cotitular indicado, aparte
  // se dice cuánto falta entre los dos
  const cotInd = perfil.cotitular || 0, propios = ing - cotInd, r2 = (x) => Math.max(0, Math.round(x * 100) / 100);
  const pm = ahorroNecesario(o, P, perfil, euribor, v, ajGastos, { sinLimite: true, plazoMax: true });
  const precio8020 = (x) => (x.fin > 0 && x.Lcuota > 0 ? Math.floor((x.Lcuota * 100) / x.fin / 500) * 500 : 0);
  const ico = ahorroNecesario(o, P, perfil, euribor, v, ajGastos, { sinLimite: true, fin: 100 });
  return { s, nec35, nec40, propios, cotInd, cot35: r2(nec35 - propios), cot40: r2(nec40 - propios), falta35: r2(nec35 - ing), falta40: r2(nec40 - ing), pm, pmax: precio8020(s), pmaxPlazo: precio8020(pm), ico,
    v: veredicto(s.endeud), vPlazo: veredicto(pm.endeud), vIco: veredicto(ico.endeud) };
}
