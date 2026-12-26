// Estructura de navegación (2.27.0): seis entradas, cada una con sus pestañas (como mucho dos niveles: entrada › pestaña),
// y la tabla de direcciones antiguas → nuevas, para que los enlaces guardados, la última pantalla y los avisos sigan funcionando.
// La usan app.js (barra lateral, barra inferior, hoja «Más», enrutado), menu.js (los seis paneles del Menú principal) y las pruebas.
export const ENTRADAS = [
  { k: "inicio", t: "Inicio", q: "¿Cómo voy?", tabs: [["resumen", "Resumen"], ["avisos", "Avisos"]] },
  { k: "movimientos", t: "Movimientos", q: "¿Qué ha pasado con mi dinero?", tabs: [["registro", "Registro"], ["bancos", "Mis bancos"], ["mes", "Mes"], ["importar", "Importar"]] },
  { k: "analisis", t: "Análisis", q: "¿Por qué está así?", tabs: [["general", "Categorías"], ["bancos", "Cuentas"], ["patrimonio", "Patrimonio"], ["salud", "Salud financiera"]] },
  { k: "planificar", t: "Planificar", q: "¿Qué viene y qué quiero conseguir?", tabs: [["pagos", "Próximos pagos"], ["presupuesto", "Presupuesto"], ["ahorro", "Ahorro y metas"], ["vivienda", "Vivienda"], ["prestamos", "Préstamos"], ["salario", "Subida salarial"]] },
  { k: "inversion", t: "Inversión", q: "¿Cómo va mi cartera? ¿Qué declaro?", tabs: [["cartera", "Cartera"], ["activos", "Activos"], ["renta", "Renta"]] },
  { k: "ajustes", t: "Ajustes", q: "Configurar y mantener", tabs: [["general", "General"], ["cuentas", "Mis cuentas"], ["conceptos", "Conceptos"], ["clasificaciones", "Clasificaciones"], ["sincronizacion", "Sincronización y diario"], ["ayuda", "Ayuda"]] },
];
export const ENTRADA = Object.assign(Object.create(null), Object.fromEntries(ENTRADAS.map((e) => [e.k, e])));
// Rutas que no son entradas: el Menú principal (portada), la ventana de anotar o editar y «Más información»
export const RUTAS_LIBRES = new Set(["menu", "anotar", "editar", "info"]);

// Direcciones antiguas (2.26 y anteriores) → nuevas. Primero se busca «ruta/subruta» y, si no, «ruta».
// El tercer segmento de la dirección nueva es un ancla: la sección de la pestaña a la que se baja (p. ej., …/pagos/periodicos).
export const ALIAS = Object.assign(Object.create(null), {
  avisos: "inicio/avisos",
  mes: "movimientos/mes",
  importar: "movimientos/importar",
  indicadores: "analisis/salud",
  prevision: "planificar/pagos",
  "prevision/saldo": "planificar/pagos",
  "prevision/periodicos": "planificar/pagos/periodicos",
  presupuesto: "planificar/presupuesto",
  ahorro: "planificar/ahorro",
  metas: "planificar/ahorro/metas",
  hipotecas: "planificar/vivienda",
  renta: "inversion/renta",
  datos: "ajustes/cuentas",
  "datos/cuentas": "ajustes/cuentas",
  "datos/conceptos": "ajustes/conceptos",
  "datos/clasificaciones": "ajustes/clasificaciones",
  "datos/suscripciones": "planificar/pagos/suscripciones",
  "datos/activos": "inversion/activos",
  diario: "ajustes/sincronizacion/diario",
  "ajustes/versiones": "ajustes/ayuda/versiones",
});
// Devuelve la dirección nueva (sin «#/») de una antigua, o null si no hay que redirigir.
// Con una coincidencia «ruta/subruta» se conserva lo que siga (p. ej., la lista de datos/clasificaciones/categoria).
export function redirigir(h) {
  const partes = String(h || "").split("/"), [r, a] = partes;
  if (a != null && ALIAS[`${r}/${a}`]) return [ALIAS[`${r}/${a}`], ...partes.slice(2)].filter((x) => x !== "").join("/");
  if (ALIAS[r]) return ALIAS[r];
  return null;
}
