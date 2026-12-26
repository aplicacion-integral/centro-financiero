// Búsqueda global del menú principal: secciones (con sinónimos), cuentas, activos de inversión, conceptos y clasificaciones,
// suscripciones, metas de ahorro, movimientos (texto e importes) y apartados del manual y de «Más información».
// · Insensible a mayúsculas y tildes; con varias palabras, deben aparecer todas; un número busca también importes.
// · El índice se construye una vez por cada estado de los datos (S.E / S.recs) y se reutiliza mientras no cambien.
// · Todo texto que sale hacia innerHTML pasa por esc(); la búsqueda no usa expresiones regulares construidas con la consulta.
import { esc, eur, seur, fdate, num, round2 } from "./util.js";
import { S } from "./ctx.js";
import { LISTAS } from "./db.js";
import { MANUAL, SOBRE, DERECHOS } from "./manual.js";

// ------------------------------------------------------------------ normalización
const DIAC = /[̀-ͯ]/g;
export const norm = (s) => String(s ?? "").normalize("NFD").replace(DIAC, "").toLowerCase();
// Normaliza carácter a carácter y guarda, para cada carácter normalizado, su posición en el texto original (para resaltar)
function normMap(s) {
  s = String(s ?? ""); let out = ""; const map = [];
  for (let i = 0; i < s.length; i++) { const n = s[i].normalize("NFD").replace(DIAC, "").toLowerCase(); out += n; for (let k = 0; k < n.length; k++) map.push(i); }
  map.push(s.length); return { out, map };
}
// Plural sencillo: «acciones» → «accion», «bancos» → «banco», «fondos» → «fondo»
const raiz = (t) => (t.length < 4 ? null : /[^aeiou]es$/.test(t) ? t.slice(0, -2) : t.endsWith("s") ? t.slice(0, -1) : null);
const NUMERO = /^[-+−]?\d[\d.,]*\s*€?$/;
function tokens(q) {
  const crudos = String(q ?? "").trim().split(/\s+/).filter((c) => c && c !== "€").slice(0, 8), vistos = new Set(), out = [];
  for (const c of crudos) {
    const t = norm(c); if (!t || vistos.has(t)) continue; vistos.add(t);
    const o = { t, r: raiz(t), n: null };
    if (NUMERO.test(c)) {   // importe: «12,50», «12.5», «-30», «1.234,56», «30 €»
      const s = c.replace(/€/g, "").replace(/\s/g, "").replace("−", "-"), v = num(s);
      if (v != null) { const signo = /^-/.test(s) ? -1 : /^\+/.test(s) ? 1 : 0, abs = Math.abs(v);
        const miles = /^[-+]?[1-9]\d{0,2}(\.\d{3})+$/.test(s), dec = !miles && /[.,]\d+$/.test(s);
        o.n = { c: Math.round(abs * 100), entero: !dec, e: Math.trunc(abs), signo }; }
    }
    out.push(o);
  }
  return out;
}
const tieneTok = (hay, k) => hay.includes(k.t) || (k.r != null && hay.includes(k.r));
// ¿Coincide un importe (en euros, con signo si lo tiene) con un token numérico?
function importeOk(k, v, conSigno) {
  if (!k.n || v == null || !isFinite(v)) return false;
  if (k.n.signo && conSigno && Math.sign(v) !== k.n.signo) return false;
  const a = Math.abs(v); return k.n.entero ? Math.trunc(a + 1e-9) === k.n.e : Math.round(a * 100) === k.n.c;
}

