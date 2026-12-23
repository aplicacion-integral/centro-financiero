// Datos de referencia de «Préstamos». Cada oferta lleva su fuente y fecha: son condiciones publicadas, no ofertas vinculantes.
// La TAE y el TIN son «desde»: los obtienen los perfiles más solventes, y el tipo final lo fija la entidad tras estudiar al cliente.
// tin/tae en %, importes en €, plazoMax en meses, aperturaPct en % del importe (aperturaTxt si la fuente da un intervalo).
// No se incluyen comparadores o intermediarios (Fintonic, Préstalo…): no conceden el préstamo y no publican un tipo propio.
const RK = "Rankia, «Mejores préstamos personales de diciembre 2026» (actualizado el 16/12/2026; condiciones consultadas en las webs de las entidades el 02/11/2026)";
const HMC = "HelpMyCash, «Mejores créditos» (actualizado el 03/12/2026)";
const KL = "Kelisto, «Los mejores préstamos personales» (actualizado el 11/12/2026, tipos vigentes a 10/12/2026)";
const RO = "Roams, «Préstamos» (actualizado el 01/12/2026)";
export const OFERTAS_PRESTAMO = [
  { id: "bkcard", banco: "Bankinter Consumer Finance", producto: "Préstamo bankintercard", tin: 4.45, tae: 4.54, min: 4000, max: 30000, plazoMax: 120, aperturaPct: 0,
    req: "Contratación 100 % online, sin cambiar de banco", notas: "Hasta 8.000 € el plazo máximo es de 60 meses. Sin comisión de apertura si la solicitud es 100 % online. HelpMyCash y Kelisto publican para Bankinter Consumer Finance un «interés medio» del 8,29 % TAE (TIN 7,99 %): la TAE de 4,54 % es la mínima. Roams indica que exige nómina domiciliada y una compensación del 1 % por amortización anticipada.",
    fuente: `${RK}; ${RO}`, fecha: "2026-12-16" },
  { id: "revolut", banco: "Revolut", producto: "Préstamo personal", tin: 4.99, tae: 5.11, min: 2000, max: 30000, plazoMax: 96, aperturaPct: 0,
    req: "Ser cliente de Revolut, sin otros productos vinculados", notas: "TIN desde el 4,99 % y hasta el 14,49 % según el perfil; plazo de 3 a 96 meses; sin comisión de estudio ni de apertura. HelpMyCash publica 8,30 % TAE («solo para clientes selectos») y Roams 5,10 % TAE.",
    fuente: `${KL}; ${RO}; ${HMC}`, fecha: "2026-12-11" },
  { id: "santander", banco: "Banco Santander", producto: "Préstamo personal", tin: 4.99, tae: 5.38, min: null, max: 100000, plazoMax: 84, aperturaPct: 1, aperturaTxt: "1 % a 2 %",
    req: "Para clientes (contratación online si es cliente)", notas: "Comisión de apertura entre el 1 % y el 2 % (se calcula con el 1 %). Las fuentes no coinciden en el plazo (7 u 8 años: se usa 7). Roams publica además un «Préstamo Online Rápido» para clientes con límite preconcedido: 4,99 % TIN, 5,10 % TAE, sin apertura, hasta 80.000 € y 8 años.",
    fuente: `${HMC}; ${KL}`, fecha: "2026-12-11" },
  { id: "ing", banco: "ING", producto: "Préstamo Naranja", tin: 5.49, tae: 5.63, min: 3000, max: 60000, plazoMax: 96, aperturaPct: 0,
    req: "Sin cambiar de banco ni domiciliar la nómina", notas: "TIN desde el 5,49 % para los mejores perfiles y hasta el 12,49 %. Sin comisión de apertura ni de estudio. Sobre la amortización anticipada las fuentes no coinciden: HelpMyCash dice que no cobra comisión y Kelisto que se aplican las comisiones legales.",
    fuente: `${HMC}; ${KL}; ${RO}`, fecha: "2026-12-11" },
  { id: "bbva", banco: "BBVA", producto: "Préstamo Rápido Online", tin: 6.10, tae: 6.27, min: 3000, max: 20000, plazoMax: 96, aperturaPct: 0,
    req: "Solo para nuevos clientes", notas: "Sin comisión de apertura (HelpMyCash). Versión sin nómina: 7,10 % TIN (7,34 % TAE). BBVA tiene también un «Préstamo Personal Online» de hasta 75.000 € al 7,80 % TIN (8,08 % TAE), según Kelisto.",
    fuente: `${KL}; ${HMC}`, fecha: "2026-12-11" },
  { id: "n26", banco: "N26", producto: "Préstamo personal", tin: 3.99, tae: 4.06, min: 1000, max: 15000, plazoMax: 60, aperturaPct: 0,
    req: "No hace falta ser cliente (según Roams)", notas: "Kelisto publica para N26 un TIN del 8 % y datos con errores evidentes (importe «hasta 15 €»): las fuentes no coinciden. Confírmelo en la web de N26.",
    fuente: RO, fecha: "2026-12-01" },
  { id: "cofidis", banco: "Cofidis", producto: "Préstamo personal", tin: 6.77, tae: 6.95, min: 6000, max: 60000, plazoMax: null, aperturaPct: 0,
    req: "Sin cambiar de banco", notas: "La fuente no indica el plazo máximo. Kelisto no la incluye en su comparativa a petición de la financiera.",
    fuente: HMC, fecha: "2026-12-03" },
  { id: "laboral", banco: "Laboral Kutxa", producto: "Préstamo personal", tin: 6.20, tae: 6.379, min: null, max: 99999, plazoMax: 60, aperturaPct: null,
    req: "", notas: "La fuente no indica la comisión de apertura ni los requisitos (se calcula sin comisión de apertura).", fuente: KL, fecha: "2026-12-11" },
  { id: "lea", banco: "Lea Bank", producto: "Préstamo personal", tin: 6.95, tae: 7.32, min: null, max: 30000, plazoMax: 96, aperturaPct: null,
    req: "Proceso 100 % digital, sin cambiar de banco", notas: "La fuente no indica la comisión de apertura (se calcula sin ella). HelpMyCash publica 7,11 % TAE.", fuente: `${KL}; ${HMC}`, fecha: "2026-12-11" },
  { id: "caixa", banco: "CaixaBank", producto: "Préstamo personal", tin: 11.90, tae: 12.57, min: 2000, max: 30000, plazoMax: 72, aperturaPct: 0,
    req: "Solicitud 100 % online desde la app; sin nómina ni seguros obligatorios", notas: "", fuente: `${RK}; ${HMC}`, fecha: "2026-12-16" },
];

