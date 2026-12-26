// Movimientos › Importar (2.31.0): importación automática. Se eligen o se sueltan uno o varios archivos y el sistema hace el resto
// (js/importacion.js y js/autoimport.js): cuenta, clasificación, duplicados, traspasos, saldos y un lote que se puede deshacer.
// La revisión manual de antes (archivo + cuenta → columnas → revisión → guardar) queda como opción avanzada «Revisar antes de importar».
import { $, $$, esc, eur, seur, fdate, uid, round2, num } from "../util.js";
import { S, ctx } from "../ctx.js";
import { modal, closeModal, card, opt, toast, sgn, chip, cabecera, testigo } from "../ui.js";
import { importarArchivos, avisoPrevio, duplicados, deshacer, reimportarEn, leerCuentas, bloqueDeLote, pendientesDeRevisar, historial, asociaciones, asociar, olvidarFormatos, enEspera, responder, reglasImporte, reglaPara, desdePorDefecto, pendientesPorImporte, guardarRegla, quitarRegla, MAX_ARCHIVOS } from "../importacion.js";
import { PEND, claveTabla, ordenaPorSaldo } from "../autoimport.js";
import { verRegistro } from "./movimientos.js";
import { effects } from "../db.js";
import { logEvent } from "../log.js";
import { leerArchivo, detectarColumnas, aplicarMapeo, sugerirConcepto, indiceHistorial, huella, huellaLarga, claveTexto, normTexto, sinNumeros } from "../extracto.js";

const IM = { cuenta: "", archivo: null, lectura: null, tabla: 0, mapeo: null, n43cta: 0, movs: null, descartadas: [], saldoBanco: null, error: "" };
const firma = (filas, i) => (filas[i] || []).map((x) => sinNumeros(x).trim().toLowerCase()).join("|");
const conceptosDe = (signo) => S.cat.conceptos.filter((c) => (!c.estado || c.estado === "Activo") && effects(S.cat, c).sen === (signo > 0 ? "Entrada" : "Salida"));
const valido = (c, imp) => { const k = S.cat.concepto.get(c); return !!k && (!k.estado || k.estado === "Activo") && effects(S.cat, k).sen === (imp > 0 ? "Entrada" : "Salida"); };

// ---------------------------------------------------------------- importación automática (2.31.0)
const AU = { res: [], ocupado: false, aviso: "", donde: "" };   // resultados de las importaciones de esta sesión
const ORIGEN_CTA = { detectada: "detectada", elegida: "elegida por usted", deducida: "deducida", dudosa: "dudosa" };
const SALDO = { cuadra: ["El saldo cuadra con el del banco", "i"], "sin orden": ["El saldo final coincide", "i"], posible: ["Revise los posibles duplicados", "w"], "no cuadra": ["El saldo no cuadra", "w"], "sin datos": ["El extracto no trae saldos", "n"] };
const plu = (n, s, p = s + "s") => `${n} ${n === 1 ? s : p}`;
const detalle = (ds, n, que) => (!ds?.length ? "" : `<details class="mt"><summary>${ds.length < n ? `Ver ${ds.length} de los ${n}` : `Ver los ${n}`} ${que}</summary><div class="tbl"><table><thead><tr><th>Fecha</th><th>Descripción del banco</th><th class="num">Importe</th><th>Motivo</th></tr></thead><tbody>
      ${ds.map((d) => `<tr><td>${esc(fdate(d.fecha))}</td><td>${esc(d.texto)}</td><td class="r">${seur(d.importe)}</td><td class="wrap"><span class="amt">${esc(d.motivo)}</span></td></tr>`).join("")}</tbody></table></div></details>`);