// ------------------------------------------------------------------ sinónimos de las secciones (clave del menú → palabras)
// Desde la 2.27 las secciones son las pestañas de las seis entradas (js/nav.js); se conservan todos los sinónimos y se añaden
// los nombres de las pantallas antiguas («vista mensual», «base de datos», «diario», «indicadores», «periódicos»…) para encontrarlas.
const SIN = Object.assign(Object.create(null), {
  inicio: "resumen portada principal informe economico pdf resumen general", anotar: "nuevo nueva anotar gasto ingreso traspaso apunte compra pago",
  registro: "movimientos apuntes registro contable historico extracto", mes: "mensual meses mes calendario vista mensual",
  importar: "extracto extractos csv pdf excel norma 43 n43 banco fichero archivo reglas importacion automatica duplicados deshacer lote pendiente de revisar soltar", avisos: "alertas notificaciones campana vencimientos",
  misbancos: "banco bancos cuentas cuenta entidad entidades movimientos de una cuenta por banco historial saldo tras cada movimiento anotar importar en una cuenta extracto",
  general: "categorias gastos ingresos analisis general grafico", bancos: "banco bancos cuentas saldos saldo entidad entidades",
  patrimonio: "evolucion riqueza total neto", indicadores: "ipc inflacion precios provincia provincial indicadores salud financiera ratios kpi colchon emergencia tasa ahorro cuadro de mando tendencia",
  presupuesto: "presupuesto previsto gastos previstos 50/30/20", ahorro: "ahorrar apartar plan de ahorro metas objetivo objetivos meta hucha", metas: "objetivo objetivos meta hucha",
  prevision: "futuro saldo previsto 90 dias prevision recibos recibo periodicos pagos periodicos suscripciones domiciliaciones", periodicos: "recibos recibo domiciliaciones cargos repetidos recurrentes fijos periodicos",
  inversion: "acciones accion fondos fondo indexado cripto criptomonedas bitcoin bolsa etf cartera broker valores dividendos plan pensiones",
  prestamos: "prestamo prestamos credito creditos financiar financiacion coche cuota tae tin endeudamiento capacidad cuanto puedo pedir amortizacion",
  salario: "subida salarial sueldo salario nomina nominas nomina 2027 paga pagas extra extras bruto neto ipc 85 convenio revision salarial irpf retencion aumento",
  hipotecas: "hipoteca hipotecas gestiones hipotecarias euribor prestamo vivienda casa piso tipo interes cuota amortizacion que casa me puedo permitir cuanto me prestan prestar comprar compra precio maximo cuanto necesito ahorrar ahorro necesario entrada gastos de compra notaria registro tasacion itp",
  renta: "hacienda irpf declaracion impuestos fiscal resumen para la renta", cuentas: "banco bancos efectivo broker brokeres tarjeta tarjetas monedero base de datos alta cuenta",
  conceptos: "conceptos categorias clasificacion base de datos", suscripciones: "suscripcion netflix spotify cuotas recurrentes base de datos",
  diario: "actividad historial registro de cambios log diario del sistema", sincro: "onedrive sincronizar sincronizacion nube microsoft dispositivos restablecer conexion cuenta vinculada archivo compactar diario",
  ajustes: "configuracion preferencias opciones", clasif: "categorias naturaleza grupo periodicidad transaccion tipos base de datos clasificaciones",
  ipc: "ipc inflacion precios provincia provincial indice consumo ine mes",
  activos: "acciones fondos cripto isin ticker valores base de datos", ayuda: "ayuda manual guia versiones novedades historial sobre privacidad condiciones derechos mas informacion",
  copia: "copia copias seguridad backup respaldo restaurar recuperar exportar exportacion descargar datos json importar copia guardar",
  pdfinicio: "informe informes pdf imprimir impresion economico anual enviar correo email",
  pdfdiario: "informe informes pdf imprimir actividad diario enviar correo",
  pdfmanual: "manual pdf imprimir descargar ayuda",
  apariencia: "apariencia tema temas modo oscuro claro noche colores discreto ocultar importes esconder privacidad ojo difuminar",
  sesion: "cerrar sesion salir desconectar logout cuenta microsoft iniciar sesion entrar",
  excel: "excel xlsx libro importar libro centro de control financiero historico",
  reglas: "reglas importacion extractos extracto banco automaticas",
  traspasos: "traspasos traspaso transferencias entre cuentas concepto salida entrada",
  pantallainicio: "pantalla inicio arranque abrir menu al abrir",
  dispositivo: "dispositivo nombre movil portatil este dispositivo", versiones: "novedades cambios version versiones actualizacion actualizar", manual: "ayuda guia instrucciones como manual pdf",
  info: "acerca autor sobre la herramienta", privacidad: "datos personales rgpd proteccion", condiciones: "terminos uso legal licencia",
});
// Destinos que no son mosaicos del menú (si menu.js ya los pasa con el mismo href, no se repiten)
const EXTRA = [
  // Funciones concretas que el usuario busca por su nombre (llevan a la pantalla donde están)
  { k: "copia", ico: "sincro", titulo: "Copia de seguridad", sub: "", desc: "Ajustes › General › Este dispositivo: descargar o restaurar una copia (JSON)", href: "#/ajustes/general" },
  { k: "pdfinicio", ico: "inicio", titulo: "Informe económico en PDF", sub: "", desc: "Inicio › Resumen › botón «Informe PDF» (también se puede enviar al correo)", href: "#/inicio/resumen" },
  { k: "pdfdiario", ico: "diario", titulo: "Diario: informe PDF de actividad", sub: "", desc: "Ajustes › Sincronización y diario › «Descargar informe PDF»", href: "#/ajustes/sincronizacion/diario" },
  { k: "pdfmanual", ico: "diario", titulo: "Manual en PDF", sub: "", desc: "Más información › Manual › «Descargar en PDF»", href: "#/info/manual" },
  { k: "apariencia", ico: "sincro", titulo: "Apariencia: tema y modo discreto", sub: "", desc: "Ajustes › General › Apariencia (claro, oscuro, ocultar importes)", href: "#/ajustes/general" },
  { k: "sesion", ico: "sincro", titulo: "Cerrar o iniciar sesión", sub: "", desc: "Ajustes › Sincronización y diario › Cuenta vinculada", href: "#/ajustes/sincronizacion" },
  { k: "excel", ico: "importar", titulo: "Importar desde el libro de Excel", sub: "", desc: "Ajustes › General › Importar desde el libro de Excel", href: "#/ajustes/general" },
  { k: "reglas", ico: "importar", titulo: "Reglas de importación de extractos", sub: "", desc: "Movimientos › Importar, al pie de la pantalla", href: "#/movimientos/importar" },
  { k: "traspasos", ico: "sincro", titulo: "Traspasos entre cuentas", sub: "", desc: "Ajustes › General › conceptos de salida y entrada", href: "#/ajustes/general" },
  { k: "pantallainicio", ico: "sincro", titulo: "Pantalla al abrir la aplicación", sub: "", desc: "Ajustes › General › Pantalla de inicio (menú principal o resumen)", href: "#/ajustes/general" },
  { k: "dispositivo", ico: "sincro", titulo: "Nombre de este dispositivo", sub: "", desc: "Ajustes › General › Este dispositivo", href: "#/ajustes/general" },
  // Pantallas de antes de la 2.27 que ahora son una sección de una pestaña: se encuentran por su nombre de siempre
  { k: "periodicos", ico: "periodicos", titulo: "Recibos y pagos periódicos", sub: "", desc: "Planificar › Próximos pagos (antes «Pagos periódicos»)", href: "#/planificar/pagos/periodicos" },
  { k: "suscripciones", ico: "suscripciones", titulo: "Mis suscripciones", sub: "", desc: "Planificar › Próximos pagos (antes Base de datos › Suscripciones)", href: "#/planificar/pagos/suscripciones" },
  { k: "ipc", ico: "indicadores", titulo: "IPC de su provincia", sub: "", desc: "Análisis › Salud financiera · índice e inflación del mes elegido (INE)", href: "#/analisis/salud" },
  { k: "metas", ico: "metas", titulo: "Metas de ahorro", sub: "", desc: "Planificar › Ahorro y metas", href: "#/planificar/ahorro/metas" },
  { k: "diario", ico: "diario", titulo: "Diario del sistema", sub: "", desc: "Ajustes › Sincronización y diario", href: "#/ajustes/sincronizacion/diario" },
  { k: "versiones", ico: "diario", titulo: "Historial de versiones", sub: "", desc: "Ajustes › Ayuda · novedades de cada versión", href: "#/ajustes/ayuda/versiones" },
  { k: "manual", ico: "diario", titulo: "Más información", sub: "Manual de uso", desc: "Guía completa de la aplicación", href: "#/info/manual" },
  { k: "info", ico: "diario", titulo: "Más información", sub: "Sobre la herramienta", desc: "Qué es y quién la ha hecho", href: "#/info/sobre" },
  { k: "privacidad", ico: "diario", titulo: "Más información", sub: "Política de privacidad", desc: "", href: "#/info/privacidad" },
  { k: "condiciones", ico: "diario", titulo: "Más información", sub: "Condiciones del servicio", desc: "", href: "#/info/condiciones" },
];
const ICOS = new Set(["inicio", "anotar", "registro", "misbancos", "general", "bancos", "patrimonio", "inversion", "presupuesto", "ahorro", "indicadores", "hipotecas", "cuentas", "conceptos",
  "suscripciones", "diario", "mes", "importar", "prevision", "periodicos", "metas", "renta", "avisos", "sincro", "activos", "clasif", "ajustes", "ayuda", "prestamos", "salario"]);

