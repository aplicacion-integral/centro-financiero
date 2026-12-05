// Historial de versiones (aplicación y libro de Excel).
export const APP_VERSIONS = [
  { v: "2.7.5", f: "05/12/2026", t: "Menú con animaciones", items: ["Menú de inicio: al pasar el ratón, cada dibujo se anima según su tema: el quesito se forma sector a sector mientras gira, las curvas se trazan y sus puntos aparecen, las barras crecen, el indicador se llena, las casas suben, las etiquetas y filas entran escalonadas, el diario se escribe y la nube de sincronización late y gira."] },
  { v: "2.7.4", f: "05/12/2026", t: "Menú animado", items: ["Menú de inicio: al pasar el ratón por un mosaico, su dibujo de fondo crece un poco y se desplaza siguiendo el ratón, con un efecto de profundidad; el icono se mueve en sentido contrario."] },
  { v: "2.7.3", f: "05/12/2026", t: "Actualizaciones fiables", items: [
    "Corregido: al subir una versión nueva, el navegador podía quedarse con algunos archivos de la anterior (guardados hasta 10 minutos por GitHub Pages), de modo que las correcciones no surtían efecto aunque el pie indicara la versión nueva. Ahora la versión nueva se descarga siempre completa.",
    "La aplicación comprueba si hay versión nueva al abrirse y al volver a la pestaña, y se recarga sola una vez cuando la instala: ya no hace falta recargar dos veces."] },
  { v: "2.7.2", f: "05/12/2026", t: "Suscripciones: bajas y suspensiones", items: [
    "Corregido: los botones «Suspender hoy» y «Dar de baja hoy» no cambiaban el estado (el formulario lo devolvía a «Activa»). Afectaba también a las cuentas.",
    "Las suscripciones suspendidas o de baja aparecen al final de la lista, atenuadas y con el coste tachado, y no cuentan en el coste mensual ni anual.",
    "Las suspendidas o dadas de baja hace más de 5 meses dejan de mostrarse solas (no se borran); una casilla permite volver a verlas."] },
  { v: "2.7.1", f: "05/12/2026", t: "Corrección de las fechas", items: [
    "Corregido: en los filtros «Desde» y «Hasta» del Registro contable y del Diario no se podía terminar de escribir el año (se quedaba en 0002 o 0020) porque la página se actualizaba con cada cifra. Ahora el filtro se aplica cuando el año está completo.",
    "Las anotaciones no admiten fechas con años fuera de 1900–2100."] },
  { v: "2.7.0", f: "05/12/2026", t: "Inversión renovada", items: [
    "Comprar y vender acciones, ETF, bonos, fondos o criptomonedas desde cada cuenta de corretaje: cuenta del bróker, activo (o alta de uno nuevo con su identificación, ticker o ISIN, y tipo), títulos, precio por título, comisiones, fecha y hora.",
    "Control de efectivo: el formulario muestra el efectivo disponible en el bróker en esa fecha y no permite comprar por encima de él; tampoco vender más títulos de los que se tienen.",
    "Precios de cada activo: se elige en una lista, con fecha, hora y precio por título; la posición pasa a valer títulos × último precio y con ella el saldo del bróker y el patrimonio. Sigue pudiendo anotarse el valor total de la cuenta cuando no se tienen los precios.",
    "Nueva pestaña Inversión, para todos los brókeres juntos o uno a uno: movimientos mensuales entre el bróker y el resto de cuentas, ganancias o pérdidas mensuales por variación de precios, valor frente a lo aportado, reparto por activo, tipo o bróker, posiciones (títulos, precio medio, último precio, latente y realizado), tabla mes a mes, historial de precios por activo y lista de movimientos.",
    "Corregido: en «Compra / venta» la elección de la operación (venta, dividendo) volvía siempre a «Compra».",
    "Menú de inicio: cada mosaico lleva un dibujo en azul que indica el tema de la sección."] },
  { v: "2.6.0", f: "05/12/2026", t: "Índices oficiales en línea e informes por correo", items: [
    "Gestiones Hipotecarias: el euríbor a un año y el IRPH del conjunto de entidades se consultan en la API del Banco de España (tipos oficiales de referencia del mercado hipotecario); si no responde, el euríbor se toma del Banco Central Europeo.",
    "Indicadores: el IPC (variación anual del índice general) se obtiene del INE para la provincia elegida o para el conjunto de España, y se pone al día solo cuando el dato tiene más de 15 días.",
    "Informes por correo: el informe económico de Inicio y el del Diario se pueden enviar, como archivo adjunto, a la dirección de la cuenta de Microsoft con la que se ha iniciado sesión. El permiso de envío se pide solo la primera vez.",
    "El nombre de la cuenta obtenido del perfil de Microsoft ya no se pierde al renovar la sesión."] },
  { v: "2.5.0", f: "05/12/2026", t: "Adjuntos y menú claro", items: [
    "Adjuntos en todas las anotaciones (movimientos, traspasos, compras y ventas, valoraciones): fotos, tiques, facturas y documentos (PDF, Word, Excel, texto) de hasta 25 MB.",
    "En el móvil, botón «Hacer foto» que abre directamente la cámara trasera; además se pueden elegir fotos de la galería o archivos.",
    "Las fotos grandes se reducen a 2.000 píxeles de lado para ocupar menos sin perder legibilidad.",
    "Los adjuntos se guardan en el dispositivo y se suben a OneDrive (carpeta «adjuntos») en la siguiente sincronización, también si se añadieron sin conexión; los archivos de más de 4 MB se suben por partes. En otro dispositivo se descargan al abrirlos.",
    "Visor de adjuntos (imágenes a tamaño grande, descarga y apertura en otra pestaña) y clip con el número de adjuntos en el registro contable.",
    "El menú de inicio pasa a tema claro, coherente con el resto de pestañas."] },
  { v: "2.4.0", f: "05/12/2026", t: "Menú de inicio", items: [
    "Al abrir la aplicación o al iniciar sesión se entra por un menú de mosaicos: búsqueda de secciones, orden por sección o alfabético, accesos rápidos (nueva anotación, última anotación y patrimonio) y quince mosaicos con un dibujo de fondo hecho con sus propios datos.",
    "El menú está siempre a mano desde el logotipo de la barra superior y desde «Menú» en la navegación; en Ajustes › General se puede elegir abrir directamente el resumen."] },
  { v: "2.3.0", f: "05/12/2026", t: "Gestiones Hipotecarias", items: [
    "Nueva pestaña «Gestiones Hipotecarias»: con sus ingresos, gastos, capacidad de ahorro y saldos del registro contable calcula el precio máximo de vivienda que puede permitirse y ordena las ofertas de hipoteca publicadas por las entidades.",
    "Para cada oferta: cuota inicial y tras el periodo fijo, cuota con el euríbor un punto más alto y más bajo, porcentaje de endeudamiento, ingresos netos mínimos, ahorro necesario (entrada, impuestos y gastos), precio máximo y coste total; motivo cuando no es viable (ahorro, endeudamiento, préstamo o ingresos mínimos, edad).",
    "Impuestos de compra de las 17 comunidades, los tres territorios forales vascos, Ceuta y Melilla: ITP con sus escalas por tramos, supuestos reducidos seleccionables, IVA o IGIC y AJD en obra nueva; gastos de notaría, registro, gestoría y tasación estimados.",
    "Euríbor a 12 meses: consulta en línea al Banco Central Europeo, con el dato oficial del Banco de España como respaldo y posibilidad de indicarlo a mano.",
    "Doce ofertas de referencia de nueve entidades con su fuente y fecha (Rankia, 01/12/2026), que se pueden corregir con lo que ofrezca su banco, ocultar o ampliar; los cambios se guardan en OneDrive."] },
  { v: "2.2.0", f: "05/12/2026", t: "Archivo compacto en OneDrive y cierre de ejercicio", items: [
    "Compactación automática: cada bimestre (enero–febrero, marzo–abril…) se empaqueta en un único archivo de la carpeta «archivo» 15 días después de terminar, y se retiran sus archivos sueltos de «datos». Las bases de datos (cuentas, conceptos, clasificaciones, suscripciones y activos) se empaquetan en «catalogo.json».",
    "Seguridad de la compactación: el paquete se sube con todo lo que hay para ese periodo, se vuelve a descargar y se comprueba (número de registros y huella), se verifica que no falta nada del paquete anterior y solo entonces se retiran los sueltos, cada uno solo si no ha cambiado desde entonces. Un aviso en OneDrive impide que dos dispositivos compacten a la vez.",
    "Los cambios en periodos ya empaquetados se guardan como archivos sueltos, prevalecen sobre lo archivado y se incorporan al paquete en la siguiente compactación.",
    "Cierre de ejercicio: a partir del 15 de enero, Inicio y Ajustes › Sincronización ofrecen cerrar el año anterior; se anotan los saldos de cada cuenta, lo aportado al bróker y el patrimonio a 31/12 y los paquetes bimestrales se funden en uno anual. No se borra ningún dato: el año sigue visible y comparable.",
    "Nueva tarjeta «Archivo en OneDrive» en Ajustes › Sincronización: paquetes, archivos sueltos, estado de cada periodo y fecha prevista de empaquetado, botón «Compactar ahora».",
    "Un dispositivo nuevo descarga unos pocos paquetes en lugar de cientos de archivos.",
    "Las compactaciones quedan registradas en el Diario y en su informe PDF."] },
  { v: "2.1.1", f: "05/12/2026", t: "Sincronización que no se queda colgada", items: [
    "Cada petición a OneDrive y al inicio de sesión de Microsoft tiene un tiempo máximo (30 s, con un reintento); si no responde, la sincronización termina con un error que indica la operación, en lugar de quedarse «Sincronizando…» indefinidamente.",
    "Ajustes › Sincronización muestra en directo el paso en curso (localizar la carpeta, subir n de m, consultar cambios, descargar) y conserva el último error con el paso en que se produjo.",
    "Descarga mucho más rápida en un dispositivo nuevo: los archivos se bajan de ocho en ocho por su enlace directo de OneDrive (antes, uno a uno a través de Graph) y las subidas van de cuatro en cuatro.",
    "El avance se guarda cada 50 archivos: si la sincronización se interrumpe (cerrar la pestaña, perder la conexión), continúa donde se quedó en lugar de empezar de cero.",
    "La sincronización solo se da por colgada si pasa 2 minutos sin ningún avance, no por durar mucho.",
    "Nuevo botón «Restablecer conexión», que vuelve a localizar la carpeta de OneDrive y la recorre entera sin tocar los datos.",
    "El nombre de la cuenta de Microsoft se completa consultando el perfil cuando el inicio de sesión no lo facilita.",
    "Nuevo pie de página azul en todas las pantallas con el usuario conectado y el estado de su sesión y de la sincronización, la fecha y la hora en tiempo real y la versión de la aplicación.",
    "La pantalla de bienvenida distingue entre «comprobando su OneDrive», «OneDrive sin datos» y «no se ha podido leer OneDrive»."] },
  { v: "2.1.0", f: "05/12/2026", t: "Gráficos interactivos, diario del sistema e informes PDF", items: [
    "Todos los gráficos se dibujan al ancho real de la pantalla (antes se deformaban) y muestran el detalle al pasar el ratón o tocar: valores de cada serie, porcentajes y resaltado en los quesitos.",
    "Registro contable: filtros por tipo, transacción, cuenta, concepto, categoría, mes y rango de fechas; vistas en lista o agrupadas por días, meses, cuenta, concepto, categoría o transacción, con subtotales y bloques plegables; saldo de la cuenta tras cada movimiento.",
    "Bancos: resumen y saldos mensuales agrupables por tipo de cuenta, estado o entidad, con buscador y opción de ocultar las cuentas de baja.",
    "Nueva página Ajustes › Sincronización: cuenta de Microsoft vinculada, estado y último error de OneDrive, carpeta y archivos, libro de Excel de base con su historial de importaciones y dispositivos que usan la aplicación.",
    "Nueva pestaña Diario: sesiones (móvil u ordenador, duración activa), sincronizaciones y errores de OneDrive, importaciones y errores del Excel y actividad detallada (altas, cambios con valor anterior y nuevo, anulaciones).",
    "Varios usuarios: si en un mismo navegador entra otra cuenta de Microsoft, se borran los datos locales de la anterior; al cerrar sesión se borran los datos del dispositivo (siguen en OneDrive).",
    "Informes en PDF: diario del sistema (accesos, sincronizaciones, Excel, actividad o todo) e informe económico anual desde Inicio con portada, comentarios automáticos, tablas, gráficos, quesitos y el registro contable completo por mes y día."] },
  { v: "2.0.0", f: "05/12/2026", t: "La aplicación replica el libro completo", items: [
    "Nueva sección «Base de datos» con Cuentas, Conceptos, Clasificaciones, Suscripciones y Activos, todo editable desde la web. Los cambios de nombre se propagan solos a todos los movimientos.",
    "Cuentas: alta, suspensión y baja con fechas; capital inicial, entradas, salidas, saldo, peso, avisos y el histórico completo de actividad con saldo acumulado.",
    "Conceptos: todos los campos del libro (transacción, sentido, categoría, naturaleza, tipo de operación, grupo contable, periodicidad, estado, descripción, bloque 50/30/20 y presupuesto manual) con usos, importe acumulado, último uso, validación y gasto del año base. Justificación del presupuesto automática.",
    "Clasificaciones: transacciones con su efecto en la cuenta y en el patrimonio; categorías, naturalezas, tipos de operación, grupos y periodicidades con acumulado del año, ajuste % u objetivo € de presupuesto y desviación.",
    "Suscripciones: tipo de pago, cuantía, estado, cuenta de cargo y concepto vinculado; historial de precios y de cargos reales; al anotar el concepto vinculado se rellenan solos el importe y la cuenta.",
    "Inicio rehecho: resumen general (12 indicadores), resumen del mes, tabla mes a mes, gráficos de ingresos, gastos, ahorro y patrimonio, quesitos por categoría y 50/30/20, saldos por cuenta y top 8 de conceptos.",
    "Nuevas pestañas: Análisis (general con «Ver por», bancos y patrimonio), Presupuesto del año siguiente e Indicadores (37 KPI con índice de salud financiera).",
    "Registro contable en formato tabla en el ordenador, con transacción, categoría, control de incidencias y buscador.",
    "Importación desde el Excel con selector de archivo: bases de datos e histórico, sin duplicar si se repite.",
    "Menú lateral por secciones y submenús; en el móvil, barra inferior y menú «Más».",
    "Historial de versiones (esta página)."] },
  { v: "1.0.1", f: "05/12/2026", t: "Corrección de la conexión con OneDrive", items: [
    "Microsoft dejó de aceptar la creación de carpetas en la carpeta de la aplicación: la carpeta «datos» se crea ahora subiendo un archivo dentro.",
    "Alternativa automática si OneDrive rechaza la consulta de cambios (delta): se revisa la carpeta completa.",
    "Los errores indican la operación exacta que ha fallado."] },
  { v: "1.0.0", f: "05/12/2026", t: "Primera versión de la aplicación", items: [
    "Aplicación web instalable (móvil y ordenador) sin bibliotecas externas.",
    "Inicio de sesión con cuenta personal de Microsoft y sincronización con la carpeta de la aplicación en OneDrive (un archivo por anotación).",
    "Funcionamiento sin conexión con cola de envío.",
    "Anotación de movimientos, traspasos, compras y ventas y valoraciones del bróker con la ganancia al momento.",
    "Lectura de cuentas, conceptos y activos desde el Excel e importación del histórico."] },
];
export const EXCEL_VERSIONS = [
  { v: "v11", f: "03/12/2026", t: "Inversiones: lo aportado frente a lo que vale", items: ["Tabla de valoraciones (total de la cuenta y, opcionalmente, por activo).", "Operaciones solo en euros; coste de ventas parciales proporcional.", "Ganancia = valor − aportado en Inversiones, Bancos, Patrimonio, Portada e Indicadores."] },
  { v: "v10", f: "03/12/2026", t: "Cuentas de corretaje", items: ["Tipo de cuenta «Corretaje» y pestaña Inversiones con activos, operaciones y precios.", "Coste FIFO, rentabilidad Dietz modificada y bloque E de indicadores."] },
  { v: "v9", f: "—", t: "Portada", items: ["Pestaña de resumen general con tarjetas, tabla mensual, gráficos y quesitos."] },
  { v: "v8", f: "—", t: "Corrección de fórmulas", items: ["Se corrigió el filtro de la tabla de conceptos que hacía que Excel borrara fórmulas (fondos totales, saldos y columna Transacción)."] },
  { v: "v7", f: "—", t: "Indicadores", items: ["Pestaña de KPI con referencias de mercado, regla 50/30/20 por concepto e índice de salud financiera."] },
  { v: "v1–v6", f: "—", t: "Construcción del libro", items: ["Cuentas, conceptos y clasificaciones conectados; registro contable de 2.000 filas; Bancos, Análisis y Patrimonio con selectores.", "Traspasos en dos filas, suscripciones con estados y presupuesto del año siguiente por concepto con ajustes por clasificación. Sin macros."] },
];
