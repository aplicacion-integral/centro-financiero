// Informes imprimibles (Guardar como PDF): informe económico completo y diario del sistema.
import { esc, eur, seur, pct, pc, fdate, MESES, plural } from "./util.js";
import { S } from "./ctx.js";
import { staticCombo, staticDonut } from "./charts.js";
import { computeKpis, SRC } from "./kpis.js";
const MES3 = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const FONTS = `@font-face{font-family:"CF Sans";font-weight:300 400;font-style:normal;src:local("Gill Sans Std"),local("GillSansStd")}
@font-face{font-family:"CF Sans";font-weight:400;font-style:italic;src:local("Gill Sans Std Italic"),local("GillSansStd-Italic")}
@font-face{font-family:"CF Sans";font-weight:500 700;font-style:normal;src:local("Gill Sans Std Bold"),local("GillSansStd-Bold")}
@font-face{font-family:"CF Sans";font-weight:800 900;font-style:normal;src:local("Gill Sans Std ExtraBold"),local("GillSansStd-ExtraBold")}`;
const CSS = `
@page{size:A4;margin:16mm 14mm 16mm 14mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:8pt "CF Sans",Arial,sans-serif;color:#55595E}@bottom-left{content:"Centro Financiero";font:8pt "CF Sans",Arial,sans-serif;color:#55595E}}
@page ancha{size:A4 landscape;margin:14mm}
*{box-sizing:border-box}body{font:9.5pt/1.45 "CF Sans",Arial,sans-serif;color:#000000;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.portada{height:250mm;display:flex;flex-direction:column;justify-content:center;padding:0 10mm;background:#003C32;color:#fff;border-radius:6px}
.portada h1{font-size:28pt;font-weight:800;margin:0 0 4mm}.portada .sub{font-size:13pt;color:#FF6A13;margin-bottom:14mm}.portada .meta{font-size:9.5pt;color:#D9DDE1}
.portada .big{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:10mm 0}.portada .big div{background:rgba(255,255,255,.08);border-radius:6px;padding:5mm}.portada .big b{display:block;font-size:17pt;color:#fff}.portada .big span{font-size:8.5pt;color:#D9DDE1;text-transform:uppercase}
section{break-before:page}section.cont{break-before:auto}.ancha{page:ancha}
h2{font-size:15pt;font-weight:800;color:#003C32;border-bottom:2.5px solid #FF6A13;padding-bottom:2mm;margin:0 0 4mm}h3{font-size:11pt;color:#003C32;margin:6mm 0 2mm;break-after:avoid}
p.txt{margin:0 0 3mm;text-align:justify}.nota{color:#55595E;font-size:8.5pt}
.kp{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:3mm 0 4mm}.kp div{border:1px solid #DFE2E6;border-top:3px solid #FF6A13;border-radius:4px;padding:2.5mm 3mm;break-inside:avoid}
.kp span{display:block;font-size:7pt;font-weight:700;color:#55595E;text-transform:uppercase}.kp b{font-size:12pt;color:#003C32}.kp small{display:block;font-size:7.5pt;color:#55595E}
table{width:100%;border-collapse:collapse;font-size:8.5pt;margin:2mm 0 4mm;font-variant-numeric:tabular-nums}thead{display:table-header-group}tr{break-inside:avoid}
th{background:#003C32;color:#fff;font-weight:600;text-align:left;padding:1.6mm 2mm;font-size:7.5pt;text-transform:uppercase}td{padding:1.3mm 2mm;border-bottom:.5px solid #DFE2E6;vertical-align:top}
.r{text-align:right;white-space:nowrap}tr.tot td{font-weight:700;background:#F0F1F3;border-top:1.5px solid #003C32}tr.mh td{background:#003C32;color:#fff;font-weight:700;font-size:9pt}tr.dh td{background:#F0F1F3;font-weight:700;color:#003C32}
.pos{color:#003C32}.neg{color:#D92D20}.gris{color:#55595E}
.reg table{font-size:7.6pt}.reg th{font-size:6.8pt;padding:1.4mm 1.3mm}.reg td{padding:1mm 1.3mm}.reg td small{display:block;color:#55595E;font-size:6.6pt}.reg td:first-child{white-space:nowrap}.reg tr.mh td{font-size:8pt}
.pchart{break-inside:avoid;margin:2mm 0 4mm}.pchart .legend{font-size:7.5pt;color:#55595E;margin-bottom:1mm}.lg{margin-right:4mm}.lg i,.pdonut i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:1.5mm}
.pdonut{display:flex;gap:4mm;align-items:center;break-inside:avoid}.pdonut svg{width:38mm;height:38mm;flex:0 0 auto}.pdonut table{margin:0;flex:1;font-size:7.8pt}.pdonut td{padding:.8mm 1.2mm}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.chip{display:inline-block;padding:0 2mm;border-radius:6px;font-size:7.5pt;font-weight:700}
.ch-ok{background:#E6ECEA;color:#003C32}.ch-w{background:#FFF0E7;color:#B24A0D}.ch-c{background:#FBEAE9;color:#D92D20}.ch-i{background:#E6ECEA;color:#003C32}
@media screen{body{background:#E4E7EA}.hoja{max-width:210mm;margin:8mm auto;background:#fff;padding:12mm;box-shadow:0 2px 12px rgba(0,0,0,.15)}.barra{position:sticky;top:0;background:#003C32;color:#fff;padding:3mm 6mm;font:10pt "CF Sans",Arial,sans-serif;display:flex;gap:4mm;align-items:center;z-index:9}.barra button{font:700 10pt "CF Sans",Arial,sans-serif;background:#FF6A13;color:#000;border:0;border-radius:6px;padding:2.5mm 5mm;cursor:pointer;min-height:44px}.barra button:hover{background:#FF914D}.barra button:active{background:#E65A0B}}
@media print{.barra{display:none}.hoja{padding:0}}`;
const sg = (v) => (v > 0.004 ? "pos" : v < -0.004 ? "neg" : "");
export function openPrint(title, body, salida = "imprimir") {
  // Política de seguridad propia del informe: el documento puede acabar como archivo adjunto o descargado, fuera de la app.
  // Solo se permite el pequeño script del botón «Imprimir» (por su huella SHA-256); nada externo.
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; script-src 'sha256-Nb9u8aaWAq5owyCfGJzcutrS3K6wNPXlluFg55E+idM='; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${FONTS}${CSS}</style></head><body><div class="barra"><b>${esc(title)}</b><span>Para guardarlo en PDF elija «Guardar como PDF» en el destino de impresión.</span><button id="imprimir">Imprimir / Guardar PDF</button></div><div class="hoja">${body}</div></body></html>`;
  // Para enviarlo por correo: el mismo documento, con el botón de imprimir funcionando al abrir el archivo adjunto
  const conScript = html.replace("</body>", `<script>document.getElementById("imprimir")?.addEventListener("click",function(){print()})</script></body>`);
  if (salida === "html") return { title, html: conScript };
  const w = window.open("", "_blank");
  if (!w) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([conScript], { type: "text/html" })); a.download = title.replace(/[^\w\s.-]+/g, "") + ".html"; a.click(); return; }
  w.document.open(); w.document.write(html); w.document.close();
  w.document.getElementById("imprimir")?.addEventListener("click", () => w.print());
  setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 600);
}
const kp = (l, v, s = "") => `<div><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`;
const table = (heads, rows, foot) => `<table><thead><tr>${heads.map((h) => `<th class="${h.r ? "r" : ""}">${h.t}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ""}</table>`;
const tr = (cells, cls = "") => `<tr class="${cls}">${cells.map((c) => (typeof c === "object" && c !== null ? `<td class="${c.c || ""}">${c.v}</td>` : `<td>${c ?? ""}</td>`)).join("")}</tr>`;

// ================================================================== INFORME ECONÓMICO
export function economicReport({ y, registro = true, salida }) {
  const E = S.E, Y = E.year(y), K = computeKpis(E, y, S.cat.ajustes.indicadores), B = E.budget(), P = E.patrimony(y, 0, 11);
  const meses = Y.months.filter((m) => !m.fut), last = meses[meses.length - 1];
  const gen = new Date().toLocaleString("es-ES");
  const gasTop = Y.gasCat[0], ingTop = Y.ingCat[0];
  // comentarios automáticos
  const narr = `En ${y} (hasta el ${fdate(Y.fin)}) los ingresos sumaron ${eur(Y.ing)} y los gastos ${eur(Y.gas)}, de modo que el ahorro neto fue de ${seur(Y.aho)}${Y.tasa != null ? `, una tasa de ahorro del ${pc(Y.tasa)}` : ""}. ` +
    `El patrimonio pasó de ${eur(Y.pini)} el 31/12/${y - 1} a ${eur(Y.pfin)}, una variación de ${seur(Y.varia)}${Y.pini ? ` (${pct(Y.varia / Y.pini, 1)})` : ""}. ` +
    (Y.mmax ? `El mes con más gasto fue ${MESES[Y.mmax.m].toLowerCase()} (${eur(Y.mmax.gas)}). ` : "") + (gasTop ? `La principal partida de gasto es «${esc(gasTop.k)}», con el ${pc(gasTop.v / Y.gas)} del total. ` : "") +
    (ingTop ? `El ${pc(ingTop.v / Y.ing)} de los ingresos procede de «${esc(ingTop.k)}». ` : "") + (K.salud != null ? `El índice de salud financiera es del ${Math.round(K.salud * 100)} % (${K.ok} indicadores óptimos, ${K.vig} a vigilar y ${K.cri} críticos).` : "");
  const regla = Y.ing > 0 ? `Sobre los ingresos, las necesidades suponen el ${pc(Y.nec / Y.ing)} (objetivo ≤ 50 %), los deseos el ${pc(Y.des / Y.ing)} (objetivo ≤ 30 %) y el ahorro el ${pc(Math.max(0, Y.aho) / Y.ing)} (objetivo ≥ 20 %).${Y.sinBloque > 0.004 ? ` Hay ${eur(Y.sinBloque)} de gasto sin clasificar como necesidad o deseo.` : ""}` : "";
  const comentMes = (m) => { const xs = E.range(`${y}-${String(m + 1).padStart(2, "0")}-01`, `${y}-${String(m + 1).padStart(2, "0")}-31`).filter(E.isGas); const o = Object.create(null); xs.forEach((x) => (o[x.concepto] = (o[x.concepto] || 0) + x.imp)); const t = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; return t ? `Mayor gasto: ${esc(t[0])} (${eur(t[1])})` : "Sin gastos"; };
  let h = `<div class="portada"><div class="sub">CENTRO FINANCIERO</div><h1>Informe económico ${y}</h1><div class="meta">Periodo: 01/01/${y} – ${fdate(Y.fin)} · Generado el ${gen}</div>
    <div class="big"><div><span>Ingresos</span><b>${eur(Y.ing)}</b></div><div><span>Gastos</span><b>${eur(Y.gas)}</b></div><div><span>Ahorro neto</span><b>${seur(Y.aho)}</b></div><div><span>Patrimonio actual</span><b>${eur(E.patrimonio)}</b></div></div>
    <div class="meta">Contenido: 1. Resumen general · 2. Evolución mensual · 3. Reparto del gasto y del ingreso · 4. Categorías · 5. Cuentas · 6. Patrimonio · 7. Inversión · 8. Salud financiera${registro ? " · 9. Registro completo" : ""}</div></div>`;
  h += `<section><h2>1. Resumen general</h2><p class="txt">${narr}</p>
    <div class="kp">${kp("Ingresos del año", eur(Y.ing))}${kp("Gastos del año", eur(Y.gas))}${kp("Ahorro neto", seur(Y.aho), Y.tasa != null ? "Tasa " + pc(Y.tasa) : "")}${kp("Patrimonio actual", eur(E.patrimonio))}
    ${kp("Variación del patrimonio", seur(Y.varia))}${kp("Salud financiera", K.salud == null ? "—" : Math.round(K.salud * 100) + " %")}${kp("Operaciones", Y.n)}${kp("Mes con más gasto", Y.mmax ? MESES[Y.mmax.m] : "—", Y.mmax ? eur(Y.mmax.gas) : "")}
    ${kp("Día con más gasto", Y.dmax ? fdate(Y.dmax.fecha) : "—", Y.dmax ? eur(Y.dmax.v) : "")}${kp("Cuentas activas", E.cuentas.filter((c) => c.estado === "Activa").length)}${kp("Suscripciones activas", E.subsActivas.length, eur(E.subsMes) + "/mes")}${kp(`Presupuesto ${esc(B.para)}`, eur(B.total))}</div>
    <h3>Top 8 conceptos de gasto</h3>${table([{ t: "Concepto" }, { t: "Gasto del año", r: 1 }, { t: "% del gasto", r: 1 }, { t: "Media mensual", r: 1 }], Y.topConc.map((o) => tr([esc(o.k), { v: eur(o.v), c: "r" }, { v: pc(o.pct), c: "r" }, { v: eur(o.media), c: "r" }])))}</section>`;
  h += `<section><h2>2. Evolución mensual</h2><p class="txt">La tabla recoge, mes a mes, los ingresos y gastos (sin operaciones no procesables, como los traspasos entre cuentas), el ahorro y el patrimonio al cierre de cada mes. La última columna señala la partida que más pesó en el gasto de cada mes.</p>
    ${table([{ t: "Mes" }, { t: "Ingresos", r: 1 }, { t: "Gastos", r: 1 }, { t: "Ahorro", r: 1 }, { t: "Tasa", r: 1 }, { t: "Ahorro acum.", r: 1 }, { t: "Patrimonio", r: 1 }, { t: "Oper.", r: 1 }, { t: "Comentario" }],
      meses.map((m) => tr([MESES[m.m], { v: eur(m.ing), c: "r" }, { v: eur(m.gas), c: "r" }, { v: seur(m.aho), c: "r " + sg(m.aho) }, { v: pc(m.tasa), c: "r" }, { v: seur(m.acum), c: "r" }, { v: eur(m.pfin), c: "r" }, { v: m.n, c: "r" }, `<span class="nota">${comentMes(m.m)}</span>`])),
      tr(["Total", { v: eur(Y.ing), c: "r" }, { v: eur(Y.gas), c: "r" }, { v: seur(Y.aho), c: "r" }, { v: pc(Y.tasa), c: "r" }, "", { v: eur(Y.pfin), c: "r" }, { v: Y.n, c: "r" }, ""], "tot"))}
    <h3>Ingresos, gastos y ahorro acumulado</h3>${staticCombo({ labels: MES3, bars: [{ name: "Ingresos", color: "#73948E", values: Y.months.map((m) => (m.fut ? null : m.ing)) }, { name: "Gastos", color: "#003C32", values: Y.months.map((m) => (m.fut ? null : m.gas)) }], lines: [{ name: "Ahorro acumulado", color: "#FF6A13", values: Y.months.map((m) => (m.fut ? null : m.acum)) }] })}
    <h3>Evolución del patrimonio a fin de mes</h3>${staticCombo({ labels: MES3, lines: [{ name: "Patrimonio", color: "#003C32", values: Y.months.map((m) => m.pfin) }], height: 200 })}</section>`;
  h += `<section><h2>3. Reparto del gasto y del ingreso</h2><div class="dos"><div><h3>Gastos por categoría</h3>${staticDonut(Y.gasCat)}</div><div><h3>Ingresos por categoría</h3>${staticDonut(Y.ingCat)}</div></div>
    <h3>Regla 50/30/20 (sobre ingresos)</h3><p class="txt">${regla}</p>${staticDonut([{ k: "Necesidades", v: Y.nec, color: "#003C32" }, { k: "Deseos", v: Y.des, color: "#FF6A13" }, { k: "Ahorro", v: Math.max(0, Y.aho), color: "#73948E" }, { k: "Gasto sin clasificar", v: Y.sinBloque, color: "#D9DDE1" }])}</section>`;
  const matrix = (trans, titulo) => { const A = E.analysis({ dim: "categoria", trans, y }); return `<h3>${titulo}</h3>${table([{ t: "Categoría" }, ...MES3.map((m) => ({ t: m, r: 1 })), { t: "Total", r: 1 }, { t: "%", r: 1 }],
    A.list.map((r) => tr([esc(r.k), ...r.m.map((v) => ({ v: v ? Math.round(v).toLocaleString("es-ES") : "·", c: "r" })), { v: eur(r.total), c: "r" }, { v: pc(r.pct), c: "r" }])), tr(["Total", ...A.col.map((v) => ({ v: Math.round(v).toLocaleString("es-ES"), c: "r" })), { v: eur(A.tot), c: "r" }, ""], "tot"))}`; };
  h += `<section class="ancha"><h2>4. Categorías</h2><p class="txt">Importes mensuales en euros (redondeados) por categoría. Los totales y porcentajes incluyen céntimos.</p>${matrix("Gasto", "Gastos por categoría y mes")}${matrix("Ingreso", "Ingresos por categoría y mes")}</section>`;
  const bk = E.banks(y);
  h += `<section class="ancha"><h2>5. Cuentas</h2><p class="txt">Movimientos brutos de cada cuenta (incluidos los traspasos entre cuentas) y saldo al cierre de cada mes.</p>
    ${table([{ t: "Cuenta" }, { t: "Tipo" }, { t: "Estado" }, { t: "Saldo 01/01", r: 1 }, { t: "Entradas", r: 1 }, { t: "Salidas", r: 1 }, { t: "Saldo", r: 1 }, { t: "Variación", r: 1 }, { t: "Mov.", r: 1 }],
      bk.map((r) => tr([esc(r.nombre), esc(r.tipoCuenta), esc(r.estado), { v: eur(r.ini), c: "r" }, { v: eur(r.ent), c: "r" }, { v: eur(r.sal), c: "r" }, { v: eur(r.fin), c: "r" }, { v: seur(r.fin - r.ini), c: "r " + sg(r.fin - r.ini) }, { v: r.n, c: "r" }])),
      tr(["Total", "", "", { v: eur(bk.reduce((s, r) => s + r.ini, 0)), c: "r" }, { v: eur(bk.reduce((s, r) => s + r.ent, 0)), c: "r" }, { v: eur(bk.reduce((s, r) => s + r.sal, 0)), c: "r" }, { v: eur(bk.reduce((s, r) => s + r.fin, 0)), c: "r" }, "", ""], "tot"))}
    <h3>Saldo a fin de mes</h3>${table([{ t: "Cuenta" }, ...MES3.map((m) => ({ t: m, r: 1 }))], bk.map((r) => tr([esc(r.nombre), ...r.months.map((m) => ({ v: m ? Math.round(m.saldo).toLocaleString("es-ES") : "", c: "r" }))])),
      tr(["Patrimonio", ...MES3.map((_, i) => ({ v: bk.some((r) => r.months[i]) ? Math.round(bk.reduce((s, r) => s + (r.months[i]?.saldo || 0), 0)).toLocaleString("es-ES") : "", c: "r" }))], "tot"))}</section>`;
  h += `<section><h2>6. Patrimonio</h2><p class="txt">El patrimonio es la suma de los saldos de todas las cuentas (incluido el valor de las cuentas de corretaje). Su variación en el año se explica así:</p>
    ${table([{ t: "Concepto" }, { t: "Importe", r: 1 }], [tr(["Patrimonio al inicio (31/12/" + (y - 1) + ")", { v: eur(P.pini), c: "r" }]), tr(["+ Ingresos", { v: seur(P.ing), c: "r pos" }]), tr(["− Gastos", { v: seur(-P.gas), c: "r neg" }]),
      tr(["± Ganancia o pérdida de las inversiones", { v: seur(P.inversion), c: "r " + sg(P.inversion) }]), ...(Math.abs(P.otros) > 0.004 ? [tr(["± Otros ajustes (no procesables sin pareja)", { v: seur(P.otros), c: "r" }])] : [])],
      tr([`Patrimonio al ${fdate(P.b)}`, { v: eur(P.pfin), c: "r" }], "tot"))}
    <div class="dos"><div><h3>Composición por tipo de cuenta</h3>${staticDonut(P.porTipo)}</div><div><h3>Patrimonio por años</h3>${table([{ t: "Año" }, { t: "Ahorro", r: 1 }, { t: "Patrimonio", r: 1 }], P.multi.map((m) => tr([m.y, { v: seur(m.aho), c: "r " + sg(m.aho) }, { v: eur(m.pfin), c: "r" }])))}</div></div></section>`;
  const bs = E.brokers(y);
  h += `<section><h2>7. Inversión</h2>${bs.length ? bs.map((b) => `<h3>${esc(b.cuenta)}</h3><div class="kp">${kp("Vale ahora", eur(b.valor))}${kp("Aportado", eur(b.aportado))}${kp("Ganancia / pérdida", seur(b.ganancia), b.rent != null ? pct(b.rent) : "")}${kp("Efectivo", eur(b.efectivo))}</div>
      ${table([{ t: "Activo" }, { t: "Coste", r: 1 }, { t: "Valor", r: 1 }, { t: "Latente", r: 1 }, { t: "Realizado + div.", r: 1 }], b.posiciones.filter((p) => p.estado !== "Sin operaciones").map((p) => tr([esc(p.nombre), { v: eur(p.coste), c: "r" }, { v: eur(p.valor), c: "r" }, { v: seur(p.latente), c: "r " + sg(p.latente) }, { v: seur(p.realizado + p.dividendos), c: "r" }])))}
      ${table([{ t: "Valoración" }, { t: "Valor", r: 1 }, { t: "Aportado", r: 1 }, { t: "Ganancia", r: 1 }], b.historial.slice(-15).reverse().map((v) => tr([fdate(v.fecha) + " " + esc(v.hora || ""), { v: eur(v.valor), c: "r" }, { v: eur(v.aportado), c: "r" }, { v: seur(v.resultado), c: "r " + sg(v.resultado) }])))}`).join("") : `<p class="txt">No hay cuentas de corretaje.</p>`}</section>`;
  const stc = { Óptimo: "ch-ok", Vigilar: "ch-w", Crítico: "ch-c", Informativo: "ch-i", Media: "ch-i", "Sin datos": "" };
  const fv = (r) => (r.v == null || !isFinite(r.v) ? "—" : { pct: pc(r.v), pct2: pc(r.v, 2), spct: pct(r.v, 1), x: r.v.toFixed(2).replace(".", ",") + "x", eur: eur(r.v), int: Math.round(r.v).toLocaleString("es-ES"), meses: r.v.toFixed(1).replace(".", ",") + " meses", dias: Math.round(r.v) + " días" }[r.fmt]);
  h += `<section><h2>8. Salud financiera</h2><p class="txt">Índice de salud financiera: <b>${K.salud == null ? "—" : Math.round(K.salud * 100) + " %"}</b> (óptimo = 1, vigilar = 0,5, crítico = 0, sobre los indicadores con objetivo).</p>
    ${table([{ t: "Cód." }, { t: "Indicador" }, { t: "Valor", r: 1 }, { t: "Referencia" }, { t: "Estado" }], K.rows.map((r) => (r.head ? tr([`<b>${r.code}</b>`, `<b>${r.name}</b>`, "", "", ""], "dh") : tr([r.code, esc(r.name), { v: fv(r), c: "r" }, `<span class="nota">${esc(r.ref)}</span>`, `<span class="chip ${stc[r.st]}">${r.st === "Media" ? (r.pp >= 0 ? "+" : "") + r.pp.toFixed(1).replace(".", ",") + " pp" : r.st}</span>`]))))}</section>`;
  if (registro) {
    const sal = new Map(); for (const c of S.cat.cuentas) for (const x of E.history(c.nombre)) sal.set(x.id, x.saldo);
    // Cada día: movimientos, operaciones de inversión y valoraciones en el orden en que ocurrieron. «Patrimonio total» es el de
    // después de cada anotación (E.patrimonioMovs, el mismo que la columna del Registro de la aplicación) y, en la cabecera del día,
    // el del cierre del día (E.patrimonioDay). Las valoraciones llevan fila propia: cambian el patrimonio sin mover dinero.
    const pat = E.patrimonioMovs(), sb = (c, st) => E.balanceAt(c, st);
    const evs = [...E.L.filter((x) => x.y === y).map((x) => ({ k: "m", st: x.st, fecha: x.fecha, x })),
      ...E.ops.filter((o) => (o.fecha || "").startsWith(y + "-")).map((o) => ({ k: "o", st: o.st, fecha: o.fecha, o })),
      ...E.vals.filter((v) => (v.fecha || "").startsWith(y + "-")).map((v) => ({ k: "v", st: v.st, fecha: v.fecha, v }))].sort((a, b) => a.st - b.st);
    const fila = (e) => { if (e.k === "m") { const x = e.x; return tr([esc(x.hora || ""), `${esc(x.r.titulo || x.concepto)}<small>${esc(x.concepto)}</small>`, esc(x.cuenta), esc(x.tr), { v: seur(x.flow), c: "r " + (x.pat === "Sin efecto" ? "gris" : sg(x.flow)) }, { v: eur(sal.get(x.id)), c: "r" }, { v: eur(pat.get(x.id)), c: "r" }]); }
      if (e.k === "o") { const o = e.o, f = o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0);
        return tr([esc(o.hora || ""), `${esc(o.operacion)} · ${esc(o.activo)}<small>${o.unidades > 0 ? `${String(Math.round(o.unidades * 1e6) / 1e6).replace(".", ",")} títulos` : "Por importe"}${o.comisiones ? ` · comisiones ${eur(o.comisiones)}` : ""}</small>`, esc(o.cuenta), "Inversión", { v: seur(f), c: "r gris" }, { v: eur(sb(o.cuenta, o.st)), c: "r" }, { v: eur(pat.get(o.id)), c: "r" }]); }
      const v = e.v, que = v.activo ? (v.precio != null && E.conTitulos(v.activo) ? `precio ${eur(v.precio)} por título` : `vale ${eur(v.valor ?? v.precio)}`) : `la cuenta vale ${eur(v.valor)}`;
      return tr([esc(v.hora || ""), `Valoración · ${esc(v.activo || "Total de la cuenta")}<small>${que}</small>`, esc(v.cuenta), "Valoración", { v: "—", c: "r gris" }, { v: eur(sb(v.cuenta, v.st)), c: "r" }, { v: eur(pat.get(v.id)), c: "r" }]); };
    const rows = [];
    for (let m = 0; m < 12; m++) { const mm = `${y}-${String(m + 1).padStart(2, "0")}`, me = evs.filter((e) => e.fecha.startsWith(mm)); if (!me.length) continue;
      const mx = me.filter((e) => e.k === "m").map((e) => e.x), ing = mx.filter(E.isIng).reduce((s, x) => s + x.imp, 0), gas = mx.filter(E.isGas).reduce((s, x) => s + x.imp, 0), otras = me.length - mx.length;
      rows.push(`<tr class="mh"><td colspan="7">${MESES[m]} ${y} · ${mx.length} movimientos${otras ? ` y ${otras} de inversión` : ""} · ingresos ${eur(ing)} · gastos ${eur(gas)} · ahorro ${seur(ing - gas)}</td></tr>`);
      for (const d of [...new Set(me.map((e) => e.fecha))]) { const de = me.filter((e) => e.fecha === d), net = de.reduce((s, e) => s + (e.k === "m" && e.x.pat !== "Sin efecto" ? e.x.flow : 0), 0);
        rows.push(tr([fdate(d), `${de.length} ${plural(de.length, "anotación", "anotaciones")}`, "", "", { v: net ? seur(net) : "", c: "r" }, { v: "Cierre", c: "r" }, { v: eur(E.patrimonioDay(d)), c: "r" }], "dh"));
        de.forEach((e) => rows.push(fila(e))); } }
    h += `<section class="reg"><h2>9. Registro completo ${y}</h2><p class="txt">Todas las anotaciones del año (movimientos, operaciones de inversión y valoraciones), agrupadas por mes y por día. El importe lleva signo según su efecto en la cuenta; en gris, lo que no es ingreso ni gasto (traspasos, ajustes y operaciones dentro del bróker). «Saldo» es el de la cuenta tras cada anotación (en un bróker, efectivo más inversiones). «Patrimonio total» es la suma de todas las cuentas tras cada anotación; en la fila de cada día, el patrimonio al cierre de ese día. Las valoraciones no mueven dinero, pero cambian el valor del bróker y el patrimonio.</p>
      ${table([{ t: "Hora" }, { t: "Título · concepto" }, { t: "Cuenta" }, { t: "Transacción" }, { t: "Importe", r: 1 }, { t: "Saldo", r: 1 }, { t: "Patrimonio total", r: 1 }], rows)}</section>`;
  }
  return openPrint(`Informe económico ${y}`, h, salida);
}

// ================================================================== DIARIO DEL SISTEMA
export function journalReport({ desde, hasta, partes, salida }) {
  const ev = journalEvents().filter((e) => e.t.slice(0, 10) >= desde && e.t.slice(0, 10) <= hasta);
  const dur = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 60)} min`);
  const hora = (t) => new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const byDay = (xs, cols, row) => { const ds = [...new Set(xs.map((e) => e.t.slice(0, 10)))].sort().reverse(); return table(cols, ds.flatMap((d) => [tr([{ v: fdate(d), c: "" }, ...cols.slice(1).map(() => "")], "dh"), ...xs.filter((e) => e.t.slice(0, 10) === d).map(row)])); };
  let h = `<div class="portada" style="height:auto;padding:12mm"><div class="sub">CENTRO FINANCIERO</div><h1>Diario del sistema</h1><div class="meta">Del ${fdate(desde)} al ${fdate(hasta)} · Generado el ${new Date().toLocaleString("es-ES")}</div></div>`;
  const ses = ev.filter((e) => e.k === "sesion"), sy = ev.filter((e) => e.k === "sync" || e.k === "sync-error" || e.k === "login" || e.k === "compactacion"), ex = ev.filter((e) => e.k === "excel" || e.k === "excel-error"), ac = ev.filter((e) => e.k === "actividad" || e.k === "importacion");
  h += `<section class="cont"><h2>Resumen</h2><div class="kp">${kp("Sesiones", ses.length, dur(ses.reduce((s, e) => s + (e.activo || 0), 0)) + " de uso activo")}${kp("Desde el móvil", ses.filter((e) => /^Móvil|^Tableta/.test(e.disp)).length)}${kp("Desde el ordenador", ses.filter((e) => /^Ordenador/.test(e.disp)).length)}${kp("Errores de sincronización", ev.filter((e) => e.k === "sync-error").length)}${kp("Sincronizaciones con cambios", ev.filter((e) => e.k === "sync").length)}${kp("Importaciones del Excel", ev.filter((e) => e.k === "excel").length, ev.filter((e) => e.k === "excel-error").length + " con error")}${kp("Operaciones registradas", ac.length)}</div></section>`;
  if (partes.includes("accesos")) h += `<section class="cont"><h2>Accesos a la aplicación</h2>${byDay(ses, [{ t: "Fecha" }, { t: "Inicio" }, { t: "Última actividad" }, { t: "Tiempo activo", r: 1 }, { t: "Dispositivo" }], (e) => tr(["", hora(e.inicio), hora(e.fin), { v: dur(e.activo || 0), c: "r" }, esc(`${e.devName ? e.devName + " · " : ""}${e.disp}`)]))}</section>`;
  if (partes.includes("sync")) h += `<section class="cont"><h2>Sincronización con OneDrive</h2>${byDay(sy, [{ t: "Fecha" }, { t: "Hora" }, { t: "Resultado" }, { t: "Dispositivo" }], (e) => tr(["", hora(e.t), e.k === "sync-error" ? `<span class="neg">Error: ${esc(e.error)}</span>` : e.k === "login" ? `Inicio de sesión de Microsoft: ${esc(e.cuenta || "")}` : e.k === "compactacion" ? `Archivo compactado: ${esc(e.paquetes ?? 0)} paquetes, ${esc(e.retirados ?? 0)} archivos sueltos retirados` : `Correcta: ${esc(e.sent ?? 0)} enviados, ${esc(e.got ?? 0)} recibidos`, esc(e.devName || "")]))}</section>`;
  if (partes.includes("excel")) h += `<section class="cont"><h2>Sincronización con el Excel</h2>${byDay(ex, [{ t: "Fecha" }, { t: "Hora" }, { t: "Archivo" }, { t: "Resultado" }], (e) => tr(["", hora(e.t), esc(e.archivo || ""), e.k === "excel-error" ? `<span class="neg">Error: ${esc(e.error)}</span>` : esc(e.resumen || "")]))}</section>`;
  if (partes.includes("actividad")) h += `<section class="cont"><h2>Actividad</h2>${byDay(ac, [{ t: "Fecha" }, { t: "Hora" }, { t: "Acción" }, { t: "Detalle" }, { t: "Dispositivo" }], (e) => tr(["", hora(e.t), esc(e.accion || "Importación"), esc(e.desc || "") + (e.cambios?.length ? `<div class="nota">${e.cambios.map((c) => `${esc(c.campo)}: ${esc(c.antes)} → ${esc(c.despues)}`).join(" · ")}</div>` : ""), esc(e.devName || "")]))}</section>`;
  return openPrint(`Diario del sistema ${fdate(desde)}–${fdate(hasta)}`, h, salida);
}
export function journalEvents() {
  // Solo eventos con fecha válida (un evento dañado no debe romper el Diario ni Ajustes › Sincronización y diario)
  return S.recs.filter((r) => r.tipo === "diario" && !r.anulado && Array.isArray(r.items)).flatMap((r) => r.items.filter((it) => it && typeof it.t === "string" && typeof it.k === "string")
    .map((it) => ({ ...it, devName: r.dev || "", devKind: r.devKind || "", devId: r.devId }))).sort((a, b) => b.t.localeCompare(a.t));
}
