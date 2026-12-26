// Importación automática de extractos (2.31.0): orquesta la lectura (extracto.js), las decisiones (autoimport.js) y el guardado.
// Cada archivo (o cada cuenta de un Norma 43) es un lote con identificador: sus registros llevan «lote» y el ajuste «extractos»
// guarda el resumen del lote (lo descartado y su motivo, lo modificado y cómo estaba, lo aprendido) para poder deshacerlo, también en
// otro dispositivo tras sincronizar. Los campos nuevos son opcionales: la 2.30.x los ignora sin rechazar los registros.
// Todo lo que escribe pasa por una fila (enFila): dos acciones a la vez se hacen una tras otra (S3-14).
import { round2, uid } from "./util.js";
import { S, ctx } from "./ctx.js";
import { store } from "./store.js";
import { buildCatalog, effects, cascadeRename } from "./db.js";
import { limpiarRegistro } from "./numeros.js";
import { engine } from "./engine.js";
import { leerArchivo, huella, huellaLarga, normTexto, sinNumeros } from "./extracto.js";
import { PEND, RE_FIJO, esPendiente, MAX_LOTES, MAX_DESCARTES, LOTES_DETALLE, MAX_FORMATOS, bloquesDe, elegirCuenta, marcarDups, comprobarSaldo, senalaPorSaldo, tramosDe, preparar, clasificar, aprender, mismaDescripcion, buscarPareja, pruebaDeTraspaso,
  nombraCuenta, esTransferencia, esGenerico, transferenciaGenerica, anteriorIgual, reglaImporte, evaluar, lado, mismoAMano, clavesDe, claveCuenta, nuevaSal, porImporteYDia } from "./autoimport.js";
import { porComercio } from "./comercios.js";
import { auth } from "./auth.js";
import { logEvent } from "./log.js";

export const MAX_ARCHIVOS = 20;
const MAX_MODIFICADOS = 500, NOTA_COMERCIO = "Clasificado por el comercio";
// notas que pone la importación: se quitan cuando dejan de ser ciertas
const notaAuto = (t) => t === NOTA_COMERCIO || /^(Posible traspaso|Sugerencia: antes)/.test(t || "");
const cache = new Map();   // lote → { bloque, archivo, formato } mientras dure la sesión (para «importar en otra cuenta»)
export const bloqueDeLote = (id) => cache.get(id) || null;
const espera = new Map();   // archivos sin cuenta segura, a la espera de que el usuario la diga: no se ha anotado nada de ellos (R1)
export const enEspera = () => [...espera].map(([id, x]) => ({ id, archivo: sinNumeros(x.archivo), n: x.bloque.movs.length, desde: x.desde, hasta: x.hasta, motivo: x.motivo, propuesta: x.propuesta || "", saldoFin: x.bloque.saldoFin ?? null, parte: x.bloque.parte || "" }));
let fila = Promise.resolve();
// Constancia de lo que un extracto ya encontró anotado (S5-01): 8 cifras hexadecimales por movimiento descartado, calculadas con el identificador del
// registro que ya estaba. Con ella se sabe, al deshacer otra importación, qué movimientos traía también esta. Se guarda completa o no se guarda:
// si entre todos los lotes pasan de MAX_VISTOS caracteres, los más antiguos se quedan sin constancia, y al deshacer se avisa
const MAX_VISTOS = 200000, MAX_PROPIOS = 300;
const marcaDe = (id) => { let h = 0x811c9dc5; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, "0"); };
const conConstancia = (lotes) => { let n = 0; return lotes.map((L) => { if (!L.vistos) return L; n += L.vistos.length; if (n <= MAX_VISTOS) return L; const { vistos, propios, ...o } = L; return o; }); };
const enFila = (fn) => { const p = fila.then(fn, fn); fila = p.catch(() => {}); return p; };

// Números de cuenta aprendidos (S4-04): la sal y las comprobaciones se guardan solo en este dispositivo (meta «cuentasBanco»), nunca en el ajuste que
// se sincroniza ni en la copia de seguridad; en otro dispositivo se pregunta una vez. Dentro se guarda el identificador de la cuenta, no su nombre.
// lotes: lo que enseñó cada importación, para olvidarlo al deshacerla
let LOC = { sal: "", ibans: {}, lotes: {} };
const CLAVE_LOC = "cuentasBanco", cambia = (v, f) => (Array.isArray(v) ? v.map(f).filter(Boolean) : f(v));
const idDe = (n) => S.cat?.cuenta.get(n)?.id || "", nombreDe = (id) => S.recs.find((r) => r.id === id && r.tipo === "cuenta" && !r.anulado)?.nombre || "";
const convierte = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, cambia(v, f)]).filter(([, v]) => v && v.length));
async function leeCuentas() { let v = null; try { v = await store.getMeta(CLAVE_LOC); } catch {} const antes = JSON.stringify(LOC);
  LOC = { sal: v?.sal || "", ibans: convierte(v?.ibans, nombreDe), lotes: v?.lotes || {} }; return JSON.stringify(LOC) !== antes; }
// la pantalla lee en la misma fila: una lectura suelta podía traer lo anterior a un guardado en curso y mostrarlo
export const leerCuentas = () => enFila(leeCuentas);
async function guardarCuentas(x) { LOC = { ...LOC, ...x }; const ks = Object.keys(LOC.lotes); if (ks.length > 60) LOC.lotes = Object.fromEntries(ks.slice(-60).map((k) => [k, LOC.lotes[k]])); await store.setMeta(CLAVE_LOC, { sal: LOC.sal, ibans: convierte(LOC.ibans, idDe), lotes: LOC.lotes }); }
const ajusteDe = (st) => { const { id, tipo, clave, anulado, mod, dev, creado, sal, ibans, ...A } = st.cat.ajustes.extractos || {};
  return { ...A, reglas: A.reglas || [], mapeos: A.mapeos || {}, ibans: LOC.ibans, ultimas: A.ultimas || {}, importes: Array.isArray(A.importes) ? A.importes : [], revisar: !!A.revisar, lotes: Array.isArray(A.lotes) ? A.lotes : [] }; };
const recAjuste = (A) => { const old = S.recs.find((r) => r.id === "aj-extractos"); const { sal, ibans, ...R } = A; return { ...R, id: "aj-extractos", tipo: "ajuste", clave: "extractos", anulado: false, ...(old?.creado ? { creado: old.creado } : {}) }; };
// Solo son de una importación los registros de tipo registro que entraron de un extracto con ese lote (S3-04)
const deLote = (r, id) => r.tipo === "registro" && r.origen === "extracto" && !r.anulado && !!r.lote && (id == null || r.lote === id);
const porId = (...listas) => { const m = new Map(); for (const r of listas.flat()) m.set(r.id, r); return [...m.values()]; };   // de cada registro queda la última versión
// Estado con unos cambios aplicados, sin guardarlos (para deshacer e importar en un único guardado)
const conCambios = (recs) => { const xs = porId(S.recs, recs), cat = buildCatalog(xs); return { recs: xs, cat, E: engine(xs, cat) }; };

// Concepto «Pendiente de revisar» (gasto o ingreso): identificador fijo, para que dos dispositivos no lo creen dos veces (S3-08)
function pendienteDe(signo, st, nuevos) {
  const n = PEND[signo]; if (st.cat.concepto.has(n) || nuevos.some((c) => c.nombre === n)) return n;
  const fijo = signo === "+" ? "c-pendiente-ingreso" : "c-pendiente-gasto", ocupado = st.recs.some((r) => r.id === fijo && !r.anulado);   // ocupado: el usuario le cambió el nombre
  nuevos.push({ id: ocupado ? uid("c") : fijo, tipo: "concepto", nombre: n, transaccion: signo === "+" ? "Ingreso" : "Gasto", sentido: signo === "+" ? "Entrada" : "Salida", estado: "Activo",
    descripcion: "Movimientos importados de un extracto que la aplicación no ha sabido clasificar. Cambie el concepto de cada uno cuando pueda.", anulado: false });
  return n;
}

// Importa varios archivos, uno tras otro (cada uno ve lo que han dejado los anteriores)
// Con «cuenta» (identificador de la cuenta desde la que se importa, 2.32.0) no se busca ni se pregunta de qué cuenta es: se importa en esa. Si algo lo
// contradice o apunta a otra, avisa({ otra, texto }, archivo) decide antes de anotar nada: "otra" (importar en la que parece), "aqui" (en esta de todos modos,
// sin aprender nada de ello) o cualquier otra cosa (no se importa ni queda en espera)
export const importarArchivos = (files, op = {}) => { const lista = [...files]; return enFila(() => importarLista(lista, op)); };
async function importarLista(files, { cuenta = "", avisa = null } = {}) {
  await migrar();
  const lista = files.slice(0, MAX_ARCHIVOS), res = [];
  if (files.length > MAX_ARCHIVOS) res.push({ archivo: `${files.length - MAX_ARCHIVOS} archivos más`, error: `Como mucho ${MAX_ARCHIVOS} archivos a la vez.` });
  // se leen todos y se procesan del más antiguo al más reciente por las fechas de sus movimientos, no por las del archivo (Q-03)
  const cola = [], fechas = (b) => { const fs = b.movs.map((m) => m.fecha).sort(); return `${fs[0]}|${fs.at(-1)}`; };
  for (const f of lista) {
    const nombre = String(f.name || "extracto").slice(0, 400);   // se corta después de quitar los números (S4-09)
    try {
      const lectura = await leerArchivo(f), bloques = bloquesDe(lectura, nombre, ajusteDe(S));
      if (!bloques.length || !bloques.some((b) => b.movs.length)) { res.push({ archivo: sinNumeros(nombre), error: "El archivo no contiene movimientos reconocibles." }); continue; }
      bloques.forEach((b, i) => { if (b.movs.length) cola.push({ b, i, nombre, lectura, mapeos: JSON.stringify(ajusteDe(S).mapeos), orden: fechas(b) }); });
    } catch (e) { res.push({ archivo: sinNumeros(nombre), error: e?.avisado ? "No se ha podido guardar." : sinNumeros(e?.message || String(e)) }); }
  }
  cola.sort((x, y) => (x.orden < y.orden ? -1 : x.orden > y.orden ? 1 : 0));
  for (const x of cola) {
    try { // lo aprendido con los anteriores (columnas) también vale para los siguientes
      if (x.lectura.formato !== "n43" && JSON.stringify(ajusteDe(S).mapeos) !== x.mapeos) x.b = bloquesDe(x.lectura, x.nombre, ajusteDe(S))[x.i];
      const existe = () => { const c = nombreDe(cuenta); if (!c) throw new Error("La cuenta ya no existe."); return c; }, op = {};
      if (cuenta) { const w = await avisoDe(x.b, x.nombre, existe()), r = w ? await avisa?.(w, sinNumeros(x.nombre)) : "";
        if (w && r !== "aqui" && !(r === "otra" && w.otra)) { res.push({ archivo: sinNumeros(x.nombre), omitido: w.texto }); continue; }
        op.forzada = r === "otra" ? w.otra : existe(); op.insiste = r === "aqui"; }
      res.push(await procesarBloque(x.b, x.nombre, x.lectura.formato, op));
    } catch (e) { res.push({ archivo: sinNumeros(x.nombre), error: e?.avisado ? "No se ha podido guardar." : sinNumeros(e?.message || String(e)) }); }
    x.lectura = x.b = null;
  }
  return res;
}

