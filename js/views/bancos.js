// Movimientos › Mis bancos (2.32.0): la lista de sus cuentas y, al entrar en una (movimientos/bancos/<identificador>), todos sus movimientos con el
// saldo tras cada uno. Es la misma base que el Registro: aquí no se guarda nada distinto. Lo que se anota, se edita o se importa desde una cuenta
// queda en esa cuenta (js/views/anotar.js con la cuenta fija y js/views/importar.js con la cuenta ya elegida).
import { $, esc, eur, seur, fdate, today, stamp, round2, plural, MESES, importeBuscado, importePlano } from "../util.js";
import { S, ctx } from "../ctx.js";
import { card, kpi, opt, chip, estadoChip, avisoChip, sgn, cabecera, mountTable } from "../ui.js";
import { norm } from "../buscar.js";
import { esPendiente } from "../autoimport.js";
import { resultadoEn, bindEn, importando, revisa } from "./importar.js";

const POR_PAGINA = 100;
const V = { id: "", q: "", mes: "", pend: false, n: POR_PAGINA, t: {} };   // filtros de la cuenta abierta: se conservan al repintar y se vacían al cambiar de cuenta
const ent = (c) => String(c.entidad ?? "").trim();   // puede llegar de fuera sin ser texto (S5-03)
const bro = (c) => c.tipoCuenta === "Corretaje", ruta = (id) => `#/movimientos/bancos/${encodeURIComponent(id)}`;

// Los movimientos sin hora de un mismo día no tienen un orden propio (al recargar puede ser cualquiera). Si vienen de un extracto con saldo, se ponen en el del
// banco: detrás de cada uno va el que parte de su saldo. Solo cambia el orden dentro del mismo instante; el saldo al terminar el día es el mismo.
// Los saldos se repiten en un día (−5, +5…), así que no vale ir eligiendo fila a fila: se busca un recorrido que use todas (Hierholzer). Si hay varios, en
// todos lleva cada fila su saldo del banco. Lo que no trae saldo (anotado a mano) va detrás.
export function ordenBanco(regs, inicial) {
  const out = [], sb = (x) => x.r.saldoBanco ?? null, cent = (v) => Math.round(v * 100); let s = inicial, dif = 0;   // dif: saldo del banco menos el de la aplicación
  const pon = (x) => { s += x.flow; if (sb(x) != null) dif = sb(x) - s; out.push({ ...x, saldo: round2(s) }); };
  for (let i = 0; i < regs.length;) { let j = i; while (j < regs.length && regs[j].st === regs[i].st) j++;
    const q = regs.slice(i, j), con = q.filter((x) => sb(x) != null); i = j;
    if (con.length < 2 && con.length === q.length || !con.length) { q.forEach(pon); continue; }
    const sale = new Map(), grado = new Map(), mas = (n, v) => grado.set(n, (grado.get(n) || 0) + v), de = (x) => cent(sb(x) - x.flow), a = (x) => cent(sb(x));
    for (const x of [...con].reverse()) { const n = de(x); if (!sale.has(n)) sale.set(n, []); sale.get(n).push(x); mas(n, 1); mas(a(x), -1); }
    const nodos = [...sale.keys()], inicios = [...nodos.filter((n) => grado.get(n) > 0), ...nodos]; let ii = 0;   // cada uno se mira una vez (S5-04)
    for (let quedan = con.length; quedan > 0;) {
      const aqui = cent(s + dif); while (ii < inicios.length && !sale.get(inicios[ii]).length) ii++; const n0 = sale.get(aqui)?.length ? aqui : inicios[ii];
      const pila = [[n0, null]], camino = [];
      while (pila.length) { const [n, x] = pila[pila.length - 1], y = sale.get(n)?.pop(); if (y) pila.push([a(y), y]); else { pila.pop(); if (x) camino.push(x); } }
      camino.reverse().forEach(pon); quedan -= camino.length; }
    q.filter((x) => sb(x) == null).forEach(pon); }
  return out;
}
// E.history con ese orden (también para Análisis › Cuentas › detalle: Q-26)
export const historia = (nombre) => ordenBanco(S.E.history(nombre), Number(S.cat.cuenta.get(nombre)?.capital) || 0);
// Todo lo anotado en una cuenta, del más antiguo al más reciente, y saldo(fila): el de la cuenta tras cada fila.
// En las de bróker el saldo es el valor de la cuenta (como en el resto de la aplicación), que cambia también con operaciones y valoraciones.
export function filasDe(c) {
  const E = S.E, fila = (x, o) => ({ id: x.id, st: x.st, fecha: x.fecha, hora: x.hora || "", notas: "", categoria: "", control: "OK", pend: false, ...o });
  const regs = historia(c.nombre).map((x) => fila(x, { titulo: x.r.titulo || x.concepto, concepto: x.concepto, categoria: x.categoria, notas: x.r.notas || "", v: x.flow, neutral: x.pat === "Sin efecto", control: x.control, pend: esPendiente(x.concepto), saldo: x.saldo }));
  if (!bro(c)) return { filas: regs, saldo: (r) => r.saldo };
  const ops = E.ops.filter((o) => o.cuenta === c.nombre).map((o) => fila(o, { titulo: `${o.operacion} · ${o.activo}`, concepto: "Inversión", notas: o.notas || "", neutral: true,
    v: o.operacion === "Compra" ? -(o.importe + (o.comisiones || 0)) : o.importe - (o.comisiones || 0), dv: o.operacion === "Dividendo" ? o.importe - (o.comisiones || 0) : -(o.comisiones || 0) }));
  const vals = E.vals.filter((x) => (S.cat.activo.get(x.activo)?.cuenta || x.cuenta) === c.nombre).map((x) => fila(x, { titulo: `Valoración · ${x.activo || "Total de la cuenta"}`, concepto: "Valoración", notas: x.notas || "", neutral: true, v: null, dv: 0, valor: x.valor ?? x.precio }));
  const filas = [...regs, ...ops, ...vals].sort((a, b) => a.st - b.st);   // orden estable: en el mismo instante, primero los movimientos y al final las valoraciones
  // El valor solo se calcula para las filas que se ven. Las del mismo instante se reparten a partir del valor anterior, y la última lleva el valor exacto
  const pos = new Map(filas.map((r, i) => [r, i])), hecho = new Map();
  const saldo = (r) => { if (hecho.has(r)) return hecho.get(r);
    let i = pos.get(r), j = i; while (i > 0 && filas[i - 1].st === r.st) i--; while (j < filas.length - 1 && filas[j + 1].st === r.st) j++;
    let s = i < j ? E.balanceAt(c.nombre, r.st - 1e-6) : 0;
    for (let k = i; k <= j; k++) { s = k === j ? E.balanceAt(c.nombre, r.st) : s + (filas[k].dv ?? filas[k].v); hecho.set(filas[k], round2(s)); }
    return hecho.get(r); };
  return { filas, saldo };
}

