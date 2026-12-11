// Metas de ahorro: objetivo con importe y fecha; el progreso sale del saldo de las cuentas vinculadas o de un importe que se
// actualiza a mano. Ritmo actual (solo con cuentas): variación media mensual del saldo de esas cuentas en los últimos 6 meses.
import { $, $$, esc, eur, seur, fdate, pc, round2, uid, today, num } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, toast, modal, closeModal, field, opt, chip, bar, sgn } from "../ui.js";

const MES = 30.44;
// fechas en hora local (toISOString usa UTC y en verano desplazaba un día)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const masMeses = (n) => { const d = new Date(); d.setDate(d.getDate() + Math.round(n * MES)); return iso(d); };
export function calcMeta(E, m) {
  const hoy = E.today, cuentas = (m.cuentas || []).filter((c) => E.cat.cuenta.has(c));
  const actual = round2(m.modo === "cuentas" ? cuentas.reduce((s, c) => s + E.balanceDay(c, hoy), 0) : Number(m.ahorrado) || 0);
  const obj = Number(m.objetivo) || 0, falta = round2(Math.max(0, obj - actual)), pct = obj > 0 ? Math.min(1, Math.max(0, actual / obj)) : 0;
  const meses = m.fecha ? (Date.parse(m.fecha) - Date.parse(hoy)) / 86400000 / MES : null;
  const necesaria = meses != null && meses > 0 ? round2(falta / meses) : null;
  let ritmo = null;
  const [hy, hm, hd] = hoy.split("-").map(Number), d6 = new Date(hy, hm - 1 - 6, hd), a6 = iso(d6);
  if (m.modo === "manual" && Array.isArray(m.aportaciones) && m.aportaciones.length) {
    // ritmo en modo manual: aportaciones anotadas en los últimos 6 meses (o desde la creación, si es más reciente) ÷ meses
    const desde = m.creada && m.creada > a6 ? m.creada : a6, meses6 = Math.max(1, (Date.parse(hoy) - Date.parse(desde)) / 86400000 / MES);
    ritmo = round2(m.aportaciones.filter((x) => (desde === m.creada ? x.fecha >= desde : x.fecha > desde) && x.fecha <= hoy).reduce((t, x) => t + x.importe, 0) / meses6);
  }
  if (m.modo === "cuentas" && cuentas.length) {
    const antes = cuentas.reduce((s, c) => s + E.balanceDay(c, a6), 0); ritmo = round2((actual - antes) / 6); }
  const llegada = falta <= 0 ? null : ritmo > 0 ? masMeses(falta / ritmo) : null;
  const estado = falta <= 0 ? "Conseguida" : m.fecha && m.fecha < hoy ? "Vencida" : ritmo == null || necesaria == null ? (m.fecha ? "Sin ritmo" : "Sin fecha") : ritmo >= necesaria ? "En plazo" : "En riesgo";
  return { actual, obj, falta, pct, meses, necesaria, ritmo, llegada, estado, cuentas };
}
const lista = () => S.cat.ajustes.metas?.lista || [];
const guardar = (l) => ctx.saveAjuste("metas", { ...(S.cat.ajustes.metas || {}), lista: l });