// ------------------------------------------------------------------ índice
const texto = (html) => String(html).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// Trocea un HTML del manual por sus títulos (h2/h3): cada apartado es un resultado
function apartados(html, capitulo, href, out) {
  const partes = String(html).split(/<h[23][^>]*>/i);
  const intro = texto(partes[0]); if (intro) out.push({ titulo: capitulo, sub: "", cuerpo: intro, href });
  for (const p of partes.slice(1)) { const [h, ...resto] = p.split(/<\/h[23]>/i); const titulo = texto(h); if (!titulo) continue;
    out.push({ titulo, sub: capitulo, cuerpo: texto(resto.join(" ")), href }); }
}
let AYUDA = null;
function ayuda() {
  if (AYUDA) return AYUDA;
  const xs = [];
  try {
    apartados(SOBRE, "Sobre la herramienta", "#/info/sobre", xs);
    for (const m of MANUAL) apartados(m.html, m.t, "#/info/manual", xs);
    apartados(DERECHOS, "Derechos y licencias", "#/info/derechos", xs);
  } catch (e) { console.error(e); }
  return (AYUDA = xs.map((x) => ({ ...x, sub: x.sub ? `Manual · ${x.sub}` : "Más información", ico: "diario", edit: null, nt: norm(x.titulo), hay: norm(`${x.titulo} ${x.sub} ${x.cuerpo}`), nc: norm(x.cuerpo) })));
}

