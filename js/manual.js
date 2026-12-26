// Contenido de «Más información»: «Sobre la herramienta» (incluye la autoría) y el manual de uso.
// El mismo HTML se muestra en pantalla y se usa para el PDF descargable (report.js · openPrint).
export const AUTOR = { nombre: "X.C.I." };

export const SOBRE = `
<h2>Qué es</h2>
<p>El <b>Centro Financiero</b> es una herramienta personal para llevar al día las finanzas de un hogar: cuentas bancarias, ingresos, gastos, traspasos, inversiones, presupuesto, ahorro y planificación hipotecaria. Nace del libro de Excel «Centro de Control Financiero» y conserva sus fórmulas y su forma de trabajar, pero lo convierte en una aplicación web que funciona igual en el ordenador y en el móvil, con o sin conexión.</p>
<h2>Por qué</h2>
<p>Un libro de Excel es muy potente para analizar, pero incómodo para anotar un gasto desde el móvil en el momento en que se produce, y difícil de mantener sincronizado entre varios dispositivos. El objetivo de la herramienta es que anotar sea inmediato y que el análisis esté siempre al día, sin depender de terceros: los datos son del usuario y se guardan en su propio OneDrive, no en un servidor ajeno.</p>
<p>Se ha diseñado con tres principios:</p>
<ul>
<li><b>Privacidad</b>: no hay servidor ni base de datos común. Cada usuario guarda sus datos en una carpeta privada de su propio OneDrive, a la que solo se accede iniciando sesión con su cuenta de Microsoft.</li>
<li><b>Rigor</b>: los cálculos reproducen las fórmulas del libro de Excel; los índices externos (euríbor, IRPH, IPC) se consultan en las fuentes oficiales (Banco de España, Banco Central Europeo, INE), y cada estimación indica sus supuestos y su fuente.</li>
<li><b>Disponibilidad</b>: la aplicación se instala en el dispositivo y trabaja sin conexión; los cambios se envían a la nube en cuanto vuelve la conexión.</li>
</ul>
<h2>Cómo funciona</h2>
<ol>
<li><b>Anotar</b>: cada movimiento (gasto, ingreso, traspaso, compra o venta de inversión, precio) se registra con su fecha, cuenta, concepto e importe, y puede llevar adjuntos (tiques, facturas, fotos).</li>
<li><b>Clasificar</b>: cada concepto pertenece a una transacción (ingreso, gasto, traspaso…), una categoría, una naturaleza económica y un tipo de operación; de ahí salen todos los análisis.</li>
<li><b>Calcular</b>: el motor de cálculo obtiene saldos, patrimonio, presupuesto, indicadores, tendencias e inversiones directamente de las anotaciones, sin hojas intermedias.</li>
<li><b>Sincronizar</b>: cada dispositivo guarda una copia local y la sincroniza con OneDrive. Los datos de ejercicios pasados se agrupan en archivos de archivo para que la sincronización sea rápida.</li>
<li><b>Informar</b>: los informes se generan en PDF o se envían al correo del propio usuario.</li>
</ol>
<h2>Fuentes de datos externas</h2>
<ul>
<li>Euríbor a un año e IRPH del conjunto de entidades: Banco de España (respaldo: Banco Central Europeo).</li>
<li>IPC general y por provincias: Instituto Nacional de Estadística (INE).</li>
<li>Ofertas hipotecarias de referencia: publicaciones de las entidades recopiladas por comparadores (con fecha y fuente en cada oferta, y editables).</li>
<li>Impuestos de compra de vivienda: normativa de cada comunidad autónoma, con las fuentes citadas en la propia sección.</li>
</ul>
<p class="nota">Las estimaciones (previsiones, hipotecas, plan de ahorro) son orientativas y no constituyen asesoramiento financiero.</p>
<h2>Privacidad y condiciones</h2>
<p><a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a> · <a href="condiciones.html" target="_blank" rel="noopener">Condiciones del servicio</a></p>`;

// Autoría, última actualización del repositorio y versión en vigor (la del historial que coincide con la instalada)
// «Derechos y licencias»: qué se puede y qué no se puede hacer con la aplicación, su código y su contenido.
export const DERECHOS = `
<h2>Derechos de autor de la aplicación</h2>
<p>El código, el diseño, los textos y el manual del Centro Financiero son obra de su autor (${AUTOR.nombre}). Los derechos de autor nacen por el solo hecho de la creación, sin registro ni aviso, y los programas de ordenador se protegen como obras literarias (texto refundido de la Ley de Propiedad Intelectual, artículos 1, 10 y 95 a 104).</p>
<p>El repositorio del código es público en GitHub, pero <b>no se publica con ninguna licencia de uso</b>. Sin licencia se aplica la regla general: el autor conserva todos los derechos y nadie puede reproducir, distribuir, modificar ni crear obras derivadas del código sin su permiso expreso.</p>
<h3>Qué está permitido</h3>
<ul>
<li>Usar la aplicación publicada, en las condiciones descritas en las <a href="#/info/condiciones">Condiciones del servicio</a>.</li>
<li>Consultar el código en GitHub y, dentro de GitHub, verlo y bifurcarlo («fork»), que es lo que las condiciones de uso de GitHub permiten a sus usuarios en los repositorios públicos.</li>
<li>Inspirarse en sus ideas y funciones: las ideas y principios en los que se basa un programa no están protegidos por los derechos de autor (artículo 96.4 de la Ley de Propiedad Intelectual); lo protegido es la forma concreta en que están escritos.</li>
</ul>
<h3>Qué no está permitido sin autorización</h3>
<ul>
<li>Copiar el código, en todo o en parte, a otro programa o publicación.</li>
<li>Publicar o distribuir una versión propia o modificada de la aplicación.</li>
<li>Reproducir sus textos, su manual o su diseño visual concreto.</li>
</ul>
<p>Para pedir un permiso, abra una consulta en el <a href="https://github.com/aplicacion-integral/centro-financiero/issues" target="_blank" rel="noopener">repositorio de GitHub</a>.</p>
<h2>Contenido de terceros</h2>
<ul>
<li><b>Librerías</b>: para leer los extractos en PDF se incluye pdf.js (pdfjs-dist 6.5.438), de Mozilla y colaboradores, con licencia Apache-2.0 (<a href="js/vendor/pdfjs/LICENSE.txt" target="_blank" rel="noopener">texto de la licencia</a>); se ejecuta en su dispositivo y solo al elegir un PDF. El resto del código, incluido el lector de libros de Excel y los gráficos, es propio.</li>
<li><b>Tipografía</b>: la aplicación no distribuye ninguna fuente. Usa Gill Sans Std solo si ya está instalada en el dispositivo (con la licencia de quien la instaló); si no, Arial o la letra sin remates del sistema.</li>
<li><b>Marcas</b>: Microsoft, OneDrive y GitHub son marcas de sus titulares; se nombran solo para describir los servicios con los que funciona la aplicación, sin relación de patrocinio.</li>
<li><b>Datos públicos</b>: euríbor, IRPH e IPC proceden del Banco de España, el Banco Central Europeo y el Instituto Nacional de Estadística, que se citan como fuente. Su reutilización se rige por las condiciones de cada institución.</li>
</ul>
<h2>Sus datos</h2>
<p>Los datos que usted anota (movimientos, cuentas, adjuntos, ajustes) son suyos. Se guardan en su dispositivo y en su propio OneDrive; el autor no tiene acceso a ellos ni adquiere ningún derecho sobre ellos. Puede exportarlos o borrarlos cuando quiera (véase la <a href="#/info/privacidad">Política de privacidad</a>).</p>
<h2>Elaboración</h2>
<p>Parte del código se ha escrito con ayuda de herramientas de inteligencia artificial, siguiendo las especificaciones, decisiones de diseño y revisión del autor.</p>
<p class="nota">Este apartado resume las reglas generales aplicables y no es asesoramiento jurídico.</p>
`;

export const autoria = (v, actualizado) => `
<h2>Autoría</h2>
<ul class="aut">
<li><b>Herramienta realizada y editada por:</b> ${AUTOR.nombre}</li>
<li><b>Última actualización:</b> <span class="f-act">${actualizado || "consultando…"}</span></li>
${v ? `<li><b>Versión en vigor:</b> ${v.v} · ${v.t} · ${v.items.join(" ")}</li>` : ""}
</ul>`;

