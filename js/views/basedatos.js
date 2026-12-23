// Mis datos (antes «Base de datos»): cuentas, conceptos, clasificaciones, suscripciones y activos. Todo editable.
import { sinNumeros } from "../numeros.js";
import { $, $$, esc, eur, seur, pct, pc, fdate, num, round2, today, MESES } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, mountTable, opt, sgn, chip, toast, estadoChip, avisoChip, modal, closeModal, field, cabecera, MES3, OK, RED } from "../ui.js";
import { combo } from "../charts.js";
import { LISTAS, PRESUP_LISTAS, ESTADOS_CUENTA, ESTADOS_CONCEPTO, ESTADOS_SUSCRIPCION, PAGOS, BLOQUES, newId, effects } from "../db.js";
import { listHtml, bindItems } from "./movimientos.js";

// Lo que era «Base de datos»: Ajustes › Mis cuentas · Conceptos · Clasificaciones, Planificar › Próximos pagos (Mis suscripciones) e Inversión › Activos
const TIT = { cuentas: "Mis cuentas", conceptos: "Conceptos", clasificaciones: "Clasificaciones", suscripciones: "Mis suscripciones", activos: "Activos" };
let VIEW = null;
export function renderDatos(view, sub = "cuentas", arg = "") {
  VIEW = view; const head = cabecera(TIT[sub] || "Mis datos");
  ({ cuentas, conceptos, clasificaciones, suscripciones, activos }[sub] || cuentas)(view, head, arg);
}
const refresh = () => VIEW && ctx.render();
const val = (f, n) => f.elements[n]?.value?.trim?.() ?? "";
// formulario genérico: [{n, t, type, opts, hint, full}]
function formHtml(spec, o) {
  return `<form id="ef" novalidate class="grid2">${spec.map((s) => {
    const v = o[s.n]; let input;
    if (s.type === "select") input = `<select name="${s.n}">${opt(s.opts, v ?? "", s.ph ?? null)}</select>`;
    else if (s.type === "list") input = `<input name="${s.n}" list="dl-${s.n}" value="${esc(v ?? "")}" autocomplete="off" placeholder="${s.ph || "Elija o escriba uno nuevo"}"><datalist id="dl-${s.n}">${s.opts.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
    else if (s.type === "date") input = `<input type="date" name="${s.n}" value="${esc(v || "")}">`;
    else if (s.type === "num") input = `<input name="${s.n}" inputmode="decimal" autocomplete="off" placeholder="${s.ph || ""}" value="${v != null && v !== "" ? esc(String(s.pct ? round2(v * 100) : v).replace(".", ",")) : ""}">`;
    else if (s.type === "area") input = `<textarea name="${s.n}" rows="3" placeholder="${esc(s.ph || "")}">${esc(v ?? "")}</textarea>`;
    else input = `<input name="${s.n}" value="${esc(v ?? "")}" ${s.req ? "required" : ""} placeholder="${esc(s.ph || "")}">`;
    return field(s.t, input, s.hint || "", s.full ? "full" : "");
  }).join("")}<p class="err full" id="eerr"></p></form>`;
}
function readForm(f, spec, base) { const o = { ...base }; for (const s of spec) { const v = val(f, s.n); o[s.n] = s.type === "num" ? (num(v) == null ? null : s.pct ? num(v) / 100 : num(v)) : v; } return o; }
const err = (m) => { $("#eerr").textContent = m; };
async function ensureClasif(o) {
  for (const l of ["transaccion", ...PRESUP_LISTAS]) if (o[LISTAS[l].campo]) o[LISTAS[l].campo] = sinNumeros(o[LISTAS[l].campo], true);  // crea al vuelo las clasificaciones nuevas escritas en un concepto
  const nuevos = [];
  for (const l of ["transaccion", ...PRESUP_LISTAS]) { const v = o[LISTAS[l].campo]; if (v && !S.cat.clasif[l].some((c) => c.nombre === v)) nuevos.push({ id: newId("clasif"), tipo: "clasif", lista: l, nombre: v, descripcion: "", ajuste: null, objetivo: null, anulado: false }); }
  if (nuevos.length) await ctx.save(nuevos);
  return nuevos.length;
}
function dupName(tipo, nombre, id, lista) { return S.recs.some((r) => !r.anulado && r.tipo === tipo && r.id !== id && (lista ? r.lista === lista : true) && r.nombre.toLowerCase() === nombre.toLowerCase()); }
const actions = (o, extra = "") => `<div class="btns"><button class="pri" id="e-save">Guardar</button>${extra}${o.id ? `<button class="danger" id="e-del">Eliminar</button>` : ""}<button id="e-x">Cancelar</button></div>`;

// ================================================================== CUENTAS
function cuentas(view, head) {
  const E = S.E, rows = E.cuentas;
  view.innerHTML = `${head}<div class="grid kpis k4">${kpi("Patrimonio total", eur(E.patrimonio))}${kpi("Capital inicial total", eur(E.capitalTotal))}${kpi("Cuentas activas", rows.filter((c) => c.estado === "Activa").length, `${rows.filter((c) => c.estado === "Suspendida").length} suspendidas · ${rows.filter((c) => c.estado === "Baja").length} de baja`)}${kpi("Avisos", rows.filter((c) => c.aviso !== "OK").length, "", rows.some((c) => c.aviso !== "OK") ? "#B24A0D" : "")}</div>
    ${card("Cuentas", `<div id="t"></div>`, "", `<button class="pri" id="new">+ Nueva cuenta</button>`)}`;
  mountTable($("#t"), { rows, search: true, onRow: editCuenta,
    cols: [{ k: "nombre", t: "Cuenta", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.entidad || "")}</small>` }, { k: "tipoCuenta", t: "Tipo" }, { k: "estado", t: "Estado", f: estadoChip }, { k: "alta", t: "Alta", f: fdate }, { k: "baja", t: "Baja", f: fdate },
      { k: "capital", t: "Capital inicial", a: "r", f: eur }, { k: "entradas", t: "Entradas", a: "r", f: eur }, { k: "salidas", t: "Salidas", a: "r", f: eur }, { k: "saldo", t: "Saldo actual", a: "r", f: (v, r) => `<b>${eur(v)}</b>${Math.abs(r.futuro || 0) > 0.004 ? `<small>${seur(r.futuro)} con fecha futura</small>` : ""}` },
      { k: "peso", t: "Peso", a: "r", f: (v) => pc(v) }, { k: "movimientos", t: "Mov.", a: "r" }, { k: "ultimo", t: "Último mov.", f: fdate }, { k: "aviso", t: "Aviso", f: avisoChip }],
    foot: (c) => ({ nombre: "<b>Total</b>", capital: `<b>${eur(E.capitalTotal)}</b>`, entradas: `<b>${eur(rows.reduce((s, r) => s + r.entradas, 0))}</b>`, salidas: `<b>${eur(rows.reduce((s, r) => s + r.salidas, 0))}</b>`, saldo: `<b>${eur(E.patrimonio)}</b>` }[c.k]) });
  $("#new").onclick = () => editCuenta(null);
}
export function editCuenta(c) {
  const o = c ? S.recs.find((r) => r.id === c.id) : { tipo: "cuenta", estado: "Activa", alta: today(), capital: 0, tipoCuenta: "Ordinaria" };
  const st = c ? S.E.cuentas.find((x) => x.id === c.id) : null;
  const spec = [{ n: "nombre", t: "Nombre de la cuenta", req: 1 }, { n: "entidad", t: "Entidad" }, { n: "tipoCuenta", t: "Tipo de cuenta", type: "select", opts: S.cat.clasif.tipoCuenta.map((x) => x.nombre) },
    { n: "capital", t: "Capital inicial (€)", type: "num", hint: "Saldo con el que empieza a registrar la cuenta" }, { n: "alta", t: "Fecha de alta", type: "date" }, { n: "estado", t: "Estado", type: "select", opts: ESTADOS_CUENTA },
    { n: "baja", t: "Fecha de baja o suspensión", type: "date" }, { n: "notas", t: "Notas", full: 1 }];
  const hist = c ? S.E.history(c.nombre).reverse() : [];
  const y = new Date().getFullYear(); const mm = c ? Array.from({ length: new Date().getMonth() + 1 }, (_, m) => S.E.balanceDay(c.nombre, new Date(y, m + 1, 0) > new Date() ? today() : `${y}-${String(m + 1).padStart(2, "0")}-${new Date(y, m + 1, 0).getDate()}`)) : [];
  modal(c ? esc(c.nombre) : "Nueva cuenta", `${st ? `<div class="grid kpis k4">${kpi("Saldo actual", eur(st.saldo))}${kpi("Entradas", eur(st.entradas), "", OK)}${kpi("Salidas", eur(st.salidas), "", RED, "#D92D20")}${kpi("Peso", pc(st.peso), `${st.movimientos} movimientos`)}</div>` : ""}
    ${formHtml(spec, o)}${actions(o, c ? `${o.estado !== "Activa" ? `<button id="e-act">Reactivar</button>` : `<button id="e-sus">Suspender hoy</button><button id="e-baja">Dar de baja hoy</button>`}` : "")}
    ${c ? `<h3>Evolución del saldo ${y}</h3>${combo({ labels: MES3.slice(0, mm.length), lines: [{ name: "Saldo a fin de mes", color: "#FF6A13", values: mm }] })}<h3>Histórico de actividad</h3><div id="eh"></div>` : ""}`, { wide: !!c, onMount: (d) => {
      if (c) mountTable(d.querySelector("#eh"), { rows: hist, search: true, pageSize: 25, onRow: (x) => { closeModal(); ctx.editar(x.id); }, empty: "Sin movimientos.",
        cols: [{ k: "fecha", t: "Fecha", f: (v, x) => `${fdate(v)} <small>${x.hora}</small>`, s: (x) => x.st }, { k: "concepto", t: "Concepto", f: (v, x) => `<b>${esc(x.r.titulo || v)}</b><small>${esc(v)}</small>` }, { k: "flow", t: "Importe", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "saldo", t: "Saldo", a: "r", f: eur }] });
      const F = $("#ef", d);
      const save = async (patch = {}) => { const n = { ...readForm(F, spec, { ...o, ...patch }), ...patch };
        // los botones «Suspender hoy», «Dar de baja hoy» y «Reactivar» mandan sobre el formulario
        if (!n.nombre) return err("Indique el nombre.");
        if (dupName("cuenta", n.nombre, o.id)) return err("Ya existe una cuenta con ese nombre."); if (n.estado !== "Activa" && !n.baja) n.baja = today(); if (n.estado === "Activa") n.baja = "";
        await ctx.saveItem("cuenta", { id: o.id || newId("cuenta"), ...n, capital: n.capital || 0 }); closeModal(); toast("Cuenta guardada"); };
      $("#e-save", d).onclick = () => save(); $("#e-x", d).onclick = closeModal;
      $("#e-sus", d) && ($("#e-sus", d).onclick = () => save({ estado: "Suspendida", baja: today() })); $("#e-baja", d) && ($("#e-baja", d).onclick = () => save({ estado: "Baja", baja: today() }));
      $("#e-act", d) && ($("#e-act", d).onclick = () => save({ estado: "Activa", baja: "" }));
      F.elements.estado.onchange = () => { F.elements.baja.closest("label").style.opacity = F.elements.estado.value === "Activa" ? 0.5 : 1; }; F.elements.estado.onchange();
      $("#e-del", d) && ($("#e-del", d).onclick = async () => { if (st?.movimientos) return err(`No se puede eliminar: tiene ${st.movimientos} movimientos. Dela de baja en su lugar.`); if (!confirm("¿Eliminar la cuenta?")) return; await ctx.save([{ ...o, anulado: true }]); closeModal(); toast("Cuenta eliminada"); });
    } });
}

