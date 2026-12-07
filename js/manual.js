// Contenido de «Más información»: «Sobre la herramienta» (incluye la autoría) y el manual de uso.
// El mismo HTML se muestra en pantalla y se usa para el PDF descargable (report.js · openPrint).
export const AUTOR = { nombre: "X.C.I." };

export const SOBRE = `
<h2>Qué es</h2>
<p>El <b>Centro Financiero</b> es una herramienta personal para llevar al día las finanzas de un hogar: cuentas bancarias, ingresos, gastos, traspasos, inversiones, presupuesto, ahorro y planificación hipotecaria. Nace del libro de Excel «Centro de Control Financiero» y conserva sus fórmulas y su forma de trabajar, pero lo convierte en una aplicación web que funciona igual en el ordenador y en el móvil, con o sin conexión.</p>
<h2>Por qué</h2>
<p>Un libro de Excel es muy potente para analizar, pero incómodo para anotar un gasto desde el móvil en el momento en que se produce, y difícil de mantener sincronizado entre varios dispositivos. El objetivo de la herramienta es que anotar sea inmediato y que el análisis esté siempre al día, sin depender de terceros: los datos son del usuario y se guardan en su propio OneDrive o Google Drive, no en un servidor ajeno.</p>
<p>Se ha diseñado con tres principios:</p>
<ul>
<li><b>Privacidad</b>: no hay servidor ni base de datos común. Cada usuario guarda sus datos en una carpeta privada de su propio OneDrive o Google Drive, a la que solo se accede iniciando sesión con su cuenta de Microsoft o de Google.</li>
<li><b>Rigor</b>: los cálculos reproducen las fórmulas del libro de Excel; los índices externos (euríbor, IRPH, IPC) se consultan en las fuentes oficiales (Banco de España, Banco Central Europeo, INE), y cada estimación indica sus supuestos y su fuente.</li>
<li><b>Disponibilidad</b>: la aplicación se instala en el dispositivo y trabaja sin conexión; los cambios se envían a la nube en cuanto vuelve la conexión.</li>
</ul>
<h2>Cómo funciona</h2>
<ol>
<li><b>Anotar</b>: cada movimiento (gasto, ingreso, traspaso, compra o venta de inversión, precio) se registra con su fecha, cuenta, concepto e importe, y puede llevar adjuntos (tiques, facturas, fotos).</li>
<li><b>Clasificar</b>: cada concepto pertenece a una transacción (ingreso, gasto, traspaso…), una categoría, una naturaleza económica y un tipo de operación; de ahí salen todos los análisis.</li>
<li><b>Calcular</b>: el motor de cálculo obtiene saldos, patrimonio, presupuesto, indicadores, tendencias e inversiones directamente de las anotaciones, sin hojas intermedias.</li>
<li><b>Sincronizar</b>: cada dispositivo guarda una copia local y la sincroniza con OneDrive o Google Drive. Los datos de ejercicios pasados se agrupan en archivos de archivo para que la sincronización sea rápida.</li>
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
<li><b>Conectar con Google Drive</b>: inicia sesión con su cuenta de Google y guarda los datos en Google Drive. El acceso que concede Google a una web sin servidor dura una hora; después, la cabecera muestra «Renovar acceso» y basta pulsarlo (si ya dio permiso, vuelve en un instante sin preguntar). Mientras tanto puede seguir anotando: lo anotado se envía al renovar.</li>
<li>Si ya usa la aplicación en otro dispositivo, conecte con la misma cuenta y se descargarán sus datos. Los datos de OneDrive y los de Google Drive son independientes: no se mezclan ni se traspasan solos.</li>
<li><b>Importar mi libro de Excel…</b>: carga cuentas, conceptos, clasificaciones, suscripciones, activos y (si se marca la casilla) el histórico de movimientos del libro «Centro de Control Financiero».</li>
<li><b>Empezar desde cero</b>: crea unas bases de datos mínimas para empezar a anotar.</li>
<li><b>Probar con datos de ejemplo</b>: modo demostración con datos ficticios que no se guardan en OneDrive.</li>
</ul>
<h3>Bienvenida</h3>
<p>Al abrir la aplicación aparece durante unos segundos una bienvenida animada con el logotipo mientras se cargan los datos. Se puede saltar con un toque o pulsando cualquier tecla, y no se repite al recargar la página.</p>
<h3>Instalar como aplicación</h3>
<p>Desde el navegador se puede instalar en el escritorio o en la pantalla de inicio del móvil (en Chrome o Edge: «Instalar aplicación»; en Safari para iPhone: Compartir › «Añadir a pantalla de inicio»). Instalada, se abre en su propia ventana y funciona sin conexión.</p>
<h3>Varios dispositivos</h3>
<p>Inicie sesión con la misma cuenta (de Microsoft o de Google) en cada dispositivo. Todos comparten los mismos datos a través de su nube. En Ajustes › General puede dar un nombre a cada dispositivo («Móvil», «Portátil»…) para saber desde dónde se hizo cada anotación.</p>
<h3>Actualizaciones</h3>
<p>Cuando se publica una versión nueva, la aplicación la descarga sola. Si está trabajando en ese momento, aparece el aviso «Actualizar ahora»; si acaba de abrirla, se actualiza directamente. La versión instalada se ve en el pie de página y el detalle de cada versión en Ajustes › Historial de versiones.</p>` },

  { id: "navegacion", t: "3. Navegación", html: `
<ul>
<li><b>Menú principal</b>: mosaico con todas las secciones, cada una con un dibujo que resume su contenido. Incluye una búsqueda, la opción de ordenar las secciones y accesos rápidos («Nueva anotación», la última anotación y el patrimonio). En Ajustes › General › Pantalla de inicio se elige si la aplicación se abre en el menú o en el resumen (Inicio).</li>
<li><b>Menú lateral</b> (ordenador): acceso directo a cada sección y sus subsecciones. El logotipo de la cabecera lleva al menú principal.</li>
<li><b>Barra inferior</b> (móvil): Inicio, Anotar, Registro, Análisis y «Más» (resto de secciones).</li>
<li><b>Cabecera</b>: a la derecha, el estado de la sincronización. Pulsándolo se sincroniza manualmente.</li>
<li><b>Pie de página</b>: usuario conectado y estado de la sesión, fecha y hora y versión.</li>
<li><b>«ⓘ Más información»</b> (bajo el nombre de la aplicación, en la cabecera): sobre la herramienta, este manual, la política de privacidad y las condiciones del servicio.</li>
</ul>` },

  { id: "anotar", t: "4. Anotar movimientos", html: `
<p>Las anotaciones se crean y editan en una ventana emergente, sin salir de la pantalla en la que se está. Se abre con «+ Anotar» (Registro contable), «Nueva anotación» (Menú principal), el botón «Anotar» de la barra inferior del móvil o los botones de la sección Inversión. La ventana tiene cuatro pestañas:</p>
<h3>Movimiento</h3>
<p>Gasto, ingreso u otra transacción en una cuenta: fecha, hora, cuenta, concepto, importe (siempre positivo; el signo lo decide el concepto) y notas.</p>
<h3>Traspaso</h3>
<p>Dinero que pasa de una cuenta propia a otra: cuenta de origen, cuenta de destino e importe. Se anotan dos filas enlazadas con los conceptos de traspaso definidos en Ajustes › General › Traspasos entre cuentas. Al editar o eliminar una de ellas se actualiza también la otra.</p>
<h3>Compra / venta</h3>
<p>Operaciones con activos en una cuenta de corretaje: compra, venta parcial, venta total o dividendo. Se indican el activo (o se crea uno nuevo con «＋ Nuevo activo…»), los títulos, el precio por título, el importe (se calcula solo como títulos × precio) y las comisiones. La aplicación muestra el efectivo disponible del bróker y no permite comprar por encima de él ni vender más títulos de los que se tienen.</p>
<h3>Precio / valoración</h3>
<p>Registra el precio de un activo en una fecha y hora (para seguir su evolución) o el valor total de una cuenta de corretaje.</p>
<h3>Adjuntos</h3>
<p>Cualquier anotación puede llevar archivos adjuntos (tiques, facturas, contratos), hasta 25 MB cada uno. En el móvil aparece además «📷 Hacer foto», que abre la cámara. Las fotos se reducen automáticamente para ocupar menos. Los adjuntos se guardan en OneDrive junto a los datos.</p>
<h3>Ejercicios cerrados</h3>
<p>Se puede anotar o corregir en un año ya cerrado; la aplicación lo avisa para que tenga en cuenta que los saldos de cierre de ese año cambiarán.</p>` },

  { id: "registro", t: "5. Registro contable", html: `
<p>Lista de todas las anotaciones con sus filtros.</p>
<h3>Filtros y vistas</h3>
<ul>
<li><b>Tipo</b>: todo, solo movimientos, operaciones de inversión o valoraciones.</li>
<li><b>Transacción, cuenta, concepto, categoría, mes</b> y rango de fechas (<b>Desde</b> / <b>Hasta</b>). «Quitar filtros» los borra todos.</li>
<li><b>Ver</b>: lista completa, por días, por meses, por cuenta, por concepto, por categoría o por transacción. En las vistas agrupadas, cada grupo muestra sus totales y se puede plegar o desplegar; «Plegar todo» se mantiene aunque la pantalla se actualice.</li>
</ul>
<h3>Editar</h3>
<p>Pulsando una fila se abre la anotación en la ventana emergente. «Guardar cambios» la actualiza; «Eliminar» la anula (deja de contar en los saldos). El clip 📎 indica cuántos adjuntos tiene.</p>
<h3>Eliminar varias a la vez</h3>
<ol>
<li>Pulse «☐ Seleccionar»: aparece una casilla en cada fila y en la cabecera de cada grupo.</li>
<li>Marque filas sueltas, un grupo entero (un mes, un día, una cuenta…) o «Seleccionar los N que se ven» (respeta los filtros).</li>
<li>Pulse «Eliminar seleccionados» y confirme. Si se marca una fila de un traspaso, se elimina también su pareja.</li>
</ol>` },

  { id: "resumen", t: "6. Inicio (resumen)", html: `
<p>Resumen del año elegido: ingresos, gastos, ahorro neto y tasa de ahorro, patrimonio y su variación, índice de salud financiera, operaciones, mes y día de mayor gasto, cuentas y suscripciones activas y presupuesto del año siguiente; resumen del mes en curso y tabla mes a mes.</p>
<p>Gráficos: ingresos, gastos y ahorro acumulado; evolución del patrimonio; gastos e ingresos por categoría; regla 50/30/20 sobre los ingresos; saldos por cuenta y los ocho conceptos con más gasto.</p>
<h3>Informe PDF</h3>
<p>«Informe PDF» genera el informe económico del año (opcionalmente con el registro de movimientos). Se abre en una ventana nueva; para guardarlo, elija «Guardar como PDF» en el destino de impresión. «✉ Enviar a mi correo» lo envía como archivo adjunto al correo de la cuenta de Microsoft con la que se ha iniciado sesión (la primera vez Microsoft pedirá permiso para enviar correo en su nombre). Con Google Drive esta opción no está disponible: descargue el PDF y envíelo usted.</p>
<h3>Cierre del ejercicio</h3>
<p>A partir de enero aparece la opción «Cerrar el ejercicio» del año anterior: anota los saldos a 31 de diciembre y agrupa los datos del año en un archivo anual en OneDrive. No se borra nada: el año sigue visible y comparable.</p>` },

  { id: "analisis", t: "7. Análisis", html: `
<h3>Análisis general</h3>
<p>Reparto y evolución mensual de los importes según la transacción elegida (gastos, ingresos, todas…), agrupados por categoría, concepto, naturaleza u otra clasificación, para un año o un mes. Incluye quesito, gráfico mensual y tabla detallada.</p>
<h3>Bancos</h3>
<p>Resumen por cuenta (entradas y salidas brutas, incluidos los traspasos), evolución de los saldos y saldo a fin de cada mes. Pulsando una cuenta se ve su detalle mensual.</p>
<p><b>Actividad por cuenta</b>: toda la actividad financiera mes a mes, de una cuenta concreta o de todas. Se elige ver <b>gastos</b>, <b>ingresos</b> o <b>toda la actividad</b> (entradas en positivo y salidas en negativo); importes <b>netos</b> (solo lo que es gasto o ingreso para el patrimonio, sin traspasos entre cuentas ni compras y ventas de inversión) o <b>brutos</b> (todo lo que entra o sale, marcando los movimientos internos); y desglosar por <b>cuenta</b>, <b>categoría</b> o <b>concepto</b> (agrupado en su categoría con subtotales). La tabla muestra cada mes, el total, la media mensual y el peso; pulsando una fila se ven sus movimientos.</p>
<h3>Patrimonio</h3>
<p>Evolución del patrimonio por meses y por años, composición por tipo de cuenta y explicación de la variación (ahorro del periodo frente a cambios de valor).</p>` },

  { id: "inversion", t: "8. Inversión", html: `
<p>Seguimiento de las cuentas de corretaje, por bróker o en conjunto, con filtros de <b>Bróker</b>, <b>Año</b> y <b>Reparto por</b> (activo, tipo de activo o bróker).</p>
<ul>
<li><b>Indicadores</b>: lo que vale ahora, lo aportado por usted, el efectivo disponible, la ganancia latente, la ganancia realizada más dividendos y la ganancia o pérdida total.</li>
<li><b>Gráficos</b>: movimientos entre el bróker y sus cuentas (entradas y salidas por mes), ganancias y pérdidas por variación de precios, valor frente a lo aportado y reparto del valor.</li>
<li><b>Posiciones</b>: títulos, precio medio, último precio, valor, resultado latente y realizado de cada activo. Pulsando un activo se ve su historial de precios y operaciones.</li>
<li><b>Mes a mes</b> y <b>Movimientos del bróker</b>: detalle de cada mes y de cada operación.</li>
</ul>
<p class="nota">Si el «efectivo sin invertir» sale negativo, normalmente falta el capital inicial de la cuenta de corretaje o algún traspaso hacia ella.</p>` },

  { id: "presupuesto", t: "9. Presupuesto", html: `
<p>Calcula el presupuesto del año siguiente a partir del gasto real de un <b>año base</b>: el gasto de cada concepto se anualiza según su periodicidad, se le aplica un <b>margen «por si acaso»</b> y, si se desea, un ajuste en porcentaje o un objetivo en euros por categoría, naturaleza, tipo de operación, grupo o periodicidad. Cada concepto puede llevar además un presupuesto fijado a mano.</p>
<p>Se puede ver por cualquiera de esas clasificaciones, ordenar los conceptos e indicar los ingresos previstos para comparar. La tabla explica de dónde sale cada importe.</p>` },

  { id: "plan", t: "10. Plan de ahorro", html: `
<p>Ayuda a reducir poco a poco lo que se pasa cada mes desde la cuenta donde se cobra la nómina a la cuenta ordinaria de los gastos generales, recortando esos gastos, y muestra al instante qué pasaría con el patrimonio.</p>
<h3>1 · Cuentas</h3>
<p>Se elige la <b>cuenta principal</b> (la aplicación propone la que más ingresos recibe) y la <b>cuenta de gastos</b> (propone la cuenta ordinaria que más transferencias recibe de ella), cómo desglosar los gastos (por concepto o por categoría) y el plazo de la simulación (2, 6 o 12 meses). Se analizan los últimos 12 meses completos; cada «mes» va del día 6 al día 5 del siguiente, para que una transferencia de fin de mes hecha los primeros días cuente en el mes que cierra.</p>
<h3>2 · Repartos mensuales</h3>
<p>Lista lo que sale cada mes de la cuenta principal: los traspasos a cada cuenta (remuneradas, inversión, cuenta de gastos…) y los gastos fijos que se pagan desde ella. Para cada uno muestra el importe <b>programado</b> (el que se repite, ±2 %, en al menos la mitad de los meses; se puede corregir escribiendo otro), el <b>real medio</b> (todo lo transferido ÷ número de meses) y las <b>transferencias de apoyo</b> (lo transferido de más). Si a la cuenta de gastos se le pasa de media más de lo programado, aparece un aviso con el detalle de los apoyos. Se pueden añadir repartos a mano.</p>
<h3>3 · Gastos de la cuenta de gastos</h3>
<p>Media mensual, último mes completo y total del periodo de cada concepto o categoría pagado desde esa cuenta (y, como referencia, la media mensual y el último mes de esa partida sumando todas las cuentas), y una fila con los demás movimientos netos (traspasos a otras cuentas, devoluciones, bizums recibidos…), de modo que el total coincide con el consumo real de la cuenta. En «Objetivo mensual» se escribe lo que se quiere gastar en cada partida, o se elige una «Base del objetivo» (media o último mes, de esta cuenta o de todas) y se le aplica un recorte en porcentaje a todas a la vez.</p>
<h3>4 · Simulación</h3>
<ul>
<li>Se indica la nueva transferencia mensual (por ejemplo, 300 € en lugar de 415 €); «Ajustar a los gastos objetivo» la iguala a la suma de los objetivos.</li>
<li>El patrimonio parte del de hoy y suma cada mes el ahorro medio (ingresos − gastos de los últimos 12 meses, sin traspasos ni revalorización de inversiones). Con los recortes, el ahorro aumenta lo que bajan los gastos.</li>
<li>Pasar menos dinero entre cuentas propias no cambia por sí solo el patrimonio: lo que lo hace crecer es gastar menos. Si la transferencia es menor que los gastos objetivo, la aplicación avisa de cuánto pierde cada mes la cuenta de gastos y cuántos meses aguantaría su saldo antes de necesitar apoyos.</li>
<li>Todo se recalcula al instante mientras se escribe; «Guardar escenario» conserva los objetivos y la transferencia.</li>
</ul>` },

  { id: "indicadores", t: "11. Indicadores", html: `
<h3>Cuadro de mando</h3>
<p>Batería de indicadores (ahorro, liquidez, endeudamiento, gasto en vivienda, rentabilidad frente a la inflación, etc.), cada uno con su descripción, su equivalente profesional, su valor, su referencia y su estado: <b>Óptimo</b>, <b>Vigilar</b> o <b>Crítico</b>. El <b>índice de salud financiera</b> resume todos ellos (óptimo = 1, vigilar = 0,5, crítico = 0).</p>
<p>Los valores de referencia se ajustan arriba: edad, provincia e IPC, tipos de depósitos y cuentas a la vista y el tipo de operación que corresponde a la vivienda. «Actualizar IPC en línea (INE)» descarga la variación anual del IPC de la provincia elegida; se actualiza solo si el dato tiene más de 15 días.</p>
<h3>Tendencia del patrimonio a 12 meses</h3>
<ul>
<li><b>Tendencia</b>: recta de mínimos cuadrados sobre el patrimonio al cierre de los últimos 12 meses y el de hoy; la previsión parte del patrimonio de hoy con esa pendiente.</li>
<li><b>Rango probable</b>: intervalo de predicción del 80 %.</li>
<li><b>Según el ahorro medio</b>: patrimonio de hoy más el ahorro medio mensual (ingresos − gastos).</li>
<li><b>Índice de crecimiento</b> = 12 × aumento mensual ÷ patrimonio de hoy. Si es igual o mayor que el IPC, el patrimonio <b>sube</b> en términos reales; entre 0 y el IPC, <b>se estabiliza</b>; por debajo de 0, <b>baja</b>.</li>
</ul>
<p>La fiabilidad se considera baja con menos de 6 meses de datos o un R² inferior a 0,5.</p>` },

  { id: "hipotecas", t: "12. Gestiones Hipotecarias", html: `
<ol>
<li><b>Euríbor a 12 meses</b>: valor oficial del Banco de España («Actualizar en línea»; si no responde, Banco Central Europeo) o indicado a mano; escenarios de ±1 punto e IRPH.</li>
<li><b>Su situación</b>: ingresos y gastos netos medios de los últimos 12 meses (sin traspasos ni operaciones de inversión), ahorro disponible (saldo de las cuentas elegidas menos una reserva de seguridad, o indicado a mano), otras deudas, edad y endeudamiento máximo (30, 35 o 40 %).</li>
<li><b>La vivienda</b>: provincia, tipo (segunda mano, obra nueva o protegida), uso, precio, plazo y financiación pedida. Los impuestos se deducen de la provincia; el supuesto fiscal reducido, el tipo a mano y las bonificaciones están en «Opciones avanzadas».</li>
</ol>
<h3>Resultado</h3>
<ul>
<li>Mejor opción entre las ofertas viables y tipo recomendado: se elige la <b>variable o mixta</b> solo si su coste total es menor que el de la mejor fija incluso con el euríbor un punto más alto; si no, la <b>fija</b>.</li>
<li>Aporte total necesario y si alcanza con el ahorro disponible (o cuánto falta), endeudamiento, hipoteca (lo que pone el banco), cuota, ingresos netos mínimos y coste total.</li>
<li>Desglose de la compra: entrada, impuestos, notaría, registro, gestoría, tasación y comisión de apertura.</li>
<li>Evolución del patrimonio año a año hasta pagar la hipoteca (dinero + vivienda − deuda), comparada con no comprar.</li>
<li>Si ninguna oferta es viable, se muestran la hipoteca, la cuota y el endeudamiento de la oferta más cercana y qué condición no se cumple.</li>
</ul>
<p>«Ofertas» permite corregir las ofertas de referencia con las condiciones que le dé su banco, ocultarlas o añadir las suyas.</p>` },

  { id: "basedatos", t: "13. Base de datos", html: `
<ul>
<li><b>Cuentas</b>: alta, edición, suspensión y baja; detalle con la evolución del saldo y el histórico.</li>
<li><b>Conceptos</b>: nombre, transacción, clasificaciones, bloque 50/30/20, periodicidad, presupuesto manual y estado.</li>
<li><b>Clasificaciones</b>: listas de transacciones, categorías, naturalezas, tipos de operación, grupos, periodicidades, tipos de cuenta y tipos de activo. Al renombrar un elemento se actualizan todas las fichas que lo usan.</li>
<li><b>Suscripciones</b>: servicios periódicos con su cuantía y forma de pago; muestra el coste mensual y anual. «Suspender hoy» o «Dar de baja hoy» las sacan del coste; las dadas de baja hace más de 5 meses se ocultan automáticamente (se pueden volver a mostrar).</li>
<li><b>Activos</b>: valores de inversión (acciones, fondos, ETF, bonos…) con su identificador y la cuenta de corretaje en la que están.</li>
</ul>` },

  { id: "graficos", t: "14. Gráficos", html: `
<ul>
<li>Al pasar el ratón (o tocar) sobre un gráfico se muestran los valores de ese punto.</li>
<li><b>Ocultar partidas</b>: pulsando una partida o una serie en la leyenda se oculta y el gráfico se recalcula sin ella (los porcentajes del quesito pasan a calcularse sobre lo visible). Pulsándola otra vez vuelve a mostrarse; «Mostrar todo» recupera el gráfico completo. Lo ocultado se mantiene durante la sesión y se restablece al cerrar la aplicación.</li>
<li>En los quesitos, a partir de la octava partida las menores se agrupan en «Resto».</li>
<li>Los informes PDF muestran siempre todas las partidas.</li>
</ul>` },

  { id: "sincro", t: "15. Sincronización y archivo", html: `
<h3>Cómo se guardan los datos</h3>
<p>Cada dispositivo guarda una copia local y la sincroniza con la carpeta de la aplicación en su OneDrive (OneDrive › Aplicaciones) o en su Google Drive (carpeta privada de la aplicación, que no aparece entre sus archivos; se ve en Drive › Configuración › Gestionar aplicaciones). Las anotaciones hechas sin conexión quedan «pendientes» y se envían al recuperarla. El estado se ve en la cabecera y en el pie de página.</p>
<h3>Archivo</h3>
<p>Para que la sincronización sea rápida, los datos se agrupan automáticamente en archivos: cada dos meses ya cerrados, en un paquete bimestral, y al cerrar el ejercicio, en un único archivo anual. La tarjeta «Archivo en OneDrive» o «Archivo en Google Drive» (Ajustes › Sincronización) muestra el estado y permite «Compactar ahora».</p>
<h3>Problemas de conexión</h3>
<ul>
<li>«Sincronizar ahora» fuerza una sincronización.</li>
<li>«Restablecer conexión» vuelve a leer toda la carpeta de la nube sin perder los datos locales.</li>
<li>«Descargar copia de seguridad (JSON)» (Ajustes › General) guarda una copia completa en el dispositivo.</li>
</ul>` },

  { id: "diario", t: "16. Diario del sistema", html: `
<p>Registro de todo lo que ocurre: inicios de sesión, sincronizaciones, importaciones, altas, cambios y bajas, con fecha, hora y dispositivo. Se puede filtrar por tipo de evento, fechas y dispositivo, ver solo los errores, descargar en PDF o enviar al correo.</p>` },

  { id: "ajustes", t: "17. Ajustes", html: `
<ul>
<li><b>General</b>: conceptos de traspaso entre cuentas, pantalla de inicio, nombre del dispositivo, importación desde el libro de Excel y copia de seguridad.</li>
<li><b>Sincronización</b>: cuenta vinculada, estado de la sincronización, archivo en OneDrive, dispositivos que usan la aplicación y cierre de sesión.</li>
<li><b>Historial de versiones</b>: cambios de cada versión de la aplicación y del libro de Excel.</li>
</ul>` },

  { id: "seguridad", t: "18. Seguridad y privacidad", html: `
<ul>
<li>Los datos financieros nunca salen de su dispositivo y de su nube. Con Microsoft, la aplicación solo pide permiso para su propia carpeta de OneDrive (no puede ver el resto de sus archivos), para leer su nombre y, si envía informes por correo, para enviar correo en su nombre. Con Google, solo pide la carpeta privada de la aplicación en Google Drive (permiso «drive.appdata»: no puede ver ninguno de sus archivos) y su nombre y correo.</li>
<li>La aplicación no tiene contraseñas ni claves secretas: el acceso lo protege el inicio de sesión de Microsoft o de Google. Active la verificación en dos pasos en su cuenta.</li>
<li>Otra persona que abra la aplicación e inicie sesión trabaja con su propio OneDrive y nunca con el suyo.</li>
<li>«Cerrar sesión en este dispositivo» borra los datos locales de ese dispositivo; en la nube siguen intactos.</li>
</ul>` },

  { id: "problemas", t: "19. Solución de problemas", html: `
<ul>
<li><b>Se queda «Sincronizando…»</b>: compruebe la conexión y pulse el indicador de la cabecera. Si persiste, Ajustes › Sincronización › «Restablecer conexión».</li>
<li><b>«Volver a entrar»</b> (Microsoft) o <b>«Renovar acceso»</b> (Google, cada hora): pulse el indicador de la cabecera para continuar. Lo anotado mientras tanto no se pierde.</li>
<li><b>No veo los cambios de una versión nueva</b>: cierre y vuelva a abrir la aplicación o pulse «Actualizar ahora» cuando aparezca el aviso.</li>
<li><b>El saldo de una cuenta no coincide con el banco</b>: revise el capital inicial de la cuenta y que todos los traspasos tengan sus dos filas.</li>
<li><b>El euríbor o el IPC no se actualizan en línea</b>: el servicio oficial puede no responder en ese momento; se mantiene el último valor y se puede indicar a mano.</li>
<li><b>No llega el correo</b>: la cuenta de Microsoft debe tener buzón de Outlook.com; revise también la carpeta de correo no deseado. Con Google Drive, el envío por correo no está disponible.</li>
</ul>` },

  { id: "glosario", t: "20. Glosario", html: `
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
