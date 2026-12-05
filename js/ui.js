// Componentes de interfaz reutilizables: tarjetas, indicadores, tablas ordenables, ventanas de edición y campos.
import { $, $$, esc, eur, seur, pct, fdate } from "./util.js";
export const OK = "#0A7F55", RED = "#B42318";
export const sgn = (v) => (v > 0.004 ? OK : v < -0.004 ? RED : "");
export const card = (t, body, cls = "", extra = "") => `<section class="card ${cls}">${t ? `<div class="ch"><h2>${t}</h2>${extra}</div>` : ""}${body}</section>`;
export const kpi = (label, value, sub = "", color = "", accent = "") => `<div class="kpi" ${accent ? `style="border-top-color:${accent}"` : ""}><span>${label}</span><b style="${color ? "color:" + color + ";" : ""}${String(value).length > 16 ? "font-size:14px;" : ""}">${value}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
export const chip = (txt, kind = "") => `<span class="chip ${kind}">${esc(txt)}</span>`;
export const estadoChip = (e) => chip(e || "—", { Activa: "i", Activo: "i", "En cartera": "i", OK: "i", Suspendida: "w", Suspendido: "w", Baja: "g", Inactivo: "g", Cerrada: "n" }[e] || "n");
export const avisoChip = (a) => (a === "OK" ? chip("OK", "i") : chip(a, "w"));
export function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 2800); }
export const opt = (arr, sel, ph) => (ph != null ? `<option value="">${esc(ph)}</option>` : "") + arr.map((v) => { const [val, lab] = Array.isArray(v) ? v : [v, v]; return `<option value="${esc(val)}" ${String(val) === String(sel ?? "") ? "selected" : ""}>${esc(lab)}</option>`; }).join("");
// Para grupos de botones de opción: un <label> dentro de otro hace que el clic marque siempre la primera opción
export const fieldDiv = (label, input, hint = "", cls = "") => `<div class="f ${cls}"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</div>`;
export const field = (label, input, hint = "", cls = "") => `<label class="f ${cls}"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
export const inText = (n, v, a = "") => `<input name="${n}" value="${esc(v ?? "")}" ${a}>`;
export const inNum = (n, v, a = "") => `<input name="${n}" inputmode="decimal" autocomplete="off" value="${v != null && v !== "" ? String(v).replace(".", ",") : ""}" ${a}>`;
export const inDate = (n, v, a = "") => `<input type="date" name="${n}" value="${esc(v || "")}" ${a}>`;
export const inSel = (n, arr, v, ph, a = "") => `<select name="${n}" ${a}>${opt(arr, v, ph)}</select>`;
export const inArea = (n, v, a = "") => `<textarea name="${n}" rows="3" ${a}>${esc(v ?? "")}</textarea>`;
export const F = { eur, seur, pct, fdate, int: (v) => (v == null ? "—" : Math.round(v).toLocaleString("es-ES")), txt: (v) => esc(v ?? "") };