// ================================================================== CONCEPTOS
const CF = { trans: "", cat: "", estado: "", bloque: "" };
function conceptos(view, head) {
  const E = S.E, B = E.budget(); const just = new Map(B.rows.map((r) => [r.concepto, r]));
  let rows = E.conceptos.map((c) => ({ ...c, presup: just.get(c.nombre)?.final ?? null, just: just.get(c.nombre)?.just || c.justificacion || "" }));
  if (CF.trans) rows = rows.filter((c) => c.transaccion === CF.trans); if (CF.cat) rows = rows.filter((c) => c.categoria === CF.cat);
  if (CF.estado) rows = rows.filter((c) => c.estado === CF.estado); if (CF.bloque) rows = rows.filter((c) => (CF.bloque === "—" ? !c.bloque : c.bloque === CF.bloque));
  const all = E.conceptos;
  view.innerHTML = `${head}<div class="grid kpis k4">${kpi("Conceptos", all.length, `${all.filter((c) => c.estado === "Activo").length} activos`)}${kpi("Gasto", all.filter((c) => c.transaccion === "Gasto").length)}${kpi("Ingreso", all.filter((c) => c.transaccion === "Ingreso").length)}${kpi("Con avisos de validación", all.filter((c) => c.validacion !== "OK").length, "", all.some((c) => c.validacion !== "OK") ? "#B24A0D" : "")}</div>
    <div class="filters f4"><select id="c-t">${opt(S.cat.clasif.transaccion.map((x) => x.nombre), CF.trans, "Todas las transacciones")}</select><select id="c-c">${opt(S.cat.clasif.categoria.map((x) => x.nombre), CF.cat, "Todas las categorías")}</select>
      <select id="c-e">${opt(ESTADOS_CONCEPTO, CF.estado, "Todos los estados")}</select><select id="c-b">${opt([...BLOQUES, ["—", "Sin bloque"]], CF.bloque, "Necesidad y deseo")}</select></div>
    ${card("Conceptos", `<div id="t"></div>`, "", `<button class="pri" id="new">+ Nuevo concepto</button>`)}`;
  mountTable($("#t"), { rows, search: true, sort: { k: "nombre", d: 1 }, onRow: editConcepto,
    cols: [{ k: "nombre", t: "Concepto", f: (v) => `<b>${esc(v)}</b>` }, { k: "transaccion", t: "Transacción", f: (v) => chip(v || "—", v === "Gasto" ? "g" : v === "Ingreso" ? "i" : "n") }, { k: "categoria", t: "Categoría" },
      { k: "naturaleza", t: "Naturaleza económica" }, { k: "tipoOp", t: "Tipo de operación" }, { k: "grupo", t: "Grupo contable" }, { k: "periodicidad", t: "Periodicidad" }, { k: "estado", t: "Estado", f: estadoChip },
      { k: "bloque", t: "50/30/20", f: (v) => (v ? chip(v, v === "Necesidad" ? "s" : "n") : "") }, { k: "usos", t: "Usos", a: "r" }, { k: "acumulado", t: "Importe acumulado", a: "r", f: eur }, { k: "ultimo", t: "Último uso", f: fdate },
      { k: "gastoBase", t: "Gasto año base", a: "r", f: (v) => (v == null ? "" : eur(v)) }, { k: "presup", t: "Presupuesto", a: "r", f: (v) => (v == null ? "" : eur(v)) }, { k: "validacion", t: "Validación", f: avisoChip }] });
  $("#new").onclick = () => editConcepto(null);
  [["#c-t", "trans"], ["#c-c", "cat"], ["#c-e", "estado"], ["#c-b", "bloque"]].forEach(([id, k]) => ($(id).onchange = (e) => { CF[k] = e.target.value; conceptos(view, head); }));
}
export function editConcepto(c) {
  const o = c ? S.recs.find((r) => r.id === c.id) : { tipo: "concepto", estado: "Activo", transaccion: "Gasto", sentido: "Salida" };
  const st = c ? S.E.concepto.get(c.nombre) : null; const br = c ? S.E.budget().rows.find((r) => r.concepto === c.nombre) : null;
  const L = (l) => S.cat.clasif[l].map((x) => x.nombre);
  const spec = [{ n: "nombre", t: "Concepto", req: 1 }, { n: "transaccion", t: "Transacción", type: "select", opts: L("transaccion") }, { n: "sentido", t: "Sentido en cuenta", type: "select", opts: ["Entrada", "Salida"], hint: "Solo cuenta en transacciones que no fijan el efecto (p. ej. No procesable)" },
    { n: "categoria", t: "Categoría", type: "list", opts: L("categoria") }, { n: "naturaleza", t: "Naturaleza económica", type: "list", opts: L("naturaleza") }, { n: "tipoOp", t: "Tipo de operación", type: "list", opts: L("tipoOp") },
    { n: "grupo", t: "Grupo contable", type: "list", opts: L("grupo") }, { n: "periodicidad", t: "Periodicidad", type: "list", opts: L("periodicidad") }, { n: "estado", t: "Estado", type: "select", opts: ESTADOS_CONCEPTO },
    { n: "bloque", t: "Regla 50/30/20", type: "select", opts: BLOQUES, ph: "— (no aplica)", hint: "Necesidad o deseo (solo para gastos)" }, { n: "presupuesto", t: "Presupuesto manual próximo año (€)", type: "num", ph: "Automático", hint: "Vacío = proyección automática" },
    { n: "descripcion", t: "Descripción", type: "area", full: 1 }, { n: "justificacion", t: "Justificación del presupuesto", type: "area", full: 1, ph: br && !o.justificacion ? br.just : "Se genera automáticamente", hint: "Déjela vacía para usar la justificación automática (se muestra en gris)." }];
  const subs = c ? S.E.suscripciones.filter((s) => s.concepto === c.nombre) : [];
  modal(c ? esc(c.nombre) : "Nuevo concepto", `${st ? `<div class="grid kpis k4">${kpi("Usos", st.usos, st.ultimo ? "Último " + fdate(st.ultimo) : "")}${kpi("Importe acumulado", eur(st.acumulado))}${kpi("Gasto año base", st.gastoBase == null ? "—" : eur(st.gastoBase))}${kpi("Validación", st.validacion, "", st.validacion === "OK" ? OK : "#B24A0D")}</div>` : ""}
    ${formHtml(spec, o)}${subs.length ? `<p class="hint">Vinculado a la suscripción ${subs.map((s) => `<b>${esc(s.nombre)}</b> (${esc(s.estado)})`).join(", ")}.</p>` : ""}${actions(o)}
    ${c ? `<h3>Últimos movimientos</h3><div id="em"></div>` : ""}`, { wide: true, onMount: (d) => {
      const F = $("#ef", d);
      const tog = () => { const t = S.cat.trans.get(F.elements.transaccion.value); F.elements.sentido.closest("label").style.opacity = !t || t.efectoCuenta === "Según concepto" ? 1 : 0.45; }; F.elements.transaccion.onchange = tog; tog();
      if (c) { const box = d.querySelector("#em"); box.innerHTML = listHtml(S.recs.filter((r) => r.tipo === "registro" && !r.anulado && r.concepto === c.nombre).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 12)); bindItems(box); box.querySelectorAll(".item").forEach((li) => li.addEventListener("click", closeModal)); }
      $("#e-save", d).onclick = async () => { const n = readForm(F, spec, o); if (!n.nombre) return err("Indique el nombre."); if (dupName("concepto", n.nombre, o.id)) return err("Ya existe un concepto con ese nombre.");
        const t = S.cat.trans.get(n.transaccion); if (t && t.efectoCuenta !== "Según concepto") n.sentido = t.efectoCuenta === "Suma" ? "Entrada" : "Salida";
        const nuevos = await ensureClasif(n); await ctx.saveItem("concepto", { id: o.id || newId("concepto"), ...n }); closeModal(); toast(nuevos ? `Concepto guardado (${nuevos} clasificación nueva creada)` : "Concepto guardado"); };
      $("#e-x", d).onclick = closeModal;
      $("#e-del", d) && ($("#e-del", d).onclick = async () => { if (st?.usos) return err(`No se puede eliminar: se usa en ${st.usos} movimientos. Póngalo «Inactivo» o «Suspendido».`); if (subs.length) return err("Está vinculado a una suscripción."); if (!confirm("¿Eliminar el concepto?")) return; await ctx.save([{ ...o, anulado: true }]); closeModal(); toast("Concepto eliminado"); });
    } });
}

