// Historial de versiones (aplicación y libro de Excel).
export const APP_VERSIONS = [
  { v: "2.21.1", f: "08/12/2026", t: "Registro contable: patrimonio total", items: [
    "La columna de saldo del registro contable pasa a mostrar el patrimonio total tras cada anotación (todas las cuentas, con el valor de las inversiones), en lugar del saldo de la cuenta. El saldo de la cuenta se sigue viendo al pasar el cursor.",
  ] },
  { v: "2.21.0", f: "08/12/2026", t: "Vista mensual, fijos y variables, modo discreto y modo oscuro", items: [
    "Nueva Vista mensual: resumen del mes (gastos, ingresos, ahorro y comparación con el mes anterior), composición fija / variable, ingresos y tabla de gastos con búsqueda y filtros.",
    "Fijo o variable en cada movimiento: por defecto según la periodicidad del concepto, con posibilidad de marcarlo a mano. Nuevo filtro en el registro y nueva dimensión «Fijo / variable» en el Análisis general.",
    "Suma de las partidas visibles (total y media mensual) en los gráficos de evolución del Análisis general y de Bancos.",
    "Modo discreto: el ojo de la cabecera difumina importes, gráficos y los dibujos del menú.",
    "Modo oscuro: automático según el sistema o fijado en Ajustes › General › Apariencia.",
    "Continuidad en segundo plano: si el sistema cierra la aplicación, al volver en menos de 30 minutos se recupera la pantalla, la posición y la anotación que se estaba escribiendo.",
    "Tipografía: se deja de distribuir EHU Sans; se usa Gill Sans Std si está instalada y, si no, Arial. Nuevo apartado «Derechos y licencias» en Más información.",
  ] },
  { v: "2.20.0", f: "07/12/2026", t: "Se retira Google Drive", items: [
    "La aplicación vuelve a funcionar solo con OneDrive (cuenta de Microsoft). Quien use Gmail puede crear gratis una cuenta de Microsoft con su misma dirección de Gmail; la pantalla de bienvenida y el manual lo explican con un enlace directo.",
    "Política de privacidad, condiciones del servicio, manual y ajustes actualizados en consecuencia.",
  ] },
  { v: "2.19.0", f: "07/12/2026", t: "Bienvenida animada", items: [
    "Al abrir la aplicación aparece una bienvenida sobre fondo gris: se construyen las tres barras (la última en naranja), aparece el logotipo, se desplaza a un lado mientras se escribe «Centro Financiero» letra a letra con un indicador de carga, y termina con un zoom sobre el logotipo que da paso al menú.",
    "Dura unos 3 segundos mientras la aplicación carga por detrás; se salta con un toque o una tecla; no se repite al recargar ni al volver del inicio de sesión, y sin animaciones si el sistema pide reducir el movimiento.",
  ] },
  { v: "2.18.0", f: "07/12/2026", t: "Plan de ahorro: último mes y referencia de todas las cuentas", items: [
    "En «3 · Gastos» cada partida muestra la media mensual y el último mes completo de la cuenta de gastos, y también la media mensual y el último mes sumando todas las cuentas.",
    "«Base del objetivo» permite rellenar los objetivos con cualquiera de esas cuatro referencias y aplicarles un recorte en porcentaje; la columna usada como base se resalta.",
  ] },
  { v: "2.17.0", f: "06/12/2026", t: "Bancos: actividad de cada cuenta por categoría o concepto", items: [
    "«Actividad por cuenta» permite elegir una cuenta concreta o todas, ver gastos, ingresos o toda la actividad (entradas en positivo y salidas en negativo), en importes netos o brutos, y desglosar por cuenta, por categoría o por concepto agrupado en su categoría con subtotales.",
    "Tabla mes a mes con total, media mensual y peso; los movimientos internos se marcan; gráfico mensual de las partidas principales y detalle de movimientos al pulsar una fila.",
  ] },
  { v: "2.16.0", f: "06/12/2026", t: "Bancos: gastos e ingresos por cuenta", items: [
    "Análisis › Bancos tiene un apartado nuevo, «Gastos e ingresos por cuenta»: tabla mes a mes de cada cuenta, con total, media mensual y peso, que se puede ver en gastos o en ingresos y en importes netos (solo lo que es gasto o ingreso, sin traspasos entre cuentas ni compras y ventas de inversión) o brutos (todo lo que sale o entra).",
    "Indicadores de netos, brutos y movimientos internos (la diferencia), gráfico de brutos frente a netos por cuenta y detalle de movimientos al pulsar una cuenta. Respeta el año y la agrupación elegidos arriba.",
  ] },
  { v: "2.15.0", f: "06/12/2026", t: "Plan de ahorro rehecho: repartos, gastos y simulación", items: [
    "Repartos mensuales desde la cuenta principal (detectados o añadidos a mano): traspasos a cada cuenta y gastos fijos, con lo programado frente a lo real y las transferencias de apoyo. Aviso cuando a la cuenta de gastos se le pasa más de lo programado.",
    "Gastos medios de la cuenta de gastos por concepto o categoría (media mensual y total del año), con un objetivo editable por partida y recorte en porcentaje para todas.",
    "Simulación a 2, 6 o 12 meses del patrimonio como ahora y con los recortes, del saldo de la cuenta de gastos y de lo que se queda en la principal. Se recalcula al instante.",
  ] },
  { v: "2.14.0", f: "06/12/2026", t: "Información en la cabecera, privacidad y condiciones", items: [
    "El pie de página vuelve a ser una franja fija con el usuario y su estado, la fecha y hora y la versión.",
    "«ⓘ Más información» pasa a la cabecera, bajo el nombre de la aplicación. Abre «Sobre la herramienta», «Manual», «Política de privacidad» y «Condiciones del servicio».",
    "Política de privacidad ampliada (conservación, derechos RGPD y reclamación ante la AEPD, menores y seguridad) y condiciones del servicio ampliadas (propiedad intelectual, ley aplicable y contacto). La página de inicio describe la aplicación y enlaza ambas, como exige Google para publicar el inicio de sesión.",
  ] },
  { v: "2.13.1", f: "06/12/2026", t: "Política de privacidad y condiciones del servicio", items: [
    "Nuevas páginas públicas «Política de privacidad» (privacidad.html) y «Condiciones del servicio» (condiciones.html), enlazadas desde «Sobre la herramienta». Son necesarias para publicar el inicio de sesión con Google para cualquier usuario.",
  ] },
  { v: "2.13.0", f: "06/12/2026", t: "Google Drive como alternativa a OneDrive", items: [
    "Al empezar se puede elegir dónde guardar los datos: OneDrive (cuenta de Microsoft) o Google Drive (cuenta de Google). Con Google, los datos van a la carpeta privada de la aplicación en Drive (permiso «drive.appdata»: la aplicación no puede ver ningún otro archivo).",
    "Sincronización, archivo por paquetes, compactación, cierre de ejercicio y adjuntos funcionan igual con los dos proveedores.",
    "Con Google, el acceso dura una hora (Google no permite renovarlo solo en una web sin servidor ni claves secretas): la cabecera muestra «Renovar acceso» y basta un clic; lo anotado mientras tanto se envía al renovar. El envío de informes por correo solo está disponible con Microsoft.",
  ] },
  { v: "2.12.0", f: "06/12/2026", t: "Más información y manual de uso", items: [
    "Pie de página al final de cada página: usuario y estado, fecha y hora y versión, uno debajo de otro y alineados a la izquierda, una línea separadora y el acceso «Más información sobre la herramienta».",
    "Nueva sección «Más información», con su propia barra superior y sin menú lateral: «Sobre la herramienta» (concepto, motivo, funcionamiento, fuentes de datos y autoría: autor, fecha de la última actualización del repositorio y versión en vigor) y «Manual» (guía completa en 20 capítulos con índice, descargable en PDF). «Volver a la aplicación» regresa al menú principal.",
  ] },
  { v: "2.11.0", f: "06/12/2026", t: "Nueva identidad visual", items: [
    "Colores corporativos: naranja #FF6A13 (acciones y destacados, siempre con texto negro), rojo #D92D20 (avisos, errores y valores negativos), verde pino #003C32 (identidad, títulos y navegación), gris humo #D9DDE1 (fondos), blanco y negro. Gráficos, quesitos, informes PDF, menú principal y avisos adaptados.",
    "Tipografía: Gill Sans Std si está instalada en el equipo; si no, EHU Sans (incluida en la aplicación) y, como último recurso, Arial. Jerarquía de la guía: títulos en Extra Bold y Bold, texto en Regular, notas aclaratorias en cursiva y textos complementarios en Light.",
    "Botones: principal naranja con texto negro (más claro al pasar el ratón, más oscuro al pulsar, contorno verde pino con el teclado), secundario con contorno verde pino, eliminar en rojo; esquinas de 6 px, altura mínima de 44 px y transiciones de 220 ms.",
    "Cabecera verde pino, pie de página naranja con texto negro e icono nuevo de la aplicación.",
  ] },
  { v: "2.10.0", f: "06/12/2026", t: "Tendencia del patrimonio, Plan de ahorro y hipotecas completas", items: [
    "Indicadores: «Tendencia del patrimonio a 12 meses». Recta de tendencia de los últimos 12 cierres de mes, previsión a 12 meses con rango probable del 80 %, previsión según el ahorro medio, e índice de crecimiento anual comparado con el IPC (sube, se estabiliza o baja), con tabla de interpretación y lo que haría falta ahorrar para superar el IPC.",
    "Nueva pantalla «Plan de ahorro»: calcula cada fin de mes cuánto transferir de la cuenta de la nómina a la de gastos diarios (consumo real de los últimos meses + un margen que baja cada mes que alcanza, descontando lo que sobra), con evolución, previsión de los próximos cierres y un reto opcional de reducción del consumo.",
    "Gestiones Hipotecarias: provincia en lugar de comunidad (los impuestos se deducen solos; el supuesto fiscal y las bonificaciones pasan a «Opciones avanzadas»), gastos netos editables, recomendación de cuota fija o variable con el coste total a euríbor −1, actual y +1, aporte necesario con lo que sobra o falta, desglose detallado de la compra y evolución del patrimonio año a año hasta pagar la hipoteca. Si ningún banco es viable, se muestran la hipoteca, la cuota y el endeudamiento de la oferta más cercana y lo que falla.",
  ] },
  { v: "2.9.0", f: "05/12/2026", t: "Gráficos: ocultar y mostrar partidas con un clic", items: [
    "En todos los quesitos y gráficos de barras y líneas, al pulsar una partida, un concepto o una serie de la leyenda se oculta y el gráfico se recalcula sin ella (los porcentajes del quesito pasan a calcularse sobre lo visible y la escala del gráfico se ajusta). Volviendo a pulsarla se muestra de nuevo; «Mostrar todo» recupera el gráfico completo.",
    "Lo ocultado se mantiene al cambiar filtros o al actualizarse los datos durante la sesión, y se restablece al cerrar la aplicación. Los informes en PDF y por correo muestran siempre todas las partidas.",
  ] },
  { v: "2.8.0", f: "05/12/2026", t: "Registro contable: ventanas emergentes y borrado múltiple", items: [
    "Las anotaciones se crean y se editan en una ventana emergente con el fondo difuminado, sin salir de la pantalla en la que se está (Registro contable, Inversión, Análisis, Base de datos, Menú). El botón «+ Anotar» del Registro contable abre la ventana con sus cuatro pestañas; «Anotar» deja de estar en el menú lateral (en el móvil, el botón «Anotar» de la barra inferior abre la misma ventana).",
    "Selección múltiple en el Registro contable: «Seleccionar» muestra casillas en cada fila y en cada grupo (un mes, un día, una cuenta…), más «Seleccionar los que se ven»; «Eliminar seleccionados» los elimina de una vez. Al eliminar una fila de un traspaso se elimina también la otra.",
    "Corregido: «Plegar todo» (y la búsqueda y el orden de la tabla) se perdían cuando llegaban datos de otro dispositivo y la vista se volvía a dibujar. Ahora se conservan, igual que la posición de desplazamiento.",
    "Los datos que llegan de otro dispositivo ya no vuelven a dibujar la pantalla mientras hay una ventana emergente abierta o un formulario a medias (se aplican al cerrarla); los cálculos del formulario usan siempre los datos vigentes.",
    "La pantalla ya no se vuelve a dibujar con cada cambio de tamaño de la ventana, solo al pasar de vista de tabla a lista.",
    "Si se instala una versión nueva mientras se está usando la aplicación, aparece un aviso «Actualizar ahora» en lugar de recargar la página por sorpresa.",
    "Los traspasos solo se emparejan entre movimientos (antes la comprobación podía mirar también otras fichas con un campo «grupo»)."] },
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
