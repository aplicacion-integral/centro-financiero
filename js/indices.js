// Índices oficiales consultados en línea:
//  · Banco de España (API de estadísticas, JSON): euríbor a un año (serie D_1NBAF472) e IRPH del conjunto de entidades
//    (D_1T9H0000), los tipos oficiales de referencia del mercado hipotecario (cuadro 19.1 del Boletín Estadístico).
//  · INE (API Tempus3, JSON): IPC, variación anual del índice general por provincia (tabla 76141, base 2025, ECOICOP v2).
import { fetchT } from "./util.js";

const BDE = "https://app.bde.es/bierest/resources/srdatosapp/favoritas?idioma=es&series=";
export const SERIE_EURIBOR = "D_1NBAF472", SERIE_IRPH = "D_1T9H0000";
const mesDe = (f) => (f || "").slice(0, 7);

export async function indicesBdE() {
  const { r, body } = await fetchT(BDE + [SERIE_EURIBOR, SERIE_IRPH].join(","), {}, 15000, "json");
  if (!r.ok || !Array.isArray(body)) throw new Error("Banco de España: respuesta " + r.status);
  const by = Object.fromEntries(body.map((x) => [x.serie, { valor: Number(String(x.valor).replace(",", ".")), mes: mesDe(x.fechaValor) }]));
  const e = by[SERIE_EURIBOR];
  if (!e || !isFinite(e.valor)) throw new Error("Banco de España: sin dato del euríbor");
  return { euribor: e, irph: by[SERIE_IRPH] && isFinite(by[SERIE_IRPH].valor) ? by[SERIE_IRPH] : null };
}

// Provincias con el nombre que usa el INE (la lista se completa con las que devuelve la propia consulta)
export const PROVINCIAS = ["Nacional", "Araba/Álava", "Albacete", "Alicante/Alacant", "Almería", "Asturias", "Ávila", "Badajoz", "Balears, Illes", "Barcelona", "Bizkaia", "Burgos", "Cáceres", "Cádiz", "Cantabria",
  "Castellón/Castelló", "Ceuta", "Ciudad Real", "Córdoba", "Coruña, A", "Cuenca", "Gipuzkoa", "Girona", "Granada", "Guadalajara", "Huelva", "Huesca", "Jaén", "León", "Lleida", "Lugo", "Madrid", "Málaga", "Melilla",
  "Murcia", "Navarra", "Ourense", "Palencia", "Palmas, Las", "Pontevedra", "Rioja, La", "Salamanca", "Santa Cruz de Tenerife", "Segovia", "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia/València",
  "Valladolid", "Zamora", "Zaragoza"];
const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const INE = (t) => `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/${t}?nult=1`;
function variaciones(series) {   // { territorio → {valor, mes} } con la variación anual del índice general
  const out = {};
  for (const s of series || []) {
    const partes = (s.Nombre || "").split(".").map((x) => x.trim()).filter(Boolean);
    const n = partes.map(norm);
    if (!n.some((x) => x === "indice general") || !n.some((x) => x === "variacion anual")) continue;
    const d = (s.Data || [])[0]; if (!d || d.Valor == null) continue;
    const terr = partes.find((p, i) => n[i] !== "indice general" && n[i] !== "variacion anual") || "Nacional";
    out[terr] = { valor: Number(d.Valor), mes: `${d.Anyo}-${String(d.FK_Periodo).padStart(2, "0")}` };
  }
  return out;
}
export async function ipcPorProvincia(provincia) {
  const { r, body } = await fetchT(INE(76141), {}, 30000, "json");
  if (!r.ok || !Array.isArray(body)) throw new Error("INE: respuesta " + r.status);
  const v = variaciones(body), nombres = Object.keys(v);
  const buscado = norm(provincia);
  let k = nombres.find((x) => norm(x) === buscado) || nombres.find((x) => norm(x).includes(buscado) || buscado.includes(norm(x)));
  if (!k && buscado === "nacional") {   // el dato nacional está en la tabla de índices nacionales
    const r2 = await fetchT(INE(76125), {}, 30000, "json"); const v2 = variaciones(r2.body); const k2 = Object.keys(v2)[0];
    if (k2) return { ...v2[k2], territorio: "Nacional", disponibles: nombres };
  }
  if (!k) throw new Error(`INE: no se ha encontrado «${provincia}» en la tabla de IPC por provincias`);
  return { ...v[k], territorio: k, disponibles: nombres };
}