let IDX = null;   // { E, recs, n, fichas: {grupo: [...]}, movs: [...] }
function ficha(o) { return { ...o, nt: norm(o.titulo), hay: norm([o.titulo, ...(o.extra || [])].join(" ")) }; }
function indice() {
  const E = S.E, cat = S.cat;
  if (IDX && IDX.E === E && IDX.recs === S.recs && IDX.n === S.recs.length) return IDX;
  const G = { cuentas: [], inversion: [], conceptos: [], suscripciones: [], metas: [] };
  if (E && cat) {
    for (const c of E.cuentas || []) { const bro = c.tipoCuenta === "Corretaje";
      G.cuentas.push(ficha({ titulo: c.nombre, sub: [c.tipoCuenta, c.entidad, c.estado && c.estado !== "Activa" ? c.estado : ""].filter(Boolean).join(" · "), meta: eur(c.saldo),
        href: bro ? "#/inversion/cartera" : `#/movimientos/bancos/${encodeURIComponent(c.id)}`, ico: bro ? "inversion" : "misbancos", extra: [c.entidad, c.tipoCuenta, c.notas, bro ? "broker corretaje inversion" : c.tipoCuenta === "Efectivo" ? "efectivo metalico" : "cuenta bancaria banco"] })); }
    let pos = []; try { pos = E.positions(); } catch (e) { console.error(e); }
    for (const a of pos) G.inversion.push(ficha({ titulo: a.nombre, sub: [a.tipoActivo, a.cuenta, a.identificador, a.estado].filter(Boolean).join(" · "), meta: eur(a.valor),
      href: "#/inversion/cartera", ico: "inversion", extra: [a.tipoActivo, a.cuenta, a.identificador, a.notas, "activo inversion"] }));
    const usos = new Map((E.conceptos || []).map((c) => [c.nombre, c.usos]));
    for (const c of cat.conceptos) { const u = usos.get(c.nombre);
      G.conceptos.push(ficha({ titulo: c.nombre, sub: ["Concepto", c.transaccion, c.categoria].filter(Boolean).join(" · "), meta: u ? `${u.toLocaleString("es-ES")} mov.` : "",
        href: "#/ajustes/conceptos", ico: "conceptos", extra: [c.transaccion, c.categoria, c.naturaleza, c.tipoOp, c.grupo, c.periodicidad, c.descripcion, c.notas, "concepto"] })); }
    for (const l of Object.keys(LISTAS)) for (const c of cat.clasif[l] || [])
      G.conceptos.push(ficha({ titulo: c.nombre, sub: LISTAS[l].s, meta: "", href: `#/ajustes/clasificaciones/${l}`, ico: "conceptos", extra: [LISTAS[l].s, LISTAS[l].t, c.descripcion] }));
    for (const s of E.suscripciones || cat.suscripciones) G.suscripciones.push(ficha({ titulo: s.nombre, sub: ["Suscripción", s.pago, s.estado].filter(Boolean).join(" · "), meta: s.cuantia ? eur(s.cuantia) : "",
      href: "#/planificar/pagos/suscripciones", ico: "suscripciones", importe: Number(s.cuantia) || null, extra: [s.concepto, s.cuenta, s.pago, s.estado, s.notas, "suscripcion"] }));
    for (const m of cat.ajustes?.metas?.lista || []) if (m && m.nombre) G.metas.push(ficha({ titulo: m.nombre, sub: `Meta de ahorro${m.fecha ? " · para el " + fdate(m.fecha) : ""}`, meta: m.objetivo ? eur(m.objetivo) : "",
      href: "#/planificar/ahorro/metas", ico: "metas", importe: Number(m.objetivo) || null, extra: [...(Array.isArray(m.cuentas) ? m.cuentas : []), "meta ahorro objetivo"] }));
    // Movimientos, operaciones y valoraciones, del más reciente al más antiguo. Para que buscar entre decenas de miles sea
    // rápido, sus textos se guardan en una sola cadena (separados por saltos de línea) en la que se busca con indexOf, y los
    // importes en tablas numéricas: céntimos en valor absoluto y signo (0 si el importe no tiene signo, p. ej. una valoración).
    const xs = [];
    for (const x of E.L || []) { const r = x.r;
      xs.push({ st: x.st, id: x.id, titulo: r.titulo || x.concepto, sub: `${x.concepto} · ${x.cuenta} · ${fdate(x.fecha)}`, meta: !x.sen ? "" : seur(x.flow),
        a: x.sen ? x.flow : Number(x.imp) || 0, sg: x.sen ? Math.sign(x.flow) : 0, ico: "registro", hay: `${r.titulo || ""} ${x.concepto} ${x.cuenta} ${x.categoria} ${x.tr} ${r.notas || ""}` }); }
    for (const o of E.ops || []) xs.push({ st: o.st, id: o.id, titulo: `${o.operacion} · ${o.activo}`, sub: `Inversión · ${o.cuenta} · ${fdate(o.fecha)}`, meta: eur(o.importe),
      a: Number(o.importe) || 0, sg: o.operacion === "Compra" ? -1 : o.operacion === "Venta" ? 1 : 0, ico: "inversion", hay: `${o.operacion} ${o.activo} ${o.cuenta} ${o.notas || ""} inversion operacion` });
    for (const o of E.vals || []) xs.push({ st: o.st, id: o.id, titulo: `Valoración · ${o.activo || "Total de la cuenta"}`, sub: `${o.cuenta} · ${fdate(o.fecha)}`, meta: eur(o.valor),
      a: Number(o.valor) || 0, sg: 0, ico: "inversion", hay: `valoracion ${o.activo || "total de la cuenta"} ${o.cuenta} ${o.notas || ""}` });
    xs.sort((a, b) => b.st - a.st);
    const n = xs.length, off = new Int32Array(n + 1), cts = new Float64Array(n), sg = new Int8Array(n), partes = new Array(n);
    let pos0 = 0;
    for (let i = 0; i < n; i++) { const h = norm(xs[i].hay).replace(/\n/g, " ") + "\n"; off[i] = pos0; pos0 += h.length; partes[i] = h; cts[i] = Math.round(Math.abs(xs[i].a) * 100); sg[i] = xs[i].sg; xs[i].hay = null; }
    off[n] = pos0;
    IDX = { E, recs: S.recs, n: S.recs.length, G, movs: xs, M: { txt: partes.join(""), off, cts, sg } };
  } else IDX = { E, recs: S.recs, n: S.recs.length, G, movs: [], M: { txt: "", off: new Int32Array(1), cts: new Float64Array(0), sg: new Int8Array(0) } };
  return IDX;
}

