// Avisos dentro de la aplicación (se calculan al abrirla y tras cada cambio; no hay notificaciones con la aplicación cerrada,
// porque eso exigiría un servidor). Cada aviso tiene un id que cambia si cambia su contenido, para poder descartarlo.
import { round2 } from "./util.js";
import { prever, detectarPeriodicos, candidataSuscripcion } from "./prevision.js";
import { calcMeta } from "./views/metas.js";

const cache = new WeakMap();
// huella corta de un texto (para que el id de un aviso cambie si cambia su contenido, no solo su longitud)
const huellaTxt = (t) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7).toString(36);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const f2 = (s) => s.split("-").reverse().join("/");
const e = (n) => round2(n).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const mediana = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

export function descartados() { try { const o = JSON.parse(localStorage.getItem("cf-avisos-desc") || "{}"), hoy = iso(new Date()); return new Set(Object.keys(o).filter((k) => o[k] >= hoy)); } catch { return new Set(); } }
// Al descartar uno se olvidan los descartes ya caducados (antes se acumulaban para siempre)
export function descartar(id, dias = 30) { try { const o0 = JSON.parse(localStorage.getItem("cf-avisos-desc") || "{}"), hoy = iso(new Date()), o = Object.create(null);
  for (const [k, v] of Object.entries(o0 && typeof o0 === "object" ? o0 : {})) if (typeof v === "string" && v >= hoy) o[k] = v; const d = new Date(); d.setDate(d.getDate() + dias); o[id] = iso(d); localStorage.setItem("cf-avisos-desc", JSON.stringify(o)); } catch {} }
export function restaurarDescartados() { try { localStorage.removeItem("cf-avisos-desc"); } catch {} }

