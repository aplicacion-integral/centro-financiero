import { $, $$, esc, eur, seur, pct, round2, today, nowHM, fdate, stamp, num, uid } from "../util.js";
import { S, ctx } from "../ctx.js";
import { store } from "../store.js";
import { card, field, opt, toast, sgn, chip } from "../ui.js";
import { effects, OPERACIONES } from "../db.js";
import { adjBlock, bindAdj } from "./adjuntos-ui.js";
import { confirmar } from "../adjuntos.js";

const dateIn = (n, v) => `<input type="date" name="${n}" value="${v || today()}" required>`;
const timeIn = (n, v) => `<input type="time" name="${n}" value="${v ?? nowHM()}">`;
const money = (n, v, req = true) => `<input name="${n}" inputmode="decimal" placeholder="0,00" value="${v != null && v !== "" ? String(v).replace(".", ",") : ""}" ${req ? "required" : ""} autocomplete="off">`;
let lastTab = "movimiento";
export async function renderForm(view, editId, tabArg) {
  const cat = S.cat, E = S.E; let rec = editId ? S.recs.find((r) => r.id === editId) : null; let pair = null;
  if (editId && !rec) { view.innerHTML = card("", "<p>La anotación no existe.</p>"); return; }
  const tab = rec ? (rec.tipo === "registro" ? (rec.grupo ? "traspaso" : "movimiento") : rec.tipo) : tabArg || lastTab; lastTab = tab;
  if (rec?.grupo) pair = S.recs.filter((r) => r.grupo === rec.grupo && !r.anulado);
  const cuentasAct = cat.cuentas.filter((c) => c.estado === "Activa" || c.nombre === rec?.cuenta).map((c) => c.nombre);
  const brokers = cat.cuentas.filter((c) => c.tipoCuenta === "Corretaje" && c.estado !== "Baja").map((c) => c.nombre);
  const concAct = cat.conceptos.filter((c) => c.estado === "Activo" || c.nombre === rec?.concepto);
  const last = (await store.getMeta("ultimaCuenta")) || cuentasAct[0];
  const tabs = [["movimiento", "Movimiento"], ["traspaso", "Traspaso"], ["operacion", "Compra / venta"], ["valoracion", "Valoración"]];
  const sen = (c) => effects(cat, cat.concepto.get(c)).sen;
  let body = "";
  if (!cuentasAct.length) body = `<p class="hint">Primero dé de alta al menos una cuenta en <a href="#/datos/cuentas">Base de datos › Cuentas</a>.</p>`;
  else if (tab === "movimiento") body = `
    ${field("Concepto", `<input name="concepto" list="dl-conc" value="${esc(rec?.concepto || "")}" placeholder="Escriba para buscar…" required autocomplete="off"><datalist id="dl-conc">${concAct.map((c) => `<option value="${esc(c.nombre)}">${esc(c.transaccion)} · ${esc(c.categoria)}</option>`).join("")}</datalist>`, `<span id="conc-info"></span>`)}
    <div class="row2">${field("Importe (€)", money("importe", rec?.importe))}${field("Cuenta", `<select name="cuenta" required>${opt(cuentasAct, rec?.cuenta || last)}</select>`)}</div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${field("Título (opcional)", `<input name="titulo" value="${esc(rec?.titulo || "")}" placeholder="Por defecto, el concepto">`)}
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`;
  else if (tab === "traspaso") { const out = pair?.find((r) => sen(r.concepto) === "Salida"), inn = pair?.find((r) => sen(r.concepto) === "Entrada");
    body = `<div class="row2">${field("Desde la cuenta", `<select name="desde" required>${opt(cuentasAct, out?.cuenta || last)}</select>`)}${field("Hacia la cuenta", `<select name="hacia" required>${opt(cuentasAct, inn?.cuenta || brokers[0] || "", "Elija…")}</select>`)}</div>
    ${field("Importe (€)", money("importe", out?.importe))}
    <div class="row2">${field("Fecha", dateIn("fecha", out?.fecha))}${field("Hora", timeIn("hora", out?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc(out?.notas || "")}">`, `Se anotan dos filas con los conceptos «${esc(cat.ajustes.traspaso.salida || "?")}» y «${esc(cat.ajustes.traspaso.entrada || "?")}». No cuenta como gasto ni como ingreso.`)}`; }
  else if (tab === "operacion") body = !cat.activos.length ? `<p class="hint">No hay activos. Dé de alta sus acciones, fondos o criptomonedas en <a href="#/datos/activos">Base de datos › Activos</a>.</p>` : `
    ${field("Activo", `<select name="activo" required>${opt(cat.activos.map((a) => a.nombre), rec?.activo, "Elija…")}</select>`, `<span id="act-info"></span>`)}
    ${field("Operación", `<div class="seg">${OPERACIONES.map((o) => `<label><input type="radio" name="operacion" value="${o}" ${(rec?.operacion || "Compra") === o ? "checked" : ""}><span>${o}</span></label>`).join("")}</div>`)}
    <div class="row2">${field("Importe (€)", money("importe", rec?.importe), "Euros invertidos o cobrados, sin comisión")}${field("Comisiones (€)", money("comisiones", rec?.comisiones ?? "", false))}</div>
    <div class="total" id="op-total"></div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`;
  else if (tab === "valoracion") body = !brokers.length ? `<p class="hint">No hay cuentas de tipo «Corretaje». Créela en <a href="#/datos/cuentas">Base de datos › Cuentas</a>.</p>` : `
    ${field("Cuenta de corretaje", `<select name="cuenta" required>${opt(brokers, rec?.cuenta || brokers[0])}</select>`)}
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${rec?.activo ? field(`Valor de «${esc(rec.activo)}» (€)`, money("valor", rec.valor)) : field("Valor total de la cuenta (€)", money("valor", rec?.valor), "Lo que le muestra el bróker en este momento: posiciones + efectivo")}
    <div class="result" id="val-res"></div>
    ${rec ? "" : `<details class="assets"><summary>Detalle por activo (opcional)</summary><div id="val-assets"></div></details>`}
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`;
  view.innerHTML = `${rec ? "" : `<div class="tabs">${tabs.map(([k, t]) => `<a href="#/anotar/${k}" class="${k === tab ? "on" : ""}">${t}</a>`).join("")}</div>`}
    ${card(rec ? "Editar anotación" : "", `<form id="frm" novalidate>${body}${body.includes('name="fecha"') ? adjBlock() : ""}<p class="err" id="err"></p>
      <div class="btns"><button class="pri" type="submit">${rec ? "Guardar cambios" : "Guardar"}</button>${rec ? `<button type="button" class="danger" id="del">Anular</button><button type="button" id="cancel">Cancelar</button>` : ""}</div></form>`, "narrow")}
    ${rec ? `<p class="hint center">Creada ${new Date(rec.creado).toLocaleString("es-ES")} · modificada ${new Date(rec.mod).toLocaleString("es-ES")} en «${esc(rec.dev || "")}»${rec.origen === "excel" ? " · importada del Excel" : ""}</p>` : ""}`;
  const F = $("#frm"); const val = (n) => F.elements[n]?.value?.trim?.() ?? "";
  let autoImp = null;
  const ADJ = $("#adj-list") ? bindAdj(pair ? pair.flatMap((r) => r.adjuntos || []) : rec?.adjuntos || []) : null;
  const live = (ev) => {
    if (tab === "movimiento" && $("#conc-info")) { const c = cat.concepto.get(val("concepto")); const sub = c ? E.subFor(c.nombre) : null;
      $("#conc-info").innerHTML = c ? `${chip(c.transaccion, c.transaccion === "Gasto" ? "g" : c.transaccion === "Ingreso" ? "i" : "n")} ${esc(c.categoria)}${c.estado !== "Activo" ? " · " + chip(c.estado, "w") : ""}${sub ? ` · Suscripción <b>${esc(sub.nombre)}</b>: ${eur(sub.cuantia)} ${sub.pago.toLowerCase()}` : ""}` : val("concepto") ? chip("No existe en la base de datos", "w") : "";
      if (sub && ev?.target?.name === "concepto" && !rec) { const imp = F.elements.importe; if (!imp.value || imp.value === autoImp) { imp.value = String(sub.cuantia).replace(".", ","); autoImp = imp.value; } if (sub.cuenta && cuentasAct.includes(sub.cuenta)) F.elements.cuenta.value = sub.cuenta; } }
    if (tab === "operacion" && $("#act-info")) { const a = cat.activo.get(val("activo")); $("#act-info").textContent = a ? `${a.tipoActivo} · ${a.cuenta}` : ""; const op = F.elements.operacion?.value || "Compra"; const i = num(val("importe")) || 0, c = num(val("comisiones")) || 0;
      $("#op-total").innerHTML = i ? `${op === "Compra" ? "Total cargado por el bróker" : "Total abonado por el bróker"}: <b>${eur(op === "Compra" ? i + c : i - c)}</b>` : ""; }
    if (tab === "valoracion" && $("#val-res")) { const cta = val("cuenta"), v = num(val("valor")); const st = stamp(val("fecha"), val("hora"));
      if (!rec?.activo && v != null) { const ap = E.aportAt(cta, st); const b = E.brokers().find((x) => x.cuenta === cta); const prev = b?.historial.filter((h) => stamp(h.fecha, h.hora) < st && h.id !== rec?.id).pop();
        const g = v - ap; $("#val-res").innerHTML = `<div>Aportado por usted hasta ese momento: <b>${eur(ap)}</b></div><div class="big" style="color:${sgn(g)}">${g >= 0 ? "Ha ganado" : "Ha perdido"} ${eur(Math.abs(g))} <small>${ap > 0 ? pct(g / ap) : ""}</small></div>${prev ? `<div>Desde la valoración anterior (${fdate(prev.fecha)}): <b style="color:${sgn(g - prev.resultado)}">${seur(g - prev.resultado)}</b></div>` : ""}`; }
      else $("#val-res").innerHTML = "";
      const box = $("#val-assets"); if (box && box.dataset.cta !== cta) { box.dataset.cta = cta; const as = cat.activos.filter((a) => a.cuenta === cta); box.innerHTML = as.length ? as.map((a, k) => field(esc(a.nombre), `<input name="va_${k}" data-activo="${esc(a.nombre)}" inputmode="decimal" placeholder="Sin anotar">`)).join("") : `<p class="hint">Esta cuenta no tiene activos.</p>`; } }
  };
  if (!F) return;
  F.addEventListener("input", live); F.addEventListener("change", live); live();
  $("#cancel")?.addEventListener("click", () => history.back());
  $("#del")?.addEventListener("click", async () => { if (!confirm("¿Anular esta anotación? Dejará de contar en los saldos (queda registrada como anulada).")) return; await ctx.save((pair || [rec]).map((r) => ({ ...r, anulado: true }))); toast("Anotación anulada"); location.hash = "#/movimientos"; });
  F.addEventListener("submit", async (e) => {
    e.preventDefault(); const err = (m) => { $("#err").textContent = m; return false; };
    const fecha = val("fecha"), hora = val("hora"), notas = val("notas"); if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return err("Indique una fecha válida.");
    let out = [];
    if (tab === "movimiento") { const c = val("concepto"), imp = num(val("importe"));
      if (!cat.concepto.has(c)) return err("Elija un concepto de la lista (debe existir en la base de datos).");
      if (!(imp > 0)) return err("El importe debe ser mayor que cero (el signo lo da el concepto).");
      out = [{ ...(rec || { id: uid("m") }), tipo: "registro", titulo: val("titulo"), fecha, hora, cuenta: val("cuenta"), concepto: c, importe: round2(imp), notas, anulado: false }];
      await store.setMeta("ultimaCuenta", val("cuenta")); }
    if (tab === "traspaso") { const d = val("desde"), h = val("hacia"), imp = num(val("importe")); const tc = cat.ajustes.traspaso;
      if (!h || d === h) return err("Elija dos cuentas distintas."); if (!(imp > 0)) return err("El importe debe ser mayor que cero.");
      if (!tc.salida || !tc.entrada) return err("Defina en Ajustes los conceptos de traspaso.");
      const g = rec?.grupo || uid("t"); const o = pair?.find((r) => sen(r.concepto) === "Salida"), i = pair?.find((r) => sen(r.concepto) === "Entrada");
      out = [{ ...(o || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso a ${h}`, fecha, hora, cuenta: d, concepto: tc.salida, importe: round2(imp), notas, anulado: false },
             { ...(i || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso desde ${d}`, fecha, hora, cuenta: h, concepto: tc.entrada, importe: round2(imp), notas, anulado: false }]; }
    if (tab === "operacion") { const a = val("activo"), op = F.elements.operacion.value, imp = num(val("importe")), com = num(val("comisiones")) || 0;
      if (!a) return err("Elija el activo."); if (!(imp > 0)) return err("El importe debe ser mayor que cero."); if (com < 0) return err("Las comisiones no pueden ser negativas.");
      out = [{ ...(rec || { id: uid("o") }), tipo: "operacion", fecha, hora, activo: a, operacion: op, importe: round2(imp), comisiones: round2(com), notas, anulado: false }]; }
    if (tab === "valoracion") { const cta = val("cuenta"), v = num(val("valor")); if (v == null || v < 0) return err("Indique el valor en euros.");
      out = [{ ...(rec || { id: uid("v") }), tipo: "valoracion", fecha, hora, cuenta: cta, activo: rec?.activo || "", valor: round2(v), notas, anulado: false }];
      if (!rec) $$("#val-assets input").forEach((inp) => { const x = num(inp.value); if (x != null) out.push({ id: uid("v"), tipo: "valoracion", fecha, hora, cuenta: cta, activo: inp.dataset.activo, valor: round2(x), notas: "", anulado: false }); }); }
    if (!out.length) return;
    if (ADJ) { const dest = out.find((r) => r.id === rec?.id) || out[0]; for (const r of out) if (r !== dest && r.adjuntos) r.adjuntos = []; dest.adjuntos = ADJ.finales(); await confirmar(ADJ.nuevos, ADJ.quitados); }
    await ctx.save(out); toast(rec ? "Cambios guardados" : "Anotación guardada");
    if (rec) history.back(); else renderForm(view, null, tab);
  });
}
