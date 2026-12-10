// Patrimonio en euros constantes: el patrimonio de cada fin de mes expresado en euros del último mes con IPC publicado.
// Fuente: INE, tabla 24077 «Índice general nacional. Series desde enero de 1961» (índice mensual, API JSON Tempus3).
// Sin serie descargada se usa una estimación con el IPC anual de Indicadores, constante, y se indica así.
import { fetchT, round2 } from "./util.js";

const URL_INE = (n) => `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/24077?nult=${n}`;
const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export async function descargarIPC(meses = 120) {
  const { r, body } = await fetchT(URL_INE(meses), {}, 30000, "json");
  if (!r.ok || !Array.isArray(body)) throw new Error("INE: respuesta " + r.status);
  // la serie del índice (no la de variaciones)
  const s = body.find((x) => /indice/.test(norm(x.Nombre)) && !/variaci/.test(norm(x.Nombre))) || body[0];
  const serie = (s?.Data || []).filter((d) => d.Valor != null && d.FK_Periodo >= 1 && d.FK_Periodo <= 12).map((d) => ({ mes: `${d.Anyo}-${String(d.FK_Periodo).padStart(2, "0")}`, v: Number(d.Valor) }))
    .filter((d) => isFinite(d.v) && d.v > 0).sort((a, b) => a.mes.localeCompare(b.mes));
  if (serie.length < 13) throw new Error("INE: la serie del IPC recibida es demasiado corta");
  return { serie, nombre: s.Nombre || "Índice general nacional", consultado: new Date().toISOString().slice(0, 10) };
}
const finMes = (y, m) => { const d = new Date(y, m + 1, 0); return `${y}-${String(m + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function patrimonioReal(E, ipc, ipcAnual, meses = 36, now = new Date()) {
  const serie = ipc?.serie?.length ? ipc.serie : null, idx = new Map((serie || []).map((d) => [d.mes, d.v]));
  const ref = serie ? serie[serie.length - 1].mes : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [ry, rm] = ref.split("-").map(Number);
  const nivel = (mes) => { if (serie) return idx.get(mes) ?? null; const [y, m] = mes.split("-").map(Number); return Math.pow(1 + (ipcAnual || 0), ((y - ry) * 12 + (m - rm)) / 12); };
  const pts = [];
  for (let k = meses - 1; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1), y = d.getFullYear(), m = d.getMonth(), mes = `${y}-${String(m + 1).padStart(2, "0")}`;
    const f = finMes(y, m) < E.today ? finMes(y, m) : E.today, nom = E.patrimonioDay(f);
    // meses posteriores al último IPC publicado: se toma ese último índice (sin inflación posterior conocida)
    let l = nivel(mes), prov = false; if (l == null && serie && mes > ref) { l = idx.get(ref); prov = true; }
    pts.push({ mes, fecha: f, nominal: round2(nom), real: l ? round2(nom * nivel(ref) / l) : null, provisional: prov || !serie });
  }
  const ult = pts[pts.length - 1], hace12 = pts[pts.length - 13] || null, ini = pts.find((p) => p.real != null);
  const v = (a, b) => (a != null && b ? a / b - 1 : null);
  return { pts, ref, estimado: !serie, varNom12: hace12 ? v(ult.nominal, hace12.nominal) : null, varReal12: hace12 ? v(ult.real, hace12.real) : null,
    perdida12: hace12 && hace12.real != null ? round2(hace12.real - hace12.nominal) : null, hace12, ini, varNomIni: ini ? v(ult.nominal, ini.nominal) : null, varRealIni: ini ? v(ult.real, ini.real) : null };
}