// ------------------------------------------------------------------ tabla ordenable con buscador y totales
export function mountTable(el, { cols, rows, onRow, search = false, sort = null, foot = null, empty = "Sin datos.", rowClass = null, pageSize = 0, group = null, state = null }) {
  // group: { key: (r) => clave, label: (clave, filas) => html, order: (a, b) => número, sums: { k: (filas) => html }, collapsed: false }
  // «state» permite conservar búsqueda, orden, página y grupos plegados aunque la vista se vuelva a dibujar
  const st = state || {}; const ini = { q: "", k: sort?.k ?? null, d: sort?.d ?? 1, page: 0, closed: new Set(), allClosed: !!group?.collapsed };
  for (const [k, v] of Object.entries(ini)) if (!(k in st)) st[k] = v;
  const val = (c, r) => (c.s ? c.s(r) : r[c.k]);
  const rowHtml = (r) => `<tr data-i="${rows.indexOf(r)}" class="${onRow ? "item" : ""} ${rowClass ? rowClass(r) : ""}">${cols.map((c) => `<td class="${c.a || ""}">${c.f ? c.f(r[c.k], r) : esc(r[c.k] ?? "")}</td>`).join("")}</tr>`;
  function draw() {
    let xs = rows;
    if (st.q) { const q = st.q.toLowerCase(); xs = xs.filter((r) => cols.some((c) => String(val(c, r) ?? "").toLowerCase().includes(q))); }
    if (st.k != null) { const c = cols.find((x) => x.k === st.k); xs = [...xs].sort((a, b) => { const p = val(c, a), q = val(c, b); if (p == null || p === "") return 1; if (q == null || q === "") return -1; return (typeof p === "number" && typeof q === "number" ? p - q : String(p).localeCompare(String(q), "es")) * st.d; }); }
    const total = xs.length; let body;
    if (group) {
      const m = new Map(); xs.forEach((r) => { const k = group.key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
      const keys = [...m.keys()].sort(group.order || ((a, b) => String(a).localeCompare(String(b), "es")));
      body = keys.map((k) => { const rs = m.get(k), closed = st.allClosed ? !st.closed.has(k) : st.closed.has(k);
        return `<tr class="grp ${closed ? "closed" : ""}" data-g="${esc(k)}">${cols.map((c, j) => `<td class="${c.a || ""}">${j === 0 ? `<span class="tw">${closed ? "▸" : "▾"}</span> ${group.label(k, rs)}` : group.sums?.[c.k] ? group.sums[c.k](rs) : ""}</td>`).join("")}</tr>${closed ? "" : rs.map(rowHtml).join("")}`; }).join("");
    } else { if (pageSize) xs = xs.slice(st.page * pageSize, (st.page + 1) * pageSize); body = xs.map(rowHtml).join(""); }
    el.innerHTML = `${search || group ? `<div class="tsearch">${search ? `<input type="search" placeholder="Buscar…" value="${esc(st.q)}">` : ""}<span>${total} elemento${total === 1 ? "" : "s"}</span>${group ? `<button class="mini" data-x="open">Desplegar todo</button><button class="mini" data-x="close">Plegar todo</button>` : ""}</div>` : ""}
      <div class="tbl"><table><thead><tr>${cols.map((c) => `<th data-k="${c.k}" class="${c.a || ""} ${c.nos ? "" : "srt"}" ${c.w ? `style="min-width:${c.w}px"` : ""}>${c.t}${st.k === c.k ? (st.d > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>
      <tbody>${total ? body : `<tr><td colspan="${cols.length}" class="hint">${empty}</td></tr>`}</tbody>
      ${foot ? `<tfoot><tr>${cols.map((c, j) => `<td class="${c.a || ""}">${foot(c, j, xs) ?? ""}</td>`).join("")}</tr></tfoot>` : ""}</table></div>
      ${!group && pageSize && total > pageSize ? `<div class="pager"><button data-p="-1" ${st.page ? "" : "disabled"}>‹ Anterior</button><span>${st.page + 1} / ${Math.ceil(total / pageSize)}</span><button data-p="1" ${(st.page + 1) * pageSize < total ? "" : "disabled"}>Siguiente ›</button></div>` : ""}`;
    const inp = $("input[type=search]", el); if (inp) inp.oninput = (e) => { st.q = e.target.value; st.page = 0; const pos = e.target.selectionStart; draw(); const n = $("input[type=search]", el); n.focus(); n.setSelectionRange(pos, pos); };
    $$("th.srt", el).forEach((th) => (th.onclick = () => { const k = th.dataset.k; if (st.k === k) st.d = -st.d; else { st.k = k; st.d = 1; } draw(); }));
    const propio = (e) => e.target.closest("input, button, a, label");   // casillas y botones dentro de la fila no la abren
    if (onRow) $$("tbody tr.item", el).forEach((tr) => (tr.onclick = (e) => { if (!propio(e)) onRow(rows[+tr.dataset.i]); }));
    $$("tr.grp", el).forEach((tr) => (tr.onclick = (e) => { if (propio(e)) return; const k = tr.dataset.g; st.closed.has(k) ? st.closed.delete(k) : st.closed.add(k); draw(); }));
    $$("button[data-x]", el).forEach((b) => (b.onclick = () => { st.closed.clear(); st.allClosed = b.dataset.x === "close"; draw(); }));
    $$(".pager button", el).forEach((b) => (b.onclick = () => { st.page += +b.dataset.p; draw(); }));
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
export function formData(form) { const o = {}; for (const el of form.elements) if (el.name) o[el.name] = el.type === "checkbox" ? el.checked : el.value.trim(); return o; }
export const yearOpts = (years, y) => opt([...new Set([...years, new Date().getFullYear(), y])].sort((a, b) => b - a).map((v) => [v, v]), y);
export const MES3 = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
export const bar = (v, max, color = "#1BEB83") => `<div class="mbar"><i style="width:${max > 0 ? Math.max(0, Math.min(100, (Math.abs(v) / max) * 100)) : 0}%;background:${v < 0 ? "#F87171" : color}"></i></div>`;
export const subtabs = (base, items, cur) => `<div class="tabs">${items.map(([k, t]) => `<a href="#/${base}/${k}" class="${k === cur ? "on" : ""}">${t}</a>`).join("")}</div>`;
