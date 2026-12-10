// Pantalla de avisos y tarjeta resumida para Inicio.
import { $, $$, esc } from "../util.js";
import { S } from "../ctx.js";
import { card, toast } from "../ui.js";
import { avisos, descartados, descartar, restaurarDescartados } from "../avisos.js";

const NIV = { alto: ["Importante", "w"], medio: ["Revisar", "w"], info: ["Información", "i"] };
export const avisosVigentes = () => { const d = descartados(); return avisos(S.E).lista.filter((a) => !d.has(a.id)); };
const item = (a) => `<li class="av av-${a.nivel}" data-id="${esc(a.id)}"><div><b>${esc(a.titulo)}</b><small>${esc(a.texto)}</small></div>
  <div class="av-acc">${a.enlace ? `<a class="btn mini" href="${esc(a.enlace)}">Ver</a>` : ""}<button class="mini" data-desc="${esc(a.id)}" title="Ocultar durante 30 días">Descartar</button></div></li>`;
export function renderAvisos(view) {
  const todos = avisos(S.E).lista, d = descartados(), vig = todos.filter((a) => !d.has(a.id)), ocultos = todos.length - vig.length;
  view.innerHTML = `<div class="pagehead"><h1>Avisos</h1></div>
    ${vig.length ? ["alto", "medio", "info"].map((n) => { const xs = vig.filter((a) => a.nivel === n); return xs.length ? card(`${NIV[n][0]} <span class="gsub">${xs.length}</span>`, `<ul class="rows avs">${xs.map(item).join("")}</ul>`) : ""; }).join("") : card("", `<p>No hay avisos pendientes.</p>`)}
    ${ocultos ? `<p class="hint">${ocultos} aviso${ocultos === 1 ? "" : "s"} descartado${ocultos === 1 ? "" : "s"}. <button class="mini" id="av-rest">Volver a mostrarlos</button></p>` : ""}
    <details class="mt card"><summary>Qué se avisa</summary><ul><li>Cuentas que pueden quedar en negativo en los próximos 90 días (según la previsión de saldo).</li><li>Pagos de los próximos 7 días.</li><li>Gastos de los últimos 30 días de más de 50 € que triplican lo habitual en su concepto.</li><li>Categorías que este mes ya superan en más de un 30 % su media mensual.</li><li>Presupuesto del año superado o en camino de superarse (si hay un presupuesto hecho con el año anterior como base).</li><li>Pagos periódicos sin dar de alta y subidas de precio de los dos últimos meses.</li><li>Metas de ahorro en riesgo o vencidas.</li></ul>
    <p class="hint">Los avisos se calculan al abrir la aplicación y después de cada cambio. Sin servidor no es posible enviar notificaciones con la aplicación cerrada. «Descartar» oculta un aviso durante 30 días en este dispositivo; si su situación cambia, aparece uno nuevo.</p></details>`;
  bind(view, () => renderAvisos(view));
  $("#av-rest") && ($("#av-rest").onclick = () => { restaurarDescartados(); renderAvisos(view); actualizarCampana(); });
}
function bind(el, re) { $$("[data-desc]", el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); descartar(b.dataset.desc); toast("Aviso descartado durante 30 días"); re(); actualizarCampana(); })); }
// Tarjeta para Inicio: hasta tres avisos importantes o para revisar
export function avisosCard(el) {
  const xs = avisosVigentes().filter((a) => a.nivel !== "info").slice(0, 3); if (!xs.length || !el) return;
  el.innerHTML = card(`Avisos <a class="lnk" href="#/avisos">Ver todos</a>`, `<ul class="rows avs">${xs.map(item).join("")}</ul>`);
  bind(el, () => { el.innerHTML = ""; avisosCard(el); });
}
export function actualizarCampana() {
  const b = $("#bellbtn"); if (!b || !S.E || S.cat?.vacio) { b && (b.hidden = true); return; }
  let xs = []; try { xs = avisosVigentes(); } catch (e) { console.error(e); }
  const imp = xs.filter((a) => a.nivel !== "info").length; b.hidden = false;
  b.dataset.n = imp || ""; b.classList.toggle("alto", xs.some((a) => a.nivel === "alto")); b.title = xs.length ? `${xs.length} aviso${xs.length === 1 ? "" : "s"}` : "Sin avisos";
  b.setAttribute("aria-label", xs.length ? `Avisos: ${xs.length}${imp ? `, ${imp} importante${imp === 1 ? "" : "s"}` : ""}` : "Avisos: ninguno");
}
