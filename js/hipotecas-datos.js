// Datos de referencia de «Gestiones Hipotecarias». Cada bloque lleva su fuente y fecha: son datos publicados,
// no ofertas vinculantes. Se pueden corregir o ampliar desde la propia pestaña (se guardan en sus ajustes).

// Euríbor a 12 meses: dato de respaldo si no se puede consultar en línea (media mensual oficial)
export const EURIBOR_RESPALDO = { valor: 3.314, mes: "2026-11", fuente: "Banco de España, media mensual oficial de noviembre de 2026" };

// Ofertas publicadas (TIN en %, plazos en años). tipo: fija | variable | mixta.
// tinIni/tinIniSin: tipo del periodo inicial (bonificado / sin bonificar); mesesIni: duración del periodo inicial.
// dif/difSin: diferencial sobre el euríbor tras el periodo inicial. fin / fin2 / finJoven: % máximo financiado en vivienda
// habitual, en segunda vivienda (solo si la entidad lo publica) y para jóvenes. Sin fin2 se usa el parámetro general (70 %).
const R = "Rankia, «Mejores hipotecas» y «Hipotecas más baratas» (actualizadas el 01/12/2026)";
export const OFERTAS_BASE = [
  { id: "sab-fija", banco: "Banco Sabadell", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.75, tinIniSin: 3.75, taeBon: 3.67, taeSin: 4.23, fin: 80, plazoMax: 30, minPrestamo: 40000, apertura: 0,
    vinc: "Nómina o pensión domiciliada, seguro de vida, seguro de hogar y seguro de protección de pagos", notas: "Compensación por amortización anticipada: 2 % los diez primeros años y 1,5 % después.", fuente: R, fecha: "2026-12-01" },
  { id: "bbva-fija", banco: "BBVA", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.85, tinIniSin: 3.95, taeBon: 3.76, taeSin: 4.59, fin: 80, plazoMax: 30, edadFin: 75, apertura: 0,
    vinc: "Nómina superior a 600 € (o pensión de 300 €), seguro de hogar y seguro de amortización que cubra al menos la mitad del préstamo", notas: "El 2,85 % y la TAE se publican para 15 años; el TIN sin bonificar indicado (3,95 %) es el de 16 a 30 años. Pida el precio para su plazo. El titular más joven no puede superar 75 años al terminar.", fuente: R, fecha: "2026-12-01" },
  { id: "caixa-fija", banco: "CaixaBank", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.85, tinIniSin: 3.85, taeBon: 4.26, taeSin: 4.32, fin: 80, plazoMax: 30, edadFin: 80, apertura: 0,
    vinc: "Nómina con tres recibos y compras con tarjeta, seguro de vida o salud, seguro de hogar y alarma", notas: "TAE publicada a 30 años. La fuente describe de dos formas distintas las vinculaciones necesarias: confírmelas con la entidad. Edad + plazo ≤ 80 años.", fuente: R, fecha: "2026-12-01" },
  { id: "iber-fija", banco: "Ibercaja", producto: "Hipoteca Fija Vamos", tipo: "fija", tinIni: 2.75, tinIniSin: 3.75, taeBon: 3.69, taeSin: 4.0, fin: 80, plazoMax: 25, apertura: 0,
    vinc: "Nómina y productos vinculados (seguros y tarjeta)", notas: "TIN sin bonificar según hipotecas.me (3,75 %, TAE 4,00 %). Otras fuentes publican un TIN bonificado desde el 2,55 %.", fuente: R + "; hipotecas.me (diciembre 2026)", fecha: "2026-12-01" },
  { id: "open-fija", banco: "Openbank", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.86, tinIniSin: 3.36, taeBon: 3.42, taeSin: 3.64, fin: 80, fin2: 70, plazoMax: 30, apertura: 0,
    vinc: "Nómina desde 900 € (−0,30 puntos), seguro de hogar (−0,10) y seguro de vida (−0,10)", notas: "", fuente: R, fecha: "2026-12-01" },
  { id: "myinv-fija", banco: "MyInvestor", producto: "Hipoteca Tipo Fijo", tipo: "fija", tinIni: 3.4, tinIniSin: 3.4, taeBon: 3.61, taeSin: 3.61, fin: 80, plazoMax: 30, apertura: 0,
    vinc: "Sin vinculaciones", notas: "", fuente: R, fecha: "2026-12-01" },
  { id: "kutxa-var", banco: "Kutxabank", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.27, tinIniSin: 2.27, mesesIni: 12, dif: 0.49, difSin: 1.49, taeBon: 4.1, taeSin: 4.74, fin: 80, finJoven: 95, plazoMax: 30, apertura: 0,
    vinc: "Nómina de 3.000 € al mes entre los titulares, seguro de hogar y 2.400 € al año en EPSV o plan de pensiones de Kutxabank", notas: "Hasta el 95 % para menores de 35 años. Primer año al 2,27 %. La fuente no indica un tipo distinto sin bonificar para el primer año.", fuente: R, fecha: "2026-12-01" },
  { id: "bkt-var", banco: "Bankinter", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.5, tinIniSin: 3.8, mesesIni: 36, dif: 0.5, difSin: 1.8, taeBon: 4.04, taeSin: 5.09, fin: 80, fin2: 60, plazoMax: 30, apertura: 500, ingresosMin: 2500,
    vinc: "Nómina (−0,30), seguro de vida (−0,60), seguro de hogar (−0,30) y plan de pensiones (−0,10)", notas: "Comisión de apertura mínima de 500 €. Exige ingresos superiores a 2.500 € al mes.", fuente: R, fecha: "2026-12-01" },
  { id: "open-var", banco: "Openbank", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.0, tinIniSin: 2.5, mesesIni: 12, dif: 0.65, difSin: 1.15, taeBon: 4.28, taeSin: 4.52, fin: 80, fin2: 70, plazoMax: 30, apertura: 0,
    vinc: "Nómina desde 900 € (−0,30), seguro de hogar (−0,10) y seguro de vida (−0,10)", notas: "El tipo se revisa cada seis meses.", fuente: R, fecha: "2026-12-01" },
  { id: "iber-mix", banco: "Ibercaja", producto: "Hipoteca Mixta 10 Vamos", tipo: "mixta", tinIni: 2.4, tinIniSin: 3.4, mesesIni: 120, dif: 0.6, difSin: 1.6, taeBon: 3.78, taeSin: 4.1, fin: 80, finJoven: 95, plazoMax: 25, minPrestamo: 100000, apertura: 0,
    vinc: "Nómina de 2.500 € al mes, 12 compras por semestre con tarjeta, 3 recibos, seguros de hogar y vida y 75 € al mes a un fondo Ibercaja", notas: "Las dos páginas de la fuente publican el mismo día TIN distintos para el tramo fijo (2,10 % y 2,40 %): se usa el más alto. Hasta el 95 % para 35 años o menos. Compensación del 2 % si amortiza en el periodo fijo.", fuente: R, fecha: "2026-12-01" },
  { id: "pib-mix", banco: "Pibank", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.7, tinIniSin: 2.7, mesesIni: 48, dif: 0.65, difSin: 0.65, taeBon: 3.81, taeSin: 3.81, fin: 80, plazoMax: 35, minPrestamo: 80000, apertura: 0,
    vinc: "Sin vinculaciones: cuenta Pibank para pagar la cuota y seguro de daños con cualquier aseguradora", notas: "Hasta el 90 % del precio de compra, con un máximo del 80 % de la tasación. Vivienda de más de 100.000 €.", fuente: R, fecha: "2026-12-01" },
  { id: "sab-mix", banco: "Banco Sabadell", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.1, tinIniSin: 3.0, mesesIni: 60, dif: 1.0, difSin: 1.9, taeBon: 4.09, taeSin: 4.89, fin: 80, fin2: 70, plazoMax: 30, minPrestamo: 40000, apertura: 0,
    vinc: "Nómina, seguro de vida y seguro de hogar (0,90 puntos de rebaja en total)", notas: "Otras fuentes publican una versión con 1,80 % durante tres años.", fuente: R, fecha: "2026-12-01" },
];