// ================================================================== CLASIFICACIONES
let LISTA = "categoria";
function clasificaciones(view, head, arg) {
  if (arg && LISTAS[arg]) LISTA = arg;
  const E = S.E, B = E.budget(), y = new Date().getFullYear(), L = LISTAS[LISTA], items = S.cat.clasif[LISTA];
  const T = E.totals(`${y}-01-01`, E.today);
  const rows = items.map((it) => {
    const r = { ...it };
    if (L.campo) { const cs = S.cat.conceptos.filter((c) => c[L.campo] === it.nombre); r.n = cs.length; const xs = T.xs.filter((x) => (LISTA === "transaccion" ? x.tr : x[L.campo]) === it.nombre);
      r.gas = round2(xs.filter(E.isGas).reduce((s, x) => s + x.imp, 0)); r.ing = round2(xs.filter(E.isIng).reduce((s, x) => s + x.imp, 0)); r.mov = round2(xs.reduce((s, x) => s + x.imp, 0)); r.ops = xs.length;
      const f = B.factors[LISTA]?.[it.nombre]; if (f) { r.base = f.baseConceptos; r.factor = f.factor; r.resultante = f.resultante; r.desv = f.desviacion; } }
    else if (LISTA === "tipoCuenta") { r.n = S.cat.cuentas.filter((c) => c.tipoCuenta === it.nombre).length; r.saldo = round2(E.cuentas.filter((c) => c.tipoCuenta === it.nombre).reduce((s, c) => s + c.saldo, 0)); }
    else if (LISTA === "tipoActivo") r.n = S.cat.activos.filter((a) => a.tipoActivo === it.nombre).length;
    return r;
  });
  const isP = PRESUP_LISTAS.includes(LISTA);
  view.innerHTML = `${head}<div class="tabs small">${Object.entries(LISTAS).map(([k, l]) => `<a href="#/ajustes/clasificaciones/${k}" class="${k === LISTA ? "on" : ""}">${l.t}</a>`).join("")}</div>
    ${card(L.t, `<div id="t"></div><p class="hint">${LISTA === "transaccion" ? "Defina cómo afecta cada transacción a la cuenta y al patrimonio. «Según concepto» usa el sentido indicado en cada concepto (traspasos)." : isP ? `Importes del año ${y} hasta hoy. «Presupuesto ${esc(B.para)}» sale de la pestaña Presupuesto; aquí puede fijar el ajuste en % o un objetivo en €.` : ""}</p>`, "", `<button class="pri" id="new">+ Añadir</button>`)}`;
  const cols = [{ k: "nombre", t: L.s, f: (v, r) => `<b>${esc(v)}</b>${r.descripcion ? `<small class="wrap">${esc(r.descripcion)}</small>` : ""}`, w: 220 }];
  if (LISTA === "transaccion") cols.push({ k: "efectoCuenta", t: "Efecto en cuenta" }, { k: "efectoPatrimonio", t: "Efecto en patrimonio" }, { k: "n", t: "Conceptos", a: "r" }, { k: "mov", t: `Importe ${y}`, a: "r", f: eur }, { k: "ops", t: "Operaciones", a: "r" });
  else if (L.campo) cols.push({ k: "n", t: "Conceptos", a: "r" }, { k: "gas", t: `Gasto ${y}`, a: "r", f: (v) => (v ? eur(v) : "") }, { k: "ing", t: `Ingreso ${y}`, a: "r", f: (v) => (v ? eur(v) : "") },
    { k: "base", t: "Presup. conceptos", a: "r", f: (v) => (v ? eur(v) : "") }, { k: "ajuste", t: "Ajuste %", a: "r", f: (v) => (v == null ? "" : pct(v, 1)) }, { k: "objetivo", t: "Objetivo €", a: "r", f: (v) => (v == null ? "" : eur(v)) },
    { k: "resultante", t: `Presupuesto ${esc(B.para)}`, a: "r", f: (v) => (v ? `<b>${eur(v)}</b>` : "") }, { k: "desv", t: "Desviación", a: "r", f: (v) => (v == null ? "" : `<span style="color:${sgn(-v)}">${seur(v)}</span>`) });
  else if (LISTA === "tipoCuenta") cols.push({ k: "n", t: "Cuentas", a: "r" }, { k: "saldo", t: "Saldo", a: "r", f: eur }); else cols.push({ k: "n", t: "Activos", a: "r" });
  if (LISTA === "grupo") cols.splice(1, 0, { k: "uso", t: "Uso operativo", f: (v) => `<small class="wrap">${esc(v || "")}</small>` });
  mountTable($("#t"), { rows, search: true, onRow: (r) => editClasif(LISTA, r), cols,
    foot: L.campo && LISTA !== "transaccion" ? (c) => ({ nombre: "<b>Total</b>", gas: `<b>${eur(rows.reduce((s, r) => s + (r.gas || 0), 0))}</b>`, ing: `<b>${eur(rows.reduce((s, r) => s + (r.ing || 0), 0))}</b>`, resultante: `<b>${eur(rows.reduce((s, r) => s + (r.resultante || 0), 0))}</b>` }[c.k]) : null });
  $("#new").onclick = () => editClasif(LISTA, null);
}
function editClasif(lista, c) {
  const L = LISTAS[lista], o = c ? S.recs.find((r) => r.id === c.id) : { tipo: "clasif", lista };
  const spec = [{ n: "nombre", t: L.s, req: 1 }];
  if (lista === "transaccion") spec.push({ n: "efectoCuenta", t: "Efecto en la cuenta", type: "select", opts: ["Suma", "Resta", "Según concepto"] }, { n: "efectoPatrimonio", t: "Efecto en el patrimonio", type: "select", opts: ["Suma", "Resta", "Sin efecto"], hint: "Suma = ingreso · Resta = gasto · Sin efecto = no procesable" });
  if (PRESUP_LISTAS.includes(lista)) spec.push({ n: "ajuste", t: "Ajuste de presupuesto (%)", type: "num", pct: 1, ph: "0", hint: "Ej.: 5 sube un 5 %, −10 baja un 10 %" }, { n: "objetivo", t: "Objetivo de presupuesto (€)", type: "num", ph: "Sin objetivo", hint: "Si lo indica, prevalece sobre el ajuste %" });
  spec.push({ n: "descripcion", t: "Descripción", type: "area", full: 1 });
  if (lista === "grupo") spec.push({ n: "uso", t: "Uso operativo", type: "area", full: 1 }, { n: "criterio", t: "Criterio de imputación", type: "area", full: 1 });
  modal(c ? esc(c.nombre) : `Nuevo elemento · ${L.s}`, formHtml(spec, o) + actions(o), { onMount: (d) => {
    const F = $("#ef", d);
    $("#e-save", d).onclick = async () => { const n = readForm(F, spec, o); if (!n.nombre) return err("Indique el nombre."); if (dupName("clasif", n.nombre, o.id, lista)) return err("Ya existe."); await ctx.saveItem("clasif", { id: o.id || newId("clasif"), ...n, lista }); closeModal(); toast("Guardado"); };
    $("#e-x", d).onclick = closeModal;
    $("#e-del", d) && ($("#e-del", d).onclick = async () => { const used = (L.campo && S.cat.conceptos.some((x) => x[L.campo] === o.nombre)) || (lista === "tipoCuenta" && S.cat.cuentas.some((x) => x.tipoCuenta === o.nombre)) || (lista === "tipoActivo" && S.cat.activos.some((x) => x.tipoActivo === o.nombre));
      if (used) return err("No se puede eliminar: está en uso. Cambie antes los elementos que lo usan."); if (!confirm("¿Eliminar?")) return; await ctx.save([{ ...o, anulado: true }]); closeModal(); toast("Eliminado"); });
  } });
}

