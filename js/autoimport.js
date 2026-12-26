// Importación automática de extractos (2.31.0): el usuario solo elige o suelta los archivos y el sistema hace el resto, sin pararse:
// lee el extracto, detecta la cuenta (IBAN o número de cuenta, nombre del archivo, formato del banco; aprende la asociación),
// clasifica cada movimiento (reglas, historial, importes periódicos o «Pendiente de revisar»), descarta lo ya anotado con un
// criterio conservador, empareja los traspasos entre cuentas propias, comprueba los saldos y deja cada archivo en un lote que se
// puede deshacer. Funciones puras: reciben el estado (registros, catálogo, motor) y devuelven lo que hay que guardar.
//
// Principio: automático, pero ante la duda no se inventa ni se borra dinero: lo dudoso entra como «Pendiente de revisar».
//
// Criterio de duplicados (documentado en el manual):
//  1. Mismo movimiento ya importado: misma huella (cuenta, fecha, importe, texto y nº de repetición en el extracto).
//  2. En otro extracto cuyas fechas se solapan (fuera de ellas no puede ser un duplicado: el banco lo habría listado): primero misma fecha, importe
//     y descripción, tantas veces como se repita; después, la misma descripción o una que la contenga, el mismo día o, si falta en su día en los
//     dos extractos, con el margen del punto 3. Si hay varias parecidas entre las que elegir, no se descarta: entra y se señala (Q-01).
//  3. Anotado a mano: misma cuenta, importe exacto y fecha a ±1 día
//     (transferencias, recibos, nóminas, bizum) o ±3 días (tarjeta y demás, por la diferencia entre fecha de operación y fecha
//     valor), con alguna palabra significativa en común; o la misma fecha si se anotó a mano y una de las dos descripciones no dice nada concreto.
//     Mismo importe y día con comercios claramente distintos NO es duplicado: entra y se señala como posible duplicado.
//     Cada anotación existente solo cuenta una vez.
//  4. Las repeticiones idénticas dentro del mismo extracto se conservan: el banco las lista por separado porque son reales.
//  5. Si el extracto trae saldos y el tramo no cuadra, se revisan los descartes por similitud (no los de huella): si volver a
//     incluir uno cuadra el saldo, se incluye; si no, se anota la incidencia en el resumen (nunca se bloquea).
import { round2, sha256 } from "./util.js";
import { effects } from "./db.js";
import { detectarColumnas, aplicarMapeo, normTexto, claveTexto, huella, numerosDeCuenta, sinNumeros, memo } from "./extracto.js";

export const PEND = { "-": "Pendiente de revisar (gasto)", "+": "Pendiente de revisar (ingreso)" };
export const esPendiente = (c) => c === PEND["-"] || c === PEND["+"];
export const MAX_MOVS = 20000, MAX_TEXTO = 200, MAX_LOTES = 30, MAX_CUENTAS = 20, MAX_DESCARTES = 50, LOTES_DETALLE = 5, MAX_FORMATOS = 100;
const dias = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);
const sinTildes = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const GEN = new Set(["CUENTA", "CUENTAS", "BANCO", "AHORRO", "NOMINA", "ORDINARIA", "EJEMPLO", "EXTRACTO", "MOVIMIENTOS", "PRINCIPAL", "PERSONAL", "ONLINE"]);
// palabras corrientes de una transferencia, que no dicen con quién es
const GEN_TR = new Set(["FAVOR", "DINERO", "TRANSFER", "TRASPASO", "TRASPASOS", "TRANSFERENCIAS", "ENVIO", "EMITIDA", "RECIBIDA", "ORDEN", "REALIZADA", "ENVIADA", "PERIODICA", "INTERNA", "DESDE", "HACIA", "PARA", "MOVIMIENTO", "PROPIA", "CONCEPTO", "ORDENANTE", "BENEFICIARIO", "EUR", "EUROS"]);
const palabras = (s) => new Set(normTexto(s).split(" ").filter((w) => w.length >= 3));
// palabras significativas (comercio, contraparte): de 4 letras o más, sin las genéricas de los extractos
const signif = (s) => [...new Set(normTexto(s).split(" ").filter((w) => w.length >= 4 && claveTexto(w)))].slice(0, 8);

// ---------------------------------------------------------------- cuenta bancaria del extracto
// Lo único que se recuerda de un número de cuenta (S3-09, S4-04): «H» + 5 cifras hexadecimales de SHA-256(sal aleatoria + número), y solo en
// este dispositivo: ni la sal ni la comprobación van a OneDrive ni a la copia de seguridad. Un IBAN enmascarado no se reconoce ni se aprende. Si dos cuentas coinciden en la comprobación, no se asigna: se pregunta.
export const nuevaSal = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const claveCuenta = async (num, sal) => `H${(await sha256(`${sal}|${num}`)).slice(0, 5)}`;
export const clavesDe = async (ns, sal) => [...new Set(await Promise.all((ns || []).filter((n) => n.num).map((n) => claveCuenta(n.num, sal))))];
// Texto de la cabecera de una tabla (las filas antes de la de títulos y la propia fila de títulos), para buscar el IBAN
const textoCabecera = (filas, hasta) => filas.slice(0, Math.min(filas.length, (hasta ?? 0) + 1, 40)).map((f) => (f || []).join(" ").slice(0, 2000)).join(" ");   // una cabecera desmesurada no es un extracto

