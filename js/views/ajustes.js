import { $, esc, today } from "../util.js";
import { S, ctx } from "../ctx.js";
import { CONFIG } from "../config.js";
import { store } from "../store.js";
import { auth } from "../auth.js";
import { syncNow } from "../sync.js";
import { card, field, opt, toast, subtabs } from "../ui.js";
import { APP_VERSIONS, EXCEL_VERSIONS } from "../versions.js";
import { effects } from "../db.js";

export async function renderAjustes(view, sub = "general") {
  const head = `<div class="pagehead"><h1>Ajustes</h1></div>${subtabs("ajustes", [["general", "General"], ["versiones", "Historial de versiones"]], sub)}`;
  if (sub === "versiones") { view.innerHTML = head + versiones(); return; }
  const last = await store.getMeta("lastSync"), dev = (await store.getMeta("device")) || "", tc = S.cat.ajustes.traspaso, acc = auth.account();
  const np = S.cat.conceptos.filter((c) => effects(S.cat, c).pat === "Sin efecto").map((c) => c.nombre);
  view.innerHTML = `${head}
  ${card("Conexión con OneDrive", S.demo ? `<p>Está en <b>modo demostración</b>. Los datos son de ejemplo y solo están en este dispositivo.</p><div class="btns"><button class="pri" id="s-real" ${auth.configured() ? "" : "disabled"}>Salir de la demostración y conectar OneDrive</button><button id="s-demo">Reiniciar la demostración</button></div>`
    : `<p>${acc ? `Conectado como <b>${esc(acc.name || "")}</b> (${esc(acc.user || "")}).` : "Sin sesión iniciada."} ${last ? "Última sincronización: " + new Date(last).toLocaleString("es-ES") + "." : ""}</p>
       <p class="hint">Sus datos están en OneDrive › Aplicaciones › Centro Financiero › ${CONFIG.DATA_FOLDER} (un archivo por anotación o ficha).</p>
       <div class="btns"><button class="pri" id="s-sync">Sincronizar ahora</button>${acc ? `<button id="s-out">Cerrar sesión</button>` : `<button id="s-in">Iniciar sesión</button>`}</div>`)}
  ${card("Importar desde el libro de Excel", `<p>Elija su archivo «Centro de Control Financiero.xlsx». Se importan las bases de datos (cuentas, conceptos, clasificaciones, suscripciones y activos) y, si lo marca, el histórico de movimientos, operaciones y valoraciones. Lo que ya exista con el mismo nombre no se sobrescribe y nada se duplica.</p>
     <label class="chk"><input type="checkbox" id="imp-h" checked> Importar también el histórico</label><div class="btns"><label class="btn" for="imp-f">Elegir archivo .xlsx…</label><input type="file" id="imp-f" accept=".xlsx" hidden></div>`)}
  ${card("Traspasos entre cuentas", `<div class="row2">${field("Concepto de salida", `<select id="tc-s">${opt(np, tc.salida)}</select>`)}${field("Concepto de entrada", `<select id="tc-e">${opt(np, tc.entrada)}</select>`)}</div><p class="hint">Conceptos con transacción sin efecto en el patrimonio (No procesable).</p>`)}
  ${card("Este dispositivo", `${field("Nombre", `<input id="s-dev" value="${esc(dev)}" placeholder="Por ejemplo: Móvil, Portátil">`, "Aparece en cada anotación para saber desde dónde se hizo.")}
     <div class="btns"><button id="s-export">Descargar copia de seguridad (JSON)</button></div>`)}
  <p class="hint center">Centro Financiero ${CONFIG.VERSION} · ${S.recs.length} registros en este dispositivo · ${S.pending.size} pendientes de enviar</p>`;
  const on = (id, fn) => $(id)?.addEventListener("click", fn);
  on("#s-demo", () => ctx.startDemo());
  on("#s-real", async () => { if (!confirm("Se borrarán los datos de ejemplo de este dispositivo. ¿Continuar?")) return; await store.clearAll(); auth.login(); });
  on("#s-sync", async () => { await syncNow(); await ctx.reload(); renderAjustes(view); });
  on("#s-out", async () => { await auth.logout(); renderAjustes(view); }); on("#s-in", () => auth.login());
  $("#imp-f").onchange = (e) => e.target.files[0] && ctx.importExcel(e.target.files[0], $("#imp-h").checked);
  $("#tc-s").onchange = $("#tc-e").onchange = async () => { await ctx.saveAjuste("traspaso", { salida: $("#tc-s").value, entrada: $("#tc-e").value }); toast("Guardado"); };
  $("#s-dev").onchange = async (e) => { await store.setMeta("device", e.target.value.trim()); toast("Guardado"); };
  on("#s-export", () => { const blob = new Blob([JSON.stringify({ exportado: new Date().toISOString(), version: CONFIG.VERSION, registros: S.recs }, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `centro-financiero-${today()}.json`; a.click(); });
}
const block = (title, list) => `<h1 class="sec">${title}</h1>` + list.map((x) => card(`<span class="ver">${x.v}</span> ${esc(x.t)}`, `<p class="hint">${x.f}</p><ul class="vl">${x.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`)).join("");
const versiones = () => block("Aplicación", APP_VERSIONS) + block("Libro de Excel", EXCEL_VERSIONS);