// ------------------------------------------------------------------ manual
export const MANUAL = [
  { id: "conceptos", t: "1. Conceptos básicos", html: `
<p>Toda la herramienta se apoya en unas pocas piezas. Conviene conocerlas antes de empezar.</p>
<h3>Cuentas</h3>
<p>Cada lugar donde hay dinero: cuentas corrientes, cuentas remuneradas, de ahorro, efectivo, tarjetas o monederos y cuentas de corretaje (brókeres). Cada cuenta tiene un <b>tipo</b>, una <b>entidad</b>, un <b>capital inicial</b> (el saldo con el que empieza a registrarse) y un <b>estado</b> (Activa, Suspendida o Baja). El saldo de una cuenta es su capital inicial más todas sus entradas menos todas sus salidas; en las cuentas de corretaje es el efectivo más el valor de sus inversiones.</p>
<h3>Conceptos</h3>
<p>Cada movimiento se anota con un concepto («Nómina», «Supermercado», «Luz»…). El concepto determina cómo se clasifica:</p>
<ul>
<li><b>Transacción</b>: Ingreso, Gasto, Traspaso u otras. Decide si el movimiento suma o resta en la cuenta y si cuenta como ingreso o gasto del patrimonio.</li>
<li><b>Categoría</b>, <b>naturaleza económica</b>, <b>tipo de operación</b>, <b>grupo</b> y <b>periodicidad</b>: sirven para agrupar en los análisis y en el presupuesto.</li>
<li><b>Bloque 50/30/20</b>: Necesidad o Deseo, para la regla 50/30/20.</li>
</ul>
<h3>Traspasos</h3>
<p>Mover dinero entre dos cuentas propias no es ni ingreso ni gasto: el patrimonio no cambia. Por eso los traspasos se anotan como dos filas enlazadas (salida de una cuenta y entrada en otra) y quedan fuera de los totales de ingresos y gastos.</p>
<h3>Patrimonio</h3>
<p>La suma de los saldos de todas las cuentas en un momento dado, incluido el valor de las inversiones.</p>
<h3>Ejercicio</h3>
<p>Un año natural. Al terminar el año se puede «cerrar el ejercicio»: se anotan los saldos a 31 de diciembre y los datos de ese año se agrupan en un archivo anual, sin perder ningún detalle.</p>` },

  { id: "inicio-uso", t: "2. Primeros pasos", html: `
<h3>Empezar</h3>
<p>La primera vez se muestra la pantalla de bienvenida con estas opciones:</p>
<ul>
<li><b>Conectar con OneDrive</b>: inicia sesión con su cuenta personal de Microsoft y guarda los datos en OneDrive.</li>
<li>Si ya usa la aplicación en otro dispositivo, conecte con la misma cuenta y se descargarán sus datos.</li>
<li><b>¿Solo tiene Gmail?</b> Cree gratis una cuenta de Microsoft con su misma dirección de Gmail (en <a href="https://signup.live.com/" target="_blank" rel="noopener">signup.live.com</a> o en «Crear una» de la pantalla de inicio de sesión). La cuenta incluye OneDrive gratuito, suficiente para los datos de la aplicación.</li>
<li><b>Importar mi libro de Excel…</b>: carga cuentas, conceptos, clasificaciones, suscripciones, activos y (si se marca la casilla) el histórico de movimientos del libro «Centro de Control Financiero».</li>
<li><b>Empezar desde cero</b>: crea unas bases de datos mínimas para empezar a anotar.</li>
<li><b>Probar con datos de ejemplo</b>: modo demostración con datos ficticios que no se guardan en OneDrive.</li>
</ul>
<h3>Bienvenida</h3>
<p>Al abrir la aplicación aparece durante unos segundos una bienvenida animada con el logotipo mientras se cargan los datos. Se puede saltar con un toque o pulsando cualquier tecla, y no se repite al recargar la página.</p>
<h3>Instalar como aplicación</h3>
<p>Desde el navegador se puede instalar en el escritorio o en la pantalla de inicio del móvil (en Chrome o Edge: «Instalar aplicación»; en Safari para iPhone: Compartir › «Añadir a pantalla de inicio»). Instalada, se abre en su propia ventana y funciona sin conexión.</p>
<h3>Varios dispositivos</h3>
<p>Inicie sesión con la misma cuenta de Microsoft en cada dispositivo. Todos comparten los mismos datos a través de OneDrive. En Ajustes › General puede dar un nombre a cada dispositivo («Móvil», «Portátil»…) para saber desde dónde se hizo cada anotación.</p>
<h3>Actualizaciones</h3>
<p>Cuando se publica una versión nueva, la aplicación la descarga sola. Si está trabajando en ese momento, aparece el aviso «Actualizar ahora»; si acaba de abrirla, se actualiza directamente. La versión instalada se ve en el pie de página y el detalle de cada versión en Ajustes › Ayuda › Historial de versiones.</p>` },

  { id: "navegacion", t: "3. Navegación", html: `
<p>Desde la versión 2.27 la aplicación se organiza en <b>seis entradas</b>, cada una con sus <b>pestañas</b> (como mucho dos niveles: entrada › pestaña). Cada pantalla tiene un solo nombre, el mismo en la barra lateral, en la barra inferior, en el menú principal, en el título y en el buscador.</p>
<ul>
<li><b>Inicio</b> («¿Cómo voy?»): Resumen y Avisos.</li>
<li><b>Movimientos</b> («¿Qué ha pasado con mi dinero?»): Registro, Mis bancos (cada cuenta con todos sus movimientos), Mes e Importar (extractos y sus reglas).</li>
<li><b>Análisis</b> («¿Por qué está así?»): Categorías, Cuentas, Patrimonio y Salud financiera.</li>
<li><b>Planificar</b> («¿Qué viene y qué quiero conseguir?»): Próximos pagos (previsión de saldo, recibos y pagos periódicos y Mis suscripciones), Presupuesto, Ahorro y metas, Vivienda (gestiones hipotecarias), Préstamos (cuánto puede pedir, simulador y ofertas) y Subida salarial (simulación de la subida del sueldo con el IPC de su provincia).</li>
<li><b>Inversión</b> («¿Cómo va mi cartera? ¿Qué declaro?»): Cartera, Activos y Renta.</li>
<li><b>Ajustes</b> («Configurar y mantener»): General, Mis cuentas, Conceptos, Clasificaciones, Sincronización y diario, y Ayuda (manual, más información e historial de versiones).</li>
</ul>
<ul>
<li><b>Menú principal</b>: la portada de la aplicación y el mapa de las seis entradas, con un panel por entrada (cada uno con su dibujo animado) y sus pestañas como filas. Arriba, una <b>zona fija</b> que no se mueve al desplazar (solo pasan los paneles por debajo) con la búsqueda global, la opción de ordenar alfabéticamente, «＋ Nueva anotación» y dos tarjetas: <b>«Este mes»</b> (ingresos, gastos y no procesables del mes en curso en un anillo, con el ahorro neto; cuenta el mes entero, también lo anotado con fecha futura dentro del mes, igual que Movimientos › Mes, a la que lleva al pulsarla) y el <b>patrimonio</b> con su evolución. El logotipo de la cabecera lleva siempre al menú principal. En Ajustes › General › Pantalla de inicio se elige si la aplicación se abre en el menú o en el resumen (Inicio).</li>
<li><b>Barra lateral</b> (ordenador): «＋ Nueva anotación» y las seis entradas; bajo la entrada en la que se está aparecen sus pestañas.</li>
<li><b>Barra inferior</b> (móvil): Inicio, Movimientos, <b>＋ Anotar</b>, Análisis y «Más». «Más» abre una hoja corta con el Menú principal, Planificar, Inversión, Ajustes y Ayuda.</li>
<li><b>Deslizar para actualizar</b> (aplicación instalada en el móvil): con la pantalla arriba del todo, arrastre hacia abajo hasta que el indicador circular gire y suelte. Se sincroniza con OneDrive (si hay sesión y conexión) y se vuelve a mostrar la misma pantalla; si hay una versión nueva de la aplicación, se carga. No se activa en los carriles de pestañas, las tablas que se desplazan de lado, los campos de texto ni con una ventana abierta. En el navegador sigue el gesto propio del navegador, y siempre queda «Sincronizar ahora» (indicador de la cabecera).</li>
<li><b>＋ Anotar</b>: desde cualquier pantalla se abre la ventana de nueva anotación (barra lateral en el ordenador, barra inferior en el móvil y «Nueva anotación» en el menú principal).</li>
<li><b>Direcciones antiguas</b>: los enlaces guardados de versiones anteriores (por ejemplo, #/mes, #/diario o #/datos/cuentas) siguen funcionando y llevan a su sitio nuevo.</li>
<li><b>Cabecera</b>: a la derecha, la <b>campana</b> de avisos (con el número de avisos importantes; abre Inicio › Avisos), el <b>ojo</b> (modo discreto) y el estado de la sincronización. Pulsando el estado se sincroniza manualmente.</li>
<li><b>Modo discreto</b>: el ojo de la cabecera difumina los importes, los gráficos y las gráficas con datos del menú principal (evolución del patrimonio y anillo del mes), para poder usar la aplicación en público o enseñarla sin mostrar cifras. Se vuelve a pulsar para verlos. Se recuerda en cada dispositivo.</li>
<li><b>Tema claro u oscuro</b>: por defecto sigue el modo del móvil o del ordenador; se puede fijar en Ajustes › General › Apariencia.</li>
<li><b>Segundo plano</b>: si cambia a otra aplicación, Centro Financiero sigue abierto mientras el sistema lo mantenga en memoria. Si el móvil o el navegador lo cierran para ahorrar memoria o batería (algo que ninguna aplicación web puede impedir), al volver en menos de 30 minutos se abre en la misma pantalla y posición, sin la animación de bienvenida, y una anotación que se estaba escribiendo reaparece con lo escrito.</li>
<li><b>Pie de página</b>: usuario conectado y estado de la sesión, fecha y hora y versión.</li>
<li><b>«ⓘ Más información»</b> (bajo el nombre de la aplicación, en la cabecera, y en Ajustes › Ayuda): sobre la herramienta, este manual, la política de privacidad, las condiciones del servicio y los derechos y licencias.</li>
</ul>` },

  { id: "anotar", t: "4. Anotar movimientos", html: `
<p>Las anotaciones se crean y editan en una ventana emergente, sin salir de la pantalla en la que se está. Se abre con «＋ Nueva anotación» (barra lateral y Menú principal), el botón «＋ Anotar» de la barra inferior del móvil, «+ Anotar» de Movimientos › Registro y Mes o los botones de Inversión › Cartera. La ventana tiene cuatro pestañas:</p>
<h3>Movimiento</h3>
<p>Gasto, ingreso u otra transacción en una cuenta: fecha, hora, cuenta, concepto, importe (siempre positivo; el signo lo decide el concepto) y notas.</p>
<p><b>Fijo o variable</b>: cada movimiento cuenta como fijo o variable. Por defecto («Según concepto») se deduce de la periodicidad del concepto: «Recurrente fijo» es fijo y el resto (recurrente variable, ocasional, extraordinario) es variable. Se puede marcar «Fijo» o «Variable» en un movimiento concreto para corregirlo. En las listas aparece como <b>F</b> o <b>V</b> (en cursiva cuando se ha deducido del concepto).</p>
<p><b>Coma decimal</b>: la tecla decimal del teclado numérico escribe una coma en los campos de importes, como en Excel (también al buscar un importe). El punto del teclado principal no cambia.</p>
<h3>Traspaso</h3>
<p>Dinero que pasa de una cuenta propia a otra: cuenta de origen, cuenta de destino e importe. Se anotan dos filas enlazadas con los conceptos de traspaso definidos en Ajustes › General › Traspasos entre cuentas. Al editar o eliminar una de ellas se actualiza también la otra.</p>
<h3>Compra / venta</h3>
<p>Operaciones con activos en una cuenta de corretaje: compra, venta parcial, venta total o dividendo. Se indican el activo (o se crea uno nuevo con «＋ Nuevo activo…»), los títulos, el precio por título, el importe (se calcula solo como títulos × precio) y las comisiones. La aplicación muestra el efectivo disponible del bróker y no permite comprar por encima de él ni vender más títulos de los que se tienen.</p>
<h3>Precio / valoración</h3>
<p>Registra lo que vale un activo en una fecha y hora (para seguir su evolución) o el valor total de una cuenta de corretaje («Valor total de la cuenta»).</p>
<ul>
<li><b>Activos llevados por títulos</b> (sus compras se anotaron con el número de títulos): se indica el <b>precio por título</b> y el valor es títulos × precio.</li>
<li><b>Activos llevados por importe</b> (compras anotadas solo en euros, como suele hacerse con las criptomonedas, o importadas del libro de Excel): se indica el <b>«Valor de la posición (€)»</b>, lo que vale ahora todo lo que tiene de ese activo. La vista previa lo resume, por ejemplo «Bitcoin vale 50,00 € · pierde 50,00 € (−50 %)».</li>
</ul>
<p>Desde esa fecha cambian el valor del bróker y el patrimonio en toda la aplicación; antes de ella, no. En «Compra / venta», los títulos son opcionales en los activos llevados por importe.</p>
<h3>Adjuntos</h3>
<p>Cualquier anotación puede llevar archivos adjuntos (tiques, facturas, contratos), hasta 25 MB cada uno. En el móvil aparece además «📷 Hacer foto», que abre la cámara. Las fotos se reducen automáticamente para ocupar menos. Los adjuntos se guardan en OneDrive junto a los datos.</p>
<h3>Ejercicios cerrados</h3>
<p>Se puede anotar o corregir en un año ya cerrado; la aplicación lo avisa para que tenga en cuenta que los saldos de cierre de ese año cambiarán.</p>` },

  { id: "registro", t: "5. Movimientos › Registro", html: `
<p>Lista de todas las anotaciones con sus filtros (antes «Registro contable»).</p>
<h3>Filtros y vistas</h3>
<ul>
<li><b>Tipo</b>: todo, solo movimientos, operaciones de inversión o valoraciones.</li>
<li><b>Fijo / variable, transacción, cuenta, concepto, categoría, mes</b> y rango de fechas (<b>Desde</b> / <b>Hasta</b>). «Quitar filtros» los borra todos.</li>
<li><b>Ver</b>: lista completa, por días, por meses, por cuenta, por concepto, por categoría o por transacción. En las vistas agrupadas, cada grupo muestra sus totales y se puede plegar o desplegar; «Plegar todo» se mantiene aunque la pantalla se actualice.</li>
</ul>
<h3>Editar</h3>
<p>La columna <b>Patrimonio</b> muestra el patrimonio total (todas las cuentas, incluido el valor de las inversiones) justo después de cada anotación; las anotaciones del mismo instante, como las dos filas de un traspaso, muestran el valor tras ambas. Al pasar el cursor por el importe se ve además el saldo de la cuenta de esa anotación.</p>
<p>Pulsando una fila se abre la anotación en la ventana emergente. «Guardar cambios» la actualiza; «Eliminar» la anula (deja de contar en los saldos). El clip 📎 indica cuántos adjuntos tiene.</p>
<h3>Eliminar varias a la vez</h3>
<ol>
<li>Pulse «☐ Seleccionar»: aparece una casilla en cada fila y en la cabecera de cada grupo.</li>
<li>Marque filas sueltas, un grupo entero (un mes, un día, una cuenta…) o «Seleccionar los N que se ven» (respeta los filtros).</li>
<li>Pulse «Eliminar seleccionados» y confirme. Si se marca una fila de un traspaso, se elimina también su pareja.</li>
</ol>` },

  { id: "bancos", t: "5 bis. Movimientos › Mis bancos", html: `
<p>La lista de sus cuentas, con su saldo y los movimientos pendientes de revisar. Las de una misma entidad van juntas; las de baja, aparte. Al pulsar una se abre con <b>todos</b> sus movimientos (también traspasos, operaciones de bróker y ajustes), del más reciente al más antiguo, y el saldo de la cuenta tras cada uno.</p>
<ul>
<li><b>Buscar, mes y «Solo pendientes de revisar»</b> acotan la lista; el saldo de cada fila no cambia, porque cuenta todos los movimientos de la cuenta.</li>
<li><b>«＋ Anotar en…»</b> abre la ventana de siempre con la cuenta fija: lo que anote queda en esa cuenta. En un traspaso, esa cuenta es siempre un lado: elija si el dinero sale de ella o entra, y la otra cuenta. «Compra / venta» y «Precio / valoración» solo aparecen en las cuentas de corretaje.</li>
<li><b>Editar</b>: pulse un movimiento. La cuenta también es fija; para cambiarlo de cuenta, ábralo desde Movimientos › Registro.</li>
<li><b>«Importar extracto de…»</b> importa en esa cuenta sin preguntar de cuál es. Antes de anotar nada compara el archivo con todas sus cuentas: si no encaja con la elegida, o parece de otra (sus movimientos ya están en ella, su saldo encadena o trae su número), le dice cuál y por qué, y usted elige «Importar en» la otra, importarlo aquí de todos modos o «Cancelar». Si insiste, se importa pero no se recuerda nada de ese archivo. Los duplicados, el resumen y «Deshacer» funcionan como en Importar. Si tiene activado «Revisar antes de importar», se abre la revisión con la cuenta ya puesta.</li>
<li><b>Cuentas de corretaje</b>: el saldo es el valor de la cuenta (efectivo más inversiones). Una compra cambia efectivo por el activo, así que el valor solo baja por la comisión.</li>
<li><b>Movimientos con fecha futura</b>: salen en la lista, pero no cuentan en el saldo actual; se muestra aparte el saldo con ellos.</li>
</ul>
<p>Es la misma información que el Registro, no una copia. Para comparar años y meses, use Análisis › Cuentas. «Nueva anotación» sigue dejando elegir la cuenta.</p>` },

  { id: "importar", t: "6. Movimientos › Importar", html: `
<p>Movimientos › Importar (o «Importar extracto» en el Registro) carga los movimientos que descarga de la banca en línea, en lugar de anotarlos uno a uno.</p>
<h3>Importación automática (desde la 2.31.0)</h3>
<p>Elija o suelte uno o varios extractos (hasta 20 a la vez): CSV, PDF, Excel (.xlsx), tabla web (.xls/.html) o Norma 43. La aplicación hace el resto; solo le pregunta si no puede saber de qué cuenta es el extracto:</p>
<ul>
<li><b>Detecta la cuenta</b> solo si hay una prueba y nada la contradice. Son pruebas: el IBAN o el número de cuenta, si ya lo conoce; que el saldo encadene con otro extracto de esa cuenta, si además usted la eligió para ese formato o el archivo la nombra; o que coincidan los movimientos de los días comunes. Contradicen, por muchas coincidencias que haya: otro número de cuenta, un saldo que no encadena con el extracto anterior o el siguiente, o no listar lo mismo que otro extracto de esa cuenta en los días comunes. Las comisiones y recibos que se repiten no son prueba. Si solo la reconoce por su nombre en el archivo o por ser su única cuenta, la marca como «cuenta deducida» y no aprende nada de ella. <b>En caso de duda, no anota nada</b>: le pregunta «¿De qué cuenta es este extracto?», usted toca la cuenta y lo recuerda para las próximas veces. En el resumen puede elegir «Importar en otra cuenta», que cambia el lote de cuenta y la recuerda. Las asociaciones se ven, se cambian y se quitan en «Opciones avanzadas: cuentas reconocidas»; el número de cuenta no se guarda, ni entero ni en parte: solo una comprobación corta, y únicamente en este dispositivo. No va a OneDrive ni a la copia de seguridad, así que en otro dispositivo se le pregunta una vez. Si esa comprobación apunta a una cuenta y lo anotado o el nombre del archivo a otra, se le pregunta. Un IBAN con cifras ocultas (****) no se reconoce. Los números de cuenta que aparezcan en el nombre del archivo o en la descripción de un movimiento se sustituyen por «[cuenta]», igual que los de tarjeta y los que el banco enmascara (****1234). Lo mismo se hace con cualquier título o nota que usted escriba, con un aviso. Si hay números guardados de antes, Inicio lo indica con el botón «Ocultar números de cuenta»; hasta entonces, los informes y el diario los muestran ya ocultos</li>
<li><b>Respeta el saldo inicial</b>: si la cuenta ya tiene movimientos o un saldo inicial, los movimientos anteriores a su fecha de alta no se anotan, porque ya están incluidos en ese saldo; se cuentan aparte en el resumen. Si la cuenta está sin estrenar (saldo inicial 0 y nada anotado), se importa todo y el alta y el saldo inicial se ponen según el extracto; si después importa otro más antiguo, los dos retroceden mientras usted no los haya cambiado, así que el orden de los archivos no importa. «Deshacer» los devuelve a como estaban si no los ha cambiado después</li>
<li><b>Clasifica</b> cada movimiento con sus reglas; si no hay regla, con lo que usted anotó antes (mismo comercio o contraparte, la misma transferencia o recibo periódico con el mismo importe); si tampoco, con un diccionario de comercios incluido en la aplicación (supermercados, bares, farmacias, transporte, suscripciones, cajero, bizum…), solo cuando usted tiene un concepto activo que encaja sin duda por su nombre: estos llevan la nota «Clasificado por el comercio» y no cuentan como decisiones suyas para el historial; y si no hay una coincidencia fiable, con el concepto «Pendiente de revisar (gasto)» o «Pendiente de revisar (ingreso)», que crea si no existe. Un ingreso de un comercio (una devolución) queda pendiente. Al cambiar el concepto de un pendiente, el mismo concepto se aplica a los demás pendientes con la misma descripción exacta, con un aviso para deshacerlo; en los bizum y cajeros, solo a los del mismo importe</li>
<li><b>Descarta los duplicados</b> con un criterio conservador: lo ya importado, aunque después haya cambiado su título o el nombre de la cuenta; lo que ya trajo otro extracto cuyas fechas se solapan con este (si los dos traen saldo, primero por el importe y el saldo tras cada movimiento; y siempre, por la fecha, el importe y la descripción, tantas veces como se repita, aunque el banco haya cambiado el orden del día; con otra fecha cercana, solo si se ve que uno de los dos formatos la da corrida); y lo anotado a mano (misma cuenta, importe exacto, fecha a ±1 día en transferencias, recibos, nóminas y bizum, o a ±3 días en tarjeta y demás, y la descripción parecida; o la misma fecha, si una de las dos descripciones no dice nada concreto). Dos extractos seguidos que no se solapan no tienen duplicados entre sí: el mismo café a finales de un mes y a principios del siguiente se anota todas las veces. Dos comercios distintos con el mismo importe y día no son un duplicado: el movimiento se añade y se señala como «posible duplicado». Cada anotación cuenta una vez. Las repeticiones idénticas dentro del mismo extracto se conservan, porque el banco las lista por separado y son reales. Lo que usted anotó a mano queda ligado al movimiento del banco que lo confirma, y ya no puede confundirse con otro. De cada movimiento importado se conserva el texto original del banco aunque usted cambie el título: no se muestra, pero va en OneDrive y en la copia de seguridad. Si borra a mano un movimiento importado y repite el extracto, vuelve a entrar.</li>
<li><b>Comprueba el saldo</b>: si el extracto trae saldos (columna de saldo, o saldos inicial y final de la Norma 43), compara lo que cambia el saldo en el tramo del extracto con lo que cambia en la aplicación. Si el saldo final del banco solo coincide con el de la aplicación al volver a incluir un movimiento descartado por parecido, lo incluye. Si el tramo no cuadra, lo indica en el resumen y en Inicio › Avisos. Si el saldo final de la cuenta no es el del banco, muestra la diferencia; nunca crea un ajuste por su cuenta.</li>
<li><b>Empareja los traspasos</b> entre sus cuentas cuando están las dos mitades: dos transferencias con el mismo importe y signo contrario, a ±3 días, sin clasificar todavía como gasto o ingreso y sin otra candidata posible. Una nómina, una compra, un recibo o un bizum nunca se convierten en traspaso. Si solo ha llegado una mitad («Transferencia a Cuenta B»), queda «Pendiente de revisar» con la nota «Posible traspaso a Cuenta B» y se empareja sola al importar el extracto de la otra cuenta. La otra mitad solo se crea sin ese extracto si hay una prueba clara: el IBAN de destino es de una cuenta suya reconocida, una regla suya la clasifica como traspaso y nombra la cuenta, o ya hubo un traspaso emparejado con la misma descripción entre esas dos cuentas. Las transferencias que no dicen a dónde van quedan pendientes hasta que llega el extracto de la otra cuenta o usted crea una regla de importe: que otra del mismo importe fuera antes a una cuenta no basta, porque el destino puede cambiar; como mucho verá una sugerencia en la nota, y al clasificar una se le ofrece aplicarlo a las iguales</li>
<li><b>Guarda cada archivo como un lote</b>: al terminar verá el resumen (añadidos, duplicados descartados con su motivo, pendientes de revisar con un enlace al Registro, traspasos emparejados, si el saldo cuadra y la cuenta usada). «Deshacer esta importación», en el resumen o en el «Historial de importaciones», quita lo que entró con ese lote, devuelve a su estado lo que se modificó (salvo lo que usted cambiara después, que se respeta) y olvida lo que se aprendió con él. Solo toca lo que entró con ella, y la cuenta queda como si no se hubiera importado, también con «Importar en otra cuenta». No quita los movimientos que consta que también traía otra importación de la misma cuenta: pasan a esa otra, y se indica. Si de la otra importación no consta qué traía (por ejemplo, porque es antigua), los quita y le dice qué archivo volver a importar. Si la otra mitad de un traspaso la confirma el extracto de su cuenta, queda pendiente de revisar. Si la aplicación puso el saldo inicial, lo ajusta para que el saldo siga siendo el del banco; si no puede hacerlo bien, lo explica y no cambia nada. Funciona también tras recargar o en otro dispositivo, porque cada movimiento lleva su lote. Importar dos veces el mismo extracto no añade nada.</li>
</ul>
<h3>Transferencias por importe</h3>
<p>Al pie de la pantalla puede indicar a dónde va una transferencia por su importe exacto: cuenta de origen, importe y destino, que es otra de sus cuentas (se anotan las dos mitades del traspaso) o un concepto (para una cuenta que no tiene registrada: solo la salida). La lista empieza vacía. También se crea con un toque desde la lista de transferencias pendientes o al abrir una de ellas: «Siempre que sean X € → destino».</p>
<ul><li>El día del mes no importa. Solo cuenta para transferencias que salen de esa cuenta; nunca para un cajero, un bizum, un recibo o una compra del mismo importe.</li>
<li>Solo hay una regla por cuenta de origen e importe: al crear otra, la aplicación avisa y la sustituye.</li>
<li>Se aplica desde la fecha que indica la regla: por defecto, el día siguiente a la última transferencia de ese importe anotada hacia otro destino o, si no hay ninguna, 31 días antes de crearla. Lo anterior queda pendiente, salvo que marque «Aplicar también a movimientos anteriores». Lo ya clasificado no se cambia.</li>
<li>El extracto de la otra cuenta manda sobre la regla. Si llega después, su mitad sale como duplicada y no se repite. «Deshacer» la importación quita también lo que creó la regla.</li></ul>
<p><b>PDF</b>: sirve el que descarga del banco si tiene texto y las columnas de fecha, concepto, importe y saldo. La aplicación comprueba que cada saldo sale del anterior; si no, no importa nada. No se leen los escaneados ni los protegidos con contraseña. El mismo extracto en CSV y en PDF no se duplica.</p>
<p>Límites por archivo: 30 MB (15 MB y 300 páginas en PDF), 20.000 movimientos y 20 cuentas (Norma 43); en Excel, 20 hojas y 400.000 celdas. Si se superan, el archivo no se importa y se indica el motivo.</p>
<p>Si prefiere revisar cada importación, marque <b>«Revisar antes de importar»</b> (opción avanzada): vuelve el procedimiento paso a paso de antes.</p>
<h3>Revisar antes de importar (opción avanzada)</h3>
<ol>
<li><b>Cuenta y archivo</b>: elija la cuenta de la aplicación y el archivo. Se admiten <b>Norma 43</b> (Cuaderno 43 de la AEB, el formato estándar de la banca española y el más fiable), <b>Excel .xlsx</b>, <b>CSV</b> y los «.xls» que en realidad son tablas web. Los Excel antiguos (.xls binarios) no se pueden leer: ábralos y guárdelos como .xlsx.</li>
<li><b>Columnas</b> (Excel y CSV): la aplicación busca la fila de títulos y reconoce fecha, descripción, importe (o cargo y abono) y saldo. Revise la vista previa y corrija lo que haga falta; las columnas se recuerdan para la próxima vez en esa cuenta.</li>
<li><b>Revisión</b>: cada movimiento lleva un concepto propuesto por sus reglas («regla») o por lo que anotó antes con un texto parecido («historial»). Al elegir un concepto, se aplica a los demás movimientos con las mismas palabras clave y puede marcar «Recordar» para crear una regla. Los movimientos que ya estaban anotados en la cuenta (mismo importe y fecha a ±3 días) o que ya se importaron antes aparecen desmarcados.</li>
<li><b>Cuadre</b>: si el extracto trae saldos (columna de saldo o saldo inicial de la Norma 43), la aplicación compara el saldo del banco con el de la cuenta tras importar e indica si cuadran o la diferencia.</li>
</ol>
<p>Las reglas se pueden revisar, corregir o quitar al pie de la misma pantalla, en «Reglas de importación de extractos» (antes estaban en Ajustes › General).</p>` },

  { id: "mes", t: "7. Movimientos › Mes", html: `
<p>Todo un mes en una pantalla (antes «Vista mensual»). Se cambia de mes con las flechas ‹ › o con el desplegable; «Mes actual» vuelve al mes en curso.</p>
<ul>
<li><b>Resumen</b>: gastos, ingresos y ahorro del mes (con su porcentaje sobre los ingresos) y la variación frente al mes anterior. El anillo reparte los ingresos entre gasto y ahorro.</li>
<li><b>Composición del gasto</b>: cuánto es fijo y cuánto variable, en euros y en porcentaje.</li>
<li><b>Ingresos</b>: lista de los ingresos del mes; pulsando uno se edita.</li>
<li><b>Gastos</b>: tabla con día, F/V, categoría, concepto, descripción, cuenta e importe. Se puede buscar, ordenar por cualquier columna y filtrar por fijos o variables y por categoría; con un filtro activo se muestra el total de la selección y su peso en el gasto del mes.</li>
</ul>
<p class="nota">Solo cuentan los gastos e ingresos reales: los traspasos entre cuentas propias y los ajustes no aparecen.</p>` },

  { id: "resumen", t: "8. Inicio › Resumen", html: `
<p>A la vista: los avisos importantes, los ingresos, gastos, ahorro neto (con la tasa de ahorro) y patrimonio del año elegido, el resumen del mes en curso y dos gráficos (ingresos, gastos y ahorro acumulado; evolución del patrimonio).</p>
<p>En el plegable <b>«Resumen completo del año»</b>: la variación del patrimonio, el índice de salud financiera, las operaciones, el mes y el día de mayor gasto, las cuentas y suscripciones activas, el presupuesto del año siguiente, la tabla mes a mes, los gastos e ingresos por categoría, la regla 50/30/20 sobre los ingresos, los saldos por cuenta y los ocho conceptos con más gasto.</p>
<h3>Informe PDF</h3>
<p>«Informe PDF» genera el informe económico del año (opcionalmente con el registro completo: movimientos, operaciones de inversión y valoraciones, por meses y días, con la columna <b>«Patrimonio total»</b> tras cada anotación y al cierre de cada día, para ver su evolución; las valoraciones llevan fila propia porque cambian el patrimonio sin mover dinero). Se abre en una ventana nueva; para guardarlo, elija «Guardar como PDF» en el destino de impresión. «✉ Enviar a mi correo» lo envía como archivo adjunto al correo de la cuenta de Microsoft con la que se ha iniciado sesión (la primera vez Microsoft pedirá permiso para enviar correo en su nombre).</p>
<h3>Cierre del ejercicio</h3>
<p>A partir de enero aparece la opción «Cerrar el ejercicio» del año anterior: anota los saldos a 31 de diciembre y agrupa los datos del año en un archivo anual en OneDrive. No se borra nada: el año sigue visible y comparable.</p>` },

  { id: "analisis", t: "9. Análisis", html: `
<h3>Categorías</h3>
<p>(Antes «Análisis general».) Reparto y evolución mensual de los importes según la transacción elegida (gastos, ingresos, todas…), agrupados por categoría, concepto, naturaleza, fijo / variable u otra clasificación, para un año o un mes. Incluye quesito, gráfico mensual y tabla detallada.</p>
<h3>Cuentas</h3>
<p>(Antes «Bancos».) Resumen por cuenta (entradas y salidas brutas, incluidos los traspasos), evolución de los saldos y saldo a fin de cada mes. Pulsando una cuenta se ve su detalle mensual.</p>
<p><b>Actividad por cuenta</b>: toda la actividad financiera mes a mes, de una cuenta concreta o de todas. Se elige ver <b>gastos</b>, <b>ingresos</b> o <b>toda la actividad</b> (entradas en positivo y salidas en negativo); importes <b>netos</b> (solo lo que es gasto o ingreso para el patrimonio, sin traspasos entre cuentas ni compras y ventas de inversión) o <b>brutos</b> (todo lo que entra o sale, marcando los movimientos internos); y desglosar por <b>cuenta</b>, <b>categoría</b> o <b>concepto</b> (agrupado en su categoría con subtotales). La tabla muestra cada mes, el total, la media mensual y el peso; pulsando una fila se ven sus movimientos.</p>
<h3>Patrimonio</h3>
<p>Evolución del patrimonio por meses y por años, composición por tipo de cuenta y explicación de la variación (ahorro del periodo frente a cambios de valor).</p>
<p><b>Patrimonio descontando la inflación</b>: el patrimonio de cada fin de mes de los últimos 36 meses expresado en euros del último mes con IPC publicado (patrimonio × IPC de referencia ÷ IPC de ese mes), junto al nominal. Muestra la variación nominal y la real de los últimos 12 meses y cuánto habría que añadir al patrimonio de hace un año para conservar su poder de compra. El índice mensual es el de la <b>provincia elegida</b> en Análisis › Salud financiera (Nacional si no se elige): se consulta automáticamente al INE (IPC base 2025, índice general; tabla 76141, provincias y nacional, con la serie continua desde enero de 2002) y se guarda en el dispositivo. Mientras no se haya podido consultar se usa la serie nacional descargada antes o una estimación con el IPC anual de Salud financiera, y se indica.</p>` },

  { id: "inversion", t: "10. Inversión › Cartera", html: `
<p>Seguimiento de las cuentas de corretaje, por bróker o en conjunto, con filtros de <b>Bróker</b>, <b>Año</b> y <b>Reparto por</b> (activo, tipo de activo o bróker).</p>
<ul>
<li><b>Indicadores</b>: lo que vale ahora, lo aportado por usted, el efectivo disponible, la ganancia latente, la ganancia realizada más dividendos y la ganancia o pérdida total.</li>
<li><b>Gráficos</b>: movimientos entre el bróker y sus cuentas (entradas y salidas por mes), ganancias y pérdidas por variación de precios, valor frente a lo aportado y reparto del valor.</li>
<li><b>Posiciones</b>: títulos, precio medio, último precio, valor, resultado latente y realizado de cada activo. Pulsando un activo se ve su historial de precios y operaciones.</li>
<li><b>Mes a mes</b> y <b>Movimientos del bróker</b>: detalle de cada mes y de cada operación.</li>
</ul>
<p class="nota">Si el «efectivo sin invertir» sale negativo, normalmente falta el capital inicial de la cuenta de corretaje o algún traspaso hacia ella.</p>` },

  { id: "presupuesto", t: "11. Planificar › Presupuesto", html: `
<p>Calcula el presupuesto del año siguiente a partir del gasto real de un <b>año base</b>: el gasto de cada concepto se anualiza según su periodicidad, se le aplica un <b>margen «por si acaso»</b> y, si se desea, un ajuste en porcentaje o un objetivo en euros por categoría, naturaleza, tipo de operación, grupo o periodicidad. Cada concepto puede llevar además un presupuesto fijado a mano.</p>
<p>Se puede ver por cualquiera de esas clasificaciones, ordenar los conceptos e indicar los ingresos previstos para comparar. La tabla explica de dónde sale cada importe.</p>` },

  { id: "plan", t: "12. Planificar › Ahorro y metas: plan de ahorro", html: `
<p>Ayuda a reducir poco a poco lo que se pasa cada mes desde la cuenta donde se cobra la nómina a la cuenta ordinaria de los gastos generales, recortando esos gastos, y muestra al instante qué pasaría con el patrimonio.</p>
<h3>Paso 1 · Cuentas</h3>
<p>Se elige la <b>cuenta principal</b> (la aplicación propone la que más ingresos recibe) y la <b>cuenta de gastos</b> (propone la cuenta ordinaria que más transferencias recibe de ella), cómo desglosar los gastos (por concepto o por categoría) y el plazo de la simulación (2, 6 o 12 meses). Se analizan los últimos 12 meses completos; cada «mes» va del día 6 al día 5 del siguiente, para que una transferencia de fin de mes hecha los primeros días cuente en el mes que cierra.</p>
<h3>Paso 2 · Repartos mensuales</h3>
<p>Lista lo que sale cada mes de la cuenta principal: los traspasos a cada cuenta (remuneradas, inversión, cuenta de gastos…) y los gastos fijos que se pagan desde ella. Para cada uno muestra el importe <b>programado</b> (el que se repite, ±2 %, en al menos la mitad de los meses; se puede corregir escribiendo otro), el <b>real medio</b> (todo lo transferido ÷ número de meses) y las <b>transferencias de apoyo</b> (lo transferido de más). Si a la cuenta de gastos se le pasa de media más de lo programado, aparece un aviso con el detalle de los apoyos. Se pueden añadir repartos a mano.</p>
<h3>Paso 3 · Gastos de la cuenta de gastos</h3>
<p>Media mensual, último mes completo y total del periodo de cada concepto o categoría pagado desde esa cuenta (y, como referencia, la media mensual y el último mes de esa partida sumando todas las cuentas), y una fila con los demás movimientos netos (traspasos a otras cuentas, devoluciones, bizums recibidos…), de modo que el total coincide con el consumo real de la cuenta. En «Objetivo mensual» se escribe lo que se quiere gastar en cada partida, o se elige una «Base del objetivo» (media o último mes, de esta cuenta o de todas) y se le aplica un recorte en porcentaje a todas a la vez.</p>
<h3>Paso 4 · Simulación</h3>
<ul>
<li>Se indica la nueva transferencia mensual (por ejemplo, 250 € en lugar de 200 €); «Ajustar a los gastos objetivo» la iguala a la suma de los objetivos.</li>
<li>El patrimonio parte del de hoy y suma cada mes el ahorro medio (ingresos − gastos de los últimos 12 meses, sin traspasos ni revalorización de inversiones). Con los recortes, el ahorro aumenta lo que bajan los gastos.</li>
<li>Pasar menos dinero entre cuentas propias no cambia por sí solo el patrimonio: lo que lo hace crecer es gastar menos. Si la transferencia es menor que los gastos objetivo, la aplicación avisa de cuánto pierde cada mes la cuenta de gastos y cuántos meses aguantaría su saldo antes de necesitar apoyos.</li>
<li>Todo se recalcula al instante mientras se escribe; «Guardar escenario» conserva los objetivos y la transferencia.</li>
</ul>` },

  { id: "metas", t: "13. Planificar › Ahorro y metas: metas", html: `
<p>Objetivos con importe y, si quiere, fecha (vacaciones, coche, entrada de una vivienda…). Lo ahorrado sale del <b>saldo de las cuentas vinculadas</b> o de un <b>importe que usted actualiza</b> con «Anotar aportación».</p>
<ul><li><b>Aportación necesaria</b> = lo que falta ÷ meses hasta la fecha.</li><li><b>Ritmo</b> (con cuentas) = variación media mensual del saldo de esas cuentas en los últimos 6 meses; incluye todo lo que entra y sale de ellas.</li>
<li><b>En plazo</b> si el ritmo alcanza la aportación necesaria; <b>en riesgo</b> si no; la <b>llegada estimada</b> supone que el ritmo se mantiene.</li></ul>
<p class="nota">Si una cuenta se vincula a varias metas, su saldo cuenta entero en cada una; la aplicación lo advierte.</p>` },

  { id: "prevision", t: "14. Planificar › Próximos pagos", html: `
<p>Reúne en una sola pestaña, por este orden, la previsión de saldo, los recibos y pagos periódicos detectados y sus suscripciones dadas de alta (antes «Previsión de saldo», «Pagos periódicos» y Base de datos › Suscripciones).</p>
<h3>Previsión de saldo</h3>
<p>Saldo previsto de cada cuenta a 30, 60 y 90 días, con su mínimo y la fecha en que se alcanza. Parte del saldo de hoy y suma, en su fecha: lo ya anotado con fecha futura, los próximos cargos de las suscripciones activas y los pagos, ingresos y traspasos periódicos detectados. Opcionalmente resta cada día el <b>gasto variable estimado</b> (lo gastado en los últimos 90 días fuera de series y suscripciones, ÷ 90). No se prevén ingresos irregulares. Si alguna cuenta queda en negativo, se avisa.</p>
<h3>Recibos y pagos periódicos</h3>
<p>Series que se repiten en el registro (al menos tres anotaciones con intervalos regulares: semanal, quincenal, mensual, bimestral, trimestral, semestral o anual). Se muestran los <b>pagos de importe fijo sin dar de alta</b> como suscripción (con un botón para darlos de alta o descartarlos) y las <b>subidas de precio</b>: un último importe más de un 1 % por encima de los dos anteriores, iguales entre sí.</p>
<h3>Mis suscripciones</h3>
<p>Servicios periódicos con su cuantía y forma de pago, su coste mensual y anual, el historial de precios y de cargos. «Suspender hoy» o «Dar de baja hoy» las sacan del coste; las dadas de baja hace más de 5 meses se ocultan automáticamente (se pueden volver a mostrar).</p>` },

  { id: "renta", t: "15. Inversión › Renta", html: `
<p>Cifras de un ejercicio agrupadas como las pide el IRPF, para cotejarlas con los datos fiscales y el borrador de la Agencia Tributaria:</p>
<ul><li><b>Intereses</b> (rendimientos del capital mobiliario): suma de los conceptos que usted marque (por defecto, los de ingreso cuyo nombre o categoría habla de intereses, remuneración, rendimiento o cupón), por cuenta.</li>
<li><b>Dividendos</b>: las operaciones de inversión «Dividendo» del año.</li>
<li><b>Ganancias y pérdidas por venta de valores</b> con el criterio <b>FIFO</b> que exige la ley (se consideran vendidos primero los títulos comprados antes): valor de transmisión (venta − comisiones), valor de adquisición (coste de los lotes más antiguos con sus comisiones) y resultado. Una pérdida con <b>recompra</b> del mismo valor en los dos meses anteriores o posteriores se marca como diferida. Si faltan títulos en las operaciones, la venta no se calcula y se indica el motivo.</li>
<li><b>Retenciones</b>: si las anota como gastos, marque sus conceptos para sumarlas.</li></ul>
<p class="nota">No sustituye al borrador ni es asesoramiento fiscal: lo que vale es lo que comunican bancos y brókeres. La aplicación no distingue los traspasos entre fondos (que no tributan) ni registra retenciones en origen de los dividendos; el plazo de recompra es de un año si el valor no cotiza en un mercado regulado de la UE.</p>` },

  { id: "avisos", t: "16. Inicio › Avisos", html: `
<p>La campana de la cabecera indica cuántos avisos importantes hay y abre la pestaña Inicio › Avisos, que los lista; en Inicio › Resumen aparecen los principales. Se avisa de: cuentas que pueden quedar en negativo en los próximos 90 días; pagos de los próximos 7 días; gastos de más de 50 € de los últimos 30 días que triplican lo habitual en su concepto; categorías que este mes ya superan en más de un 30 % su media mensual; presupuesto del año superado o en camino de superarse; pagos periódicos sin dar de alta y subidas de precio recientes; metas en riesgo o vencidas.</p>
<p>Los avisos se calculan al abrir la aplicación y tras cada cambio; sin servidor no es posible enviar notificaciones con la aplicación cerrada. «Descartar» oculta un aviso 30 días en ese dispositivo.</p>` },

  { id: "indicadores", t: "17. Análisis › Salud financiera", html: `
<p>(Antes «Indicadores».)</p>
<h3>Cuadro de mando</h3>
<p>Batería de indicadores (ahorro, liquidez, endeudamiento, gasto en vivienda, rentabilidad frente a la inflación, etc.), cada uno con su descripción, su equivalente profesional, su valor, su referencia y su estado: <b>Óptimo</b>, <b>Vigilar</b> o <b>Crítico</b>. El <b>índice de salud financiera</b> resume todos ellos (óptimo = 1, vigilar = 0,5, crítico = 0).</p>
<p>Los valores de referencia se ajustan arriba: edad, provincia e IPC, tipos de depósitos y cuentas a la vista y el tipo de operación que corresponde a la vivienda. «Actualizar IPC en línea (INE)» descarga la variación anual del IPC de la provincia elegida; se actualiza solo si el dato tiene más de 15 días.</p>
<h3>IPC del año del cálculo</h3>
<p>Los indicadores de cada año (también en Inicio y en el informe PDF) usan el IPC de la provincia elegida en el mes que corresponde a ese año: <b>diciembre</b> si el año está cerrado y, en el año en curso, el <b>último mes publicado</b> (se indica, por ejemplo «IPC Burgos, noviembre 2026: +2,4 % · INE (último mes publicado)»). Se consulta automáticamente al INE en segundo plano, sin esperar, y se guarda en el dispositivo; sin conexión se usa el último dato guardado o el IPC escrito a mano.</p>
<h3>IPC de su provincia</h3>
<p>La tarjeta «IPC de su provincia» muestra, para la provincia, el año y el mes que elija (por defecto, diciembre o el último publicado), el índice (base 2025 = 100) y las variaciones mensual, anual y en lo que va de año, consultados automáticamente al INE. Desde la tarjeta se enlaza a Planificar › Subida salarial, que usa ese mismo IPC para simular la subida del sueldo.</p>
<h3>Tendencia del patrimonio a 12 meses</h3>
<ul>
<li><b>Tendencia</b>: recta de mínimos cuadrados sobre el patrimonio al cierre de los últimos 12 meses y el de hoy; la previsión parte del patrimonio de hoy con esa pendiente.</li>
<li><b>Rango probable</b>: intervalo de predicción del 80 %.</li>
<li><b>Según el ahorro medio</b>: patrimonio de hoy más el ahorro medio mensual (ingresos − gastos).</li>
<li><b>Índice de crecimiento</b> = 12 × aumento mensual ÷ patrimonio de hoy. Si es igual o mayor que el IPC, el patrimonio <b>sube</b> en términos reales; entre 0 y el IPC, <b>se estabiliza</b>; por debajo de 0, <b>baja</b>.</li>
</ul>
<p>La fiabilidad se considera baja con menos de 6 meses de datos o un R² inferior a 0,5.</p>` },

  { id: "hipotecas", t: "18. Planificar › Vivienda", html: `
<h3>Dos modos</h3>
<p>Arriba puede elegir entre <b>«¿Qué me puedo permitir?»</b> y <b>«Comprar una vivienda: ¿cuánto necesito ahorrar?»</b>. Los dos usan las mismas fórmulas, las mismas ofertas publicadas y los mismos datos de su situación (ingresos y gastos netos, ahorros disponibles tras el colchón de emergencia, que vacío son 3 meses, cuotas de deudas actuales y endeudamiento máximo), que son también los de Planificar › Préstamos: lo que escriba a mano en una pestaña vale para la otra.</p>
<p><b>¿Qué me puedo permitir?</b> no pide precio. Para cada oferta calcula la cuota máxima admisible (endeudamiento, 35 % por defecto, menos sus otras deudas), el préstamo máximo con su tipo y su plazo (limitado por la edad si la indica y por el % de financiación), la aportación necesaria (parte no financiada + impuestos y gastos de compra de su provincia + comisión de apertura) y la <b>vivienda máxima</b>: el mayor precio cuyo ahorro necesario (con el préstamo que le darían: el menor entre la financiación máxima y lo que permite su cuota) cabe en sus ahorros disponibles. Si el préstamo lo marca su sueldo, el resto del precio lo pone su ahorro: con más ahorro, la vivienda máxima sube (desde la 2.30.1). Muestra un resumen («puede aspirar a una vivienda de hasta…») y una tabla ordenable con «le pueden prestar», «cuota», «vivienda hasta», «necesita aportar», la vivienda máxima si el euríbor sube un punto (variables y mixtas) y qué limita en cada caso: la cuota (sus ingresos), los ahorros para la entrada, el plazo por la edad, el importe mínimo o los ingresos mínimos de la entidad. Pulse una fila para ver el detalle y simular esa compra. Es una estimación: el banco decide con su perfil, la tasación y la CIRBE.</p>
<p><b>Comprar una vivienda: ¿cuánto necesito ahorrar?</b> (desde la 2.30.0; sustituye a «Simular una compra concreta») pide el <b>precio de compra</b>. Tiene dos escenarios (2.30.1): <b>«Lo que le concedería el banco»</b>, que se explica a continuación, y <b>«Operación estándar 80/20»</b>, en el que el banco financia la financiación máxima de la oferta (normalmente el 80 %) aunque la cuota supere su endeudamiento: muestra el desglose (entrada del 20 %, impuestos, notaría, registro, gestoría, tasación, apertura, otros), la cuota, el total pagado, los intereses y el endeudamiento, con un veredicto (hasta el 35 %, lo habitual; del 35 al 40 %, solo algunas entidades; más del 40 %, la mayoría no la aprobaría) y el apartado <b>«Qué haría falta para que el banco la apruebe»</b>: ingresos netos necesarios al 35 % y al 40 %, lo que tendría que aportar un cotitular, la cuota al plazo más largo de la entidad (con su edad), el precio máximo con 80/20 a su sueldo y el <b>aval ICO</b> para la primera vivienda (jóvenes de hasta 35 años o familias con menores; avala hasta el 20 % del préstamo y permite financiar el 100 %; operaciones hasta el 31/12/2027; límites de ingresos, patrimonio y precio que fija el ICO y comprueba la entidad), que quita la entrada pero sube la cuota. En «Su situación» puede indicar los <b>ingresos netos de un cotitular</b>, que se suman a los suyos en Vivienda y en el informe PDF; con un cotitular indicado, «Qué haría falta» muestra por separado sus ingresos, los del cotitular y lo que les falta entre los dos, y la aportación que necesitaría un cotitular se calcula sobre sus propios ingresos. Los ingresos necesarios se redondean al céntimo hacia arriba (con esa cifra, la operación queda dentro del límite). El aval ICO solo aparece para la vivienda habitual. En el escenario del banco, para cada oferta:</p>
<ul>
<li><b>Préstamo</b>: el menor entre la financiación máxima de la entidad (% del precio; la tasación se supone igual al precio) y lo que permite su <b>cuota máxima</b> (endeudamiento × ingresos − otras deudas) al tipo y plazo de la oferta. El plazo es el menor entre el deseado, el máximo de la entidad y el que permite la edad.</li>
<li><b>Ahorro necesario</b>, desglosado: entrada (precio − préstamo), impuestos (ITP, o IVA + AJD, según la provincia y el tipo de vivienda), notaría y registro de la compraventa, gestoría, tasación, comisión de apertura y otros gastos. Los gastos son estimaciones orientativas según el precio (con su fuente) y se pueden cambiar en «Opciones avanzadas». Desde la Ley 5/2019 el banco paga la notaría, el registro y la gestoría del préstamo; la tasación la paga el comprador.</li>
<li><b>Lo que tiene y lo que le falta</b>: ahorro disponible = sus ahorros (escritos a mano o el saldo de sus cuentas) − meses de colchón × gastos al mes (los escritos a mano si los hay), por ejemplo «20.000 € − 3 × 900 € = 17.300 €»; cuota mensual, total pagado al banco (cuotas y apertura, separando los intereses) y endeudamiento.</li>
<li><b>Fecha estimada</b> en la que reuniría lo que falta, con dos ritmos: su ahorro medio real (media del registro) y los ingresos − gastos que haya escrito a mano. «Ya lo tiene» si no falta nada; «No alcanzable con este ritmo» si no ahorra. Supuestos: sin rentabilidad, sin inflación y precio constante.</li>
</ul>
<p>Arriba se resume con la oferta que menos ahorro pide, y se explica por qué el banco presta lo que presta y qué ingresos necesitaría para que le financiara el máximo (en el desglose, la entrada se separa en la mínima y la adicional por el límite de la cuota): por ejemplo, con 2.000 € de ingresos, el 35 % (700 €) de cuota da un préstamo menor que el 80 % del precio, y el resto del precio, más impuestos y gastos, tiene que salir de sus ahorros. Debajo, el desglose completo y la tabla por banco (pulse una fila para ver su desglose). El mismo desglose se incluye en el informe anual en PDF («Vivienda: ahorro necesario») cuando hay un precio guardado.</p>
<h3>Datos</h3>
<ol>
<li><b>Euríbor a 12 meses</b>: valor oficial del Banco de España («Actualizar en línea»; si no responde, Banco Central Europeo) o indicado a mano; se guarda y se usa hasta que lo actualice. Escenarios de ±1 punto e IRPH.</li>
<li><b>La vivienda</b>: provincia, tipo (segunda mano, obra nueva o protegida), uso, precio (en «¿Cuánto necesito ahorrar?»), plazo deseado y financiación pedida; en «Opciones avanzadas», el supuesto fiscal, el tipo de impuesto, las bonificaciones y los gastos de la compraventa.</li>
<li><b>Su situación actual</b> (común con Préstamos): salario neto, gastos, ahorro disponible (saldo de las cuentas elegidas menos el colchón de emergencia, 3 meses si se deja vacío), cuotas de deudas actuales, edad y endeudamiento máximo; todo calculado con su registro o escrito a mano.</li>
</ol>
<p>«Ofertas» permite corregir las ofertas de referencia con las condiciones que le dé su banco, ocultarlas o añadir las suyas.</p>` },

  { id: "prestamos", t: "19. Planificar › Préstamos", html: `
<p>Para saber cuánto puede pedir en un préstamo personal, cuánto pagaría al mes y cuánto le costaría, con sus propios datos.</p>
<h3>1 · Su situación</h3>
<p>Ingresos y gastos netos al mes (media de los últimos meses completos del registro, hasta 12, sin traspasos ni compras o ventas de inversión, como en Vivienda), ahorro mensual, ahorros disponibles (saldo de sus cuentas menos una reserva de meses de gasto) y cuotas de deudas actuales. Las cuotas se detectan en los pagos periódicos cuyo concepto, categoría o título habla de préstamo, hipoteca, crédito o financiación. Cualquier dato escrito a mano sustituye al calculado; vacío vuelve al automático.</p>
<h3>2 · ¿Cuánto puedo pedir?</h3>
<p>No hay un límite legal: la referencia habitual de las entidades es que el total de cuotas de deudas no pase del 35 % de los ingresos netos (como mucho, el 40 %). Cuota máxima = porcentaje × ingresos − cuotas actuales. La <b>cuota prudente</b> tampoco supera su ahorro mensual real, y se compara su ahorro con un colchón de emergencia de 3 a 6 meses de gastos (recomendación general). La tabla da el importe máximo para cada plazo de 1 a 10 años con un TIN de referencia (por defecto, la mediana de las ofertas publicadas).</p>
<h3>3 · Simulador</h3>
<p>Con el importe, el plazo, el TIN, la comisión de apertura (en % o en €) y otros gastos calcula la cuota (sistema francés, cuota constante), la <b>TAE</b> (incluye la comisión de apertura y los gastos, con el método del Banco de España), el total a devolver, los intereses, el coste total, el endeudamiento resultante con un semáforo y lo que le quedaría de ahorro cada mes. Incluye el cuadro de amortización (por años y mes a mes) y la <b>amortización anticipada</b>: compensación máxima del 1 % de lo devuelto (0,5 % si queda un año o menos) y lo que se ahorra en intereses reduciendo el plazo o la cuota.</p>
<h3>4 · Ofertas publicadas</h3>
<p>Préstamos personales publicados por las entidades, con su fuente y fecha, y la cuota y el coste total para el importe y el plazo del simulador. Los tipos son «desde»: los obtienen los perfiles más solventes y el tipo final depende de su perfil. Se marcan las que superan su cuota máxima y las que no admiten ese importe o plazo. Puede añadir las ofertas que le hagan («Añadir una oferta propia»).</p>
<h3>5 · Lo que conviene saber</h3>
<p>TIN y TAE, oferta vinculante (14 días), desistimiento (14 días), amortización anticipada y préstamo responsable (la entidad estudia su solvencia y consulta la CIRBE), con enlaces a las fuentes. Es una estimación, no asesoramiento financiero.</p>` },

  { id: "salario", t: "20. Planificar › Subida salarial (simulación)", html: `
<p>Simula la subida de su sueldo del año siguiente cuando se calcula con un porcentaje del IPC (por defecto, el 100 %; escriba el suyo) y la reparte entre las nóminas y pagas extras que ha cobrado. Es una simulación, no un cálculo de nómina.</p>
<h3>1 · Sus datos</h3>
<ul>
<li><b>Sueldo bruto anual</b> del año base (se guarda en los ajustes; debe ser mayor que 0).</li>
<li><b>Provincia</b> y <b>mes del IPC de referencia</b>: por defecto, la variación anual de <b>diciembre</b> del año base en su provincia, consultada automáticamente al INE (la misma consulta que «IPC de su provincia»). Mientras el INE no publica diciembre se usa el último mes publicado y se avisa: «Provisional: noviembre 2026; se actualizará solo cuando el INE publique diciembre».</li>
<li><b>Porcentaje del IPC</b> que se aplica (100 % por defecto) y, si lo prefiere, el <b>IPC a mano</b> (sin conexión, por ejemplo).</li>
<li><b>IPC negativo</b>: por defecto no hay bajada (la subida es 0 %); marque la casilla si quiere simularla.</li>
<li><b>Retención de IRPF + Seguridad Social</b> (opcional) para estimar el neto desde el bruto, y <b>número de pagas</b> (las detectadas, o 12, 14 o 15).</li>
</ul>
<h3>2 · Resultado</h3>
<p>Subida = porcentaje × IPC (por ejemplo, 90 % × 2 % = 1,8 %). Bruto del año siguiente = bruto × (1 + subida); con 20.000 € y 1,8 %, 20.360 €. Se muestran la diferencia anual y mensual (anual ÷ 12) y el bruto por paga (bruto ÷ número de pagas).</p>
<h3>3 · Reparto por nóminas y pagas extras</h3>
<p>Se toman los movimientos del año base de los conceptos de nómina (los que tienen «Nómina», «Salario», «Sueldo» o «Paga extra» en el nombre o en la categoría; puede marcar o desmarcar cada uno). Una paga es lo cobrado de un concepto en un mes. Si el año aún no está completo, se añaden como <b>previstas</b> las mensualidades que faltan tras la última cobrada y las pagas extras que el año anterior llegaron en un mes que todavía no ha pasado (puede desactivarlo). La tabla muestra, mes a mes, el neto cobrado, el neto estimado del año siguiente (neto × (1 + subida)) y la diferencia, con los totales.</p>
<p><b>Aviso</b>: el neto real dependerá de las tablas de IRPF y de las cotizaciones a la Seguridad Social del año siguiente (y de sus topes); al subir el sueldo la retención puede subir, de modo que el neto puede crecer algo menos que el bruto.</p>
<h3>4 · Presupuesto</h3>
<p>«Usar en el presupuesto» (con confirmación) pone como ingresos previstos del año siguiente las nóminas netas estimadas de la tabla (todas las pagas, también las previstas) más los demás ingresos registrados en el año base (intereses, devoluciones, Hacienda…). Si hace falta, cambia también el año base del presupuesto, y el diálogo lo indica.</p>` },

  { id: "basedatos", t: "21. Mis datos (antes «Base de datos»)", html: `
<p>Las listas que antes estaban en Base de datos se editan ahora junto a lo que las usa: cuentas, conceptos y clasificaciones en Ajustes; las suscripciones en Planificar › Próximos pagos y los activos en Inversión › Activos.</p>
<ul>
<li><b>Cuentas</b> (Ajustes › Mis cuentas): alta, edición, suspensión y baja; detalle con la evolución del saldo y el histórico.</li>
<li><b>Conceptos</b> (Ajustes › Conceptos): nombre, transacción, clasificaciones, bloque 50/30/20, periodicidad, presupuesto manual y estado.</li>
<li><b>Clasificaciones</b> (Ajustes › Clasificaciones): listas de transacciones, categorías, naturalezas, tipos de operación, grupos, periodicidades, tipos de cuenta y tipos de activo. Al renombrar un elemento se actualizan todas las fichas que lo usan.</li>
<li><b>Suscripciones</b> (Planificar › Próximos pagos › Mis suscripciones): servicios periódicos con su cuantía y forma de pago; muestra el coste mensual y anual. «Suspender hoy» o «Dar de baja hoy» las sacan del coste; las dadas de baja hace más de 5 meses se ocultan automáticamente (se pueden volver a mostrar).</li>
<li><b>Activos</b> (Inversión › Activos): valores de inversión (acciones, fondos, ETF, bonos…) con su identificador y la cuenta de corretaje en la que están.</li>
</ul>` },

  { id: "graficos", t: "22. Gráficos", html: `
<ul>
<li>Al pasar el ratón (o tocar) sobre un gráfico se muestran los valores de ese punto.</li>
<li><b>Ocultar partidas</b>: pulsando una partida o una serie en la leyenda se oculta y el gráfico se recalcula sin ella (los porcentajes del quesito pasan a calcularse sobre lo visible). Pulsándola otra vez vuelve a mostrarse; «Mostrar todo» recupera el gráfico completo. Lo ocultado se mantiene durante la sesión y se restablece al cerrar la aplicación.</li>
<li><b>Suma de lo visible</b>: en la evolución mensual de Análisis › Categorías y en la actividad por cuenta de Análisis › Cuentas, una franja encima del gráfico suma las partidas que se ven (total y media mensual). Ocultando o mostrando partidas en la leyenda se obtiene, por ejemplo, cuánto suman al mes «Ropa» y «Calzado» juntas. La media se calcula sobre los meses transcurridos del año (los doce si es un año pasado). Las líneas de «Total» no entran en la suma.</li>
<li><b>Medias mensuales</b>: en toda la aplicación, la «media mensual» de un año es el total dividido entre los meses transcurridos: 12 en un año pasado y, en el año en curso, los días transcurridos (incluido hoy) entre los días del año, por 12 (por ejemplo, 11,3 meses el 9 de diciembre). Así no se cuenta como entero un mes que aún no ha terminado. Las medias de «últimos meses» (Planificar › Vivienda, plan de ahorro, tendencia) usan meses completos y lo indican en pantalla.</li>
<li>En los quesitos, a partir de la octava partida las menores se agrupan en «Resto».</li>
<li>Los informes PDF muestran siempre todas las partidas.</li>
</ul>` },

  { id: "sincro", t: "23. Sincronización y archivo", html: `
<h3>Cómo se guardan los datos</h3>
<p>Cada dispositivo guarda una copia local y la sincroniza con la carpeta de la aplicación en su OneDrive (OneDrive › Aplicaciones). Las anotaciones hechas sin conexión quedan «pendientes» y se envían al recuperarla. El estado se ve en la cabecera y en el pie de página.</p>
<h3>Archivo</h3>
<p>Para que la sincronización sea rápida, los datos se agrupan automáticamente en archivos: cada dos meses ya cerrados, en un paquete bimestral, y al cerrar el ejercicio, en un único archivo anual. La tarjeta «Archivo en OneDrive» (Ajustes › Sincronización y diario) muestra el estado y permite «Compactar ahora».</p>
<h3>Por qué la sesión con Microsoft caduca cada 24 horas</h3>
<p>La aplicación no tiene servidor ni clave secreta: entra en su OneDrive como una «aplicación de una sola página». Para este tipo de aplicaciones, Microsoft limita la renovación automática del acceso a <b>24 horas fijas</b> desde el último inicio de sesión, sin posibilidad de alargarlo (es una norma de Microsoft, no un ajuste de la aplicación). Pasado ese plazo hay que volver a pasar por la página de Microsoft.</p>
<ul>
<li><b>Normalmente no tiene que hacer nada</b>: al abrir la aplicación con la sesión caducada, se intenta una sola vez volver a conectar en silencio. Si su sesión de Microsoft sigue abierta en ese navegador o en el móvil, la aplicación va a Microsoft y vuelve en un momento, sin pedirle nada, y envía lo pendiente.</li>
<li>Si no lo consigue, aparece arriba el aviso <b>«La sesión con Microsoft ha caducado · Volver a conectar»</b> (y la cabecera dice «Volver a entrar»). Al pulsarlo se vuelve a intentar sin pedir nada y, si Microsoft lo necesita, le muestra su pantalla para elegir la cuenta (y, si hace falta, la contraseña).</li>
<li><b>No se pierde nada</b>: mientras tanto puede seguir anotando; los cambios se guardan en el dispositivo y se envían a OneDrive en cuanto vuelve a conectar.</li>
<li>Con la aplicación instalada en el móvil, la vuelta de Microsoft puede abrirse en otra ventana o pestaña: el inicio de sesión se completa igual y, al volver a la aplicación, recoge la sesión nueva y sincroniza.</li>
</ul>
<h3>Problemas de conexión</h3>
<ul>
<li>«Sincronizar ahora» fuerza una sincronización.</li>
<li>«Restablecer conexión» vuelve a leer toda la carpeta de la nube sin perder los datos locales.</li>
<li>«Descargar copia de seguridad (JSON)» (Ajustes › General) guarda una copia completa en el dispositivo.</li>
</ul>` },

  { id: "diario", t: "24. Diario del sistema", html: `
<p>En Ajustes › Sincronización y diario, debajo de la sincronización. Registro de todo lo que ocurre: inicios de sesión, sincronizaciones, importaciones, altas, cambios y bajas, con fecha, hora y dispositivo. Se puede filtrar por tipo de evento, fechas y dispositivo, ver solo los errores, descargar en PDF o enviar al correo.</p>` },

  { id: "ajustes", t: "25. Ajustes", html: `
<ul>
<li><b>General</b>: conexión, apariencia (tema claro, oscuro o automático e importes visibles u ocultos), conceptos de traspaso entre cuentas, pantalla de inicio, nombre del dispositivo, importación desde el libro de Excel y copia de seguridad.</li>
<li><b>Mis cuentas</b>, <b>Conceptos</b> y <b>Clasificaciones</b>: véase «Mis datos».</li>
<li><b>Sincronización y diario</b>: cuenta vinculada, estado de la sincronización, archivo en OneDrive, libro de Excel de base, dispositivos que usan la aplicación, cierre de sesión y, debajo, el diario del sistema.</li>
<li><b>Ayuda</b>: este manual, «Más información» y el historial de versiones de la aplicación y del libro de Excel.</li>
</ul>` },

  { id: "seguridad", t: "26. Seguridad y privacidad", html: `
<ul>
<li>Los datos financieros nunca salen de su dispositivo y de su nube. Con Microsoft, la aplicación solo pide permiso para su propia carpeta de OneDrive (no puede ver el resto de sus archivos), para leer su nombre y, si envía informes por correo, para enviar correo en su nombre.</li>
<li>La aplicación no tiene contraseñas ni claves secretas: el acceso lo protege el inicio de sesión de Microsoft. Active la verificación en dos pasos en su cuenta.</li>
<li>Otra persona que abra la aplicación e inicie sesión trabaja con su propio OneDrive y nunca con el suyo.</li>
<li>«Cerrar sesión en este dispositivo» borra los datos locales de ese dispositivo (también borradores, última pantalla y avisos descartados) y cierra la sesión de Microsoft en el navegador; en la nube siguen intactos.</li>
<li>Los permisos concedidos a la aplicación (incluido el de enviar correo) se pueden retirar en cualquier momento en account.live.com/consent/Manage. Los informes enviados por correo ya no se guardan en Elementos enviados.</li>
<li>Lo que llega de OneDrive o de una copia de seguridad se comprueba antes de usarlo (tipos, fechas, horas e importes); lo que no tiene el formato esperado se descarta y queda anotado en el diario.</li>
<li>El modo discreto (el ojo) solo oculta las cifras a la vista: no es una protección de los datos.</li>
<li>Los datos de este dispositivo no están cifrados por la aplicación: proteja el dispositivo con bloqueo de pantalla y, si es compartido, cierre la sesión al terminar.</li>
</ul>` },

  { id: "problemas", t: "27. Solución de problemas", html: `
<ul>
<li><b>Se queda «Sincronizando…»</b>: compruebe la conexión y pulse el indicador de la cabecera. Si persiste, Ajustes › Sincronización y diario › «Restablecer conexión».</li>
<li><b>«Volver a entrar»</b>: la sesión con Microsoft ha caducado (dura 24 horas por norma de Microsoft, véase «Sincronización y archivo»). Pulse «Volver a conectar» en el aviso o el indicador de la cabecera. Lo anotado mientras tanto no se pierde.</li>
<li><b>No veo los cambios de una versión nueva</b>: cierre y vuelva a abrir la aplicación o pulse «Actualizar ahora» cuando aparezca el aviso.</li>
<li><b>El saldo de una cuenta no coincide con el banco</b>: revise el capital inicial de la cuenta y que todos los traspasos tengan sus dos filas.</li>
<li><b>El euríbor o el IPC no se actualizan en línea</b>: el servicio oficial puede no responder en ese momento; se mantiene el último valor y se puede indicar a mano.</li>
<li><b>No llega el correo</b>: Microsoft solo envía correo desde un buzón de Outlook.com. Una cuenta de Microsoft creada con otra dirección (por ejemplo, de Gmail) no lo tiene: la aplicación avisa antes de enviar y, para activarlo, basta con añadir una dirección @outlook.com a la cuenta en account.live.com/names/manage («Agregar correo electrónico»); el informe sigue llegando a su dirección habitual. Revise también la carpeta de correo no deseado.</li>
</ul>` },

  { id: "glosario", t: "28. Glosario", html: `
<ul>
<li><b>Aporte necesario</b>: dinero propio para comprar una vivienda (entrada + impuestos + gastos).</li>
<li><b>Endeudamiento</b>: cuota de préstamos ÷ ingresos netos mensuales.</li>
<li><b>Euríbor</b>: tipo de interés de referencia de las hipotecas variables en la zona euro.</li>
<li><b>IPC</b>: índice de precios de consumo; su variación anual mide la inflación.</li>
<li><b>IRPH</b>: tipo medio de los préstamos hipotecarios a más de tres años del conjunto de entidades.</li>
<li><b>Patrimonio</b>: suma de los saldos de todas las cuentas, incluido el valor de las inversiones.</li>
<li><b>Tasa de ahorro</b>: (ingresos − gastos) ÷ ingresos.</li>
<li><b>TIN / TAE</b>: tipo de interés nominal / tasa anual equivalente (incluye comisiones y gastos).</li>
<li><b>Traspaso</b>: movimiento de dinero entre dos cuentas propias; no es ingreso ni gasto.</li>
</ul>` },
];