// Decisión de la cuenta (R1, Q-09). Para cada cuenta se reúnen las pruebas a favor y las contradicciones; una contradicción veta, por muchas
// coincidencias que haya. lotes: cuenta → [{ id, desde, hasta, saldoAntes, saldoFin, roto, fiable, completo, filas: [{ fecha, imp, texto, saldo }] }], las
// importaciones vivas con las filas que listaba cada una.
//  Contradicen: un número de cuenta distinto del recordado para ella, o recordado para otra; un saldo que no encadena con el del extracto contiguo; y
//    compartir días con un extracto suyo sin listar prácticamente lo mismo en ellos (dos extractos de una cuenta listan lo mismo los días comunes).
//  Prueban por sí solas: el número recordado; compartir días y listar lo mismo; varios saldos de cierre iguales; o tres movimientos distintos ya anotados a
//    mano. Los recibos y comisiones que se repiten cada mes, o que también están en otra cuenta, no cuentan. Un solo saldo que coincide, o el nombre o
//    el formato del archivo, son pistas: se necesitan dos, o el nombre solo si nada lo contradice («deducida»: no enseña nada, S3-03).
export const RE_FIJO = /\b(RECIBOS?|ADEUDOS?|COMISION(ES)?|CUOTAS?|DOMICILIACION|MANTENIMIENTO|SEGUROS?|ALQUILER|NOMINAS?|PENSION|INTERESES|TRASPASOS?|TRANSFERENCIAS?|TRANSF|IMPUESTOS?)\b/;
const CERCA = 5, BORDE = 3, dif = (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000, igual = (a, b) => a != null && b != null && Math.abs(a - b) < 0.005;
const extremos = (xs) => xs.reduce((o, m) => ({ desde: m.fecha < o.desde ? m.fecha : o.desde, hasta: m.fecha > o.hasta ? m.fecha : o.hasta }), { desde: "9999-12-31", hasta: "0000-01-01" });
// Compara las filas de dos extractos: cuáles tienen pareja. Primero por importe y saldo tras el movimiento, que identifican la fila
function casaFilas(bs, xs) {
  const ix = new Map(), pon = (k, x) => { let l = ix.get(k); if (!l) ix.set(k, (l = [])); l.push(x); }, usadas = new Set(), de = new Map(); let porSaldo = 0;
  for (const x of xs) { if (x.saldo != null) pon(`s${cent(x.imp)}|${cent(x.saldo)}`, x); pon(`d${cent(x.imp)}|${x.fecha}`, x); }
  const toma = (m, k, vale) => { const x = (ix.get(k) || []).slice(0, 200).find((y) => !usadas.has(y) && vale(y)); if (x) { usadas.add(x); de.set(m, x); } return x; };
  for (const m of bs) if (m.saldo != null && toma(m, `s${cent(m.imp)}|${cent(m.saldo)}`, (y) => Math.abs(dif(y.fecha, m.fecha)) <= CERCA)) porSaldo++;
  const G = new Map(), g = (x) => { const k = `${cent(x.imp)}|${normTexto(x.texto)}`; if (!G.has(k)) G.set(k, [[], []]); return G.get(k); }; for (const m of bs) if (!de.has(m)) g(m)[0].push(m); for (const x of xs) if (!usadas.has(x)) g(x)[1].push(x);
  for (const [ms, ys] of G.values()) if (ms.length && ys.length) for (const [m, y] of casaPorFecha(ms, ys, BORDE)) if (!(m.saldo != null && y.saldo != null && m.fecha !== y.fecha)) { usadas.add(y); de.set(m, y); }
  for (const w of [0, 1, 2, 3]) for (const m of bs) if (!de.has(m)) for (const d of w ? [w, -w] : [0]) if (toma(m, `d${cent(m.imp)}|${otroDia(m.fecha, d)}`, (y) => mismoTexto(m.texto, y.texto) && !(m.saldo != null && y.saldo != null && w))) break;
  // con otras referencias o texto cortado, no prueban nada, pero tampoco contradicen
  const flojas = new Set(); for (const w of [0, 1, 2, 3]) for (const m of bs) if (!de.has(m) && !flojas.has(m)) for (const d of w ? [w, -w] : [0]) { const x = (ix.get(`d${cent(m.imp)}|${otroDia(m.fecha, d)}`) || []).slice(0, 200).find((y) => !usadas.has(y) && (m.saldo == null || y.saldo == null) && (parecidos(m.texto, y.texto) || normTexto(m.texto).slice(0, 5) === normTexto(y.texto).slice(0, 5))); if (x) { usadas.add(x); flojas.add(m); break; } }
  return { de, usadas, porSaldo, flojas };
}
// Saldos con los que pudo empezar (−1) o acabar (1) un día, según de qué saldo parte y a cuál llega cada fila; si vuelve al mismo, puede ser cualquiera
const extremo = (xs, que) => { if (!xs.length || xs.some((x) => x.saldo == null)) return new Set(); const g = new Map(), n = (k, d) => g.set(k, (g.get(k) || 0) + d); for (const x of xs) { n(cent(x.saldo), 1); n(cent(x.saldo - x.imp), -1); } const f = [...g].filter(([, d]) => d === que).map(([k]) => k); return new Set(f.length ? f : [...g.values()].every((d) => !d) ? g.keys() : []); };
const mismoExtremo = (as, bs, que) => { const a = extremo(as, que), z = extremo(bs, que); return [...a].some((k) => z.has(k)); };
// Dos extractos listan los días comunes con los mismos movimientos y el mismo saldo al cerrar cada día, aunque el banco los haya ordenado de otra manera (Q-15).
// El primer día o el último de uno de los dos puede estar a medias: basta con que lo que hay esté en el otro y coincida el saldo de partida o el de cierre
const mismosDias = (as, bs, corte) => { const G = new Map(); [as, bs].forEach((xs, i) => { for (const x of xs) { if (!G.has(x.fecha)) G.set(x.fecha, [[], []]); G.get(x.fecha)[i].push(x); } });
  const k = (x) => `${cent(x.imp)}|${normTexto(x.texto)}`, dentro = (a, z) => { const c = new Map(); for (const x of z) c.set(k(x), (c.get(k(x)) || 0) + 1); return a.every((x) => { const n = c.get(k(x)) || 0; c.set(k(x), n - 1); return n > 0; }); };
  return G.size > 0 && [...G].every(([f, [a, z]]) => (a.length === z.length ? dentro(a, z) && mismoExtremo(a, z, 1) : corte(f) && a.length > 0 && z.length > 0 && (a.length < z.length ? dentro(a, z) : dentro(z, a)) && (mismoExtremo(a, z, -1) || mismoExtremo(a, z, 1)))); };
export function evaluar(b, cuentas, E, { lotes = new Map(), ib = {}, claves = [], fk = "", fiable = () => true, corretaje = false } = {}) {   // corretaje: también las de bróker (solo al importar desde una cuenta, S5-01)
  const act = cuentas.filter((c) => c.estado !== "Baja" && (corretaje || c.tipoCuenta !== "Corretaje")), B = b.movs.map((m) => ({ fecha: m.fecha, imp: m.importe, texto: m.texto, saldo: m.corre ?? null })), { desde, hasta } = extremos(b.movs), conSaldo = B.some((x) => x.saldo != null);
  const hall = [...new Set(claves.flatMap((k) => ib[k] || []))], clave = (x) => `${cent(x.imp)}|${normTexto(x.texto)}`;
  const meses = new Map(); for (const x of B) { const k = clave(x); if (!meses.has(k)) meses.set(k, new Set()); meses.get(k).add(x.fecha.slice(0, 7)); }
  // o el extracto entero, si son cinco o más y no son solo cargos de una vez al mes
  const alMes = new Map(); for (const x of B) { const k = `${clave(x)}|${x.fecha.slice(0, 7)}`; alMes.set(k, (alMes.get(k) || 0) + 1); } const entero = (n) => n === B.length && B.filter((x) => meses.get(clave(x)).size === 1 || alMes.get(`${clave(x)}|${x.fecha.slice(0, 7)}`) > 1).length >= 5;
  const deCta = new Map(act.map((c) => [c.nombre, new Set()])); for (const [n, Ls] of lotes) for (const L of Ls) for (const x of L.filas) deCta.get(n)?.add(clave(x));   // lo que tiene cada cuenta en sus extractos
  // Cargos que no dicen de qué cuenta es: recibos, comisiones y otros fijos; los que se repiten en varios meses; y los que también están en otra cuenta,
  // en un extracto o a mano
  const mesesApp = new Map(), sueltos = new Map(); for (const x of E.L) { const k = `${cent(x.r.importeBanco ?? x.flow)}|${normTexto(x.r.textoBanco || x.r.titulo || "")}`; if (!mesesApp.has(k)) mesesApp.set(k, new Set()); mesesApp.get(k).add(x.fecha.slice(0, 7)); if (!sueltos.has(k)) sueltos.set(k, new Set()); sueltos.get(k).add(x.cuenta); }
  const enOtra = (k, n) => [...(sueltos.get(k) || [])].some((m) => m !== n) || [...deCta].some(([m, s]) => m !== n && s.has(k)), corriente = (x, n) => { const k = clave(x); return RE_FIJO.test(normTexto(x.texto)) || meses.get(k).size > 1 || (mesesApp.get(k)?.size || 0) > 1 || enOtra(k, n); };
  // a mano, o de versiones anteriores sin lote
  const suelto = new Map(); for (const x of E.L) { if (x.r.contra || x.r.lote || x.r.ligado || !deCta.has(x.cuenta)) continue; if (!suelto.has(x.cuenta)) suelto.set(x.cuenta, new Indice()); suelto.get(x.cuenta).texto(x.flow, x.r.fechaBanco || x.fecha, x.r.textoBanco || x.r.titulo || "", x); }
  const res = new Map(act.map((c) => {
    const aMano = (a, z) => E.L.reduce((s, x) => s + (x.cuenta === c.nombre && !x.r.lote && !x.r.ligado && !x.r.contra && x.fecha > a && x.fecha < z ? x.flow : 0), 0);
    const o = { cuenta: c.nombre, contra: "", fuerte: "", saldo: false, app: false, enc: false, num: hall.includes(c.nombre), mano: 0 }, Ls = lotes.get(c.nombre) || [], di = (t) => { if (!o.contra) o.contra = t; };
    const suyos = Object.keys(ib).filter((k) => [ib[k]].flat().includes(c.nombre));
    if (claves.length && !o.num && hall.length) di(`su número de cuenta se recuerda como ${hall.join(" o ")}`); else if (claves.length && !o.num && suyos.length) di(`trae un número de cuenta distinto del que se recuerda para ${c.nombre}`);
    let vecinos = []; const solapa = []; let conFilas = false;
    for (const L of Ls) {
      const nuevo = () => !casaFilas(B, L.filas).porSaldo, enc = (igual(b.saldoAntes, L.saldoFin) && desde >= otroDia(L.hasta, -BORDE) && (hasta > L.hasta || (hasta === L.hasta && desde >= L.desde && nuevo()))) || (igual(b.saldoFin, L.saldoAntes) && hasta <= otroDia(L.desde, BORDE) && desde <= L.desde && (hasta < L.hasta || (hasta === L.hasta && nuevo()))), z1 = desde > L.desde ? desde : L.desde, z2 = hasta < L.hasta ? hasta : L.hasta;
      if (enc) { if (L.fiable && Math.abs(desde >= L.desde ? b.saldoAntes : b.saldoFin) >= 0.01) o.saldo = true; vecinos.push({ d: 0, enc: true }); continue; }
      if (z1 > z2) { const d = desde > L.hasta ? dif(desde, L.hasta) : dif(L.desde, hasta), sabe = desde > L.hasta ? b.saldoAntes != null && L.saldoFin != null : b.saldoFin != null && L.saldoAntes != null; 
        // con otra fecha de operación o de valor pueden compartir el día del corte: si alguna fila coincide en importe y saldo, se solapan
        if (d <= CERCA && casaFilas(B, L.filas).porSaldo) { if (L.fiable) o.saldo = true; vecinos.push({ d: 0, enc: true }); continue; }
        // o encadenan contando lo anotado a mano entre los dos
        if (d <= CERCA && sabe && igual(desde > L.hasta ? round2(L.saldoFin + aMano(L.hasta, desde)) : round2(b.saldoFin + aMano(hasta, L.desde)), desde > L.hasta ? b.saldoAntes : L.saldoAntes)) { if (L.fiable) o.saldo = true; vecinos.push({ d: 0, enc: true }); continue; }
        vecinos.push({ d, lado: desde > L.hasta ? 1 : -1, enc: false, sabe: sabe && !b.roto && !L.roto, L }); continue; }
      // días comunes: fuera quedan los bordes, donde puede faltar parte del día o cambiar la fecha de operación por la de valor
      const { de, usadas, porSaldo, flojas } = casaFilas(B, L.filas), en = (x) => x.fecha >= z1 && x.fecha <= z2, mismoF = !!fk && L.fk === fk, w = mismoF ? 0 : BORDE, borde = (f, e) => Math.abs(dif(f, e.desde)) <= w || Math.abs(dif(f, e.hasta)) <= w;   // el mismo formato da siempre la misma fecha
      const sinB = B.filter((x) => en(x) && !de.has(x) && !flojas.has(x)), sinL = L.completo ? L.filas.filter((x) => en(x) && !usadas.has(x)) : [], b1 = sinB.filter((x) => !borde(x.fecha, L)), l1 = sinL.filter((x) => !borde(x.fecha, { desde, hasta })), n = de.size + flojas.size, enL = L.filas.filter(en), dosSaldos = conSaldo && enL.length > 0 && enL.every((x) => x.saldo != null);
      const que = `comparte días con «${L.archivo}», ya importado en ${c.nombre}, y no lista lo mismo`;
      // con el mismo formato y saldo en los dos, son tramos de la misma lista: o se alinean fila a fila o son de cuentas distintas
      const al = mismoF && dosSaldos && !b.roto && b.movs.every((m) => m.corre != null) ? alinea([...b.movs].sort((x, y) => (x.ord ?? 0) - (y.ord ?? 0)), L, fk) : null;
      const otroOrden = dosSaldos && L.completo && (!al || al.nada || !porSaldo) && mismosDias(B.filter(en), enL, (f) => [desde, hasta, L.desde, L.hasta].includes(f));
      if (!otroOrden && (al?.nada || (dosSaldos && L.completo && !porSaldo) || (L.completo || !sinB.length ? (b1.length + l1.length) > 0.15 * (n + b1.length + l1.length) : false))) { di(que); continue; }
      if (n) solapa.push(L); if (porSaldo || otroOrden) conFilas = true;
      if (!L.fiable) continue;
      const vale = new Set(); for (const x of de.keys()) { if (!corriente(x, c.nombre)) vale.add(clave(x)); }
      if (porSaldo >= 2 || (porSaldo === 1 && de.size === B.length) || vale.size >= 3 || (entero(de.size) && !B.some((x) => enOtra(clave(x), c.nombre)))) o.fuerte = `${n === 1 ? "1 movimiento del extracto ya estaba" : `${n} movimientos del extracto ya estaban`} en ${n === 1 ? "otro" : "otros"} de esta cuenta, y los días comunes coinciden`;
    }
    o.enc = conFilas || vecinos.some((v) => v.enc);
    // el extracto anterior y el siguiente más próximos: si son contiguos y se saben los dos saldos, tienen que encadenar
    if (!vecinos.some((v) => v.enc)) for (const lado of [1, -1]) { if (solapa.some((x) => (lado > 0 ? x.desde < desde : x.hasta > hasta))) continue;   // hay otro en medio, que comparte días con este
      const v = vecinos.filter((x) => x.lado === lado).sort((x, y) => x.d - y.d), p = v[0]; if (p && p.d <= CERCA && v.filter((x) => x.d === p.d).every((x) => x.sabe)) di(`su saldo no encadena con el de «${p.L.archivo}», el extracto ${lado > 0 ? "anterior" : "siguiente"} de ${c.nombre}`); }
    // a mano: tres movimientos distintos y no repetidos, el mismo día
    let ajeno = false; const im = suelto.get(c.nombre); if (im) { const v = new Set(); let casados = 0; for (const m of b.movs) { const x = im.parecido(m.importe, m.fecha, 1, m.texto); if (x) { im.usados.add(x.id); if ((x.r.fechaBanco || x.fecha) !== m.fecha) continue; casados++; const y = { imp: m.importe, texto: m.texto }; if (!corriente(y, c.nombre)) v.add(clave(y)); } }
      let hay = 0, si = 0; for (const x of E.L) if (x.cuenta === c.nombre && !x.r.contra && !x.r.lote && !x.r.ligado && x.fecha > desde && x.fecha < hasta) { hay++; if (im.usados.has(x.id)) si++; } o.mano = si >= hay * 0.8 ? v.size : 0; if (si >= hay * 0.8 && entero(casados) && !B.some((x) => enOtra(clave(x), c.nombre))) o.mano = casados; ajeno = hay >= 1 && si < hay * 0.5; }   // y casi todo lo anotado en esas fechas tiene que estar en el extracto
    // saldo de la aplicación: el de partida (una coincidencia) o el de cierre de tres días distintos
    if (fiable({ lote: c.inicioLote })) { const s = (b.serie || []).filter((m) => m.corre != null && (!c.alta || m.fecha >= c.alta)), p = s[0], v = new Set(), cierre = new Map(s.map((m) => [m.fecha, m.corre])); if (p) { const a = round2(p.corre - p.importe); if (Math.abs(a) >= 0.01 && (!c.alta || p.fecha > c.alta || (p.fecha === c.alta && !Ls.length)) && igual(E.balanceDay(c.nombre, otroDia(p.fecha, -1)), a) && !ajeno) o.app = true; }
      if (im || Ls.length) for (const [f, x] of cierre) if (Math.abs(x) >= 0.01 && igual(E.balanceDay(c.nombre, f), x)) v.add(x); if (v.size >= 3 && v.size >= cierre.size * 0.6 && !o.fuerte) o.fuerte = "su saldo coincide con el del banco en varias fechas"; }
    return [c.nombre, o];
  }));
  // lo anotado a mano no prueba nada si el saldo que usted puso a la cuenta no es el del banco
  for (const c of act) { const o = res.get(c.nombre); if (conSaldo && Number(c.capital) && !o.app && !o.saldo) o.mano = 0; }
  for (const o of res.values()) if (!o.fuerte && o.mano >= 3 && [...res.values()].every((x) => x === o || o.mano > 2 * x.mano)) o.fuerte = `${o.mano} movimientos del extracto ya estaban anotados en ella`;
  return res;
}

// Elige la cuenta: con prueba y sin contradicción, «detectada»; solo por el nombre del archivo o por ser la única cuenta, «deducida». Si no, cuenta vacía, y
// se pregunta proponiendo la más probable. No hay ninguna tabla de bancos ni de formatos: todo sale de las cuentas del usuario y de lo que ha confirmado.
export function elegirCuenta({ archivo, cabecera, formatoKey, ev, numero }, cuentas, A) {
  const act = cuentas.filter((c) => c.estado !== "Baja"), bancarias = act.filter((c) => !["Corretaje", "Efectivo"].includes(c.tipoCuenta)), todas = [...ev.values()], bien = (n) => !!ev.get(n) && !ev.get(n).contra;
  const txt = ` ${normTexto(`${archivo} ${cabecera}`)} `, cand = act.filter((c) => c.tipoCuenta !== "Corretaje").filter((c) => {
    const fr = [normTexto(c.nombre), normTexto(c.entidad || "")].filter((f) => f && f.split(" ").some((w) => w.length >= 4 && !GEN.has(w)));
    return fr.some((f) => txt.includes(` ${f} `)); }).map((c) => c.nombre);
  // cuentas que usted eligió para este mismo formato; la última, al final
  const uls = [A.ultimas?.[formatoKey] || []].flat().filter((c) => ev.has(c)), ult = uls.at(-1), nom = cand.length === 1 ? cand[0] : "", una = bancarias.length === 1 ? bancarias[0].nombre : "";
  const pregunta = (motivo, propuesta = "") => ({ cuenta: "", origen: "", motivo, propuesta: ev.get(propuesta)?.contra ? "" : propuesta }), si = (o, motivo) => ({ cuenta: o.cuenta, origen: "detectada", prueba: true, motivo });
  const hall = todas.filter((o) => o.num), fuertes = todas.filter((o) => o.fuerte && !o.contra), saldo = todas.filter((o) => (o.saldo || o.app) && !o.contra),
    // que encadene con otro extracto y el formato bastan; que coincida con el saldo que hay en la aplicación (a menudo, uno redondo puesto a mano), no
    pista = (o) => cand.includes(o.cuenta) || una === o.cuenta || (o.saldo && uls.includes(o.cuenta));
  if (hall.length === 1) { const h = hall[0], otra = fuertes.length === 1 ? fuertes[0].cuenta : nom || h.cuenta;
    if (h.contra) return pregunta(`el número de cuenta se recuerda como ${h.cuenta}, pero ${h.contra}`, h.cuenta);
    if (otra !== h.cuenta) return pregunta(`el número de cuenta se recuerda como ${h.cuenta}, pero ${fuertes.length === 1 ? "lo ya anotado" : "el nombre del archivo"} apunta a ${otra}`, h.cuenta);
    return { cuenta: h.cuenta, origen: "detectada", motivo: "número de cuenta reconocido" }; }
  if (hall.length > 1) { const f = fuertes.filter((o) => o.num), s = saldo.filter((o) => o.num); return f.length === 1 ? si(f[0], f[0].fuerte) : !f.length && s.length === 1 ? si(s[0], "el número de cuenta y el saldo coinciden") : pregunta("el número de cuenta puede ser de varias de sus cuentas"); }
  const una_ = fuertes.length === 1 ? fuertes[0] : !fuertes.length && saldo.length === 1 ? saldo[0] : null;
  if (una_ && nom && nom !== una_.cuenta) return pregunta(`el archivo nombra ${nom}, pero ${una_.fuerte ? "los movimientos coinciden con los de" : "el saldo coincide con el de"} ${una_.cuenta}`, nom);
  if (fuertes.length === 1) return si(una_, una_.fuerte);
  if (fuertes.length > 1) return pregunta(`encaja con varias de sus cuentas (${fuertes.map((o) => o.cuenta).join(", ")})`, fuertes[0].cuenta);
  const conPista = saldo.filter(pista);
  if (conPista.length === 1 && (saldo.length === 1 || !nom || nom === conPista[0].cuenta)) return si(conPista[0], cand.includes(conPista[0].cuenta) || una === conPista[0].cuenta ? "su saldo coincide con el del banco" : "la que usted eligió para este mismo formato, y el saldo encaja con ella");
  if (saldo.length === 1) return pregunta(`un saldo coincide con el de ${saldo[0].cuenta}, pero puede ser casualidad y no hay ninguna otra pista`, saldo[0].cuenta);
  if (saldo.length > 1 && !nom) return pregunta(`el saldo coincide con el de varias de sus cuentas (${saldo.map((o) => o.cuenta).join(", ")})`, saldo.find(pista)?.cuenta || saldo[0].cuenta);
  if (nom) return bien(nom) ? { cuenta: nom, origen: "deducida", motivo: "nombre de la cuenta o de la entidad en el archivo" } : pregunta(`el archivo nombra ${nom}, pero ${ev.get(nom)?.contra || "no es una cuenta bancaria activa"}`, nom);
  if (una) return bien(una) ? { cuenta: una, origen: "deducida", motivo: ult ? "la cuenta que usted eligió para este mismo formato de archivo" : "es su única cuenta activa" } : pregunta(`tiene una sola cuenta activa, ${una}, pero ${ev.get(una)?.contra || "no es una cuenta bancaria"}`, una);
  // haber elegido antes una cuenta para este mismo formato es una pista, no una prueba: puede tener otra cuenta en el mismo banco (Q-02)
  if (ult) { const p = [...uls].reverse().find(bien) || ult; return pregunta(`usted eligió ${ult} para este mismo formato de archivo, pero ${ev.get(ult).contra || "ni el saldo ni los movimientos confirman que este también sea suyo"}`, p); }
  return pregunta(`${numero ? "el extracto trae un número de cuenta que aún no se ha asociado a ninguna de las suyas" : "el extracto no trae el número de cuenta"} y nada de lo anotado permite saber de cuál es`);
}

// ---------------------------------------------------------------- lectura: bloques de movimientos
// Devuelve [{ banco (números de cuenta, solo en memoria), cabecera, formatoKey, movs, descartadas, saldoAntes, saldoFin, mapeo, firma, avisos }]
const firmaFila = (filas, i) => (filas[i] || []).map((x) => sinNumeros(String(x ?? "").slice(0, 1000)).trim().toLowerCase()).join("|");
const hoyMas = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
function sano(m, avisos) {
  if (!(Math.abs(m.importe) > 0) || Math.abs(m.importe) > 1e9) { avisos.push(`fila ${m.fila}: importe fuera de rango`); return false; }
  if (m.fecha < "1990-01-01" || m.fecha > hoyMas(366)) { avisos.push(`fila ${m.fila}: fecha fuera de rango`); return false; }
  if (m.saldo != null && !(Math.abs(m.saldo) <= 1e9)) { avisos.push(`fila ${m.fila}: saldo fuera de rango`); m.saldo = null; }   // S4-07
  m.texto = String(m.texto || "Movimiento").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_TEXTO) || "Movimiento";
  return true;
}
export const claveTabla = (formato, filas, cabecera) => `${formato}:${firmaFila(filas, cabecera).slice(0, 120)}`;
// Pone en cada fila el saldo del banco (corre) y su orden (ord). Devuelve el saldo antes de la primera y tras la última (el archivo puede ser descendente)
export function ordenaPorSaldo(movs) {
  let saldoAntes = null, saldoFin = null, serie = [], roto = false; const cs = movs.filter((m) => m.saldo != null);
  if (cs.length >= 1) { // el orden lo dicen los saldos (cada fila parte del saldo de la anterior); si no lo aclaran, las fechas
    const pasos = (xs) => xs.reduce((n, m, i) => n + (i && m.saldo != null && xs[i - 1].saldo != null && Math.abs(round2(xs[i - 1].saldo + m.importe) - m.saldo) < 0.005 ? 1 : 0), 0), rev = [...movs].reverse(), pa = pasos(movs), pd = pasos(rev);
    const desc = pa !== pd ? pd > pa : movs.length > 1 && movs[0].fecha > movs[movs.length - 1].fecha, asc = desc ? rev : movs;
    roto = cs.length === movs.length && Math.max(pa, pd) < movs.length - 1; for (const m of movs) m.corre = m.saldo; asc.forEach((m, i) => { m.ord = i; });
    serie = asc.map((m) => ({ fecha: m.fecha, importe: m.importe, corre: m.saldo }));
    if (asc[0].saldo != null) saldoAntes = round2(asc[0].saldo - asc[0].importe); if (asc[asc.length - 1].saldo != null) saldoFin = round2(asc[asc.length - 1].saldo); }
  return { saldoAntes, saldoFin, serie, roto };
}
export function bloquesDe(lectura, archivo, A) {
  const out = [];
  if (lectura.formato === "n43") {
    // Límites por archivo (S3-07 y S3-08), antes de procesar nada
    if (lectura.n43.reduce((s, c) => s + c.movs.length, 0) > MAX_MOVS) throw new Error(`El extracto tiene más de ${MAX_MOVS.toLocaleString("es-ES")} movimientos: impórtelo por periodos.`);
    if (lectura.n43.length > MAX_CUENTAS) throw new Error(`El fichero trae ${lectura.n43.length} cuentas (como mucho ${MAX_CUENTAS} por archivo): descárguelo del banco por separado.`);
    for (const [i, c] of lectura.n43.entries()) {
      const avisos = [], num = `${c.entidad}${c.oficina}${c.cuenta}`, banco = /^\d{18}$/.test(num) ? [{ ent: c.entidad, ult: num.slice(-4), num }] : [];   // sin clave si no es numérica (S3-12)
      const movs = c.movs.filter((m) => m.fecha && m.importe).map((m, i) => ({ fecha: m.fecha, texto: m.texto, importe: round2(m.importe), saldo: null, fila: i + 1, ref: [m.doc, m.ref1].filter((x) => x && !/^0+$/.test(x)).join("/") })).filter((m) => sano(m, avisos));
      for (const k of ["saldoIni", "saldoFin"]) if (c[k] != null && !(Math.abs(c[k]) <= 1e9)) c[k] = null;
      let corre = c.saldoIni; const serie = movs.map((m) => ({ fecha: m.fecha, importe: m.importe, corre: corre == null ? null : (corre = round2(corre + m.importe)) }));
      movs.forEach((m, k) => { m.corre = serie[k].corre; m.ord = k; });
      out.push({ serie, banco, cabecera: "", formatoKey: `n43:${c.entidad}`, movs, descartadas: [], saldoAntes: c.saldoIni ?? null, saldoFin: c.saldoFin ?? null, avisos, desde: c.desde, hasta: c.hasta, numero: true, ...(lectura.n43.length > 1 ? { parte: `cuenta ${i + 1} de ${lectura.n43.length} del fichero` } : {}) });
    }
    return out;
  }
  const cands = lectura.tablas.map((t, i) => ({ i, m: detectarColumnas(t.filas), n: t.filas.length })).filter((x) => x.m).sort((a, b) => b.n - a.n);
  if (!cands.length) throw new Error("No se reconocen las columnas de fecha e importe del extracto. Active «Revisar antes de importar» para indicarlas a mano.");
  const t = lectura.tablas[cands[0].i], firma = firmaFila(t.filas, cands[0].m.cabecera), formatoKey = claveTabla(lectura.formato, t.filas, cands[0].m.cabecera);
  const guardado = Object.values(A.mapeos || {}).find((g) => g && g.firma === firma && Number.isInteger(g.cabecera));
  const M = guardado ? { ...guardado, cabecera: cands[0].m.cabecera } : { ...cands[0].m };
  if (t.filas.length - M.cabecera - 1 > MAX_MOVS) throw new Error(`El extracto tiene más de ${MAX_MOVS.toLocaleString("es-ES")} filas: impórtelo por periodos.`);
  let r = aplicarMapeo(t.filas, M);
  // Signo: si hay columna de saldo y los saldos encajan mejor con el signo contrario, se invierte (bancos que dan los cargos en positivo)
  const ajuste = (movs, inv) => { let ok = 0; for (let i = 1; i < movs.length; i++) { const a = movs[i - 1], b = movs[i]; if (a.saldo == null || b.saldo == null) continue;
    const imp = (inv ? -1 : 1), d1 = round2(a.saldo + imp * b.importe - b.saldo), d2 = round2(b.saldo + imp * a.importe - a.saldo); if (Math.abs(d1) < 0.01 || Math.abs(d2) < 0.01) ok++; } return ok; };
  if (!guardado && r.movs.some((m) => m.saldo != null) && ajuste(r.movs, true) > ajuste(r.movs, false)) { M.invertir = !M.invertir; r = aplicarMapeo(t.filas, M); }
  const avisos = [], movs = r.movs.filter((m) => sano(m, avisos));
  const { saldoAntes, saldoFin, serie, roto } = ordenaPorSaldo(movs);
  out.push({ serie, banco: numerosDeCuenta(textoCabecera(t.filas, M.cabecera)), cabecera: textoCabecera(t.filas, M.cabecera).slice(0, 400), formatoKey, movs, descartadas: r.descartadas, saldoAntes, saldoFin, roto, avisos, mapeo: M, firma });
  return out;
}