// Lo que dio el banco de un movimiento importado, o anotado a mano y reconocido después por un extracto (Q-12): fecha, importe con signo, texto y saldo tras él
const delBanco = (r) => (r.origen === "extracto" && !(r.contra || (r.confirmada && !r.huella))) || !!r.ligado;
const flujoDe = (cat, r) => { const s = effects(cat, cat.concepto.get(r.concepto) || {}).sen; return s === "Entrada" ? Number(r.importe) : s === "Salida" ? -Number(r.importe) : 0; };
const filaDe = (cat, r) => ({ id: r.id, fk: r.formatoBanco || "", fecha: r.fechaBanco || r.fecha, imp: r.importeBanco ?? flujoDe(cat, r), texto: r.textoBanco || r.titulo || "", saldo: r.saldoBanco ?? null });
// Lo anotado en una cuenta, para buscar duplicados. Lo que entró de un extracto lleva los datos del banco, aunque el usuario los haya cambiado (Q-05), y los de
// ese extracto en «periodo» (Q-01); lo importado sin lote (2.30.x o con revisión), las fechas de todo ello. dia y real: fecha e importe en la aplicación
export function poolDe(cuenta, E, lotes, pareja = () => "") {
  const per = new Map(), pon = (k, f) => { const p = per.get(k); if (!p) per.set(k, { desde: f, hasta: f }); else { if (f < p.desde) p.desde = f; if (f > p.hasta) p.hasta = f; } };
  for (const L of lotes) if (L.cuenta === cuenta && L.desde && L.hasta) per.set(L.id, { id: L.id, desde: L.desde, hasta: L.hasta, saldoAntes: L.saldoAntes ?? null, saldoFin: L.saldo?.saldoFin ?? null, fk: L.fk || "" });
  const xs = E.L.filter((x) => x.cuenta === cuenta).map((x) => { const e = delBanco(x.r), lote = x.r.ligado || x.r.lote || "", fecha = (e && x.r.fechaBanco) || x.fecha; if (e) pon(lote, fecha);
    return { id: x.id, fecha, dia: x.fecha, real: x.flow, flow: e ? x.r.importeBanco ?? x.flow : x.flow, titulo: x.r.titulo || x.concepto, texto: (e && x.r.textoBanco) || x.r.titulo || "", saldo: e ? x.r.saldoBanco ?? null : null, fk: e ? x.r.formatoBanco || "" : "", ext: x.r.ext, huella: x.r.huella, origen: e ? "extracto" : x.r.origen, lote, contra: !e && x.r.origen === "extracto", pareja: pareja(x) }; });
  for (const x of xs) if (x.origen === "extracto" && !x.contra) x.periodo = per.get(x.lote);
  const sin = new Map(); for (const x of xs) if (x.periodo && !x.periodo.id && x.saldo != null) { if (!sin.has(x.fk)) sin.set(x.fk, []); sin.get(x.fk).push(x); }   // de la revisión manual: los días y los saldos se deducen de las filas
  for (const [fk, l] of sin) for (const { filas, ...t } of tramosDe(l)) { const p = { ...t, fk }; for (const x of filas) x.periodo = p; }
  return xs;
}
// Las importaciones vivas de cada cuenta con las filas que listaba cada una: las que anotó y las que ya estaban (constancia)
function lotesConFilas(st, A) {
  const out = new Map(), por = new Map(), suyos = new Map();
  for (const L of A.lotes) { if (L.deshecho || !L.desde) continue; const o = { id: L.id, archivo: L.archivo, desde: L.desde, hasta: L.hasta, saldoAntes: L.saldoAntes ?? null, saldoFin: L.saldo?.saldoFin ?? null, roto: !!L.roto, fk: L.fk || "", fiable: ["elegida", "detectada"].includes(L.origenCuenta), espera: (L.anadidos || 0) + (L.descartadosN || 0), sabe: typeof L.vistos === "string", ...(L.propios ? { propios: new Map(L.propios.map((q) => [q[0], q])) } : {}), filas: [] };
    por.set(L.id, o); if (!out.has(L.cuenta)) out.set(L.cuenta, []); out.get(L.cuenta).push(o); if (L.vistos) { if (!suyos.has(L.cuenta)) suyos.set(L.cuenta, []); suyos.get(L.cuenta).push([o, new Set(L.vistos.match(/.{8}/g))]); } }
  for (const r of st.recs) { if (r.tipo !== "registro" || !out.has(r.cuenta)) continue;
    if (r.anulado) { if (r.lote && por.has(r.lote) && r.origen === "extracto" && r.importeBanco != null) por.get(r.lote).filas.push(filaDe(st.cat, r)); continue; }   // lo borró el usuario, pero el extracto lo listaba
    const x = filaDe(st.cat, r), en = new Set(); if (delBanco(r) && por.has(r.lote)) en.add(por.get(r.lote)); if (r.ligado && por.has(r.ligado)) en.add(por.get(r.ligado));
    const vs = suyos.get(r.cuenta); if (vs) { const k = marcaDe(r.id); for (const [o, s] of vs) if (s.has(k)) en.add(o); for (const o of en) { const q = o.propios?.get(k); o.filas.push(q ? { ...x, saldo: q[1], fecha: q[2] } : x); } } else for (const o of en) o.filas.push(x); }
  for (const o of por.values()) o.completo = o.sabe && o.filas.length >= o.espera * 0.95;
  return out;
}
const evalua = (b, claves, st, A, corretaje = false) => { const origenDe = new Map(A.lotes.map((L) => [L.id, L.origenCuenta])); return evaluar(b, st.cat.cuentas, st.E, { corretaje, lotes: lotesConFilas(st, A), ib: A.ibans, claves, fk: marcaDe(claveFormato(b)), fiable: (r) => !r.lote || ["elegida", "detectada"].includes(origenDe.get(r.lote)) }); };
// Alta y saldo inicial puestos por la aplicación. El ancla es el primer extracto con saldo que se importó: { lote, desde, saldo de partida }. El saldo
// inicial es ese saldo menos lo que hay antes en la cuenta: así importar otro extracto nunca cambia el saldo en las fechas que ya estaban
function capitalDe(ancla, D, xs) { return ancla ? round2(ancla.saldo - xs.reduce((s, x) => s + (!x.miembro && (x.p !== undefined ? lado(x.fecha, D, x.p) : x.fecha < D.desde ? -1 : 0) < 0 ? x.real : 0), 0)) : 0; }
const periodoDe = (L) => ({ desde: L.desde, hasta: L.hasta, saldoAntes: L.saldoAntes ?? null, saldoFin: L.saldo?.saldoFin ?? null });
const claveFormato = (b) => sinNumeros(b.formatoKey).slice(0, 140);
// Marca en movs lo que ya está anotado en la cuenta. La usan igual la importación automática y «Revisar antes de importar» (Q-16). b: { formatoKey, saldoAntes,
// saldoFin, roto }
export function duplicados(b, movs, cuenta, st, A) {
  const tc = st.cat.ajustes.traspaso || {}, tr = (x) => !!x.r.grupo && !!x.concepto && (x.concepto === tc.salida || x.concepto === tc.entrada), porGrupo = new Map(), lotes = A.lotes || [];
  for (const x of st.E.L) if (tr(x)) { if (!porGrupo.has(x.r.grupo)) porGrupo.set(x.r.grupo, []); porGrupo.get(x.r.grupo).push(x); }
  const pool = poolDe(cuenta, st.E, lotes, (x) => (tr(x) ? porGrupo.get(x.r.grupo).find((y) => y.id !== x.id)?.cuenta || "" : ""));
  const { desde, hasta } = movs.reduce((o, m) => ({ desde: m.fecha < o.desde ? m.fecha : o.desde, hasta: m.fecha > o.hasta ? m.fecha : o.hasta }), { desde: "9999-12-31", hasta: "0000-01-01" });
  const D = { desde, hasta, saldoAntes: b.saldoAntes ?? null, saldoFin: b.saldoFin ?? null, fk: marcaDe(claveFormato(b)), roto: b.roto, lotes: lotesConFilas(st, { ...A, lotes }).get(cuenta) || [] };
  marcarDups(movs, pool, cuenta, st.cat.cuentas, D); return { pool, D };
}
// Un bloque (los movimientos de una cuenta de un archivo) → un lote guardado. Con «sustituye», deshace antes ese lote y guarda las
// dos cosas a la vez: o se hace todo o no cambia nada (S3-15)
async function procesarBloque(b, archivo, formato, { forzada = "", sustituye = "", soloSegura = false, insiste = false } = {}) {
  // 1. Lo asíncrono (claves de cuenta y huellas), antes de leer el estado con el que se decide
  await leeCuentas(); const sal = LOC.sal || nuevaSal(), claves = await clavesDe(b.banco, sal), A0 = ajusteDe(S);
  const el = insiste ? { cuenta: forzada, origen: "dudosa", motivo: "elegida por usted, aunque no lo parecía: no se recuerda para otras veces" } : forzada ? { cuenta: forzada, origen: "elegida", motivo: "elegida por usted" }
    : elegirCuenta({ archivo, cabecera: b.cabecera, formatoKey: claveFormato(b), numero: b.numero || !!b.banco.length, ev: evalua(b, claves, S, A0) }, S.cat.cuentas, A0);
  if (soloSegura && el.origen !== "detectada") return null;
  if (!el.cuenta) {   // sin pruebas no se anota nada: se pregunta
    if (!S.cat.cuentas.some((c) => c.estado !== "Baja")) return { archivo: sinNumeros(archivo), error: "No hay ninguna cuenta activa en la que importar el extracto." };
    const fs = b.movs.map((m) => m.fecha).sort(), id = uid("p"); espera.set(id, { bloque: b, archivo, formato, motivo: el.motivo, propuesta: el.propuesta || "", desde: fs[0], hasta: fs.at(-1) });
    return { archivo: sinNumeros(archivo), pregunta: id };
  }
  const cuenta = el.cuenta, leidos = b.movs.length; let movs = b.movs.map((m) => ({ ...m }));
  const rep = Object.create(null), rep2 = Object.create(null), sig = (o, k) => (o[k] = (o[k] || 0) + 1);   // nº de repetición dentro del extracto (las repeticiones son reales)
  await Promise.all(movs.map(async (m) => {
    m.ext = huella(cuenta, m, sig(rep, `${m.fecha}|${m.importe}|${normTexto(m.texto)}`));
    // con el identificador de la cuenta, que no cambia aunque cambie su nombre (Q-05); huellaAnt: la de las primeras 2.31.0, con el nombre
    const n = sig(rep2, `${m.fecha}|${m.importe}|${m.texto.toUpperCase()}`); [m.huella, m.huellaAnt] = await Promise.all([huellaLarga(idDe(cuenta), m, n), huellaLarga(cuenta, m, n)]);
    if (m.nums && esTransferencia(m.texto)) m.claves = await clavesDe(m.nums, sal);
  }));
  // 2. Decisiones, de una vez sobre el mismo estado
  const previo = sustituye ? planDeshacer(sustituye) : null; if (previo?.impide) return { archivo: sinNumeros(archivo), error: previo.impide };
  const st = previo ? conCambios(previo.recs) : { recs: S.recs, cat: S.cat, E: S.E };
  const A = { ...ajusteDe(st), ...(previo ? { ibans: previo.ibans } : {}) }, { cat, E } = st, lote = uid("l"), ahora = new Date().toISOString();
  if (!cat.cuenta.has(cuenta)) return { archivo: sinNumeros(archivo), error: `La cuenta ${cuenta} ya no existe.` };
  const tc = cat.ajustes.traspaso || {}, trasp = (c) => !!c && (c === tc.salida || c === tc.entrada);
  // Alta y saldo inicial (R2). El saldo inicial de la cuenta ya incluye lo anterior a su alta: no se anota otra vez. Si la cuenta está sin
  // estrenar (saldo inicial 0 y nada anotado), se importa todo y el alta y el saldo inicial se ponen según el extracto
  const cta = cat.cuenta.get(cuenta), estrenada = !!Number(cta.capital) || st.recs.some((r) => !r.anulado && (r.tipo === "registro" || r.tipo === "valoracion" || r.tipo === "operacion") && (r.cuenta === cuenta || cat.activo.get(r.activo)?.cuenta === cuenta));
  let viejos = estrenada && cta.alta ? movs.filter((m) => m.fecha < cta.alta) : [], nuevaCta = null;
  const primera = (xs) => xs.reduce((a, m) => (m.fecha < a ? m.fecha : a), "9999-12-31"), ponInicio = (alta, capital, ancla) => ({ ...cta, alta, capital, inicioLote: lote, inicioAuto: { alta, capital, ancla, antes: iniciada(cta) ? cta.inicioAuto.antes : { alta: cta.alta || "" } } });
  // Si el alta y el saldo inicial los puso la aplicación y nadie los ha tocado, un extracto más antiguo también se importa y los dos retroceden: así
  // el resultado no depende del orden (S4-03, Q-03). Se calculan con el «ancla»: el saldo de partida del extracto con saldo más antiguo
  const suma = (xs) => xs.reduce((s, m) => s + m.importe, 0);
  // Una cuenta con extractos previos no cambia de alta ni de saldo inicial por uno que la contradice (Q-09), aunque el usuario la haya elegido: sus movimientos se
  // anotan todos y, si después se deshace o se mueve el que estaba mal, el alta y el saldo inicial se vuelven a calcular con los que quedan
  const ev = forzada ? evalua(b, claves, st, A).get(cuenta) : null, choca = ev?.contra && !ev.enc ? ev.contra : "", auto = estrenada && iniciada(cta) && !choca;
  if (estrenada && iniciada(cta)) viejos = [];
  const anteriores = viejos.length; if (anteriores) movs = movs.filter((m) => m.fecha >= cta.alta);
  if (!movs.length) return { archivo: sinNumeros(archivo), error: `${leidos === 1 ? "El movimiento es anterior" : `Los ${leidos} movimientos son anteriores`} al alta de ${cuenta} (${cta.alta.split("-").reverse().join("/")})${Number(cta.capital) ? `: ya ${leidos === 1 ? "está incluido" : "están incluidos"} en su saldo inicial` : ", y su saldo inicial es 0. Si quiere anotarlos, adelante la fecha de alta de la cuenta"}. No se ha anotado nada.` };
  if (!estrenada && cta.tipoCuenta !== "Corretaje") { const f0 = primera(movs), alta = !cta.alta || f0 < cta.alta ? f0 : cta.alta, capital = b.saldoAntes ?? 0;
    if (alta !== (cta.alta || "") || capital !== (Number(cta.capital) || 0)) nuevaCta = ponInicio(alta, capital, b.saldoAntes == null ? null : { lote, desde: f0, saldo: capital }); }
  const tramo = { saldoFin: b.saldoFin, saldoAntes: b.saldoAntes == null ? null : round2(b.saldoAntes + suma(viejos)) };
  const { pool, D } = duplicados({ ...b, ...tramo }, movs, cuenta, st, A), { desde, hasta, fk } = D;
  // cómo queda la cuenta: lo que hay antes, dentro y después de este extracto
  const cuentas_ = () => { const mios = new Set(movs.map((m) => m.dup?.id).filter(Boolean)), nuevas = movs.filter((m) => !m.dup); let cta_ = nuevaCta;
    if (auto) { const a = anclaDe(cta), ancla = a || (tramo.saldoAntes == null ? null : { lote, desde, saldo: tramo.saldoAntes }), alta = desde < cta.alta ? desde : cta.alta, La = ancla && A.lotes.find((x) => x.id === ancla.lote), Da = !ancla ? null : ancla.lote === lote ? D : La ? periodoDe(La) : { desde: ancla.desde, hasta: "9999-12-31" };
      const vs = new Set(String(La?.vistos || "").match(/.{8}/g) || []), xs = !ancla ? [] : [...pool.map((x) => ({ fecha: x.fecha, real: x.real, miembro: ancla.lote === lote ? mios.has(x.id) : x.lote === ancla.lote || vs.has(marcaDe(x.id)), ...(x.periodo ? { p: x.periodo } : {}) })), ...nuevas.map((m) => ({ fecha: m.fecha, real: m.importe, miembro: ancla.lote === lote, p: D }))], capital = capitalDe(ancla, Da, xs);
      if (alta !== cta.alta || capital !== (Number(cta.capital) || 0) || (ancla && !a)) cta_ = { ...ponInicio(alta, capital, ancla), ...(cta.inicioLote ? { inicioLote: cta.inicioLote } : {}) }; }
    let antes = Number((cta_ || cta).capital) || 0, sobra = 0; const total = suma(nuevas) + pool.reduce((s, x) => { if (mios.has(x.id)) return s + x.real; const l = x.periodo ? lado(x.fecha, D, x.periodo) : x.dia < desde ? -1 : x.dia > hasta ? 1 : 0; if (l < 0) antes += x.real; else if (!l) sobra += x.real; return s; }, 0);
    return { cta_, antes: round2(antes), sobra: round2(sobra), final: round2(antes + total + sobra) }; };
  let q = cuentas_();
  // algo anotado a mano antes de este extracto que hacía falta para llegar a su saldo de partida no puede ser uno de sus movimientos: era otro, y se incluye
  if (tramo.saldoAntes != null && Math.abs(q.antes - tramo.saldoAntes) >= 0.005) for (const m of movs) if (m.dup?.tipo === "similar" && m.dup.x.origen !== "extracto" && m.dup.x.dia < desde && Math.abs(q.antes + m.dup.x.real - tramo.saldoAntes) < 0.005) { m.reincluido = m.dup.motivo; delete m.dup; q = cuentas_(); break; }
  nuevaCta = q.cta_; const saldo = comprobarSaldo(tramo, movs, q.sobra); if (saldo.estado === "no cuadra") senalaPorSaldo(movs, pool, saldo.dif);
  const P = preparar({ cat, E }), nuevos = movs.filter((m) => !m.dup), recs = [], modificados = [], usados = new Set(), conceptosNuevos = [];
  const pend = (imp) => pendienteDe(imp > 0 ? "+" : "-", st, conceptosNuevos);
  for (const m of nuevos) { m.porImporte = reglaImporte(m, cuenta, cat, A); m.clasif = m.porImporte ? null : clasificar(m, P); m.regla = m.clasif?.concepto || ""; }
  const paraPareja = nuevos.filter((m) => !m.regla || trasp(m.regla));   // lo que una regla ya clasifica como gasto o ingreso no se empareja
  const EP = porImporteYDia(E.L, (x) => x.flow), NP = porImporteYDia(paraPareja, (m) => m.importe), base = { cat, E, EP };
  const titular = auth.account?.()?.name || ""; let comercio = 0;
  // mitades creadas por la aplicación que ningún extracto de su cuenta cubre todavía: grupo → { cuenta, r }
  const cubre = (c, f) => A.lotes.some((L) => L.cuenta === c && !L.deshecho && L.desde <= f && L.hasta >= f);
  const creadas = new Map(); for (const x of E.L) if (x.r.contra && x.r.grupo && !cubre(x.cuenta, x.fecha)) creadas.set(x.r.grupo, { cuenta: x.cuenta, r: x.r });
  let traspasos = 0, pendientes = 0, contrapartidas = 0, sugeridos = 0;
  for (const m of nuevos) {
    const rec = { id: uid("m"), tipo: "registro", titulo: m.texto.slice(0, 120), fecha: m.fecha, hora: "", cuenta, concepto: "", importe: round2(Math.abs(m.importe)), notas: "", fv: "", ext: m.ext, huella: m.huella, textoBanco: m.texto, fechaBanco: m.fecha, importeBanco: m.importe, formatoBanco: fk, ...(m.corre != null ? { saldoBanco: m.corre } : {}), origen: "extracto", lote, anulado: false };
    let c = m.clasif, sugerencia = "";
    const mio = m.importe < 0 ? tc.salida : tc.entrada, otro = m.importe < 0 ? tc.entrada : tc.salida;
    if ((!c || trasp(c.concepto)) && tc.salida && tc.entrada && (esTransferencia(m.texto) || c)) {
      const nm = nombraCuenta(m.texto, cat.cuentas, cuenta), sentido = m.importe < 0 ? "a" : "desde";
      const hist = c || nm ? null : mismaDescripcion(m, P);   // esa misma descripción ya se usa siempre con un gasto o un ingreso
      const { x, ambiguo, sustituye: creada } = hist ? {} : buscarPareja(m, cuenta, EP, cat, usados, NP, titular, creadas);
      if (x) { usados.add(x.id); const g = uid("g"); rec.grupo = g; c = { concepto: mio, origen: "traspaso" }; traspasos++;
        const auto = notaAuto(x.r.notas);   // la sugerencia que puso la importación ya no hace falta
        if (creada) recs.push({ ...creada, anulado: true });   // la mitad creada en la otra cuenta no era: deja sitio a la real
        modificados.push({ antes: { id: x.id, concepto: x.r.concepto, grupo: creada ? creada.grupo : null, ...(creada ? { creada: creada.id } : {}), puesto: otro, puestoGrupo: g, ...(auto ? { notas: x.r.notas.slice(0, 300) } : {}) }, rec: { ...x.r, concepto: otro, grupo: g, ...(auto ? { notas: "" } : {}) } }); }
      else if (!ambiguo && !hist) { const d = pruebaDeTraspaso(m, cuenta, base, A);
        if (d) { const g = uid("g"); rec.grupo = g; c = { concepto: mio, origen: "traspaso" }; traspasos++; contrapartidas++;
          recs.push({ id: uid("m"), tipo: "registro", titulo: (m.importe < 0 ? `Traspaso desde ${cuenta}` : `Traspaso a ${cuenta}`).slice(0, 120), fecha: m.fecha, hora: "", cuenta: d, concepto: otro,
            importe: round2(Math.abs(m.importe)), notas: "Creado al importar el extracto de " + cuenta, fv: "", origen: "extracto", lote, grupo: g, contra: true, anulado: false }); } }
      if (!c && !ambiguo && m.porImporte?.concepto) c = { concepto: m.porImporte.concepto, origen: "regla" };
      if (!c && !ambiguo && m.porImporte?.cuenta) sugerencia = `Posible traspaso a ${m.porImporte.cuenta} (por su regla de importe)`;
      if (!c && !sugerencia) { if (ambiguo) sugerencia = `Posible traspaso${nm ? ` ${sentido} ${nm.nombre}` : ""}: hay varios movimientos que encajan`;
        else if (nm) { c = mismaDescripcion(m, P); if (!c) sugerencia = `Posible traspaso ${sentido} ${nm.nombre}`; } }
    }
    if (!c && !sugerencia) c = aprender(m, P);
    if (!c && !sugerencia) { const k = porComercio(m.texto, m.importe, P.activos[m.importe > 0 ? "+" : "-"]); if (k) { c = { concepto: k, origen: "comercio" }; comercio++; rec.auto = k; rec.notas = NOTA_COMERCIO; } }
    if (!c) { c = { concepto: pend(m.importe), origen: "pendiente" }; pendientes++; const ant = sugerencia ? "" : anteriorIgual(m, P); if (sugerencia) sugeridos++; rec.notas = (sugerencia || (ant ? `Sugerencia: antes, con este texto e importe, «${ant}»` : "")).slice(0, 200); }
    rec.concepto = c.concepto; recs.push(rec);
  }
  // lo anotado a mano, o la mitad de un traspaso creada por la aplicación, que este extracto reconoce queda ligado a ese movimiento: no puede ser otro (Q-12)
  const yaVa = new Map([...recs, ...modificados.map((x) => x.rec)].map((r) => [r.id, r])), porRec = new Map(st.recs.map((r) => [r.id, r])), ligados = [];
  for (const m of movs) if (m.dup && m.dup.x.origen !== "extracto" || m.dup?.x.contra) { const r = yaVa.get(m.dup.id) || porRec.get(m.dup.id); if (r && !r.anulado) ligados.push({ ...r, ligado: lote, fechaBanco: m.fecha, textoBanco: m.texto, importeBanco: m.importe, formatoBanco: fk, huella: m.huella, ...(m.corre != null ? { saldoBanco: m.corre } : {}) }); }
  // 3. Aprendizaje (S3-03 y R1): el número de cuenta y el formato solo se asocian si la cuenta la eligió el usuario o la prueba lo ya anotado
  const { origen, motivo } = el, segura = origen === "elegida" || !!el.prueba;
  const aprendido = [], numeros = [], ibans = { ...A.ibans }, mapeos = { ...A.mapeos }; let ultimas = { ...A.ultimas };
  if (segura) {
    // si la comprobación ya era de otra cuenta y el usuario responde esta, valen las dos (coincidencia): la próxima vez se vuelve a mirar
    for (const k of claves) { const ya = [ibans[k] || []].flat(); if (ya.includes(cuenta)) continue; numeros.push({ k, antes: ibans[k] ? cambia(ibans[k], idDe) : null, ahora: ya.length > 0 && !sustituye }); ibans[k] = ya.length && !sustituye ? [...ya, cuenta] : cuenta; }
    const fk = claveFormato(b), { [fk]: antesF, ...resto } = A.ultimas, ya = [antesF || []].flat();   // puede haber varias cuentas con el mismo formato (Q-02)
    const xs = ya.includes(cuenta) && origen !== "elegida" ? ya : [...ya.filter((c) => c !== cuenta), cuenta].slice(-5), v = xs.length > 1 ? xs : xs[0]; if (JSON.stringify(v) !== JSON.stringify(antesF)) aprendido.push({ en: "ultimas", k: fk, antes: antesF ?? null });
    ultimas = { ...resto, [fk]: v };
  }
  ultimas = Object.fromEntries(Object.entries(ultimas).slice(-MAX_FORMATOS));   // los más recientes, al final (S3-11)
  // saldo final de la cuenta según el banco y según la aplicación, para informar de la diferencia: nunca se ajusta solo (R2)
  const finalApp = b.saldoFin == null ? null : q.final, difFinal = finalApp == null ? null : round2(finalApp - b.saldoFin);
  if (b.mapeo && b.firma && !insiste) { const nuevo = { ...b.mapeo, firma: b.firma }, antes = mapeos[cuenta]; if (JSON.stringify(antes) !== JSON.stringify(nuevo)) { aprendido.push({ en: "mapeos", k: cuenta, antes: antes ?? null }); mapeos[cuenta] = nuevo; } }
  // 4. Resumen del lote y un único guardado
  // nunca «cuadra» con un posible duplicado de otro extracto (Q-11). Si las filas del archivo no encadenan entre sí, no se puede comprobar una a una (Q-13)
  const estadoSaldo = saldo.estado === "sin datos" ? "sin datos" : saldo.estado === "no cuadra" && b.roto ? "sin orden" : saldo.estado === "cuadra" && movs.some((m) => m.posibleX?.periodo) ? "posible" : saldo.estado;
  // lo que este extracto lista con otro saldo que el anotado (el banco reordenó el día, o lo anotado entró con un extracto de otra cuenta): su saldo, para que
  // la fila se reconozca por él si lo anotado pasa a esta importación al deshacer la otra (Q-15)
  const propios = movs.filter((m) => m.dup && m.corre != null && m.dup.x.saldo != null && Math.abs(m.corre - m.dup.x.saldo) >= 0.005).slice(0, MAX_PROPIOS).map((m) => [marcaDe(m.dup.id), round2(m.corre), m.fecha]);
  const breve = (m, motivo) => ({ fecha: m.fecha, importe: m.importe, texto: m.texto.slice(0, 80), motivo: motivo.slice(0, 160) });
  const dups = movs.filter((m) => m.dup), posibles = nuevos.filter((m) => m.posible), nombre = sinNumeros(archivo).slice(0, 120);
  const L = { id: lote, fecha: ahora, archivo: nombre, formato: String(formato).slice(0, 10), cuenta, origenCuenta: origen, motivoCuenta: motivo.slice(0, 250), desde, hasta, saldoAntes: tramo.saldoAntes, fk, ...(b.roto ? { roto: true } : {}),
    leidos, anteriores, comercio, ...(nuevaCta ? { inicio: { alta: cta.alta || "", capital: Number(cta.capital) || 0, puestaAlta: nuevaCta.alta, puestoCapital: nuevaCta.capital } } : {}), anadidos: nuevos.length, contrapartidas, descartadosN: dups.length, vistos: dups.map((m) => marcaDe(m.dup.id)).join(""), ...(propios.length ? { propios } : {}), descartados: dups.slice(0, MAX_DESCARTES).map((m) => breve(m, m.dup.motivo)), posiblesN: posibles.length, posibles: posibles.slice(0, MAX_DESCARTES).map((m) => breve(m, m.posible)),
    reincluidos: movs.filter((m) => m.reincluido).length, pendientes, sugeridos, traspasos, ilegibles: (b.descartadas?.length || 0) + (b.avisos?.length || 0),
    saldo: { estado: estadoSaldo, ...(saldo.dif != null ? { dif: saldo.dif } : {}), ...(b.saldoFin != null ? { saldoFin: b.saldoFin, finalApp, difFinal } : {}) }, modificados: modificados.slice(0, MAX_MODIFICADOS).map((x) => x.antes), aprendido, deshecho: "" };
  // el detalle de lo descartado solo se conserva en los últimos lotes: el ajuste se sincroniza entero con cada cambio (S3-13)
  // si no caben todos, sobran antes los deshechos, que ya no dicen nada, y después los más antiguos
  let todos = [L, ...A.lotes]; for (let i = todos.length - 1; i > 0 && todos.length > MAX_LOTES; i--) if (todos[i].deshecho) todos.splice(i, 1);
  const lotes = conConstancia(todos.slice(0, MAX_LOTES)).map((x, i) => (i < LOTES_DETALLE || (!x.descartados?.length && !x.posibles?.length) ? x : { ...x, descartados: [], posibles: [] }));
  await ctx.save(porId(previo?.recs || [], nuevaCta ? [nuevaCta] : [], conceptosNuevos, recs, modificados.map((x) => x.rec), ligados, [recAjuste({ ...A, ultimas, mapeos, lotes })]), { log: false });
  if (segura || previo) await guardarCuentas({ sal, ibans, lotes: { ...(previo?.enseñado || LOC.lotes), ...(numeros.length ? { [lote]: numeros } : {}) } }).catch(() => {});   // si falla, solo se vuelve a preguntar
  cache.set(lote, { bloque: b, archivo, formato });
  if (previo) anotarDeshecho(previo);
  logEvent("actividad", { accion: "Importación automática de extracto", tipo: "registro", desc: `${nombre}: ${nuevos.length} añadidos, ${L.descartadosN} ya anotados, ${pendientes} pendientes en ${cuenta}` });
  return { archivo: nombre, lote: L };
}

