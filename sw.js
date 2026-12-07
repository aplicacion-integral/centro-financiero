// Service worker: la aplicación abre y funciona sin conexión. Los datos van en IndexedDB, no aquí.
const CACHE = "cf-2.19.0";
const SHELL = ["./", "index.html", "styles.css", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-180.png", "fonts/ehu-sans.woff", "fonts/ehu-sans-bold.woff", "fonts/ehu-sans-italic.woff",
  "js/app.js", "js/splash.js", "js/auth.js", "js/auth-ms.js", "js/auth-google.js", "js/gdrive.js", "js/nube.js", "js/charts.js", "js/config.js", "js/ctx.js", "js/db.js", "js/engine.js", "js/graph.js", "js/kpis.js", "js/log.js", "js/report.js", "js/store.js", "js/sync.js", "js/archivo.js", "js/adjuntos.js", "js/indices.js", "js/correo.js", "js/hipoteca.js", "js/tendencia.js", "js/plan.js", "js/manual.js", "js/hipotecas-datos.js", "js/ui.js", "js/util.js", "js/versions.js", "js/xlsx.js",
  "js/views/ajustes.js", "js/views/analisis.js", "js/views/anotar.js", "js/views/basedatos.js", "js/views/diario.js", "js/views/home.js", "js/views/indicadores.js", "js/views/inversion.js", "js/views/movimientos.js", "js/views/presupuesto.js", "js/views/hipotecas.js", "js/views/ahorro.js", "js/views/info.js", "js/views/menu.js", "js/views/adjuntos-ui.js"];
// Al instalar una versión nueva se descargan los archivos saltándose la caché del navegador (GitHub Pages la guarda
// hasta 10 minutos); si no, la versión nueva podía quedarse con archivos de la anterior.
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;           // Graph y login: siempre a la red
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request).catch(() => caches.match("index.html"))); return; }
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
