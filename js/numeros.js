// Números de cuenta y de tarjeta dentro de un texto (S3-09, S4-01): reconocerlos y ocultarlos antes de guardar o mostrar. Funciones puras.
// Se ocultan: IBAN de cualquier país (longitud del país y módulo 97), con o sin separadores y aunque vaya pegado a otras letras; el IBAN español
// aunque esté cortado o mal escrito; la cuenta española de 20 cifras; tarjetas; y lo enmascarado (****1234, *1234, XXXX1234).
// No se tocan importes, fechas, teléfonos, códigos ISIN ni referencias cortas.
const LARGO = { AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28,
  HR: 21, HU: 28, IE: 22, IL: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SE: 24, SI: 19, SK: 24, SM: 27, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20 };
// Forma de cada país tras las cuatro primeras posiciones (n cifras, a letras, c cifras o letras). En los que no están, solo cifras (DE, ES, PT, AT…):
// así «Bono de 61 regalo…» no se toma por un IBAN alemán (S5-02)
const FORMA = { AD: "8n12c", AL: "8n16c", AZ: "4a20c", BG: "4a6n8c", BH: "4a14c", BR: "23n1a1c", BY: "4c20c", CH: "5n12c", CY: "8n16c", DO: "4c20n", FR: "10n11c2n", GB: "4a14n", GE: "2a16n", GI: "4a15c", GR: "7n16c", GT: "4c20c", IE: "4a14n", IT: "1a10n12c", JO: "4a4n18c",
  KW: "4a22c", KZ: "3n13c", LB: "4n20c", LI: "5n12c", LU: "3n13c", LV: "4a13c", MC: "10n11c2n", MD: "2c18c", MK: "3n10c2n", MT: "4a5n18c", MU: "4a19n3a", NL: "4a10n", PK: "4a16c", PS: "4a21c", QA: "4a21c", RO: "4a16c", SA: "2n18c", SM: "1a10n12c", TR: "5n17c", UA: "6n19c", VG: "4a16n" };