// ---------------------------------------------------------------- duplicados
const ventana = (texto) => (/\b(TRANSF|TRANSFERENCIA|RECIBO|ADEUDO|NOMINA|BIZUM|DOMICILIACION|TRASPASO)\b/.test(normTexto(texto)) ? 1 : 3);
// palabras que dicen algo del movimiento (comercio, contraparte), sin las genéricas de bancos, tarjetas y transferencias
const concretas = memo((s) => [...palabras(s)].filter((w) => claveTexto(w) && !GEN.has(w) && !GEN_TR.has(w)));
// Índice por importe, día y palabra (S4-05): cada búsqueda mira solo lo de esos días, no todo lo que tiene el mismo importe. Lo usado se salta
const cent = (v) => Math.round(v * 100), DIAS = [0, -1, 1, -2, 2, -3, 3];
const mueveDia = memo((k) => { const [f, n] = k.split("|"); return new Date(Date.parse(f) + n * 86400000).toISOString().slice(0, 10); });
const otroDia = (f, n) => (n ? mueveDia(`${f}|${n}`) : f);
class Indice {
  constructor() { this.m = new Map(); this.usados = new Set(); }
  mete(imp, fecha, marca, x) { const k = `${cent(imp)}|${fecha}|${marca}`; let l = this.m.get(k); if (!l) this.m.set(k, (l = { xs: [], i: 0 })); l.xs.push(x); }
  texto(imp, fecha, t, x) { const n = normTexto(t); if (n) this.mete(imp, fecha, "=" + n, x); for (const w of concretas(t)) this.mete(imp, fecha, w, x); }
  libre(k) { const l = this.m.get(k); if (!l) return null; while (l.i < l.xs.length && this.usados.has(l.xs[l.i].id)) l.i++; return l.xs[l.i] || null; }
  // el más cercano en fecha (hasta w días) con alguna de las marcas
  busca(imp, fecha, w, marcas) { for (const d of DIAS) { if (Math.abs(d) > w) break; const b = `${cent(imp)}|${otroDia(fecha, d)}|`; for (const k of marcas) { const x = this.libre(b + k); if (x) return x; } } return null; }
  parecido(imp, fecha, w, t) { const n = normTexto(t); return this.busca(imp, fecha, w, [...(n ? ["=" + n] : []), ...concretas(t)]); }
}
const parecidos = (a, b) => { const na = normTexto(a), B = new Set(concretas(b)); return (!!na && na === normTexto(b)) || concretas(a).some((w) => B.has(w)); };
// Huella antigua (32 bits): puede coincidir por azar. Si la anotación sigue como entró (su propia huella se puede recalcular) se
// comparan fecha, importe y texto; si el usuario la ha editado, se acepta la huella
const mismaAntigua = (m, x, cuenta) => { const igual = [1, 2, 3, 4, 5].some((n) => huella(cuenta, { fecha: x.fecha, importe: x.flow, texto: x.texto || "" }, n) === x.ext);
  return !igual || (x.fecha === m.fecha && Math.abs(x.flow - m.importe) < 0.005 && normTexto(x.texto) === normTexto(m.texto)); };
