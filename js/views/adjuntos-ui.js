// Interfaz de los adjuntos en el formulario de anotación y visor.
import { $, esc } from "../util.js";
import { store } from "../store.js";
import { modal, toast } from "../ui.js";
import { preparar, obtener, esImagen, tamTxt, MAX_MB, tipoSeguro } from "../adjuntos.js";

const tactil = () => matchMedia("(pointer:coarse)").matches;
const icoDoc = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 2h9l5 5v15H6zM14 2v6h6"/></svg>`;

export function adjBlock() {
  return `<div class="f"><span>Adjuntos (tiques, facturas, fotos, documentos)</span>
    <ul class="adj" id="adj-list"></ul>
    <div class="btns" style="margin-top:6px">
      ${tactil() ? `<label class="btn ghost" for="adj-cam">📷 Hacer foto</label>` : ""}
      <label class="btn ghost" for="adj-file">📎 ${tactil() ? "Elegir archivo o foto" : "Añadir foto o documento"}</label></div>
    <input type="file" id="adj-cam" accept="image/*" capture="environment" hidden>
    <input type="file" id="adj-file" accept="image/*,.heic,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt,.csv" multiple hidden>
    <small>Hasta ${MAX_MB} MB por archivo. Las fotos se reducen para ocupar menos. Se guardan en su OneDrive, carpeta «adjuntos».</small></div>`;
}

// Devuelve el estado para el guardado: { existentes que quedan, nuevos, quitados }
export function bindAdj(existentes = []) {
  const quedan = [...existentes], nuevos = [], quitados = [], urls = [];
  const list = $("#adj-list");
  const pinta = async () => {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const items = [...quedan.map((a) => ({ a, nuevo: false })), ...nuevos.map((n) => ({ a: n.meta, blob: n.blob, nuevo: true }))];
    const html = [];
    for (const it of items) {
      let th = icoDoc;
      if (esImagen(it.a)) { const b = it.blob || (await store.getFile(it.a.id))?.blob; if (b) { const u = URL.createObjectURL(b); urls.push(u); th = `<img src="${u}" alt="">`; } }
      html.push(`<li data-id="${esc(it.a.id)}"><button type="button" class="adj-th" data-ver="${esc(it.a.id)}">${th}</button><div><b>${esc(it.a.nombre)}</b><small>${tamTxt(it.a.tam)}${it.nuevo ? " · nuevo" : ""}</small></div><button type="button" class="adj-x" data-q="${esc(it.a.id)}" aria-label="Quitar">✕</button></li>`);
    }
    list.innerHTML = html.join("");
    list.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { const id = b.dataset.q; const i = quedan.findIndex((a) => a.id === id); if (i >= 0) quitados.push(...quedan.splice(i, 1)); else { const j = nuevos.findIndex((n) => n.meta.id === id); if (j >= 0) nuevos.splice(j, 1); } pinta(); }));
    list.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => { const id = b.dataset.ver; const n = nuevos.find((x) => x.meta.id === id); verAdjunto(n ? n.meta : quedan.find((a) => a.id === id), n?.blob); }));
  };
  const add = async (files) => { for (const f of files) { try { nuevos.push(await preparar(f)); } catch (e) { toast(e.message); } } pinta(); };
  for (const id of ["#adj-cam", "#adj-file"]) { const inp = $(id); if (inp) inp.onchange = (e) => { add([...e.target.files]); e.target.value = ""; }; }
  pinta();
  return { finales: () => [...quedan, ...nuevos.map((n) => n.meta)], nuevos, quitados };
}

export async function verAdjunto(a, blobLocal) {
  if (!a) return;
  let blob = blobLocal;
  if (blob && blob.type !== tipoSeguro(blob.type)) blob = new Blob([blob], { type: "application/octet-stream" });
  if (!blob) { toast("Abriendo el adjunto…"); try { blob = await obtener(a); } catch (e) { return toast("No se ha podido descargar: " + e.message); } }
  if (blob.type !== tipoSeguro(blob.type)) blob = new Blob([blob], { type: "application/octet-stream" });
  const u = URL.createObjectURL(blob);
  modal(esc(a.nombre), `${esImagen(a) ? `<img class="adj-big" src="${u}" alt="">` : `<p>${esc(a.tipo)} · ${tamTxt(a.tam)}</p>`}
    <div class="btns"><a class="btn" href="${u}" download="${esc(a.nombre)}">Descargar</a>${blob.type !== "application/octet-stream" ? `<a class="btn ghost" href="${u}" target="_blank" rel="noopener">Abrir en otra pestaña</a>` : ""}</div>`, { wide: esImagen(a) });
}
