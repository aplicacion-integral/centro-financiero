// Service worker: la aplicación abre y funciona sin conexión. Los datos van en IndexedDB, no aquí.
const CACHE = "cf-2.32.0";
const SHELL = ["./", "index.html", "privacidad.html", "condiciones.html", "demo/demo.xlsx", "js/validar.js", "styles.css", "manifest.webmanifest", "icons/icon.svg?v=2.28.0", "icons/icon-192.png?v=2.28.0", "icons/icon-512.png?v=2.28.0", "icons/maskable-512.png?v=2.28.0", "icons/apple-touch-180.png?v=2.28.0",
  "js/app.js", "js/prefs.js", "js/splash.js", "js/auth.js", "js/auth-ms.js", "js/nube.js", "js/charts.js", "js/config.js", "js/ctx.js", "js/db.js", "js/engine.js", "js/graph.js", "js/kpis.js", "js/log.js", "js/report.js", "js/store.js", "js/sync.js", "js/archivo.js", "js/adjuntos.js", "js/indices.js", "js/correo.js", "js/hipoteca.js", "js/tendencia.js", "js/plan.js", "js/manual.js", "js/hipotecas-datos.js", "js/ui.js", "js/util.js", "js/versions.js", "js/xlsx.js",
  "js/views/ajustes.js", "js/views/analisis.js", "js/views/anotar.js", "js/views/bancos.js", "js/views/basedatos.js", "js/views/diario.js", "js/views/home.js", "js/views/indicadores.js", "js/views/inversion.js", "js/views/movimientos.js", "js/views/presupuesto.js", "js/views/hipotecas.js", "js/views/ahorro.js", "js/views/mes.js", "js/views/importar.js", "js/views/prevision.js", "js/views/metas.js", "js/views/renta.js", "js/views/avisos.js", "js/extracto.js", "js/prevision.js", "js/renta.js", "js/inflacion.js", "js/avisos.js", "js/views/info.js", "js/views/menu.js", "js/views/adjuntos-ui.js", "js/buscar.js", "js/nav.js", "js/tirar.js", "js/prestamo.js", "js/salario.js", "js/situacion.js", "js/vivienda.js", "js/autoimport.js", "js/importacion.js", "js/comercios.js", "js/numeros.js", "js/extracto-pdf.js", "js/vendor/pdfjs/pdf.min.js", "js/vendor/pdfjs/pdf.worker.min.js", "js/vendor/pdfjs/LICENSE.txt", "js/views/salario.js", "js/prestamos-datos.js", "js/views/prestamos.js", "js/ipc.js"];
// Al instalar una versión nueva se descargan los archivos saltándose la caché del navegador (GitHub Pages la guarda
// hasta 10 minutos); si no, la versión nueva podía quedarse con archivos de la anterior.
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
// Al activarse solo se borran las cachés propias de versiones anteriores (prefijo «cf-»): en GitHub Pages el origen se
// comparte con las demás aplicaciones de la organización y sus cachés no son nuestras.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("cf-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;           // Graph y login: siempre a la red
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }).then((h) => h || caches.match("index.html")))); return; }
  e.respondWith(caches.match(e.request).then((hit) => {
    // La caché lleva el número de versión: lo que está en ella no cambia hasta la siguiente versión, así que se sirve
    // directamente sin volver a pedirlo a la red (antes cada recurso se revalidaba en cada carga)
    if (hit) return hit;
    return fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; });
  }));
});