const literal = memo((s) => sinTildes(s).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim());
// Entre dos extractos, el mismo movimiento con textos de distinto formato: todas las palabras con contenido de uno están en el otro (enteras o
// cortadas), y si los dos traen referencias con cifras, alguna coincide. «APARCAMIENTO NORTE» y «APARCAMIENTO SUR» son distintos (Q-01)
const refs = memo((s) => String(s ?? "").split(/[^A-Za-z0-9]+/).filter((w) => /\d/.test(w)));
const casan = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
const mismoTexto = (a, b) => { const na = normTexto(a), nb = normTexto(b), ra = refs(a), rb = refs(b); if (!na || !nb || (ra.length && rb.length && !ra.some((w) => rb.includes(w)))) return false; if (na === nb) return true;
  let A = concretas(a), B = concretas(b); if (!A.length || !B.length) return false; if (A.length > B.length) [A, B] = [B, A]; return A.every((x) => B.some((y) => casan(x, y))); };
const MAX_CAND = 200;   // con más candidatos parecidos no se puede saber cuál es: no se descarta
// Empareja lo que queda sin pareja en los dos extractos, del más cercano en fecha al más lejano. solo: solo con la misma descripción; si no, vale una
// parecida, pero únicamente cuando no hay varias entre las que elegir
function emparejaExtractos(movs, ix, dias, valen, solo, marca) {   // valen(m, x): si pueden ser el mismo
  const cs = new Map(), alReves = new Map();
  for (const m of movs) { if (m.dup) continue; const w = dias(m), xs = []; let n = 0; const n0 = normTexto(m.texto); if (!n0) continue;
    for (const d of DIAS) { if (Math.abs(d) > w) break; const b = `${cent(m.importe)}|${otroDia(m.fecha, d)}|`; for (const k of solo ? ["=" + n0] : ["=" + n0, ...concretas(m.texto)]) { const l = ix.m.get(b + k); if (!l) continue; ix.libre(b + k);
      for (let i = l.i; i < l.xs.length && n < MAX_CAND; i++) { const x = l.xs[i]; if (ix.usados.has(x.id)) continue; n++; if (valen(m, x) && mismoTexto(m.texto, x.texto) && !xs.includes(x)) xs.push(x); } } }
    if (!xs.length || n >= MAX_CAND && !solo) continue; cs.set(m, xs); for (const x of xs) { if (!alReves.has(x.id)) alReves.set(x.id, new Set()); alReves.get(x.id).add(n0); } }
  const lejos = (m, x) => Math.abs(Date.parse(m.fecha) - Date.parse(x.fecha));
  for (const [m, xs] of [...cs].sort((a, b) => lejos(a[0], a[1][0]) - lejos(b[0], b[1][0]))) { if (!solo && (new Set(xs.map((x) => normTexto(x.texto))).size > 1 || xs.some((x) => alReves.get(x.id).size > 1))) continue;
    const x = xs.find((x) => !ix.usados.has(x.id)); if (x) marca(m, x, true); }
}
// pool: anotaciones de la cuenta [{ id, fecha, flow, titulo, texto, saldo, ext, huella, origen, lote, periodo, pareja (cuenta de la otra mitad de un traspaso), contra }].
// Lo de otro extracto (también lo anotado a mano que un extracto reconoció, Q-12) lleva la fecha, el importe, el texto y el saldo que dio el banco, y en
// «periodo» los datos de ese extracto. b: { desde, hasta, saldoAntes, saldoFin, fk } del que se importa. Por orden:
//  1) importe y saldo tras el movimiento, que identifican la fila; dos extractos que encadenan son contiguos y no comparten nada;
//  2) misma fecha, importe y descripción, tantas veces como se repita ese día en los dos: que el saldo coincida confirma la fila, pero que sea distinto no
//     demuestra que sea otra, porque el banco puede reordenar el día o añadir un movimiento entre dos descargas (Q-15). Solo el exceso es nuevo;
//  3) lo anotado a mano, con el margen de días; 4) el mismo día con un texto de otro formato;
//  5) otra fecha, solo entre formatos distintos y si se demuestra que uno la da corrida: el movimiento falta en su día en un extracto que abarca ese día.
// Lo que queda parecido sin poder demostrarlo se añade y se señala. Marca m.dup = { motivo, tipo: "huella" | "similar", id } o m.posible
export function marcarDups(movs, pool, cuenta, cuentas, b = {}) {
  const largas = new Map(), exts = new Map(), ix = new Indice(), usados = ix.usados, ie = new Indice(), D = { ...extremos(movs), ...b }, porSaldo = new Map(), deLote = new Map(); ie.usados = usados;   // ix: a mano o creado por la aplicación; ie: de otros extractos
  const P = (x) => x.periodo || { desde: x.fecha, hasta: x.fecha }, deP = memo1((p) => pool.filter((x) => x.periodo === p).map((x) => ({ fecha: x.fecha, imp: x.flow, saldo: x.saldo, texto: x.texto, fk: x.fk || p.fk }))),
    // dos extractos encadenan también si comparten el día del corte y sus movimientos se compensan: si todo lo que lista el primero de su último día está al
    // principio del segundo, con los mismos saldos, se solapan
    comparten = (p) => { const mias = movs.map((m) => ({ fecha: m.fecha, imp: m.importe, saldo: m.corre ?? null, texto: m.texto, fk: D.fk })), luego = D.desde > p.desde, [a, z] = luego ? [deP(p), mias] : [mias, deP(p)], fin = luego ? p.hasta : D.hasta, ini = luego ? D.desde : p.desde, s = a.filter((x) => x.fecha === fin);
      // o lo mismo en otro orden, si ese día parten del mismo saldo (con otro formato no: puede ser la fecha valor)
      if (s.length && fin >= ini && p.fk && p.fk === D.fk && mismosDias(s, z.filter((x) => x.fecha === fin), () => true) && mismoExtremo(s, z.filter((x) => x.fecha === fin), -1)) return true;
      return s.length > 0 && s.every((x) => x.saldo != null && z.some((y) => y.saldo != null && cent(y.imp) === cent(x.imp) && cent(y.saldo) === cent(x.saldo) && mismoTexto(x.texto, y.texto) && dif(y.fecha, ini) <= BORDE && (y.fecha === x.fecha || (x.fk !== y.fk && Math.abs(dif(y.fecha, x.fecha)) <= BORDE)))); },
    contiguo = memo1((p) => !comparten(p) && ((igual(D.saldoAntes, p.saldoFin) && D.desde >= otroDia(p.hasta, -BORDE) && D.desde >= p.desde && D.hasta >= p.hasta) || (igual(D.saldoFin, p.saldoAntes) && D.hasta <= otroDia(p.desde, BORDE) && D.hasta <= p.hasta && D.desde <= p.desde)) && (D.hasta !== p.hasta || !yaEstan(p))),
    // si acaban el mismo día (Q-19), son seguidos salvo que todas estas filas, con su importe y su saldo, ya estén en el otro
    yaEstan = (p) => { const k = (f, i, z) => `${f}|${cent(i)}|${z == null ? "" : cent(z)}`, s = new Set(deP(p).map((x) => k(x.fecha, x.imp, x.saldo))); return movs.every((m) => m.corre != null && s.has(k(m.fecha, m.importe, m.corre))); };
  // los que encadenan con uno contiguo, y así sucesivamente: tampoco comparten nada (un día repartido en tres descargas)
  const seguidos = new Set(pool.filter((x) => x.origen === "extracto" && !x.contra).map(P).filter(contiguo)), va = (p, c) => igual(p.saldoFin, c.saldoAntes) && c.desde >= otroDia(p.hasta, -BORDE) && c.desde >= p.desde && c.hasta >= p.hasta;
  if (seguidos.size) { const ps = [...new Set(pool.filter((x) => x.periodo).map(P))]; const antes = new Map([...seguidos].map((c) => [c, igual(D.saldoAntes, c.saldoFin) && c.desde <= D.desde && c.hasta <= D.hasta])); for (const c of seguidos) for (const p of ps) if (!seguidos.has(p) && p !== c && (antes.get(c) ? va(p, c) : va(c, p))) { antes.set(p, antes.get(c)); seguidos.add(p); } }
  // distinto: los dos formatos se conocen y no son el mismo. Lo importado con la 2.30.x no lo guarda, y de lo que no se sabe no se exige nada (Q-16, Q-17)
  const distinto = (x) => { const f = x.fk || P(x).fk; return !!D.fk && !!f && f !== D.fk; };
  const otroFormato = (x) => !D.fk || !(x.fk || P(x).fk) || (x.fk || P(x).fk) !== D.fk;
  const ic = new Indice();   // de los contiguos, lo de los días comunes
  for (const x of pool) {
    const e = x.origen === "extracto" && !x.contra, I = e ? ie : ix; if (e && contiguo(P(x))) { if (x.fecha >= D.desde && x.fecha <= D.hasta) ic.texto(x.flow, x.fecha, x.texto, x); continue; }
    I.texto(x.flow, x.fecha, x.texto, x); I.mete(x.flow, x.fecha, "#", x); if (x.contra) ix.mete(x.flow, x.fecha, "#creada", x); if (x.pareja) { I.mete(x.flow, x.fecha, "#pareja", x); I.mete(x.flow, x.fecha, "#pareja:" + x.pareja, x); }
    if (e) { const l = literal(x.texto); if (l) ie.mete(x.flow, x.fecha, "~" + l, x); if (x.saldo != null) { const k = `${cent(x.flow)}|${cent(x.saldo)}`; if (!porSaldo.has(k)) porSaldo.set(k, []); porSaldo.get(k).push(x); } const q = x.lote || ""; if (!deLote.has(q)) deLote.set(q, []); deLote.get(q).push(x); }
    if (x.origen !== "extracto") { ix.mete(x.flow, x.fecha, "#mano", x); if (!concretas(x.texto).length) ix.mete(x.flow, x.fecha, "#mano0", x); }
    if (x.huella) largas.set(x.huella, x); else if (x.ext) { if (!exts.has(x.ext)) exts.set(x.ext, []); exts.get(x.ext).push(x); } }
  // primero, alineando los extractos que traen saldo: lo que se comparte con cada uno queda decidido, y lo demás de ese extracto no puede ser un duplicado
  const fuera = new Set(), porId = new Map(pool.map((x) => [x.id, x])), sobre = [], vistas = new Map();
  if (!D.roto && movs.length && movs.every((m) => m.corre != null)) { const bs = [...movs].sort((a, z) => (a.ord ?? 0) - (z.ord ?? 0));
    for (const L of D.lotes || []) { if (L.hasta < otroDia(D.desde, -CERCA) || L.desde > otroDia(D.hasta, CERCA)) continue; const r = alinea(bs, L, D.fk); if (!r) continue;
      if (r.nada) continue;   // no se alinean: el banco ha podido reordenar o cambiar algo; se decide fila a fila
      for (const x of L.filas) vistas.set(x.id, (vistas.get(x.id) || 0) + 1); sobre.push(r); }
    // una fila puede estar en varios extractos: solo queda decidida si se ha podido alinear con todos ellos
    const enN = new Map(); for (const L of D.lotes || []) for (const x of L.filas) enN.set(x.id, (enN.get(x.id) || 0) + 1); for (const [k, n] of vistas) if (n === enN.get(k)) fuera.add(k); }
  // con saldo en los dos y distinto no es la misma fila, salvo que otro formato ordene de otra manera los movimientos de un mismo día completo
  const conS = (m, x) => m.corre != null && x.saldo != null, dentroDe = (f, p) => f > p.desde && f < p.hasta, porS = new Map(), 
    // dos formatos sin saldo que solo se tocan en los días del corte: igual fecha, importe y texto no demuestran que sea el mismo (uno puede dar la fecha valor)
    soloBorde = memo1((p) => dif(D.hasta < p.hasta ? D.hasta : p.hasta, D.desde > p.desde ? D.desde : p.desde) <= BORDE && (D.desde > p.desde) === (D.hasta > p.hasta) && D.desde !== p.desde),
    // lo importado sin lote (2.30.x o revisión manual) no dice qué días abarcaba. Si con ese formato no hay nada en medio de estas fechas, solo se tocan en el corte:
    // vale si no se sabe el formato y los días comunes listan los mismos importes (el título pudo cambiarlo el usuario); si no, se añade y se señala
    todas = (a, z) => { const c = new Map(); for (const v of z) c.set(v, (c.get(v) || 0) + 1); return a.every((v) => { const n = c.get(v) || 0; c.set(v, n - 1); return n > 0; }); },   // o el extracto entero ya estaba
    sinLote = new Map(), delCorte = (x) => { const f = x.fk || ""; if (!sinLote.has(f)) { const xs = pool.filter((y) => y.periodo && !y.periodo.id && (y.fk || "") === f && y.fecha >= D.desde && y.fecha <= D.hasta), k = (y) => `${y.fecha}|${cent(y.importe ?? y.flow)}`, ds = new Set(xs.map((y) => y.fecha));
      sinLote.set(f, xs.some((y) => dif(y.fecha, D.desde) > BORDE && dif(D.hasta, y.fecha) > BORDE) ? false : f || (xs.map(k).sort().join("\n") !== movs.filter((m) => ds.has(m.fecha)).map(k).sort().join("\n") && !todas(movs.filter((m) => !m.ext || !exts.has(m.ext)).map(k), xs.map(k)))); } return sinLote.get(f); },
    dudoso = (m, x) => !conS(m, x) && !!x.periodo && !x.periodo.id && otroFormato(x) && delCorte(x),
    vale = (m, x) => !fuera.has(x.id) && !dudoso(m, x) && (!m.otra || m.otra !== x.id) && (conS(m, x) || !x.periodo || !distinto(x) || !soloBorde(P(x))) && (!conS(m, x) || igual(m.corre, x.saldo) || (mismaFecha(x.lote || "") && otroFormato(x) && dentroDe(m.fecha, P(x)) && dentroDe(x.fecha, D)));
  const iguales = new Map(), mismaFecha = (q) => { if (!iguales.has(q)) iguales.set(q, movs.some((o) => o.dup?.x.origen === "extracto" && (o.dup.x.lote || "") === q && o.fecha === o.dup.x.fecha && igual(o.corre, o.dup.x.saldo))); return iguales.get(q); };   // alguna fila que coincide por saldo lleva la misma fecha
  const marca = (m, x, firme, ya) => { usados.add(x.id); m.dup = { tipo: ya ? "huella" : "similar", id: x.id, firme, x, motivo: ya ? `Ya importado antes (mismo movimiento del extracto, ${fecha(x.fecha)})` : `Ya anotado el ${fecha(x.fecha)} («${String(x.titulo || "").slice(0, 60)}»${x.origen === "extracto" ? ", de otro extracto" : ""})` }; };
  sobre.sort((a, z) => z.de.size - a.de.size);   // primero el que más comparte: si es el mismo archivo otra vez, decide él solo
  for (const r of sobre) for (const [m, f] of r.de) { if (m.dup) continue; let x = porId.get(f.id); if (!x) continue; if (usados.has(x.id)) x = (porSaldo.get(`${cent(m.importe)}|${cent(m.corre)}`) || []).find((y) => !usados.has(y.id) && Math.abs(dif(y.fecha, m.fecha)) <= CERCA); if (!x) continue;   // dos filas con el mismo saldo: vale la otra
    marca(m, x, true, true); m.alineada = true; if (x.origen === "extracto") porS.set(x.lote || "", (porS.get(x.lote || "") || 0) + 1); }
  for (const r of sobre) for (const [m, f] of r.duda) if (!m.dup && porId.get(f.id)) m.dudaX = porId.get(f.id);
  let casaSaldo; { const G = new Map(), sello = (m, x) => { marca(m, x, true, true); if (x.origen === "extracto") porS.set(x.lote || "", (porS.get(x.lote || "") || 0) + 1); };
    for (const m of movs) if (m.corre != null) { const k = `${cent(m.importe)}|${cent(m.corre)}`; if (porSaldo.has(k)) { if (!G.has(k)) G.set(k, []); G.get(k).push(m); } }
    // con el mismo formato, el mismo día; con otro, a pocos días y en el mismo orden, porque un saldo puede repetirse. Primero las que tienen el mismo texto;
    // las que no, después de mirar si hay otra igual ese día (si aparece una compra anterior, otra fila puede llegar a ese mismo saldo)
    // el mismo saldo con otro texto solo es la misma fila si también coinciden la anterior y la siguiente; si no, se añade y se señala
    const orden = movs.filter((m) => m.corre != null).sort((a, z) => (a.ord ?? 0) - (z.ord ?? 0)), pos = new Map(orden.map((m, i) => [m, i])), vecinas = (m, x) => [-1, 1].every((d) => { const y = orden[pos.get(m) + d]; return !y || (m.fecha === x.fecha && (y.fecha < P(x).desde || y.fecha > P(x).hasta)) || porSaldo.has(`${cent(y.importe)}|${cent(y.corre)}`); });
    casaSaldo = (texto) => { for (const [k, ms0] of G) { const ms = ms0.filter((m) => !m.dup), xs = porSaldo.get(k), va = (m, x) => mismoTexto(m.texto, x.texto) || (!texto && vecinas(m, x)), libre = (x) => !usados.has(x.id) && !fuera.has(x.id);
      for (const m of ms) { const l = xs.filter((x) => libre(x) && !otroFormato(x) && x.fecha === m.fecha), x = l.find((y) => mismoTexto(y.texto, m.texto)) || (texto ? null : l.find((y) => vecinas(m, y))); if (x) sello(m, x); }
      for (const [m, x] of casaPorFecha(ms.filter((m) => !m.dup), xs.filter((x) => libre(x) && otroFormato(x)), CERCA)) if (va(m, x)) sello(m, x); } }; casaSaldo(true); }
  // entre dos formatos, las parejas por saldo van en el mismo orden en los dos: si un saldo se repite, sobra la que se cruza con las demás
  if (!D.roto) for (const [q, n] of porS) { const ps = movs.filter((m) => m.dup && !m.alineada && m.dup.x.origen === "extracto" && (m.dup.x.lote || "") === q).sort((a, z) => (a.ord ?? 0) - (z.ord ?? 0)); if (ps.length < 2 || ps.length > 600 || ps.every((m) => m.fecha === m.dup.x.fecha)) continue;
    const antes = ps[0].dup.x.periodo?.desde < D.desde, T = [], de = []; let fin = -1; ps.forEach((m, i) => { T[i] = 1 + (antes ? -i : i) * 1e-6; de[i] = -1; for (let j = 0; j < i; j++) if (ps[j].dup.x.fecha <= m.dup.x.fecha && T[j] + 1 + (antes ? -i : i) * 1e-6 > T[i]) { T[i] = T[j] + 1 + (antes ? -i : i) * 1e-6; de[i] = j; } if (fin < 0 || T[i] > T[fin]) fin = i; });
    const bien = new Set(); for (let i = fin; i >= 0; i = de[i]) bien.add(ps[i]); for (const m of ps) if (!bien.has(m)) { usados.delete(m.dup.id); m.otra = m.dup.id; delete m.dup; } }
  const libreQue = (I, k, ok) => { const l = I.m.get(k); if (!l) return null; I.libre(k); for (let i = l.i; i < l.xs.length && i < l.i + MAX_CAND; i++) if (!usados.has(l.xs[i].id) && ok(l.xs[i])) return l.xs[i]; return null; };
  // en los días comunes, misma fecha, importe y texto: son los mismos, tantas veces como se repitan en los dos, aunque el saldo sea otro. Con dos formatos
  // que solo se tocan en el corte, hace falta además que otra fila o el cierre del día lo confirmen: uno de ellos puede dar la fecha valor
  { const cierres = new Map(), cierra = (p, f) => { const k = `${p.id || ""}|${f}`; if (!cierres.has(k)) { cierres.set(k, mismoExtremo(movs.filter((m) => m.fecha === f).map((m) => ({ imp: m.importe, saldo: m.corre ?? null })), deP(p).filter((x) => x.fecha === f), 1)); } return cierres.get(k); };
    // con saldo en los dos y un solo día en común, puede ser el corte de dos descargas seguidas: hace falta que otra fila, o el saldo al empezar o al cerrar el día, digan que es el
    // mismo tramo (Q-19, Q-20). Si no, se añade y se señala
    const parte = (p, f) => mismoExtremo(movs.filter((m) => m.fecha === f).map((m) => ({ imp: m.importe, saldo: m.corre ?? null })), deP(p).filter((x) => x.fecha === f), -1),
      corte = (m, x) => { const p = P(x); return conS(m, x) && (D.desde > p.desde ? D.desde : p.desde) === (D.hasta < p.hasta ? D.hasta : p.hasta) && !mismaFecha(x.lote || "") && !cierra(p, m.fecha) && !parte(p, m.fecha); };
    const seguro = (m, x) => !corte(m, x) && (!distinto(x) || !soloBorde(P(x)) || (conS(m, x) && (mismaFecha(x.lote || "") || cierra(P(x), m.fecha))));
    for (const m of movs) if (!m.dup && normTexto(m.texto)) { const x = libreQue(ie, `${cent(m.importe)}|${m.fecha}|=${normTexto(m.texto)}`, (y) => !fuera.has(y.id) && m.otra !== y.id && !seguidos.has(P(y)) && mismoTexto(m.texto, y.texto) && !dudoso(m, y) && seguro(m, y)); if (x) marca(m, x, true, true); } }
  casaSaldo(false);
  const larga = (h, m) => { const x = h && largas.get(h); return x && !usados.has(x.id) && vale(m, x) && !(x.origen === "extracto" && !x.contra && contiguo(P(x))) ? x : null; };
  for (const m of movs) { if (m.dup) continue; const x = larga(m.huella, m) || larga(m.huellaAnt, m) || (exts.get(m.ext) || []).find((y) => !usados.has(y.id) && vale(m, y) && mismaAntigua(m, y, cuenta)); if (x) marca(m, x, true, true); }
  for (const m of movs) if (!m.dup) { const l = literal(m.texto), x = l && libreQue(ie, `${cent(m.importe)}|${m.fecha}|~${l}`, (y) => vale(m, y)); if (x) marca(m, x, true, true); }
  // si dos o más movimientos que no se repiten aparecen siempre corridos los mismos días, el otro formato da otra fecha: se comparan todos con ese desfase
  for (const [, xs] of deLote) { const p = P(xs[0]); if (!otroFormato(xs[0]) || p.hasta < D.desde || p.desde > D.hasta) continue; const cl = (f, t) => `${cent(f)}|${literal(t)}`;
    if (xs.every((x) => x.saldo != null) && movs.every((m) => m.corre != null)) continue;
    const dias_ = new Map(); for (const x of xs) { const k = `${x.fecha}|${cl(x.flow, x.texto)}`; dias_.set(k, (dias_.get(k) || 0) + 1); } const nota = (d) => { const u = new Map(); let n = 0, de = 0; for (const m of movs) { const f = otroDia(m.fecha, -d); if (f < p.desde || f > p.hasta) continue; de++; const k = `${f}|${cl(m.importe, m.texto)}`, q = u.get(k) || 0; if (q < (dias_.get(k) || 0)) { u.set(k, q + 1); n++; } } return { d, n, de }; };
    const cero = nota(0), { d, n, de } = [1, -1, 2, -2, 3, -3].map(nota).sort((a, z) => z.n - a.n)[0]; if (n < 4 || n < de * 0.85 || cero.n > n * 0.7) continue;
    const suyos = new Set(xs.map((x) => x.id)); for (const m of movs) if (m.dup && suyos.has(m.dup.id) && !conS(m, m.dup.x)) { usados.delete(m.dup.id); delete m.dup; }
    const dia = new Map(); for (const x of xs) if (!usados.has(x.id)) { const k = `${otroDia(x.fecha, d)}|${cl(x.flow, x.texto)}`; if (!dia.has(k)) dia.set(k, []); dia.get(k).push(x); }
    for (const m of movs) if (!m.dup) { const x = dia.get(`${m.fecha}|${cl(m.importe, m.texto)}`)?.shift(); if (x && !conS(m, x)) marca(m, x, true, true); } p.corrido = d; }
  // a mano: primero los que se parecen de verdad; si hay varios iguales en días cercanos, se emparejan de forma que quede el menor número suelto
  { const G = new Map(), pon = (k, i, v) => { let g = G.get(k); if (!g) G.set(k, (g = [[], []])); g[i].push(v); }; for (const x of pool) if (!(x.origen === "extracto" && !x.contra) && !usados.has(x.id)) pon(`${cent(x.flow)}|${normTexto(x.texto)}`, 1, x); for (const m of movs) if (!m.dup) { const k = `${cent(m.importe)}|${normTexto(m.texto)}`; if (G.has(k)) pon(k, 0, m); }
    for (const [k, [ms, xs]] of G) if (!k.endsWith("|") && ms.length && xs.length) for (const [m, x] of casaPorFecha(ms, xs, ventana(ms[0].texto))) marca(m, x, true); }
  for (const m of movs) if (!m.dup) { const x = ix.parecido(m.importe, m.fecha, ventana(m.texto), m.texto); if (x) marca(m, x, true); }
  // el mismo movimiento con otra fecha: falta en su día en un extracto que abarca ese día (sin contar el último, que puede estar a medias)
  // En los bordes solo vale si el otro extracto no sigue más allá: si sigue, puede ser de antes o de después
  // si el que falta es el de este extracto y en el otro hay varios iguales esos días, no se sabe cuál es
  const repetido = (m, x) => { let n = 0; for (const d of DIAS) n += (ie.m.get(`${cent(m.importe)}|${otroDia(m.fecha, d)}|=${normTexto(x.texto)}`)?.xs || []).filter((y) => y.lote === x.lote).length; return n > 1; };
  const cabe = (f, p, o) => f >= p.desde && f < p.hasta && (dif(f, p.desde) > BORDE || o.desde >= p.desde) && (dif(p.hasta, f) > BORDE || o.hasta <= p.hasta), 
    // con saldo en los dos y distinto, solo si las filas que sí coinciden por saldo muestran ese mismo desfase entre los dos formatos (Q-15)
    desfases = new Map(), desf = (m, x) => { const q = x.lote || ""; if (!desfases.has(q)) desfases.set(q, new Set(movs.filter((o) => o.dup && o.corre != null && o.dup.x.origen === "extracto" && (o.dup.x.lote || "") === q && igual(o.corre, o.dup.x.saldo)).map((o) => dif(o.fecha, o.dup.x.fecha)))); return desfases.get(q).has(dif(m.fecha, x.fecha)); },
    // de lo importado sin lote (con la 2.30.x o con la revisión manual) no se sabe qué días abarcaba cada extracto: no se puede decir que falte en su día
    falta = (m, x) => !fuera.has(x.id) && otroFormato(x) && !!P(x).id && (!conS(m, x) || (!seguidos.has(P(x)) && desf(m, x))) && !P(x).corrido && (cabe(x.fecha, D, P(x)) || (cabe(m.fecha, P(x), D) && !repetido(m, x)));
  for (const solo of [true, false]) emparejaExtractos(movs, ie, () => 0, vale, solo, marca);
  for (const solo of [true, false]) emparejaExtractos(movs, ie, () => BORDE, falta, solo, marca);
  for (const m of movs) {
    if (m.dup) continue;
    if (m.dudaX) { m.posible = `Mismo importe y saldo que «${String(m.dudaX.titulo || "").slice(0, 60)}» del ${fecha(m.dudaX.fecha)}, de otro extracto`; m.posibleX = m.dudaX; continue; }
    const info = concretas(m.texto).length > 0, tr = esTransferencia(m.texto), nm = tr ? nombraCuenta(m.texto, cuentas, cuenta)?.nombre : "", n = normTexto(m.texto);
    // la otra mitad de un traspaso ya anotado; o anotado a mano ese día y una de las dos descripciones no dice nada concreto
    const par = !tr ? [] : nm ? ["#pareja:" + nm] : info ? [] : ["#pareja"], k0 = `${cent(m.importe)}|${m.fecha}|`;
    const x = ix.busca(m.importe, m.fecha, 3, [...(RE_APORTE.test(n) && !RE_NO_TR.test(n) ? ["#creada"] : []), ...par, ...(tr && !nm ? ["#creada"] : [])]) || (par.length ? libreQue(ie, k0 + par[0], (y) => vale(m, y)) : null) || ix.busca(m.importe, m.fecha, 0, [info ? "#mano0" : "#mano"]);
    if (x) { marca(m, x, false); continue; }
    const p = ix.busca(m.importe, m.fecha, 0, ["#"]) || libreQue(ie, k0 + "#", (y) => !fuera.has(y.id) && !seguidos.has(P(y))) || ix.busca(m.importe, m.fecha, 3, ["#creada"]); if (p) { m.posible = p.contra ? `Mismo importe que la mitad de un traspaso creada el ${fecha(p.fecha)}, con otra descripción` : `${mismoTexto(m.texto, p.texto) ? "Igual que" : "Mismo importe y día que"} «${String(p.titulo || "").slice(0, 60)}»${mismoTexto(m.texto, p.texto) ? ` del ${fecha(p.fecha)}, de otro extracto` : ", con otra descripción"}`; m.posibleX = p; continue; }
    // muy parecido, pero en otra fecha, en un extracto con otro formato que toca estos días y sin saldo para decidir: se añade y se señala
    const g = gemelo(ix, m, (y) => !usados.has(y.id) && !y.contra, CERCA); if (g) { m.posible = `Parecido a «${String(g.titulo || "").slice(0, 60)}», anotado a mano el ${fecha(g.fecha)}`; m.posibleX = g; continue; }
    const q = gemelo(ie, m, (y) => !fuera.has(y.id) && (!conS(m, y) || (!usados.has(y.id) && !seguidos.has(P(y)))) && (otroFormato(y) || (!usados.has(y.id) && cabe(y.fecha, D, P(y)))) && D.desde <= otroDia(P(y).hasta, BORDE) && D.hasta >= otroDia(P(y).desde, -BORDE)); if (q) { m.posible = `Parecido a «${String(q.titulo || "").slice(0, 60)}» del ${fecha(q.fecha)}, de otro extracto`; m.posibleX = q; }
  }
  // versiones anteriores no sumaban la comisión ni el impuesto: se añade con el importe bueno y se señala, para que el usuario quite el antiguo
  for (const m of movs) if (!m.dup && !m.posible && m.sinSumar) { const x = ie.libre(`${cent(m.sinSumar)}|${m.fecha}|=${normTexto(m.texto)}`); if (x) { usados.add(x.id); m.posible = `Ya anotado sin la comisión o el impuesto, por ${String(m.sinSumar).replace(".", ",")} €: quite el anterior`; m.posibleX = x; } }
  // los saldos dicen que son contiguos, pero comparten un día y tienen un movimiento igual en él: lo normal es que sean dos (Q-01), pero también saldría así si el
  // banco hubiera añadido otro igual entre las dos descargas. No se puede saber: se añade y se señala
  for (const m of movs) if (!m.dup && !m.posible) { const x = ic.libre(`${cent(m.importe)}|${m.fecha}|=${normTexto(m.texto)}`); if (x && mismoTexto(m.texto, x.texto)) { ic.usados.add(x.id); m.posible = `Igual que «${String(x.titulo || "").slice(0, 60)}» de ese mismo día, de otro extracto; por el saldo parecen dos`; m.posibleX = x; } }
  return movs;
}
// Dos extractos de una cuenta con saldo son tramos seguidos de la misma lista: se alinean fila a fila por importe y saldo. bs: filas del que se importa, en su
// orden. L: otro ya importado, con sus filas en cualquier orden: se rehace con sus saldos. Devuelve null si no se puede comprobar así; si no, { de: fila → fila
// de L, duda: filas que solo podrían ser las mismas } (vacío si no comparten nada)
function alinea(bs, L, fk) {
  const n = L.filas.length; if (!n || n > 20000 || L.roto || !L.completo || L.saldoAntes == null || L.saldoFin == null || L.filas.some((x) => x.saldo == null)) return null;
  const sig = new Map(); for (const x of [...L.filas].sort((a, z) => (a.fecha < z.fecha ? 1 : a.fecha > z.fecha ? -1 : 0))) { const k = cent(x.saldo - x.imp); if (!sig.has(k)) sig.set(k, []); sig.get(k).push(x); }
  // cada fila va de un saldo al siguiente: se recorren todas una vez (camino de Euler), empezando por las más antiguas
  const Q = [], pila = [null]; while (pila.length) { const u = pila[pila.length - 1], x = sig.get(u ? cent(u.saldo) : cent(L.saldoAntes))?.pop(); if (x) pila.push(x); else { pila.pop(); if (u) Q.push(u); } } Q.reverse();
  if (Q.length !== n || cent(Q[n - 1].saldo) !== cent(L.saldoFin) || Q.some((x, i) => i && cent(Q[i - 1].saldo) !== cent(x.saldo - x.imp))) return null;
  const son = (m, x) => cent(m.importe) === cent(x.imp) && cent(m.corre) === cent(x.saldo) && Math.abs(dif(m.fecha, x.fecha)) <= (x.fk && fk && x.fk !== fk ? CERCA : 0), ops = [];
  const prueba_ = (i, j) => { const k = Math.min(bs.length - i, n - j); let a = 99, z = -99; for (let q = 0; q < k; q++) { if (!son(bs[i + q], Q[j + q])) return; const d = dif(bs[i + q].fecha, Q[j + q].fecha); if (d < a) a = d; if (d > z) z = d; } ops.push({ i, j, k, ancho: z - a }); };
  for (let j = 0; j < n && ops.length < 20; j++) if (son(bs[0], Q[j])) prueba_(0, j); for (let i = 1; i < bs.length && ops.length < 20; i++) if (son(bs[i], Q[0])) prueba_(i, 0);
  const sigue = igual(bs[bs.length - 1].corre, L.saldoAntes) || cent(bs[0].corre - bs[0].importe) === cent(L.saldoFin), de = new Map(), duda = new Map();
  if (!ops.length) return { de, duda, nada: true };
  ops.sort((a, z) => a.ancho - z.ancho || z.k - a.k); const o = ops[0], pon = (M) => { for (let q = 0; q < o.k; q++) M.set(bs[o.i + q], Q[o.j + q]); };
  // también podrían ser contiguos, y lo repetido, otros movimientos iguales que se compensan: con el mismo formato y fecha son los mismos; si no, hay duda
  const total = o.k === Math.min(bs.length, n); pon(sigue && !total && !(L.filas[0].fk === fk) && o.k <= 6 ? duda : de); return { de, duda };
}
// El saldo dice que en estas fechas sobra exactamente lo que suman uno o varios de los añadidos que tienen otro igual a pocos días: se señalan (Q-15)
export function senalaPorSaldo(movs, pool, dif) {
  if (dif == null || Math.abs(dif) < 0.005) return; const ix = new Indice(); for (const x of pool) ix.texto(x.flow, x.fecha, x.texto, x);
  const cs = movs.filter((m) => !m.dup && !m.posible).map((m) => ({ m, x: gemelo(ix, m, () => true) })).filter((c) => c.x), una = cs.filter((c) => igual(c.m.importe, dif)), xs = una.length ? una : igual(round2(cs.reduce((t, c) => t + c.m.importe, 0)), dif) ? cs : [];
  for (const { m, x } of xs) { m.posible = `Igual que «${String(x.titulo || "").slice(0, 60)}» del ${fecha(x.fecha)}, y el saldo cuadraría sin ${xs.length > 1 ? "ellos" : "él"}`; m.posibleX = x; }
}
// si un movimiento del banco y algo anotado a mano pueden ser el mismo, con el margen de días de lo anotado a mano
export const mismoAMano = (m, x) => cent(m.importe) === cent(x.flow) && Math.abs(dif(m.fecha, x.fecha)) <= ventana(m.texto) && parecidos(m.texto, x.texto);
// Parejas de dos listas de fechas, con w días de margen: las más posibles y, entre ellas, las más cercanas
function casaPorFecha(ms, xs, w) {
  const f = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0), A = [...ms].sort(f), B = [...xs].sort(f), out = [];
  if (A.length * B.length > 40000) { for (let i = 0, j = 0; i < A.length && j < B.length;) { const d = dif(A[i].fecha, B[j].fecha); if (Math.abs(d) <= w) out.push([A[i++], B[j++]]); else if (d < 0) i++; else j++; } return out; }
  const n = B.length + 1, T = new Float64Array((A.length + 1) * n);   // nota: 1.000 por pareja menos los días de distancia
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) { const d = Math.abs(dif(A[i].fecha, B[j].fecha)); T[i * n + j] = Math.max(T[(i + 1) * n + j], T[i * n + j + 1], d <= w ? T[(i + 1) * n + j + 1] + 1000 - d : 0); }
  for (let i = 0, j = 0; i < A.length && j < B.length;) { const d = Math.abs(dif(A[i].fecha, B[j].fecha)), v = T[i * n + j]; if (d <= w && v === T[(i + 1) * n + j + 1] + 1000 - d) out.push([A[i++], B[j++]]); else if (v === T[(i + 1) * n + j]) i++; else j++; }
  return out;
}
const memo1 = (fn) => { const M = new Map(); return (k) => { if (!M.has(k)) M.set(k, fn(k)); return M.get(k); }; };
// una fila parecida de otro extracto a pocos días, aunque ya tenga pareja
function gemelo(ie, m, ok, w = BORDE) { for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) if (Math.abs(d) <= w) for (const k of ["=" + normTexto(m.texto), ...concretas(m.texto)]) { const x = (ie.m.get(`${cent(m.importe)}|${otroDia(m.fecha, d)}|${k}`)?.xs || []).slice(0, 50).find((y) => ok(y) && mismoTexto(m.texto, y.texto)); if (x) return x; } return null; }
const fecha = (f) => String(f || "").split("-").reverse().join("/");