// «Lo que conviene saber»: fuentes enlazadas en la pestaña
export const FUENTES_PRESTAMOS = {
  tae: { t: "OCU, calculadora de préstamos personales (TIN, TAE y qué incluye la TAE)", url: "https://www.ocu.org/dinero/prestamos/calculadora/prestamos-personales" },
  comparar: { t: "Rankia, «Mejores préstamos personales de diciembre 2026»", url: "https://www.rankia.com/blog/mejores-creditos-y-prestamos/2682896-mejores-prestamos-personales" },
  derechos: { t: "Ayuntamiento de Madrid, «Créditos al consumo» (oferta vinculante, desistimiento y amortización anticipada)", url: "https://www.madrid.es/UnidadesDescentralizadas/Consumo/Publicaciones/TemasInter%C3%A9s/BancaySeguros/Cr%C3%A9ditos%20al%20consumo.pdf" },
  desistir: { t: "Consumer, derecho de desistimiento en los créditos al consumo", url: "https://www.consumer.es/?p=94506" },
  anticipada: { t: "Banco de España, Portal del Cliente Bancario: amortización anticipada de un crédito al consumo (29/10/2026)", url: "https://clientebancario.bde.es/pcb/en/blog/amortizacion-anticipada-de-un-credito-al-consumo-que-derechos-te-asisten.html" },
  ratio: { t: "BBVA, «Mido mi capacidad de endeudamiento» (referencia del 35 %)", url: "https://www.bbva.com/es/salud-financiera/mido-capacidad-endeudamiento/" },
  ratio2: { t: "Openbank, «Capacidad de endeudamiento» (máximo aconsejado del 40 %)", url: "https://www.openbank.es/open-to-learn/capacidad-endeudamiento" },
};
