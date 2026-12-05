import { CONFIG } from "./config.js";
import { $, $$, esc, eur, seur, pct, round2, today, nowHM, fdate, stamp, MESES, uid, num } from "./util.js";
import { store } from "./store.js";
import { auth } from "./auth.js";
import { readTables } from "./xlsx.js";
import { TABLES, catalogFromTables, recordsFromTables, compute, sentido } from "./model.js";
import { syncNow, onSync, excelTables, rescanExcel } from "./sync.js";
import { combo } from "./charts.js";

const S = { cat: null, recs: [], calc: null, pending: new Set(), demo: false, sync: { state: "idle" }, flt: { mes: today().slice(0, 7), tipo: "todos", cuenta: "" }, tab: "movimiento" };
const view = () => $("#view");
const OK = "#0A7F55", RED = "#B42318";

// ------------------------------------------------------------------ datos
async function reload() {
  S.cat = await store.getMeta("catalog"); S.recs = await store.all();
  S.pending = new Set((await store.outbox()).map((o) => o.id)); S.demo = !!(await store.getMeta("demo"));
  S.calc = S.cat ? compute(S.recs, S.cat) : null;
}
async function save(recs) {
  const now = new Date().toISOString(), dev = (await store.getMeta("device")) || "dispositivo";
  recs = [].concat(recs).map((r) => ({ ...r, mod: now, dev, creado: r.creado || now }));
  await store.putMany(recs); if (!S.demo) await store.queue(recs.map((r) => r.id));
  await reload(); render(); scheduleSync();
}
let syncT; function scheduleSync(ms = 800) { clearTimeout(syncT); syncT = setTimeout(() => syncNow().then(afterSync), ms); }
async function afterSync(r) { if (r && (r.got || r.excel || r.sent)) { await reload(); render(); } else paintSync(); }
onSync((st) => { S.sync = st; paintSync(); });

