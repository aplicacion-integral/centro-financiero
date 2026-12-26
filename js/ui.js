// Componentes de interfaz reutilizables: tarjetas, indicadores, tablas ordenables, ventanas de edición y campos.
import { $, $$, esc, eur, seur, pct, fdate, importeBuscado, importePlano } from "./util.js";
export const OK = "#003C32", RED = "#B42318";   // rojo de texto con contraste AA sobre blanco (el #D92D20 de marca queda para gráficos y bordes)
export const sgn = (v) => (v > 0.004 ? OK : v < -0.004 ? RED : "");
export const card = (t, body, cls = "", extra = "") => `<section class="card ${cls}">${t ? `<div class="ch"><h2>${t}</h2>${extra}</div>` : ""}${body}</section>`;
export const kpi = (label, value, sub = "", color = "", accent = "") => `<div class="kpi" ${accent ? `style="--acc:${accent}"` : ""}><span>${label}</span><b style="${color ? "color:" + color + ";" : ""}${String(value).length > 16 ? "font-size:14px;" : ""}">${value}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
export const chip = (txt, kind = "") => `<span class="chip ${kind}">${esc(txt)}</span>`;
export const estadoChip = (e) => chip(e || "—", { Activa: "i", Activo: "i", "En cartera": "i", OK: "i", Suspendida: "w", Suspendido: "w", Baja: "g", Inactivo: "g", Cerrada: "n" }[e] || "n");
export const avisoChip = (a) => (a === "OK" ? chip("OK", "i") : chip(a, "w"));
// Los avisos de error se distinguen (franja roja) y duran algo más para que dé tiempo a leerlos
const MAL = /^(No se ha podido|No se ha enviado|Se ha producido un error|Error|Inicio de sesión:)/;
export function toast(msg) { const t = $("#toast"), mal = MAL.test(String(msg)); t.textContent = msg; t.classList.remove("accion"); t.classList.toggle("mal", mal); t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), mal ? 5000 : 2800); }
// Aviso con un botón («Aplicado a 3 iguales · Deshacer»)
export function toastAccion(msg, boton, fn) { toast(msg); const t = $("#toast"), b = document.createElement("button"); b.type = "button"; b.className = "mini"; b.textContent = boton; b.onclick = () => { t.classList.remove("on", "accion"); fn(); };
  t.append(b); t.classList.add("accion"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on", "accion"), 9000); }
export const opt = (arr, sel, ph) => (ph != null ? `<option value="">${esc(ph)}</option>` : "") + arr.map((v) => { const [val, lab] = Array.isArray(v) ? v : [v, v]; return `<option value="${esc(val)}" ${String(val) === String(sel ?? "") ? "selected" : ""}>${esc(lab)}</option>`; }).join("");
// Para grupos de botones de opción: un <label> dentro de otro hace que el clic marque siempre la primera opción
export const fieldDiv = (label, input, hint = "", cls = "") => `<div class="f ${cls}"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</div>`;
export const field = (label, input, hint = "", cls = "") => `<label class="f ${cls}"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
export const F = { eur, seur, pct, fdate, int: (v) => (v == null ? "—" : Math.round(v).toLocaleString("es-ES")), txt: (v) => esc(v ?? "") };