export function renderMetas(view) {
  const E = S.E, L = lista(), R = L.map((m) => ({ m, c: calcMeta(E, m) }));
  const repetidas = (() => { const n = Object.create(null); L.filter((m) => m.modo === "cuentas").forEach((m) => (m.cuentas || []).forEach((c) => (n[c] = (n[c] || 0) + 1))); return Object.keys(n).filter((c) => n[c] > 1); })();
  const ec = { Conseguida: "i", "En plazo": "i", "En riesgo": "w", Vencida: "w", "Sin ritmo": "n", "Sin fecha": "n" };
  view.innerHTML = `<div class="pagehead"><h1>Metas de ahorro</h1><div class="btns" style="margin:0"><button class="pri" id="mt-new">+ Nueva meta</button></div></div>
    ${repetidas.length ? `<div class="banner warn">${repetidas.map(esc).join(", ")} ${repetidas.length === 1 ? "está vinculada" : "están vinculadas"} a más de una meta: su saldo cuenta entero en cada una, así que el progreso conjunto aparece duplicado. Use una cuenta por meta o el modo «importe a mano».</div>` : ""}
    ${R.length ? `<div class="grid two">${R.map(({ m, c }) => card(`${esc(m.nombre)} ${chip(c.estado, ec[c.estado])}`, `
      <div class="mt-prog"><div class="mt-bar"><i style="width:${(c.pct * 100).toFixed(1)}%"></i></div><b>${pc(c.pct, 0)}</b></div>
      <div class="grid kpis k3">${kpi("Ahorrado", eur(c.actual), m.modo === "cuentas" ? c.cuentas.map(esc).join(", ") || "Sin cuentas" : "Importe a mano")}${kpi("Objetivo", eur(c.obj), m.fecha ? `para el ${fdate(m.fecha)}` : "sin fecha")}${kpi("Falta", eur(c.falta), "", c.falta > 0 ? "" : "#003C32")}</div>
      <ul class="rows">
        ${c.falta > 0 && c.necesaria != null ? `<li><div><b>Aportación necesaria</b><small>${c.meses.toFixed(1).replace(".", ",")} meses hasta la fecha</small></div><span class="amt">${eur(c.necesaria)}/mes</span></li>` : ""}
        ${c.ritmo != null ? `<li><div><b>Ritmo de los últimos 6 meses</b><small>${m.modo === "manual" ? "Aportaciones anotadas, de media al mes" : "Variación media mensual del saldo de las cuentas"}</small></div><span class="amt" style="color:${sgn(c.ritmo)}">${seur(c.ritmo)}/mes</span></li>` : ""}
        ${c.falta > 0 ? `<li><div><b>Llegada estimada al ritmo actual</b></div><span class="amt">${c.llegada ? fdate(c.llegada) : c.ritmo != null ? "No se alcanza: el saldo no crece" : "—"}</span></li>` : ""}
      </ul>${m.notas ? `<p class="hint">${esc(m.notas)}</p>` : ""}
      <div class="btns"><button class="mini" data-ed="${esc(m.id)}">Editar</button>${m.modo === "manual" ? `<button class="mini" data-ap="${esc(m.id)}">Anotar aportación</button>` : ""}<button class="mini danger" data-del="${esc(m.id)}">Eliminar</button></div>`)).join("")}</div>`
      : card("", `<p>Aún no hay metas. Una meta es un objetivo de ahorro con importe y, si quiere, fecha: vacaciones, coche, entrada de una vivienda, fondo de emergencia…</p><p class="hint">El progreso puede salir del saldo de una o varias cuentas (por ejemplo, una cuenta de ahorro dedicada) o de un importe que usted actualiza a mano.</p>`, "vacio-card")}
    <details class="mt card"><summary>Cómo se calcula</summary><p><b>Aportación necesaria</b> = lo que falta ÷ meses hasta la fecha. <b>Ritmo</b> (solo con cuentas) = (saldo de hoy − saldo de hace 6 meses) ÷ 6; incluye todo lo que entra y sale de esas cuentas, no solo las aportaciones. <b>En plazo</b> si el ritmo es igual o mayor que la aportación necesaria; <b>en riesgo</b> si es menor. La llegada estimada supone que el ritmo se mantiene.</p></details>`;
  $("#mt-new").onclick = () => form();
  $$("[data-ed]").forEach((b) => (b.onclick = () => form(L.find((m) => m.id === b.dataset.ed))));
  $$("[data-del]").forEach((b) => (b.onclick = async () => { const m = L.find((x) => x.id === b.dataset.del); if (!confirm(`¿Eliminar la meta «${m.nombre}»? No afecta a las cuentas ni a las anotaciones.`)) return; await guardar(L.filter((x) => x.id !== m.id)); toast("Meta eliminada"); }));
  $$("[data-ap]").forEach((b) => (b.onclick = () => { const m = L.find((x) => x.id === b.dataset.ap);
    modal(`Aportación a «${esc(m.nombre)}»`, `<form id="ap-f" class="fm"><div class="row2">${field("Importe (€, en negativo para retirar)", `<input name="imp" inputmode="decimal" required autocomplete="off">`)}${field("Fecha", `<input type="date" name="fecha" value="${today()}" required>`)}</div><div class="btns"><button class="pri" type="submit">Anotar</button></div></form>`, { onMount: (el) => {
      $("#ap-f", el).onsubmit = async (e) => { e.preventDefault(); const F = e.target, n = num(F.elements.imp.value);
        if (!isFinite(n) || !n) { toast("Importe no válido"); return; }
        const ahorrado = round2((Number(m.ahorrado) || 0) + n);
        await guardar(L.map((x) => (x.id === m.id ? { ...x, ahorrado, aportaciones: [...(x.aportaciones || []), { fecha: F.elements.fecha.value, importe: round2(n) }] } : x))); closeModal(); toast(`Ahorrado: ${eur(ahorrado)}`); };
    } }); }));
}
function form(m) {
  const cuentas = S.cat.cuentas.filter((c) => c.estado !== "Baja").map((c) => c.nombre), modo = m?.modo || "cuentas";
  modal(m ? "Editar meta" : "Nueva meta de ahorro", `<form id="mt-f" class="fm">
    ${field("Nombre", `<input name="nombre" required maxlength="60" value="${esc(m?.nombre || "")}" placeholder="Vacaciones de verano">`)}
    <div class="row2">${field("Objetivo (€)", `<input name="objetivo" inputmode="decimal" required value="${m?.objetivo != null ? esc(String(m.objetivo).replace(".", ",")) : ""}">`)}${field("Fecha límite (opcional)", `<input type="date" name="fecha" value="${esc(m?.fecha || "")}">`)}</div>
    <div class="f"><span>Cómo se mide lo ahorrado</span><div class="seg"><label><input type="radio" name="modo" value="cuentas" ${modo === "cuentas" ? "checked" : ""}><span>Saldo de cuentas</span></label><label><input type="radio" name="modo" value="manual" ${modo === "manual" ? "checked" : ""}><span>Importe a mano</span></label></div></div>
    <div class="f" id="mt-ctas" ${modo === "cuentas" ? "" : "hidden"}><span>Cuentas vinculadas</span><div class="chips">${cuentas.map((c) => `<label class="chk"><input type="checkbox" name="cta" value="${esc(c)}" ${(m?.cuentas || []).includes(c) ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div><small>Se suma el saldo completo de las cuentas marcadas.</small></div>
    <div id="mt-man" ${modo === "manual" ? "" : "hidden"}>${field("Ahorrado hasta hoy (€)", `<input name="ahorrado" inputmode="decimal" value="${m?.ahorrado != null ? esc(String(m.ahorrado).replace(".", ",")) : "0"}">`)}</div>
    ${field("Notas", `<input name="notas" value="${esc(m?.notas || "")}">`)}
    <div class="btns"><button class="pri" type="submit">Guardar</button></div></form>`, { onMount: (el) => {
      const F = $("#mt-f", el); F.querySelectorAll('input[name="modo"]').forEach((r) => (r.onchange = () => { $("#mt-ctas", el).hidden = F.elements.modo.value !== "cuentas"; $("#mt-man", el).hidden = F.elements.modo.value !== "manual"; }));
      F.onsubmit = async (e) => { e.preventDefault(); const n = (v) => num(v);
        const o = { id: m?.id || uid("meta"), nombre: F.elements.nombre.value.trim(), objetivo: n(F.elements.objetivo.value), fecha: F.elements.fecha.value, modo: F.elements.modo.value,
          cuentas: [...F.querySelectorAll('input[name="cta"]:checked')].map((i) => i.value), ahorrado: n(F.elements.ahorrado.value) || 0, aportaciones: m?.aportaciones || [], notas: F.elements.notas.value.trim(), creada: m?.creada || today() };
        if (!o.nombre || !(o.objetivo > 0)) { toast("Indique un nombre y un objetivo mayor que cero"); return; }
        if (o.modo === "cuentas" && !o.cuentas.length) { toast("Marque al menos una cuenta o elija «Importe a mano»"); return; }
        const L = lista(); await guardar(m ? L.map((x) => (x.id === m.id ? o : x)) : [...L, o]); closeModal(); toast("Meta guardada"); };
    } });
}
