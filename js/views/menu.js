// Menú de inicio: pantalla de entrada con accesos rápidos y un mosaico de secciones.
// Las secciones se agrupan (Día a día, Análisis, Planificación, Inversión y vivienda, Datos y ajustes) en listas con icono, título y descripción.
import { $, esc, eur, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { auth } from "../auth.js";
import { buscar, htmlResultados } from "../buscar.js";

const I = {   // iconos (trazo 24×24)
  inicio: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6",
  anotar: "M12 5v14M5 12h14",
  registro: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  general: "M21 12a9 9 0 1 1-9-9v9z M15 3.5A9 9 0 0 1 20.5 9H15z",
  bancos: "M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18M12 3l9 5H3z",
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
};
const ico = (k, s = 30) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path pathLength="1" d="${I[k]}"/></svg>`;
// Microanimación de cada icono al pasar el ratón, enfocar o pulsar la fila (clases a-* en styles.css; solo CSS)
const ANIM = { inicio: "salta", anotar: "gira90", registro: "hoja", mes: "hoja", importar: "baja", avisos: "campana", general: "tarta", bancos: "salta", patrimonio: "dibuja",
  indicadores: "aguja", presupuesto: "late", ahorro: "dibuja", metas: "diana", prevision: "dibuja", periodicos: "gira", inversion: "crece", hipotecas: "salta", renta: "hoja",
  cuentas: "desliza", conceptos: "balancea", suscripciones: "gira", diario: "hoja", sincro: "sube" };

const TILES = [
  ["inicio", "Inicio", "Resumen", "#/inicio"], ["anotar", "Anotar", "Movimientos", "#anotar"], ["registro", "Registro contable", "", "#/movimientos"], ["mes", "Vista mensual", "", "#/mes"], ["importar", "Importar extracto", "", "#/importar"],
  ["general", "Análisis", "General", "#/analisis/general"], ["bancos", "Análisis", "Bancos", "#/analisis/bancos"], ["patrimonio", "Análisis", "Patrimonio", "#/analisis/patrimonio"],
  ["inversion", "Inversión", "", "#/inversion"], ["presupuesto", "Presupuesto", "", "#/presupuesto"], ["ahorro", "Plan de ahorro", "", "#/ahorro"], ["metas", "Metas de ahorro", "", "#/metas"], ["prevision", "Previsión de saldo", "", "#/prevision/saldo"], ["periodicos", "Pagos periódicos", "", "#/prevision/periodicos"], ["indicadores", "Indicadores", "", "#/indicadores"],
  ["hipotecas", "Gestiones Hipotecarias", "", "#/hipotecas"], ["renta", "Resumen para la Renta", "", "#/renta"], ["avisos", "Avisos", "", "#/avisos"], ["cuentas", "Base de datos", "Cuentas", "#/datos/cuentas"], ["conceptos", "Base de datos", "Conceptos", "#/datos/conceptos"],
  ["suscripciones", "Base de datos", "Suscripciones", "#/datos/suscripciones"], ["diario", "Diario", "", "#/diario"], ["sincro", "Ajustes", "Sincronización", "#/ajustes/sincronizacion"],
];
// Grupos del menú (en el orden por secciones) y una línea de descripción por sección
const GRUPOS = [["dia", "Día a día", ["inicio", "anotar", "registro", "mes", "importar", "avisos"]], ["analisis", "Análisis", ["general", "bancos", "patrimonio", "indicadores"]],
  ["plan", "Planificación", ["presupuesto", "ahorro", "metas", "prevision", "periodicos"]], ["inv", "Inversión y vivienda", ["inversion", "hipotecas", "renta"]], ["datos", "Datos y ajustes", ["cuentas", "conceptos", "suscripciones", "diario", "sincro"]]];
const GRUPO = Object.fromEntries(GRUPOS.flatMap(([g, , ks]) => ks.map((k) => [k, g])));
const DESC = { inicio: "Resumen del año y del mes", anotar: "Gasto, ingreso, traspaso o inversión", registro: "Todos los movimientos, con filtros", mes: "Gastos e ingresos de cada mes",
  importar: "Extractos CSV, Excel o Norma 43", avisos: "Pagos próximos y alertas", general: "Gasto e ingreso por categoría", bancos: "Saldos y movimientos por cuenta",
  patrimonio: "Evolución de su patrimonio", indicadores: "Su salud financiera en cifras", presupuesto: "Presupuesto del año próximo", ahorro: "Cuánto apartar cada mes",
  metas: "Objetivos de ahorro", prevision: "Saldo de los próximos 90 días", periodicos: "Recibos y cargos que se repiten", inversion: "Cartera, aportaciones y resultados",
  hipotecas: "Ofertas, euríbor y capacidad de compra", renta: "Datos para la declaración", cuentas: "Bancos, efectivo y brókeres", conceptos: "Conceptos y categorías",
  suscripciones: "Pagos recurrentes", diario: "Actividad y sincronizaciones", sincro: "OneDrive y dispositivos" };
const CHEV = `<svg class="mn-chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
// Ilustración de la cabecera de cada panel
const DECO = { dia: "mes", analisis: "general", plan: "presupuesto", inv: "inversion", datos: "sincro" };
let orden = "seccion", filtro = "";

// ---- ilustraciones animadas (recuperadas de la 2.24.0): cada panel lleva la de su grupo en la cabecera, la tarjeta de patrimonio su línea
const W = 280, H = 170, st = 'stroke="rgba(0,60,50,0.36)" fill="none" stroke-width="2.5"', tx = 'fill="rgba(178,74,13,0.8)" font-family="CF Sans, Arial, sans-serif" font-weight="700"';
const svg = (inner) => `<svg class="deco" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
// Animaciones al pasar el ratón (clases en styles.css): a-draw dibuja el trazo, a-grow hace crecer barras, a-pop hace aparecer
// con rebote, a-slide desliza, a-rise sube, a-fade funde, a-spin gira el conjunto y a-pulse late. --i escalona los elementos.
const ix = (i) => `style="--i:${i}"`, PL = 'pathLength="1"';
function spark(vals, y0 = 30, y1 = 150) {
  if (vals.length < 2) return "";
  const mn = Math.min(...vals), mx = Math.max(...vals), sp = mx - mn || 1;
  const pts = vals.map((v, i) => [10 + (i * (W - 20)) / (vals.length - 1), y1 - ((v - mn) / sp) * (y1 - y0)]);
  return `<polyline class="a-draw" ${PL} points="${pts.map((p) => p.join(",")).join(" ")}" ${st}/>${pts.map(([x, y], i) => `<circle class="a-pop" ${ix(i + 3)} cx="${x}" cy="${y}" r="3.5" fill="rgba(0,60,50,0.6)"/>`).join("")}`;
}
function deco(k, D) {
  const d = new Date();
  switch (k) {
    case "inicio": return svg(`<g class="a-rise" ${ix(0)}><text x="14" y="40" ${tx} font-size="12">PATRIMONIO</text><text x="14" y="62" ${tx} font-size="20">${esc(D.pat)}</text></g><g class="a-rise" ${ix(3)}><text x="190" y="140" ${tx} font-size="12">AHORRO</text><text x="190" y="160" ${tx} font-size="16">${esc(D.aho)}</text></g>
      <path class="a-draw" ${PL} d="M14 128 L60 112 L96 120 L140 92" ${st}/>`);
    case "anotar": return svg([40, 85, 130].map((y, i) => `<path class="a-draw" ${ix(i)} ${PL} d="M24 ${y - 12}l-8 14h8l-6 14" ${st}/><rect class="a-slide" ${ix(i + 1)} x="52" y="${y - 6}" width="${120 + (y % 70)}" height="12" rx="6" fill="rgba(0,60,50,0.21)"/>`).join(""));
    case "registro": return svg([-1, 1].map((o, i) => `<g class="${i ? "a-slide-r" : "a-slide"}" ${ix(i)}><rect x="${i ? 196 : 4}" y="44" width="80" height="80" rx="14" fill="rgba(0,60,50,0.16)"/><text x="${i ? 236 : 44}" y="98" text-anchor="middle" ${tx} font-size="28">${new Date(d.getFullYear(), d.getMonth(), d.getDate() + o).getDate()}</text></g>`).join("") + `<text class="a-fade" x="140" y="26" text-anchor="middle" ${tx} font-size="18">${MESES[d.getMonth()].slice(0, 3).toLowerCase()}</text>`);
    case "general": { let a0 = -Math.PI / 2; const cx = 140, cy = 85, r = 70; const arcos = [], labs = [];
      D.cats.forEach(([n, p], i) => { const a1 = a0 + p * 2 * Math.PI; const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1 - 0.04), y1 = cy + r * Math.sin(a1 - 0.04);
        arcos.push(`<path class="a-draw" ${ix(i)} ${PL} d="M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}" stroke="rgba(0,60,50,${0.22 + i * 0.1})" stroke-width="22" fill="none"/>`);
        labs.push(`<text class="a-fade" ${ix(i + 4)} x="${cx + (r + 22) * Math.cos((a0 + a1) / 2)}" y="${cy + (r + 22) * Math.sin((a0 + a1) / 2)}" text-anchor="middle" ${tx} font-size="11">${Math.round(p * 100)}%</text>`); a0 = a1; });
      return svg(`<g class="a-spin">${arcos.join("")}</g>${labs.join("")}`); }
    case "bancos": if (!D.ent.length) return svg([0, 1, 2, 3, 4].map((i) => `<path class="a-draw" ${ix(i)} ${PL} d="M${18 + i * 52} 70l22-14 22 14M${22 + i * 52} 74v40M${36 + i * 52} 74v40M${50 + i * 52} 74v40M${16 + i * 52} 118h48" ${st}/>`).join(""));
      return svg(D.ent.slice(0, 5).map((e, i) => `<g class="a-pop" ${ix(i)}><circle cx="${30 + i * 55}" cy="85" r="22" fill="rgba(0,60,50,${i === 2 ? 0 : 0.18})"/><text x="${30 + i * 55}" y="91" text-anchor="middle" ${tx} font-size="15">${esc(e.slice(0, 2).toUpperCase())}</text></g>`).join(""));
    case "patrimonio": return svg(spark(D.serie.length > 1 ? D.serie : [3, 4, 3.6, 5, 5.4, 6.2, 6, 7.4]));
    case "inversion": return svg(`<path class="a-draw" ${ix(0)} ${PL} d="M0 150 C 70 140, 120 40, 280 20" ${st}/><path class="a-draw" ${ix(2)} ${PL} d="M0 120 C 90 120, 150 90, 280 60" ${st}/><path class="a-draw" ${ix(4)} ${PL} d="M0 160 L 280 90" ${st} stroke-width="1.5"/>
      ${[[60, 128, 18], [110, 96, 26], [160, 84, 22], [210, 60, 30]].map(([x, y, h], i) => `<g class="a-grow" ${ix(i + 2)}><path d="M${x} ${y - 12}v${h + 24}" ${st} stroke-width="1.5"/><rect x="${x - 6}" y="${y}" width="12" height="${h}" rx="2" fill="rgba(0,60,50,0.3)"/></g>`).join("")}`);
    case "presupuesto": return svg((D.bars.length ? D.bars : [0.5, 0.7, 0.4, 0.8, 0.6, 0.9, 0.55, 0.75, 0.65, 0.85, 0.5, 0.7]).map((v, i) => `<rect class="a-grow" ${ix(i)} x="${16 + i * 22}" y="${150 - v * 110}" width="14" height="${v * 110}" rx="3" fill="rgba(0,60,50,0.26)"/>`).join("") + `<path class="a-draw" ${ix(6)} ${PL} d="M10 62 H272" ${st} stroke-dasharray="1" stroke-width="2"/>`);
    case "ahorro": return svg([0, 1, 2, 3, 4, 5].map((i) => `<rect class="a-grow" ${ix(i)} x="${22 + i * 40}" y="${40 + i * 16}" width="26" height="${110 - i * 16}" rx="3" fill="rgba(0,60,50,${0.3 - i * 0.03})"/>`).join("")
      + `<path class="a-draw" ${ix(3)} ${PL} d="M20 30 L250 112" ${st} stroke-dasharray="1"/><g class="a-pop" ${ix(6)}><circle cx="236" cy="52" r="20" ${st}/><text x="236" y="58" text-anchor="middle" ${tx} font-size="16">€</text></g>`);
    case "indicadores": { const ax = 140 + 90 * Math.cos(Math.PI * (1 - D.salud)), ay = 140 - 90 * Math.sin(Math.PI * (1 - D.salud));
      return svg(`<path class="a-draw" ${PL} d="M50 140 A 90 90 0 0 1 230 140" ${st} stroke-width="14"/><path class="a-draw" ${ix(3)} ${PL} d="M50 140 A 90 90 0 0 1 ${ax} ${ay}" stroke="rgba(255,106,19,.8)" stroke-width="14" fill="none"/>`); }
    case "mes": { const c = [0, 1, 2, 3, 4, 5, 6]; return svg(c.map((i) => c.slice(0, 4).map((j) => `<rect class="a-pop" ${ix(i + j)} x="${22 + i * 34}" y="${30 + j * 30}" width="26" height="22" rx="5" fill="rgba(0,60,50,${0.1 + ((i * 7 + j * 3) % 5) * 0.06})"/>`).join("")).join("") + `<text class="a-fade" ${ix(8)} x="140" y="160" text-anchor="middle" ${tx} font-size="13">${esc(D.mesTxt)}</text>`); }
    case "importar": return svg([0, 1, 2, 3, 4].map((i) => `<line class="a-draw" ${ix(i)} x1="40" y1="${40 + i * 22}" x2="${150 + (i % 3) * 30}" y2="${40 + i * 22}" ${st}/>`).join("") + `<path class="a-draw" ${ix(5)} d="M220 40v70M200 92l20 20 20-20" ${st}/>`);
    case "prevision": return svg(`<path class="a-draw" ${ix(0)} d="M20 120 L80 100 L130 110 L180 80" ${st}/><path class="a-draw" ${ix(1)} d="M180 80 L260 50" ${st} stroke-dasharray="6 6"/><line x1="180" y1="30" x2="180" y2="150" stroke="rgba(178,74,13,0.5)" stroke-width="1.5" stroke-dasharray="3 5"/>`);
    case "periodicos": return svg([0, 1, 2, 3, 4, 5].map((i) => `<rect class="a-grow" ${ix(i)} x="${30 + i * 38}" y="80" width="22" height="50" rx="4" fill="rgba(0,60,50,${i === 5 ? 0.42 : 0.18})"/>`).join(""));
    case "metas": return svg(`<circle class="a-draw" ${ix(0)} cx="140" cy="85" r="60" ${st}/><circle class="a-draw" ${ix(1)} cx="140" cy="85" r="38" ${st}/><circle class="a-pop" ${ix(2)} cx="140" cy="85" r="14" fill="rgba(178,74,13,0.55)"/>`);
    case "renta": return svg([0, 1, 2, 3].map((i) => `<line class="a-draw" ${ix(i)} x1="70" y1="${45 + i * 25}" x2="${210 - (i % 2) * 40}" y2="${45 + i * 25}" ${st}/>`).join("") + `<text class="a-fade" ${ix(5)} x="140" y="160" text-anchor="middle" ${tx} font-size="13">IRPF</text>`);
    case "avisos": return svg(`<circle class="a-pop" ${ix(0)} cx="140" cy="80" r="46" fill="rgba(0,60,50,0.1)"/><circle class="a-pop" ${ix(1)} cx="140" cy="80" r="26" fill="rgba(178,74,13,0.25)"/>`);
    case "hipotecas": return svg([0, 1, 2, 3, 4].map((i) => `<path class="a-rise" ${ix(i)} d="M${10 + i * 58} 120l26-22 26 22v34h-52z" ${st}/>`).join("") + `<text class="a-fade" ${ix(5)} x="140" y="44" text-anchor="middle" ${tx} font-size="14">EURÍBOR ${esc(D.eur)}</text>`);
    case "cuentas": if (!D.ctas.length) return svg([0, 1].map((i) => `<g class="a-slide" ${ix(i)}><rect x="${24 + i * 130}" y="${40 + i * 14}" width="110" height="70" rx="10" ${st}/><path d="M${24 + i * 130} ${62 + i * 14}h110" ${st}/></g>`).join(""));
      return svg(D.ctas.slice(0, 4).map((c, i) => `<g class="a-slide" ${ix(i)}><text x="16" y="${38 + i * 34}" ${tx} font-size="13">${esc(c[0])}</text><text x="264" y="${38 + i * 34}" text-anchor="end" ${tx} font-size="13">${esc(c[1])}</text></g>`).join(""));
    case "conceptos": return svg((D.conc.length ? D.conc : ["Supermercado", "Nómina", "Restaurantes", "Transporte", "Ocio", "Hogar"]).slice(0, 6).map((c, i) => `<g class="a-pop" ${ix(i)}><rect x="${(i % 2) * 140 + 10}" y="${20 + Math.floor(i / 2) * 48}" width="${Math.min(124, 20 + c.length * 7)}" height="28" rx="14" fill="rgba(0,60,50,0.21)"/><text x="${(i % 2) * 140 + 22}" y="${39 + Math.floor(i / 2) * 48}" ${tx} font-size="12">${esc(c.slice(0, 15))}</text></g>`).join(""));
    case "suscripciones": if (!D.subs.length) return svg(`<g class="a-spin"><circle cx="70" cy="85" r="40" ${st}/><path d="M70 45a40 40 0 0 1 38 28" ${st} stroke-width="6"/></g><g class="a-spin"><circle cx="210" cy="85" r="40" ${st}/><path d="M210 45a40 40 0 0 1 38 28" ${st} stroke-width="6"/></g>`);
      return svg(D.subs.slice(0, 4).map((s, i) => `<g class="a-slide" ${ix(i)}><text x="16" y="${38 + i * 34}" ${tx} font-size="13">${esc(s[0])}</text><text x="264" y="${38 + i * 34}" text-anchor="end" ${tx} font-size="13">${esc(s[1])}</text></g>`).join(""));
    case "diario": return svg((D.log.length ? D.log : ["09:12 sesion · Ordenador", "09:13 sync · 2 enviados", "12:40 actividad · Alta", "18:05 sync · 1 recibido", "21:30 sesion · Móvil"]).slice(0, 5).map((l, i) => `<text class="a-type" ${ix(i)} x="12" y="${30 + i * 30}" fill="rgba(0,60,50,0.47)" font-family="ui-monospace,monospace" font-size="13">${esc(l.slice(0, 34))}</text>`).join(""));
    case "sincro": { let s = ""; for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 6 * Math.sqrt(i); s += `<circle class="a-pulse" style="--i:${i % 12}" cx="${140 + r * Math.cos(a) * 1.6}" cy="${85 + r * Math.sin(a)}" r="2" fill="rgba(0,60,50,${0.18 + (i % 5) * 0.08})"/>`; } return svg(`<g class="a-spin-slow">${s}</g>`); }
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
  const ev0 = S.recs.filter((r) => r.tipo === "diario").sort((a, b) => (a.id < b.id ? 1 : -1))[0]?.items, ev = (Array.isArray(ev0) ? ev0 : []).filter((e) => e && typeof e === "object").slice(-5).reverse();
  return {
    mesTxt: MESES[now.getMonth()].toUpperCase() + " · GASTOS " + eur(mt[mt.length - 1]?.gas || 0),
    pat: eur(E.patrimonioDay(E.today)), aho: eur(mt.reduce((s, m) => s + m.aho, 0)),
    cats: cats.length ? cats : [["", 1]], ent: [...new Set(S.cat.cuentas.map((c) => c.entidad || c.nombre))].filter(Boolean),
    serie: mt.map((m) => m.pfin).filter((v) => v != null), bars: mt.map((m) => m.gas / maxG),
    salud: (() => { try { return Math.max(0, Math.min(1, S.kpiCache?.get(`${y}`)?.salud ?? 0.6)); } catch { return 0.6; } })(),
    eur: (() => { const v = Number(S.cat.ajustes.hipotecas?.euribor?.valor ?? 3.314); return (Number.isFinite(v) ? v : 3.314).toFixed(3).replace(".", ",") + " %"; })(),
    ctas: E.cuentas.filter((c) => c.estado !== "Baja").map((c) => [String(c.nombre ?? "").slice(0, 22), eur(c.saldo)]),
    conc: S.cat.conceptos.map((c) => c.nombre), subs: (E.subsActivas || []).map((s) => [String(s.nombre ?? "").slice(0, 22), eur(s.mensual || 0) + "/mes"]),
    log: ev.map((e) => `${String(e.t || "").slice(11, 16)} ${e.k}${e.desc ? " · " + e.desc : ""}`),
  };
}

export function renderMenu(view) {
  const D = datos(), acc = auth.account(), nombre = (acc?.name || "").split(" ")[0];
  const ult = S.recs.filter((r) => r.tipo === "registro" && !r.anulado).sort((a, b) => (`${b.fecha} ${esc(b.hora || "")}` > `${a.fecha} ${esc(a.hora || "")}` ? 1 : -1))[0];
  const h = new Date().getHours(), saludo = h < 7 ? "Buenas noches" : h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
  const fecha = (f) => { const [yy, mm, dd] = f.split("-"); return `${Number(dd)} ${MESES[Number(mm) - 1].slice(0, 3).toLowerCase()} '${yy.slice(2)}`; };
  view.innerHTML = `<div class="mn">
    <div class="mn-head"><div><h1>Menú principal</h1><p>${saludo}${nombre ? ", " + esc(nombre) : ""}. ¿Qué quiere consultar?</p></div>
      <div class="mn-tools"><label class="mn-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="mn-q" placeholder="Búsqueda" value="${esc(filtro)}" autocomplete="off"></label>
      <button id="mn-sort" class="mn-round" title="${orden === "seccion" ? "Ordenar alfabéticamente" : "Ordenar por sección"}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 20V4M3 8l4-4 4 4M14 6h7M14 12h5M14 18h3"/></svg></button></div></div>
    <div class="mn-quick">
      <a class="mn-new" href="#anotar"><span>＋</span> Nueva anotación</a>
      ${ult ? `<a class="mn-card" href="#editar" data-edit="${esc(ult.id)}"><i>★</i><b>${esc(ult.titulo || ult.concepto)}</b><small>${esc(ult.cuenta)}, ${eur(ult.importe)} • ${fecha(ult.fecha)}</small></a>` : ""}
      <a class="mn-card mn-card-pat" href="#/analisis/patrimonio"><span class="mn-deco mn-deco-pat" aria-hidden="true">${svg(spark(D.serie.length > 1 ? D.serie : [3, 4, 3.6, 5, 5.4, 6.2, 6, 7.4]))}</span><i>◆</i><b>Patrimonio ${esc(D.pat)}</b><small>Ahorro ${new Date().getFullYear()}: ${esc(D.aho)}</small></a>
    </div></div>
  <div class="mn-band"></div>
  <div class="mn mn-gridwrap"><div class="mn-grid" id="mn-grid"></div></div>`;
  const pinta = () => {
    const q = filtro.trim().toLowerCase();
    view.querySelector(".mn")?.classList.toggle("mn-buscando", !!q);   // con búsqueda se ocultan las tarjetas rápidas y el botón de orden (styles.css)
    // Con texto en el buscador: búsqueda global (secciones, cuentas, inversiones, conceptos, movimientos, ayuda…)
    if (q) { const secciones = TILES.map(([k, titulo, sub, href]) => ({ k, titulo, sub, desc: DESC[k] || "", href }));
      $("#mn-grid").innerHTML = htmlResultados(buscar(filtro, { secciones }), filtro, ico); return; }
    let list = TILES.filter(([, a, b]) => !q || `${a} ${b}`.toLowerCase().includes(q));
    if (orden === "alfa") list = [...list].sort((x, y) => `${x[1]} ${x[2]}`.localeCompare(`${y[1]} ${y[2]}`, "es"));
    const tile = ([k, a, b, href], i = 0) => `<a class="mn-tile g-${GRUPO[k] || "dia"}" data-k="${k}" href="${href}" style="--i:${i}"><div class="mn-prev" aria-hidden="true"><span class="mn-ico a-${ANIM[k] || "late"}">${ico(k, 22)}</span></div><div class="mn-txt"><div class="mn-lab">${esc(a)}${b ? ` <em>·</em> ${esc(b)}` : ""}</div><div class="mn-sub">${esc(DESC[k] || "")}</div></div>${CHEV}</a>`;
    // Por secciones y sin búsqueda: agrupado con su título; si no, una sola lista
    $("#mn-grid").innerHTML = !list.length ? `<p class="mn-empty">Ninguna sección coincide con «${esc(filtro)}».</p>`
      : orden === "seccion" && !q ? GRUPOS.map(([g, t, ks], n) => { const xs = list.filter((x) => ks.includes(x[0])); return xs.length ? `<section class="mn-sec g-${g}" style="--s:${n}"><div class="mn-shead"><h2 class="mn-gh"><span class="mn-gdot" aria-hidden="true"></span>${t}<span class="mn-gn">${xs.length}</span></h2><div class="mn-deco" aria-hidden="true">${deco(DECO[g], D)}</div></div><div class="mn-gg">${xs.map(tile).join("")}</div></section>` : ""; }).join("")
      : `<section class="mn-sec"><div class="mn-gg">${list.map(tile).join("")}</div></section>`;
  };
  pinta();
  // «Anotar» y la última anotación se abren en ventana emergente, sin salir del menú
  // (#view es persistente: el oyente se pone una sola vez y solo actúa sobre los enlaces del menú)
  // Al entrar el puntero en un panel (o en la tarjeta de patrimonio) su ilustración se vuelve a animar una vez (clase .rep; ver styles.css)
  if (!view._mnRep) { view._mnRep = true; view.addEventListener("pointerover", (e) => { const s = e.target.closest?.(".mn-sec, .mn-card-pat"); if (!s || s.contains(e.relatedTarget)) return;
    s.classList.remove("rep"); void s.offsetWidth; s.classList.add("rep"); }); }
  if (!view._mnClick) { view._mnClick = true; view.addEventListener("click", (e) => { const a = e.target.closest('.mn a[href="#anotar"], .mn a[data-edit], .mn-gridwrap a[href="#anotar"], .bs a[data-edit]'); if (!a) return; e.preventDefault(); a.dataset.edit ? ctx.editar(a.dataset.edit) : ctx.anotar(); }); }
  $("#mn-q").addEventListener("input", (e) => { filtro = e.target.value; pinta(); });
  // Intro en el buscador abre el primer resultado (como un clic: los movimientos se abren en su ventana de edición)
  $("#mn-q").addEventListener("keydown", (e) => { if (e.key !== "Enter" || e.isComposing) return; const a = $("#mn-grid .bs-it"); if (a) { e.preventDefault(); a.click(); } });
  $("#mn-sort").onclick = () => { orden = orden === "seccion" ? "alfa" : "seccion"; pinta(); $("#mn-sort").title = orden === "seccion" ? "Ordenar alfabéticamente" : "Ordenar por sección"; };
}
