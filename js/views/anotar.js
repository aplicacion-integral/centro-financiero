import { fechaCompleta, $, $$, esc, eur, seur, pct, round2, today, nowHM, fdate, stamp, num, uid } from "../util.js";
import { S, ctx } from "../ctx.js";
import { store } from "../store.js";
import { card, field, fieldDiv, opt, toast, sgn, chip, OK, RED, closeModal, testigo, toastAccion } from "../ui.js";
import { aplicarAIguales, sinNotaAuto } from "../importacion.js";
import { PEND, esTransferencia } from "../autoimport.js";
import { sinNumeros } from "../numeros.js";
import { siempreQue, crearRegla } from "./importar.js";
import { effects, OPERACIONES } from "../db.js";
import { adjBlock, bindAdj } from "./adjuntos-ui.js";
import { confirmar } from "../adjuntos.js";

const dateIn = (n, v) => `<input type="date" name="${n}" value="${esc(v || today())}" required>`;
const timeIn = (n, v) => `<input type="time" name="${n}" value="${esc(v ?? nowHM())}">`;
const money = (n, v, req = true) => `<input name="${n}" inputmode="decimal" placeholder="0,00" value="${v != null && v !== "" ? esc(String(v).replace(".", ",")) : ""}" ${req ? "required" : ""} autocomplete="off">`;
let lastTab = "movimiento";
// Lo que se escribe con la cuenta fija (Movimientos › Mis bancos) tiene su propio borrador, con la cuenta: no se mezcla con el de «Nueva anotación» (2.32.0)
const BKEY = "cf-borrador", BKEYC = "cf-borrador-cuenta", BMAX = 12 * 3600e3, clave = (enCuenta) => (enCuenta ? BKEYC : BKEY);
export function leerBorrador(enCuenta = false) { try { const b = JSON.parse(localStorage.getItem(clave(enCuenta)) || "null"); return b && Date.now() - b.at < BMAX ? b : null; } catch { return null; } }
export function borrarBorrador(enCuenta = false) { try { localStorage.removeItem(clave(enCuenta)); } catch {} }
// Con opciones.cuenta (identificador), la cuenta es fija: se muestra como texto y al guardar se usa siempre esa, diga lo que diga el formulario.
// En ventana emergente (opciones.modal) se dibuja dentro del contenedor recibido y al terminar se cierra la ventana
export async function renderForm(view, editId, tabArg, opciones = {}) {
  const enModal = !!opciones.modal, vigente = testigo();
  // Siempre los datos vigentes: si llegan cambios de otro dispositivo con el formulario abierto, los cálculos los usan
  const cat = new Proxy({}, { get: (_, k) => S.cat[k] }), E = new Proxy({}, { get: (_, k) => S.E[k] }); let rec = editId ? S.recs.find((r) => r.id === editId) : null; let pair = null;
  if (editId && !rec) { view.innerHTML = card("", "<p>La anotación no existe.</p>"); return; }
  // ¿Sigue siendo de la cuenta fija? Se mira el registro vigente (o su pareja; en las inversiones, la cuenta del activo), al abrir y otra vez al guardar o eliminar (S5-02)
  const esDeFija = () => { const r = S.recs.find((x) => x.id === editId), n = nomFija(); if (!r || r.anulado || !n) return false; if (r.tipo !== "registro") return (S.cat.activo.get(r.activo)?.cuenta || r.cuenta) === n;
    return r.cuenta === n || (!!r.grupo && S.recs.some((x) => x.tipo === "registro" && x.grupo === r.grupo && !x.anulado && x.cuenta === n)); };
  const NODE = "Esta anotación ya no es de esta cuenta: no se ha cambiado nada. Ábrala desde Movimientos › Registro.";
  // nombre actual de la cuenta fija: se busca cada vez por si cambia con la ventana abierta («» si ya no existe)
  const fijaId = opciones.cuenta || "", ctaFija = () => S.cat.cuentas.find((c) => c.id === fijaId), nomFija = () => ctaFija()?.nombre || "", esBro = ctaFija()?.tipoCuenta === "Corretaje";
  if (fijaId && (!ctaFija() || (!rec && ctaFija().estado !== "Activa"))) { borrarBorrador(true); view.innerHTML = `<p>No se puede anotar en esta cuenta: ya no existe o no está activa.</p>`; return; }
  if (fijaId && rec && !esDeFija()) { borrarBorrador(true); view.innerHTML = `<p id="no-fija">${NODE}</p>`; return; }
  let tab = rec ? (rec.tipo === "registro" ? (rec.grupo ? "traspaso" : "movimiento") : rec.tipo) : tabArg || lastTab;
  if (fijaId && !rec && !esBro && !["movimiento", "traspaso"].includes(tab)) tab = "movimiento";
  if (!fijaId) lastTab = tab;
  if (rec?.tipo === "registro" && rec.grupo) pair = S.recs.filter((r) => r.tipo === "registro" && r.grupo === rec.grupo && !r.anulado);
  const cuentasAct = cat.cuentas.filter((c) => c.estado === "Activa" || c.nombre === rec?.cuenta || pair?.some((r) => r.cuenta === c.nombre)).map((c) => c.nombre);
  const brokers = cat.cuentas.filter((c) => (fijaId ? c.id === fijaId && esBro : c.tipoCuenta === "Corretaje" && c.estado !== "Baja")).map((c) => c.nombre);
  const concAct = cat.conceptos.filter((c) => c.estado === "Activo" || c.nombre === rec?.concepto);
  const last = (await store.getMeta("ultimaCuenta")) || cuentasAct[0];
  if (!enModal && !vigente()) return;   // Q-01: el usuario ya está en otra pantalla
  // Un activo se valora en euros (valor de la posición) si se lleva por importe: sin títulos en sus compras (cripto, fondos, datos del Excel)
  // o si la anotación que se edita ya era un valor en euros; si se lleva por títulos, con el precio por título.
  const porImporte = (a) => !!a && ((rec?.tipo === "valoracion" && rec.activo === a && rec.precio == null) || !E.conTitulos(a));
  const tabs = [["movimiento", "Movimiento"], ["traspaso", "Traspaso"], ["operacion", "Compra / venta"], ["valoracion", "Precio / valoración"]].slice(0, fijaId && !esBro ? 2 : 4);
  const activosV = fijaId ? cat.activos.filter((a) => a.cuenta === nomFija()) : cat.activos, fijo = (t = "Cuenta") => fieldDiv(t, `<b class="ctafija">${esc(nomFija())}</b>`);
  const sen = (c) => effects(cat, cat.concepto.get(c)).sen;
  let body = "";
  if (!cuentasAct.length) body = `<p class="hint">Primero dé de alta al menos una cuenta en <a href="#/ajustes/cuentas">Ajustes › Mis cuentas</a>.</p>`;
  else if (tab === "movimiento") body = `
    ${field("Concepto", `<input name="concepto" list="dl-conc" value="${esc(rec?.concepto || "")}" placeholder="Escriba para buscar…" required autocomplete="off"><datalist id="dl-conc">${concAct.map((c) => `<option value="${esc(c.nombre)}">${esc(c.transaccion)} · ${esc(c.categoria)}</option>`).join("")}</datalist>`, `<span id="conc-info"></span>`)}
    <div class="row2">${field("Importe (€)", money("importe", rec?.importe))}${fijaId ? fijo() : field("Cuenta", `<select name="cuenta" required>${opt(cuentasAct, rec?.cuenta || last)}</select>`)}</div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${fieldDiv("Gasto fijo o variable", `<div class="seg" id="fv-seg"><label><input type="radio" name="fv" value="" ${rec?.fv !== "F" && rec?.fv !== "V" ? "checked" : ""}><span id="fv-auto">Según concepto</span></label><label><input type="radio" name="fv" value="F" ${rec?.fv === "F" ? "checked" : ""}><span>Fijo</span></label><label><input type="radio" name="fv" value="V" ${rec?.fv === "V" ? "checked" : ""}><span>Variable</span></label></div>`, "Por defecto se toma de la periodicidad del concepto: «Recurrente fijo» cuenta como fijo y el resto como variable.")}
    ${field("Título (opcional)", `<input name="titulo" value="${esc(rec?.titulo || "")}" placeholder="Por defecto, el concepto">`)}
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`;
  else if (tab === "traspaso") { const out = pair?.find((r) => sen(r.concepto) === "Salida"), inn = pair?.find((r) => sen(r.concepto) === "Entrada");
    const entra = !!fijaId && inn?.cuenta === nomFija() && out?.cuenta !== nomFija(), otras = cuentasAct.filter((n) => n !== nomFija());
    body = `${fijaId ? `<div class="row2">${fijo()}${fieldDiv("El dinero", `<div class="seg"><label><input type="radio" name="lado" value="sale" ${entra ? "" : "checked"}><span>Sale de aquí</span></label><label><input type="radio" name="lado" value="entra" ${entra ? "checked" : ""}><span>Entra aquí</span></label></div>`)}</div>
    ${field(`<span id="otra-t">${entra ? "Sale de la cuenta" : "Entra en la cuenta"}</span>`, `<select name="otra" required>${opt(otras, (entra ? out : inn)?.cuenta || "", "Elija…")}</select>`, otras.length ? "" : "No tiene otra cuenta activa.")}` : `<div class="row2">${field("Desde la cuenta", `<select name="desde" required>${opt(cuentasAct, out?.cuenta || last)}</select>`)}${field("Hacia la cuenta", `<select name="hacia" required>${opt(cuentasAct, inn?.cuenta || brokers[0] || "", "Elija…")}</select>`)}</div>`}
    ${field("Importe (€)", money("importe", (out || inn)?.importe))}
    <div class="row2">${field("Fecha", dateIn("fecha", (out || inn)?.fecha))}${field("Hora", timeIn("hora", (out || inn)?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc((out || inn)?.notas || "")}">`, `Se anotan dos filas con los conceptos «${esc(cat.ajustes.traspaso.salida || "?")}» y «${esc(cat.ajustes.traspaso.entrada || "?")}». No cuenta como gasto ni como ingreso.`)}`; }
  else if (tab === "operacion") { const ra = rec ? cat.activo.get(rec.activo) : null; const cta0 = ra?.cuenta || brokers[0];
    body = !brokers.length ? `<p class="hint">No hay cuentas de tipo «Corretaje». Créela en <a href="#/ajustes/cuentas">Ajustes › Mis cuentas</a>: es la cuenta del bróker desde la que se compra y se vende.</p>` : `
    ${fijaId ? fieldDiv("Cuenta de corretaje (bróker)", `<b class="ctafija">${esc(nomFija())}</b>`, `<span id="cash-info"></span>`) : field("Cuenta de corretaje (bróker)", `<select name="cuenta" required>${opt(brokers, cta0)}</select>`, `<span id="cash-info"></span>`)}
    ${field("Activo", `<select name="activo" required></select>`, `<span id="act-info"></span>`)}
    <div id="act-new" class="row3" hidden>${field("Nombre del activo", `<input name="an_nombre" placeholder="Ej.: Fondo A, Acción B">`)}${field("Identificación (ticker / ISIN)", `<input name="an_id" placeholder="Ej.: código de cotización o ISIN">`)}${field("Tipo de activo", `<select name="an_tipo">${opt(cat.clasif.tipoActivo.map((t) => t.nombre), "Acción")}</select>`)}</div>
    ${fieldDiv("Operación", `<div class="seg">${OPERACIONES.map((o) => `<label><input type="radio" name="operacion" value="${o}" ${(rec?.operacion || "Compra") === o ? "checked" : ""}><span>${o}</span></label>`).join("")}</div>`)}
    <div class="row3" id="op-ud">${field("Títulos (unidades)", `<input name="unidades" inputmode="decimal" autocomplete="off" value="${rec?.unidades != null ? esc(String(rec.unidades).replace(".", ",")) : ""}" placeholder="0">`)}${field("Precio por título (€)", money("precio", rec?.precio ?? (rec?.unidades ? round2(rec.importe / rec.unidades) : ""), false))}${field("Importe (€)", money("importe", rec?.importe), "Títulos × precio, sin comisión")}</div>
    ${field("Comisiones (€)", money("comisiones", rec?.comisiones ?? "", false))}
    <div class="total" id="op-total"></div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`; }
  else if (tab === "valoracion") { const modo0 = rec ? (rec.activo ? "precio" : "cuenta") : activosV.length ? "precio" : "cuenta";
    const actOpts = activosV.map((a) => [a.nombre, `${a.nombre}${a.identificador ? " (" + a.identificador + ")" : ""} · ${a.cuenta || "sin cuenta"}`]);
    body = !brokers.length ? `<p class="hint">No hay cuentas de tipo «Corretaje». Créela en <a href="#/ajustes/cuentas">Ajustes › Mis cuentas</a>.</p>` : `
    ${rec ? `<input type="hidden" name="modo" value="${modo0}">` : fieldDiv("¿Qué quiere anotar?", `<div class="seg"><label><input type="radio" name="modo" value="precio" ${modo0 === "precio" ? "checked" : ""} ${activosV.length ? "" : "disabled"}><span>Precio de un activo</span></label><label><input type="radio" name="modo" value="cuenta" ${modo0 === "cuenta" ? "checked" : ""}><span>Valor total de la cuenta</span></label></div>`, "Si no tiene el precio de cada activo, anote lo que vale la cuenta entera del bróker.")}
    <div id="m-precio" ${modo0 === "precio" ? "" : "hidden"}>${field("Activo", `<select name="vactivo">${opt(actOpts, rec?.activo, "Elija…")}</select>`)}
      <div id="v-precio">${field("Precio por título (€)", money("precio", rec?.activo && !porImporte(rec.activo) ? rec?.precio : "", false))}</div>
      <div id="v-valor" hidden>${field("Valor de la posición (€)", money("valor", rec?.activo ? (rec.valor ?? rec.precio) : "", false), "Lo que vale ahora todo lo que tiene de este activo. Se pide en euros porque sus compras se anotaron por importe, sin títulos.")}</div></div>
    <div id="m-cuenta" ${modo0 === "cuenta" ? "" : "hidden"}>${fijaId ? fijo("Cuenta de corretaje") : field("Cuenta de corretaje", `<select name="cuenta">${opt(brokers, rec?.cuenta || brokers[0])}</select>`)}
      ${field("Valor total de la cuenta (€)", money("vtotal", rec && !rec.activo ? rec.valor : "", false), "Lo que le muestra el bróker en este momento: posiciones + efectivo")}</div>
    <div class="row2">${field("Fecha", dateIn("fecha", rec?.fecha))}${field("Hora", timeIn("hora", rec?.hora))}</div>
    <div class="result" id="val-res"></div>
    ${field("Notas", `<input name="notas" value="${esc(rec?.notas || "")}">`)}`; }
  if (fijaId && rec) body += `<p class="hint">Para cambiarlo de cuenta, ábralo desde Movimientos › Registro.</p>`;
  const formHtml = `<form id="frm" novalidate>${body}${body.includes('name="fecha"') ? adjBlock() : ""}<p class="err" id="err"></p>
      ${rec && tab === "movimiento" && rec.concepto === PEND["-"] && esTransferencia(rec.titulo || "") ? siempreQue(rec) : ""}
      <div class="btns"><button class="pri" type="submit">${rec ? "Guardar cambios" : "Guardar"}</button>${rec ? `<button type="button" class="danger" id="del">Eliminar</button>` : ""}${rec || enModal ? `<button type="button" id="cancel">Cancelar</button>` : ""}</div></form>`;
  const tabsHtml = rec ? "" : `<div class="tabs">${tabs.map(([k, t]) => (enModal ? `<button type="button" data-tab="${k}" class="${k === tab ? "on" : ""}">${t}</button>` : `<a href="#/anotar/${k}" class="${k === tab ? "on" : ""}">${t}</a>`)).join("")}</div>`;
  view.innerHTML = enModal ? `<div class="fm">${tabsHtml}${formHtml}` : `${tabsHtml}
    ${card(rec ? "Editar anotación" : "", formHtml, "narrow")}
    ${!enModal && rec ? `<p class="hint center">Creada ${new Date(rec.creado).toLocaleString("es-ES")} · modificada ${new Date(rec.mod).toLocaleString("es-ES")} en «${esc(rec.dev || "")}»${rec.origen === "excel" ? " · importada del Excel" : ""}</p>` : ""}`;
  if (enModal) view.innerHTML += `${rec ? `<p class="hint center">Creada ${new Date(rec.creado).toLocaleString("es-ES")} · modificada ${new Date(rec.mod).toLocaleString("es-ES")} en «${esc(rec.dev || "")}»</p>` : ""}</div>`;
  if (enModal) view.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => renderForm(view, null, b.dataset.tab, opciones)));
  const fin = () => (enModal ? closeModal() : history.back());
  // Con la cuenta fija, la cuenta no se lee del formulario: así vale igual para lo que se calcula al escribir y para lo que se guarda
  const F = $("#frm"), leido = (n) => F.elements[n]?.value?.trim?.() ?? "", val = (n) => (!fijaId ? leido(n) : n === "cuenta" ? nomFija() : n === "desde" ? (leido("lado") === "entra" ? leido("otra") : nomFija()) : n === "hacia" ? (leido("lado") === "entra" ? nomFija() : leido("otra")) : leido(n));
  let autoImp = null;
  const ADJ = $("#adj-list") ? bindAdj(pair ? pair.flatMap((r) => r.adjuntos || []) : rec?.adjuntos || []) : null;
  const live = (ev) => {
    if ($("#otra-t")) $("#otra-t").textContent = leido("lado") === "entra" ? "Sale de la cuenta" : "Entra en la cuenta";
    if (tab === "movimiento" && $("#conc-info")) { const c = cat.concepto.get(val("concepto")); const sub = c ? E.subFor(c.nombre) : null;
      if ($("#fv-auto")) $("#fv-auto").textContent = c ? `Según concepto (${c.periodicidad === "Recurrente fijo" ? "fijo" : "variable"})` : "Según concepto";
      $("#conc-info").innerHTML = c ? `${chip(c.transaccion, c.transaccion === "Gasto" ? "g" : c.transaccion === "Ingreso" ? "i" : "n")} ${esc(c.categoria)}${c.estado !== "Activo" ? " · " + chip(c.estado, "w") : ""}${sub ? ` · Suscripción <b>${esc(sub.nombre)}</b>: <span class="amt">${eur(sub.cuantia)}</span> ${sub.pago.toLowerCase()}` : ""}` : val("concepto") ? chip("No existe en la base de datos", "w") : "";
      if (sub && ev?.target?.name === "concepto" && !rec) { const imp = F.elements.importe; if (!imp.value || imp.value === autoImp) { imp.value = String(sub.cuantia).replace(".", ","); autoImp = imp.value; } if (!fijaId && sub.cuenta && cuentasAct.includes(sub.cuenta)) F.elements.cuenta.value = sub.cuenta; } }
    if (tab === "operacion" && $("#act-info")) {
      const cta = val("cuenta"), op = F.elements.operacion?.value || "Compra", st = stamp(val("fecha"), val("hora"));
      const sel = F.elements.activo; if (sel.dataset.cta !== cta) { sel.dataset.cta = cta; const as = cat.activos.filter((a) => a.cuenta === cta); const cur = sel.value || rec?.activo || "";
        sel.innerHTML = opt(as.map((a) => [a.nombre, `${a.nombre}${a.identificador ? " (" + a.identificador + ")" : ""}`]), cur, as.length ? "Elija…" : null) + `<option value="__nuevo" ${!as.length ? "selected" : ""}>＋ Nuevo activo…</option>`; }
      const nuevo = sel.value === "__nuevo"; $("#act-new").hidden = !nuevo || op !== "Compra"; const a = nuevo ? null : cat.activo.get(sel.value);
      $("#op-ud").querySelectorAll("label")[0].hidden = $("#op-ud").querySelectorAll("label")[1].hidden = op === "Dividendo";
      // títulos y efectivo en ese momento, sin contar esta misma anotación si se está editando
      const recSt = rec?.tipo === "operacion" ? stamp(rec.fecha, rec.hora) : Infinity, recEf = !rec || recSt > st ? 0 : rec.operacion === "Compra" ? rec.importe + (rec.comisiones || 0) : -(rec.importe - (rec.comisiones || 0));
      const ef = E.efectivoAt(cta, st) + recEf; let uIni = a ? E.estadoActivo(a.nombre, st).u : 0;
      if (rec && a && rec.activo === a.nombre && recSt <= st && rec.unidades) uIni += rec.operacion === "Compra" ? -rec.unidades : rec.unidades;
      if (op === "Venta total" && a && uIni > 0) { F.elements.unidades.value = String(Math.round(uIni * 1e6) / 1e6).replace(".", ","); }
      const u = num(val("unidades")), pr = num(val("precio")), c = num(val("comisiones")) || 0;
      if (op !== "Dividendo" && u > 0 && pr > 0 && (ev?.target?.name === "unidades" || ev?.target?.name === "precio" || ev?.target?.name === "operacion" || !val("importe"))) F.elements.importe.value = String(round2(u * pr)).replace(".", ",");
      const i = num(val("importe")) || 0, coste = op === "Compra" ? i + c : 0;
      $("#cash-info").innerHTML = `Efectivo disponible en el bróker ${val("fecha") ? "ese día" : ""}: <b class="amt" style="color:${ef - coste < -0.005 ? RED : OK}">${eur(ef)}</b>${op === "Compra" && i ? ` · tras la compra: <span class="amt">${eur(ef - coste)}</span>` : ""}`;
      $("#act-info").innerHTML = nuevo ? "Se dará de alta en Inversión › Activos. Los títulos son opcionales: si solo anota el importe (lo habitual en criptomonedas), el activo se valora en euros. Elija también su tipo (por ejemplo, «Criptomoneda»)." : a ? `${esc(a.tipoActivo || "")}${a.identificador ? " · " + esc(a.identificador) : ""} · ${porImporte(a.nombre) ? `se lleva por importe (títulos opcionales) · invertido: <b class="amt">${eur(E.estadoActivo(a.nombre, st).coste)}</b>` : `en cartera: <b>${String(Math.round(uIni * 1e6) / 1e6).replace(".", ",")} títulos</b>`}` : "";
      $("#op-total").innerHTML = i ? `${op === "Compra" ? "Total cargado por el bróker" : "Total abonado por el bróker"}: <b>${eur(op === "Compra" ? i + c : i - c)}</b>` : ""; }
    if (tab === "valoracion" && $("#val-res")) {
      const modo = F.elements.modo?.value || (F.querySelector("input[name=modo]:checked")?.value) || "cuenta"; $("#m-precio").hidden = modo !== "precio"; $("#m-cuenta").hidden = modo !== "cuenta";
      const st = stamp(val("fecha"), val("hora"));
      if (modo === "precio") { const a = cat.activo.get(val("vactivo")), pr = num(val("precio")), enEuros = porImporte(a?.nombre);
        $("#v-precio").hidden = enEuros; $("#v-valor").hidden = !enEuros;
        if (a && enEuros) { const v = num(val("valor")), cost = E.estadoActivo(a.nombre, st).coste, antes = rec ? null : E.valorActivo(a.nombre, st - 1);
          $("#val-res").innerHTML = v == null ? "" : `<div class="big" style="color:${cost > 0 ? sgn(v - cost) : ""}">${esc(a.nombre)} vale ${eur(v)}${cost > 0 ? ` · ${v - cost >= 0 ? "gana" : "pierde"} ${eur(Math.abs(v - cost))} (${pct((v - cost) / cost, 0)})` : ""}</div>`
            + `<div>${cost > 0 ? `Invertido: ${eur(cost)}` : "Sin inversión viva en esa fecha"}${antes != null && cost > 0 ? ` · antes valía ${eur(antes)}` : ""} · en «${esc(a.cuenta || "")}»</div>`; }
        else if (a && pr != null) { const u = E.estadoActivo(a.nombre, st).u, prev = E.preciosDe(a.nombre).filter((p) => p.st < st && p.id !== rec?.id).pop(), cost = E.estadoActivo(a.nombre, st).coste;
          $("#val-res").innerHTML = `<div>${String(Math.round(u * 1e6) / 1e6).replace(".", ",")} títulos × ${eur(pr)} = <b>${eur(u * pr)}</b> en «${esc(a.cuenta || "")}»</div>${prev ? `<div>Precio anterior: ${eur(prev.precio)} (${fdate(prev.fecha)}) · <span style="color:${sgn(pr - prev.precio)}">${pct((pr - prev.precio) / prev.precio)}</span></div>` : ""}${cost > 0 ? `<div class="big" style="color:${sgn(u * pr - cost)}">${u * pr - cost >= 0 ? "Gana" : "Pierde"} ${eur(Math.abs(u * pr - cost))} <small>${pct((u * pr - cost) / cost)} sobre lo invertido</small></div>` : ""}`; }
        else $("#val-res").innerHTML = ""; }
      else { const cta = val("cuenta"), v = num(val("vtotal"));
        if (v != null) { const ap = E.aportAt(cta, st); const g = v - ap; $("#val-res").innerHTML = `<div>Aportado por usted hasta ese momento: <b>${eur(ap)}</b></div><div class="big" style="color:${sgn(g)}">${g >= 0 ? "Ha ganado" : "Ha perdido"} ${eur(Math.abs(g))} <small>${ap > 0 ? pct(g / ap) : ""}</small></div>`; }
        else $("#val-res").innerHTML = ""; } }
  };
  if (!F) return;
  F.addEventListener("input", live); F.addEventListener("change", live);
  // Borrador: lo escrito se guarda en el dispositivo mientras se rellena, para recuperarlo si el sistema cierra la
  // aplicación en segundo plano antes de guardar. Se descarta al guardar, eliminar, cancelar o cerrar la ventana.
  const B = leerBorrador(!!fijaId);
  if (B && B.tab === tab && (B.id || null) === (editId || null) && (B.cuenta || "") === fijaId) {
    for (const [k, v] of Object.entries(B.vals || {})) { const el = F.elements[k]; if (!el) continue; if (el.type === "checkbox") el.checked = !!v; else el.value = v; }
    F.insertAdjacentHTML("afterbegin", `<p class="banner" id="borr">Se ha recuperado lo que estaba escribiendo (${new Date(B.at).toLocaleString("es-ES", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}). <button type="button" class="mini" id="borr-x">Descartar</button></p>`);
    $("#borr-x").onclick = () => { borrarBorrador(!!fijaId); renderForm(view, editId, tab, opciones); };
  }
  // (el guardado del borrador espera 400 ms: al guardar, cancelar o cerrar se anula, o volvería a escribirse después de borrarlo
  // y la siguiente anotación nacería con lo de esta, p. ej. su fecha futura: S-2 de la revisión de la 2.28.0)
  let bT, terminado = false; const fuera = () => { terminado = true; clearTimeout(bT); borrarBorrador(!!fijaId); };
  const guardaB = () => { clearTimeout(bT); if (terminado) return; bT = setTimeout(() => { if (terminado) return; const vals = {}; for (const el of F.elements) { if (!el.name || el.type === "file" || el.type === "hidden") continue; if (el.type === "radio") { if (el.checked) vals[el.name] = el.value; } else vals[el.name] = el.type === "checkbox" ? el.checked : el.value; }
    try { for (const k in vals) if (typeof vals[k] === "string") vals[k] = sinNumeros(vals[k], true); localStorage.setItem(clave(!!fijaId), JSON.stringify({ tab, id: editId || null, ...(fijaId ? { cuenta: fijaId } : {}), at: Date.now(), modal: enModal, vals })); } catch {} }, 400); };
  F.addEventListener("input", guardaB); F.addEventListener("change", guardaB);
  if (enModal) window.addEventListener("modalcerrado", fuera, { once: true });
  live();
  $("#cancel", view)?.addEventListener("click", () => { fuera(); fin(); });
  // «Siempre que sean X € → destino»: crea la regla y resuelve este pendiente
  $("#siempre", view)?.addEventListener("change", async (e) => { e.stopPropagation(); const v = e.target.value; if (!v) return;
    try { const r = await crearRegla({ origen: rec.cuenta, importe: rec.importe, cuenta: v.startsWith("c:") ? v.slice(2) : "", concepto: v.startsWith("k:") ? v.slice(2) : "" }, rec.id); if (!r) { e.target.value = ""; return; } fuera(); if (enModal) closeModal(); else history.back(); }
    catch (x) { if (!x?.avisado) toast(x.message); e.target.value = ""; } });
  $("#del", view)?.addEventListener("click", async () => { if (fijaId && !esDeFija()) { borrarBorrador(true); $("#err").textContent = NODE; return; } if (!confirm(`¿Eliminar esta anotación${pair ? " (y la otra fila del traspaso)" : ""}? Dejará de contar en los saldos.`)) return; borrarBorrador(!!fijaId); await ctx.save((pair || [rec]).map((r) => ({ ...r, anulado: true }))); toast("Anotación eliminada"); if (enModal) closeModal(); else location.hash = "#/movimientos"; });
  F.addEventListener("submit", async (e) => {
    e.preventDefault(); const err = (m) => { $("#err").textContent = m; return false; };
    const fecha = val("fecha"), hora = val("hora"), notas = val("notas"); if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !fechaCompleta(fecha)) return err("Indique una fecha válida (año entre 1900 y 2100).");
    if (fijaId && rec && !esDeFija()) { fuera(); return err(NODE); }
    if (fijaId && (!nomFija() || (!rec && ctaFija().estado !== "Activa"))) return err("Esta cuenta ya no existe o no está activa: no se ha guardado nada.");
    let out = [];
    if (tab === "movimiento") { const c = val("concepto"), imp = num(val("importe"));
      if (!cat.concepto.has(c)) return err("Elija un concepto de la lista (debe existir en la base de datos).");
      if (!(imp > 0)) return err("El importe debe ser mayor que cero (el signo lo da el concepto).");
      out = [{ ...(rec || { id: uid("m") }), tipo: "registro", titulo: val("titulo"), fecha, hora, cuenta: val("cuenta"), concepto: c, importe: round2(imp), notas, fv: F.elements.fv?.value || "", anulado: false }];
      if (!fijaId) await store.setMeta("ultimaCuenta", val("cuenta")); }
    if (tab === "traspaso") { const d = val("desde"), h = val("hacia"), imp = num(val("importe")); const tc = cat.ajustes.traspaso;
      if (fijaId && !cat.cuenta.has(leido("otra"))) return err("Elija la otra cuenta del traspaso.");
      if (!h || d === h) return err("Elija dos cuentas distintas."); if (!(imp > 0)) return err("El importe debe ser mayor que cero.");
      if (!tc.salida || !tc.entrada) return err("Defina en Ajustes los conceptos de traspaso.");
      const g = rec?.grupo || uid("t"); const o = pair?.find((r) => sen(r.concepto) === "Salida"), i = pair?.find((r) => sen(r.concepto) === "Entrada");
      out = [{ ...(o || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso a ${h}`, fecha, hora, cuenta: d, concepto: tc.salida, importe: round2(imp), notas, anulado: false },
             { ...(i || { id: uid("m") }), tipo: "registro", grupo: g, titulo: `Traspaso desde ${d}`, fecha, hora, cuenta: h, concepto: tc.entrada, importe: round2(imp), notas, anulado: false }]; }
    if (tab === "operacion") { const cta = val("cuenta"), op = F.elements.operacion.value, com = num(val("comisiones")) || 0; let a = val("activo"); const extra = [];
      if (!cta) return err("Elija la cuenta del bróker.");
      if (a === "__nuevo") { if (op !== "Compra") return err("Un activo nuevo solo puede empezar con una compra."); const nm = val("an_nombre"); if (!nm) return err("Indique el nombre del activo.");
        if (cat.activo.has(nm)) return err("Ya existe un activo con ese nombre: elíjalo en la lista."); a = nm;
        extra.push({ id: uid("ka"), tipo: "activo", nombre: nm, identificador: val("an_id"), tipoActivo: val("an_tipo"), cuenta: cta, notas: "", anulado: false }); }
      if (!a) return err("Elija el activo.");
      if (fijaId && !extra.length && cat.activo.get(a)?.cuenta !== cta) return err(`Ese activo no es de «${cta}».`);
      const u = num(val("unidades")), pr = num(val("precio")), imp = num(val("importe"));
      // Por importe (activo nuevo o sin títulos en sus compras, como suele hacerse con las criptomonedas) basta el importe;
      // un activo que se lleva por títulos los necesita en cada compra y venta, para no perder el precio medio
      if (op !== "Dividendo" && !(u > 0) && !(extra.length || porImporte(a))) return err("Indique el número de títulos (este activo se lleva por títulos).");
      if (!(imp > 0)) return err("El importe debe ser mayor que cero."); if (com < 0) return err("Las comisiones no pueden ser negativas.");
      const st = stamp(fecha, hora), recSt = rec ? stamp(rec.fecha, rec.hora) : Infinity, recEf = !rec || recSt > st ? 0 : rec.operacion === "Compra" ? rec.importe + (rec.comisiones || 0) : -(rec.importe - (rec.comisiones || 0));
      const ef = E.efectivoAt(cta, st) + recEf;
      if (op === "Compra" && imp + com > ef + 0.005) return err(`No hay efectivo suficiente en «${cta}»: dispone de ${eur(ef)} y la compra cuesta ${eur(imp + com)}. Anote antes un traspaso al bróker (pestaña Traspaso).`);
      if (op.startsWith("Venta") && extra.length === 0) { let held = E.estadoActivo(a, st).u; if (rec && rec.activo === a && recSt <= st && rec.unidades) held += rec.operacion === "Compra" ? -rec.unidades : rec.unidades;
        if (E.conTitulos(a) && u > held + 1e-9) return err(`Solo tiene ${String(Math.round(held * 1e6) / 1e6).replace(".", ",")} títulos de «${a}» en esa fecha.`); }
      const { unidades: _u, precio: _p, ...recOp } = rec || {};
      out = [{ ...(rec ? recOp : { id: uid("o") }), tipo: "operacion", fecha, hora, activo: a, operacion: op, ...(op !== "Dividendo" && u > 0 ? { unidades: u, precio: pr ?? round2(imp / u) } : {}), importe: round2(imp), comisiones: round2(com), notas, anulado: false }, ...extra]; }
    if (tab === "valoracion") { const modo = F.elements.modo?.value || F.querySelector("input[name=modo]:checked")?.value || "cuenta";
      if (modo === "precio") { const a = cat.activo.get(val("vactivo")); if (!a) return err("Elija el activo.");
        if (fijaId && a.cuenta !== nomFija()) return err(`Ese activo no es de «${nomFija()}».`);
        if (porImporte(a.nombre)) { const v = num(val("valor")); if (v == null || v < 0) return err("Indique lo que vale la posición en euros."); const { precio, ...base } = rec || {};
          out = [{ ...(rec ? base : { id: uid("v") }), tipo: "valoracion", fecha, hora, cuenta: a.cuenta, activo: a.nombre, valor: round2(v), notas, anulado: false }]; }
        else { const pr = num(val("precio")); if (!(pr >= 0) || pr == null) return err("Indique el precio por título."); const { valor, ...base } = rec || {};
          out = [{ ...(rec ? base : { id: uid("v") }), tipo: "valoracion", fecha, hora, cuenta: a.cuenta, activo: a.nombre, precio: pr, notas, anulado: false }]; } }
      else { const cta = val("cuenta"), v = num(val("vtotal")); if (v == null || v < 0) return err("Indique el valor total de la cuenta en euros.");
        out = [{ ...(rec || { id: uid("v") }), tipo: "valoracion", fecha, hora, cuenta: cta, activo: "", valor: round2(v), notas, anulado: false }]; } }
    if (!out.length) return;
    if (ADJ) { const dest = out.find((r) => r.id === rec?.id) || out[0]; for (const r of out) if (r !== dest && r.adjuntos) r.adjuntos = []; dest.adjuntos = ADJ.finales(); await confirmar(ADJ.nuevos, ADJ.quitados); }
    if (rec && tab === "movimiento") out = out.map((r) => (r.id === rec.id ? sinNotaAuto(rec, r) : r));
    fuera(); try { await ctx.save(out); } catch (e) { terminado = false; guardaB(); throw e; } toast(rec ? "Cambios guardados" : "Anotación guardada");
    // Un pendiente de un extracto que se acaba de clasificar: el mismo concepto a los demás pendientes iguales (js/importacion.js)
    if (rec && tab === "movimiento") aplicarAIguales(rec, out[0]).then((r) => { if (!r) return; const que = (k) => (k === 1 ? "igual" : "iguales");
      const hecho = (x) => (x.n ? toastAccion(`Aplicado a ${x.n} ${que(x.n)}`, "Deshacer", async () => { const k = await x.deshacer(); toast(`${k} ${k === 1 ? "movimiento vuelve" : "movimientos vuelven"} a estar pendiente${k === 1 ? "" : "s"}`); }) : toast("Ya no queda ninguno pendiente"));
      if (r.oferta) toastAccion(`Hay ${r.n} ${r.n === 1 ? "transferencia pendiente" : "transferencias pendientes"} con el mismo texto e importe`, `Aplicar también a ${r.n === 1 ? "ella" : "ellas"}`, async () => hecho(await r.aplicar())); else hecho(r); }).catch(() => {});
    if (enModal) closeModal(); else if (rec) history.back(); else renderForm(view, null, tab);
  });
}