// ================================================================== SUSCRIPCIONES
// Las suscripciones dadas de baja o suspendidas hace más de 5 meses dejan de mostrarse (no se borran)
const MESES_OCULTAR = 5; let verAntiguas = false;
const antigua = (s) => { if (s.estado === "Activa" || !s.baja) return false; const d = new Date(s.baja); d.setMonth(d.getMonth() + MESES_OCULTAR); return d < new Date(); };
function suscripciones(view, head) {
  const E = S.E, todas = E.suscripciones, ocultas = todas.filter(antigua);
  const rows = (verAntiguas ? todas : todas.filter((s) => !antigua(s))).slice().sort((a, b) => (a.estado === "Activa" ? 0 : 1) - (b.estado === "Activa" ? 0 : 1) || a.nombre.localeCompare(b.nombre, "es"));
  view.innerHTML = `${head}<div class="grid kpis k4">${kpi("Activas", E.subsActivas.length, (() => { const n = todas.length - E.subsActivas.length; return n ? `${n} ${n === 1 ? "suspendida o de baja" : "suspendidas o de baja"} (no cuentan en el coste)` : `${todas.length} en total`; })())}${kpi("Coste mensual", eur(E.subsMes))}${kpi("Coste anual", eur(E.subsAno))}${kpi("Avisos", rows.filter((s) => s.aviso !== "OK").length, "", rows.some((s) => s.aviso !== "OK") ? "#B24A0D" : "")}</div>
    ${card("Suscripciones", `<div id="t"></div><p class="hint">Los cargos se vinculan solos: cada movimiento del registro con el «concepto vinculado» cuenta como cargo de la suscripción. Al anotar ese concepto, la aplicación propone la cuantía y la cuenta de cargo. Las suspendidas o dadas de baja no cuentan en el coste mensual ni anual, y dejan de mostrarse ${MESES_OCULTAR} meses después de su fecha de baja.</p>
      ${ocultas.length ? `<label class="chk"><input type="checkbox" id="ver-ant" ${verAntiguas ? "checked" : ""}> Mostrar también las ${ocultas.length} dadas de baja o suspendidas hace más de ${MESES_OCULTAR} meses</label>` : ""}`, "", `<button class="pri" id="new">+ Nueva suscripción</button>`)}`;
  mountTable($("#t"), { rows, search: true, onRow: editSub, rowClass: (r) => (r.estado !== "Activa" ? "dim" : ""),
    cols: [{ k: "nombre", t: "Suscripción", f: (v) => `<b>${esc(v)}</b>` }, { k: "pago", t: "Pago" }, { k: "cuantia", t: "Cuantía", a: "r", f: eur },
      { k: "mensual", t: "Al mes", a: "r", f: (v, r) => (r.estado === "Activa" ? eur(v) : `<s title="No cuenta en el coste">${eur(v)}</s>`) }, { k: "anual", t: "Al año", a: "r", f: (v, r) => (r.estado === "Activa" ? eur(v) : `<s title="No cuenta en el coste">${eur(v)}</s>`) },
      { k: "estado", t: "Estado", f: estadoChip }, { k: "alta", t: "Alta", f: fdate }, { k: "baja", t: "Baja / susp.", f: fdate }, { k: "cuenta", t: "Cuenta de cargo" }, { k: "concepto", t: "Concepto vinculado" }, { k: "categoria", t: "Categoría" },
      { k: "cargado12", t: "Cargado 12 meses", a: "r", f: eur }, { k: "ultimo", t: "Último cargo", f: fdate }, { k: "aviso", t: "Aviso", f: avisoChip }],
    foot: (c) => ({ nombre: "<b>Activas</b>", mensual: `<b>${eur(E.subsMes)}</b>`, anual: `<b>${eur(E.subsAno)}</b>` }[c.k]) });
  $("#new").onclick = () => editSub(null);
  $("#ver-ant") && ($("#ver-ant").onchange = (e) => { verAntiguas = e.target.checked; suscripciones(view, head); });
}
export function editSub(s) {
  const o = s ? S.recs.find((r) => r.id === s.id) : { tipo: "suscripcion", estado: "Activa", pago: "Mensual", alta: today(), precios: [] };
  const st = s ? S.E.suscripciones.find((x) => x.id === s.id) : null;
  const spec = [{ n: "nombre", t: "Nombre", req: 1 }, { n: "pago", t: "Tipo de pago", type: "select", opts: Object.keys(PAGOS) }, { n: "cuantia", t: "Cuantía por cargo (€)", type: "num" }, { n: "estado", t: "Estado", type: "select", opts: ESTADOS_SUSCRIPCION },
    { n: "alta", t: "Fecha de alta", type: "date" }, { n: "baja", t: "Fecha de baja o suspensión", type: "date" }, { n: "cuenta", t: "Cuenta de cargo", type: "select", opts: S.cat.cuentas.map((c) => c.nombre), ph: "—" },
    { n: "concepto", t: "Concepto vinculado", type: "select", opts: S.cat.conceptos.map((c) => c.nombre), ph: "—" }, { n: "notas", t: "Notas", full: 1 }];
  const precios = [...(o.precios || [])].sort((a, b) => b.desde.localeCompare(a.desde));
  modal(s ? esc(s.nombre) : "Nueva suscripción", `${st ? `<div class="grid kpis k4">${kpi("Al mes", eur(st.mensual))}${kpi("Al año", eur(st.anual))}${kpi("Cargado 12 meses", eur(st.cargado12), `${st.cargos.length} cargo${st.cargos.length === 1 ? "" : "s"} en total`)}${kpi("Aviso", st.aviso, "", st.aviso === "OK" ? OK : "#B24A0D")}</div>` : ""}
    ${formHtml(spec, o)}${actions(o, s ? `${o.estado !== "Activa" ? `<button id="e-act">Reactivar</button>` : `<button id="e-sus">Suspender hoy</button><button id="e-baja">Dar de baja hoy</button>`}` : "")}
    ${s ? `<h3>Cambio de precio</h3><div class="row3"><label class="f"><span>Nuevo precio (€)</span><input id="np" inputmode="decimal"></label><label class="f"><span>Desde</span><input id="nd" type="date" value="${today()}"></label><button id="e-np">Registrar cambio</button></div>
      <h3>Historial de precios</h3>${precios.length ? `<ul class="rows">${precios.map((p) => `<li><div><b>${eur(p.cuantia)}</b><small>Desde ${fdate(p.desde)}${p.antes != null ? ` · antes ${eur(p.antes)} (${pct(p.cuantia / p.antes - 1, 1)})` : ""}</small></div></li>`).join("")}<li><div><b>${eur(precios[precios.length - 1].antes ?? o.cuantia)}</b><small>Precio inicial${o.alta ? " · alta " + fdate(o.alta) : ""}</small></div></li></ul>` : `<p class="hint">Sin cambios registrados. Precio actual ${eur(o.cuantia)} desde ${fdate(o.alta) || "el alta"}.</p>`}
      ${st.cambios.length > 1 ? `<p class="hint">Según los cargos reales, el importe cambió ${st.cambios.length - 1} vez/veces: ${st.cambios.slice(1).map((c) => `${fdate(c.desde)} de ${eur(c.antes)} a ${eur(c.cuantia)}`).join("; ")}.</p>` : ""}
      <h3>Historial de cargos</h3>${st.cargos.length ? combo({ labels: st.cargos.slice(-18).map((x) => fdate(x.fecha).slice(0, 5) + "/" + x.fecha.slice(2, 4)), bars: [{ name: "Cargo", color: "#FF6A13", values: st.cargos.slice(-18).map((x) => x.imp) }], height: 170 }) : ""}<div id="ec"></div>` : ""}`, { wide: true, onMount: (d) => {
      const F = $("#ef", d);
      if (s) mountTable(d.querySelector("#ec"), { rows: [...st.cargos].reverse(), pageSize: 24, empty: "Sin cargos registrados con el concepto vinculado.", onRow: (x) => { closeModal(); ctx.editar(x.id); },
        cols: [{ k: "fecha", t: "Fecha", f: fdate }, { k: "cuenta", t: "Cuenta" }, { k: "imp", t: "Cargo", a: "r", f: eur }, { k: "pv", t: "Precio vigente", a: "r", s: (x) => S.E.precioEn(o, x.fecha), f: (v, x) => eur(S.E.precioEn(o, x.fecha)) },
          { k: "dif", t: "Diferencia", a: "r", s: (x) => x.imp - S.E.precioEn(o, x.fecha), f: (v, x) => { const df = round2(x.imp - S.E.precioEn(o, x.fecha)); return df ? `<span style="color:${sgn(-df)}">${seur(df)}</span>` : "✓"; } }] });
      const save = async (patch = {}) => { const n = { ...readForm(F, spec, { ...o, ...patch }), ...patch };
        // los botones «Suspender hoy», «Dar de baja hoy» y «Reactivar» mandan sobre el formulario
        if (!n.nombre) return err("Indique el nombre."); if (dupName("suscripcion", n.nombre, o.id)) return err("Ya existe una suscripción con ese nombre.");
        if (!(n.cuantia > 0)) return err("Indique la cuantía."); if (n.estado !== "Activa" && !n.baja) n.baja = today(); if (n.estado === "Activa") n.baja = "";
        if (o.id && o.cuantia != null && Math.abs((n.cuantia || 0) - o.cuantia) > 0.004 && !patch.precios) n.precios = [...(o.precios || []), { desde: today(), cuantia: n.cuantia, antes: o.cuantia }];
        await ctx.saveItem("suscripcion", { id: o.id || newId("suscripcion"), precios: [], ...n }); closeModal(); toast("Suscripción guardada"); };
      $("#e-save", d).onclick = () => save(); $("#e-x", d).onclick = closeModal;
      $("#e-sus", d) && ($("#e-sus", d).onclick = () => save({ estado: "Suspendida", baja: today() })); $("#e-baja", d) && ($("#e-baja", d).onclick = () => save({ estado: "Baja", baja: today() })); $("#e-act", d) && ($("#e-act", d).onclick = () => save({ estado: "Activa", baja: "" }));
      $("#e-np", d) && ($("#e-np", d).onclick = async () => { const v = num($("#np", d).value), dd = $("#nd", d).value; if (!(v > 0) || !dd) return err("Indique el nuevo precio y la fecha.");
        await ctx.saveItem("suscripcion", { ...o, cuantia: v, precios: [...(o.precios || []), { desde: dd, cuantia: v, antes: S.E.precioEn(o, dd) }] }); closeModal(); toast("Cambio de precio registrado"); });
      $("#e-del", d) && ($("#e-del", d).onclick = async () => { if (!confirm("¿Eliminar la suscripción? (los movimientos no se borran)")) return; await ctx.save([{ ...o, anulado: true }]); closeModal(); toast("Suscripción eliminada"); });
    } });
}