const RE_FORMA = Object.fromEntries(Object.entries(FORMA).map(([k, v]) => [k, new RegExp("^" + v.replace(/(\d+)([nac])/g, (_, n, t) => `${{ n: "\\d", a: "[A-Z]", c: "[A-Z\\d]" }[t]}{${n}}`) + "$")]));
const conForma = (pais, s) => (RE_FORMA[pais] || /^\d+$/).test(s.slice(4));
// separadores: espacios, punto, barra, guiones (también los largos) y caracteres invisibles; la coma, solo donde lo confirma el módulo 97 (S5-03)
const SC = "\\s./_\\-–—\\u00ad\\u200b-\\u200d\\u2060", SEP = new RegExp(`[${SC}]`), SEP_IBAN = new RegExp(`[${SC},]`), AN = /[A-Za-z0-9]/, MASC = /[*•●]/;
const RE_ES = new RegExp(`^\\d{2}[${SC}]{0,3}\\d{4}(?:[${SC}]{0,3}\\d)*`), RE_SERIE = new RegExp(`\\d+(?:[${SC}]{1,3}\\d+)*`, "g");
const mod97 = (iban) => { let r = 0; for (const ch of iban.slice(4) + iban.slice(0, 4)) for (const d of String(parseInt(ch, 36))) r = (r * 10 + +d) % 97; return r === 1; };
const luhn = (d) => { let s = 0; for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; } return s % 10 === 0; };
const control = (d) => { const f = (t, p) => { const r = 11 - [...t].reduce((s, c, i) => s + +c * p[i], 0) % 11; return r === 11 ? 0 : r === 10 ? 1 : r; }, P = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6]; return `${f("00" + d.slice(0, 8), P)}${f(d.slice(10), P)}` === d.slice(8, 10); };
const isin = (t) => /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(t) && luhn([...t].map((c) => parseInt(c, 36)).join(""));
const dia = (d) => /^(19|20)\d\d(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(d);
const esFecha = (d) => (d.length >= 12 && d.length <= 14 && dia(d.slice(0, 8)) && /^([01]\d|2[0-3])[0-5]\d([0-5]\d)?$/.test(d.slice(8))) || (d.length === 16 && dia(d.slice(0, 8)) && dia(d.slice(8)));
const esTelefono = (d) => /^(00)?34[6-9]\d{8}$/.test(d);
const FORMAS = new Set(["4,4,2,10", "4,4,4,4,4", "4,4,2,4,4,2", "4,4,2,2,4,4", "4,4,12", "8,2,10"]), CTX = /(cuenta|cta|c\/c|ccc|iban|tarjeta)[^\d]{0,14}$/i;
// Lo que parece un año (1900 a 2100) tras puntos, asteriscos o «termina en» no se toca, salvo que justo antes se hable de una cuenta o tarjeta (S5-02)
const anio = (d) => /^(19\d\d|20\d\d|2100)$/.test(d), CTX_T = /(cuenta|cta|c\/c|ccc|iban|tarj(?:eta)?|visa|mastercard)[^\dA-Za-z]{0,3}[\d\s]*$/i;
const hablaDe = (t, i) => CTX_T.test(t.slice(Math.max(0, i - 24), i));

// Tramos [inicio, fin) que hay que ocultar; en los de una cuenta española completa, num = entidad + oficina + número (sin control)
function tramos(t, estricto) {
  const out = [], mete = (a, b, num = "") => out.push({ a, b, num });
  // 1. IBAN: dos letras de país y dos cifras en cualquier posición
  for (let i = 0; i + 14 < t.length; i++) {
    if (!/[A-Za-z]/.test(t[i]) || !/[A-Za-z]/.test(t[i + 1])) continue;
    const pais = (t[i] + t[i + 1]).toUpperCase(), L = LARGO[pais]; if (!L) continue;
    let j = i + 2, h = 0; while (h < 3 && SEP_IBAN.test(t[j] || "")) { j++; h++; } if (!/^\d\d/.test(t.slice(j, j + 2))) continue;
    let s = pais, k = j, fin = j; h = 0; const cortes = [];
    while (k < t.length && s.length < L) { if (AN.test(t[k])) { s += t[k].toUpperCase(); fin = ++k; h = 0; } else if (SEP_IBAN.test(t[k]) && h < 3) { if (!h) cortes.push(s.length); k++; h++; } else break; }
    if (s.length === L && conForma(pais, s) && mod97(s)) { mete(i, fin, pais === "ES" ? s.slice(4, 12) + s.slice(14) : ""); i = fin - 1; continue; }
    if (pais === "ES") {   // cortado o mal escrito: al menos 12 cifras tras las de control, la primera entidad de 4 seguidas
      const m = RE_ES.exec(t.slice(j, j + 120)); let n = 0, q = 0; if (m) for (; q < m[0].length && n < 22; q++) if (/\d/.test(m[0][q])) n++;
      if (n >= 14) { const d = m[0].slice(0, q).replace(/\D/g, ""); mete(i, j + q, n === 22 ? d.slice(2, 10) + d.slice(12) : ""); i = j + q - 1; continue; }
    } else { const m = /^[A-Za-z]{2}\d{2}(?: [A-Za-z0-9]{4}){3,7}(?: [A-Za-z0-9]{1,3}(?![A-Za-z0-9]))?/.exec(t.slice(i)); if (m && (m[0].match(/\d/g) || []).length >= 12 && !(cortes.length && /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(m[0]))) { mete(i, i + m[0].length); i += m[0].length - 1; continue; } }
  }
  // 2. series de cifras: cuenta de 20 en grupos, tarjetas y series largas
  for (const m of t.matchAll(RE_SERIE)) {
    const g = [...m[0].matchAll(/\d+/g)].map((x) => ({ d: x[0], a: m.index + x.index, b: m.index + x.index + x[0].length }));
    for (let i = 0; i < g.length; i++) {
      let hecho = false;
      for (let k = Math.min(g.length - 1, i + 7); k > i && !hecho; k--) { const xs = g.slice(i, k + 1), d = xs.map((x) => x.d).join(""), f = xs.map((x) => x.d.length).join(",");
        const cta = d.length === 20 && xs[0].d.length >= 4 && ((FORMAS.has(f) && !xs.every((x) => /^(19|20)\d\d$/.test(x.d))) || control(d)), ofi = f === "4,4,10" && !(anio(xs[0].d) && anio(xs[1].d)), tar = (f === "4,4,4,4" || f === "4,6,5" || f === "4,6,4") && luhn(d);
        if (cta || ofi || tar) { mete(xs[0].a, xs[xs.length - 1].b, cta ? d.slice(0, 8) + d.slice(10) : ""); i = k; hecho = true; } }
      if (hecho) continue;
      const { d, a, b } = g[i]; if (d.length < 10 || esFecha(d) || esTelefono(d)) continue;
      if (isin(t.slice(Math.max(0, b - 12), b).toUpperCase())) continue;
      // de 10 a 15 cifras puede ser una referencia: en un extracto se oculta; en lo que se escribe a mano, solo si dice que es una cuenta
      if (d.length >= 16 || !estricto || CTX.test(t.slice(Math.max(0, a - 26), a))) mete(a, b, d.length === 20 ? d.slice(0, 8) + d.slice(10) : "");
    }
  }
  // cifras separadas una a una: «E S 9 1 2 1…», o una cuenta o tarjeta con el control correcto
  for (const m of t.matchAll(/(?:\bE\sS\s)?\d(?:\s\d(?!\d)){13,60}/gi)) { const d = m[0].length > 80 ? "" : m[0].replace(/\D/g, ""); if (/^E/i.test(m[0]) || (d.length === 20 && control(d)) || (d.length === 16 && luhn(d))) mete(m.index, m.index + m[0].length); }
  // 3. enmascarados
  for (const m of t.matchAll(/[*•●]+|#{3,}|X{4,}|(?:…|\.{3,})(?=\s?\d{4}(?!\d))/gi)) {
    let a = m.index, b = a + m[0].length, masc = m[0].length, grupos = 1, cif = 0;
    for (;;) { let k = b, h = 0; while (h < 2 && SEP.test(t[k] || "")) { k++; h++; } const x = /^(?:[*•●\d]|X(?=[X\d*]))+/i.exec(t.slice(k, k + 34)); if (!x) break;
      if (MASC.test(x[0]) || /X/i.test(x[0])) { b = k + x[0].length; masc += x[0].length; grupos++; cif += (/\d+$/.exec(x[0]) || [""])[0].length; if (cif) break; } else { if (x[0].length >= 4 || (masc >= 6 && x[0].length >= 2)) { b = k + x[0].length; cif += x[0].length; } break; } }
    // «Hotel **** 2026», «Navidad... 2025» y «2*1500» no son números de cuenta (S5-02)
    if (grupos === 1 && !hablaDe(t, a)) { const ant = t.slice(Math.max(0, a - 24), a), sig = t.slice(a + m[0].length, b);
      if (anio(sig.trim()) && !/\d\s?$/.test(ant) && (/^[.…]/.test(m[0]) || /^\s/.test(sig))) continue;
      if (m[0] === "*" && /(?:^|[^\d\s./_*•●-])\s*\d{1,6}(?:[.,]\d{1,3})*\s?$/.test(ant) && /^\s?\d/.test(t.slice(a + 1, a + 3))) continue; }
    const izq = /[\dX*•●]*$/i.exec(t.slice(Math.max(0, a - 30), a))[0]; if (/\d/.test(izq)) { a -= izq.length; if (izq.length >= 4) cif += izq.length; }
    if (masc >= 6 || grupos > 1) for (let n = 0; n < 5; n++) { const x = /(?:[A-Za-z]{2}(?:\d{2}|\*\*)|[\d*•●X]{2,6})[\s._-]{1,2}$/i.exec(t.slice(Math.max(0, a - 12), a)); if (!x || !/[\d*•●]/.test(x[0]) || /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\s*$/.test(t.slice(Math.max(0, a - 14), a)) || SEP.test(x[0][0])) break; a -= x[0].length; if (/\d{4}/.test(x[0])) cif += 4; }
    if (cif >= 4 || (masc >= 6 && cif >= 2)) mete(a, b);
  }
  for (const m of t.matchAll(/(?:\b(?:acabad[oa]|terminad[oa]|finalizad[oa]|acaba|termina|finaliza)\s+en|(?:^|\s)[úu]ltim[ao]s\s+(?:(?:4|cuatro)\s+)?(?:cifras|d[íi]gitos|n[úu]meros):?)\s+(?=(\d{4})(?!\d))/gi)) { const f = m.index + m[0].length;
    if (!anio(m[1]) || hablaDe(t, m.index)) mete(f, f + 4); }
  return out.sort((x, y) => x.a - y.a);
}
const posible = (t) => /\d{4}|[*•●]\s?\d|X{4}|(?:\d\s){13}/i.test(t);
// Texto sin números de cuenta ni de tarjeta. estricto: para lo que se escribe a mano (respeta las referencias de 10 a 15 cifras)
export function sinNumeros(s, estricto = false) {
  const t = String(s ?? ""); if (!posible(t)) return t;
  let out = "", p = 0; for (const x of tramos(t, estricto)) { if (x.b <= p) continue; if (x.a < p) { p = x.b; continue; } out += t.slice(p, x.a) + "[cuenta]"; p = x.b; }
  return out + t.slice(p);
}
// Cuentas españolas completas de un texto: [{ num }]. Solo viven en memoria: de ellas se guarda, en el dispositivo, una comprobación
export const numerosDeCuenta = (texto) => { const t = String(texto ?? ""); return posible(t) ? [...new Set(tramos(t, false).map((x) => x.num).filter(Boolean))].map((num) => ({ num })) : []; };

// Limpia los textos libres de un registro (títulos, notas, descripciones… también dentro de listas), sin tocar identificadores, nombres con los que se
// enlazan los registros, fechas ni importes. Devuelve el mismo objeto si no hay nada que ocultar
const LIBRES = new Set(["titulo", "textoBanco", "notas", "descripcion", "justificacion", "uso", "criterio", "entidad", "identificador", "texto", "motivo", "archivo", "motivoCuenta", "desc", "antes", "despues", "error", "resumen"]);
export function limpiarRegistro(r, dentro = false) {
  if (!r || typeof r !== "object") return r;
  if (Array.isArray(r)) { let c = false; const o = r.map((x) => { const y = x && typeof x === "object" ? limpiarRegistro(x, true) : x; if (y !== x) c = true; return y; }); return c ? o : r; }
  let o = r; for (const [k, v] of Object.entries(r)) { let y = v;
    if (typeof v === "string") { if (LIBRES.has(k) || (dentro && k === "nombre")) y = sinNumeros(v, true); } else if (v && typeof v === "object") y = limpiarRegistro(v, true);
    if (y !== v) { if (o === r) o = { ...r }; o[k] = y; } }
  return o;
}
