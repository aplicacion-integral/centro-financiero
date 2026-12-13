// Importar extracto bancario: archivo + cuenta → columnas (si es una tabla) → revisión (concepto, duplicados, cuadre de saldo) → guardar.
import { $, $$, esc, eur, seur, fdate, uid, round2 } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, opt, toast, sgn, chip, cabecera } from "../ui.js";
import { effects } from "../db.js";
import { logEvent } from "../log.js";
import { leerArchivo, detectarColumnas, aplicarMapeo, sugerirConcepto, indiceHistorial, marcarDuplicados, huella, claveTexto, normTexto } from "../extracto.js";

const IM = { cuenta: "", archivo: null, lectura: null, tabla: 0, mapeo: null, n43cta: 0, movs: null, descartadas: [], saldoBanco: null, error: "" };
const firma = (filas, i) => (filas[i] || []).map((x) => String(x ?? "").trim().toLowerCase()).join("|");
const conceptosDe = (signo) => S.cat.conceptos.filter((c) => (!c.estado || c.estado === "Activo") && effects(S.cat, c).sen === (signo > 0 ? "Entrada" : "Salida"));
const valido = (c, imp) => { const k = S.cat.concepto.get(c); return !!k && (!k.estado || k.estado === "Activo") && effects(S.cat, k).sen === (imp > 0 ? "Entrada" : "Salida"); };