// ================================================================== ACTIVOS
function activos(view, head) {
  const pos = S.E.positions();
  view.innerHTML = `${head}${card("Activos de inversión", `<div id="t"></div>`, "", `<button class="pri" id="new">+ Nuevo activo</button>`)}`;
  mountTable($("#t"), { rows: pos, search: true, onRow: editActivo, empty: "No hay activos.",
    cols: [{ k: "nombre", t: "Activo", f: (v, r) => `<b>${esc(v)}</b><small>${esc(r.identificador || "")}</small>` }, { k: "tipoActivo", t: "Tipo" }, { k: "cuenta", t: "Cuenta de corretaje" }, { k: "estado", t: "Estado", f: estadoChip },
      { k: "comprado", t: "Total comprado", a: "r", f: eur }, { k: "coste", t: "Coste vivo", a: "r", f: eur }, { k: "valor", t: "Valor", a: "r", f: eur }, { k: "latente", t: "Latente", a: "r", f: (v) => `<span style="color:${sgn(v)}">${seur(v)}</span>` }, { k: "total", t: "Resultado total", a: "r", f: (v) => `<b style="color:${sgn(v)}">${seur(v)}</b>` }] });
  $("#new").onclick = () => editActivo(null);
}
function editActivo(a) {
  const o = a ? S.recs.find((r) => r.id === a.id) : { tipo: "activo", tipoActivo: "Acción" };
  const brokers = S.cat.cuentas.filter((c) => c.tipoCuenta === "Corretaje").map((c) => c.nombre);
  const spec = [{ n: "nombre", t: "Activo", req: 1 }, { n: "tipoActivo", t: "Tipo de activo", type: "select", opts: S.cat.clasif.tipoActivo.map((x) => x.nombre) }, { n: "cuenta", t: "Cuenta de corretaje", type: "select", opts: brokers, ph: brokers.length ? null : "Cree antes una cuenta de tipo «Corretaje»" },
    { n: "identificador", t: "Identificador (ticker / ISIN)" }, { n: "notas", t: "Notas", full: 1 }];
  modal(a ? esc(a.nombre) : "Nuevo activo", formHtml(spec, o) + actions(o), { onMount: (d) => {
    const F = $("#ef", d);
    $("#e-save", d).onclick = async () => { const n = readForm(F, spec, o); if (!n.nombre) return err("Indique el nombre."); if (!n.cuenta) return err("Elija la cuenta de corretaje."); if (dupName("activo", n.nombre, o.id)) return err("Ya existe."); await ctx.saveItem("activo", { id: o.id || newId("activo"), ...n }); closeModal(); toast("Activo guardado"); };
    $("#e-x", d).onclick = closeModal;
    $("#e-del", d) && ($("#e-del", d).onclick = async () => { if (S.E.ops.some((x) => x.activo === o.nombre)) return err("No se puede eliminar: tiene operaciones."); if (!confirm("¿Eliminar?")) return; await ctx.save([{ ...o, anulado: true }]); closeModal(); toast("Eliminado"); });
  } });
}