// ---------------------------------------------------------------- saldos
// Tramos seguidos de lo importado con la revisión manual, que no guarda qué días abarcaba cada extracto: cada fila parte del saldo de la anterior (Q-20).
// xs: [{ fecha, flow, saldo }]. Devuelve [{ filas, desde, hasta, saldoAntes, saldoFin }]
export function tramosDe(xs) {
  const sale = new Map(), llegan = new Map(), ini = (x) => cent(x.saldo - x.flow), out = [], ord = [...xs].sort((a, z) => (a.fecha < z.fecha ? 1 : a.fecha > z.fecha ? -1 : 0));
  for (const x of ord) { const k = ini(x); if (!sale.has(k)) sale.set(k, []); sale.get(k).push(x); llegan.set(cent(x.saldo), (llegan.get(cent(x.saldo)) || 0) + 1); }
  const camino = (k0) => { const Q = [], pila = [null]; while (pila.length) { const u = pila[pila.length - 1], x = sale.get(u ? cent(u.saldo) : k0)?.pop(); if (x) pila.push(x); else { pila.pop(); if (u) Q.push(u); } } Q.reverse(); if (!Q.length) return; const e = extremos(Q); out.push({ filas: Q, ...e, saldoAntes: k0 / 100, saldoFin: Q[Q.length - 1].saldo }); };
  for (const [k, l] of [...sale]) for (let n = l.length - (llegan.get(k) || 0); n > 0; n--) camino(k);
  for (const x of [...ord].reverse()) if (sale.get(ini(x))?.includes(x)) camino(ini(x));   // lo que vuelve al saldo de partida
  return out;
}
// De qué lado de un extracto queda una fila de otro que no está en él: −1 antes, 1 después, 0 en medio (entonces sobra o falta en uno de los dos). En los
// bordes, el mismo día o unos pocos después, es del extracto vecino. p: el extracto de esa fila, para el caso de dos que empiezan el mismo día (S6-01)
export function lado(f, D, p) {
  if (f < D.desde) return -1; if (f > D.hasta) return 1;
  if (p && igual(p.saldoFin, D.saldoAntes) && p.hasta <= otroDia(D.desde, BORDE) && !(igual(p.saldoAntes, D.saldoFin) && p.desde > D.desde)) return -1; if (p && igual(p.saldoAntes, D.saldoFin) && p.desde >= otroDia(D.hasta, -BORDE)) return 1;
  const a = dif(f, D.desde), z = dif(D.hasta, f); return Math.min(a, z) > BORDE ? 0 : p && p.desde < D.desde && a <= BORDE && !(p.hasta > D.hasta && z < a) ? -1 : p && p.hasta > D.hasta && z <= BORDE ? 1 : p && p.desde === D.desde && a === 0 ? -1 : 0;
}
// Comprueba el saldo del tramo: lo que suman las filas del extracto, y lo que hay de más en la aplicación en esas fechas y el banco no lista (sobra)
export function comprobarSaldo(D, movs, sobra) {
  if (D.saldoAntes == null || D.saldoFin == null || !movs.length) return { estado: "sin datos" };
  const d = round2(D.saldoAntes + movs.reduce((s, m) => s + m.importe, 0) - D.saldoFin + sobra);
  return { estado: Math.abs(d) < 0.005 ? "cuadra" : "no cuadra", dif: d };
}