// ------------------------------------------------------------------ búsqueda
const MAX = 6, MAXMOV = 10;
// Relevancia (menor = mejor): 0 el título empieza por la consulta · 1 todas las palabras en el título y alguna al principio de
// una palabra · 2 todas en el título · 3 en el resto de datos (descripción, sinónimos, cuenta, texto del manual…)
function puntua(nt, kq, ks) {
  if (nt.startsWith(kq)) return 0;
  if (!ks.every((k) => tieneTok(nt, k))) return 3;
  return ks.some((k) => nt.startsWith(k.t) || nt.includes(" " + k.t) || (k.r && (nt.startsWith(k.r) || nt.includes(" " + k.r)))) ? 1 : 2;
}
function filtra(xs, ks, kq, max, conImporte) {
  const ok = [];
  xs.forEach((x, i) => { if (ks.every((k) => tieneTok(x.hay, k) || (conImporte && importeOk(k, x.importe, false)))) ok.push({ x, i, p: puntua(x.nt, kq, ks) }); });
  ok.sort((a, b) => a.p - b.p || a.i - b.i);
  return { n: ok.length, items: ok.slice(0, max).map((o) => o.x) };
}
const item = (x) => ({ titulo: String(x.titulo ?? ""), sub: String(x.sub ?? ""), meta: String(x.meta ?? ""), href: String(x.href ?? "#/menu"), edit: x.edit ?? null, ico: ICOS.has(x.ico) ? x.ico : "general" });
function fragmento(x, ks) {   // trozo del texto del manual alrededor de la primera coincidencia (solo texto; se escapa al pintar)
  let i = -1; for (const k of ks) { i = x.nc.indexOf(k.t); if (i < 0 && k.r) i = x.nc.indexOf(k.r); if (i >= 0) break; }
  if (i < 0) return x.sub;
  const a = Math.max(0, i - 40), b = Math.min(x.cuerpo.length, i + 70);   // NFD puede desplazar algún carácter: es solo orientativo
  return `${x.sub} — ${a ? "…" : ""}${x.cuerpo.slice(a, b).trim()}${b < x.cuerpo.length ? "…" : ""}`;
}