// ------------------------------------------------------------------ tabla ordenable con buscador y totales
export function mountTable(el, { cols, rows, onRow, search = false, sort = null, foot = null, empty = "Sin datos.", rowClass = null, pageSize = 0, group = null, state = null }) {
  // group: { key: (r) => clave, label: (clave, filas) => html, order: (a, b) => número, sums: { k: (filas) => html }, collapsed: false }
  // «state» permite conservar búsqueda, orden, página y grupos plegados aunque la vista se vuelva a dibujar
  // Con muchos datos, la vista agrupada se dibuja por tramos (los primeros grupos hasta GLIM filas, «Mostrar más» añade otro tramo)
  const GLIM = 1500;
  const st = state || {}; const ini = { q: "", k: sort?.k ?? null, d: sort?.d ?? 1, page: 0, closed: new Set(), allClosed: !!group?.collapsed, glim: GLIM };
  for (const [k, v] of Object.entries(ini)) if (!(k in st)) st[k] = v;
  const val = (c, r) => (c.s ? c.s(r) : r[c.k]);
  const pos = new Map(rows.map((r, i) => [r, i]));   // posición de cada fila (indexOf era cuadrático con miles de filas)
  const rowHtml = (r) => `<tr data-i="${pos.get(r)}" ${onRow ? 'tabindex="0"' : ""} class="${onRow ? "item" : ""} ${rowClass ? rowClass(r) : ""}">${cols.map((c) => `<td class="${c.a || ""}">${c.f ? c.f(r[c.k], r) : esc(r[c.k] ?? "")}</td>`).join("")}</tr>`;
  function draw() {
    let xs = rows;
    if (st.q) { const q = st.q.toLowerCase(), qn = importeBuscado(q.trim()); xs = xs.filter((r) => cols.some((c) => { const v = val(c, r); return String(v ?? "").toLowerCase().includes(q) || (qn != null && typeof v === "number" && importePlano(v).includes(qn)); })); }
    if (st.k != null) { const c = cols.find((x) => x.k === st.k); xs = [...xs].sort((a, b) => { const p = val(c, a), q = val(c, b); if (p == null || p === "") return 1; if (q == null || q === "") return -1; return (typeof p === "number" && typeof q === "number" ? p - q : String(p).localeCompare(String(q), "es")) * st.d; }); }
    const total = xs.length; let body;
    if (group) {
      const m = new Map(); xs.forEach((r) => { const k = group.key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
      const keys = [...m.keys()].sort(group.order || ((a, b) => String(a).localeCompare(String(b), "es")));
      let acum = 0, corte = keys.length;
      for (let i = 0; i < keys.length; i++) { const k = keys[i], closed = st.allClosed ? !st.closed.has(k) : st.closed.has(k); acum += closed ? 1 : m.get(k).length + 1; if (acum > st.glim) { corte = Math.max(1, i); break; } }
      var restantes = keys.slice(corte).reduce((s, k) => s + m.get(k).length, 0);
      body = keys.slice(0, corte).map((k) => { const rs = m.get(k), closed = st.allClosed ? !st.closed.has(k) : st.closed.has(k);
        return `<tr class="grp ${closed ? "closed" : ""}" data-g="${esc(k)}">${cols.map((c, j) => `<td class="${c.a || ""}">${j === 0 ? `<span class="tw">${closed ? "▸" : "▾"}</span> ${group.label(k, rs)}` : group.sums?.[c.k] ? group.sums[c.k](rs) : ""}</td>`).join("")}</tr>${closed ? "" : rs.map(rowHtml).join("")}`; }).join("");
    } else { if (pageSize) xs = xs.slice(st.page * pageSize, (st.page + 1) * pageSize); body = xs.map(rowHtml).join(""); }
    el.innerHTML = `${search || group ? `<div class="tsearch">${search ? `<input type="search" placeholder="Buscar…" aria-label="Buscar en la tabla" value="${esc(st.q)}">` : ""}<span>${total} elemento${total === 1 ? "" : "s"}</span>${group ? `<button class="mini" data-x="open">Desplegar todo</button><button class="mini" data-x="close">Plegar todo</button>` : ""}</div>` : ""}
      <div class="tbl"><table><thead><tr>${cols.map((c) => `<th data-k="${c.k}" class="${c.a || ""} ${c.nos ? "" : "srt"}" ${c.w ? `style="min-width:${c.w}px"` : ""} ${c.nos ? "" : `aria-sort="${st.k === c.k ? (st.d > 0 ? "ascending" : "descending") : "none"}"`}>${c.nos ? c.t : `<button type="button" class="th-b">${c.t}${st.k === c.k ? (st.d > 0 ? " ▲" : " ▼") : ""}</button>`}</th>`).join("")}</tr></thead>
      <tbody>${total ? body : `<tr><td colspan="${cols.length}" class="hint vacio">${empty}</td></tr>`}</tbody>
      ${foot ? `<tfoot><tr>${cols.map((c, j) => `<td class="${c.a || ""}">${foot(c, j, xs) ?? ""}</td>`).join("")}</tr></tfoot>` : ""}</table></div>
      ${group && restantes ? `<div class="btns center"><button class="mini" data-gmas="1">Mostrar más (${restantes.toLocaleString("es-ES")} filas restantes)</button></div>` : ""}
      ${!group && pageSize && total > pageSize ? `<div class="pager"><button data-p="-1" ${st.page ? "" : "disabled"}>‹ Anterior</button><span>${st.page + 1} / ${Math.ceil(total / pageSize)}</span><button data-p="1" ${(st.page + 1) * pageSize < total ? "" : "disabled"}>Siguiente ›</button></div>` : ""}`;
    const inp = $("input[type=search]", el); if (inp) inp.oninput = (e) => { st.q = e.target.value; st.page = 0; st.glim = GLIM; const pos = e.target.selectionStart; draw(); const n = $("input[type=search]", el); n.focus(); n.setSelectionRange(pos, pos); };
    $$("th.srt", el).forEach((th) => (th.onclick = () => { const k = th.dataset.k; if (st.k === k) st.d = -st.d; else { st.k = k; st.d = 1; } draw(); }));
    const propio = (e) => e.target.closest("input, button, a, label");   // casillas y botones dentro de la fila no la abren
    if (onRow) $$("tbody tr.item", el).forEach((tr) => (tr.onclick = (e) => { if (!propio(e)) onRow(rows[+tr.dataset.i]); }));
    $$("tr.grp", el).forEach((tr) => (tr.onclick = (e) => { if (propio(e)) return; const k = tr.dataset.g; st.closed.has(k) ? st.closed.delete(k) : st.closed.add(k); draw(); }));
    $$("button[data-x]", el).forEach((b) => (b.onclick = () => { st.closed.clear(); st.allClosed = b.dataset.x === "close"; draw(); }));
    $$(".pager button", el).forEach((b) => (b.onclick = () => { st.page += +b.dataset.p; draw(); }));
    $$("button[data-gmas]", el).forEach((b) => (b.onclick = () => { st.glim += GLIM; draw(); }));
  }
  draw(); return { redraw: draw };
}
// ------------------------------------------------------------------ ventana de edición
export function modal(title, body, { onMount, wide = false, small = false } = {}) {
  let d = $("#modal"); if (!d) { d = document.createElement("dialog"); d.id = "modal"; document.body.appendChild(d); }
  d.className = wide ? "wide" : small ? "small" : ""; d.innerHTML = `<div class="mh"><h2>${title}</h2><button class="x" aria-label="Cerrar">✕</button></div><div class="mb">${body}</div>`;
  $(".x", d).onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); };
  d.onclose = () => window.dispatchEvent(new Event("modalcerrado"));
  if (!d.open) d.showModal(); d.scrollTop = 0; onMount && onMount(d); return d;
}
export const closeModal = () => $("#modal")?.close();
export const yearOpts = (years, y) => opt([...new Set([...years, new Date().getFullYear(), y])].sort((a, b) => b - a).map((v) => [v, v]), y);
export const MES3 = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
export const bar = (v, max, color = "#73948E") => `<div class="mbar"><i style="width:${max > 0 ? Math.max(0, Math.min(100, (Math.abs(v) / max) * 100)) : 0}%;background:${v < 0 ? "#D92D20" : color}"></i></div>`;
export const subtabs = (base, items, cur) => `<div class="tabs">${items.map(([k, t]) => `<a href="#/${base}/${k}" class="${k === cur ? "on" : ""}">${t}</a>`).join("")}</div>`;
// ------------------------------------------------------------------ navegación 2.27: entrada › pestaña
// app.js fija la entrada activa antes de pintar (fijarEntrada). Cada pantalla pinta su cabecera con cabecera(título, botones):
// · dentro de una entrada, el h1 es el nombre de la entrada (el mismo que en la barra lateral, la inferior y el menú) y debajo va
//   el carril de pestañas de esa entrada; la pestaña activa es el nombre de la pantalla;
// · en una pestaña que reúne varias pantallas (p. ej., Planificar › Próximos pagos), app.js pinta la cabecera de la entrada y
//   marca la entrada como «seccion»: cada pantalla reunida pinta entonces su título como h2 de su sección;
// · sin entrada (no ocurre en la navegación normal) se mantiene la cabecera de siempre.
// Testigo de navegación (2.29.0, Q-01): una vista con trabajo asíncrono (INE, almacenamiento, sincronización) lo captura al empezar
// y lo comprueba antes de volver a pintar; si el usuario ya está en otra pantalla, no se pinta (los datos quedan en la caché y se verán
// al volver). app.js fija la pantalla en cada render().
let PANT = null, NAV = 0;
export const fijarPantalla = (p) => { if (p !== PANT) NAV++; PANT = p; };
export const testigo = () => { const n = NAV; return () => NAV === n; };
let ENT = null;
export const fijarEntrada = (e) => { ENT = e || null; };
export const entradaActual = () => ENT;
export const pestanas = () => (ENT && ENT.tabs?.length > 1 ? `<div class="tabs" role="navigation" aria-label="Pestañas de ${esc(ENT.titulo)}">${ENT.tabs.map(([k, t]) => `<a href="#/${ENT.k}/${k}" data-tab="${k}" class="${k === ENT.tab ? "on" : ""}"${k === ENT.tab ? ' aria-current="page"' : ""}>${esc(t)}</a>`).join("")}</div>` : "");
// Maquetación 2.27.0: el h1 va solo, debajo el carril de pestañas y, después, las herramientas de la pestaña (año, Informe PDF,
// Seleccionar…), que son de la pestaña y no de la entrada. En escritorio esas herramientas se colocan a la derecha del carril.
export const cabEntrada = (extra = "", cls = "") => (ENT && !ENT.seccion ? `<div class="pagehead ent-h"><h1>${esc(ENT.titulo)}</h1></div>${pestanas()}${extra ? `<div class="pagehead ent-tools ${cls}">${extra}</div>` : ""}` : "");
export function cabecera(titulo, extra = "", cls = "") {
  if (ENT?.seccion) return `<div class="pagehead pagesec ${cls}"><h2>${titulo}</h2>${extra}</div>`;
  if (ENT) return cabEntrada(extra, cls);
  return `<div class="pagehead ${cls}"><h1>${titulo}</h1>${extra}</div>`;
}
