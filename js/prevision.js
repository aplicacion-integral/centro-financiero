// Pagos periódicos detectados en el historial y previsión de saldo por cuenta (30, 60 y 90 días).
//
// Detección: se agrupan las anotaciones de los últimos 25 meses por cuenta + concepto + palabras clave del título. Un grupo es
// periódico si tiene al menos 3 anotaciones y al menos el 70 % de los intervalos entre ellas encaja (con tolerancia) en una
// periodicidad: semanal, quincenal, mensual, bimestral, trimestral, semestral o anual. El importe típico es la mediana de los
// tres últimos; es «fijo» si esos tres no se separan más de un 2 % de la mediana.
//
// Previsión: saldo de hoy + próximos cargos y abonos de las suscripciones activas y de las series periódicas activas (las que
// no son suscripciones) + gasto variable estimado (opcional): el gasto de la cuenta en los últimos 90 días que no forma parte de
// ninguna serie ni suscripción, repartido por días. No se prevén ingresos irregulares: la previsión es prudente.
import { round2 } from "./util.js";
import { PAGOS } from "./db.js";
import { claveTexto } from "./extracto.js";

const DIA = 86400000;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dt = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const dias = (a, b) => Math.round((dt(b) - dt(a)) / DIA);
const mediana = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export const PERIODOS = [
  { k: "Semanal", d: 7, tol: 2, meses: 0 }, { k: "Quincenal", d: 14, tol: 3, meses: 0 }, { k: "Mensual", d: 30.44, tol: 5, meses: 1 }, { k: "Bimestral", d: 60.9, tol: 8, meses: 2 },
  { k: "Trimestral", d: 91.3, tol: 10, meses: 3 }, { k: "Semestral", d: 182.6, tol: 15, meses: 6 }, { k: "Anual", d: 365.25, tol: 20, meses: 12 }];
// Siguiente fecha: por meses (conservando el día del mes habitual) o por días
function siguiente(fecha, P, diaMes) {
  if (!P.meses) return iso(new Date(dt(fecha).getTime() + P.d * DIA));
  const d = dt(fecha), y = d.getFullYear(), m = d.getMonth() + P.meses, ult = new Date(y, m + 1, 0).getDate();
  return iso(new Date(y, m, Math.min(diaMes || d.getDate(), ult)));
}

export function detectarPeriodicos(E, now = new Date()) {
  const hoy = iso(now), desde = iso(new Date(now.getFullYear(), now.getMonth() - 25, now.getDate()));
  const grupos = new Map();
  for (const x of E.L) {
    if (!x.flow || !x.c || x.fecha < desde || x.fecha > hoy) continue;
    const k = `${x.cuenta}|${x.concepto}|${claveTexto(x.r.titulo || "")}|${x.flow > 0 ? "+" : "-"}`;
    if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(x);
  }
  const out = [];
  for (const [key, xs] of grupos) {
    if (xs.length < 3) continue;
    xs.sort((a, b) => a.st - b.st);
    // varias anotaciones el mismo día cuentan como una (p. ej. una devolución y su nuevo cargo)
    const fechas = [...new Set(xs.map((x) => x.fecha))]; if (fechas.length < 3) continue;
    const iv = fechas.slice(1).map((f, i) => dias(fechas[i], f)), med = mediana(iv);
    const P = PERIODOS.find((p) => Math.abs(med - p.d) <= p.tol); if (!P) continue;
    const enRango = iv.filter((v) => Math.abs(v - P.d) <= P.tol).length / iv.length; if (enRango < 0.7) continue;
    const ult3 = xs.slice(-3).map((x) => x.imp), tip = mediana(ult3), fijo = ult3.every((v) => Math.abs(v - tip) <= tip * 0.02 + 0.005);
    const ultima = xs[xs.length - 1], diaMes = P.meses ? Math.round(mediana(xs.slice(-3).map((x) => +x.fecha.slice(8, 10)))) : null;
    let proxima = siguiente(ultima.fecha, P, diaMes); while (proxima < hoy && dias(proxima, hoy) > P.tol) proxima = siguiente(proxima, P, diaMes);
    const activa = dias(ultima.fecha, hoy) <= P.d * 1.5 + P.tol;
    // cambio de precio: el último importe difiere (>1 %) de los dos anteriores, que eran iguales entre sí
    let cambio = null; const im = xs.map((x) => x.imp);
    if (im.length >= 3) { const a = im[im.length - 2], b = im[im.length - 3], c = im[im.length - 1]; if (Math.abs(a - b) <= 0.005 && Math.abs(c - a) > a * 0.01) cambio = { antes: a, ahora: c, desde: ultima.fecha, pct: a ? c / a - 1 : null }; }
    const sub = E.suscripciones.find((s) => s.concepto === ultima.concepto && s.estado === "Activa" && (!s.cuenta || s.cuenta === ultima.cuenta)) || null;
    out.push({ key, cuenta: ultima.cuenta, concepto: ultima.concepto, titulo: ultima.r.titulo || ultima.concepto, categoria: ultima.categoria, n: xs.length, periodo: P.k, P, diaMes,
      importe: round2(tip), signo: ultima.flow > 0 ? 1 : -1, fijo, ultima: ultima.fecha, ultimoImp: ultima.imp, proxima, activa, cambio, sub, gasto: E.isGas(ultima), ingreso: E.isIng(ultima), traspaso: ultima.pat === "Sin efecto", ids: xs.map((x) => x.id) });
  }
  return out.sort((a, b) => b.importe * (b.P.meses ? 12 / b.P.meses : 365 / b.P.d) - a.importe * (a.P.meses ? 12 / a.P.meses : 365 / a.P.d));
}
// Gastos periódicos activos que no están dados de alta como suscripción (posibles altas)
// Candidatas a suscripción: gastos periódicos activos, de importe fijo y que no están dados de alta
export const candidataSuscripcion = (s) => s.activa && s.gasto && !s.sub && s.fijo;

