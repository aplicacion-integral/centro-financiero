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
  const ahorroNec = P - L + compra.total + (o.apertura || 0);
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
    costeTotal: intereses + compra.total + (o.apertura || 0), viable: !motivos.length, motivos, pMax: precioMaximo(o, perfil, euribor, v, ajGastos) };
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
  return { plazo, fin, cRef: Math.max(c0, cRev), ahorroNec: P - L + costesCompra(P, v, ajGastos).total + (o.apertura || 0) };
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
// Coste total (intereses + impuestos + gastos + apertura) con un euríbor distinto del actual
export const costeCon = (r, e) => interesesCon(r, e) + r.compra.total + (r.o.apertura || 0);