// Q-13: si las filas del archivo no encadenan entre sí, no se manda buscar un error que no existe
function saldoTexto(s, difF) {
  const am = (v, f = eur) => `<span class="amt">${f(v)}</span>`, orden = "El banco no lista este archivo en orden de fecha, así que no se puede comprobar fila a fila.";
  if (difF) return `Saldo final según el banco, ${am(s.saldoFin)}; en la aplicación, ${am(s.finalApp)}: diferencia de ${am(difF, seur)}. ${s.estado === "sin orden" ? `${orden} La diferencia puede deberse a movimientos que vienen en otro archivo.` : s.estado === "no cuadra" ? `De ella, ${am(s.dif, seur)} ${Math.abs(s.dif - difF) < 0.005 ? "(toda) " : ""}corresponde a las fechas de este extracto: revise si faltan movimientos o si hay anotaciones a mano de más.` : "No se ajusta solo: revise si falta importar otro extracto, los duplicados descartados, el saldo inicial de la cuenta o las anotaciones anteriores."}`;
  return s.estado === "sin orden" ? `El saldo final coincide. ${orden}` : s.estado === "posible" ? `El saldo final, ${am(s.saldoFin)}, coincide, pero hay posibles duplicados de otro extracto: si alguno lo es, quítelo.` : s.estado === "no cuadra" ? `Diferencia en el tramo del extracto: ${am(s.dif, seur)}. Revise si faltan movimientos o si hay anotaciones a mano de más en esas fechas.` : s.estado === "cuadra" ? `Saldo final según el banco: ${am(s.saldoFin)}` : "No se ha podido comprobar";
}
function tarjetaLote(L, conAcciones = true) {
  // el resumen no dice «cuadra» si el saldo final de la cuenta no es el del banco (Q-01)
  const difF = Math.abs(L.saldo?.difFinal || 0) >= 0.005 ? L.saldo.difFinal : 0, sd = difF ? SALDO["no cuadra"] : SALDO[L.saldo?.estado] || SALDO["sin datos"], vivo = !L.deshecho || L.vivos > 0, cuentas = S.cat.cuentas.filter((c) => c.estado !== "Baja" && c.nombre !== L.cuenta);
  return `<div class="lote${vivo ? "" : " deshecho"}" data-lote="${esc(L.id)}">
    <p><b>${esc(L.archivo)}</b> → <b>${esc(L.cuenta)}</b> ${L.recuperado ? chip("Sin detalles", "n") : chip(`Cuenta ${ORIGEN_CTA[L.origenCuenta] || L.origenCuenta || "sin datos"}`, ["deducida", "dudosa"].includes(L.origenCuenta) ? "w" : "i")} <small class="hint">${esc(L.motivoCuenta || "")}</small>
      ${vivo ? "" : chip("Deshecha", "n")}</p>
    ${L.recuperado ? `<p class="hint">El detalle de esta importación ya no está en el historial (es antigua, o se hizo en otro dispositivo sin sincronizar). Se reconoce por sus movimientos y se puede deshacer igualmente.</p>` : ""}
    <ul class="rows desglose lote-res">
      <li><div><b>Añadidos</b><small>Del ${esc(fdate(L.desde))} al ${esc(fdate(L.hasta))}${L.leidos == null ? "" : ` · ${plu(L.leidos, "movimiento leído", "movimientos leídos")}`}</small></div><span class="amt">${L.anadidos}</span></li>
      ${L.anteriores ? `<li><div><b>Anteriores al alta de la cuenta</b><small>No se anotan: ya están incluidos en su saldo inicial</small></div><span class="amt">${L.anteriores}</span></li>` : ""}
      ${L.inicio ? `<li><div><b>Alta y saldo inicial de la cuenta</b><small>Se han puesto según el extracto, porque usted no los había indicado (alta el ${esc(fdate(L.inicio.puestaAlta))})</small></div><span class="amt">${eur(L.inicio.puestoCapital)}</span></li>` : ""}
      <li><div><b>Duplicados descartados</b><small>Ya estaban anotados${L.reincluidos ? `; ${plu(L.reincluidos, "se ha vuelto a incluir", "se han vuelto a incluir")} al comprobar el saldo` : ""}</small></div><span class="amt">${L.descartadosN ?? "—"}</span></li>
      ${L.posiblesN ? `<li><div><b>Posibles duplicados</b><small>Mismo importe que otra anotación, con otra descripción o en otra fecha: se han añadido. Revíselos por si alguno sobra</small></div><span class="amt">${L.posiblesN}</span></li>` : ""}
      ${L.comercio ? `<li><div><b>Clasificados por el comercio</b><small>Con el diccionario de comercios de la aplicación; llevan la nota «Clasificado por el comercio»</small></div><span class="amt">${L.comercio}</span></li>` : ""}
      <li><div><b>Pendientes de revisar</b><small>${L.pendientes ? `Sin clasificación fiable: se anotan como «Pendiente de revisar»${L.sugeridos ? `; ${plu(L.sugeridos, "es un posible traspaso, que se emparejará", "son posibles traspasos, que se emparejarán")} al importar el extracto de la otra cuenta` : ""}` : "Todo se ha clasificado"}</small></div><span class="amt">${L.pendientes}</span></li>
      <li><div><b>Traspasos emparejados</b><small>${L.contrapartidas ? `${plu(L.contrapartidas, "contrapartida creada", "contrapartidas creadas")} en la otra cuenta` : "Con movimientos de sus otras cuentas"}</small></div><span class="amt">${L.traspasos}</span></li>
      <li><div><b>Saldo</b><small>${saldoTexto(L.saldo || {}, difF)}</small></div><span>${chip(sd[0], sd[1])}</span></li>
      ${L.ilegibles ? `<li><div><b>Filas no leídas</b><small>Fecha o importe no reconocibles o fuera de rango</small></div><span class="amt">${L.ilegibles}</span></li>` : ""}
    </ul>
    ${detalle(L.descartados, L.descartadosN, "duplicados descartados y su motivo")}${detalle(L.posibles, L.posiblesN, "posibles duplicados añadidos")}
    ${conAcciones && vivo ? `<div class="btns">${L.pendientes ? `<button class="mini" data-verpend>Ver los pendientes en el Registro</button>` : ""}<button class="mini danger" data-deshacer="${esc(L.id)}">Deshacer esta importación</button>
      ${bloqueDeLote(L.id) && !L.deshecho && cuentas.length ? `<label class="sel">Importar en otra cuenta <select data-otra="${esc(L.id)}">${opt(cuentas.map((c) => c.nombre), "", "— elija —")}</select></label>` : ""}</div>` : ""}
  </div>`;
}
// Opciones avanzadas: qué número de cuenta corresponde a cada cuenta (S3-03). El número no se guarda ni se muestra: solo una comprobación, y solo en este dispositivo
function avanzadas(A) {
  const as = asociaciones(), nf = Object.keys(A.ultimas || {}).length, cs = S.cat.cuentas.filter((c) => c.estado !== "Baja").map((c) => c.nombre);
  return `<details class="mt" id="im-asoc"><summary>Opciones avanzadas: cuentas reconocidas (${as.length})</summary>
    ${as.length ? `<div class="tbl"><table><thead><tr><th>Recordada</th><th>Cuenta de la aplicación</th><th></th></tr></thead><tbody>${as.map((a, i) => `<tr><td>${i + 1}${a.varias ? `<small>Puede ser ${esc(a.varias.join(" o "))}: se pregunta</small>` : ""}</td>
      <td><select data-asoc="${esc(a.k)}" aria-label="Cuenta de la aplicación">${opt(a.varias || cs.includes(a.cuenta) ? cs : [a.cuenta, ...cs], a.cuenta, a.varias ? "— varias —" : null)}</select></td><td><button class="mini danger" data-olvida="${esc(a.k)}">Quitar</button></td></tr>`).join("")}</tbody></table></div>`
      : `<p class="hint">Aún no hay ninguna. Se recuerda el número de una cuenta cuando usted la elige en «Importar en otra cuenta» o cuando el saldo o los movimientos ya anotados la confirman. El número de cuenta no se guarda: solo una comprobación corta en este dispositivo, que no se envía a OneDrive. En otro dispositivo se le preguntará una vez.</p>`}
    ${nf ? `<p class="hint">Si el extracto no trae el número, se propone la cuenta que usted eligió para ese formato de archivo, y se usa sin preguntar solo si el saldo o los movimientos encajan con ella (${plu(nf, "formato recordado", "formatos recordados")}). <button class="mini" id="im-olvf">Olvidar los formatos</button></p>` : ""}</details>`;
}
// Un toque: de qué cuenta es cada archivo que no se ha podido asignar con seguridad (R1)
function preguntas() {
  const xs = enEspera(), cs = S.cat.cuentas.filter((c) => c.estado !== "Baja" && c.tipoCuenta !== "Efectivo");
  return xs.length ? card(xs.length === 1 ? "¿De qué cuenta es este extracto?" : "¿De qué cuenta son estos extractos?", `<div id="im-preg">${xs.map((x) => `<div class="pregunta" data-preg="${esc(x.id)}"><p><b>${esc(x.archivo)}</b> · ${plu(x.n, "movimiento", "movimientos")}, del ${esc(fdate(x.desde))} al ${esc(fdate(x.hasta))}${x.parte ? ` · ${esc(x.parte)}` : ""}${x.saldoFin == null ? "" : ` · saldo final <span class="amt">${eur(x.saldoFin)}</span>`}. No se ha anotado nada todavía: ${esc(x.motivo)}.</p>
    <div class="btns">${[...cs].sort((a, b) => (b.nombre === x.propuesta) - (a.nombre === x.propuesta)).map((c) => `<button class="mini${c.nombre === x.propuesta ? " pri" : ""}" data-resp="${esc(c.nombre)}">${esc(c.nombre)}</button>`).join("")}<button class="mini danger" data-resp="">No importar</button></div></div>`).join("")}</div><p class="hint">La respuesta se recuerda para los próximos extractos iguales.</p>`) : "";
}
function cardAuto() {
  const A = S.cat.ajustes.extractos || {}, lotes = historial(), pend = pendientesDeRevisar();
  const res = resHtml(AU.res.filter((r) => !r.pregunta), lotes);
  return `${card("Importar extractos", `<label class="drop" id="im-drop" for="im-fa"><b>Elija o suelte aquí sus extractos</b><small>CSV, PDF, Excel (.xlsx), tabla web (.xls/.html) o Norma 43. Puede elegir varios a la vez (hasta ${MAX_ARCHIVOS}). La aplicación detecta la cuenta, clasifica, descarta lo que ya está anotado, empareja los traspasos y comprueba el saldo; si no puede saber de qué cuenta es, se lo pregunta antes de anotar nada.</small></label>
      <input type="file" id="im-fa" hidden multiple accept=".csv,.txt,.pdf,.xlsx,.xls,.htm,.html,.n43,.q43,.aeb,.43">
      ${AU.ocupado ? `<p class="hint" id="im-ocupado">Importando…</p>` : ""}
      <label class="chk"><input type="checkbox" id="im-rev" ${A.revisar ? "checked" : ""}> Revisar antes de importar (opción avanzada: elegir la cuenta, las columnas y el concepto de cada movimiento)</label>
      ${avanzadas(A)}
      ${pend ? `<p class="hint">Hay <span class="amt">${pend}</span> ${pend === 1 ? "movimiento importado pendiente" : "movimientos importados pendientes"} de revisar. <button class="mini" data-verpend>Ver en el Registro</button></p>` : ""}`)}
    ${AU.aviso ? `<p class="banner" id="im-aviso">${esc(AU.aviso)}</p>` : ""}
    ${preguntas()}
    ${res ? card("Resultado de la importación", `<div id="im-res">${res}</div>`) : ""}
    ${lotes.length ? card("Historial de importaciones", `<details${AU.res.length ? "" : " open"}><summary>${plu(lotes.length, "importación reciente", "importaciones recientes")}</summary><div id="im-hist">${lotes.map((L) => tarjetaLote(L)).join("")}</div></details>`) : ""}`;
}
// cta: la cuenta desde la que se importa (Movimientos › Mis bancos), ya elegida; repinta: la pantalla que lo pide
async function importarAuto(view, files, cta = null, repinta = () => renderImportar(view)) {
  if (AU.ocupado || !files?.length) return; AU.ocupado = true; AU.aviso = ""; files = [...files]; const vig = testigo(); if (vig()) repinta();
  try { AU.res = await importarArchivos(files, cta ? { cuenta: cta.id, avisa: preguntaAviso(cta.nombre) } : {}); if (cta) AU.res.forEach((r) => (r.en = cta.id)); } catch (e) { AU.res = [{ archivo: "Importación", error: e?.avisado ? "No se ha podido guardar." : sinNumeros(e?.message || String(e)) }]; } finally { AU.ocupado = false; }
  const ok = AU.res.filter((r) => r.lote), n = ok.reduce((s, r) => s + r.lote.anadidos, 0), d = ok.reduce((s, r) => s + r.lote.descartadosN, 0), p = ok.reduce((s, r) => s + r.lote.pendientes, 0), err = AU.res.filter((r) => r.error).length, q = AU.res.filter((r) => r.pregunta).length;
  if (q && !ok.length && !err) { toast(q === 1 ? "Indique de qué cuenta es el extracto" : "Indique de qué cuenta es cada extracto"); if (vig()) repinta(); return; }
  if (!ok.length && !err && AU.res.length) { toast("No se ha importado nada"); if (vig()) repinta(); return; }
  toast(`${plu(n, "movimiento importado", "movimientos importados")}${d ? ` · ${plu(d, "duplicado descartado", "duplicados descartados")}` : ""}${p ? ` · ${plu(p, "pendiente", "pendientes")} de revisar` : ""}${err ? ` · ${plu(err, "archivo con error", "archivos con error")}` : ""}`);
  if (vig()) repinta();
}
// Importar desde una cuenta un extracto que parece de otra (Q-22): tres salidas. Cerrar la ventana es cancelar
const preguntaAviso = (cuenta) => (w, archivo) => new Promise((ok) => { let r = "";
  modal("¿De qué cuenta es este extracto?", `<div id="im-av"><p><b>${esc(archivo)}</b></p><p>${esc(w.texto)}</p><p class="hint">No se ha anotado nada todavía.</p>
    <div class="btns im-av-b">${w.otra ? `<button type="button" class="pri" data-av="otra">Importar en ${esc(w.otra)}</button>` : ""}<button type="button" data-av="aqui">Importar en ${esc(cuenta)} de todos modos</button><button type="button" data-av="">Cancelar</button></div></div>`,
  { small: true, onMount: (d) => { d.querySelectorAll("[data-av]").forEach((b) => (b.onclick = () => { r = b.dataset.av; closeModal(); })); window.addEventListener("modalcerrado", () => ok(r), { once: true }); } }); });