export function prever(E, { horizonte = 90, variable = true, now = new Date(), series = null } = {}) {
  const hoy = iso(now), fin = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + horizonte));
  const S = series || detectarPeriodicos(E, now), act = S.filter((s) => s.activa);
  const cuentas = E.cat.cuentas.filter((c) => c.estado !== "Baja" && c.tipoCuenta !== "Corretaje").map((c) => c.nombre);
  const eventos = [];
  // 1) suscripciones activas: próximo cargo según la periodicidad de pago, desde el último cargo anotado
  for (const s of E.suscripciones.filter((s) => s.estado === "Activa" && s.cuantia > 0 && PAGOS[s.pago])) {
    const cta = s.cuenta || s.cargos[s.cargos.length - 1]?.cuenta; if (!cta || !cuentas.includes(cta) || !s.ultimo) continue;
    const P = { meses: PAGOS[s.pago], d: PAGOS[s.pago] * 30.44, tol: 5 }, dm = +s.ultimo.slice(8, 10);
    let atrasado = null;
    for (let f = siguiente(s.ultimo, P, dm); f <= fin; f = siguiente(f, P, dm)) if (f >= hoy) eventos.push({ fecha: f, cuenta: cta, texto: s.nombre, concepto: s.concepto, importe: -round2(E.precioEn(s, hoy)), origen: "Suscripción" }); else atrasado = f;
    // un cargo que ya debería haberse producido y no está anotado se mantiene como pendiente (hoy), no desaparece;
    // solo el último (si faltan varios, probablemente la suscripción dejó de anotarse y se avisa en Suscripciones)
    if (atrasado && dias(atrasado, hoy) <= P.d && !s.cargos.some((x) => x.fecha >= atrasado)) eventos.push({ fecha: hoy, cuenta: cta, texto: `${s.nombre} (pendiente desde el ${atrasado.split("-").reverse().join("/")})`, concepto: s.concepto, importe: -round2(E.precioEn(s, hoy)), origen: "Suscripción", pendiente: true });
  }
  // 2) series periódicas activas que no son suscripciones
  for (const s of act) {
    if (s.sub || !cuentas.includes(s.cuenta)) continue;
    const origen = s.traspaso ? "Traspaso periódico" : s.ingreso ? "Ingreso periódico" : "Pago periódico";
    for (let f = s.proxima; f <= fin; f = siguiente(f, s.P, s.diaMes)) {
      if (f >= hoy) eventos.push({ fecha: f, cuenta: s.cuenta, texto: s.titulo, concepto: s.concepto, importe: round2(s.signo * s.importe), origen, fijo: s.fijo, periodo: s.periodo });
      else eventos.push({ fecha: hoy, cuenta: s.cuenta, texto: `${s.titulo} (pendiente desde el ${f.split("-").reverse().join("/")})`, concepto: s.concepto, importe: round2(s.signo * s.importe), origen, fijo: s.fijo, periodo: s.periodo, pendiente: true });
    }
  }
  // 0) lo ya anotado con fecha futura cuenta tal cual, y sustituye a la proyección equivalente (misma cuenta y concepto, fecha cercana)
  const futuras = E.L.filter((x) => x.flow && x.fecha > hoy && x.fecha <= fin && cuentas.includes(x.cuenta));
  for (let i = eventos.length - 1; i >= 0; i--) { const e = eventos[i]; if (futuras.some((x) => x.cuenta === e.cuenta && x.concepto === e.concepto && Math.abs(dias(x.fecha, e.fecha)) <= 10)) eventos.splice(i, 1); }
  for (const x of futuras) eventos.push({ fecha: x.fecha, cuenta: x.cuenta, texto: x.r.titulo || x.concepto, concepto: x.concepto, importe: round2(x.flow), origen: "Anotado" });
  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.importe - b.importe);
  // 3) gasto variable: gasto de los últimos 90 días que no pertenece a ninguna serie ni suscripción
  const enSerie = new Set(S.flatMap((s) => s.ids)), subConc = new Set(E.suscripciones.filter((s) => s.estado === "Activa").map((s) => s.concepto)), d90 = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 90));
  const out = cuentas.map((cta) => {
    const saldo0 = round2(E.balanceDay(cta, hoy));
    const varDia = variable ? E.L.filter((x) => x.cuenta === cta && E.isGas(x) && x.fecha > d90 && x.fecha <= hoy && !enSerie.has(x.id) && !subConc.has(x.concepto)).reduce((s, x) => s + x.imp, 0) / 90 : 0;
    const ev = eventos.filter((e) => e.cuenta === cta), puntos = []; let s = saldo0, j = 0, min = { saldo: saldo0, fecha: hoy };
    for (let d = 0; d <= horizonte; d++) {
      const f = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + d));
      if (d > 0) s -= varDia;   // sin redondear por el camino: se redondea solo lo que se muestra
      while (j < ev.length && ev[j].fecha <= f) s += ev[j++].importe;
      const v = round2(s); puntos.push({ fecha: f, saldo: v }); if (v < min.saldo - 0.004) min = { saldo: v, fecha: f };
    }
    const en = (n) => puntos[Math.min(n, horizonte)].saldo;
    const negativo = puntos.find((p) => p.saldo < -0.004) || null;
    return { cuenta: cta, saldo0, varDia: round2(varDia), eventos: ev, puntos, d30: en(30), d60: en(60), d90: en(90), min, negativo };
  }).filter((c) => c.eventos.length || Math.abs(c.saldo0) > 0.004 || c.varDia);
  return { hoy, fin, horizonte, cuentas: out, eventos, series: S };
}