// ---------------------------------------------------------------- deshacer
// Qué hay que guardar para deshacer un lote (sin guardarlo). Se parte de los registros del lote, no de lo que diga el historial. Deshacer no
// pierde nunca un movimiento real ni deja un saldo falso (S3-05, S4-03):
// - se anula lo que entró con él, salvo lo que consta que también trae otra importación viva de la misma cuenta (lo descartó por ya anotado): eso
//   pasa a la otra. Que la otra abarque esa fecha no basta (S5-01). Si de la otra no hay constancia, se quita y se avisa de que se reimporte;
// - si una mitad de un traspaso se anula, la otra deja de ser traspaso: vuelve a como estaba si sigue como la dejó la importación, conserva
//   el concepto si el usuario se lo cambió después, y en los demás casos queda pendiente. La mitad que creó la aplicación se anula, salvo que
//   el extracto de esa cuenta la haya confirmado: entonces es real y queda pendiente en esa otra importación;
// - el alta y el saldo inicial que puso la aplicación, si nadie los ha tocado: vuelven a como estaban si la cuenta se queda vacía, o avanzan hasta
//   el primer movimiento que queda. Si lo que se quita está entremezclado con lo que queda, no se puede hacer limpio: se explica y no se hace;
// - se olvida lo que el lote enseñó (número de cuenta, formato y columnas), salvo que se haya cambiado después (S3-03).
// Solo toca lo que creó ese lote, también al importarlo en otra cuenta: lo que descartó por ya anotado, o lo que creó otro, se queda (Q-10). La cuenta queda
// como si no se hubiera importado nunca: también el alta, el saldo inicial, lo aprendido y lo anotado a mano que ese extracto había reconocido
const anclaDe = (c) => (c.inicioAuto.ancla !== undefined ? c.inicioAuto.ancla : Number(c.capital) ? { lote: c.inicioLote, desde: c.alta, saldo: Number(c.capital) } : null);
const iniciada = (c) => !!c?.inicioLote && !!c.inicioAuto && c.alta === c.inicioAuto.alta && (Number(c.capital) || 0) === c.inicioAuto.capital;
function planDeshacer(id) {
  const A = ajusteDe(S), L = A.lotes.find((x) => x.id === id), tc = S.cat.ajustes.traspaso || {}, conceptosNuevos = [], H = historial();
  const otras = H.filter((x) => x.id !== id && !x.deshecho), vistos = new Map(otras.map((x) => [x.id, new Set(String(x.vistos || "").match(/.{8}/g) || [])]));
  const cubre = (r) => otras.find((x) => x.cuenta === r.cuenta && vistos.get(x.id).has(marcaDe(r.id)));
  const suyos = S.recs.filter((r) => deLote(r, id)), suyo = (c, r, sin) => { const q = (c.propios || []).find((y) => y[0] === marcaDe(r.id)); return c.saldoAntes == null ? sin : q ? { ...r, saldoBanco: q[1], ...(r.fechaBanco ? { fechaBanco: q[2] } : {}) } : r; };
  const quitar = [], cambios = [], pasan = new Map(), confirmados = new Map(); let restaurados = 0, liberados = 0, respetados = 0;
  const grupoPasa = new Set();
  for (const r of suyos) if (!r.contra) { const c = cubre(r); if (c) { const { saldoBanco, ...sin } = r; cambios.push({ ...suyo(c, r, sin), lote: c.id }); pasan.set(c.id, c); if (r.grupo) grupoPasa.add(`${r.grupo}|${c.id}`); } else quitar.push(r); }
  for (const r of suyos) if (r.contra) {
    const g = [...grupoPasa].find((x) => x.startsWith(`${r.grupo}|`)); if (g) { cambios.push({ ...r, lote: g.slice(r.grupo.length + 1) }); continue; }   // su pareja se queda: el traspaso sigue entero
    const c = cubre(r); if (!c) { quitar.push(r); continue; }
    const { grupo, contra, ligado, ...o } = r; cambios.push({ ...o, confirmada: true, lote: c.id, concepto: pendienteDe(r.concepto === tc.salida ? "-" : "+", S, conceptosNuevos), notas: "" }); confirmados.set(c.id, c); }
  const ids = new Set(suyos.map((r) => r.id)), grupos = new Set(quitar.map((r) => r.grupo).filter(Boolean)), antes = new Map((L?.modificados || []).map((x) => [x.id, x]));
  for (const p of S.recs) {
    if (p.tipo !== "registro" || p.anulado || ids.has(p.id)) continue;
    const a = antes.get(p.id);
    if (!p.grupo || !grupos.has(p.grupo)) { if (a?.puestoGrupo && p.grupo !== a.puestoGrupo) respetados++; continue; }
    const cr = a?.creada && a.puestoGrupo === p.grupo && a.puesto === p.concepto && S.recs.find((r) => r.id === a.creada && r.tipo === "registro" && r.contra && r.anulado && r.grupo === a.grupo && r.importe === p.importe && r.lote === p.lote);
    if (cr) { restaurados++; cambios.push({ ...p, grupo: a.grupo }, { ...cr, anulado: false }); continue; }
    const { grupo, ...resto } = p, signo = p.concepto === tc.entrada ? "+" : p.concepto === tc.salida ? "-" : "";
    if (!signo) { cambios.push(resto); respetados++; continue; }                       // el usuario le puso otro concepto: se respeta
    const vuelve = a && a.puestoGrupo === grupo && a.puesto === p.concepto && S.cat.concepto.has(a.concepto) && (a.concepto === PEND[signo] || a.concepto === p.concepto);
    if (vuelve) { restaurados++; cambios.push({ ...resto, concepto: a.concepto, ...(a.notas && !p.notas ? { notas: a.notas } : {}) }); }
    else { liberados++; cambios.push({ ...resto, concepto: pendienteDe(signo, S, conceptosNuevos) }); }
  }
  // importaciones de esas fechas de las que no consta qué traían (anteriores a la constancia, sin detalles o por tamaño): puede que compartieran algo
  const sinConstancia = otras.filter((x) => typeof x.vistos !== "string" && (x.recuperado || x.descartadosN) && quitar.some((r) => r.cuenta === x.cuenta && x.desde <= r.fecha && x.hasta >= r.fecha)).map((x) => (x.recuperado ? "una importación sin detalles" : `«${x.archivo}»`));
  // alta y saldo inicial puestos por la aplicación
  const fuera = new Set(quitar.map((r) => r.id)), flujo = new Map(S.E.L.filter((x) => fuera.has(x.id)).map((x) => [x.id, x.flow])); let cuentaRestaurada = false, impide = "", hueco = false;
  for (const n of new Set([...quitar.map((r) => r.cuenta), ...(L ? [L.cuenta] : [])])) {
    const ct = S.recs.find((r) => r.tipo === "cuenta" && !r.anulado && r.nombre === n), mias = quitar.filter((r) => r.cuenta === n).map((r) => r.fecha).sort();
    const quedan = S.recs.filter((r) => !r.anulado && !fuera.has(r.id) && r.fecha && ((r.tipo === "registro" || r.tipo === "valoracion") ? r.cuenta === n : r.tipo === "operacion" && S.cat.activo.get(r.activo)?.cuenta === n)).map((r) => r.fecha).sort();
    if (!mias.length && !(iniciada(ct) && ct.inicioAuto.ancla?.lote === id)) continue;   // no se quita nada de ella y su saldo inicial no depende de este extracto
    if (quedan.length && quedan.at(-1) >= mias[0]) hueco = quedan.at(-1) > mias.at(-1) || hueco;
    if (!iniciada(ct)) continue;
    const { inicioLote, inicioAuto, ...o } = ct;
    if (!quedan.length) { cambios.push({ ...o, alta: inicioAuto.antes?.alta || "", capital: 0 }); cuentaRestaurada = true; continue; }
    // si de todas las importaciones que quedan se sabe si traían saldo, el alta y el saldo inicial quedan como si solo se hubieran hecho esas (Q-03)
    const suyas = otras.filter((x) => x.cuenta === n), viva = suyas.find((x) => x.id === inicioAuto.ancla?.lote && x.saldoAntes != null), a = viva || suyas.filter((x) => x.saldoAntes != null).sort((x, y) => (String(x.fecha) < String(y.fecha) ? -1 : 1))[0];
    const aMano = mias.length > 0 && mias[0] <= quedan[0] && S.recs.some((r) => r.tipo !== "cuenta" && !r.anulado && !fuera.has(r.id) && r.fecha && r.fecha < mias.at(-1) && (r.tipo === "operacion" ? S.cat.activo.get(r.activo)?.cuenta : r.cuenta) === n && !delBanco(r));   // entremezclado con lo anotado a mano: no se puede (S4-03)
    if (!aMano && suyas.length && suyas.every((x) => x.saldoAntes !== undefined)) { const antesAlta = inicioAuto.antes?.alta || "9999-12-31", alta = suyas.reduce((f, x) => (x.desde < f ? x.desde : f), antesAlta), ancla = a ? { lote: a.id, desde: a.desde, saldo: a.saldoAntes } : null, vs = a && vistos.get(a.id), pers = new Map(suyas.map((x) => [x.id, periodoDe(x)])), nuevoLote = new Map(cambios.map((r) => [r.id, r.lote]));
      const xs = !a ? [] : S.E.L.filter((x) => x.cuenta === n && !fuera.has(x.id)).map((x) => { const l = nuevoLote.get(x.id) || (x.r.ligado !== id && x.r.ligado) || x.r.lote, e = delBanco(x.r) && x.r.ligado !== id; return { fecha: (e && x.r.fechaBanco) || x.fecha, real: x.flow, miembro: l === a.id || vs.has(marcaDe(x.id)), ...(e ? { p: pers.get(l) || null } : {}) }; });
      const capital = a ? capitalDe(ancla, periodoDe(a), xs) : 0; if (mias.at(-1) <= quedan[0]) hueco = false; if (alta !== ct.alta || capital !== (Number(ct.capital) || 0) || ancla?.lote !== inicioAuto.ancla?.lote) cambios.push({ ...ct, alta, capital, inicioAuto: { ...inicioAuto, alta, capital, ancla } }); continue; }
    if (!mias.length) continue;
    if (mias.at(-1) <= quedan[0]) { const capital = round2((Number(ct.capital) || 0) + quitar.reduce((s, r) => s + (r.cuenta === n ? flujo.get(r.id) || 0 : 0), 0)), alta = quedan[0]; cambios.push({ ...ct, alta, capital, inicioAuto: { ...inicioAuto, alta, capital, ancla: capital ? { lote: "", desde: alta, saldo: capital } : null } }); hueco = false; }
    else if (mias[0] <= quedan[0]) impide = `No se puede deshacer sin dejar mal el saldo de ${n}: esta importación puso su saldo inicial y hay otras anotaciones entre las suyas (la primera, del ${quedan[0].split("-").reverse().join("/")}). Quite antes esas anotaciones o deshaga las importaciones posteriores. No se ha cambiado nada.`;
  }
  // lo anotado a mano que este extracto había reconocido queda ligado a otro que también lo listaba, o libre. Si otra importación posterior trajo ese
  // movimiento y lo anotó aparte (o se queda con uno de este lote que habría reconocido en lo anotado a mano), los dos son el mismo: se queda lo anotado a mano, como si este lote no hubiera existido
  const nuevosVistos = new Map(), puesto = new Map(A.lotes.map((x, i) => [x.id, i])); { const ya = new Map(cambios.map((r, i) => [r.id, i])), tomados = new Set(), pon = (r) => { const i = ya.get(r.id); if (i == null) { ya.set(r.id, cambios.length); cambios.push(r); } else cambios[i] = r; };
    for (const r0 of S.recs) { if (r0.ligado !== id || fuera.has(r0.id)) continue; const r = cambios[ya.get(r0.id)] || r0, c = cubre(r0), { ligado, fechaBanco, textoBanco, importeBanco, formatoBanco, saldoBanco, huella, ...o } = r; if (c) { const { saldoBanco: _, ...sin } = r; pon({ ...suyo(c, r, sin), ligado: c.id }); continue; }
      const gem = r.contra ? null : S.recs.find((x) => x.tipo === "registro" && !x.anulado && !fuera.has(x.id) && !tomados.has(x.id) && (x.lote === id ? cambios[ya.get(x.id)]?.lote !== id && ya.has(x.id) : !ya.has(x.id) && puesto.get(x.lote) < puesto.get(id)) && x.cuenta === r.cuenta && x.origen === "extracto" && !x.contra && !x.grupo && !x.ligado && x.lote && mismoAMano({ fecha: x.fechaBanco || x.fecha, importe: x.importeBanco ?? flujoDe(S.cat, x), texto: x.textoBanco || x.titulo || "" }, { fecha: o.fecha, flow: flujoDe(S.cat, o), texto: o.titulo || "" }));
      if (!gem) { pon(o); continue; } const suLote = cambios[ya.get(gem.id)]?.lote || gem.lote; tomados.add(gem.id); pon({ ...gem, anulado: true }); pon({ ...o, ligado: suLote, fechaBanco: gem.fechaBanco || gem.fecha, textoBanco: gem.textoBanco || gem.titulo, importeBanco: gem.importeBanco, formatoBanco: gem.formatoBanco, saldoBanco: gem.saldoBanco, huella: gem.huella });
      for (const x of A.lotes) if (x.id === suLote || vistos.get(x.id)?.has(marcaDe(gem.id))) nuevosVistos.set(x.id, (nuevosVistos.get(x.id) || "") + marcaDe(o.id)); } }
  // registros del lote que el usuario editó después de importarlos (se quitan igualmente, pero se dice)
  const otros = new Set(A.lotes.filter((x) => x.id !== id).flatMap((x) => (x.modificados || []).map((y) => y.id))), base = quitar.reduce((m, r) => (!m || String(r.mod) < m ? String(r.mod) : m), "");
  const editados = quitar.filter((r) => r.lote === id && String(r.mod) !== base && !otros.has(r.id) && !r.ligado).length;
  const olvida = { ultimas: { ...A.ultimas }, mapeos: { ...A.mapeos } }, ibans = { ...LOC.ibans }, { [id]: suyosNum, ...enseñado } = LOC.lotes;
  if (L && !L.deshecho) for (const x of L.aprendido || []) { const o = olvida[x.en], act = o?.[x.k]; if (act === undefined) continue;
    if (x.en === "ultimas" && [act].flat().at(-1) !== L.cuenta) { if (Array.isArray(act) && ![x.antes || []].flat().includes(L.cuenta)) { const q = act.filter((c) => c !== L.cuenta); o[x.k] = q.length > 1 ? q : q[0]; } continue; }
    if (x.antes == null) delete o[x.k]; else o[x.k] = x.antes; }
  if (L) for (const x of suyosNum || []) { const act = ibans[x.k]; if (Array.isArray(act) && act.includes(L.cuenta) && ![x.antes || []].flat().includes(idDe(L.cuenta))) { const q = act.filter((c) => c !== L.cuenta); if (q.length) ibans[x.k] = q.length > 1 ? q : q[0]; else delete ibans[x.k]; continue; }
    if (act !== L.cuenta && !(x.ahora && Array.isArray(act) && act.at(-1) === L.cuenta)) continue; const v = x.antes && cambia(x.antes, nombreDe); if (v && v.length) ibans[x.k] = v; else delete ibans[x.k]; }
  // lo que enseñó este lote tampoco vuelve al deshacer después otro que se importó con ello aprendido
  const quita = (v, c) => { const q = [v || []].flat().filter((x) => x !== c); return q.length > 1 ? q : q[0] ?? null; };
  for (const x of suyosNum || []) if (L && ![x.antes || []].flat().includes(idDe(L.cuenta))) for (const [k, ys] of Object.entries(enseñado)) enseñado[k] = ys.map((y) => (y.k === x.k && y.antes ? { ...y, antes: quita(y.antes, idDe(L.cuenta)) } : y));
  const malos = new Set((L?.aprendido || []).filter((x) => x.en === "ultimas" && ![x.antes || []].flat().includes(L.cuenta)).map((x) => x.k)), sinEl = (x) => (malos.size && x.aprendido?.some((y) => y.en === "ultimas" && malos.has(y.k) && [y.antes || []].flat().includes(L.cuenta)) ? { ...x, aprendido: x.aprendido.map((y) => (y.en === "ultimas" && malos.has(y.k) ? { ...y, antes: quita(y.antes, L.cuenta) } : y)) } : x);
  const lotes = A.lotes.map((x) => (x.id === id ? x : sinEl(x))).map((x) => (x.id === id ? { ...x, deshecho: x.deshecho || new Date().toISOString() } : nuevosVistos.has(x.id) && typeof x.vistos === "string" ? { ...x, vistos: x.vistos + nuevosVistos.get(x.id) } : x)), nombres = (M) => [...new Set([...M.values()].map((x) => x.archivo))];
  return { id, L, impide, hay: !impide && (suyos.length > 0 || cambios.length > 0 || (!!L && !L.deshecho)), recs: porId(conceptosNuevos, quitar.map((r) => ({ ...r, anulado: true })), cambios, [recAjuste({ ...A, ...olvida, lotes })]), ibans, enseñado,
    anulados: quitar.length, restaurados, liberados, respetados, editados, cuentaRestaurada, hueco, pasados: suyos.filter((r) => !r.contra).length - quitar.filter((r) => !r.contra).length, pasadosA: nombres(pasan), confirmados: confirmados.size, confirmadosEn: nombres(confirmados), sinConstancia: [...new Set(sinConstancia)], sinDetalles: !L && quitar.length > 0 };
}
const anotarDeshecho = (p) => logEvent("actividad", { accion: "Importación deshecha", tipo: "registro", desc: `${p.L?.archivo || p.id}: ${p.anulados} anotaciones anuladas` });
export const deshacer = (id) => enFila(async () => { await leeCuentas(); const p = planDeshacer(id); if (!p.hay) return { ...p, recs: [] };
  await ctx.save(p.recs, { log: false }); await guardarCuentas({ ibans: p.ibans, lotes: p.enseñado }).catch(() => {}); anotarDeshecho(p); return { ...p, recs: [] }; });