// Si algo contradice que el extracto sea de esa cuenta, se avisa antes de anotar nada (Q-09)
const avisar = (cuenta) => (m) => confirm(`Este extracto no parece de ${cuenta}: ${m}.\n\n¿Importarlo en ${cuenta} de todas formas?`);
function bindAuto(view, repinta = () => renderImportar(view)) {
  { const vig = testigo(); leerCuentas().then((c) => { if (c && vig() && !AU.ocupado) repinta(); }).catch(() => {}); }   // números reconocidos en este dispositivo
  const inp = $("#im-fa"), drop = $("#im-drop");
  if (inp) inp.onchange = (e) => importarAuto(view, e.target.files);
  if (drop) { drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("sobre"); }); drop.addEventListener("dragleave", () => drop.classList.remove("sobre"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("sobre"); importarAuto(view, e.dataTransfer?.files); }); }
  $("#im-rev") && ($("#im-rev").onchange = async (e) => { const A = S.cat.ajustes.extractos || {}; await ctx.saveAjuste("extractos", { ...A, revisar: e.target.checked }); });
  view.querySelectorAll("[data-verpend]").forEach((b) => (b.onclick = () => verRegistro({ concepto: PEND["-"] }, [PEND["-"], PEND["+"]])));
  // Una acción cada vez: mientras se importa, se deshace o se cambia de cuenta, las demás esperan (S3-14)
  const una = async (fn) => { if (AU.ocupado) { toast("Espere a que termine la operación anterior."); return; } AU.ocupado = true; const vig = testigo();
    try { await fn(); } catch (e) { if (!e?.avisado) toast(e?.message || String(e)); } finally { AU.ocupado = false; } AU.donde = location.hash; if (vig()) repinta(); };
  view.querySelectorAll("[data-deshacer]").forEach((b) => (b.onclick = () => { if (!confirm("¿Deshacer esta importación? Se quitarán todos los movimientos que entraron con ella y se restaurará lo que cambió.")) return;
    una(async () => { const r = await deshacer(b.dataset.deshacer); if (r.impide) { AU.aviso = r.impide; toast("No se ha deshecho: lea el aviso"); return; }
      const es = (xs) => `«${xs.slice(0, 3).join("», «")}»`;
      AU.aviso = [r.pasados ? `${plu(r.pasados, "movimiento se conserva porque también está", "movimientos se conservan porque también están")} en ${es(r.pasadosA)}. Para quitarlo${r.pasados === 1 ? "" : "s"}, deshaga también esa importación.` : "",
        r.confirmados ? `La otra mitad de un traspaso se conserva como pendiente de revisar, porque la confirma el extracto ${es(r.confirmadosEn)}.` : "",
        r.editados ? `${plu(r.editados, "movimiento quitado se había editado", "movimientos quitados se habían editado")} después de importarlo${r.editados === 1 ? "" : "s"}.` : "",
        r.respetados ? `${plu(r.respetados, "movimiento que usted cambió después se ha dejado", "movimientos que usted cambió después se han dejado")} como estaba${r.respetados === 1 ? "" : "n"}.` : "",
        r.liberados ? `${plu(r.liberados, "movimiento de otra cuenta que formaba", "movimientos de otras cuentas que formaban")} traspaso con esta importación ${r.liberados === 1 ? "queda pendiente" : "quedan pendientes"} de revisar.` : "",
        r.cuentaRestaurada ? "La cuenta recupera el alta y el saldo inicial que tenía." : "",
        r.sinConstancia?.length ? `De ${r.sinConstancia.slice(0, 3).join(", ")}${r.sinConstancia.length > 3 ? " y otras" : ""} no consta qué movimientos compartía con esta importación: si compartía alguno, también se ha quitado. Para recuperarlo, vuelva a importar ese archivo; no se duplicará nada.` : "",
        r.sinDetalles && !r.sinConstancia?.length ? "De esta importación ya no se guardaban los detalles: si otro extracto traía alguno de estos movimientos, vuelva a importarlo." : "",
        r.hueco ? "Quedan movimientos posteriores a los quitados: si lo quitado era de esta cuenta, el saldo no será el del banco hasta que vuelva a importar ese tramo." : ""].filter(Boolean).join(" ");
      toast(`Importación deshecha: ${plu(r.anulados || 0, "movimiento quitado", "movimientos quitados")}`); }); }));
  view.querySelectorAll("[data-otra]").forEach((sel) => (sel.onchange = () => { if (!sel.value) return; const id = sel.dataset.otra, cta = sel.value;
    una(async () => { const r = await reimportarEn(id, cta, avisar(cta)); if (!r) { sel.value = ""; return; } if (r.lote) AU.res = AU.res.map((x) => (x.lote?.id === id ? { ...r, en: x.en } : x)); toast(r.lote ? `Importado en ${r.lote.cuenta}` : r.error); }); }));
  view.querySelectorAll("[data-resp]").forEach((b) => (b.onclick = () => una(async () => { const id = b.closest("[data-preg]").dataset.preg; const rs = await responder(id, b.dataset.resp, avisar(b.dataset.resp)); if (!rs) return;
    AU.res = [...AU.res.filter((x) => x.pregunta !== id), ...rs]; const L = rs[0]?.lote; toast(L ? `${plu(L.anadidos, "movimiento importado", "movimientos importados")} en ${L.cuenta}` : rs[0]?.error || "Archivo descartado: no se ha importado nada"); })));
  view.querySelectorAll("[data-asoc]").forEach((s) => (s.onchange = () => s.value && una(async () => { await asociar(s.dataset.asoc, s.value); toast("Cuenta cambiada para las próximas importaciones"); })));
  view.querySelectorAll("[data-olvida]").forEach((b) => (b.onclick = () => una(async () => { await asociar(b.dataset.olvida, ""); toast("Número de cuenta olvidado"); })));
  if ($("#im-olvf")) $("#im-olvf").onclick = () => una(async () => { await olvidarFormatos(); toast("Formatos olvidados"); });
}