// Impuestos de compra por territorio.
// itp: tipo general de vivienda usada. escala: [[hasta, tipo], …] — modo «progresivo» (cada tramo a su tipo),
// «total» (el tipo del tramo se aplica a todo el valor) o «exceso» (solo el exceso al tipo superior).
// ajd: tipo de Actos Jurídicos Documentados en la compra de obra nueva (orientativo). red: supuestos reducidos (orientativos).
const F_ITP = "Tipos generales: bm.consulting, «Tipos de ITP por comunidad autónoma 2026» (29/10/2026), con la norma de cada comunidad; tramos de Aragón, Illes Balears y Cataluña contrastados con idealista, taxdown y Rankia (2026). Supuestos reducidos: casacalculadora.com (revisado el 17/10/2026)";
const F_AJD = "AJD de obra nueva: kapexrealestate.com y hablandodehipotecas.com (2026); las fuentes no coinciden en todas las comunidades";
const T = (nombre, itp, ajd, red = [], extra = {}) => ({ nombre, itp, ajd, red, ...extra });
export const TERRITORIOS = [
  T("Andalucía", 7, 1.2, [["Vivienda habitual de hasta 150.000 €", 6], ["Menor de 35 años, vivienda habitual hasta 150.000 €", 3.5], ["Familia numerosa o discapacidad, hasta 250.000 €", 3.5]]),
  T("Aragón", 8, 1.5, [["Menor de 35 años o discapacidad, vivienda hasta 100.000 € (bonificación del 12,5 %)", 7], ["Familia numerosa (bonificación del 50 %)", 4]], { escala: [[400000, 8], [450000, 8.5], [500000, 9], [750000, 9.5], [Infinity, 10]], modo: "progresivo" }),
  T("Asturias", 8, 1.2, [["Menor de 35, familia numerosa o monoparental: 4 % hasta 150.000 € (6 % por encima)", 4]], { escala: [[300000, 8], [500000, 9], [Infinity, 10]], modo: "total" }),
  T("Illes Balears", 8, 1.5, [["Vivienda habitual", 4], ["Menor de 36 años: 2 % sobre los primeros 270.151,20 € (exceso al 8 %)", 2]], { escala: [[400000, 8], [600000, 9], [1000000, 10], [2000000, 12], [Infinity, 13]], modo: "progresivo" }),
  T("Canarias", 6.5, 1, [["Vivienda habitual de hasta 200.000 €", 5], ["Menor de 40 años con renta hasta 46.455 € (efectivo)", 4]], { iva: 6.5, ivaNombre: "IGIC" }),
  T("Cantabria", 9, 1.5, [["Vivienda habitual hasta 300.000 € (exceso al 9 %)", 7], ["Menor de 40 años o familia numerosa", 4]]),
  T("Castilla-La Mancha", 9, 1.5, [["Primera vivienda de hasta 240.000 €", 6], ["Menor de 36 años", 3], ["Familia numerosa o discapacidad", 5]]),
  T("Castilla y León", 8, 1.5, [["Todos los compradores menores de 36 años, o familia numerosa", 4]], { escala: [[250000, 8], [Infinity, 10]], modo: "exceso" }),
  T("Cataluña", 10, 1.5, [["Menor de 35 años o familia numerosa, renta hasta 36.000 €", 5]], { escala: [[600000, 10], [900000, 11], [1500000, 12], [Infinity, 13]], modo: "progresivo" }),
  T("Comunitat Valenciana", 9, 1.4, [["Menor de 35 años, primera vivienda hasta 180.000 € (8 % por encima)", 6], ["Familia numerosa y otros", 3]], { escala: [[1000000, 9], [Infinity, 11]], modo: "total" }),
  T("Extremadura", 8, 1.5, [["Vivienda habitual hasta 200.000 € con renta hasta 30.000 €", 7], ["Además, menor de 36 años", 4]], { escala: [[360000, 8], [600000, 10], [Infinity, 11]], modo: "progresivo" }),
  T("Galicia", 8, 1.5, [["Vivienda habitual (precio y patrimonio hasta 240.000 € + 30.000 € por miembro)", 7], ["Menor de 36 años", 3]]),
  T("La Rioja", 7, 1, [["Menor de 40 años, primera vivienda", 4], ["Familia numerosa", 5]]),
  T("Comunidad de Madrid", 6, 0.75, [["Vivienda habitual hasta 250.000 € (bonificación del 10 %, efectivo)", 5.4], ["Familia numerosa", 4]]),
  T("Región de Murcia", 7.75, 1.5, [["Vivienda habitual de menor de 41 años o familia numerosa, con límite de renta", 3]]),
  T("Navarra", 6, 0.5, [["Dos o más hijos, base hasta 180.304 € (exceso al 6 %)", 5]]),
  T("País Vasco · Álava", 4, 0.5, [["Vivienda de hasta 120 m² o familia numerosa (según norma foral)", 2.5]]),
  T("País Vasco · Bizkaia", 4, 0.5, [["Vivienda de hasta 120 m² o familia numerosa", 2.5]]),
  T("País Vasco · Gipuzkoa", 4, 0.5, [["Vivienda de hasta 120 m² o familia numerosa (según norma foral)", 2.5]]),
  T("Ceuta", 3, 0.5, [], { nota: "Tipo general del 6 % con bonificación del 50 % (efectivo 3 %). La obra nueva tributa por IPSI, no por IVA: indique el tipo a mano.", iva: null, ivaNombre: "IPSI" }),
  T("Melilla", 3, 0.5, [], { nota: "Tipo general del 6 % con bonificación del 50 % (efectivo 3 %). La obra nueva tributa por IPSI, no por IVA: indique el tipo a mano.", iva: null, ivaNombre: "IPSI" }),
];
export const FUENTES_IMPUESTOS = { itp: F_ITP, ajd: F_AJD, iva: "IVA del 10 % en vivienda nueva (4 % en vivienda protegida de régimen especial); IGIC del 6,5 % en Canarias, según hablandodehipotecas.com (22/08/2026)" };

