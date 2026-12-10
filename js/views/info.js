// «Más información sobre la herramienta»: sección aparte, sin menú lateral, con su propia barra superior:
// Sobre la herramienta (incluye la autoría) · Manual (descargable en PDF) · Volver a la aplicación.
import { $, esc, fetchT } from "../util.js";
import { CONFIG } from "../config.js";
import { APP_VERSIONS } from "../versions.js";
import { SOBRE, autoria, MANUAL, AUTOR, DERECHOS } from "../manual.js";
import { openPrint } from "../report.js";

const vigente = () => { const v = APP_VERSIONS.find((x) => x.v === CONFIG.VERSION) || APP_VERSIONS[0]; return v && { v: esc(v.v), t: esc(v.t), f: esc(v.f), items: v.items.map(esc) }; };

// Fecha del último cambio subido al repositorio (API pública de GitHub, sin sesión). Se guarda durante la sesión;
// si GitHub no responde se usa la fecha de la versión en vigor.
let ACT = null;
const fmtF = (d) => d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
async function ultimaActualizacion() {
  if (ACT) return ACT;
  try {
    const r = await fetchT(`https://api.github.com/repos/${CONFIG.REPO}/commits?per_page=1`, { headers: { Accept: "application/vnd.github+json" } }, 10000);
    if (!r.ok) throw new Error("GitHub " + r.status);
    const d = new Date((await r.json())[0]?.commit?.committer?.date);
    if (isNaN(d)) throw new Error("sin fecha");
    return (ACT = `${fmtF(d)}, ${d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} (repositorio de GitHub)`);
  } catch {
    const v = vigente(); const [dd, mm, yy] = (v?.f || "").split("/");
    return (ACT = v ? `${fmtF(new Date(+yy, +mm - 1, +dd))} (fecha de la versión ${v.v}; no se ha podido consultar GitHub)` : "—");
  }
}
const pintarAct = async (root) => { const t = await ultimaActualizacion(); root.querySelectorAll(".f-act").forEach((e) => (e.textContent = t)); };

// Política de privacidad y condiciones: el texto es el de las páginas públicas (privacidad.html y condiciones.html),
// públicas; aquí se muestran dentro de la aplicación.
const LEGAL = { privacidad: ["privacidad.html", "Política de privacidad"], condiciones: ["condiciones.html", "Condiciones del servicio"] };
async function pintarLegal(view, s) {
  const [url, titulo] = LEGAL[s], box = $("#legal", view);
  try {
    const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error("HTTP " + r.status);
    const doc = new DOMParser().parseFromString(await r.text(), "text/html"), main = doc.querySelector("main");
    main.querySelector("h1")?.remove();
    main.querySelectorAll("a[href^='http']").forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });
    box.innerHTML = main.innerHTML;
  } catch (e) { box.innerHTML = `<p>No se ha podido cargar el texto (${esc(e.message)}). Puede consultarlo en <a href="${url}" target="_blank" rel="noopener">${esc(titulo)}</a>.</p>`; }
}