// ---------------------------------------------------------------- desde una cuenta (Movimientos › Mis bancos, 2.32.0)
// La misma importación, con la cuenta ya elegida; el resultado y «Deshacer» se ven en la propia cuenta
// (el resultado se queda en la cuenta desde la que se importó aunque acabe en otra, con un enlace a ella: Q-24)
const irA = (r, en) => { const c = en && r.lote && r.lote.cuenta !== S.cat.cuentas.find((x) => x.id === en)?.nombre ? S.cat.cuenta.get(r.lote.cuenta) : null; return c ? `<p class="banner">Importado en <b>${esc(c.nombre)}</b>. <a href="#/movimientos/bancos/${encodeURIComponent(c.id)}" data-ir>Ver sus movimientos</a></p>` : ""; };
const resHtml = (rs, lotes = historial(), en = "") => rs.map((r) => (r.error || r.omitido ? `<p class="banner warn"><b>${esc(r.archivo)}</b>: ${r.error ? esc(r.error) : `no se ha importado. ${esc(r.omitido)}`}</p>` : irA(r, en) + tarjetaLote(lotes.find((x) => x.id === r.lote.id) || r.lote))).join("");
export const importando = () => AU.ocupado;
export function resultadoEn(id) {
  const rs = AU.res.filter((r) => r.en === id && !r.pregunta);
  return `${AU.ocupado ? `<p class="hint" id="im-ocupado" role="status">Importando…</p>` : ""}${AU.aviso && AU.donde === location.hash ? `<p class="banner" id="im-aviso">${esc(AU.aviso)}</p>` : ""}${rs.length ? card("Resultado de la importación", `<div id="im-res">${resHtml(rs, historial(), id)}</div>`) : ""}`;
}
export function bindEn(view, c, input, repinta) {
  bindAuto(view, repinta); if (!input) return;
  // Con «Revisar antes de importar» activado se respeta esa preferencia: se abre la revisión con esta cuenta y este archivo puestos
  input.onchange = async (e) => { const fs = e.target.files; if (!fs?.length) return;
    if (!revisa(c)) return importarAuto(view, fs, c, repinta);
    IM.cuenta = c.nombre; const vig = testigo(); await cargarRevision(fs[0]);
    const w = IM.lectura && !IM.error ? await avisoPrevio(IM.lectura, fs[0].name, c.id) : null; if (w && S.cat.cuenta.get(w.otra)?.tipoCuenta === "Corretaje") w.otra = "";   // la revisión no admite cuentas de bróker
    const r = w ? await preguntaAviso(c.nombre)(w, IM.archivo) : "";
    if (w && r !== "aqui" && r !== "otra") { Object.assign(IM, { archivo: null, lectura: null, movs: null, mapeo: null, error: "" }); toast("No se ha importado nada"); if (vig()) repinta(); return; }
    if (r === "otra") { IM.cuenta = w.otra; try { prepararLectura(); } catch (x) { IM.error = sinNumeros(x.message || String(x)); } }
    if (vig()) location.hash = "#/movimientos/importar"; };
}
export const revisa = (c) => !!S.cat.ajustes.extractos?.revisar && c.tipoCuenta !== "Corretaje";   // la revisión manual no admite cuentas de bróker
async function cargarRevision(f) {
  Object.assign(IM, { archivo: sinNumeros(f.name), lectura: null, tabla: 0, mapeo: null, movs: null, error: "", n43cta: 0 });
  try { IM.lectura = await leerArchivo(f); prepararLectura(); } catch (err) { IM.error = sinNumeros(err.message || String(err)); }
}