export function renderImportar(view) {
  const cat = S.cat, cuentas = cat.cuentas.filter((c) => c.estado !== "Baja" && c.tipoCuenta !== "Corretaje");
  if (!IM.cuenta || !cat.cuenta.has(IM.cuenta)) IM.cuenta = cuentas[0]?.nombre || "";
  const L = IM.lectura, tabla = L?.tablas?.[IM.tabla];
  view.innerHTML = `${cabecera("Importar extracto bancario")}
    ${card("1. Cuenta y archivo", `<div class="row2"><label class="f"><span>Cuenta del extracto</span><select id="im-cta">${opt(cuentas.map((c) => c.nombre), IM.cuenta)}</select></label>
      <div class="f"><span>Archivo</span><label class="btn" for="im-f">Elegir archivo…</label><input type="file" id="im-f" hidden accept=".csv,.txt,.xlsx,.xls,.htm,.html,.n43,.q43,.aeb,.43">
      <small>${IM.archivo ? `<b>${esc(IM.archivo)}</b> · ${{ n43: "Norma 43 (Cuaderno 43)", xlsx: "Excel", csv: "CSV / texto", html: "Excel exportado como tabla web" }[L?.formato] || ""}` : "CSV, Excel (.xlsx) o Norma 43 descargados de la banca en línea."}</small></div></div>
      ${IM.error ? `<p class="banner warn">${esc(IM.error)}</p>` : ""}
      <details class="mt"><summary>¿Qué formato descargo del banco?</summary><p>El mejor es <b>Norma 43</b> (también llamado Cuaderno 43 o «formato AEB»): es estándar en la banca española, trae los importes con su signo y el saldo inicial, y no depende de columnas. Si su banco no lo ofrece, descargue el extracto en <b>Excel (.xlsx)</b> o <b>CSV</b>; la aplicación reconoce las columnas de fecha, concepto e importe (o cargo y abono) y le deja corregirlas. Los Excel antiguos (.xls binarios) no se pueden leer: ábralos y guárdelos como .xlsx.</p></details>`)}
    <div id="im-paso2"></div><div id="im-paso3"></div>
    ${card("Reglas de importación de extractos", `<div id="im-reglas">${reglasHtml()}</div>`)}`;
  bindReglas($("#im-reglas"));
  $("#im-cta").onchange = (e) => { IM.cuenta = e.target.value; recalcular(); renderImportar(view); };
  $("#im-f").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    Object.assign(IM, { archivo: f.name, lectura: null, tabla: 0, mapeo: null, movs: null, error: "", n43cta: 0 });
    try { IM.lectura = await leerArchivo(f); prepararLectura(); } catch (err) { IM.error = err.message || String(err); }
    renderImportar(view);
  };
  if (L?.formato === "n43") pasoN43($("#im-paso2"), view); else if (tabla) pasoColumnas($("#im-paso2"), view, tabla);
  if (IM.movs) pasoRevision($("#im-paso3"), view);
}
function prepararLectura() {
  const L = IM.lectura;
  if (L.formato === "n43") { if (!L.n43.length) throw new Error("El archivo Norma 43 no contiene ninguna cuenta."); IM.n43cta = 0; recalcular(); return; }
  if (!L.tablas.length) throw new Error("No se ha encontrado ninguna tabla en el archivo.");
  // la hoja o tabla con más filas reconocibles
  const cands = L.tablas.map((t, i) => ({ i, m: detectarColumnas(t.filas), n: t.filas.length })).sort((a, b) => (!!b.m - !!a.m) || b.n - a.n);
  IM.tabla = cands[0].i;
  const t = L.tablas[IM.tabla], guardado = S.cat.ajustes.extractos?.mapeos?.[IM.cuenta];
  IM.mapeo = guardado && Number.isInteger(guardado.cabecera) && guardado.firma && firma(t.filas, guardado.cabecera) === guardado.firma ? { ...guardado } : cands[0].m || { cabecera: 0, fecha: 0, textos: [1], importe: 2, cargo: -1, abono: -1, saldo: -1, invertir: false };
  recalcular();
}
// Rehace la lista de movimientos (columnas → movimientos → conceptos → duplicados), conservando lo que el usuario haya cambiado
function recalcular() {
  const L = IM.lectura; if (!L || !IM.cuenta) { IM.movs = null; return; }
  const previos = new Map((IM.movs || []).filter((m) => m.tocado).map((m) => [m.key, m]));
  let movs = [];
  if (L.formato === "n43") { const c = L.n43[IM.n43cta]; movs = c.movs.filter((m) => m.fecha && m.importe).map((m, i) => ({ fecha: m.fecha, texto: m.texto, importe: round2(m.importe), saldo: null, fila: i + 1 })); IM.descartadas = [];
    IM.saldoBanco = c.saldoIni != null && c.hasta ? { fecha: c.hasta, saldo: round2(c.saldoIni + movs.reduce((s, m) => s + m.importe, 0)), origen: "saldo inicial del fichero más sus movimientos" } : null; }
  else { const t = L.tablas[IM.tabla]; if (!IM.mapeo) return; const r = aplicarMapeo(t.filas, IM.mapeo); movs = r.movs; IM.descartadas = r.descartadas;
    // saldo del banco tras el último movimiento: el del movimiento más reciente (según el orden del archivo, que puede ser descendente)
    const cs = movs.filter((m) => m.saldo != null); if (cs.length) { const desc = movs.length > 1 && movs[0].fecha > movs[movs.length - 1].fecha; const ult = desc ? cs[0] : cs[cs.length - 1];
      IM.saldoBanco = { fecha: ult.fecha, saldo: round2(ult.saldo), origen: "columna de saldo del extracto", soloHasta: ult }; } else IM.saldoBanco = null; }
  const reglas = S.cat.ajustes.extractos?.reglas || [], idx = indiceHistorial(S.E), cuenta = Object.create(null);
  movs.forEach((m) => { const k = `${m.fecha}|${m.importe}|${normTexto(m.texto)}`; cuenta[k] = (cuenta[k] || 0) + 1; m.key = `${k}|${cuenta[k]}`; m.ext = huella(IM.cuenta, m, cuenta[k]); });
  marcarDuplicados(movs, S.E, IM.cuenta);
  for (const m of movs) {
    const p = previos.get(m.key);
    if (p) { Object.assign(m, { concepto: p.concepto, incluir: p.incluir, recordar: p.recordar, tocado: true, origen: p.origen }); continue; }
    const s = sugerirConcepto(m, reglas, idx, valido); m.concepto = s.concepto; m.origen = s.origen; m.incluir = !m.dup; m.recordar = false;
  }
  IM.movs = movs.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.fila - b.fila);
}
function pasoN43(el, view) {
  const ctas = IM.lectura.n43;
  el.innerHTML = card("2. Cuenta del fichero", `${ctas.length > 1 ? `<label class="f"><span>El fichero trae ${ctas.length} cuentas</span><select id="im-n43">${opt(ctas.map((c, i) => [i, `${c.entidad}-${c.oficina}-${c.cuenta} · ${c.movs.length} movimientos`]), String(IM.n43cta))}</select></label>` : ""}
    <p>Cuenta ${esc(ctas[IM.n43cta].entidad)}-${esc(ctas[IM.n43cta].oficina)}-${esc(ctas[IM.n43cta].cuenta)}, del ${fdate(ctas[IM.n43cta].desde)} al ${fdate(ctas[IM.n43cta].hasta)}: ${ctas[IM.n43cta].movs.length} movimientos${ctas[IM.n43cta].saldoIni != null ? `, saldo inicial ${eur(ctas[IM.n43cta].saldoIni)}` : ""}. Se importarán en <b>${esc(IM.cuenta)}</b>.</p>`);
  $("#im-n43") && ($("#im-n43").onchange = (e) => { IM.n43cta = +e.target.value; recalcular(); renderImportar(view); });
}
function pasoColumnas(el, view, t) {
  const M = IM.mapeo, h = (t.filas[M.cabecera] || []), cols = h.map((x, j) => [j, `${String.fromCharCode(65 + (j % 26))}${j >= 26 ? Math.floor(j / 26) : ""} · ${String(x ?? "").slice(0, 30) || "(sin título)"}`]);
  const sel = (id, v, ph = "— ninguna —") => `<select id="${id}">${opt(cols.map(([j, l]) => [String(j), l]), String(v), ph)}</select>`;
  const prev = IM.movs ? IM.movs.slice(0, 5) : [];
  el.innerHTML = card("2. Columnas del extracto", `${IM.lectura.tablas.length > 1 ? `<label class="f"><span>Hoja o tabla</span><select id="im-tab">${opt(IM.lectura.tablas.map((x, i) => [String(i), `${x.nombre} (${x.filas.length} filas)`]), String(IM.tabla))}</select></label>` : ""}
    <div class="grid three im-cols">
      <label class="f"><span>Fila de títulos</span><input id="im-cab" type="number" min="1" max="${t.filas.length}" value="${esc(M.cabecera + 1)}"></label>
      <label class="f"><span>Fecha</span>${sel("im-fecha", M.fecha, null)}</label>
      <label class="f"><span>Saldo (opcional)</span>${sel("im-saldo", M.saldo)}</label>
      <label class="f"><span>Importe con signo</span>${sel("im-imp", M.importe, "— uso cargo y abono —")}</label>
      <label class="f"><span>Cargo</span>${sel("im-cargo", M.cargo)}</label><label class="f"><span>Abono</span>${sel("im-abono", M.abono)}</label></div>
    <div class="f"><span>Descripción (se unen las columnas marcadas)</span><div class="chips im-txt">${cols.map(([j, l]) => `<label class="chk"><input type="checkbox" value="${j}" ${M.textos.includes(j) ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div></div>
    <label class="chk"><input type="checkbox" id="im-inv" ${M.invertir ? "checked" : ""}> Invertir el signo (si el banco muestra los gastos en positivo)</label>
    ${prev.length ? `<p class="hint">Así se leen los primeros movimientos:</p><div class="tbl"><table><thead><tr><th>Fecha</th><th>Descripción</th><th class="num">Importe</th>${prev.some((m) => m.saldo != null) ? `<th class="num">Saldo</th>` : ""}</tr></thead><tbody>${prev.map((m) => `<tr><td>${fdate(m.fecha)}</td><td>${esc(m.texto)}</td><td class="r" style="color:${sgn(m.importe)}">${seur(m.importe)}</td>${prev.some((x) => x.saldo != null) ? `<td class="r">${m.saldo != null ? eur(m.saldo) : ""}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : `<p class="banner warn">Con estas columnas no se reconoce ningún movimiento: revise la fila de títulos, la fecha y el importe.</p>`}
    ${IM.descartadas.length ? `<details class="mt"><summary>${IM.descartadas.length} fila${IM.descartadas.length === 1 ? "" : "s"} no se han podido leer</summary><ul class="hint">${IM.descartadas.slice(0, 30).map((d) => `<li>Fila ${d.fila}: ${esc(d.motivo)} (${esc(d.datos)})</li>`).join("")}</ul></details>` : ""}
    <p class="hint">Las columnas se recuerdan para la próxima importación de esta cuenta.</p>`);
  const upd = () => { const g = (id) => { const v = $(id)?.value; return v === "" || v == null ? -1 : +v; };
    Object.assign(IM.mapeo, { cabecera: Math.max(0, Math.floor(+$("#im-cab").value || 1) - 1), fecha: g("#im-fecha"), saldo: g("#im-saldo"), importe: g("#im-imp"), cargo: g("#im-cargo"), abono: g("#im-abono"),
      textos: $$(".im-txt input:checked").map((i) => +i.value), invertir: $("#im-inv").checked }); recalcular(); renderImportar(view); };
  $$("#im-paso2 select, #im-paso2 input").forEach((i) => i.id !== "im-tab" && (i.onchange = upd));
  $("#im-tab") && ($("#im-tab").onchange = (e) => { IM.tabla = +e.target.value; IM.mapeo = detectarColumnas(IM.lectura.tablas[IM.tabla].filas) || { cabecera: 0, fecha: 0, textos: [1], importe: 2, cargo: -1, abono: -1, saldo: -1, invertir: false }; recalcular(); renderImportar(view); });
}
function pasoRevision(el, view) {
  const ms = IM.movs, inc = ms.filter((m) => m.incluir), sinC = inc.filter((m) => !valido(m.concepto, m.importe)), dups = ms.filter((m) => m.dup);
  const E = S.E, SB = IM.saldoBanco;
  let cuadre = "";
  if (SB) { const app = round2(E.balanceDay(IM.cuenta, SB.fecha) + inc.filter((m) => m.fecha <= SB.fecha).reduce((s, m) => s + m.importe, 0)), dif = round2(app - SB.saldo);
    cuadre = `<p class="${Math.abs(dif) < 0.005 ? "banner" : "banner warn"}">Saldo según el banco el ${fdate(SB.fecha)}: <b>${eur(SB.saldo)}</b> (${SB.origen}). Saldo de ${esc(IM.cuenta)} en la aplicación ese día, con lo seleccionado: <b>${eur(app)}</b>. ${Math.abs(dif) < 0.005 ? "Cuadran." : `Diferencia de ${seur(dif)}: faltan o sobran movimientos, o el saldo inicial de la cuenta no coincide.`}</p>`; }
  const opts = { "+": conceptosDe(1).map((c) => c.nombre), "-": conceptosDe(-1).map((c) => c.nombre) };
  el.innerHTML = card(`3. Revisión <span class="gsub">${ms.length} movimientos · ${inc.length} seleccionados · ${dups.length} ya anotados</span>`, `${cuadre}
    <p class="hint">El concepto se propone con sus reglas («regla») o con lo que usted anotó antes con un texto parecido («historial»). Los movimientos que ya están anotados en la cuenta (mismo importe y fecha a ±3 días) aparecen desmarcados. Al cambiar un concepto puede marcar «Recordar» para crear una regla con las palabras clave de la descripción.</p>
    <div class="btns"><button class="mini" id="im-all">Seleccionar los nuevos</button><button class="mini" id="im-none">Quitar todos</button></div>
    <div class="tbl"><table class="im-rev"><thead><tr><th></th><th>Fecha</th><th>Descripción del banco</th><th class="num">Importe</th><th>Concepto</th><th>Estado</th></tr></thead><tbody>
    ${ms.map((m, i) => { const ok = valido(m.concepto, m.importe), k = claveTexto(m.texto);
      return `<tr class="${m.incluir ? "" : "off"}${m.incluir && !ok ? " falta" : ""}" data-i="${i}"><td><input type="checkbox" class="im-inc" ${m.incluir ? "checked" : ""} aria-label="Incluir"></td><td>${fdate(m.fecha)}</td><td>${esc(m.texto)}</td>
        <td class="r" style="color:${sgn(m.importe)}">${seur(m.importe)}</td>
        <td><select class="im-con">${opt(opts[m.importe > 0 ? "+" : "-"], m.concepto, "— elija concepto —")}</select>${m.origen ? `<small class="im-or">${m.origen === "regla" ? "regla" : m.origen === "historial" ? "historial" : m.origen === "manual" ? "" : ""}</small>` : ""}
          ${m.tocado && k && m.concepto ? `<label class="chk im-rec"><input type="checkbox" class="im-recb" ${m.recordar ? "checked" : ""}> Recordar «${esc(k)}»</label>` : ""}</td>
        <td>${m.dup ? chip("Ya anotado", "w") + `<small>${esc(m.dup.motivo)}</small>` : chip("Nuevo", "i")}</td></tr>`; }).join("")}</tbody></table></div>
    ${sinC.length ? `<p class="banner warn">${sinC.length} movimiento${sinC.length === 1 ? "" : "s"} seleccionado${sinC.length === 1 ? "" : "s"} sin concepto: elíjalo o desmárquelo para poder guardar.</p>` : ""}
    <div class="btns"><button class="pri" id="im-go" ${!inc.length || sinC.length ? "disabled" : ""}>Importar ${inc.length} movimiento${inc.length === 1 ? "" : "s"}</button></div>`);
  const fila = (e) => IM.movs[+e.target.closest("tr").dataset.i];
  $$(".im-inc").forEach((c) => (c.onchange = (e) => { const m = fila(e); m.incluir = e.target.checked; m.tocado = true; pasoRevision(el, view); }));
  $$(".im-con").forEach((s) => (s.onchange = (e) => { const m = fila(e); m.concepto = e.target.value; m.origen = "manual"; m.tocado = true; m.recordar = true; m.incluir = !!m.concepto || m.incluir;
    // aplica el mismo concepto a los demás movimientos sin tocar con la misma clave y sentido
    const k = claveTexto(m.texto); if (k && m.concepto) IM.movs.forEach((o) => { if (o !== m && !o.tocado && !o.dup && claveTexto(o.texto) === k && Math.sign(o.importe) === Math.sign(m.importe)) { o.concepto = m.concepto; o.origen = "manual"; } });
    pasoRevision(el, view); }));
  $$(".im-recb").forEach((c) => (c.onchange = (e) => { fila(e).recordar = e.target.checked; }));
  $("#im-all").onclick = () => { IM.movs.forEach((m) => (m.incluir = !m.dup)); pasoRevision(el, view); };
  $("#im-none").onclick = () => { IM.movs.forEach((m) => (m.incluir = false)); pasoRevision(el, view); };
  $("#im-go").onclick = () => guardar();
}
async function guardar() {
  const inc = IM.movs.filter((m) => m.incluir && valido(m.concepto, m.importe)); if (!inc.length) return;
  const recs = inc.map((m) => ({ id: uid("m"), tipo: "registro", titulo: m.texto.slice(0, 120), fecha: m.fecha, hora: "", cuenta: IM.cuenta, concepto: m.concepto, importe: round2(Math.abs(m.importe)), notas: "", fv: "", ext: m.ext, origen: "extracto", anulado: false }));
  // reglas nuevas y columnas recordadas (en el mismo guardado)
  const A = S.cat.ajustes.extractos || { reglas: [], mapeos: {} }, reglas = [...(A.reglas || [])];
  for (const m of inc.filter((x) => x.recordar && x.tocado)) { const k = claveTexto(m.texto); if (!k) continue; const r = reglas.find((x) => normTexto(x.texto) === k);
    if (r) r.concepto = m.concepto; else reglas.push({ texto: k, concepto: m.concepto }); }
  const mapeos = { ...(A.mapeos || {}) };
  if (IM.lectura.formato !== "n43" && IM.mapeo) mapeos[IM.cuenta] = { ...IM.mapeo, firma: firma(IM.lectura.tablas[IM.tabla].filas, IM.mapeo.cabecera) };
  const old = S.recs.find((r) => r.id === "aj-extractos");
  recs.push({ id: "aj-extractos", tipo: "ajuste", clave: "extractos", reglas, mapeos, anulado: false, ...(old?.creado ? { creado: old.creado } : {}) });
  const n = inc.length, cta = IM.cuenta;
  // La revisión del extracto solo se borra cuando lo importado ya está guardado (si el guardado falla, no se pierde)
  try { await ctx.save(recs, { log: false }); } catch { return; }
  Object.assign(IM, { archivo: null, lectura: null, movs: null, mapeo: null, error: "" });
  logEvent("actividad", { accion: "Importación de extracto", tipo: "registro", desc: `${n} movimientos en ${cta}` });
  location.hash = "#/movimientos/registro";
  toast(`${n} movimiento${n === 1 ? "" : "s"} importado${n === 1 ? "" : "s"} en ${cta}`);
}
// Gestión de reglas (al pie de Movimientos › Importar; antes en Ajustes › General): lista con borrado
export function reglasHtml() {
  const R = S.cat.ajustes.extractos?.reglas || [];
  return R.length ? `<div class="tbl"><table><thead><tr><th>Si la descripción contiene (editable)</th><th>Concepto</th><th></th></tr></thead><tbody>${R.map((r, i) => `<tr><td><input class="rg-t" data-i="${i}" value="${esc(r.texto)}" aria-label="Texto de la regla"></td><td>${esc(r.concepto)}${valido(r.concepto, 1) || valido(r.concepto, -1) ? "" : " " + chip("Concepto no válido", "w")}</td><td><button class="mini danger" data-rdel="${i}">Quitar</button></td></tr>`).join("")}</tbody></table></div>`
    : `<p class="hint">Aún no hay reglas. Se crean al importar un extracto, marcando «Recordar» al elegir un concepto.</p>`;
}
export function bindReglas(el) {
  el.querySelectorAll(".rg-t").forEach((inp) => (inp.onchange = async () => { const A = S.cat.ajustes.extractos, t = normTexto(inp.value); if (!t) { toast("El texto no puede quedar vacío"); return; }
    await ctx.saveAjuste("extractos", { ...A, reglas: (A.reglas || []).map((r, i) => (i === +inp.dataset.i ? { ...r, texto: t } : r)) }); toast("Regla actualizada"); }));
  el.querySelectorAll("[data-rdel]").forEach((b) => (b.onclick = async () => { const A = S.cat.ajustes.extractos; const reglas = (A.reglas || []).filter((_, i) => i !== +b.dataset.rdel); await ctx.saveAjuste("extractos", { ...A, reglas }); toast("Regla eliminada"); }));
}