// ------------------------------------------------------------------ interfaz general
const NAV = [["inicio", "Inicio", "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"], ["anotar", "Anotar", "M12 5v14M5 12h14"],
  ["movimientos", "Movimientos", "M4 6h16M4 12h16M4 18h10"], ["inversion", "Inversión", "M4 19V9m6 10V5m6 14v-7m4 7H2"], ["ajustes", "Ajustes", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 2h-5l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h5l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"]];
const icon = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function route() { const h = location.hash.replace(/^#\/?/, "") || "inicio"; const [r, ...rest] = h.split("/"); return { r, arg: decodeURIComponent(rest.join("/")) }; }
function shell() {
  $("#nav").innerHTML = NAV.map(([k, t, d]) => `<a href="#/${k}" data-k="${k}">${icon(d)}<span>${t}</span></a>`).join("");
  window.addEventListener("hashchange", render);
  window.addEventListener("online", () => scheduleSync(200)); window.addEventListener("offline", paintSync);
  $("#syncbtn").addEventListener("click", () => { if (S.sync.state === "signedout") auth.login(auth.account()?.user); else syncNow().then(afterSync); });
}
function paintSync() {
  const b = $("#syncbtn"); if (!b) return; const n = S.pending.size;
  let cls = "ok", txt = "Sincronizado";
  if (S.demo) { cls = "demo"; txt = "Demostración"; }
  else if (!auth.configured()) { cls = "off"; txt = "Sin conectar"; }
  else if (!navigator.onLine) { cls = "off"; txt = n ? `Sin conexión · ${n} pendiente${n > 1 ? "s" : ""}` : "Sin conexión"; }
  else if (S.sync.state === "syncing") { cls = "busy"; txt = "Sincronizando…"; }
  else if (S.sync.state === "signedout") { cls = "warn"; txt = "Volver a entrar"; }
  else if (S.sync.state === "error") { cls = "warn"; txt = "Error · reintentar"; }
  else if (n) { cls = "warn"; txt = `${n} pendiente${n > 1 ? "s" : ""}`; }
  b.className = "sync " + cls; b.innerHTML = `<i></i>${txt}`; b.title = S.sync.error || "";
}
function render() {
  const { r, arg } = route();
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.k === r || (r === "editar" && a.dataset.k === "anotar")));
  paintSync();
  if (!S.cat) return renderWelcome();
  const fn = { inicio: renderHome, anotar: () => renderForm(null, arg), editar: () => renderForm(arg), movimientos: renderList, inversion: renderInv, ajustes: renderSettings }[r] || renderHome;
  fn(); view().scrollTop = 0;
}
const card = (t, body, cls = "") => `<section class="card ${cls}">${t ? `<h2>${t}</h2>` : ""}${body}</section>`;
const kpi = (label, value, sub = "", color = "") => `<div class="kpi"><span>${label}</span><b style="${color ? "color:" + color : ""}">${value}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
const sgn = (v) => (v > 0.004 ? OK : v < -0.004 ? RED : "");
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 2600); }

// ------------------------------------------------------------------ bienvenida
function renderWelcome() {
  view().innerHTML = `<div class="welcome">${card("Bienvenido al Centro Financiero", `
    <p>Esta aplicación guarda sus anotaciones en su propio OneDrive, funciona sin conexión y se sincroniza entre el móvil y el ordenador. Las listas de cuentas, conceptos y activos se leen de su libro de Excel.</p>
    <div class="btns"><button class="pri" id="w-login" ${auth.configured() ? "" : "disabled"}>Conectar con OneDrive</button>
    <button id="w-demo">Probar con datos de ejemplo</button></div>
    ${auth.configured() ? "" : `<p class="hint">La conexión con OneDrive se activará cuando la aplicación tenga su «Id. de aplicación» de Microsoft Entra.</p>`}`)}</div>`;
  $("#w-login")?.addEventListener("click", () => auth.login());
  $("#w-demo").addEventListener("click", startDemo);
}
async function startDemo() {
  view().innerHTML = card("", `<p>Cargando el libro de ejemplo…</p>`);
  const buf = await (await fetch("demo/demo.xlsx")).arrayBuffer();
  const t = await readTables(buf, TABLES); const cat = catalogFromTables(t);
  await store.clearAll(); await store.setMeta("demo", true); await store.setMeta("catalog", cat);
  await store.setMeta("excel", { name: "demo.xlsx (ejemplo)", leido: new Date().toISOString() });
  await store.setMeta("device", "Este dispositivo");
  await store.putMany(await recordsFromTables(t, "ejemplo"));
  await reload(); location.hash = "#/inicio"; render(); toast("Datos de ejemplo cargados");
}

// ------------------------------------------------------------------ inicio
function renderHome() {
  const c = S.calc, m = new Date().getMonth(), mes = c.meses[m];
  const activas = c.cuentas.filter((x) => x.estado !== "Baja");
  const ult = [...S.recs].filter((r) => !r.anulado).sort((a, b) => stamp(b.fecha, b.hora) - stamp(a.fecha, a.hora)).slice(0, 6);
  const meses = c.meses.slice(0, m + 1);
  view().innerHTML = `
  ${S.demo ? `<div class="banner">Modo demostración: los datos son ficticios y no se guardan en OneDrive.</div>` : ""}
  ${c.sinConcepto ? `<div class="banner warn">${c.sinConcepto} movimiento(s) usan un concepto que no existe en el Excel y no suman en ningún saldo.</div>` : ""}
  <div class="grid kpis">
    ${kpi("Patrimonio total", eur(c.patrimonio), `${activas.length} cuentas activas`)}
    ${kpi(`Ingresos · ${MESES[m]}`, eur(mes.ingresos), "", OK)}
    ${kpi(`Gastos · ${MESES[m]}`, eur(mes.gastos), "", RED)}
    ${kpi(`Ahorro · ${MESES[m]}`, seur(mes.ahorro), mes.ingresos > 0 ? "Tasa de ahorro " + pct(mes.ahorro / mes.ingresos, 1) : "", sgn(mes.ahorro))}
  </div>
  <div class="grid two">
    ${card("Saldos por cuenta", `<ul class="rows">${activas.map((a) => `<li><div><b>${esc(a.nombre)}</b><small>${esc(a.tipo)}${a.entidad ? " · " + esc(a.entidad) : ""}</small></div><span class="amt">${eur(a.saldo)}</span></li>`).join("")}</ul>`)}
    ${card(`Ingresos y gastos ${c.year}`, combo({ labels: meses.map((_, i) => MESES[i].slice(0, 3)), bars: [{ name: "Ingresos", color: "#1BEB83", values: meses.map((x) => x.ingresos) }, { name: "Gastos", color: "#00003C", values: meses.map((x) => x.gastos) }], lines: [{ name: "Ahorro", color: "#0071FF", values: meses.map((x) => x.ahorro) }] }))}
  </div>
  ${c.brokers.map((b) => card(`Inversión · ${esc(b.cuenta)}`, `<div class="grid kpis">${kpi("Vale ahora", eur(b.valor), b.ultima ? `Última valoración ${fdate(b.ultima.fecha)} ${b.ultima.hora}` : "Sin valoraciones")}${kpi("Aportado por usted", eur(b.aportado))}${kpi("Ganancia / pérdida", seur(b.ganancia), b.rent != null ? pct(b.rent) + " sobre lo aportado" : "", sgn(b.ganancia))}</div>
     <div class="btns"><a class="btn" href="#/anotar/valoracion">Anotar valoración</a><a class="btn ghost" href="#/inversion">Ver detalle</a></div>`)).join("")}
  ${card("Últimas anotaciones", listHtml(ult), "")}
  <a class="fab" href="#/anotar" aria-label="Anotar">${icon("M12 5v14M5 12h14")}</a>`;
}

// ------------------------------------------------------------------ listado
function recLine(r) {
  const p = S.pending.has(r.id) ? `<em class="pend" title="Pendiente de sincronizar">●</em>` : "";
  if (r.tipo === "registro") { const sen = sentido(S.cat, r.concepto); const v = sen === "Entrada" ? r.importe : sen === "Salida" ? -r.importe : null;
    return `<li class="item" data-id="${r.id}"><div><b>${esc(r.titulo || r.concepto)}</b><small>${esc(r.concepto)} · ${esc(r.cuenta)} · ${fdate(r.fecha)} ${r.hora || ""}</small></div><span class="amt" style="color:${v == null ? "#B45309" : v >= 0 ? OK : RED}">${v == null ? "¿concepto?" : seur(v)}</span>${p}</li>`; }
  if (r.tipo === "operacion") return `<li class="item" data-id="${r.id}"><div><b>${esc(r.operacion)} · ${esc(r.activo)}</b><small>Inversión · ${fdate(r.fecha)} ${r.hora || ""}${r.comisiones ? " · comisión " + eur(r.comisiones) : ""}</small></div><span class="amt">${eur(r.importe)}</span>${p}</li>`;
  return `<li class="item" data-id="${r.id}"><div><b>Valoración · ${esc(r.activo || "Total de la cuenta")}</b><small>${esc(r.cuenta)} · ${fdate(r.fecha)} ${r.hora || ""}</small></div><span class="amt">${eur(r.valor)}</span>${p}</li>`;
}
const listHtml = (rs) => (rs.length ? `<ul class="rows items">${rs.map(recLine).join("")}</ul>` : `<p class="hint">No hay anotaciones.</p>`);
function bindItems() { $$(".item").forEach((li) => li.addEventListener("click", () => (location.hash = "#/editar/" + li.dataset.id))); }
function renderList() {
  const f = S.flt; const meses = [...new Set(S.recs.map((r) => r.fecha.slice(0, 7)).concat(today().slice(0, 7)))].sort().reverse();
  let rs = S.recs.filter((r) => !r.anulado && (f.mes === "todo" || r.fecha.startsWith(f.mes)));
  if (f.tipo !== "todos") rs = rs.filter((r) => r.tipo === f.tipo);
  if (f.cuenta) rs = rs.filter((r) => r.cuenta === f.cuenta || (r.tipo === "operacion" && S.cat.activos.find((a) => a.nombre === r.activo)?.cuenta === f.cuenta));
  rs.sort((a, b) => stamp(b.fecha, b.hora) - stamp(a.fecha, a.hora));
  const days = {}; rs.forEach((r) => (days[r.fecha] ||= []).push(r));
  view().innerHTML = `<div class="filters">
    <select id="f-mes"><option value="todo">Todos los meses</option>${meses.map((m) => `<option value="${m}" ${m === f.mes ? "selected" : ""}>${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join("")}</select>
    <select id="f-tipo">${[["todos", "Todo"], ["registro", "Movimientos"], ["operacion", "Operaciones de inversión"], ["valoracion", "Valoraciones"]].map(([k, t]) => `<option value="${k}" ${k === f.tipo ? "selected" : ""}>${t}</option>`).join("")}</select>
    <select id="f-cta"><option value="">Todas las cuentas</option>${S.cat.cuentas.map((c) => `<option ${c.nombre === f.cuenta ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></div>
    ${Object.keys(days).length ? Object.entries(days).map(([d, items]) => card(fdate(d), listHtml(items), "day")).join("") : card("", `<p class="hint">No hay anotaciones con estos filtros.</p>`)}`;
  $("#f-mes").onchange = (e) => { f.mes = e.target.value; renderList(); }; $("#f-tipo").onchange = (e) => { f.tipo = e.target.value; renderList(); };
  $("#f-cta").onchange = (e) => { f.cuenta = e.target.value; renderList(); }; bindItems();
}

// ------------------------------------------------------------------ formularios
const opt = (arr, sel, ph) => (ph ? `<option value="">${ph}</option>` : "") + arr.map((v) => `<option ${v === sel ? "selected" : ""}>${esc(v)}</option>`).join("");
const field = (label, input, hint = "") => `<label class="f"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
const dateIn = (n, v) => `<input type="date" name="${n}" value="${v || today()}" required>`;
const timeIn = (n, v) => `<input type="time" name="${n}" value="${v ?? nowHM()}">`;
const money = (n, v, req = true) => `<input name="${n}" inputmode="decimal" placeholder="0,00" value="${v != null && v !== "" ? String(v).replace(".", ",") : ""}" ${req ? "required" : ""} autocomplete="off">`;
async function renderForm(editId, tabArg) {
  const cat = S.cat; let rec = editId ? S.recs.find((r) => r.id === editId) : null; let pair = null;
  if (editId && !rec) { view().innerHTML = card("", "<p>La anotación no existe.</p>"); return; }
  let tab = rec ? (rec.tipo === "registro" ? (rec.grupo ? "traspaso" : "movimiento") : rec.tipo) : tabArg || S.tab;
  if (rec?.grupo) pair = S.recs.filter((r) => r.grupo === rec.grupo);
  S.tab = tab;
  const cuentasAct = cat.cuentas.filter((c) => c.estado !== "Baja").map((c) => c.nombre);
  const brokers = cat.cuentas.filter((c) => c.tipo === "Corretaje" && c.estado !== "Baja").map((c) => c.nombre);
  const concAct = cat.conceptos.filter((c) => c.estado !== "Inactivo" && c.estado !== "Suspendido");
  const last = (await store.getMeta("ultimaCuenta")) || cuentasAct[0];
  const tabs = [["movimiento", "Movimiento"], ["traspaso", "Traspaso"], ["operacion", "Compra / venta"], ["valoracion", "Valoración"]];
  let body = "";
  if (tab === "movimiento") body = `
    ${field("Concepto", `<input name="concepto" list="dl-conc" value="${esc(rec?.concepto || "")}" placeholder="Escriba para buscar…" required autocomplete="off"><datalist id="dl-conc">${concAct.map((c) => `<option value="${esc(c.nombre)}">${esc(c.transaccion)} · ${esc(c.categoria)}</option>`).join("")}</datalist>`, `<span id="conc-info"></span>`)}
    <div class="row2">${field("Importe (€)", money("importe", rec?.importe))}${field("Cuenta", `<select name="cuenta" required>${opt(cuentasAct, rec?.cuenta || last)}</select>`)}</div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${field("Título (opcional)", `<input name="titulo" value="${esc(rec?.titulo || "")}" placeholder="Por defecto, el concepto">`)}
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`;
  if (tab === "traspaso") { const out = pair?.find((r) => sentido(cat, r.concepto) === "Salida"), inn = pair?.find((r) => sentido(cat, r.concepto) === "Entrada");
    body = `<div class="row2">${field("Desde la cuenta", `<select name="desde" required>${opt(cuentasAct, out?.cuenta || last)}</select>`)}${field("Hacia la cuenta", `<select name="hacia" required>${opt(cuentasAct, inn?.cuenta || brokers[0] || "", "Elija…")}</select>`)}</div>
    ${field("Importe (€)", money("importe", out?.importe))}
    <div class="row2">${field("Fecha", dateIn("fecha", out?.fecha))}${field("Hora", timeIn("hora", out?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc(out?.notas || "")}">`, "Se anotan dos filas: salida en la cuenta de origen y entrada en la de destino. No cuenta como gasto ni como ingreso.")}`; }
  if (tab === "operacion") { if (!cat.activos.length) body = `<p class="hint">No hay activos en la pestaña Inversiones › Cartera del Excel.</p>`; else body = `
    ${field("Activo", `<select name="activo" required>${opt(cat.activos.map((a) => a.nombre), rec?.activo, "Elija…")}</select>`, `<span id="act-info"></span>`)}
    ${field("Operación", `<div class="seg" id="seg-op">${["Compra", "Venta parcial", "Venta total", "Dividendo"].map((o) => `<label><input type="radio" name="operacion" value="${o}" ${(rec?.operacion || "Compra") === o ? "checked" : ""}><span>${o}</span></label>`).join("")}</div>`)}
    <div class="row2">${field("Importe (€)", money("importe", rec?.importe), "Euros invertidos o cobrados, sin comisión")}${field("Comisiones (€)", money("comisiones", rec?.comisiones ?? "", false))}</div>
    <div class="total" id="op-total"></div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`; }
  if (tab === "valoracion") { if (!brokers.length) body = `<p class="hint">No hay cuentas de tipo «Corretaje» en el Excel.</p>`; else {
    const cta = rec?.cuenta || brokers[0];
    body = `${field("Cuenta de corretaje", `<select name="cuenta" required>${opt(brokers, cta)}</select>`)}
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${rec?.activo ? field(`Valor de «${esc(rec.activo)}» (€)`, money("valor", rec.valor)) : field("Valor total de la cuenta (€)", money("valor", rec?.valor), "Lo que le muestra el bróker en este momento: posiciones + efectivo")}
    <div class="result" id="val-res"></div>
    ${rec ? "" : `<details class="assets"><summary>Detalle por activo (opcional)</summary><div id="val-assets"></div></details>`}
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`; } }
  view().innerHTML = `${rec ? "" : `<div class="tabs">${tabs.map(([k, t]) => `<a href="#/anotar/${k}" class="${k === tab ? "on" : ""}">${t}</a>`).join("")}</div>`}
    ${card(rec ? "Editar anotación" : "", `<form id="frm" novalidate>${body}<p class="err" id="err"></p>
      <div class="btns"><button class="pri" type="submit">${rec ? "Guardar cambios" : "Guardar"}</button>${rec ? `<button type="button" class="danger" id="del">Anular</button><button type="button" id="cancel">Cancelar</button>` : ""}</div></form>`)}
    ${rec ? `<p class="hint center">Creada ${new Date(rec.creado).toLocaleString("es-ES")} · modificada ${new Date(rec.mod).toLocaleString("es-ES")} en «${esc(rec.dev || "")}»${rec.origen === "excel" ? " · importada del Excel" : ""}</p>` : ""}`;
  const F = $("#frm"); const val = (n) => F.elements[n]?.value?.trim?.() ?? "";
  // ayudas en vivo
  const live = () => {
    if (tab === "movimiento") { const c = cat.conceptos.find((x) => x.nombre === val("concepto")); $("#conc-info").innerHTML = c ? `<span class="chip ${c.transaccion === "Gasto" ? "g" : c.transaccion === "Ingreso" ? "i" : "n"}">${esc(c.transaccion)}</span> ${esc(c.categoria)}${c.estado !== "Activo" ? " · " + esc(c.estado) : ""}` : val("concepto") ? `<span class="chip w">No existe en el Excel</span>` : ""; }
    if (tab === "operacion") { const a = cat.activos.find((x) => x.nombre === val("activo")); $("#act-info").textContent = a ? `${a.tipo} · ${a.cuenta}` : ""; const op = F.elements.operacion?.value || "Compra"; const i = num(val("importe")) || 0, c = num(val("comisiones")) || 0;
      $("#op-total").innerHTML = i ? `${op === "Compra" ? "Total cargado por el bróker" : "Total abonado por el bróker"}: <b>${eur(op === "Compra" ? i + c : i - c)}</b>` : ""; }
    if (tab === "valoracion" && $("#val-res")) { const cta = val("cuenta"), v = num(val("valor")); const st = stamp(val("fecha"), val("hora"));
      if (!rec?.activo && v != null) { const ap = S.calc.aportAt(cta, st); const b = S.calc.brokers.find((x) => x.cuenta === cta); const prev = b?.historial.filter((h) => stamp(h.fecha, h.hora) < st && h.id !== rec?.id).pop();
        const g = v - ap; $("#val-res").innerHTML = `<div>Aportado por usted hasta ese momento: <b>${eur(ap)}</b></div><div class="big" style="color:${sgn(g)}">${g >= 0 ? "Ha ganado" : "Ha perdido"} ${eur(Math.abs(g))} <small>${ap > 0 ? pct(g / ap) : ""}</small></div>${prev ? `<div>Desde la valoración anterior (${fdate(prev.fecha)}): <b style="color:${sgn(g - prev.resultado)}">${seur(g - prev.resultado)}</b></div>` : ""}`; }
      else $("#val-res").innerHTML = "";
      const box = $("#val-assets"); if (box && box.dataset.cta !== cta) { box.dataset.cta = cta; const as = cat.activos.filter((a) => a.cuenta === cta); box.innerHTML = as.length ? as.map((a, k) => field(esc(a.nombre), `<input name="va_${k}" data-activo="${esc(a.nombre)}" inputmode="decimal" placeholder="Sin anotar">`)).join("") : `<p class="hint">Esta cuenta no tiene activos en el Excel.</p>`; } }
  };
  F.addEventListener("input", live); F.addEventListener("change", live); live();
  $("#cancel")?.addEventListener("click", () => history.back());
  $("#del")?.addEventListener("click", async () => { if (!confirm("¿Anular esta anotación? Dejará de contar en los saldos (queda registrada como anulada).")) return; await save((pair || [rec]).map((r) => ({ ...r, anulado: true }))); toast("Anotación anulada"); location.hash = "#/movimientos"; });
  F.addEventListener("submit", async (e) => {
    e.preventDefault(); const err = (m) => { $("#err").textContent = m; return false; };
    const fecha = val("fecha"), hora = val("hora"), notas = val("notas"); if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return err("Indique una fecha válida.");
    let out = [];
    if (tab === "movimiento") { const c = val("concepto"), imp = num(val("importe"));
      if (!cat.conceptos.some((x) => x.nombre === c)) return err("Elija un concepto de la lista (debe existir en el Excel).");
      if (!(imp > 0)) return err("El importe debe ser mayor que cero (el signo lo da el concepto).");
      out = [{ ...(rec || { id: uid("m") }), tipo: "registro", titulo: val("titulo"), fecha, hora, cuenta: val("cuenta"), concepto: c, importe: round2(imp), notas, anulado: false }];
      await store.setMeta("ultimaCuenta", val("cuenta")); }
    if (tab === "traspaso") { const d = val("desde"), h = val("hacia"), imp = num(val("importe")); const tc = (await store.getMeta("conceptosTraspaso")) || defaultTransfer();
      if (!h || d === h) return err("Elija dos cuentas distintas."); if (!(imp > 0)) return err("El importe debe ser mayor que cero.");
      if (!tc.salida || !tc.entrada) return err("Defina en Ajustes los conceptos de traspaso.");
      const g = rec?.grupo || uid("t"); const o = pair?.find((r) => sentido(cat, r.concepto) === "Salida"), i = pair?.find((r) => sentido(cat, r.concepto) === "Entrada");
      out = [{ ...(o || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso a ${h}`, fecha, hora, cuenta: d, concepto: tc.salida, importe: round2(imp), notas, anulado: false },
             { ...(i || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso desde ${d}`, fecha, hora, cuenta: h, concepto: tc.entrada, importe: round2(imp), notas, anulado: false }]; }
    if (tab === "operacion") { const a = val("activo"), op = F.elements.operacion.value, imp = num(val("importe")), com = num(val("comisiones")) || 0;
      if (!a) return err("Elija el activo."); if (!(imp > 0)) return err("El importe debe ser mayor que cero."); if (com < 0) return err("Las comisiones no pueden ser negativas.");
      out = [{ ...(rec || { id: uid("o") }), tipo: "operacion", fecha, hora, activo: a, operacion: op, importe: round2(imp), comisiones: round2(com), notas, anulado: false }]; }
    if (tab === "valoracion") { const cta = val("cuenta"), v = num(val("valor")); if (v == null || v < 0) return err("Indique el valor en euros.");
      out = [{ ...(rec || { id: uid("v") }), tipo: "valoracion", fecha, hora, cuenta: cta, activo: rec?.activo || "", valor: round2(v), notas, anulado: false }];
      if (!rec) $$("#val-assets input").forEach((inp) => { const x = num(inp.value); if (x != null) out.push({ id: uid("v"), tipo: "valoracion", fecha, hora, cuenta: cta, activo: inp.dataset.activo, valor: round2(x), notas: "", anulado: false }); }); }
    await save(out); toast(rec ? "Cambios guardados" : "Anotación guardada");
    if (rec) history.back(); else { location.hash = "#/anotar/" + tab; renderForm(null, tab); }
  });
}
function defaultTransfer() { const nc = S.cat.conceptos.filter((c) => c.transaccion === "No procesable");
  return { salida: (nc.find((c) => /transfer/i.test(c.nombre) && c.sentido === "Salida") || nc.find((c) => c.sentido === "Salida"))?.nombre || "", entrada: (nc.find((c) => /transfer/i.test(c.nombre) && c.sentido === "Entrada") || nc.find((c) => c.sentido === "Entrada"))?.nombre || "" }; }

// ------------------------------------------------------------------ inversión
function renderInv() {
  const bs = S.calc.brokers; if (!bs.length) { view().innerHTML = card("Inversión", `<p class="hint">No hay cuentas de tipo «Corretaje» en el Excel.</p>`); return; }
  const m = new Date().getMonth();
  view().innerHTML = bs.map((b) => {
    const mm = b.mensual.slice(0, m + 1);
    return `${card(esc(b.cuenta), `<div class="grid kpis">${kpi("Vale ahora", eur(b.valor), b.ultima ? `Valoración del ${fdate(b.ultima.fecha)} ${b.ultima.hora}` : "Sin valoraciones: valor a coste")}${kpi("Aportado por usted", eur(b.aportado), "Neto: aportaciones − retiradas")}${kpi("Ganancia / pérdida", seur(b.ganancia), b.rent != null ? pct(b.rent) + " sobre lo aportado" : "", sgn(b.ganancia))}${kpi("Efectivo sin invertir", eur(b.efectivo), b.noAsignado ? "No asignado a activos: " + seur(b.noAsignado) : "")}</div>
      <div class="btns"><a class="btn" href="#/anotar/valoracion">Anotar valoración</a><a class="btn ghost" href="#/anotar/operacion">Anotar compra / venta</a></div>`)}
    <div class="grid two">${card("Lo que vale frente a lo aportado", combo({ labels: mm.map((_, i) => MESES[i].slice(0, 3)), bars: [{ name: "Aportado", color: "#C9D1DA", values: mm.map((x) => x?.aportado ?? null) }], lines: [{ name: "Valor", color: "#00003C", values: mm.map((x) => x?.valor ?? null) }] }))}
    ${card("Ganancia acumulada en cada valoración", b.historial.length ? combo({ labels: b.historial.slice(-12).map((h) => fdate(h.fecha).slice(0, 5)), bars: [{ name: "Cambio", color: (v) => (v >= 0 ? "#1BEB83" : "#F87171"), values: b.historial.slice(-12).map((h) => h.cambio) }], lines: [{ name: "Ganancia acumulada", color: "#003C32", values: b.historial.slice(-12).map((h) => h.resultado) }] }) : `<p class="hint">Anote valoraciones para ver la evolución.</p>`)}</div>
    ${card("Posiciones", `<div class="tbl"><table><thead><tr><th>Activo</th><th>Coste</th><th>Valor</th><th>Latente</th><th>Realizado + div.</th></tr></thead><tbody>${b.posiciones.filter((p) => p.estado !== "Sin operaciones").map((p) => `<tr><td><b>${esc(p.nombre)}</b><small>${esc(p.tipo)} · ${p.valorado ? "valorado " + fdate(p.valorado.fecha) : "a coste (sin valorar)"}</small></td><td>${eur(p.coste)}</td><td>${eur(p.valor)}</td><td style="color:${sgn(p.latente)}">${seur(p.latente)}</td><td style="color:${sgn(p.realizado + p.dividendos)}">${seur(p.realizado + p.dividendos)}</td></tr>`).join("")}</tbody></table></div>`)}
    ${card("Valoraciones anotadas", `<div class="tbl"><table><thead><tr><th>Fecha</th><th>Valor</th><th>Aportado</th><th>Ganancia</th><th>Cambio</th></tr></thead><tbody>${[...b.historial].reverse().slice(0, 30).map((h) => `<tr class="item" data-id="${h.id}"><td>${fdate(h.fecha)} <small>${h.hora}</small></td><td>${eur(h.valor)}</td><td>${eur(h.aportado)}</td><td style="color:${sgn(h.resultado)}"><b>${seur(h.resultado)}</b></td><td style="color:${sgn(h.cambio)}">${h.cambio == null ? "—" : seur(h.cambio)}</td></tr>`).join("")}</tbody></table></div>`)}`;
  }).join(""); bindItems();
}

// ------------------------------------------------------------------ ajustes
async function renderSettings() {
  const ex = await store.getMeta("excel"), last = await store.getMeta("lastSync"), dev = (await store.getMeta("device")) || "", tc = (await store.getMeta("conceptosTraspaso")) || defaultTransfer();
  const np = S.cat.conceptos.filter((c) => c.transaccion === "No procesable").map((c) => c.nombre); const acc = auth.account();
  view().innerHTML = `
  ${card("Conexión con OneDrive", S.demo ? `<p>Está en <b>modo demostración</b>. Los datos son de ejemplo y solo están en este dispositivo.</p><div class="btns"><button class="pri" id="s-real" ${auth.configured() ? "" : "disabled"}>Salir de la demostración y conectar OneDrive</button><button id="s-demo">Reiniciar la demostración</button></div>${auth.configured() ? "" : `<p class="hint">Falta configurar el «Id. de aplicación» de Microsoft Entra.</p>`}`
    : `<p>${acc ? `Conectado como <b>${esc(acc.name || "")}</b> (${esc(acc.user || "")}).` : "Sin sesión iniciada."} ${last ? "Última sincronización: " + new Date(last).toLocaleString("es-ES") + "." : ""}</p>
       <p class="hint">Carpeta: OneDrive › Aplicaciones › (nombre de la aplicación) › ${CONFIG.DATA_FOLDER}. Ponga su libro de Excel en la carpeta de la aplicación.</p>
       <div class="btns"><button class="pri" id="s-sync">Sincronizar ahora</button>${acc ? `<button id="s-out">Cerrar sesión</button>` : `<button id="s-in">Iniciar sesión</button>`}</div>`)}
  ${card("Libro de Excel", `<p>${ex ? `Listas leídas de <b>${esc(ex.name)}</b> el ${new Date(ex.leido).toLocaleString("es-ES")}: ${S.cat.cuentas.length} cuentas, ${S.cat.conceptos.length} conceptos y ${S.cat.activos.length} activos.` : "Aún no se ha leído el libro."}</p>
     ${S.demo ? "" : `<div class="btns"><button id="s-excel">Volver a leer las listas</button><button id="s-import">Importar el histórico del Excel</button></div><p class="hint">«Importar el histórico» copia una sola vez a OneDrive los movimientos, operaciones y valoraciones que ya tiene en el libro. Si lo repite, no se duplican.</p>`}`)}
  ${card("Traspasos entre cuentas", `<div class="row2">${field("Concepto de salida", `<select id="tc-s">${opt(np, tc.salida)}</select>`)}${field("Concepto de entrada", `<select id="tc-e">${opt(np, tc.entrada)}</select>`)}</div>`)}
  ${card("Este dispositivo", `${field("Nombre", `<input id="s-dev" value="${esc(dev)}" placeholder="Por ejemplo: Móvil, Portátil">`, "Aparece en cada anotación para saber desde dónde se hizo.")}
     <div class="btns"><button id="s-export">Descargar copia de seguridad (JSON)</button></div>`)}
  <p class="hint center">Centro Financiero ${CONFIG.VERSION} · ${S.recs.length} anotaciones en este dispositivo · ${S.pending.size} pendientes de enviar</p>`;
  const on = (id, fn) => $(id)?.addEventListener("click", fn);
  on("#s-demo", startDemo);
  on("#s-real", async () => { if (!confirm("Se borrarán los datos de ejemplo de este dispositivo. ¿Continuar?")) return; await store.clearAll(); auth.login(); });
  on("#s-sync", () => syncNow().then(afterSync).then(() => renderSettings()));
  on("#s-out", async () => { await auth.logout(); renderSettings(); });
  on("#s-in", () => auth.login());
  on("#s-excel", async () => { const r = await rescanExcel(); await reload(); render(); toast(r.ok ? "Listas actualizadas" : "No se pudo leer: " + (r.error || r.state)); });
  on("#s-import", async () => { try { toast("Leyendo el libro…"); const t = await excelTables(); const recs = await recordsFromTables(t, (await store.getMeta("device")) || "importación");
      const have = new Set(S.recs.map((r) => r.id)); const nuevos = recs.filter((r) => !have.has(r.id));
      if (!nuevos.length) { toast(`No hay nada nuevo: las ${recs.length} anotaciones del libro ya están importadas.`); return; }
      if (!confirm(`Se importarán ${nuevos.length} anotaciones nuevas (${recs.length - nuevos.length} ya estaban). ¿Continuar?`)) return;
      await store.putMany(nuevos); await store.queue(nuevos.map((r) => r.id)); await reload(); render(); scheduleSync(100); toast(`${nuevos.length} anotaciones importadas`);
    } catch (e) { toast("Error: " + e.message); } });
  $("#tc-s").onchange = $("#tc-e").onchange = async () => { await store.setMeta("conceptosTraspaso", { salida: $("#tc-s").value, entrada: $("#tc-e").value }); toast("Guardado"); };
  $("#s-dev").onchange = async (e) => { await store.setMeta("device", e.target.value.trim()); toast("Guardado"); };
  on("#s-export", () => { const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), catalogo: S.cat, anotaciones: S.recs }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `centro-financiero-${today()}.json`; a.click(); });
}

// ------------------------------------------------------------------ arranque
(async function boot() {
  shell();
  try { await auth.load(); const t = await auth.handleRedirect(); if (t) { if (!(await store.getMeta("device"))) await store.setMeta("device", /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "Móvil" : "Ordenador"); } }
  catch (e) { toast("Inicio de sesión: " + e.message); }
  await reload(); render();
  if (!S.demo && auth.configured() && (auth.signedIn() || window.__TEST_TOKEN__)) {
    if (!S.cat) view().innerHTML = card("", `<p>Conectando con OneDrive y leyendo su libro de Excel…</p>`);
    const r = await syncNow(); await reload(); render();
    if (!S.cat && r.ok) view().innerHTML = card("Falta el libro de Excel", `<p>Ya existe su carpeta en OneDrive: <b>Aplicaciones › (nombre de la aplicación)</b>. Copie allí su libro <b>Centro de Control Financiero.xlsx</b> y pulse el botón.</p><div class="btns"><button class="pri" id="retry">Ya lo he copiado</button></div>`), $("#retry")?.addEventListener("click", async () => { await rescanExcel(); await reload(); render(); });
    if (!S.cat && !r.ok) view().innerHTML = card("No se pudo conectar", `<p>${esc(r.error || r.state)}</p><div class="btns"><button class="pri" onclick="location.reload()">Reintentar</button></div>`);
  }
  setInterval(() => { if (document.visibilityState === "visible") syncNow().then(afterSync); }, 120000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleSync(300); });
  if ("serviceWorker" in navigator && !window.__TEST_TOKEN__ && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js");
})();