// Marca (1) los movimientos que contienen todas las palabras (o, si son números, tienen ese importe)
function coinciden(M, ks) {
  const n = M.cts.length, off = M.off, txt = M.txt; let acc = null;
  const busca = (t, f) => { let i = txt.indexOf(t);
    while (i >= 0) { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (off[m] <= i) lo = m; else hi = m - 1; }   // movimiento que contiene la posición i
      f[lo] = 1; i = txt.indexOf(t, off[lo + 1]); } };
  for (const k of ks) {
    const f = new Uint8Array(n);
    busca(k.t, f); if (k.r) busca(k.r, f);
    if (k.n) { const { c, entero, e, signo } = k.n;
      for (let i = 0; i < n; i++) { if (f[i]) continue; if (signo && M.sg[i] && M.sg[i] !== signo) continue; if (entero ? Math.floor(M.cts[i] / 100) === e : M.cts[i] === c) f[i] = 1; } }
    if (acc) for (let i = 0; i < n; i++) acc[i] &= f[i]; else acc = f;
  }
  return acc || new Uint8Array(n);
}

// Consulta demasiado corta: menos de 2 caracteres y no es un número
export const corta = (q) => { const ks = tokens(q); return ks.length > 0 && ks.map((k) => k.t).join("").length < 2 && !ks.some((k) => k.n); };

