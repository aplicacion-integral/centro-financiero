// Datos de referencia de «Gestiones Hipotecarias». Cada bloque lleva su fuente y fecha: son datos publicados,
// no ofertas vinculantes. Se pueden corregir o ampliar desde la propia pestaña (se guardan en sus ajustes).

// Euríbor a 12 meses: dato de respaldo si no se puede consultar en línea (media mensual oficial)
export const EURIBOR_RESPALDO = { valor: 3.314, mes: "2026-11", fuente: "Banco de España, media mensual oficial de noviembre de 2026" };

// Ofertas publicadas (TIN en %, plazos en años). tipo: fija | variable | mixta.
// tinIni/tinIniSin: tipo del periodo inicial (bonificado / sin bonificar); mesesIni: duración del periodo inicial.
// dif/difSin: diferencial sobre el euríbor tras el periodo inicial. fin / fin2 / finJoven: % máximo financiado en vivienda
// habitual, en segunda vivienda (solo si la entidad lo publica) y para jóvenes. Sin fin2 se usa el parámetro general (70 %).
// 2.29.0: actualizadas con Rankia «Mejores hipotecas (diciembre 2026)» (actualizada el 14/12/2026) y contrastadas con
// hipotecas.me (comparador, actualizado el 11/12/2026) y Rankia «Hipotecas más baratas» (01/12/2026). Si discrepan, prevalece la
// más reciente y la discrepancia se anota en «notas». ING (Hipoteca Naranja) no se incluye: no publica tipos («a medida»).
// Donde la fuente no publica la financiación o el plazo máximo se usan los valores generales (80 % y 30 años) y se dice en «notas».
// aperturaPct: comisión de apertura en % del préstamo (apertura: en euros).
const R = "Rankia, «Mejores hipotecas (diciembre 2026)» (actualizada el 14/12/2026)", F = "2026-12-14";
const HM = "hipotecas.me, comparador de hipotecas (actualizado el 11/12/2026)";
const SUP = "La fuente no publica la financiación ni el plazo máximo: se suponen el 80 % y 30 años (confírmelos con la entidad).";
export const OFERTAS_BASE = [
  // ---------------- fijas
  { id: "sab-fija", banco: "Banco Sabadell", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.75, tinIniSin: 3.75, taeBon: 3.67, taeSin: 4.23, fin: 80, plazoMax: 30, minPrestamo: 40000, apertura: 0,
    vinc: "Nómina o pensión domiciliada, seguro de vida, seguro de hogar y seguro de protección de pagos", notas: "Compensación por amortización anticipada: 2 % los diez primeros años y 1,5 % después.", fuente: R, fecha: F },
  { id: "bbva-fija", banco: "BBVA", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.95, tinIniSin: 3.95, taeBon: 3.76, taeSin: 4.59, fin: 80, plazoMax: 30, edadFin: 75, apertura: 0,
    vinc: "Nómina, seguro de hogar y seguro de protección de pagos", notas: "TIN publicado para 25 años (2,95 % bonificado y 3,95 % sin bonificar); hasta 15 años, 2,85 % y 3,85 %. Sin comisión de apertura ni de estudio. Acepta subrogación. El titular más joven no puede superar 75 años al terminar.", fuente: `${R}; ${HM}`, fecha: F },
  { id: "caixa-fija", banco: "CaixaBank", producto: "Hipoteca Fija (CasaFácil)", tipo: "fija", tinIni: 2.85, tinIniSin: 3.85, taeBon: 4.26, taeSin: 4.32, fin: 80, plazoMax: 30, edadFin: 80, apertura: 0,
    vinc: "Nómina con recibos y compras con tarjeta, seguro de vida o salud, seguro de hogar y alarma", notas: "TAE publicada a 30 años; a 15 y 20 años el TIN bonificado es del 2,80 %. Edad + plazo ≤ 80 años.", fuente: R, fecha: F },
  { id: "iber-fija", banco: "Ibercaja", producto: "Hipoteca Fija Vamos", tipo: "fija", tinIni: 2.75, tinIniSin: 3.75, taeBon: 3.69, taeSin: 4.0, fin: 80, plazoMax: 25, minPrestamo: 100000, apertura: 0,
    vinc: "Seis productos (nómina, seguros y tarjeta)", notas: "Desde 100.000 € y hasta 25 años.", fuente: R, fecha: F },
  { id: "open-fija", banco: "Openbank", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.86, tinIniSin: 3.36, taeBon: 3.41, taeSin: 3.60, fin: 80, fin2: 70, plazoMax: 30, apertura: 0,
    vinc: "Nómina desde 900 € (−0,30 puntos), seguro de hogar (−0,10) y seguro de vida (−0,10)", notas: "TIN publicado a 25 años; hasta 15 años, 2,80 % bonificado y 3,30 % sin bonificar. Solo por internet.", fuente: R, fecha: F },
  { id: "myinv-fija", banco: "MyInvestor", producto: "Hipoteca Tipo Fijo", tipo: "fija", tinIni: 3.4, tinIniSin: 3.4, taeBon: 3.61, taeSin: 3.61, fin: 80, plazoMax: 30, apertura: 0, ingresosMin: 4000,
    vinc: "Sin vinculaciones", notas: "Pide ingresos de 4.000 € al mes (tabla de TAE de la fuente).", fuente: R, fecha: F },
  { id: "san-fija", banco: "Banco Santander", producto: "Hipoteca Fija", tipo: "fija", tinIni: 2.96, tinIniSin: 3.96, taeBon: 3.65, taeSin: 4.16, apertura: 0,
    vinc: "Hasta ocho productos vinculados", notas: SUP, fuente: `${R}; ${HM}`, fecha: F },
  { id: "imagin-fija", banco: "Imagin", producto: "Hipoteca Fija", tipo: "fija", tinIni: 3.35, tinIniSin: 4.10, taeBon: 4.07, taeSin: 4.59, fin: 90, apertura: 0,
    vinc: "Recibos domiciliados y dos seguros", notas: "Financia hasta el 90 %. La fuente no publica el plazo máximo: se suponen 30 años.", fuente: `${R}; ${HM}`, fecha: F },
  { id: "uni-fija", banco: "Unicaja", producto: "Hipoteca Fija 100 % online", tipo: "fija", tinIni: 3.20, tinIniSin: 4.20, taeBon: 4.19, taeSin: 4.34, apertura: 0, aperturaPct: 0.15,
    vinc: "Seis productos vinculados", notas: "Comisión de apertura del 0,15 %. " + SUP, fuente: `${R}; ${HM}`, fecha: F },
  // ---------------- variables
  { id: "coinc-var", banco: "Coinc", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.5, tinIniSin: 2.5, mesesIni: 36, dif: 0.5, difSin: 0.9, taeBon: 3.73, taeSin: 4.19, apertura: 0,
    vinc: "Solo la cuenta Coinc como producto", notas: "Solo para clientes nuevos con más de 2.500 € y hasta dos titulares. La fuente no indica un tipo distinto sin bonificar para los tres primeros años. " + SUP, fuente: R, fecha: F },
  { id: "kutxa-var", banco: "Kutxabank", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.32, tinIniSin: 2.32, mesesIni: 12, dif: 0.49, difSin: 1.49, taeBon: 4.18, taeSin: 4.82, fin: 80, finJoven: 95, plazoMax: 30, apertura: 0,
    vinc: "Nómina de 3.000 € al mes entre los titulares, seguro de hogar y 2.400 € al año en EPSV o plan de pensiones de Kutxabank", notas: "Primer año al 2,32 % (el 01/12/2026 era el 2,27 %). Sin comisión de apertura. Hasta el 95 % para menores de 35 años. La fuente no indica un tipo distinto sin bonificar para el primer año.", fuente: `${R}; ${HM}`, fecha: F },
  { id: "bkt-var", banco: "Bankinter", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.5, tinIniSin: 3.8, mesesIni: 36, dif: 0.5, difSin: 1.8, taeBon: 4.09, taeSin: 5.14, fin: 80, fin2: 60, plazoMax: 30, apertura: 500, ingresosMin: 2500,
    vinc: "Nómina (−0,30), seguro de vida (−0,60), seguro de hogar (−0,30) y plan de pensiones (−0,10)", notas: "Comisión de apertura de 500 €. Asume los gastos salvo la tasación. Exige ingresos superiores a 2.500 € al mes.", fuente: R, fecha: F },
  { id: "march-var", banco: "Banca March", producto: "Avantio Variable", tipo: "variable", tinIni: 2.95, tinIniSin: 2.95, mesesIni: 12, dif: 0.45, difSin: 1.15, taeBon: 4.0, taeSin: 4.48, minPrestamo: 200000, apertura: 0,
    vinc: "Productos vinculados de Banca March", notas: "Solo préstamos desde 200.000 €. La fuente no indica un tipo distinto sin bonificar para el primer año. " + SUP, fuente: `${R}; ${HM}`, fecha: F },
  { id: "open-var", banco: "Openbank", producto: "Hipoteca Variable", tipo: "variable", tinIni: 2.0, tinIniSin: 2.5, mesesIni: 12, dif: 0.65, difSin: 1.15, taeBon: 4.28, taeSin: 4.52, fin: 80, fin2: 70, plazoMax: 30, apertura: 0,
    vinc: "Nómina desde 900 € (−0,30), seguro de hogar (−0,10) y seguro de vida (−0,10)", notas: "El tipo se revisa cada seis meses.", fuente: R, fecha: F },
  // ---------------- mixtas
  { id: "iber-mix", banco: "Ibercaja", producto: "Hipoteca Mixta 10 Vamos", tipo: "mixta", tinIni: 2.4, tinIniSin: 3.4, mesesIni: 120, dif: 0.6, difSin: 1.6, taeBon: 3.81, taeSin: 4.12, fin: 80, finJoven: 95, plazoMax: 25, minPrestamo: 100000, apertura: 0,
    vinc: "Seis productos: nómina de 2.500 € al mes, compras con tarjeta, recibos, seguros de hogar y vida y 75 € al mes a un fondo Ibercaja", notas: "Rankia «Hipotecas más baratas» (01/12/2026) publicaba un tramo fijo del 2,10 %; se usa el 2,40 % de la fuente más reciente. Hasta el 95 % para 35 años o menos. Compensación del 2 % si amortiza en el periodo fijo.", fuente: R, fecha: F },
  { id: "pib-mix", banco: "Pibank", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.7, tinIniSin: 2.7, mesesIni: 48, dif: 0.65, difSin: 0.65, taeBon: 3.86, taeSin: 3.86, fin: 80, plazoMax: 35, minPrestamo: 80000, apertura: 0,
    vinc: "Sin vinculaciones: cuenta Pibank para pagar la cuota y seguro de daños con cualquier aseguradora", notas: "Hasta el 90 % del precio de compra, con un máximo del 80 % de la tasación. Vivienda de más de 100.000 €. Sin comisiones.", fuente: R, fecha: F },
  { id: "medio-mix", banco: "Banco Mediolanum", producto: "Hipoteca Freedom Mixta", tipo: "mixta", tinIni: 2.7, tinIniSin: 3.4, mesesIni: 60, dif: 0.8, difSin: 1.5, taeBon: 4.0, taeSin: null, fin: 80, fin2: 80, plazoMax: 30, apertura: 0, aperturaPct: 1,
    vinc: "Domiciliar 3.000 € al mes y seguro de vida", notas: "Comisión de apertura del 1 %. Hasta el 80 % a 30 años, también en segunda vivienda. Permite aplazar hasta tres cuotas. La fuente solo publica una TAE (4,00 %).", fuente: R, fecha: F },
  { id: "march-mix", banco: "Banca March", producto: "Avantio Mixta", tipo: "mixta", tinIni: 2.95, tinIniSin: 2.95, mesesIni: 48, dif: 0.6, difSin: 1.3, taeBon: 3.95, taeSin: 4.27, minPrestamo: 200000, apertura: 0,
    vinc: "Productos vinculados de Banca March", notas: "Solo préstamos de 200.000 € o más. TAE sin bonificar de hipotecas.me. " + SUP, fuente: `${R}; ${HM}`, fecha: F },
  { id: "open-mix", banco: "Openbank", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.8, tinIniSin: 3.3, mesesIni: 60, dif: 0.6, difSin: 1.1, taeBon: 3.98, taeSin: 4.21, apertura: 0,
    vinc: "Nómina, seguro de hogar y seguro de vida (como las demás hipotecas de Openbank)", notas: "TAE sin bonificar de hipotecas.me. " + SUP, fuente: `${R}; ${HM}`, fecha: F },
  { id: "san-mix", banco: "Banco Santander", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.34, tinIniSin: 3.34, mesesIni: 66, dif: 0.74, difSin: 1.74, taeBon: 4.01, taeSin: 4.5, apertura: 0,
    vinc: "Cinco productos vinculados", notas: "Rankia publica cinco años y medio de tramo fijo; hipotecas.me, cinco años. TAE sin bonificar de hipotecas.me. " + SUP, fuente: `${R}; ${HM}`, fecha: F },
  { id: "sab-mix", banco: "Banco Sabadell", producto: "Hipoteca Mixta", tipo: "mixta", tinIni: 2.3, tinIniSin: 3.0, mesesIni: 60, dif: 1.0, difSin: 1.9, taeBon: 4.09, taeSin: 4.89, fin: 80, fin2: 70, plazoMax: 30, minPrestamo: 40000, apertura: 0,
    vinc: "Nómina, seguro de vida y seguro de hogar (0,90 puntos de rebaja en total)", notas: "El tramo fijo bonificado pasa del 2,10 % (01/12/2026) al 2,30 %. TAE sin bonificar del 01/12/2026 (la fuente del 14/12 solo publica la bonificada).", fuente: R, fecha: F },
  { id: "bkt-mix15", banco: "Bankinter", producto: "Hipoteca Mixta 15 años", tipo: "mixta", tinIni: 3.45, tinIniSin: 4.75, mesesIni: 180, dif: 0.5, difSin: 1.8, taeBon: 4.11, taeSin: null, fin: 80, plazoMax: 30, apertura: 0,
    vinc: "Las mismas vinculaciones que su hipoteca variable (nómina, seguros de vida y hogar, plan de pensiones)", notas: "hipotecas.me publica otra mixta de Bankinter con cinco años fijos (4,25 % sin bonificar, después euríbor + 1,80 %; TAE 4,08 % bonificada): es otro producto. La fuente no publica la comisión de apertura de la mixta ni la TAE sin bonificar. Financiación y plazo máximo supuestos (80 % y 30 años).", fuente: `${R}; ${HM}`, fecha: F },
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
export const FUENTE_GASTOS = "Notaría, registro, gestoría y tasación de la compraventa: estimaciones orientativas según el precio, dentro de los rangos publicados por la Comunidad de Madrid («Quiero comprarme una vivienda. ¿Qué gastos tengo que afrontar?», actualizada el 03/11/2026: notaría 600–1.000 €; registro 400–700 € en viviendas de precio medio; gestoría opcional) y Consumer (gestoría unos 300 € de media; tasación unos 300 €). Los aranceles de notaría y registro están regulados (Reales Decretos 1426/1989 y 1427/1989) y dependen del precio: cámbielos si tiene un presupuesto.";

// Provincia (nombres del INE, como en «Indicadores») → territorio fiscal de TERRITORIOS
const PT = { "Andalucía": ["Almería", "Cádiz", "Córdoba", "Granada", "Huelva", "Jaén", "Málaga", "Sevilla"], "Aragón": ["Huesca", "Teruel", "Zaragoza"], "Asturias": ["Asturias"],
  "Illes Balears": ["Balears, Illes"], "Canarias": ["Palmas, Las", "Santa Cruz de Tenerife"], "Cantabria": ["Cantabria"], "Castilla-La Mancha": ["Albacete", "Ciudad Real", "Cuenca", "Guadalajara", "Toledo"],
  "Castilla y León": ["Ávila", "Burgos", "León", "Palencia", "Salamanca", "Segovia", "Soria", "Valladolid", "Zamora"], "Cataluña": ["Barcelona", "Girona", "Lleida", "Tarragona"],
  "Comunitat Valenciana": ["Alicante/Alacant", "Castellón/Castelló", "Valencia/València"], "Extremadura": ["Badajoz", "Cáceres"], "Galicia": ["Coruña, A", "Lugo", "Ourense", "Pontevedra"],
  "La Rioja": ["Rioja, La"], "Comunidad de Madrid": ["Madrid"], "Región de Murcia": ["Murcia"], "Navarra": ["Navarra"], "País Vasco · Álava": ["Araba/Álava"], "País Vasco · Bizkaia": ["Bizkaia"],
  "País Vasco · Gipuzkoa": ["Gipuzkoa"], "Ceuta": ["Ceuta"], "Melilla": ["Melilla"] };
export const PROV_TERR = Object.fromEntries(Object.entries(PT).flatMap(([t, ps]) => ps.map((p) => [p, t])));
export const PROVINCIAS_HIP = Object.keys(PROV_TERR).sort((a, b) => a.localeCompare(b, "es"));

// ------------------------------------------------------------------ aval ICO para la primera vivienda (2.30.1)
// Fuentes (consultadas el 20/12/2026): La Moncloa, «Avales ICO para la compra de mi primera vivienda» (23/10/2024); Rankia, «Aval ICO
// hipoteca» (actualizado el 04/12/2026); Diario de Avisos (02/07/2026): el BOE del 2 de julio de 2026 amplía hasta el 31/12/2027 el plazo
// para formalizar operaciones. Requisitos, límites de ingresos y patrimonio y precio máximo los fija el ICO y los comprueba la entidad.
export const ICO = {
  quien: "Jóvenes de hasta 35 años en la firma (si compran dos, ambos) o familias con menores a cargo, sin límite de edad, para su primera vivienda habitual.",
  aval: "El ICO avala hasta el 20 % del préstamo (25 % si la vivienda tiene certificado energético D o mejor), de modo que la entidad puede financiar hasta el 100 % del precio o de la tasación.",
  plazo: "Operaciones hasta el 31/12/2027 (prórroga publicada en el BOE del 02/07/2026, según la prensa).",
  limites: "Ingresos individuales de 4,5 a 7,5 veces el IPREM según la comunidad (de 37.800 € a 63.000 € brutos al año), más 0,3 IPREM por cada menor; patrimonio hasta 150.000 € por persona; y un precio máximo de vivienda por comunidad (Rankia, 04/12/2026).",
  fuentes: [["La Moncloa · Avales ICO para la compra de mi primera vivienda (23/10/2024)", "https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/vivienda-agenda-urbana/paginas/2024/solicitar-avales-gobierno-ico-vivienda.aspx"],
    ["Rankia · Aval ICO hipoteca (actualizado el 04/12/2026)", "https://www.rankia.com/blog/mejores-hipotecas/6358927-aval-ico-hipoteca"],
    ["Diario de Avisos · El BOE prorroga los avales ICO hasta 2027 (02/07/2026)", "https://diariodeavisos.elespanol.com/2026/07/boe-prorroga-avales-ico-comprar-primera-vivienda-2027/"]],
};
// Precio máximo de la vivienda con aval ICO por comunidad, según Rankia (04/12/2026); orientativo: lo confirma la entidad
const ICO_PRECIO = { "Andalucía": 225000, "Aragón": 275000, "Illes Balears": 275000, "Asturias": 250000, "Canarias": 250000, "Cantabria": 250000, "Castilla y León": 250000,
  "Castilla-La Mancha": 250000, "Comunitat Valenciana": 250000, "Galicia": 250000, "Región de Murcia": 250000, "La Rioja": 250000, "Ceuta": 250000, "Melilla": 250000,
  "Cataluña": 300000, "Navarra": 300000, "País Vasco": 300000, "Comunidad de Madrid": 325000, "Extremadura": 200000 };
export const icoPrecioMax = (territorio) => ICO_PRECIO[String(territorio || "").startsWith("País Vasco") ? "País Vasco" : territorio] ?? null;