// Importa de nuevo un lote de esta sesión en otra cuenta: deshace y vuelve a importar en un único guardado, y aprende la cuenta elegida
export const reimportarEn = (id, cuenta, avisa = null) => enFila(async () => {
  const c = cache.get(id); if (!c) return { archivo: "", error: "Vuelva a importar el archivo." };
  if (!S.cat.cuenta.has(cuenta)) return { archivo: sinNumeros(c.archivo), error: "Esa cuenta no existe." };
  if (ajusteDe(S).lotes.find((x) => x.id === id)?.deshecho) return { archivo: sinNumeros(c.archivo), error: "Esa importación ya se ha deshecho." };
  if (avisa) { const m = await porQueNo(id, cuenta); if (m && !avisa(m)) return null; }
  try { return await procesarBloque(c.bloque, c.archivo, c.formato, { forzada: cuenta, sustituye: id }); }
  catch (e) { return { archivo: sinNumeros(c.archivo), error: `No se ha podido importar en ${cuenta}; todo sigue como estaba.` }; }
});

// Por qué un extracto (en espera, o ya importado en esta sesión) no parece de esa cuenta, para avisar antes de anotarlo; vacío si nada lo contradice (Q-09)
export const contradiccion = (id, cuenta) => enFila(() => porQueNo(id, cuenta));
async function porQueNo(id, cuenta) {
  const b = espera.get(id)?.bloque || cache.get(id)?.bloque; if (!b || !cuenta) return ""; await leeCuentas(); const A = ajusteDe(S), p = cache.has(id) && !espera.has(id) ? planDeshacer(id) : null, st = p && !p.impide ? conCambios(p.recs) : S;
  return evalua(b, LOC.sal ? await clavesDe(b.banco, LOC.sal) : [], st, p && !p.impide ? { ...ajusteDe(st), ibans: p.ibans } : A).get(cuenta)?.contra || "";
}

