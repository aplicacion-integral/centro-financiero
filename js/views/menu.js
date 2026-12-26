// Menú principal: portada de la aplicación con buscador global, accesos rápidos y el mapa de las seis entradas (js/nav.js):
// un panel por entrada (Inicio, Movimientos, Análisis, Planificar, Inversión, Ajustes) con sus pestañas como filas.
import { $, esc, eur, seur, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { auth } from "../auth.js";
import { buscar, htmlResultados } from "../buscar.js";
import { ENTRADAS } from "../nav.js";

const I = {   // iconos (trazo 24×24)
  inicio: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6",
  anotar: "M12 5v14M5 12h14",
  registro: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  general: "M21 12a9 9 0 1 1-9-9v9z M15 3.5A9 9 0 0 1 20.5 9H15z",
  bancos: "M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3l9 5H3z",
  misbancos: "M4 21V8l8-5 8 5v13zM8 12h8M8 16h5",
  patrimonio: "M3 3v18h18M7 15l4-4 3 3 6-7",
  inversion: "M4 19V9m6 10V5m6 14v-7m4 7H2",
  presupuesto: "M4 4h16v16H4zM4 9h16M9 9v11",
  ahorro: "M4 6h4v4h4v4h4v4h4M17 4h4v4",
  indicadores: "M12 3a9 9 0 1 0 9 9M12 12l6-6M12 3v3",
  hipotecas: "M3 11l9-7 9 7M6 9.5V20h12V9.5M9 14h6M12 11v6",
  cuentas: "M3 6h18v12H3zM3 10h18M7 15h4",
  conceptos: "M20 12l-8 8-9-9V3h8zM7.5 7.5h.01",
  suscripciones: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  diario: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8",
  mes: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17h3",
  importar: "M12 3v12M7 10l5 5 5-5M4 19h16",
  prevision: "M3 17l5-5 4 3 8-8M15 7h5v5",
  periodicos: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  metas: "M12 2a10 10 0 1 0 10 10M12 6a6 6 0 1 0 6 6M12 10a2 2 0 1 0 2 2M14 10l7-7",
  renta: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h6M9 17h4",
  avisos: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0",
  sincro: "M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3M8 17l4-4 4 4M12 13v9",
  activos: "M12 2l9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5",
  prestamos: "M3 7h18v10H3zM7 12h.01M17 12h.01M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  salario: "M3 20h18M6 16v-4M11 16V9M16 16V6M14 6h4v4",
  clasif: "M4 6h16M4 12h10M4 18h6M17 15l3 3-3 3",
  ajustes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  ayuda: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
};
const ico = (k, s = 30) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="${I[k]}"/></svg>`;
// Microanimación de cada icono al pasar el ratón, enfocar o pulsar la fila (clases a-* en styles.css; solo CSS)
const ANIM = { inicio: "salta", anotar: "gira90", registro: "hoja", misbancos: "salta", mes: "hoja", importar: "baja", avisos: "campana", general: "tarta", bancos: "salta", patrimonio: "dibuja",
  indicadores: "aguja", presupuesto: "late", ahorro: "dibuja", metas: "diana", prevision: "dibuja", periodicos: "gira", inversion: "crece", hipotecas: "salta", renta: "hoja",
  cuentas: "desliza", conceptos: "balancea", suscripciones: "gira", diario: "hoja", sincro: "sube", activos: "crece", prestamos: "late", salario: "crece", clasif: "balancea", ajustes: "gira", ayuda: "late" };

// Filas de cada panel: una por pestaña de la entrada, con su icono (clave de I, que es también la de los sinónimos de buscar.js) y descripción
const FILA = { "inicio/resumen": ["inicio", "Indicadores del año y del mes"], "inicio/avisos": ["avisos", "Pagos próximos y alertas"],
  "movimientos/registro": ["registro", "Todos los movimientos, con filtros"], "movimientos/bancos": ["misbancos", "Cada cuenta, con todos sus movimientos y su saldo"], "movimientos/mes": ["mes", "Gastos e ingresos de cada mes"], "movimientos/importar": ["importar", "Extractos CSV, Excel o Norma 43, y sus reglas"],
  "analisis/general": ["general", "Gasto e ingreso por categoría"], "analisis/bancos": ["bancos", "Saldos y movimientos por cuenta"], "analisis/patrimonio": ["patrimonio", "Evolución de su patrimonio"], "analisis/salud": ["indicadores", "Indicadores, tendencia y cuadro de mando"],
  "planificar/pagos": ["prevision", "Saldo previsto, recibos y suscripciones"], "planificar/presupuesto": ["presupuesto", "Presupuesto del año próximo"], "planificar/ahorro": ["ahorro", "Metas y plan de ahorro mensual"], "planificar/vivienda": ["hipotecas", "Hipotecas, euríbor y capacidad de compra"], "planificar/prestamos": ["prestamos", "Cuánto puede pedir, cuota, TAE y ofertas"], "planificar/salario": ["salario", "Simulación de la subida del sueldo con el IPC"],
  "inversion/cartera": ["inversion", "Posiciones, aportaciones y resultados"], "inversion/activos": ["activos", "Acciones, fondos y otros activos"], "inversion/renta": ["renta", "Datos para la declaración"],
  "ajustes/general": ["ajustes", "Apariencia, traspasos, Excel y copia"], "ajustes/cuentas": ["cuentas", "Bancos, efectivo y brókeres"], "ajustes/conceptos": ["conceptos", "Conceptos y su clasificación"], "ajustes/clasificaciones": ["clasif", "Categorías, naturalezas, grupos…"],
  "ajustes/sincronizacion": ["sincro", "OneDrive, dispositivos y diario"], "ajustes/ayuda": ["ayuda", "Manual, versiones y más información"] };
// Color e ilustración de fondo de cada panel (se reutilizan las cinco de la 2.26; Inicio estrena una aguja con el mismo trazo)
const GRUPO_DE = { inicio: "ini", movimientos: "dia", analisis: "analisis", planificar: "plan", inversion: "inv", ajustes: "datos" };
// [clave, entrada, pestaña, dirección, grupo, entrada (clave)]
const TILES = ENTRADAS.flatMap((e) => e.tabs.map(([t, nombre]) => [FILA[`${e.k}/${t}`]?.[0] || "general", e.t, nombre, `#/${e.k}/${t}`, GRUPO_DE[e.k], e.k, FILA[`${e.k}/${t}`]?.[1] || ""]));
const CHEV = `<svg class="mn-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
let orden = "seccion", filtro = "";

// ---- ilustraciones animadas. La tarjeta de patrimonio lleva su línea de evolución (dibujo de la 2.24.0) y cada panel del menú
// una ilustración propia de su grupo que lo ocupa entero, detrás de las filas (fondo(); estilos en la capa 2.27.0 de styles.css).
const W = 280, H = 170, st = 'stroke="rgba(0,60,50,0.36)" fill="none" stroke-width="2.5"';
const svg = (inner) => `<svg class="deco" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
// Animaciones (clases en styles.css): a-draw dibuja el trazo, a-grow hace crecer barras, a-pop hace aparecer con rebote,
// a-fade funde, a-spin gira el conjunto, a-spin-slow da una vuelta y a-pulse late. --i escalona los elementos.
const ix = (i) => `style="--i:${i}"`, PL = 'pathLength="1"';
function spark(vals, y0 = 30, y1 = 150) {
  if (vals.length < 2) return "";
  const mn = Math.min(...vals), mx = Math.max(...vals), sp = mx - mn || 1;
  const pts = vals.map((v, i) => [10 + (i * (W - 20)) / (vals.length - 1), y1 - ((v - mn) / sp) * (y1 - y0)]);
  return `<polyline class="a-draw" ${PL} points="${pts.map((p) => p.join(",")).join(" ")}" ${st}/>${pts.map(([x, y], i) => `<circle class="a-pop" ${ix(i + 3)} cx="${x}" cy="${y}" r="3.5" fill="rgba(0,60,50,0.6)"/>`).join("")}`;
}
// Ilustración de fondo de cada panel: lienzo vertical de 400×480 anclado abajo (xMidYMax slice), dibujado con currentColor
// (el color lo pone styles.css según el grupo y el tema) y trazos finos que no engordan al ampliarse.
const FW = 400, FH = 480, n1 = (v) => Math.round(v * 10) / 10;
const lienzo = (inner) => `<svg viewBox="0 0 ${FW} ${FH}" preserveAspectRatio="xMidYMax slice" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
function fondo(g, D) {
  switch (g) {
    case "ini": { // indicador de aguja: por fuera, la tasa de ahorro del año; por dentro, la del último mes con ingresos (escala de 0 a 40 %).
      // Maquetación 2.27.0: más grande y asentada abajo, para que ocupe el hueco del panel (Inicio solo tiene dos filas).
      const tt = (v) => Math.max(0, Math.min(1, (v ?? 0) / 0.4)), t = tt(D.tasa), tm = tt(D.tasaMes), cx = 200, cy = 446, r = 142, ri = 104;
      const pt = (a, rr) => `${n1(cx + rr * Math.cos(a))} ${n1(cy + rr * Math.sin(a))}`, ang = (f) => Math.PI * (1 + f), arco = (rr, f) => `M${pt(Math.PI, rr)}A${rr} ${rr} 0 0 1 ${pt(ang(f), rr)}`;
      let marcas = ""; for (let i = 0; i <= 20; i++) { const a = ang(i / 20), larga = i % 5 === 0; marcas += `<path class="a-pop" ${ix(i / 2)} d="M${pt(a, r + 18)}L${pt(a, r + (larga ? 38 : 27))}" stroke-opacity="${larga ? 0.5 : 0.3}" stroke-width="${larga ? 2.5 : 1.5}"/>`; }
      return lienzo(`<circle class="a-draw" ${ix(0)} ${PL} cx="${cx}" cy="${cy}" r="${r + 52}" stroke-opacity=".2" stroke-dasharray="2 7"/>
        <path d="${arco(r, 1)}" stroke-opacity=".14" stroke-width="26" stroke-linecap="butt"/>
        ${t > 0.005 ? `<path class="a-draw" ${ix(1)} ${PL} d="${arco(r, t)}" stroke-opacity=".42" stroke-width="26" stroke-linecap="butt"/>` : ""}
        <path d="${arco(ri, 1)}" stroke-opacity=".12" stroke-width="8" stroke-linecap="butt"/>
        ${tm > 0.005 ? `<path class="a-draw" ${ix(3)} ${PL} d="${arco(ri, tm)}" stroke-opacity=".4" stroke-width="8" stroke-linecap="butt"/>` : ""}${marcas}
        <path d="M${cx - r - 60} ${cy + 1}H${cx + r + 60}" stroke-opacity=".22"/>
        <path class="a-fade" ${ix(5)} d="M${cx} ${cy}L${pt(ang(t), r - 22)}" stroke-opacity=".62" stroke-width="3.5"/><circle class="a-pop" ${ix(6)} cx="${cx}" cy="${cy}" r="11" fill="currentColor" fill-opacity=".5" stroke="none"/>
        <circle cx="${cx}" cy="${cy}" r="4" fill="currentColor" fill-opacity=".9" stroke="none"/>`); }
    case "dia": { // calendario del mes: una casilla por día, más intensa cuanto más se gastó ese día
      const { y, m, dias } = D.cal, ini = (new Date(y, m, 1).getDay() + 6) % 7, nd = dias.length, mx = Math.max(1, ...dias), hoy = new Date();
      let s = ""; for (let d = 0; d < nd; d++) { const k = ini + d, c = k % 7, f = Math.floor(k / 7), x = 15 + c * 54, yy = 136 + f * 56;
        const es = hoy.getFullYear() === y && hoy.getMonth() === m && hoy.getDate() === d + 1;
        s += `<rect class="a-pop" ${ix(c + f)} x="${x}" y="${yy}" width="46" height="46" rx="10" fill="currentColor" fill-opacity="${n1(0.05 + 0.5 * Math.max(0, dias[d] / mx))}" stroke-opacity="${es ? 0.9 : 0.28}" stroke-width="${es ? 2 : 1}"/>`; }
      return lienzo(s); }
    case "analisis": { // anillo de gasto por categoría con su proporción real
      let a0 = -Math.PI / 2; const cx = 200, cy = 300, r = 132; const arcos = D.cats.map(([, p], i) => { const a1 = a0 + p * 2 * Math.PI, e = Math.min(0.05, (a1 - a0) / 3);
        const d = `M${n1(cx + r * Math.cos(a0 + e))} ${n1(cy + r * Math.sin(a0 + e))}A${r} ${r} 0 ${a1 - a0 - 2 * e > Math.PI ? 1 : 0} 1 ${n1(cx + r * Math.cos(a1 - e))} ${n1(cy + r * Math.sin(a1 - e))}`; a0 = a1;
        return `<path class="a-draw" ${ix(i)} ${PL} d="${d}" stroke-opacity="${n1(0.5 - i * 0.08)}" stroke-width="44" stroke-linecap="butt"/>`; }).join("");
      return lienzo(`<g class="a-spin">${arcos}</g><circle class="a-draw" ${ix(2)} ${PL} cx="${cx}" cy="${cy}" r="178" stroke-opacity=".3" stroke-dasharray="2 7"/><circle cx="${cx}" cy="${cy}" r="88" stroke-opacity=".25"/>`); }
    case "plan": { // gasto de cada mes del año en barras, con la línea de la media
      const v = D.bars.length ? D.bars : [0.5, 0.7, 0.4, 0.8, 0.6, 0.9, 0.55, 0.75, 0.65, 0.85, 0.5, 0.7], med = v.reduce((a, b) => a + b, 0) / v.length, bw = 360 / 12;
      return lienzo(v.map((h, i) => `<rect class="a-grow" ${ix(i)} x="${n1(22 + i * bw)}" y="${n1(466 - h * 300)}" width="${n1(bw - 9)}" height="${n1(h * 300)}" rx="5" fill="currentColor" fill-opacity="${i === v.length - 1 ? 0.42 : 0.2}" stroke-opacity=".3"/>`).join("")
        + `<path class="a-draw" ${ix(4)} ${PL} d="M14 ${n1(466 - med * 300)}H386" stroke-opacity=".55" stroke-dasharray="1"/><path d="M14 467H386" stroke-opacity=".35"/>`); }
    case "inv": { // curvas de evolución que suben, con velas
      const vel = [[70, 380, 34], [120, 350, 46], [170, 330, 30], [220, 284, 52], [270, 262, 40], [320, 216, 50], [366, 196, 36]];
      return lienzo(`<path d="M0 460 C 110 450, 190 330, 400 170 V480 H0Z" fill="currentColor" fill-opacity=".07" stroke="none"/>
        <path class="a-draw" ${ix(0)} ${PL} d="M0 460 C 110 450, 190 330, 400 170" stroke-opacity=".6" stroke-width="2"/><path class="a-draw" ${ix(2)} ${PL} d="M0 420 C 120 410, 220 340, 400 270" stroke-opacity=".35"/>
        <path class="a-draw" ${ix(4)} ${PL} d="M0 470 L400 330" stroke-opacity=".25" stroke-dasharray="4 8"/>
        ${vel.map(([x, y, h], i) => `<g class="a-grow" ${ix(i + 1)}><path d="M${x} ${y - 16}v${h + 32}" stroke-opacity=".45"/><rect x="${x - 8}" y="${y}" width="16" height="${h}" rx="3" fill="currentColor" fill-opacity="${i % 3 === 1 ? 0.12 : 0.3}" stroke-opacity=".45"/></g>`).join("")}`); }
    case "datos": { // espiral de sincronización con dos flechas circulares
      let s = ""; for (let i = 0; i < 120; i++) { const a = i * 2.4, r = 16 * Math.sqrt(i); s += `<circle class="a-pulse" ${ix(i % 12)} cx="${n1(200 + r * Math.cos(a))}" cy="${n1(300 + r * Math.sin(a))}" r="${i % 7 ? 2.6 : 4}" fill="currentColor" fill-opacity="${n1(0.25 + (i % 5) * 0.1)}" stroke="none"/>`; }
      return lienzo(`<g class="a-spin-slow">${s}</g><path class="a-draw" ${ix(1)} ${PL} d="M80 300a120 120 0 0 1 205-85M320 300a120 120 0 0 1-205 85" stroke-opacity=".45" stroke-width="2"/>
        <path class="a-fade" ${ix(4)} d="M268 196l18 19-26 4M132 404l-18-19 26-4" stroke-opacity=".55" stroke-width="2"/>`); }
  }
  return "";
}

function datos() {
  const E = S.E, now = new Date(), y = now.getFullYear();
  const Y = E.year(y), mt = Y.months.filter((m) => !m.fut);
  const gasCat = new Map(); for (const x of E.L) if (x.y === y && E.isGas(x)) gasCat.set(x.categoria || "Otros", (gasCat.get(x.categoria || "Otros") || 0) + x.imp);
  const totG = [...gasCat.values()].reduce((a, b) => a + b, 0) || 1;
  const cats = [...gasCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, v]) => [n, v / totG]);
  const resto = 1 - cats.reduce((s, c) => s + c[1], 0); if (resto > 0.01) cats.push(["Resto", resto]);
  const maxG = Math.max(1, ...mt.map((m) => m.gas));
  // Calendario del panel «Día a día»: gasto de cada día del mes en curso (o del último mes con gastos de este año)
  let cm = now.getMonth(); if (!(mt[cm]?.gas > 0)) for (let k = mt.length - 1; k >= 0; k--) if (mt[k].gas > 0) { cm = k; break; }
  const dias = Array(new Date(y, cm + 1, 0).getDate()).fill(0); for (const x of E.L) if (x.y === y && x.m === cm && E.isGas(x)) dias[+x.fecha.slice(8, 10) - 1] += x.imp;
  return {
    pat: eur(E.patrimonioDay(E.today)), aho: eur(mt.reduce((s, m) => s + m.aho, 0)), tasa: Y.tasa, tasaMes: [...mt].reverse().find((m) => m.tasa != null)?.tasa ?? null,
    cats: cats.length ? cats : [["", 1]], serie: mt.map((m) => m.pfin).filter((v) => v != null), bars: mt.map((m) => m.gas / maxG), cal: { y, m: cm, dias },
  };
}

// ---- «Este mes» (2.28.0): ingresos, gastos y no procesables del mes en curso, del día 1 al último día del mes (incluidas las
// anotaciones con fecha futura dentro del mes), igual que Movimientos › Mes, para que la tarjeta y la pantalla a la que lleva coincidan;
// con los criterios de la app:
// ingresos y gastos con E.totals (E.isIng / E.isGas: efecto en el patrimonio «Suma» / «Resta», sin no procesables) y, para los
// no procesables, la suma de importes de los movimientos cuyo concepto tiene la transacción «No procesable» (como el filtro
// «Transacción» del Registro y de Análisis), sin los de importe no válido. Un traspaso completo cuenta sus dos partes.
function mesActual() {
  const E = S.E, hoy = E.today, a = `${hoy.slice(0, 8)}01`, [yy, mm] = hoy.split("-").map(Number), b = `${hoy.slice(0, 8)}${String(new Date(yy, mm, 0).getDate()).padStart(2, "0")}`, T = E.totals(a, b);
  const np = Math.round(E.range(a, b).filter((x) => x.tr === "No procesable" && x.imp > 0).reduce((s, x) => s + x.imp, 0) * 100) / 100;
  return { mes: MESES[+hoy.slice(5, 7) - 1], ing: T.ing, gas: T.gas, aho: T.aho, np };
}
// Quesito (anillo) de tres partes; circunferencia 100 (r = 15,915) para que cada trazo mida su porcentaje
function quesito(M) {
  const tot = M.ing + M.gas + M.np, partes = [["ing", M.ing], ["gas", M.gas], ["np", M.np]].filter(([, v]) => v > 0), hueco = partes.length > 1 ? 1.4 : 0;
  let acc = 0; const arcos = tot > 0 ? partes.map(([k, v], i) => { const p = (v / tot) * 100, largo = Math.max(0.6, p - hueco), o = 25 - acc; acc += p;
    return `<circle class="mq-arc mq-${k}" cx="21" cy="21" r="15.915" pathLength="100" stroke-dasharray="${largo.toFixed(2)} ${(100 - largo).toFixed(2)}" stroke-dashoffset="${o.toFixed(2)}" style="--i:${i}"/>`; }).join("") : "";
  return `<svg viewBox="0 0 42 42" aria-hidden="true"><circle class="mq-pista" cx="21" cy="21" r="15.915"/>${arcos}</svg>`;
}
function tarjetaMes() {
  const M = mesActual(), vacio = !(M.ing || M.gas || M.np), corto = M.mes.slice(0, 3).toUpperCase();
  const fila = (k, t, v) => `<span class="mq-f mq-${k}"><i aria-hidden="true"></i><span class="mq-l">${t}</span><span class="amt">${eur(v)}</span></span>`;
  const etiqueta = vacio ? `Este mes, ${M.mes.toLowerCase()}: sin movimientos todavía. Abrir Movimientos, Mes.`
    : `Este mes, ${M.mes.toLowerCase()}: ingresos ${eur(M.ing)}, gastos ${eur(M.gas)}, no procesables ${eur(M.np)}; ahorro neto ${seur(M.aho)}. Abrir Movimientos, Mes.`;
  return `<a class="mn-card mn-mes${vacio ? " mq-vacio" : ""}" href="#/movimientos/mes" aria-label="${esc(etiqueta)}">
    <span class="mq-ring">${quesito(M)}<em aria-hidden="true">${corto}</em></span>
    <span class="mq-txt" aria-hidden="true"><span class="mq-t">Este mes · ${esc(M.mes.toLowerCase())}</span>
      ${vacio ? `<span class="mq-nada">Sin movimientos todavía</span><span class="mq-pie">Pulse para ver el mes</span>`
        : `<span class="mq-lg">${fila("ing", "Ingresos netos", M.ing)}${fila("gas", "Gastos netos", M.gas)}${fila("np", "No procesables", M.np)}</span>
      <span class="mq-pie">Ahorro neto <span class="amt ${M.aho < 0 ? "mq-neg" : "mq-pos"}">${seur(M.aho)}</span></span>`}</span></a>`;
}

// ---- fondo del menú: gráficas lineales que se desplazan muy despacio (capas SVG que solo se mueven con transform, en su propia capa de composición).
// Cada capa animada mide el doble del ancho y su dibujo se repite a mitad de camino (periodo de 1440), así el desplazamiento es continuo y sin saltos.
function fondoMenu() {
  const Wf = 2880, Hf = 500, curva = (base, amp, fases, paso = 24) => { let d = "";
    for (let x = 0; x <= Wf; x += paso) { const t = (x / 1440) * 2 * Math.PI; const y = base - amp * fases.reduce((s, [k, a, f]) => s + a * Math.sin(k * t + f), 0); d += `${x ? "L" : "M"}${x} ${y.toFixed(1)}`; } return d; };
  const yc = (base, amp, fases, x) => { const t = (x / 1440) * 2 * Math.PI; return (base - amp * fases.reduce((s, [k, a, f]) => s + a * Math.sin(k * t + f), 0)).toFixed(1); };
  const capa = (cls, inner) => `<svg class="mn-fx ${cls}" viewBox="0 0 ${Wf} ${Hf}" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`;
  const barras = Array.from({ length: 96 }, (_, i) => { const x = i * 30 + 8, h = 40 + 60 * (0.5 + 0.5 * Math.sin((i % 48) / 48 * 2 * Math.PI * 3 + 1)) + 30 * (0.5 + 0.5 * Math.sin((i % 48) / 48 * 2 * Math.PI * 7)); return `<rect x="${x}" y="${Hf - h}" width="6" height="${h.toFixed(1)}" rx="2"/>`; }).join("");
  const rejilla = [100, 200, 300, 400].map((y) => `<path d="M0 ${y}H1440"/>`).join("") + Array.from({ length: 13 }, (_, i) => `<path d="M${i * 120} 0V${Hf}" stroke-dasharray="2 10"/>`).join("");
  const F1 = [[1, 1, 0.3], [3, 0.45, 1.2], [5, 0.2, 2.1]], F2 = [[2, 1, 2.2], [4, 0.4, 0.4], [7, 0.15, 1]], F3 = [[1, 0.8, 4], [6, 0.3, 0.8]];
  const puntos = Array.from({ length: 24 }, (_, i) => { const x = i * 120 + 60; return `<circle cx="${x}" cy="${yc(250, 70, F1, x)}" r="${i % 3 ? 3 : 4.5}"/>`; }).join("");
  // Tres capas: la rejilla quieta, y dos capas que se desplazan en sentidos opuestos y a distinta velocidad (paralaje)
  return `<div class="mn-bgfx" aria-hidden="true"><svg class="mn-fx fx-rej" viewBox="0 0 1440 ${Hf}" preserveAspectRatio="none" aria-hidden="true">${rejilla}</svg>
    ${capa("fx-a", `<g class="fx-bar">${barras}</g><path class="fx-l1" d="${curva(250, 70, F1)}"/><g class="fx-pt">${puntos}</g>`)}
    ${capa("fx-b", `<path class="fx-l2" d="${curva(330, 55, F2)}"/><path class="fx-l3" d="${curva(170, 40, F3)}" stroke-dasharray="6 10"/>`)}</div>`;
}

export function renderMenu(view) {
  const D = datos(), acc = auth.account(), nombre = (acc?.name || "").split(" ")[0];
  const h = new Date().getHours(), saludo = h < 7 ? "Buenas noches" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
  // 2.28.0: zona fija (.mn-top: fondo animado, título, saludo, buscador y las tres tarjetas) y debajo la zona que se desplaza (paneles
  // o resultados de la búsqueda), que pasa por debajo de la fija (position: sticky en styles.css).
  view.innerHTML = `<div class="mn-top">${fondoMenu()}<div class="mn">
    <div class="mn-head"><div><h1>Menú principal</h1><p>${saludo}${nombre ? ", " + esc(nombre) : ""}. ¿Qué quiere consultar?</p></div>
      <div class="mn-tools"><label class="mn-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="mn-q" placeholder="Búsqueda" value="${esc(filtro)}" autocomplete="off"></label>
      <button id="mn-sort" class="mn-round" title="${orden === "seccion" ? "Ordenar alfabéticamente" : "Ordenar por sección"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 20V4M3 8l4-4 4 4M14 6h7M14 12h5M14 18h3"/></svg></button></div></div>
    <a class="mn-new" href="#anotar" aria-label="Nueva anotación"><span aria-hidden="true">＋</span> Nueva anotación</a>
    <div class="mn-quick">
      ${tarjetaMes()}
      <a class="mn-card mn-card-pat" href="#/analisis/patrimonio"><span class="mn-deco mn-deco-pat" aria-hidden="true">${svg(spark(D.serie.length > 1 ? D.serie : [3, 4, 3.6, 5, 5.4, 6.2, 6, 7.4]))}</span><i>◆</i><b>Patrimonio ${esc(D.pat)}</b><small>Ahorro ${new Date().getFullYear()}: ${esc(D.aho)}</small></a>
    </div></div></div>
  <div class="mn-band"></div>
  <div class="mn mn-gridwrap"><div class="mn-grid" id="mn-grid"></div></div>`;
  const tactil = matchMedia("(hover: none)").matches; let vista = null;
  const reanima = (s) => { s.classList.remove("rep"); void s.offsetWidth; s.classList.add("rep"); };
  const pinta = () => {
    const q = filtro.trim().toLowerCase();
    view.querySelector(".mn")?.classList.toggle("mn-buscando", !!q);   // con búsqueda se ocultan las tarjetas rápidas y el botón de orden (styles.css)
    // Con texto en el buscador: búsqueda global (secciones, cuentas, inversiones, conceptos, movimientos, ayuda…)
    if (q) { const secciones = TILES.map(([k, titulo, sub, href, , , desc]) => ({ k, titulo, sub, desc, href }));
      $("#mn-grid").innerHTML = htmlResultados(buscar(filtro, { secciones }), filtro, ico); return; }
    let list = TILES.filter(([, a, b]) => !q || `${a} ${b}`.toLowerCase().includes(q));
    if (orden === "alfa") list = [...list].sort((x, y) => `${x[1]} ${x[2]}`.localeCompare(`${y[1]} ${y[2]}`, "es"));
    // En su panel, cada fila lleva el nombre de la pestaña; en la lista alfabética, «Entrada · Pestaña»
    const tile = ([k, a, b, href, g, , desc], i = 0, solo = false) => `<a class="mn-tile g-${g}" data-k="${k}" href="${href}" style="--i:${i}"><div class="mn-prev" aria-hidden="true"><span class="mn-ico a-${ANIM[k] || "late"}">${ico(k, 22)}</span></div><div class="mn-txt"><div class="mn-lab">${solo ? esc(b) : `${esc(a)} <em>·</em> ${esc(b)}`}</div><div class="mn-sub">${esc(desc)}</div></div>${CHEV}</a>`;
    // Por entradas y sin búsqueda: un panel por entrada con su título y su pregunta; si no, una sola lista
    $("#mn-grid").innerHTML = !list.length ? `<p class="mn-empty">Ninguna sección coincide con «${esc(filtro)}».</p>`
      : orden === "seccion" && !q ? ENTRADAS.map((e, n) => { const g = GRUPO_DE[e.k], xs = list.filter((x) => x[5] === e.k); return xs.length ? `<section class="mn-sec g-${g}" data-entrada="${e.k}" style="--s:${n}"><div class="mn-deco mn-sbg" aria-hidden="true">${fondo(g, D)}</div><div class="mn-shead"><h2 class="mn-gh"><span class="mn-gdot" aria-hidden="true"></span>${esc(e.t)}<span class="mn-gn">${xs.length}</span></h2><small class="mn-gq">${esc(e.q)}</small></div><div class="mn-gg">${xs.map((x, i) => tile(x, i, true)).join("")}</div></section>` : ""; }).join("")
      : `<section class="mn-sec"><div class="mn-gg">${list.map((x, i) => tile(x, i)).join("")}</div></section>`;
    // En pantallas táctiles (sin ratón) cada ilustración se anima una vez al aparecer el panel en pantalla
    if (tactil && "IntersectionObserver" in window) { vista?.disconnect(); vista = new IntersectionObserver((es) => { for (const x of es) if (x.isIntersecting) { vista.unobserve(x.target); reanima(x.target); } }, { threshold: 0.35 });
      view.querySelectorAll(".mn-sec:has(>.mn-sbg)").forEach((s) => vista.observe(s)); }
  };
  pinta();
  // Altura de la zona fija en --mn-fijo (styles.css la usa en scroll-padding-top: un elemento enfocado con el teclado no queda tapado)
  const top = view.querySelector(".mn-top"), fija = () => document.documentElement.style.setProperty("--mn-fijo", `${Math.round(top.getBoundingClientRect().height)}px`);
  fija(); if ("ResizeObserver" in window) { view._mnRO?.disconnect(); view._mnRO = new ResizeObserver(fija); view._mnRO.observe(top); }
  // «Anotar» y la última anotación se abren en ventana emergente, sin salir del menú
  // (#view es persistente: el oyente se pone una sola vez y solo actúa sobre los enlaces del menú)
  // Al entrar el puntero en un panel (o en la tarjeta de patrimonio) su ilustración se vuelve a animar una vez (clase .rep; ver styles.css)
  // También al enfocar con el teclado una fila del panel. En táctil, el toque genera «pointerover» y la anima igual.
  if (!view._mnRep) { view._mnRep = true; view.addEventListener("pointerover", (e) => { const s = e.target.closest?.(".mn-sec, .mn-card-pat"); if (!s || s.contains(e.relatedTarget)) return; reanima(s); });
    view.addEventListener("focusin", (e) => { const s = e.target.closest?.(".mn-sec"); if (s && !s.contains(e.relatedTarget)) reanima(s); });
    // El fondo animado se detiene con la aplicación en segundo plano
    document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("mn-pausa", document.hidden)); }
  if (!view._mnClick) { view._mnClick = true; view.addEventListener("click", (e) => { const a = e.target.closest('.mn a[href="#anotar"], .mn a[data-edit], .mn-gridwrap a[href="#anotar"], .bs a[data-edit]'); if (!a) return; e.preventDefault(); a.dataset.edit ? ctx.editar(a.dataset.edit) : ctx.anotar(); }); }
  $("#mn-q").addEventListener("input", (e) => { filtro = e.target.value; pinta(); });
  // Intro en el buscador abre el primer resultado (como un clic: los movimientos se abren en su ventana de edición)
  $("#mn-q").addEventListener("keydown", (e) => { if (e.key !== "Enter" || e.isComposing) return; const a = $("#mn-grid .bs-it"); if (a) { e.preventDefault(); a.click(); } });
  $("#mn-sort").onclick = () => { orden = orden === "seccion" ? "alfa" : "seccion"; pinta(); $("#mn-sort").title = orden === "seccion" ? "Ordenar alfabéticamente" : "Ordenar por sección"; };
}