export function buscar(q, { secciones = [] } = {}) {
  const ks = tokens(q), kq = ks.map((k) => k.t).join(" ");
  const vacio = { total: 0, grupos: [] };
  if (!ks.length) return vacio;
  if (corta(q)) return { ...vacio, corta: true };
  const grupos = [];
  const pon = (id, titulo, r) => { if (r.n) grupos.push({ id, titulo, n: r.n, items: r.items.map(item) }); };

  // Secciones del menú (y destinos extra), con sus sinónimos
  const vistos = new Set(), secs = [];
  for (const s of [...(Array.isArray(secciones) ? secciones : []), ...EXTRA]) {
    if (!s) continue; const titulo = s.sub ? `${s.titulo} · ${s.sub}` : String(s.titulo ?? ""), clave = `${s.href}|${norm(titulo)}`;
    if (vistos.has(clave)) continue; vistos.add(clave);
    secs.push({ titulo, sub: s.desc || "", meta: "", href: s.href, edit: null, ico: s.ico || s.k, nt: norm(titulo), hay: norm(`${titulo} ${s.desc || ""} ${SIN[s.k] || ""}`) });
  }
  pon("secciones", "Secciones", filtra(secs, ks, kq, MAX));

  const I = indice();
  pon("cuentas", "Cuentas", filtra(I.G.cuentas, ks, kq, MAX));
  pon("inversion", "Inversión", filtra(I.G.inversion, ks, kq, MAX));
  pon("conceptos", "Conceptos y clasificaciones", filtra(I.G.conceptos, ks, kq, MAX));
  pon("suscripciones", "Suscripciones", filtra(I.G.suscripciones, ks, kq, MAX, true));
  pon("metas", "Metas de ahorro", filtra(I.G.metas, ks, kq, MAX, true));

  // Movimientos: ya están del más reciente al más antiguo; se cuentan todos y se guardan los primeros
  let n = 0; const movs = [];
  if (I.movs.length) {
    const ok = coinciden(I.M, ks);
    for (let i = 0; i < ok.length; i++) if (ok[i] && ++n <= MAXMOV) { const x = I.movs[i]; movs.push({ titulo: x.titulo, sub: x.sub, meta: x.meta, href: `#/editar/${encodeURIComponent(x.id)}`, edit: x.id, ico: x.ico }); }
  }
  pon("movimientos", "Movimientos", { n, items: movs });

  const ay = filtra(ayuda(), ks, kq, MAX);
  pon("ayuda", "Ayuda y manual", { n: ay.n, items: ay.items.map((x) => ({ ...x, sub: puntua(x.nt, kq, ks) < 3 ? x.sub : fragmento(x, ks) })) });

  return { total: grupos.reduce((s, g) => s + g.n, 0), grupos };
}

// ------------------------------------------------------------------ HTML
// Resalta en el título las palabras buscadas: se localizan en el texto normalizado y se trasladan al original; cada trozo
// se escapa por separado (también el que va dentro de <mark>).
export function resaltar(titulo, q) {
  const s = String(titulo ?? ""), ks = tokens(q); if (!ks.length) return esc(s);
  const { out, map } = normMap(s), rs = [];
  for (const k of ks) for (const t of [k.t, k.r]) { if (!t) continue; let i = out.indexOf(t); while (i >= 0) { rs.push([map[i], map[i + t.length - 1] + 1]); i = out.indexOf(t, i + t.length); } }
  if (!rs.length) return esc(s);
  rs.sort((a, b) => a[0] - b[0]); const m = [];
  for (const r of rs) { const u = m[m.length - 1]; if (u && r[0] <= u[1]) u[1] = Math.max(u[1], r[1]); else m.push([...r]); }
  let h = "", p = 0; for (const [a, b] of m) { h += esc(s.slice(p, a)) + `<mark>${esc(s.slice(a, b))}</mark>`; p = b; }
  return h + esc(s.slice(p));
}
export function htmlResultados(res, q, ico) {
  const qq = String(q ?? "").trim();
  if (corta(qq)) return `<p class="bs-vacio">Escriba al menos dos letras.</p>`;
  if (!res || !res.total) return `<p class="bs-vacio">No hay resultados para «${esc(qq)}».</p>`;
  const icono = (k) => { try { return typeof ico === "function" ? String(ico(ICOS.has(k) ? k : "general", 20)) : ""; } catch { return ""; } };
  const n = (x) => Number(x).toLocaleString("es-ES");
  const it = (x) => `<a class="bs-it" href="${esc(x.href)}"${x.edit != null ? ` data-edit="${esc(x.edit)}"` : ""}><span class="bs-ico">${icono(x.ico)}</span><span class="bs-txt"><b>${resaltar(x.titulo, qq)}</b><small>${esc(x.sub)}</small></span><span class="bs-meta">${esc(x.meta)}</span></a>`;
  return `<div class="bs"><p class="bs-tot">${n(res.total)} resultado${res.total === 1 ? "" : "s"} para «${esc(qq)}»</p>${res.grupos.map((g) =>
    `<section class="bs-g"><h2 class="bs-gh">${esc(g.titulo)} <span class="bs-n">${n(g.n)}</span></h2><div class="bs-list">${g.items.map(it).join("")}</div>${g.n > g.items.length ? `<p class="bs-mas">y ${n(g.n - g.items.length)} más…</p>` : ""}</section>`).join("")}</div>`;
}
