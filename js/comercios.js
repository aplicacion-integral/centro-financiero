// Diccionario local de comercios y claves bancarias (2.31.0). Funciona sin conexión: no se consulta nada fuera del dispositivo.
// Se usa después de las reglas y del historial del usuario, y solo si tiene un concepto activo que encaje sin ambigüedad por su nombre:
// nunca crea conceptos. Solo contiene palabras de actividad y cadenas de ámbito general: los comercios propios de cada usuario se aprenden de
// su historial y de sus correcciones. Se comparan palabras completas del texto normalizado (mayúsculas, sin tildes ni signos), no trozos de palabra.
import { normTexto } from "./extracto.js";

// Cada tipo: p = palabras o frases del extracto («^» = solo al principio); c = cómo se llama el concepto, por orden de preferencia (en
// cada paso tiene que haber exactamente uno); e = lo mismo para los importes positivos, si los admite (el de un comercio es una devolución y queda
// pendiente). Los tipos van de lo más concreto a lo más general: manda el primero que aparece en el texto.
const SUSC = /^SUSCRIPCION(ES)?( DIGITAL(ES)?)?$/, TRANSP = /^TRANSPORTES?( GENERAL| PUBLICO)?$/;
const TIPOS = [
  { p: "^NOMINA", e: [/^NOMINA$/, /\bNOMINA\b/] },
  { p: "^BIZUM|^ENVIO BIZUM", c: [/\bBIZUM\b/], e: [/\bBIZUM\b/] },
  { p: "^REINT|^REINTEGRO|CAJERO", c: [/\bCAJERO\b/, /^REINTEGROS?$/], e: [/\bINGRESOS?\b.*\b(CAJERO|EFECTIVO)\b/] },
  { p: "AMAZON PRIME|PRIME VIDEO", c: [/\bAMAZON PRIME\b|\bPRIME VIDEO\b/, SUSC] },
  { p: "NETFLIX", c: [/\bNETFLIX\b/, SUSC] }, { p: "SPOTIFY|SPOTIFYES", c: [/\bSPOTIFY\b/, SUSC] }, { p: "DISNEY|DISNEY PLUS|DISNEYPLUS", c: [/\bDISNEY\b/, SUSC] },
  { p: "HBO|HBO MAX|HBOMAX", c: [/\b(HBO|MAX)\b/, SUSC] }, { p: "OPENAI|CHATGPT", c: [/\b(CHATGPT|OPENAI)\b/, SUSC] }, { p: "YOUTUBE PREMIUM|DAZN|FILMIN", c: [SUSC] },
  { p: "APPLE COM BILL|ITUNES COM BILL", c: [/\b(APPLE|ICLOUD)\b/, SUSC] },
  { p: "^GOOGLE", c: [/\bGOOGLE\b/, SUSC] },
  { p: "MICROSOFT", c: [/\bMICROSOFT\b/, SUSC] },
  { p: "AMAZON|AMZN", c: [/^(?!.*\bPRIME\b).*\bAMAZON\b/, /\bCOMPRAS? (ONLINE|POR INTERNET)\b/] },
  { p: "VETERINARIO|VETERINARIA|VETERINAR", c: [/\b(VETERINARI[OA]|MASCOTAS?)\b/] },
  { p: "OPTICA|OPTICAS|OPTICO|MULTIOPTICAS|GENERAL OPTICA|AFFLELOU", c: [/\bOPTICAS?\b/] },
  { p: "FARMACIA|PHARMACIE|PARAFARMACIA", c: [/^FARMACIAS?$/, /\bFARMACIAS?\b/] },
  { p: "CLINICA|DENTAL|DENTISTA|FISIOTERAPIA", c: [/\b(CLINICAS?|MEDICOS?|DENTISTA)\b/, /^SALUD$/] },
  { p: "ESTANCO|TABACOS|EXPENDEDURIA", c: [/\b(ESTANCO|TABACO)\b/] },
  { p: "PELUQUERIA|BARBERIA", c: [/\bPELUQUERIA\b/] },
  { p: "REPSOL|CEPSA|PETRONOR|GALP|BALLENOIL|PLENOIL|SHELL|GASOLINERA|^E S|ESTACION DE SERVICIO|ESTACION SERVICIO", c: [/\b(GASOLINA|GASOLINERAS?|CARBURANTES?|COMBUSTIBLE)\b/, /^TRANSPORTES?( GENERAL)?$/] },
  { p: "AUTOPISTA|AUTOPISTAS|PEAJE", c: [/\b(PEAJES?|AUTOPISTAS?)\b/, /^TRANSPORTES?( GENERAL)?$/] },
  { p: "RENFE|CERCANIAS|OUIGO|IRYO", c: [/\bTREN(ES)?\b/, TRANSP] },
  { p: "ALSA|AUTOBUS|AUTOBUSES", c: [/\b(AUTOBUS|BUS)\b/, TRANSP] },
  { p: "TAXI|TAXIS|CABIFY|FREENOW", c: [/\bTAXIS?\b/, /^TRANSPORTES?( GENERAL)?$/] },
  { p: "CARNICERIA|CHARCUTERIA", c: [/\bCARNICERIA\b/, /\bALIMENTACION\b/, /\bSUPERMERCADOS?\b/] },
  { p: "PANADERIA|TAHONA", c: [/\bPANADERIA\b/, /\bALIMENTACION\b/, /\bSUPERMERCADOS?\b/] },
  { p: "MERCADONA|LIDL|ALCAMPO|CARREFOUR|CARREF|EROSKI|ALDI|HIPERCOR|SPAR|^DIA|DIA RETAIL|SUPERMERCADOS DIA|^SUPER|SUPERMERCADO|SUPERMERCADOS|AUTOSERVICIO|ALIMENTACION|FRUTERIA|FRUTAS",
    c: [/\bSUPERMERCADOS?\b/, /\bALIMENTACION\b/] },
  { p: "DECATHLON|FORUM SPORT|INTERSPORT|SPRINTER|POLIDEPORTIVO|SPORT|DEPORTES", c: [/^DEPORTES?$/, /\bDEPORTES?\b/, /\bDEPORTIV[OA]S?\b/] },
  { p: "MEDIA MARKT|MEDIAMARKT|PCCOMPONENTES|FNAC|APPLE STORE", c: [/\b(TECNOLOGIA|ELECTRONICA|INFORMATICA)\b/] },
  { p: "ZARA|PRIMARK|SPRINGFIELD|BERSHKA|STRADIVARIUS|LEFTIES|CORTEFIEL|UNIQLO|KIABI|PULL BEAR|MASSIMO DUTTI|H M|MODA|BOUTIQUE", c: [/\bROPA\b/] },
  { p: "RESTAURANTE|RESTAURANT|RESTAUR|RESTAURAN|ASADOR|SIDRERIA|TAQUERIA|SUSHI|KEBAB|PIZZERIA|HAMBURGUESERIA|MC DONALDS|MCDONALDS|MCDONALD S|BURGER KING|KFC|TELEPIZZA|DOMINOS PIZZA",
    c: [/\bRESTAURANTES?\b/, /\bCENAS?\b/, /^RESTAURACION$/, /\bBARES\b/] },
  { p: "BAR|CAFE|CAFETERIA|CAFETERI|TABERNA|CERVECERIA|PUB", c: [/\b(BAR|BARES)\b/, /\bCAFETERIAS?\b/, /^RESTAURACION$/, /\bRESTAURANTES?\b/] },
].map((x) => ({ ...x, p: x.p.split("|").map((t) => (t[0] === "^" ? { ini: true, t: t.slice(1) } : { t })) }));

// { tipo } del texto, o null. conceptos: los válidos para ese movimiento (activos y del mismo sentido)
export function porComercio(texto, importe, conceptos) {
  const n = ` ${normTexto(texto)} `, k = TIPOS.find((x) => x.p.some((p) => (p.ini ? n.startsWith(` ${p.t} `) : n.includes(` ${p.t} `))));
  const res = importe > 0 ? k?.e : k?.c; if (!res) return "";
  const ns = conceptos.map((c) => ({ c, n: String(c).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim() }));
  for (const re of res) { const xs = ns.filter((x) => re.test(x.n)); if (xs.length === 1) return xs[0].c; if (xs.length > 1) return ""; }
  return "";
}