// ---------------------------------------------------------------- clasificación
// Clasificado por el diccionario de comercios y sin tocar después: no cuenta como decisión del usuario (R3)
export const deDiccionario = (r) => !!r.auto && r.auto === r.concepto;
// Textos del banco que no dicen con quién o de qué es el movimiento (transferencias, bizum y cajeros sin más datos): el mismo
// texto puede ser cualquier cosa, así que del historial solo vale el mismo texto con el mismo importe exacto (R4)
const VACIAS = new Set("A AL BIZUM CAJERO CON DE DEL DINERO DISPOSICION EMITIDA EN ENVIADA ENVIADO ENVIO FAVOR INGRESO INMEDIATA ORDEN PAGO PAGOS PERIODICA POR RECIBIDA RECIBIDO RETIRADA SEPA SU TRANSF TRANSFER TRANSFERENCIA TRANSFERENCIAS TRASPASO TRASPASOS TRF".split(" ")), RE_CAJERO = /^(REINT|REINTEGRO)\b/;
export const esGenerico = (texto) => { const ws = normTexto(texto).split(" ").filter(Boolean); return !ws.length || RE_CAJERO.test(ws[0]) || ws.every((w) => VACIAS.has(w)); };
// Una transferencia genérica no dice a qué cuenta va, y el mismo importe puede cambiar de destino de un mes a otro: ni el importe ni lo
// clasificado antes bastan. Solo valen una regla del usuario o el extracto de la otra cuenta; lo anterior se queda en una sugerencia
export const transferenciaGenerica = (texto) => esGenerico(texto) && esTransferencia(texto);
export const anteriorIgual = (m, P) => { const g = transferenciaGenerica(m.texto) && P.porGen.get(claveGen(m.texto, m.importe)); return g?.size === 1 ? [...g][0] : ""; };
const claveGen = (texto, imp) => `${normTexto(texto)}|${Math.round(imp * 100)}`;
export function preparar(S) {
  const cat = S.cat, valido = (c, imp) => { const k = cat.concepto.get(c); return !!k && (!k.estado || k.estado === "Activo") && effects(cat, k).sen === (imp > 0 ? "Entrada" : "Salida"); };
  const porGen = new Map(), hist = new Map(), porTit = new Map(), porImp = new Map(), porPal = new Map(), lim = hoyMas(-400);
  for (const x of S.E.L) {
    if (!x.c || !x.flow || esPendiente(x.concepto) || x.r.grupo || deDiccionario(x.r)) continue;
    if (esGenerico(x.r.titulo || "")) { if (x.r.titulo) { const g = claveGen(x.r.titulo, x.flow); if (!porGen.has(g)) porGen.set(g, new Set()); porGen.get(g).add(x.concepto); } continue; }
    const nt = normTexto(x.r.titulo || ""); if (nt) { const key = (x.flow > 0 ? "+" : "-") + nt; if (!porTit.has(key)) porTit.set(key, new Set()); porTit.get(key).add(x.concepto); }
    const k = claveTexto(x.r.titulo || ""); if (k) { const key = (x.flow > 0 ? "+" : "-") + k; if (!hist.has(key)) hist.set(key, new Map()); const m = hist.get(key); m.set(x.concepto, (m.get(x.concepto) || 0) + 1); }
    for (const w of signif(x.r.titulo || "")) { const key = (x.flow > 0 ? "+" : "-") + w; if (!porPal.has(key)) porPal.set(key, new Map()); const m = porPal.get(key); m.set(x.concepto, (m.get(x.concepto) || 0) + 1); }
    if (x.fecha >= lim) { const kk = Math.round(x.flow * 100); if (!porImp.has(kk)) porImp.set(kk, []); porImp.get(kk).push(x); }
  }
  return { valido, activos: { "+": cat.conceptos.filter((k) => valido(k.nombre, 1)).map((k) => k.nombre), "-": cat.conceptos.filter((k) => valido(k.nombre, -1)).map((k) => k.nombre) }, porGen, hist, porTit, porImp, porPal, reglas: cat.ajustes.extractos?.reglas || [] };
}
export function clasificar(m, P) {
  const n = ` ${normTexto(m.texto)} `;
  for (const r of P.reglas) { const t = normTexto(r.texto); if (t && n.includes(` ${t} `) && P.valido(r.concepto, m.importe)) return { concepto: r.concepto, origen: "regla", detalle: r.texto }; }
  return null;
}
// Un texto de transferencia que nombra otra cuenta propia no se clasifica por palabras sueltas (el nombre del banco también está en el recibo
// de su seguro): solo si con esa misma descripción se usó siempre el mismo concepto
export function mismaDescripcion(m, P) {
  if (transferenciaGenerica(m.texto)) return null;
  if (esGenerico(m.texto)) { const g = P.porGen.get(claveGen(m.texto, m.importe)), c = g?.size === 1 ? [...g][0] : ""; return c && P.valido(c, m.importe) ? { concepto: c, origen: "historial", detalle: "el mismo texto e importe" } : null; }
  const s = P.porTit.get((m.importe > 0 ? "+" : "-") + normTexto(m.texto)); const c = s?.size === 1 ? [...s][0] : "";
  return c && P.valido(c, m.importe) ? { concepto: c, origen: "historial", detalle: "la misma descripción" } : null;
}
export function aprender(m, P) {
  if (esGenerico(m.texto)) return mismaDescripcion(m, P);
  const k = claveTexto(m.texto), h = k && P.hist.get((m.importe > 0 ? "+" : "-") + k);
  if (h) { const vs = [...h].filter(([c]) => P.valido(c, m.importe)).sort((a, b) => b[1] - a[1]), tot = vs.reduce((s, [, n]) => s + n, 0);
    if (vs[0] && vs[0][1] / tot >= 0.6) return { concepto: vs[0][0], origen: "historial", detalle: `${vs[0][1]} de ${tot} anotaciones con «${k}»` }; }
  // mismo comercio o contraparte: una palabra significativa del texto con la que casi siempre (≥ 75 %, al menos 2 veces) se usó el mismo concepto
  let mejor = null;
  for (const w of signif(m.texto)) { const h2 = P.porPal.get((m.importe > 0 ? "+" : "-") + w); if (!h2) continue;
    const vs = [...h2].filter(([c]) => P.valido(c, m.importe)).sort((a, b) => b[1] - a[1]), tot = vs.reduce((s, [, n]) => s + n, 0);
    if (vs[0] && vs[0][1] >= 2 && vs[0][1] / tot >= 0.75 && (!mejor || vs[0][1] / tot > mejor.r || (vs[0][1] / tot === mejor.r && tot < mejor.tot))) mejor = { c: vs[0][0], r: vs[0][1] / tot, tot, w, n: vs[0][1] }; }
  if (mejor) return { concepto: mejor.c, origen: "historial", detalle: `${mejor.n} de ${mejor.tot} anotaciones con «${mejor.w}»` };
  // misma transferencia o recibo periódico: mismo importe exacto y signo, alguna palabra en común y siempre el mismo concepto (al menos 2 veces)
  const xs = (P.porImp.get(Math.round(m.importe * 100)) || []).filter((x) => parecidos(m.texto, x.r.titulo || "") && P.valido(x.concepto, m.importe));
  const cs = new Set(xs.map((x) => x.concepto)); if (xs.length >= 2 && cs.size === 1) return { concepto: xs[0].concepto, origen: "periódico", detalle: `${xs.length} anotaciones de ${String(m.importe).replace(".", ",")} €` };
  return null;
}

