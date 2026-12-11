// Menú de inicio: pantalla de entrada con accesos rápidos y un mosaico de secciones.
// Las secciones se agrupan (Día a día, Análisis, Planificación, Inversión y vivienda, Datos y ajustes) en listas con icono, título y descripción.
import { $, esc, eur, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { auth } from "../auth.js";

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
const ico = (k, s = 30) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg>`;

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
let orden = "seccion", filtro = "";

function datos() {   // datos de las tarjetas rápidas (patrimonio de hoy y ahorro del año)
  const E = S.E, y = new Date().getFullYear(), mt = E.year(y).months.filter((m) => !m.fut);
  return { pat: eur(E.patrimonioDay(E.today)), aho: eur(mt.reduce((s, m) => s + m.aho, 0)) };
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
      <a class="mn-card" href="#/analisis/patrimonio"><i>◆</i><b>Patrimonio ${esc(D.pat)}</b><small>Ahorro ${new Date().getFullYear()}: ${esc(D.aho)}</small></a>
    </div></div>
  <div class="mn-band"></div>
  <div class="mn mn-gridwrap"><div class="mn-grid" id="mn-grid"></div></div>`;
  const pinta = () => {
    const q = filtro.trim().toLowerCase();
    let list = TILES.filter(([, a, b]) => !q || `${a} ${b}`.toLowerCase().includes(q));
    if (orden === "alfa") list = [...list].sort((x, y) => `${x[1]} ${x[2]}`.localeCompare(`${y[1]} ${y[2]}`, "es"));
    const tile = ([k, a, b, href]) => `<a class="mn-tile g-${GRUPO[k] || "dia"}" data-k="${k}" href="${href}"><div class="mn-prev" aria-hidden="true"><span class="mn-ico">${ico(k, 22)}</span></div><div class="mn-txt"><div class="mn-lab">${esc(a)}${b ? ` <em>·</em> ${esc(b)}` : ""}</div><div class="mn-sub">${esc(DESC[k] || "")}</div></div>${CHEV}</a>`;
    // Por secciones y sin búsqueda: agrupado con su título; si no, una sola lista
    $("#mn-grid").innerHTML = !list.length ? `<p class="mn-empty">Ninguna sección coincide con «${esc(filtro)}».</p>`
      : orden === "seccion" && !q ? GRUPOS.map(([g, t, ks]) => { const xs = list.filter((x) => ks.includes(x[0])); return xs.length ? `<section class="mn-sec g-${g}"><h2 class="mn-gh">${t}</h2><div class="mn-gg">${xs.map(tile).join("")}</div></section>` : ""; }).join("")
      : `<section class="mn-sec"><div class="mn-gg">${list.map(tile).join("")}</div></section>`;
  };
  pinta();
  // «Anotar» y la última anotación se abren en ventana emergente, sin salir del menú
  // (#view es persistente: el oyente se pone una sola vez y solo actúa sobre los enlaces del menú)
  if (!view._mnClick) { view._mnClick = true; view.addEventListener("click", (e) => { const a = e.target.closest('.mn a[href="#anotar"], .mn a[data-edit], .mn-gridwrap a[href="#anotar"]'); if (!a) return; e.preventDefault(); a.dataset.edit ? ctx.editar(a.dataset.edit) : ctx.anotar(); }); }
  $("#mn-q").addEventListener("input", (e) => { filtro = e.target.value; pinta(); });
  $("#mn-sort").onclick = () => { orden = orden === "seccion" ? "alfa" : "seccion"; pinta(); $("#mn-sort").title = orden === "seccion" ? "Ordenar alfabéticamente" : "Ordenar por sección"; };
}