// Gastos de compra que paga el comprador (desde la Ley 5/2019, el banco paga notaría, registro, gestoría y AJD de la hipoteca).
// Estimaciones a partir de rangos publicados (hablandodehipotecas.com, 22/08/2026); editables.
export function gastosCompra(P) {
  const notaria = P <= 100000 ? 525 : P <= 200000 ? 525 + (P - 100000) * 0.0025 : P <= 300000 ? 775 + (P - 200000) * 0.002 : P <= 400000 ? 975 + (P - 300000) * 0.00175 : 1150 + (P - 400000) * 0.001;
  const registro = Math.min(900, Math.max(300, P * 0.0022));
  const gestoria = 350;
  const tasacion = P <= 150000 ? 300 : P <= 300000 ? 400 : P <= 500000 ? 550 : 750;
  return { notaria: Math.round(notaria), registro: Math.round(registro), gestoria, tasacion };
}
export const FUENTE_GASTOS = "Notaría, registro, gestoría y tasación: valores centrales de los rangos publicados por hablandodehipotecas.com (22/08/2026). Son estimaciones.";

// Provincia (nombres del INE, como en «Indicadores») → territorio fiscal de TERRITORIOS
const PT = { "Andalucía": ["Almería", "Cádiz", "Córdoba", "Granada", "Huelva", "Jaén", "Málaga", "Sevilla"], "Aragón": ["Huesca", "Teruel", "Zaragoza"], "Asturias": ["Asturias"],
  "Illes Balears": ["Balears, Illes"], "Canarias": ["Palmas, Las", "Santa Cruz de Tenerife"], "Cantabria": ["Cantabria"], "Castilla-La Mancha": ["Albacete", "Ciudad Real", "Cuenca", "Guadalajara", "Toledo"],
  "Castilla y León": ["Ávila", "Burgos", "León", "Palencia", "Salamanca", "Segovia", "Soria", "Valladolid", "Zamora"], "Cataluña": ["Barcelona", "Girona", "Lleida", "Tarragona"],
  "Comunitat Valenciana": ["Alicante/Alacant", "Castellón/Castelló", "Valencia/València"], "Extremadura": ["Badajoz", "Cáceres"], "Galicia": ["Coruña, A", "Lugo", "Ourense", "Pontevedra"],
  "La Rioja": ["Rioja, La"], "Comunidad de Madrid": ["Madrid"], "Región de Murcia": ["Murcia"], "Navarra": ["Navarra"], "País Vasco · Álava": ["Araba/Álava"], "País Vasco · Bizkaia": ["Bizkaia"],
  "País Vasco · Gipuzkoa": ["Gipuzkoa"], "Ceuta": ["Ceuta"], "Melilla": ["Melilla"] };
export const PROV_TERR = Object.fromEntries(Object.entries(PT).flatMap(([t, ps]) => ps.map((p) => [p, t])));
export const PROVINCIAS_HIP = Object.keys(PROV_TERR).sort((a, b) => a.localeCompare(b, "es"));