// ---------------------------------------------------------------- traspasos entre cuentas propias
// ¿El texto es de una transferencia? Nunca un bizum, un recibo, una compra con tarjeta ni una nómina, aunque nombren un banco (S3-01)
const RE_TR = /\b(TRANSF|TRANSFE\w*|TRF|TRASP|TRASPASOS?|ENVIO)\b/, RE_NO_TR = /\b(BIZUM|RECIBOS?|ADEUDOS?|DOMICILIACION|TARJ|TARJETAS?|COMPRAS?|NOMINAS?|PENSION|CAJERO|REINTEGRO)\b/;
const RE_APORTE = /\b(INGRESOS?|DEPOSITOS?|ABONOS?|APORTACION(ES)?|RECARGAS?)\b/;   // así llama a veces la otra entidad a la transferencia que recibe
export const esTransferencia = memo((texto) => { const t = normTexto(texto); return RE_TR.test(t) && !RE_NO_TR.test(t); });
// Lista por importe (sin signo) y día, para buscar parejas sin recorrer todo lo del mismo importe (S4-05)
export const porImporteYDia = (xs, imp) => { const M = new Map(); for (const x of xs) { const k = `${Math.abs(cent(imp(x)))}|${x.fecha}`; if (!M.has(k)) M.set(k, []); M.get(k).push(x); } return M; };
const MAX_PARECIDOS = 300;
const deDias = (M, imp, f, w) => { const out = []; for (let d = -w; d <= w; d++) { const l = M.get(`${Math.abs(cent(imp))}|${otroDia(f, d)}`); if (l) for (const x of l) out.push(x); } return out; };
export function nombraCuenta(texto, cuentas, excluir) {
  const t = ` ${normTexto(texto)} `;
  const cs = cuentas.filter((c) => c.estado !== "Baja" && c.nombre !== excluir).filter((c) => [normTexto(c.nombre), normTexto(c.entidad || "")].some((f) => f && f.split(" ").some((w) => w.length >= 4 && !GEN.has(w)) && t.includes(` ${f} `)));
  return cs.length === 1 ? cs[0] : null;
}
const esTr = (concepto, tc) => !!concepto && (concepto === tc.salida || concepto === tc.entrada);
// Busca la otra mitad en otra cuenta propia (S3-02): importe contrario exacto, ±3 días, sin emparejar, que siga pendiente o tenga ya
// concepto de traspaso (nunca un ingreso o gasto clasificado) y que las dos descripciones sean de transferencia y compatibles entre sí.
// Si hay más de una posibilidad en cualquiera de las dos cuentas, no se empareja: { x } o { ambiguo: true } o {}. EP y NP: lo anotado y lo nuevo, por importe y día
// titular: nombre de la cuenta de Microsoft (el banco suele poner el nombre del propio usuario en la transferencia que recibe de sí mismo)
export function buscarPareja(m, cuenta, EP, cat, usados, NP, titular = "", creadas = null) {
  const tc = cat.ajustes.traspaso || {}, cuentas = cat.cuentas, yo = palabras(titular);
  const lado = (texto, concepto) => esTr(concepto, tc) || esTransferencia(texto);
  const encajan = (ta, ca, tb, cb) => { const na = nombraCuenta(ta, cuentas, ca)?.nombre, nb = nombraCuenta(tb, cuentas, cb)?.nombre; if ((na && na !== cb) || (nb && nb !== ca)) return false;
    const xa = concretas(ta), xb = concretas(tb), propio = (xs) => xs.length >= 2 && xs.every((w) => yo.has(w));
    return !!na || !!nb || parecidos(ta, tb) || ((!xa.length || propio(xa)) && (!xb.length || propio(xb))); };
  const libre = (x) => x.r.tipo === "registro" && !x.r.grupo && !usados.has(x.id) && (esPendiente(x.concepto) || esTr(x.concepto, tc)) && lado(x.r.titulo || "", x.concepto);
  if (!lado(m.texto, m.regla || "")) return {};
  const cerca = deDias(EP, m.importe, m.fecha, 3); if (cerca.length > MAX_PARECIDOS) return { ambiguo: true };   // cientos de movimientos iguales en esos días: no se puede saber cuál es
  const cs = cerca.filter((x) => Math.abs(x.flow + m.importe) < 0.005 && x.cuenta !== cuenta && dias(x.fecha, m.fecha) <= 3 && cat.cuenta.get(x.cuenta)?.estado !== "Baja" && libre(x) && encajan(m.texto, cuenta, x.r.titulo || "", x.cuenta));
  if (!cs.length) {
    // el extracto real prevalece: la otra mitad la creó la aplicación en otra cuenta y ningún extracto de esa cuenta la ha confirmado
    const nuevos = deDias(NP, m.importe, m.fecha, 6), ys = creadas ? cerca.filter((x) => x.r.grupo && !x.r.contra && !usados.has(x.id) && creadas.has(x.r.grupo) && creadas.get(x.r.grupo).cuenta !== cuenta && x.cuenta !== cuenta && Math.abs(x.flow + m.importe) < 0.005 && dias(x.fecha, m.fecha) <= 3 && encajan(m.texto, cuenta, x.r.titulo || "", x.cuenta)) : [];
    return ys.length === 1 && nuevos.filter((o) => o.importe === m.importe && dias(o.fecha, ys[0].fecha) <= 3 && lado(o.texto, o.regla || "")).length === 1 ? { x: ys[0], sustituye: creadas.get(ys[0].r.grupo).r } : {};
  }
  if (cs.length > 1) return { ambiguo: true };
  const nuevos = deDias(NP, m.importe, m.fecha, 6), suyos = deDias(EP, m.importe, m.fecha, 6); if (nuevos.length > MAX_PARECIDOS || suyos.length > MAX_PARECIDOS) return { ambiguo: true };
  const x = cs[0], rival = (f, imp, texto) => Math.abs(imp - m.importe) < 0.005 && dias(f, x.fecha) <= 3 && encajan(texto, cuenta, x.r.titulo || "", x.cuenta);
  if (nuevos.some((o) => o !== m && rival(o.fecha, o.importe, o.texto) && lado(o.texto, o.regla || "")) || suyos.some((y) => y.cuenta === cuenta && Math.abs(y.flow - m.importe) < 0.005 && libre(y) && rival(y.fecha, y.flow, y.r.titulo || ""))) return { ambiguo: true };
  return { x };
}
// Regla del usuario «importe → destino»: transferencias que salen de una cuenta por un importe exacto → otra cuenta suya (traspaso con sus
// dos mitades) o un concepto (solo la salida). El día del mes no interviene. La lista empieza vacía. Solo desde su fecha de inicio, salvo
// que se marque «también a movimientos anteriores»: antes el mismo importe pudo tener otro destino
export function reglaImporte(m, cuenta, cat, A) {
  if (!(m.importe < 0) || !esTransferencia(m.texto)) return null;
  const r = (A.importes || []).find((x) => x.origen === cuenta && Math.round(x.importe * 100) === Math.round(-m.importe * 100)); if (!r || (!r.anteriores && r.desde && m.fecha < r.desde)) return null;
  if (r.cuenta) { const c = cat.cuenta.get(r.cuenta); return c && c.estado !== "Baja" && c.nombre !== cuenta ? r : null; }
  const k = cat.concepto.get(r.concepto); return k && (!k.estado || k.estado === "Activo") && effects(cat, k).sen === "Salida" ? r : null;
}
// ¿Se puede crear la otra mitad sin esperar al otro extracto? Solo una transferencia y con una prueba fuerte (S3-01): el IBAN de destino es de
// una cuenta propia, una regla del usuario la clasifica como traspaso y nombra la cuenta, o una regla importe → cuenta, o un traspaso anterior ya emparejado (no
// creado aquí) con la misma descripción entre esas dos cuentas
export function pruebaDeTraspaso(m, cuenta, st, A) {
  const cat = st.cat, tc = cat.ajustes.traspaso || {}, vale = (n) => { const c = n && n !== cuenta && cat.cuenta.get(n); return c && c.estado !== "Baja" && c.tipoCuenta !== "Efectivo" ? n : ""; };
  if (!esTransferencia(m.texto)) return "";
  const ibs = [...new Set((m.claves || []).map((k) => vale([A.ibans?.[k] || ""].flat().length === 1 ? [A.ibans?.[k] || ""].flat()[0] : "")).filter(Boolean))];
  let d = m.porImporte?.cuenta ? vale(m.porImporte.cuenta) : ibs.length === 1 ? ibs[0] : "";
  const nm = vale(nombraCuenta(m.texto, cat.cuentas, cuenta)?.nombre);
  if (!d && esTr(m.regla, tc)) d = nm;
  if (!d && !esGenerico(m.texto) && (nm || concretas(m.texto).length)) {
    const t = normTexto(m.texto), sg = m.importe > 0 ? "+" : "-";
    if (!st.ant) { st.ant = new Map(); st.grupos = new Map(); const mete = (M, k, x) => { if (!M.has(k)) M.set(k, []); M.get(k).push(x); }; for (const x of st.E.L) { if (x.r.grupo) mete(st.grupos, x.r.grupo, x); if (x.r.tipo === "registro") { const k = `${x.cuenta}|${x.flow > 0 ? "+" : "-"}|${normTexto(x.r.titulo || "")}`; mete(st.ant, k, x); } } }
    const ant = st.ant.get(`${cuenta}|${sg}|${t}`) || [];
    const des = new Set(ant.map((x) => { if (!x.r.grupo || x.r.contra) return x.r.contra || esPendiente(x.concepto) ? "·" : ""; const o = st.grupos.get(x.r.grupo).filter((y) => y.id !== x.id); return o.length === 1 ? (o[0].r.contra ? "·" : o[0].cuenta) : ""; }));
    des.delete("·"); if (des.size === 1) d = vale([...des][0]);
    if (d && nm && nm !== d) d = "";
  }
  if (d && cat.cuenta.get(d).alta && m.fecha < cat.cuenta.get(d).alta) return "";   // anterior al alta de la otra cuenta: ya está en su saldo inicial (R2)
  // si en la otra cuenta ya hay un movimiento suelto que podría ser la otra mitad, no se crea otro
  if (d && deDias((st.EP ||= porImporteYDia(st.E.L, (x) => x.flow)), m.importe, m.fecha, 3).some((x) => x.cuenta === d && !x.r.grupo && Math.abs(x.flow + m.importe) < 0.005 && dias(x.fecha, m.fecha) <= 3)) return "";
  return d;
}