export function renderImportar(view) {
  const A0 = S.cat.ajustes.extractos || {};
  if (!A0.revisar) { view.innerHTML = `${cabecera("Importar extracto bancario")}${cardAuto()}${card("Reglas de importación de extractos", `<div id="im-reglas">${reglasHtml()}</div>`)}`; bindAuto(view); bindReglas($("#im-reglas")); return; }
  const cat = S.cat, cuentas = cat.cuentas.filter((c) => c.estado !== "Baja" && c.tipoCuenta !== "Corretaje");
  if (!IM.cuenta || !cat.cuenta.has(IM.cuenta)) IM.cuenta = cuentas[0]?.nombre || "";
  const L = IM.lectura, tabla = L?.tablas?.[IM.tabla];
  view.innerHTML = `${cabecera("Importar extracto bancario")}
    <p class="banner">Está activada la revisión manual. <label class="chk"><input type="checkbox" id="im-rev" checked> Revisar antes de importar</label> (desmárquela para volver a la importación automática).</p>
    ${card("1. Cuenta y archivo", `<div class="row2"><label class="f"><span>Cuenta del extracto</span><select id="im-cta">${opt(cuentas.map((c) => c.nombre), IM.cuenta)}</select></label>
      <div class="f"><span>Archivo</span><label class="btn" for="im-f">Elegir archivo…</label><input type="file" id="im-f" hidden accept=".csv,.txt,.pdf,.xlsx,.xls,.htm,.html,.n43,.q43,.aeb,.43">
      <small>${IM.archivo ? `<b>${esc(IM.archivo)}</b> · ${{ n43: "Norma 43 (Cuaderno 43)", xlsx: "Excel", csv: "CSV / texto", html: "Excel exportado como tabla web", pdf: "PDF" }[L?.formato] || ""}` : "CSV, PDF, Excel (.xlsx) o Norma 43 descargados de la banca en línea."}</small></div></div>
      ${IM.error ? `<p class="banner warn">${esc(IM.error)}</p>` : ""}
      <details class="mt"><summary>¿Qué formato descargo del banco?</summary><p>El mejor es <b>Norma 43</b> (también llamado Cuaderno 43 o «formato AEB»): es estándar en la banca española, trae los importes con su signo y el saldo inicial, y no depende de columnas. Si su banco no lo ofrece, descargue el extracto en <b>Excel (.xlsx)</b> o <b>CSV</b>; la aplicación reconoce las columnas de fecha, concepto e importe (o cargo y abono) y le deja corregirlas. También sirve el <b>PDF</b> original del banco si tiene texto y columna de saldo (no uno escaneado). Los Excel antiguos (.xls binarios) no se pueden leer: ábralos y guárdelos como .xlsx.</p></details>`)}
    <div id="im-paso2"></div><div id="im-paso3"></div>
    ${card("Reglas de importación de extractos", `<div id="im-reglas">${reglasHtml()}</div>`)}`;
  bindReglas($("#im-reglas"));
  $("#im-rev").onchange = async (e) => { const A = S.cat.ajustes.extractos || {}; await ctx.saveAjuste("extractos", { ...A, revisar: e.target.checked }); };
  $("#im-cta").onchange = (e) => { IM.cuenta = e.target.value; recalcular(); renderImportar(view); };
  $("#im-f").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    await cargarRevision(f); renderImportar(view);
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
  else { const t = L.tablas[IM.tabla]; if (!IM.mapeo) return; const r = aplicarMapeo(t.filas, IM.mapeo); movs = r.movs; IM.descartadas = r.descartadas; IM.suman = r.suman;
    // saldo del banco tras el último movimiento: el del movimiento más reciente (según el orden del archivo, que puede ser descendente)
    const cs = movs.filter((m) => m.saldo != null); if (cs.length) { const desc = movs.length > 1 && movs[0].fecha > movs[movs.length - 1].fecha; const ult = desc ? cs[0] : cs[cs.length - 1];
      IM.saldoBanco = { fecha: ult.fecha, saldo: round2(ult.saldo), origen: "columna de saldo del extracto", soloHasta: ult }; } else IM.saldoBanco = null; }
  const reglas = S.cat.ajustes.extractos?.reglas || [], idx = indiceHistorial(S.E), cuenta = Object.create(null);
  movs.forEach((m) => { const k = `${m.fecha}|${m.importe}|${normTexto(m.texto)}`; cuenta[k] = (cuenta[k] || 0) + 1; m.key = `${k}|${cuenta[k]}`; m.ext = huella(IM.cuenta, m, cuenta[k]); });
  // la misma función que la importación automática, con los mismos datos: formato, saldos y orden de las filas (Q-01, Q-16)
  let b; if (L.formato === "n43") { const c = L.n43[IM.n43cta]; let corre = c.saldoIni ?? null; movs.forEach((m, i) => { m.ord = i; m.corre = corre == null ? null : (corre = round2(corre + m.importe)); }); b = { formatoKey: `n43:${c.entidad}`, saldoAntes: c.saldoIni, saldoFin: c.saldoFin }; }
  else b = { formatoKey: claveTabla(L.formato, L.tablas[IM.tabla].filas, IM.mapeo.cabecera), ...ordenaPorSaldo(movs) };
  IM.fk = movs.length ? duplicados(b, movs, IM.cuenta, S, S.cat.ajustes.extractos || {}).D.fk : "";
  for (const m of movs) {
    const p = previos.get(m.key);
    if (p) { Object.assign(m, { concepto: p.concepto, incluir: p.incluir, recordar: p.recordar, tocado: true, origen: p.origen }); continue; }
    const s = sugerirConcepto(m, reglas, idx, valido); m.concepto = s.concepto; m.origen = s.origen; m.incluir = !m.dup; m.recordar = false;
  }
  IM.movs = movs.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.fila - b.fila);
}
function pasoN43(el, view) {
  const ctas = IM.lectura.n43;
  el.innerHTML = card("2. Cuenta del fichero", `${ctas.length > 1 ? `<label class="f"><span>El fichero trae ${ctas.length} cuentas</span><select id="im-n43">${opt(ctas.map((c, i) => [i, `Cuenta ${i + 1} · ${c.movs.length} movimientos`]), String(IM.n43cta))}</select></label>` : ""}
    <p>${ctas.length > 1 ? `Cuenta ${IM.n43cta + 1} del fichero` : "Cuenta del fichero"}, del ${fdate(ctas[IM.n43cta].desde)} al ${fdate(ctas[IM.n43cta].hasta)}: ${ctas[IM.n43cta].movs.length} movimientos${ctas[IM.n43cta].saldoIni != null ? `, saldo inicial ${eur(ctas[IM.n43cta].saldoIni)}` : ""}. Se importarán en <b>${esc(IM.cuenta)}</b>.</p>`);
  $("#im-n43") && ($("#im-n43").onchange = (e) => { IM.n43cta = +e.target.value; recalcular(); renderImportar(view); });
}
function pasoColumnas(el, view, t) {
  const M = IM.mapeo, h = (t.filas[M.cabecera] || []), cols = h.map((x, j) => [j, `${String.fromCharCode(65 + (j % 26))}${j >= 26 ? Math.floor(j / 26) : ""} · ${sinNumeros(x).slice(0, 30) || "(sin título)"}`]);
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
    ${IM.suman?.length ? `<p class="hint">Al importe se le suman: ${IM.suman.map((j) => esc(sinNumeros(h[j]).slice(0, 30))).join(" y ")}.</p>` : ""}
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
  el.innerHTML = card(`3. Revisión <span class="gsub">${ms.length} movimientos · ${inc.length} seleccionados · ${dups.length} ya anotados${ms.some((m) => m.posible) ? ` · ${plu(ms.filter((m) => m.posible).length, "posible duplicado", "posibles duplicados")}` : ""}</span>`, `${cuadre}
    <p class="hint">El concepto se propone con sus reglas («regla») o con lo que usted anotó antes con un texto parecido («historial»). Los movimientos que ya están anotados en la cuenta aparecen desmarcados. Al cambiar un concepto puede marcar «Recordar» para crear una regla con las palabras clave de la descripción.</p>
    <div class="btns"><button class="mini" id="im-all">Seleccionar los nuevos</button><button class="mini" id="im-none">Quitar todos</button></div>
    <div class="tbl"><table class="im-rev"><thead><tr><th></th><th>Fecha</th><th>Descripción del banco</th><th class="num">Importe</th><th>Concepto</th><th>Estado</th></tr></thead><tbody>
    ${ms.map((m, i) => { const ok = valido(m.concepto, m.importe), k = claveTexto(m.texto);
      return `<tr class="${m.incluir ? "" : "off"}${m.incluir && !ok ? " falta" : ""}" data-i="${i}"><td><input type="checkbox" class="im-inc" ${m.incluir ? "checked" : ""} aria-label="Incluir"></td><td>${fdate(m.fecha)}${m.posible ? `<div class="im-pos">${chip("Posible duplicado", "w")}</div>` : ""}</td><td>${esc(m.texto)}</td>
        <td class="r" style="color:${sgn(m.importe)}">${seur(m.importe)}</td>
        <td><select class="im-con">${opt(opts[m.importe > 0 ? "+" : "-"], m.concepto, "— elija concepto —")}</select>${m.origen ? `<small class="im-or">${m.origen === "regla" ? "regla" : m.origen === "historial" ? "historial" : m.origen === "manual" ? "" : ""}</small>` : ""}
          ${m.tocado && k && m.concepto ? `<label class="chk im-rec"><input type="checkbox" class="im-recb" ${m.recordar ? "checked" : ""}> Recordar «${esc(k)}»</label>` : ""}</td>
        <td>${m.dup ? chip("Ya anotado", "w") + `<small>${esc(m.dup.motivo)}</small>` : m.posible ? chip("Posible duplicado", "w") + `<small>${esc(m.posible)}</small>` : chip("Nuevo", "i")}</td></tr>`; }).join("")}</tbody></table></div>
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
  const vistos = Object.create(null), largas = new Map();   // huella larga (js/extracto.js), con la misma cuenta de repeticiones que la automática
  for (const m of [...IM.movs].sort((a, b) => a.fila - b.fila)) { const k = `${m.fecha}|${m.importe}|${m.texto.slice(0, 200).toUpperCase()}`; vistos[k] = (vistos[k] || 0) + 1; largas.set(m, await huellaLarga(S.cat.cuenta.get(IM.cuenta)?.id || "", { ...m, texto: m.texto.slice(0, 200) }, vistos[k])); }
  const recs = inc.map((m) => ({ huella: largas.get(m), id: uid("m"), tipo: "registro", titulo: m.texto.slice(0, 120), fecha: m.fecha, hora: "", cuenta: IM.cuenta, concepto: m.concepto, importe: round2(Math.abs(m.importe)), notas: "", fv: "", ext: m.ext, textoBanco: m.texto.slice(0, 200), fechaBanco: m.fecha, importeBanco: m.importe, formatoBanco: IM.fk, ...(m.corre != null && Math.abs(m.corre) <= 1e9 ? { saldoBanco: m.corre } : {}), origen: "extracto", anulado: false }));
  // reglas nuevas y columnas recordadas (en el mismo guardado)
  const A = S.cat.ajustes.extractos || { reglas: [], mapeos: {} }, reglas = [...(A.reglas || [])];
  for (const m of inc.filter((x) => x.recordar && x.tocado)) { const k = claveTexto(m.texto); if (!k) continue; const r = reglas.find((x) => normTexto(x.texto) === k);
    if (r) r.concepto = m.concepto; else reglas.push({ texto: k, concepto: m.concepto }); }
  const mapeos = { ...(A.mapeos || {}) };
  if (IM.lectura.formato !== "n43" && IM.mapeo) mapeos[IM.cuenta] = { ...IM.mapeo, firma: firma(IM.lectura.tablas[IM.tabla].filas, IM.mapeo.cabecera) };
  const old = S.recs.find((r) => r.id === "aj-extractos");
  recs.push({ id: "aj-extractos", tipo: "ajuste", clave: "extractos", ...A, reglas, mapeos, anulado: false, ...(old?.creado ? { creado: old.creado } : {}) });
  // lo anotado a mano que el extracto reconoce queda ligado a ese movimiento, como en la importación automática: no puede ser otro
  for (const m of IM.movs) if (m.dup && !m.incluir && (m.dup.x.origen !== "extracto" || m.dup.x.contra)) { const r = S.recs.find((y) => y.id === m.dup.id && !y.anulado); if (r) recs.push({ ...r, ligado: "l-revision", fechaBanco: m.fecha, textoBanco: m.texto.slice(0, 200), importeBanco: m.importe, formatoBanco: IM.fk, huella: largas.get(m), ...(m.corre != null && Math.abs(m.corre) <= 1e9 ? { saldoBanco: m.corre } : {}) }); }
  const n = inc.length, cta = IM.cuenta;
  // La revisión del extracto solo se borra cuando lo importado ya está guardado (si el guardado falla, no se pierde)
  try { await ctx.save(recs, { log: false }); } catch { return; }
  Object.assign(IM, { archivo: null, lectura: null, movs: null, mapeo: null, error: "" });
  logEvent("actividad", { accion: "Importación de extracto", tipo: "registro", desc: `${n} movimientos en ${cta}` });
  location.hash = "#/movimientos/registro";
  toast(`${n} movimiento${n === 1 ? "" : "s"} importado${n === 1 ? "" : "s"} en ${cta}`);
}
// Reglas «importe → destino»: el destino es otra cuenta («c:nombre») o un concepto de salida («k:nombre»), siempre de los del usuario
const destinos = (origen, sel = "", ph = "— elija el destino —") => `<option value="">${ph}</option><optgroup label="Sus cuentas (traspaso)">${opt(S.cat.cuentas.filter((c) => c.estado !== "Baja" && c.nombre !== origen).map((c) => [`c:${c.nombre}`, c.nombre]), sel)}</optgroup><optgroup label="Conceptos (cuenta no registrada: solo la salida)">${opt(conceptosDe(-1).filter((c) => !Object.values(PEND).includes(c.nombre)).map((c) => [`k:${c.nombre}`, c.nombre]), sel)}</optgroup>`;
const deDestino = (v) => ({ cuenta: v.startsWith("c:") ? v.slice(2) : "", concepto: v.startsWith("k:") ? v.slice(2) : "" });
// Avisa antes de sustituir la regla que ya haya con esa cuenta e importe; dice a cuántos pendientes se ha aplicado
export async function crearRegla(r, ademas = "") {
  const ya = reglaPara(r.origen, r.importe, r.id); if (ya && !confirm(`Ya hay una regla para las transferencias de ${eur(ya.importe)} desde ${ya.origen} (→ ${ya.cuenta || ya.concepto}). ¿Sustituirla?`)) return null;
  const x = await guardarRegla(r, ademas); toast(`Regla guardada${x.n ? `: ${plu(x.n, "pendiente resuelto", "pendientes resueltos")}` : ""}${x.quedan ? `. ${plu(x.quedan, "sigue pendiente", "siguen pendientes")} (antes del ${fdate(x.regla.desde)}, del alta de la cuenta de destino, o con un movimiento parecido en ella)` : ""}`); return x;
}
export function siempreQue(r) { return `<label class="f siempre"><span>Siempre que sean <span class="amt">${eur(r.importe)}</span> desde ${esc(r.cuenta)} →</span><select id="siempre">${destinos(r.cuenta)}</select><small>Crea una regla para las transferencias que salen de esta cuenta por ese importe exacto, sea el día que sea, y resuelve esta. Se cambia o se quita en Movimientos › Importar.</small></label>`; }
export function importesHtml() {
  const R = reglasImporte(), pend = pendientesPorImporte(), cs = S.cat.cuentas.filter((c) => c.estado !== "Baja").map((c) => c.nombre), v = (x) => (x == null ? "" : String(x).replace(".", ","));
  const fila = (r) => `<tr data-ri="${esc(r.id || "")}"><td data-l="Desde la cuenta"><select class="ri-o" aria-label="Cuenta de origen">${opt(r.origen && !cs.includes(r.origen) ? [r.origen, ...cs] : cs, r.origen, "— cuenta —")}</select></td><td data-l="Importe exacto"><input class="ri-i amt" inputmode="decimal" size="9" value="${esc(v(r.importe))}" placeholder="0,00" aria-label="Importe exacto"></td>
    <td data-l="Destino"><select class="ri-d" aria-label="Destino">${destinos(r.origen, r.cuenta ? `c:${r.cuenta}` : r.concepto ? `k:${r.concepto}` : "")}</select></td><td data-l="Se aplica desde"><input class="ri-f" type="date" value="${esc(r.desde || "")}" aria-label="Se aplica desde"></td>
    <td><label class="chk"><input type="checkbox" class="ri-a" ${r.anteriores ? "checked" : ""}> Aplicar también a movimientos anteriores</label></td><td><button class="mini" data-riok>${r.id ? "Guardar" : "Añadir"}</button>${r.id ? ` <button class="mini danger" data-ridel>Quitar</button>` : ""}</td></tr>`;
  return `<h3>Transferencias por importe</h3><p class="hint">El banco no siempre dice a dónde va una transferencia. Aquí puede indicarlo por su importe exacto: a otra de sus cuentas (se anotan las dos mitades del traspaso) o a un concepto. No se usa con cajeros, bizum, recibos ni compras del mismo importe. Si llega el extracto de la otra cuenta, manda el extracto.</p>
    ${pend.length ? `<div class="tbl" id="ri-pend"><table><thead><tr><th>Transferencias pendientes</th><th class="num">Importe</th><th>Siempre que sean de ese importe →</th></tr></thead><tbody>${pend.slice(0, 30).map((g) => `<tr><td>${plu(g.n, "transferencia", "transferencias")} desde ${esc(g.origen)}<small>${g.n === 1 ? esc(fdate(g.desde)) : `Del ${esc(fdate(g.desde))} al ${esc(fdate(g.hasta))}`}</small></td><td class="r">${eur(g.importe)}</td><td><select data-rp="${esc(JSON.stringify({ origen: g.origen, importe: g.importe }))}" aria-label="Destino">${destinos(g.origen)}</select></td></tr>`).join("")}</tbody></table></div>` : ""}
    <div class="tbl"><table id="ri-tabla"><tbody>${R.map(fila).join("")}${fila({ origen: "" })}</tbody></table></div>
    <p class="hint">«Se aplica desde»: si lo deja vacío, el día siguiente a la última transferencia de ese importe ya anotada hacia otro destino o, si no hay ninguna, 31 días antes de hoy. Lo ya clasificado no se cambia.</p>`;
}
function bindImportes(el) {
  const una = async (fn) => { try { await fn(); } catch (e) { if (!e?.avisado) toast(e?.message || String(e)); } };
  const importe = (t) => num(String(t).replace(/€|EUR/gi, "")) ?? NaN;   // la misma lectura que en «Anotar»: «1.234» son mil doscientos treinta y cuatro (Q-04)
  el.querySelectorAll("[data-ri]").forEach((tr) => { const q = (s) => tr.querySelector(s), id = tr.dataset.ri;
    q(".ri-o").onchange = () => { const s = q(".ri-d").value; q(".ri-d").innerHTML = destinos(q(".ri-o").value, s); };
    // con otro destino, la fecha de inicio se vuelve a calcular (la vacía se calcula al guardar)
    q(".ri-d").onchange = () => { const r = { origen: q(".ri-o").value, importe: importe(q(".ri-i").value), ...deDestino(q(".ri-d").value) }; if (r.origen && r.importe > 0 && (r.cuenta || r.concepto)) q(".ri-f").value = desdePorDefecto(r); };
    q("[data-riok]").onclick = () => una(async () => { const old = reglasImporte().find((x) => x.id === id); await crearRegla({ ...(old ? { id: old.id, creada: old.creada } : {}), origen: q(".ri-o").value, importe: importe(q(".ri-i").value), ...deDestino(q(".ri-d").value), desde: q(".ri-f").value, anteriores: q(".ri-a").checked }); });
    if (q("[data-ridel]")) q("[data-ridel]").onclick = () => una(async () => { await quitarRegla(id); toast("Regla quitada: lo ya anotado no cambia"); }); });
  el.querySelectorAll("[data-rp]").forEach((s) => (s.onchange = () => una(async () => { if (s.value && !(await crearRegla({ ...JSON.parse(s.dataset.rp), ...deDestino(s.value) }))) s.value = ""; })));
}
// Gestión de reglas (al pie de Movimientos › Importar; antes en Ajustes › General): lista con borrado
export function reglasHtml() { return `${reglasTexto()}<div id="im-importes">${importesHtml()}</div>`; }
function reglasTexto() {
  const R = S.cat.ajustes.extractos?.reglas || [];
  return R.length ? `<div class="tbl"><table><thead><tr><th>Si la descripción contiene (editable)</th><th>Concepto</th><th></th></tr></thead><tbody>${R.map((r, i) => `<tr><td><input class="rg-t" data-i="${i}" value="${esc(r.texto)}" aria-label="Texto de la regla"></td><td>${esc(r.concepto)}${valido(r.concepto, 1) || valido(r.concepto, -1) ? "" : " " + chip("Concepto no válido", "w")}</td><td><button class="mini danger" data-rdel="${i}">Quitar</button></td></tr>`).join("")}</tbody></table></div>`
    : `<p class="hint">Aún no hay reglas por descripción. Se crean con «Revisar antes de importar» activado: al elegir el concepto de un movimiento, marque «Recordar».</p>`;
}
export function bindReglas(el) {
  bindImportes(el);
  el.querySelectorAll(".rg-t").forEach((inp) => (inp.onchange = async () => { const A = S.cat.ajustes.extractos, t = normTexto(inp.value); if (!t) { toast("El texto no puede quedar vacío"); return; }
    await ctx.saveAjuste("extractos", { ...A, reglas: (A.reglas || []).map((r, i) => (i === +inp.dataset.i ? { ...r, texto: t } : r)) }); toast("Regla actualizada"); }));
  el.querySelectorAll("[data-rdel]").forEach((b) => (b.onclick = async () => { const A = S.cat.ajustes.extractos; const reglas = (A.reglas || []).filter((_, i) => i !== +b.dataset.rdel); await ctx.saveAjuste("extractos", { ...A, reglas }); toast("Regla eliminada"); }));
}