export function avisos(E, now = new Date()) {
  if (cache.has(E)) return cache.get(E);
  const out = [], hoy = iso(now), add = (a) => out.push(a);
  const series = detectarPeriodicos(E, now), P = prever(E, { horizonte: 90, variable: true, now, series });
  // 1) saldo negativo previsto
  for (const c of P.cuentas.filter((c) => c.negativo)) {
    const d = Math.round((Date.parse(c.negativo.fecha) - Date.parse(hoy)) / 86400000);
    add({ id: `neg|${c.cuenta}|${c.negativo.fecha}`, nivel: d <= 30 ? "alto" : "medio", titulo: `${c.cuenta} puede quedar en negativo`, texto: `Con los cargos previstos y el gasto variable habitual, el saldo bajaría a ${e(c.negativo.saldo)} el ${f2(c.negativo.fecha)} (en ${d} día${d === 1 ? "" : "s"}). El mínimo previsto es ${e(c.min.saldo)} el ${f2(c.min.fecha)}.`, enlace: "#/planificar/pagos" });
  }
  // 2) pagos de los próximos 7 días
  const lim = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7)), prox = P.eventos.filter((x) => x.importe < 0 && x.fecha <= lim && x.origen !== "Traspaso periódico");
  if (prox.length) add({ id: `prox|${hoy}|${prox.length}`, nivel: "info", titulo: `${prox.length} pago${prox.length === 1 ? "" : "s"} en los próximos 7 días`, texto: `Total ${e(-prox.reduce((s, x) => s + x.importe, 0))}: ${prox.slice(0, 6).map((x) => `${x.texto} (${e(-x.importe)}, ${f2(x.fecha).slice(0, 5)})`).join("; ")}${prox.length > 6 ? "…" : ""}.`, enlace: "#/planificar/pagos" });
  // 3) gastos inusuales en los últimos 30 días: más del triple de la mediana de su concepto en los 12 meses anteriores
  const d30 = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30)), d395 = iso(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() - 30));
  const hist = new Map(); for (const x of E.L) if (E.isGas(x) && x.fecha > d395 && x.fecha <= d30) { if (!hist.has(x.concepto)) hist.set(x.concepto, []); hist.get(x.concepto).push(x.imp); }
  for (const x of E.L) {
    if (!E.isGas(x) || x.fecha <= d30 || x.fecha > hoy || x.imp < 50) continue;
    const h = hist.get(x.concepto); if (!h || h.length < 4) continue; const m = mediana(h);
    if (x.imp > 3 * m && x.imp - m >= 50) add({ id: `inus|${x.id}`, nivel: "medio", titulo: `Gasto inusual: ${x.r.titulo || x.concepto}`, texto: `${e(x.imp)} el ${f2(x.fecha)} en ${x.cuenta}; lo habitual en «${x.concepto}» es ${e(m)} (mediana de ${h.length} cargos del último año). Compruebe que es correcto.`, enlace: `#/editar/${x.id}`, ref: x.id });
  }
  // 4) categorías que este mes ya superan su gasto mensual habitual en más de un 30 %
  const y = now.getFullYear(), mo = now.getMonth(), ini12 = iso(new Date(y, mo - 12, 1)), iniMes = iso(new Date(y, mo, 1));
  const prev = Object.create(null), mes = Object.create(null);
  for (const x of E.L) { if (!E.isGas(x) || !x.categoria) continue; if (x.fecha >= ini12 && x.fecha < iniMes) prev[x.categoria] = (prev[x.categoria] || 0) + x.imp; else if (x.fecha >= iniMes && x.fecha <= hoy) mes[x.categoria] = (mes[x.categoria] || 0) + x.imp; }
  const mesesHist = Math.min(12, Math.max(1, (() => { const p = E.L[0]; if (!p) return 12; const [py, pm] = [p.y, p.m]; return (y - py) * 12 + (mo - pm); })()));
  for (const [k, v] of Object.entries(mes)) { const media = (prev[k] || 0) / mesesHist; if (media >= 30 && v > media * 1.3 && v - media >= 30)
    add({ id: `cat|${k}|${iniMes}|${Math.floor(v / 50)}`, nivel: "info", titulo: `${k}: por encima de lo habitual este mes`, texto: `Lleva ${e(v)} este mes, frente a una media de ${e(media)} al mes en los ${mesesHist} meses anteriores (+${Math.round((v / media - 1) * 100)} %).`, enlace: "#/movimientos/mes" }); }
  // 5) presupuesto del año en curso (si el presupuesto vigente se hizo con el año anterior como base)
  const pp = E.cat.ajustes.presupuesto;
  if (pp?.anoBase === y - 1) {
    const B = E.budget(pp), real = Object.create(null); for (const x of E.L) if (E.isGas(x) && x.y === y) real[x.categoria || "(sin categoría)"] = (real[x.categoria || "(sin categoría)"] || 0) + x.imp;
    const pres = Object.create(null); for (const r of B.rows) pres[r.categoria || "(sin categoría)"] = (pres[r.categoria || "(sin categoría)"] || 0) + r.final;
    const frac = E.mesesDe(y) / 12;   // mismo criterio de meses transcurridos que el resto de la app
    for (const [k, p] of Object.entries(pres)) { const r = round2(real[k] || 0); if (p <= 0) continue;
      if (r > p) add({ id: `pres|${k}|${y}|${Math.floor(r / 50)}`, nivel: "medio", titulo: `Presupuesto superado: ${k}`, texto: `Lleva ${e(r)} en ${y} y el presupuesto del año es ${e(p)} (${Math.round((r / p - 1) * 100)} % por encima).`, enlace: "#/planificar/presupuesto" });
      else if (frac > 0.15 && r > p * frac * 1.2 && r - p * frac >= 100) add({ id: `ritmo|${k}|${y}|${Math.floor(r / 100)}`, nivel: "info", titulo: `${k}: al ritmo actual se superará el presupuesto`, texto: `Lleva ${e(r)} (${Math.round((r / p) * 100)} % del presupuesto anual de ${e(p)}) con el ${Math.round(frac * 100)} % del año transcurrido.`, enlace: "#/planificar/presupuesto" }); }
  }
  // 6) pagos periódicos sin dar de alta y subidas de precio recientes
  let ign = []; try { ign = JSON.parse(localStorage.getItem("cf-per-ign") || "[]"); } catch {}
  const nuevos = series.filter((s) => candidataSuscripcion(s) && !ign.includes(s.key));
  if (nuevos.length) add({ id: `per|${huellaTxt(nuevos.map((s) => s.key).sort().join(","))}`, nivel: "info", titulo: `${nuevos.length} pago${nuevos.length === 1 ? "" : "s"} periódico${nuevos.length === 1 ? "" : "s"} sin dar de alta`, texto: `${nuevos.slice(0, 4).map((s) => `${s.titulo} (${e(s.importe)}, ${s.periodo.toLowerCase()})`).join("; ")}${nuevos.length > 4 ? "…" : ""}. Darlos de alta como suscripción mejora el presupuesto y la previsión.`, enlace: "#/planificar/pagos/periodicos" });
  const d60 = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60));
  for (const s of series.filter((s) => s.activa && s.cambio && s.cambio.ahora > s.cambio.antes && s.cambio.desde >= d60))
    add({ id: `sube|${s.key}|${s.cambio.desde}`, nivel: "medio", titulo: `Subida de precio: ${s.titulo}`, texto: `De ${e(s.cambio.antes)} a ${e(s.cambio.ahora)} (+${Math.round(s.cambio.pct * 1000) / 10} %) desde el ${f2(s.cambio.desde)}. Al año supone ${e((s.cambio.ahora - s.cambio.antes) * (s.P.meses ? 12 / s.P.meses : 365.25 / s.P.d))} más.`, enlace: "#/planificar/pagos/periodicos" });
  // 7) metas en riesgo o vencidas
  for (const m of E.cat.ajustes.metas?.lista || []) { const c = calcMeta(E, m);
    if (c.estado === "En riesgo") add({ id: `meta|${m.id}|riesgo|${Math.floor(c.falta / 100)}`, nivel: "medio", titulo: `Meta en riesgo: ${m.nombre}`, texto: `Faltan ${e(c.falta)} y harían falta ${e(c.necesaria)} al mes hasta el ${f2(m.fecha)}; el ritmo de los últimos 6 meses es ${e(c.ritmo)} al mes.`, enlace: "#/planificar/ahorro/metas" });
    else if (c.estado === "Vencida") add({ id: `meta|${m.id}|vencida`, nivel: "medio", titulo: `Meta vencida: ${m.nombre}`, texto: `La fecha (${f2(m.fecha)}) ha pasado y faltan ${e(c.falta)}. Puede cambiar la fecha o el objetivo.`, enlace: "#/planificar/ahorro/metas" }); }
  // 2.31.0: importación automática de extractos: movimientos pendientes de revisar y saldos que no cuadran (solo si hay incidencias)
  const pend = E.L.filter((x) => /^Pendiente de revisar \((gasto|ingreso)\)$/.test(x.concepto));
  if (pend.length) add({ id: `imp|pend|${pend.length}`, nivel: "medio", titulo: `${pend.length} movimiento${pend.length === 1 ? "" : "s"} importado${pend.length === 1 ? "" : "s"} pendiente${pend.length === 1 ? "" : "s"} de revisar`, texto: `La importación automática no ha sabido clasificar${pend.length === 1 ? "lo" : "los"} con seguridad y está${pend.length === 1 ? "" : "n"} anotado${pend.length === 1 ? "" : "s"} como «Pendiente de revisar». Cambie el concepto en Movimientos › Registro (en Movimientos › Importar hay un enlace que los muestra).` });
  for (const L of (E.cat.ajustes.extractos?.lotes || []).filter((L) => !L.deshecho && L.saldo?.estado === "no cuadra").slice(0, 3))
    add({ id: `imp|saldo|${L.id}`, nivel: "medio", titulo: `El saldo de ${L.cuenta} no cuadra con el extracto`, texto: `Al importar «${L.archivo}» (del ${f2(L.desde)} al ${f2(L.hasta)}) la aplicación y el banco difieren en ${e(Math.abs(L.saldo.dif || 0))} en ese tramo. Revise en Movimientos › Importar si faltan movimientos o sobran anotaciones a mano.` });
  const ord = { alto: 0, medio: 1, info: 2 }; out.sort((a, b) => ord[a.nivel] - ord[b.nivel]);
  const r = { lista: out, prevision: P, series }; cache.set(E, r); return r;
}