// Importar desde una cuenta (2.32.0): ¿hay que avisar antes de anotar? Se compara el archivo con todas las cuentas, también las de bróker, y se avisa si (a) contradice
// a la elegida, (b) hay una prueba a favor de otra o (c) la importación automática lo asignaría a otra (Q-22, S5-01). null: nada que decir.
// Que solo haya una cuenta bancaria, o que antes se eligiera otra para ese formato, no es una prueba: no se avisa por eso
async function avisoDe(b, archivo, cuenta) {
  await leeCuentas(); const A = ajusteDe(S), claves = LOC.sal ? await clavesDe(b.banco, LOC.sal) : [], ev = evalua(b, claves, S, A, true), yo = ev.get(cuenta), m = b.movs.length; if (!yo) return null;
  // cuántos movimientos del archivo (misma fecha, importe y texto) están ya anotados en cada cuenta
  const k = (f, i, t) => `${f}|${Math.round(i * 100)}|${normTexto(t)}`, hay = new Map(); for (const x of S.E.L) { const r = x.r, y = k(r.fechaBanco || x.fecha, r.importeBanco ?? x.flow, r.textoBanco || r.titulo || ""); if (!hay.has(y)) hay.set(y, new Map()); const c = hay.get(y); c.set(x.cuenta, (c.get(x.cuenta) || 0) + 1); }
  const veces = new Map(), ya = new Map(); for (const x of b.movs) { const y = k(x.fecha, x.importe, x.texto); veces.set(y, (veces.get(y) || 0) + 1); }
  for (const [y, n] of veces) for (const [c, v] of hay.get(y) || []) ya.set(c, (ya.get(c) || 0) + Math.min(n, v));
  const entero = (c) => ya.get(c) === m, mio = !yo.contra && (!!yo.fuerte || entero(cuenta)), propio = b.movs.some((x) => !RE_FIJO.test(normTexto(x.texto)));   // solo recibos y comisiones no prueban nada
  const contra = yo.contra || (b.parte && !yo.num && !mio ? `el fichero trae varias cuentas, y no consta que la ${b.parte} sea esta` : "");
  let otra = null, porque = "";
  if (!mio) {
    const otras = [...ev.values()].filter((o) => o.cuenta !== cuenta && !o.contra), n = (o) => ya.get(o.cuenta) || 0, num = (o) => o.num && !yo.num;
    otra = otras.filter((o) => num(o) || o.fuerte || (m >= 2 && propio && entero(o.cuenta))).sort((x, y) => num(y) - num(x) || n(y) - n(x))[0] || (yo.saldo || yo.app ? null : otras.find((o) => o.saldo)) || null;
    if (otra) porque = n(otra) ? `${n(otra)} de ${m} ${m === 1 ? "movimiento" : "movimientos"} ya ${n(otra) === 1 ? "está anotado" : "están anotados"} en ella` : num(otra) ? "trae su número de cuenta" : otra.fuerte || "su saldo encadena con el de un extracto de esa cuenta";
    else { const el = elegirCuenta({ archivo, cabecera: b.cabecera, formatoKey: claveFormato(b), numero: b.numero || !!b.banco.length, ev: evalua(b, claves, S, A) }, S.cat.cuentas, A);
      if (el.cuenta && el.cuenta !== cuenta && (el.origen === "detectada" || el.motivo.startsWith("nombre de la cuenta"))) { otra = el; porque = el.motivo; } } }
  if (!otra && !contra) return null;
  return { otra: otra?.cuenta || "", texto: [otra ? `Parece de ${otra.cuenta}: ${porque}.` : "", contra ? `No parece de ${cuenta}: ${contra}.` : ""].filter(Boolean).join(" ") };
}
// Para la revisión manual abierta desde una cuenta: el primer aviso del archivo ya leído, sin anotar nada
export const avisoPrevio = (lectura, archivo, id) => enFila(async () => { const c = nombreDe(id); if (!c) return null; let bs = []; try { bs = bloquesDe(lectura, archivo, ajusteDe(S)); } catch {} for (const b of bs) if (b.movs.length) { const w = await avisoDe(b, archivo, c); if (w) return w; } return null; });