export function renderInfo(view, sub) {
  const s = ["manual", "privacidad", "condiciones", "derechos"].includes(sub) ? sub : "sobre";
  const barra = `<nav class="infobar" aria-label="Más información">
      <a href="#/info/sobre" class="${s === "sobre" ? "on" : ""}"><span class="lg-txt2">Sobre la herramienta</span><span class="sm-txt">Sobre</span></a>
      <a href="#/info/manual" class="${s === "manual" ? "on" : ""}">Manual</a>
      <a href="#/info/privacidad" class="${s === "privacidad" ? "on" : ""}"><span class="lg-txt2">Política de privacidad</span><span class="sm-txt">Privacidad</span></a>
      <a href="#/info/condiciones" class="${s === "condiciones" ? "on" : ""}"><span class="lg-txt2">Condiciones del servicio</span><span class="sm-txt">Condiciones</span></a>
      <a href="#/info/derechos" class="${s === "derechos" ? "on" : ""}"><span class="lg-txt2">Derechos y licencias</span><span class="sm-txt">Derechos</span></a>
      <a href="#/menu" class="volver">← Volver<span class="lg-txt">&nbsp;a la aplicación</span></a></nav>`;
  if (LEGAL[s]) {
    const [url, titulo] = LEGAL[s];
    view.innerHTML = `${barra}<article class="info doc">
      <header class="info-head"><p class="kick">Más información</p><h1>${titulo}</h1><p class="lead">Versión pública: <a href="${url}" target="_blank" rel="noopener">${location.origin}${location.pathname.replace(/index\.html$/, "")}${url}</a></p></header>
      <div class="card legal" id="legal"><p class="hint">Cargando…</p></div></article>`;
    pintarLegal(view, s); return;
  }
  if (s === "derechos") {
    view.innerHTML = `${barra}<article class="info doc">
      <header class="info-head"><p class="kick">Más información</p><h1>Derechos y licencias</h1><p class="lead">Qué se puede hacer con la aplicación, su código y su contenido · © ${new Date().getFullYear()} ${esc(AUTOR.nombre)}. Todos los derechos reservados.</p></header>
      <div class="card legal">${DERECHOS}</div></article>`; return;
  }
  if (s === "sobre") {
    view.innerHTML = `${barra}<article class="info doc">
      <header class="info-head"><p class="kick">Más información</p><h1>Sobre la herramienta</h1><p class="lead">Centro Financiero · versión ${esc(CONFIG.VERSION)}</p></header>
      <div class="card">${SOBRE}</div><div class="card autor">${autoria(vigente(), ACT)}</div></article>`;
    pintarAct(view); return;
  }
  const toc = MANUAL.map((m) => `<li><a href="#/info/manual" data-ir="${esc(m.id)}">${esc(m.t)}</a></li>`).join("");
  view.innerHTML = `${barra}<article class="info">
    <header class="info-head"><p class="kick">Más información</p><h1>Manual de uso</h1><p class="lead">Guía completa del Centro Financiero · versión ${esc(CONFIG.VERSION)}</p>
      <div class="btns"><button class="pri" id="man-pdf">Descargar en PDF</button></div></header>
    <div class="man">
      <aside class="man-toc"><details${innerWidth >= 960 ? " open" : ""}><summary>Índice</summary><ol>${toc}</ol></details></aside>
      <div class="man-body">${MANUAL.map((m) => `<section class="card doc" id="m-${m.id}"><h2>${esc(m.t)}</h2>${m.html}</section>`).join("")}</div>
    </div></article>`;
  view.querySelectorAll("[data-ir]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault();
    $(`#m-${a.dataset.ir}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (innerWidth < 960) a.closest("details")?.removeAttribute("open"); }));
  $("#man-pdf").onclick = async () => { await ultimaActualizacion(); descargarManual(); };
}

// PDF: portada, índice y capítulos, con el mismo texto que la pantalla
function descargarManual() {
  const fecha = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  const css = `<style>.man-pdf h2{break-after:avoid;margin-top:8mm}.man-pdf h2.salto{break-before:page;margin-top:0}.man-pdf h3{break-after:avoid}.man-pdf li,.man-pdf p{break-inside:avoid}.man-pdf p,.man-pdf li{text-align:justify}.man-pdf ul,.man-pdf ol{margin:0 0 3mm;padding-left:6mm}
    .man-pdf li{margin-bottom:1mm}.indice ul{list-style:none;padding-left:0}.indice li{margin:1.6mm 0;font-size:10.5pt}.nota{font-style:italic}</style>`;
  const body = `${css}<div class="portada"><h1>Manual de uso</h1><div class="sub">Centro Financiero · versión ${esc(CONFIG.VERSION)}</div>
      <div class="meta">Herramienta realizada y editada por ${esc(AUTOR.nombre)}<br>Documento generado el ${fecha}</div></div>
    <div class="man-pdf"><h2 class="salto">Índice</h2><div class="indice"><ul><li>Sobre la herramienta</li>${MANUAL.map((m) => `<li>${esc(m.t)}</li>`).join("")}</ul></div>
    <h2 class="salto">Sobre la herramienta</h2>${SOBRE.replace(/<h2>/g, "<h3>").replace(/<\/h2>/g, "</h3>")}${autoria(vigente(), ACT).replace(/<h2>/g, "<h3>").replace(/<\/h2>/g, "</h3>")}
    ${MANUAL.map((m, i) => `<h2${i === 0 ? ' class="salto"' : ""}>${esc(m.t)}</h2>${m.html}`).join("")}</div>`;
  openPrint(`Manual del Centro Financiero ${CONFIG.VERSION}`, body);
}
