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