export function renderBancos(view, id) {
  const c = id && S.E.cuentas.find((x) => x.id === id);
  if (c) return cuenta(view, c);
  view.innerHTML = cabecera("Mis bancos") + (id ? `<p class="banner warn">Esa cuenta ya no existe.</p>` : "") + lista();
}
// ---------------------------------------------------------------- lista de cuentas
function lista() {
  const cs = S.E.cuentas, vivas = cs.filter((c) => c.estado !== "Baja"), bajas = cs.filter((c) => c.estado === "Baja");
  if (!cs.length) return card("", `<p>Todavía no tiene ninguna cuenta.</p><div class="btns"><a class="btn" href="#/ajustes/cuentas">Dar de alta en Ajustes › Mis cuentas</a></div>`);
  const pend = new Map(); for (const x of S.E.L) if (esPendiente(x.concepto)) pend.set(x.cuenta, (pend.get(x.cuenta) || 0) + 1);
  const li = (c, conEntidad = true) => { const n = pend.get(c.nombre) || 0;
    return `<li><a href="${ruta(c.id)}"><div><b>${esc(c.nombre)}</b><small>${[conEntidad && ent(c), c.tipoCuenta].filter(Boolean).map(esc).join(" · ")}</small></div>${c.estado && c.estado !== "Activa" && c.estado !== "Baja" ? estadoChip(c.estado) : ""}${n ? chip(`${n} ${plural(n, "pendiente")}`, "w") : ""}<span class="amt">${eur(c.saldo)}</span></a></li>`; };
  const ul = (xs, e) => `<ul class="rows bk-lista">${xs.map((c) => li(c, e)).join("")}</ul>`, az = (a, b) => a.nombre.localeCompare(b.nombre, "es");
  const por = new Map(), sueltas = []; for (const c of vivas) { const k = norm(ent(c)); if (!k) { sueltas.push(c); continue; } if (!por.has(k)) por.set(k, []); por.get(k).push(c); }
  const varias = []; for (const xs of por.values()) if (xs.length > 1) varias.push(xs.sort(az)); else sueltas.push(...xs);
  varias.sort((a, b) => ent(a[0]).localeCompare(ent(b[0]), "es"));
  return `<p class="hint">Elija una cuenta para ver todos sus movimientos y anotar o importar solo en ella.</p>
    ${varias.map((xs) => card(esc(ent(xs[0])), ul(xs, false))).join("")}
    ${sueltas.length ? card(varias.length ? "Otras cuentas" : "Mis cuentas", ul(sueltas.sort(az))) : vivas.length ? "" : card("", `<p class="hint vacio">No tiene ninguna cuenta activa.</p>`)}
    ${bajas.length ? card("", `<details id="bk-bajas"><summary>Cuentas de baja (${bajas.length})</summary>${ul(bajas.sort(az))}</details>`) : ""}`;
}
// ---------------------------------------------------------------- una cuenta
function cuenta(view, c) {
  if (V.id !== c.id) Object.assign(V, { id: c.id, q: "", mes: "", pend: false, n: POR_PAGINA, t: {} });
  const { filas, saldo } = filasDe(c), todas = [...filas].reverse(), hoy = today(), nP = filas.filter((r) => r.pend).length, fut = filas.filter((r) => r.fecha > hoy).length;
  const meses = [...new Set(todas.map((r) => r.fecha.slice(0, 7)))]; if (V.mes && !meses.includes(V.mes)) V.mes = ""; if (!nP) V.pend = false;
  const puede = c.estado === "Activa", extracto = c.estado !== "Baja" && c.tipoCuenta !== "Efectivo", repinta = () => ctx.render();
  const otras = S.E.cuentas.filter((x) => x.estado !== "Baja" || x.id === c.id).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  view.innerHTML = `${cabecera("Mis bancos")}
    <div class="bk-nav"><a class="btn ghost" id="bk-volver" href="#/movimientos/bancos">‹ Mis bancos</a>
      <label class="sel">Cambiar de cuenta <select id="bk-cta">${opt(otras.map((x) => [x.id, x.nombre]), c.id)}</select></label></div>
    <section class="card bk-cab"><h2 data-foco tabindex="-1">${esc(c.nombre)}</h2><p class="hint">${[ent(c), c.tipoCuenta].filter(Boolean).map(esc).join(" · ")}${puede ? "" : ` ${estadoChip(c.estado)}`}</p>
      <div class="grid kpis k4">${kpi(bro(c) ? "Valor actual" : "Saldo actual", eur(c.saldo), bro(c) ? `Efectivo: ${eur(S.E.efectivoAt(c.nombre, stamp(hoy, "23:59")))}` : "")}${fut ? kpi("Con lo anotado a futuro", eur(round2(c.saldo + c.futuro)), `${fut} con fecha posterior a hoy`) : ""}${kpi("Movimientos", filas.length.toLocaleString("es-ES"))}</div>
      <div class="btns">${puede ? `<button class="pri" id="bk-new">＋ Anotar en ${esc(c.nombre)}</button>` : ""}${extracto ? `<button id="bk-imp" ${importando() ? "disabled" : ""}>Importar extracto de ${esc(c.nombre)}</button><input type="file" id="bk-f" hidden ${revisa(c) ? "" : "multiple"} aria-label="Extracto de ${esc(c.nombre)}" accept=".csv,.txt,.pdf,.xlsx,.xls,.htm,.html,.n43,.q43,.aeb,.43">` : ""}</div>
      ${puede ? "" : `<p class="hint">Para anotar en ella, actívela en <a href="#/ajustes/cuentas">Ajustes › Mis cuentas</a>.</p>`}</section>
    ${resultadoEn(c.id)}
    <div class="filters bk-fil" role="search"><label class="sel">Buscar <input type="search" id="bk-q" value="${esc(V.q)}" placeholder="Texto, fecha o importe" autocomplete="off"></label>
      <label class="sel">Mes <select id="bk-mes">${opt(meses.map((m) => [m, `${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}`]), V.mes, "Todos los meses")}</select></label>
      <label class="chk"><input type="checkbox" id="bk-pend" ${V.pend ? "checked" : ""} ${nP ? "" : "disabled"}> Solo pendientes de revisar (${nP.toLocaleString("es-ES")})</label></div>
    <p class="hint" id="bk-n" role="status"></p><div id="bk-movs"></div>`;
  const tit = bro(c) ? "Valor de la cuenta" : "Saldo", abre = (r) => ctx.editar(r.id, { cuenta: c.id });
  const color = (r) => (r.neutral ? "#55595E" : sgn(r.v)), importe = (r) => (r.v == null ? eur(r.valor) : seur(r.v)), sync = (r) => (S.pending.has(r.id) ? ' <em class="pend" title="Pendiente de sincronizar">●</em>' : "");
  const nAdj = new Map(S.recs.filter((x) => x.adjuntos?.length).map((x) => [x.id, x.adjuntos.length])), clip = (r) => (nAdj.get(r.id) ? ` <span class="clip" title="Adjuntos">📎 ${nAdj.get(r.id)}</span>` : "");
  const texto = (r) => (r.hay ??= norm(`${r.titulo} ${r.concepto} ${r.categoria} ${r.notas} ${fdate(r.fecha)} ${importe(r)} ${importePlano(r.v ?? r.valor)}`).replace(/−/g, "-"));
  const pinta = () => {
    const ps = norm(V.q).replace(/−/g, "-").split(/\s+/).filter(Boolean).map((p) => [p, importeBuscado(p)]);
    const rs = todas.filter((r) => (!V.pend || r.pend) && (!V.mes || r.fecha.startsWith(V.mes)) && ps.every(([p, n]) => texto(r).includes(p) || (n != null && texto(r).includes(n))));
    const filtra = V.pend || V.mes || ps.length, el = $("#bk-movs"), vacio = filtra ? "Ningún movimiento con estos filtros." : "Esta cuenta no tiene movimientos.";
    $("#bk-n").textContent = filtra ? `${rs.length.toLocaleString("es-ES")} de ${todas.length.toLocaleString("es-ES")} movimientos. El saldo es el de la cuenta tras cada uno, con todos los demás.` : "";
    if (window.innerWidth >= 760) {
      if (V.t.page) V.t.page = Math.max(0, Math.min(V.t.page, Math.ceil(rs.length / POR_PAGINA) - 1));
      el.innerHTML = card("", `<div id="bk-t"></div>`);
      mountTable($("#bk-t"), { rows: rs, pageSize: POR_PAGINA, state: V.t, onRow: abre, empty: vacio, cols: [
        { k: "fecha", t: "Fecha", nos: true, f: (v, r) => `${fdate(v)} <small>${esc(r.hora)}</small>` },
        { k: "titulo", t: "Movimiento", nos: true, f: (v, r) => `<b>${esc(v)}</b>${clip(r)}${sync(r)}${r.notas ? `<small>${esc(r.notas)}</small>` : ""}` },
        { k: "concepto", t: "Concepto", nos: true, f: (v, r) => `${esc(v)}${r.control === "OK" ? "" : ` ${avisoChip(r.control)}`}` },
        { k: "v", t: "Importe", a: "r", nos: true, f: (v, r) => `<b style="color:${color(r)}">${importe(r)}</b>` },
        { k: "saldo", t: tit, a: "r", nos: true, f: (v, r) => eur(saldo(r)) }] });
      return;
    }
    el.innerHTML = card("", rs.length ? `<ul class="rows items bk-movs">${rs.slice(0, V.n).map((r) => `<li class="item" data-id="${esc(r.id)}"><div><b>${esc(r.titulo)}</b><small>${fdate(r.fecha)} ${esc(r.hora)} · ${esc(r.concepto)}${clip(r)}</small>${r.control === "OK" ? "" : avisoChip(r.control)}</div>
        <div class="bk-imp"><span class="amt" style="color:${color(r)}">${importe(r)}</span><small><span class="sr">${tit}: </span><span class="amt">${eur(saldo(r))}</span></small></div>${sync(r)}</li>`).join("")}</ul>` : `<p class="hint vacio">${vacio}</p>`)
      + (rs.length > V.n ? `<div class="btns center"><button id="bk-mas">Mostrar más (${(rs.length - V.n).toLocaleString("es-ES")} restantes)</button></div>` : "");
    const de = new Map(rs.slice(0, V.n).map((r) => [r.id, r]));
    el.querySelectorAll("li[data-id]").forEach((li) => (li.onclick = () => abre(de.get(li.dataset.id))));
    if ($("#bk-mas")) $("#bk-mas").onclick = () => { const antes = V.n; V.n += POR_PAGINA; pinta(); const x = el.querySelectorAll("li[data-id]")[antes]; if (x) { x.tabIndex = 0; x.focus({ preventScroll: true }); } };
  };
  pinta();
  const filtro = () => { V.n = POR_PAGINA; V.t.page = 0; pinta(); }; let tq;
  $("#bk-q").oninput = (e) => { V.q = e.target.value; clearTimeout(tq); tq = setTimeout(() => { if (V.id === c.id && e.target.isConnected) filtro(); }, 150); };
  $("#bk-mes").onchange = (e) => { V.mes = e.target.value; filtro(); };
  $("#bk-pend").onchange = (e) => { V.pend = e.target.checked; filtro(); };
  $("#bk-cta").onchange = (e) => { location.hash = ruta(e.target.value); };
  if ($("#bk-new")) $("#bk-new").onclick = () => ctx.anotar("movimiento", { cuenta: c.id });
  if ($("#bk-imp")) $("#bk-imp").onclick = () => $("#bk-f").click();
  bindEn(view, c, $("#bk-f"), repinta);
}