// ---------------------------------------------------------------- «¿De qué cuenta es este extracto?» (R1)
// La respuesta se aprende (número de cuenta, si lo trae, y formato). Los demás archivos en espera se importan solos únicamente si con lo
// aprendido la cuenta queda probada (el mismo número, o el mismo formato y un saldo que encadena); si no, se sigue preguntando por cada uno
// avisa(motivo): se llama antes de anotar si algo contradice que sea de esa cuenta; si devuelve false, no se hace nada y se sigue preguntando (null)
export const responder = (id, cuenta, avisa = null) => enFila(async () => {
  const x = espera.get(id); if (!x) return [{ archivo: "", error: "Vuelva a elegir el archivo." }];
  if (!cuenta) { espera.delete(id); return []; }
  if (avisa) { const m = await porQueNo(id, cuenta); if (m && !avisa(m)) return null; }
  const uno = async (y, k, op) => { try { const r = await procesarBloque(y.bloque, y.archivo, y.formato, op); if (r) espera.delete(k); return r; } catch (e) { return { archivo: sinNumeros(y.archivo), error: e?.avisado ? "No se ha podido guardar." : e?.message || String(e) }; } };
  const out = [await uno(x, id, { forzada: cuenta })];
  for (let otra = true; otra;) { otra = false; for (const [k, y] of [...espera].sort((a, b) => (a[1].desde < b[1].desde ? -1 : 1))) if (k !== id) { const r = await uno(y, k, { soloSegura: true }); if (r?.lote) { out.push(r); otra = true; } } }
  return out;
});

