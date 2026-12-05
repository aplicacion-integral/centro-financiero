// Gráficos SVG propios: se dibujan al ancho real del contenedor (sin deformar el texto), con información
// al pasar el ratón o tocar. Las mismas funciones generan SVG estático para los informes PDF.
export const PIE = ["#00003C", "#0071FF", "#1BEB83", "#003C32", "#7AA7FF", "#9AA3AF", "#5EEAD4", "#F59E0B", "#C9D1DA"];
const C = { grid: "#E3E8EC", axis: "#9AA3AF", text: "#5B6472" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const nf = (v, d = 2) => v.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const fmtMoney = (v) => (v == null ? "—" : nf(v) + " €");
const fmtK = (v, money) => { const a = Math.abs(v); const s = a >= 1e6 ? nf(a / 1e6, 1) + " M" : a >= 1000 ? nf(a / 1000, a >= 10000 ? 0 : 1) + " k" : nf(a, 0); return (v < 0 ? "−" : "") + s + (money ? " €" : ""); };
const colorOf = (s, v = 1) => (typeof s.color === "function" ? s.color(v) : s.color);
let seq = 0;
// ------------------------------------------------------------------ API: devuelven un marcador que se dibuja al insertarse
export function combo(spec) {
  const id = "ch" + ++seq; SPECS.set(id, { t: "combo", spec });
  const legend = [...(spec.bars || []), ...(spec.lines || [])].map((s) => `<span class="lg"><i style="background:${colorOf(s)}"></i>${esc(s.name)}</span>`).join("");
  return `<div class="chart" data-c="${id}"><div class="legend">${legend}</div><div class="cbody" style="height:${spec.height || 230}px"></div><div class="tip"></div></div>`;
}
export function donut(items, opts = {}) {
  let xs = items.filter((i) => i.v > 0.004).sort((a, b) => b.v - a.v);
  if (xs.length > 8) { const rest = xs.slice(7).reduce((s, i) => s + i.v, 0); xs = [...xs.slice(0, 7), { k: "Resto", v: rest }]; }
  const tot = xs.reduce((s, i) => s + i.v, 0); if (!tot) return `<p class="hint">Sin datos en el periodo.</p>`;
  xs = xs.map((x, i) => ({ ...x, color: x.color || PIE[i % PIE.length], p: x.v / tot }));
  const id = "ch" + ++seq; SPECS.set(id, { t: "donut", xs, tot, opts });
  const money = opts.money !== false;
  const leg = xs.map((it, i) => `<li data-i="${i}"><i style="background:${it.color}"></i><span>${esc(it.k)}</span><b>${nf(it.p * 100, 1)} %</b><small>${money ? fmtMoney(it.v) : nf(it.v, 0)}</small></li>`).join("");
  return `<div class="donut chart" data-c="${id}"><div class="dsvg">${donutSvg(xs, tot, opts, -1)}</div><ul>${leg}</ul><div class="tip"></div></div>`;
}
const SPECS = new Map();
// ------------------------------------------------------------------ dibujo de barras + líneas
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw || 1)); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
export function comboSvg(spec, W) {
  const H = spec.height || 230, money = spec.money !== false, L = W < 420 ? 44 : 56, R = 12, T = 12, B = 26;
  const { labels, bars = [], lines = [] } = spec;
  const vals = [...bars, ...lines].flatMap((s) => s.values.filter((v) => v != null && isFinite(v)));
  let mn = Math.min(0, ...vals), mx = Math.max(0, ...vals); if (mx === mn) mx = mn + 1;
  const step = niceStep((mx - mn) / (H < 200 ? 3 : 4)); mn = Math.floor(mn / step) * step; mx = Math.ceil(mx / step) * step;
  const y = (v) => T + (H - T - B) * (1 - (v - mn) / (mx - mn)); const n = labels.length, cw = (W - L - R) / Math.max(1, n); const x = (i) => L + cw * (i + 0.5);
  let g = "";
  for (let v = mn; v <= mx + step / 1e6; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${Math.abs(v) < step / 1e6 ? C.axis : C.grid}"/><text x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end" font-size="10.5" fill="${C.text}">${fmtK(v, money)}</text>`;
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 42))));
  labels.forEach((lb, i) => { if (i % every === 0) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="${C.text}">${esc(lb)}</text>`; });
  const nb = bars.length, bw = Math.min(28, (cw * 0.72) / Math.max(1, nb));
  bars.forEach((s, k) => s.values.forEach((v, i) => { if (v == null || !isFinite(v)) return; const x0 = x(i) - (bw * nb) / 2 + k * bw, y0 = y(Math.max(0, v)), h = Math.abs(y(v) - y(0));
    g += `<rect class="bar" data-i="${i}" x="${x0 + 1}" y="${y0}" width="${Math.max(1, bw - 2)}" height="${Math.max(1, h)}" rx="2" fill="${colorOf(s, v)}"/>`; }));
  lines.forEach((s) => { const pts = s.values.map((v, i) => (v == null || !isFinite(v) ? null : [x(i), y(v), i])).filter(Boolean);
    if (pts.length > 1) g += `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" points="${pts.map((p) => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach((p) => (g += `<circle class="pt" data-i="${p[2]}" cx="${p[0]}" cy="${p[1]}" r="${n > 24 ? 2.2 : 3.4}" fill="#fff" stroke="${s.color}" stroke-width="2"/>`)); });
  g += `<line class="guide" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="#0071FF" stroke-dasharray="3 3" opacity="0"/>`;
  return { svg: `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`, geo: { L, R, cw, n, x } };
}
function drawCombo(el, spec) {
  const body = el.querySelector(".cbody"), tip = el.querySelector(".tip"); const W = Math.max(260, Math.floor(body.clientWidth || 600));
  if (el._w === W) return; el._w = W;
  const { svg, geo } = comboSvg(spec, W); body.innerHTML = svg;
  const s = body.querySelector("svg"), guide = s.querySelector(".guide");
  const fmt = spec.fmt || (spec.money === false ? (v) => nf(v, 1) : fmtMoney);
  const show = (ev) => {
    const r = s.getBoundingClientRect(); const px = ev.clientX - r.left; const i = Math.floor((px - geo.L) / geo.cw);
    if (i < 0 || i >= geo.n) return hide();
    const rows = [...(spec.bars || []), ...(spec.lines || [])].map((se) => ({ se, v: se.values[i] })).filter((o) => o.v != null && isFinite(o.v));
    if (!rows.length) return hide();
    guide.setAttribute("x1", geo.x(i)); guide.setAttribute("x2", geo.x(i)); guide.setAttribute("opacity", 1);
    s.querySelectorAll(".bar,.pt").forEach((b) => b.classList.toggle("hl", +b.dataset.i === i));
    tip.innerHTML = `<b>${esc(spec.tipLabels?.[i] ?? spec.labels[i])}</b>${rows.map((o) => `<div><i style="background:${colorOf(o.se, o.v)}"></i>${esc(o.se.name)}<span>${fmt(o.v)}</span></div>`).join("")}${spec.extra ? spec.extra(i) : ""}`;
    tip.style.display = "block"; const tw = tip.offsetWidth, er = el.getBoundingClientRect(); let left = ev.clientX - er.left + 14; if (left + tw > er.width) left = ev.clientX - er.left - tw - 14; tip.style.left = Math.max(0, left) + "px"; tip.style.top = Math.max(0, ev.clientY - er.top - 20) + "px";
  };
  const hide = () => { tip.style.display = "none"; guide.setAttribute("opacity", 0); s.querySelectorAll(".hl").forEach((b) => b.classList.remove("hl")); };
  s.addEventListener("pointermove", show); s.addEventListener("pointerdown", show); s.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "touch") hide(); });
  document.addEventListener("pointerdown", (ev) => { if (!el.contains(ev.target)) hide(); });
}
// ------------------------------------------------------------------ anillo
function donutSvg(xs, tot, opts, hi) {
  const R = 74, r = 46, cx = 90, cy = 90; let a0 = -Math.PI / 2, g = "";
  xs.forEach((it, i) => { const a1 = a0 + it.p * Math.PI * 2; const big = a1 - a0 > Math.PI ? 1 : 0; const off = i === hi ? 5 : 0; const am = (a0 + a1) / 2; const dx = Math.cos(am) * off, dy = Math.sin(am) * off;
    const p = (a, rr) => `${(cx + dx + rr * Math.cos(a)).toFixed(2)},${(cy + dy + rr * Math.sin(a)).toFixed(2)}`;
    g += xs.length === 1 ? `<circle data-i="0" cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${it.color}" stroke-width="${R - r}"/>`
      : `<path data-i="${i}" d="M${p(a0, R)} A${R},${R} 0 ${big} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${big} 0 ${p(a0, r)} Z" fill="${it.color}" stroke="#fff" stroke-width="1.5" opacity="${hi >= 0 && hi !== i ? 0.45 : 1}"/>`; a0 = a1; });
  const money = opts.money !== false, h = xs[hi];
  const l1 = h ? (h.k.length > 18 ? h.k.slice(0, 17) + "…" : h.k) : opts.center || "", l2 = h ? nf(h.p * 100, 1) + " %" : money ? fmtMoney(tot) : nf(tot, 0);
  return `<svg viewBox="0 0 180 180" width="180" height="180">${g}<text x="90" y="85" text-anchor="middle" font-size="10.5" fill="#5B6472">${esc(l1)}</text><text x="90" y="104" text-anchor="middle" font-size="${h ? 17 : 13}" font-weight="700" fill="#00003C">${esc(l2)}</text></svg>`;
}
function drawDonut(el, d) {
  if (el._w) return; el._w = 1;
  const box = el.querySelector(".dsvg"), tip = el.querySelector(".tip"), money = d.opts.money !== false;
  const svg = box.querySelector("svg"), texts = svg.querySelectorAll("text"), def = [texts[0].textContent, texts[1].textContent], defSize = texts[1].getAttribute("font-size");
  let cur = -2;
  const set = (i, ev) => {
    if (i !== cur) {
      cur = i;
      svg.querySelectorAll("[data-i]").forEach((p) => { const k = +p.dataset.i, it = d.xs[k]; p.setAttribute("opacity", i >= 0 && k !== i ? 0.4 : 1);
        if (k === i && d.xs.length > 1) { const a = (it._a0 + it._a1) / 2; p.setAttribute("transform", `translate(${(Math.cos(a) * 5).toFixed(2)} ${(Math.sin(a) * 5).toFixed(2)})`); } else p.removeAttribute("transform"); });
      el.querySelectorAll("li").forEach((li) => li.classList.toggle("hl", +li.dataset.i === i));
      const h = d.xs[i]; texts[0].textContent = h ? (h.k.length > 18 ? h.k.slice(0, 17) + "…" : h.k) : def[0]; texts[1].textContent = h ? nf(h.p * 100, 1) + " %" : def[1]; texts[1].setAttribute("font-size", h ? 17 : defSize);
    }
    if (i < 0 || !ev) { tip.style.display = "none"; return; }
    const it = d.xs[i]; tip.innerHTML = `<b>${esc(it.k)}</b><div><i style="background:${it.color}"></i>${nf(it.p * 100, 2)} % del total<span>${money ? fmtMoney(it.v) : nf(it.v, 0)}</span></div>`;
    const er = el.getBoundingClientRect(); tip.style.display = "block"; tip.style.left = Math.min(er.width - tip.offsetWidth, Math.max(0, ev.clientX - er.left + 12)) + "px"; tip.style.top = Math.max(0, ev.clientY - er.top - 10) + "px";
  };
  let a0 = -Math.PI / 2; d.xs.forEach((it) => { it._a0 = a0; it._a1 = a0 + it.p * Math.PI * 2; a0 = it._a1; });
  const pick = (ev) => { const p = ev.target.closest?.("[data-i]"); set(p ? +p.dataset.i : -1, ev); };
  svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick); svg.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "touch") set(-1); });
  document.addEventListener("pointerdown", (ev) => { if (!el.contains(ev.target)) set(-1); });
  el.querySelectorAll("li").forEach((li) => { li.addEventListener("pointerenter", (ev) => set(+li.dataset.i, ev)); li.addEventListener("pointermove", (ev) => set(+li.dataset.i, ev)); li.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "touch") set(-1); }); li.addEventListener("pointerdown", (ev) => set(+li.dataset.i, ev)); });
}
// ------------------------------------------------------------------ hidratación automática y redibujo al cambiar el ancho
function hydrate(root) {
  root.querySelectorAll?.(".chart[data-c]").forEach((el) => {
    if (!el._spec) { el._spec = SPECS.get(el.dataset.c); SPECS.delete(el.dataset.c); if (!el._spec) return; if (el._spec.t === "combo") ro.observe(el); }
    el._spec.t === "combo" ? drawCombo(el, el._spec.spec) : drawDonut(el, el._spec);
  });
}
const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver((es) => es.forEach((e) => e.target._spec && drawCombo(e.target, e.target._spec.spec))) : { observe() {} };
if (typeof MutationObserver !== "undefined") { let q = false; new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; hydrate(document); }); }).observe(document.documentElement, { childList: true, subtree: true }); }
// ------------------------------------------------------------------ versiones estáticas para el informe PDF
export function staticCombo(spec, W = 680) {
  const legend = [...(spec.bars || []), ...(spec.lines || [])].map((s) => `<span class="lg"><i style="background:${colorOf(s)}"></i>${esc(s.name)}</span>`).join("");
  return `<div class="pchart"><div class="legend">${legend}</div>${comboSvg(spec, W).svg}</div>`;
}
export function staticDonut(items, opts = {}) {
  let xs = items.filter((i) => i.v > 0.004).sort((a, b) => b.v - a.v);
  if (xs.length > 8) { const rest = xs.slice(7).reduce((s, i) => s + i.v, 0); xs = [...xs.slice(0, 7), { k: "Resto", v: rest }]; }
  const tot = xs.reduce((s, i) => s + i.v, 0); if (!tot) return `<p class="hint">Sin datos.</p>`;
  xs = xs.map((x, i) => ({ ...x, color: x.color || PIE[i % PIE.length], p: x.v / tot }));
  return `<div class="pdonut">${donutSvg(xs, tot, opts, -1)}<table>${xs.map((it) => `<tr><td><i style="background:${it.color}"></i>${esc(it.k)}</td><td class="r">${nf(it.p * 100, 1)} %</td><td class="r">${fmtMoney(it.v)}</td></tr>`).join("")}</table></div>`;
}
