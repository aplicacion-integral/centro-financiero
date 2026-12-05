// Gráficos SVG ligeros (sin bibliotecas). Barras + líneas con eje cero y rejilla.
const C = { grid: "#E3E8EC", axis: "#9AA3AF", text: "#5B6472" };
const fmtK = (v) => { const a = Math.abs(v); return (v < 0 ? "−" : "") + (a >= 1000 ? (a / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + "k" : Math.round(a).toLocaleString("es-ES")); };
export function combo({ labels, bars = [], lines = [], height = 220, money = true }) {
  const W = 640, H = height, L = 46, R = 10, T = 14, B = 26;
  const vals = [...bars, ...lines].flatMap((s) => s.values.filter((v) => v != null));
  let mn = Math.min(0, ...vals), mx = Math.max(0, ...vals); if (mx === mn) mx = mn + 1;
  const step = niceStep((mx - mn) / 4); mn = Math.floor(mn / step) * step; mx = Math.ceil(mx / step) * step;
  const y = (v) => T + (H - T - B) * (1 - (v - mn) / (mx - mn)); const n = labels.length, cw = (W - L - R) / n;
  const x = (i) => L + cw * (i + 0.5);
  let g = "";
  for (let v = mn; v <= mx + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? C.axis : C.grid}" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="${C.text}">${fmtK(v)}${money ? " €" : ""}</text>`;
  labels.forEach((lb, i) => (g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="${C.text}">${lb}</text>`));
  const bw = Math.min(26, (cw * 0.7) / Math.max(1, bars.length));
  bars.forEach((s, k) => s.values.forEach((v, i) => { if (v == null) return; const x0 = x(i) - (bw * bars.length) / 2 + k * bw; const y0 = y(Math.max(0, v)), h = Math.abs(y(v) - y(0));
    g += `<rect x="${x0 + 1}" y="${y0}" width="${bw - 2}" height="${Math.max(1, h)}" rx="2" fill="${typeof s.color === "function" ? s.color(v) : s.color}"><title>${labels[i]} · ${s.name}: ${v.toLocaleString("es-ES", { minimumFractionDigits: 2 })}</title></rect>`; }));
  lines.forEach((s) => { const pts = s.values.map((v, i) => (v == null ? null : [x(i), y(v), v, i])).filter(Boolean);
    if (pts.length > 1) g += `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" points="${pts.map((p) => p[0] + "," + p[1]).join(" ")}"/>`;
    pts.forEach((p) => (g += `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${labels[p[3]]} · ${s.name}: ${p[2].toLocaleString("es-ES", { minimumFractionDigits: 2 })}</title></circle>`)); });
  const legend = [...bars, ...lines].map((s) => `<span class="lg"><i style="background:${typeof s.color === "function" ? s.color(1) : s.color}"></i>${s.name}</span>`).join("");
  return `<div class="chart"><div class="legend">${legend}</div><svg viewBox="0 0 ${W} ${H}" role="img" preserveAspectRatio="none">${g}</svg></div>`;
}
function niceStep(raw) { const p = 10 ** Math.floor(Math.log10(raw || 1)); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
// Anillo (quesito) con leyenda y porcentajes; agrupa lo que pase de 8 elementos en «Resto».
export const PIE = ["#00003C", "#0071FF", "#1BEB83", "#003C32", "#7AA7FF", "#9AA3AF", "#5EEAD4", "#F59E0B", "#C9D1DA"];
export function donut(items, { size = 180, money = true, center = "" } = {}) {
  let xs = items.filter((i) => i.v > 0.004).sort((a, b) => b.v - a.v);
  if (xs.length > 8) { const rest = xs.slice(7).reduce((s, i) => s + i.v, 0); xs = [...xs.slice(0, 7), { k: "Resto", v: rest }]; }
  const tot = xs.reduce((s, i) => s + i.v, 0); if (!tot) return `<p class="hint">Sin datos en el periodo.</p>`;
  const R = 70, r = 44, cx = 90, cy = 90; let a0 = -Math.PI / 2, g = "";
  xs.forEach((it, i) => { const a1 = a0 + (it.v / tot) * Math.PI * 2; const big = a1 - a0 > Math.PI ? 1 : 0; const p = (a, rr) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    const col = it.color || PIE[i % PIE.length];
    g += xs.length === 1 ? `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${col}" stroke-width="${R - r}"/>`
      : `<path d="M${p(a0, R)} A${R},${R} 0 ${big} 1 ${p(a1, R)} L${p(a1, r)} A${r},${r} 0 ${big} 0 ${p(a0, r)} Z" fill="${col}" stroke="#fff" stroke-width="1.5"><title>${it.k}: ${(it.v / tot * 100).toFixed(1)} %</title></path>`; a0 = a1; });
  const fmt = (v) => v.toLocaleString("es-ES", { minimumFractionDigits: money ? 2 : 0, maximumFractionDigits: money ? 2 : 0, useGrouping: "always" }) + (money ? " €" : "");
  const leg = xs.map((it, i) => `<li><i style="background:${it.color || PIE[i % PIE.length]}"></i><span>${it.k}</span><b>${(it.v / tot * 100).toFixed(1).replace(".", ",")} %</b><small>${fmt(it.v)}</small></li>`).join("");
  return `<div class="donut"><svg viewBox="0 0 180 180" width="${size}" height="${size}">${g}<text x="90" y="86" text-anchor="middle" font-size="11" fill="#5B6472">${center}</text><text x="90" y="103" text-anchor="middle" font-size="13" font-weight="700" fill="#00003C">${fmt(tot)}</text></svg><ul>${leg}</ul></div>`;
}