// ---------------------------------------------------------------- reglas del usuario «importe → destino»
const cent = (v) => Math.round(Number(v) * 100), mismaRegla = (r, o, i) => r.origen === o && cent(r.importe) === cent(i);
export const reglasImporte = () => ajusteDe(S).importes;
export const reglaPara = (origen, importe, menos = "") => reglasImporte().find((r) => r.id !== menos && mismaRegla(r, origen, importe)) || null;
const mas = (f, n) => new Date(Date.parse(f) + n * 86400000).toISOString().slice(0, 10);
// Desde cuándo se aplica: el día siguiente a la última transferencia de ese importe ya anotada hacia otro destino o, si no hay, 31 días antes de hoy
export function desdePorDefecto({ origen, importe, cuenta = "", concepto = "" }) {
  const tc = S.cat.ajustes.traspaso || {}; let ult = "";
  for (const x of S.E.L) { if (x.cuenta !== origen || x.r.tipo !== "registro" || cent(-x.flow) !== cent(importe) || esPendiente(x.concepto)) continue;
    const otra = x.r.grupo && x.concepto === tc.salida ? S.E.L.find((y) => y.r.grupo === x.r.grupo && y.id !== x.id)?.cuenta || "" : ""; if (!otra && !esTransferencia(x.r.titulo || "")) continue;
    if (otra ? otra !== cuenta : x.concepto !== concepto) ult = x.fecha > ult ? x.fecha : ult; }
  return ult ? mas(ult, 1) : mas(S.E.today, -31);
}
// Transferencias pendientes que salen de una cuenta, agrupadas por importe, para crear la regla con un toque
export function pendientesPorImporte() {
  const g = new Map(); for (const r of S.recs) { if (r.tipo !== "registro" || r.anulado || r.grupo || r.concepto !== PEND["-"] || !esTransferencia(r.titulo || "")) continue; const k = `${r.cuenta}|${cent(r.importe)}`;
    if (!g.has(k)) g.set(k, { origen: r.cuenta, importe: r.importe, n: 0, desde: r.fecha, hasta: r.fecha }); const x = g.get(k); x.n++; if (r.fecha < x.desde) x.desde = r.fecha; if (r.fecha > x.hasta) x.hasta = r.fecha; }
  return [...g.values()].sort((a, b) => b.n - a.n || b.importe - a.importe);
}
export function motivoRegla(r) {
  const c = S.cat.cuenta.get(r.origen), k = S.cat.concepto.get(r.concepto);
  if (!c) return "Elija la cuenta de origen."; if (!(Number(r.importe) > 0) || !(r.importe < 1e9)) return "Escriba un importe mayor que cero."; if (!r.cuenta === !r.concepto) return "Elija el destino.";
  if (r.cuenta && (!S.cat.cuenta.has(r.cuenta) || r.cuenta === r.origen)) return "El destino tiene que ser otra de sus cuentas."; if (r.concepto && (!k || effects(S.cat, k).sen !== "Salida")) return "El concepto de destino tiene que ser de salida.";
  return r.desde && !/^\d{4}-\d{2}-\d{2}$/.test(r.desde) ? "Indique una fecha válida." : "";
}
// Guarda la regla (sustituye a la que hubiera con la misma cuenta e importe) y la aplica a lo que está pendiente de revisar desde su fecha;
// «ademas» es el pendiente desde el que se creó. Lo ya clasificado no se toca. Las mitades creadas llevan el lote de su movimiento, así que
// «Deshacer» de ese lote también las quita. Devuelve { n, quedan }
export const guardarRegla = (r, ademas = "") => enFila(async () => {
  const e = motivoRegla(r); if (e) throw new Error(e);
  const A = ajusteDe(S), regla = { id: r.id || uid("i"), origen: r.origen, importe: round2(r.importe), cuenta: r.cuenta || "", concepto: r.concepto || "", desde: r.desde || desdePorDefecto(r), anteriores: !!r.anteriores, creada: r.creada || new Date().toISOString() };
  const importes = [...A.importes.filter((x) => x.id !== regla.id && !mismaRegla(x, regla.origen, regla.importe)), regla]; if (importes.length > 200) throw new Error("Como mucho 200 reglas de importe.");
  const st = { recs: S.recs, cat: S.cat, E: S.E }, tc = S.cat.ajustes.traspaso || {}, recs = []; let n = 0, quedan = 0;
  for (const x of S.recs) { if (x.tipo !== "registro" || x.anulado || x.grupo || x.concepto !== PEND["-"] || x.cuenta !== regla.origen || cent(x.importe) !== cent(regla.importe) || !esTransferencia(x.titulo || "")) continue;
    const m = { fecha: x.fecha, importe: -x.importe, texto: x.titulo }; m.porImporte = reglaImporte(m, x.cuenta, S.cat, { importes: [x.id === ademas ? { ...regla, anteriores: true } : regla] }); if (!m.porImporte) { quedan++; continue; }
    const notas = notaAuto(x.notas) ? "" : x.notas;
    if (regla.concepto) { recs.push({ ...x, concepto: regla.concepto, notas }); n++; continue; }
    const d = tc.salida && tc.entrada && pruebaDeTraspaso(m, x.cuenta, st, A); if (!d) { quedan++; continue; }
    const g = uid("g"); n++; recs.push({ ...x, concepto: tc.salida, grupo: g, notas }, { id: uid("m"), tipo: "registro", titulo: `Traspaso desde ${x.cuenta}`.slice(0, 120), fecha: x.fecha, hora: "", cuenta: d, concepto: tc.entrada, importe: x.importe, notas: "Creado por su regla de importe", fv: "", origen: "extracto", ...(x.lote ? { lote: x.lote } : {}), grupo: g, contra: true, anulado: false }); }
  await ctx.save([...recs, recAjuste({ ...A, importes })], { log: false });
  logEvent("actividad", { accion: "Regla de importe guardada", tipo: "ajuste", desc: `${regla.origen} → ${regla.cuenta || regla.concepto}: aplicada a ${n} pendientes` });
  return { n, quedan, regla };
});
export const quitarRegla = (id) => enFila(async () => { const A = ajusteDe(S); await ctx.save([recAjuste({ ...A, importes: A.importes.filter((x) => x.id !== id) })], { log: false }); });

// ---------------------------------------------------------------- aprender de la corrección (R3)
// Al cambiar el concepto de un pendiente, el mismo concepto va a los demás pendientes con la misma descripción exacta y el mismo signo; si
// la descripción es genérica (bizum, cajero), solo a los del mismo importe. En una transferencia genérica ni eso basta (el mismo importe puede
// cambiar de destino): no se aplica, se ofrece. Devuelve { n, deshacer }, { n, oferta: true, aplicar } o null
export const aplicarAIguales = (antes, despues) => enFila(async () => {
  if (antes?.tipo !== "registro" || !esPendiente(antes.concepto) || !despues || esPendiente(despues.concepto) || !antes.titulo) return null;
  const c = S.cat.concepto.get(despues.concepto), signo = antes.concepto === PEND["+"] ? "Entrada" : "Salida"; if (!c || effects(S.cat, c).sen !== signo) return null;
  const gen = esGenerico(antes.titulo), xs = S.recs.filter((r) => r.tipo === "registro" && !r.anulado && r.id !== antes.id && !r.grupo && r.concepto === antes.concepto && r.titulo === antes.titulo && (!gen || r.importe === antes.importe));
  if (!xs.length) return null;
  const aplicar = async (xs) => {
  const prev = new Map(xs.map((r) => [r.id, { concepto: r.concepto, notas: r.notas }]));
  await ctx.save(xs.map((r) => ({ ...r, concepto: despues.concepto, notas: notaAuto(r.notas) ? "" : r.notas })), { log: false });
  logEvent("actividad", { accion: "Concepto aplicado a movimientos iguales", tipo: "registro", desc: `${xs.length} pendientes con la misma descripción: ${despues.concepto}` });
  return { n: xs.length, deshacer: () => enFila(async () => { const ys = S.recs.filter((r) => prev.has(r.id) && !r.anulado && r.concepto === despues.concepto).map((r) => ({ ...r, ...prev.get(r.id) })); if (ys.length) await ctx.save(ys, { log: false }); return ys.length; }) }; };
  if (!transferenciaGenerica(antes.titulo)) return aplicar(xs);
  const ids = new Set(xs.map((r) => r.id));   // al aceptar se vuelve a mirar cuáles siguen pendientes
  return { n: xs.length, oferta: true, aplicar: () => enFila(async () => { const ys = S.recs.filter((r) => ids.has(r.id) && !r.anulado && !r.grupo && r.concepto === antes.concepto); return ys.length ? aplicar(ys) : { n: 0 }; }) };
});
// Nota puesta por la importación que deja de ser cierta al cambiar el concepto a mano
export const sinNotaAuto = (antes, r) => (antes && r.concepto !== antes.concepto && r.notas === antes.notas && notaAuto(r.notas) ? { ...r, notas: "" } : r);

// ---------------------------------------------------------------- historial
// Los lotes del historial y los que solo se conocen por sus registros (entrada caducada, o importados en otro dispositivo cuyo
// historial no llegó): todos se pueden deshacer mientras les queden registros (S3-08)
export function historial() {
  const lotes = ajusteDe(S).lotes, porLote = new Map();
  for (const r of S.recs) if (deLote(r)) { if (!porLote.has(r.lote)) porLote.set(r.lote, []); porLote.get(r.lote).push(r); }
  const out = lotes.map((L) => ({ ...L, vivos: porLote.get(L.id)?.length || 0 })), hay = new Set(lotes.map((L) => L.id));
  for (const [id, rs] of porLote) { if (hay.has(id)) continue; const pr = rs.filter((r) => !r.contra), xs = pr.length ? pr : rs, tc = S.cat.ajustes.traspaso || {};
    out.push({ id, recuperado: true, vivos: rs.length, fecha: xs.map((r) => r.creado || r.mod || "").sort()[0] || "", archivo: "Importación sin detalles", cuenta: xs[0].cuenta || "", origenCuenta: "", desde: xs.map((r) => r.fecha).sort()[0], hasta: xs.map((r) => r.fecha).sort().at(-1),
      anadidos: xs.length, pendientes: xs.filter((r) => esPendiente(r.concepto)).length, traspasos: xs.filter((r) => r.grupo && (r.concepto === tc.salida || r.concepto === tc.entrada)).length, contrapartidas: rs.length - pr.length }); }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// ---------------------------------------------------------------- números de cuenta aprendidos
export const asociaciones = () => Object.entries(ajusteDe(S).ibans).filter(([k]) => k[0] === "H").map(([k, c]) => ({ k, cuenta: Array.isArray(c) ? "" : c, varias: Array.isArray(c) ? c : null }));
export const asociar = (k, cuenta) => enFila(async () => { await leeCuentas(); const ibans = { ...LOC.ibans }; if (!(k in ibans)) return; if (cuenta) ibans[k] = cuenta; else delete ibans[k]; await guardarCuentas({ ibans }); });
export const olvidarFormatos = () => enFila(async () => { await ctx.save([recAjuste({ ...ajusteDe(S), ultimas: {} })], { log: false }); });

// Las primeras 2.31.0 guardaban los números aprendidos en el ajuste sincronizado: pasan a este dispositivo (las comprobaciones se conservan; los números
// completos se convierten) y se quitan del ajuste, también si vuelven a llegar de otro dispositivo o de una copia (S4-04)
async function migrar() {
  await leeCuentas(); const { sal: s0, ibans: i0, lotes: l0 } = S.cat.ajustes.extractos || {}, enLotes = Array.isArray(l0) && l0.some((L) => L.aprendido?.some((x) => x.en === "ibans"));
  if (!s0 && !(i0 && Object.keys(i0).length) && !enLotes) return;
  if (i0 && Object.keys(i0).length) { const sal = LOC.sal || s0 || nuevaSal(), ibans = {}, misma = !s0 || s0 === sal;   // con otra sal, una comprobación no dice nada
    for (const [k, v] of Object.entries(i0)) { const n = /^E\d{18}$/.test(k) ? await claveCuenta(k.slice(1), sal) : misma && /^N\d{8}-[0-9a-f]{5}$/.test(k) ? `H${k.slice(-5)}` : misma && /^H[0-9a-f]{5}$/.test(k) ? k : ""; if (!n) continue;
      const ya = [...new Set([ibans[n] || [], v].flat())]; ibans[n] = ya.length > 1 ? ya : ya[0]; }
    await guardarCuentas({ sal, ibans: { ...ibans, ...LOC.ibans } }); }
  const A = ajusteDe(S); await ctx.save([recAjuste({ ...A, lotes: A.lotes.map((L) => (L.aprendido ? { ...L, aprendido: L.aprendido.filter((x) => x.en !== "ibans") } : L)) })], { log: false });
}
export const migrarCuentas = () => enFila(migrar).catch(() => {});
export const pendientesDeRevisar = () => S.recs.filter((r) => r.tipo === "registro" && !r.anulado && esPendiente(r.concepto)).length;

// ---------------------------------------------------------------- números de cuenta ya guardados (S4-01)
// Lo que se escribió antes de que existiera el filtro no se cambia en silencio: se cuenta, se avisa y se oculta cuando el usuario lo pide.
// Mientras tanto, los informes y el diario los muestran ya ocultos
const CATALOGO = new Set(["cuenta", "concepto", "clasif", "suscripcion", "activo"]);
// la categoría de un concepto se limpia solo aquí, después de cambiar el nombre de su clasificación, para no romper el vínculo (S5-04)
const conCategoria = (r) => r.tipo === "concepto" && !!r.categoria && sinNumeros(r.categoria, true) !== r.categoria;
const sucio = (r) => !r.anulado && (limpiarRegistro(r) !== r || conCategoria(r) || (CATALOGO.has(r.tipo) && !!r.nombre && sinNumeros(r.nombre, true) !== r.nombre));
export function conNumeros() { const k = "numerosDeCuenta"; if (!S.kpiCache.has(k)) S.kpiCache.set(k, S.recs.filter(sucio).length); return S.kpiCache.get(k); }
export const ocultarNumeros = () => enFila(async () => {
  let n = 0, recs = S.recs.filter(sucio); const total = recs.length;
  // los nombres enlazan registros entre sí: se cambian con todo lo que los usa
  for (const r of recs.filter((x) => CATALOGO.has(x.tipo) && x.nombre && sinNumeros(x.nombre, true) !== x.nombre).sort((a, b) => (b.tipo === "clasif") - (a.tipo === "clasif"))) {
    const act = S.recs.find((x) => x.id === r.id); let nombre = sinNumeros(act.nombre, true), i = 1; const libre = (t) => !S.recs.some((x) => !x.anulado && x.tipo === act.tipo && x.id !== act.id && x.lista === act.lista && x.nombre === t); while (!libre(nombre)) nombre = `${sinNumeros(act.nombre, true)} ${++i}`;
    await ctx.save(porId(cascadeRename(S.recs, act.tipo === "clasif" ? act.lista : act.tipo, act.nombre, nombre), [{ ...act, nombre }]).map((x) => limpiarRegistro(x)), { log: false }); }
  recs = S.recs.filter(sucio).map((r) => limpiarRegistro(conCategoria(r) ? { ...r, categoria: sinNumeros(r.categoria, true) } : r)); for (let i = 0; i < recs.length; i += 2000) { await ctx.save(recs.slice(i, i + 2000), { log: false }); n += Math.min(2000, recs.length - i); }
  S.kpiCache.delete("numerosDeCuenta"); logEvent("actividad", { accion: "Números de cuenta ocultados", tipo: "registro", desc: `${total} registros` }); return total;
});
