# YESS 4.0 · Sistema de diseño

[Especificación](MASTER_SPEC.md) · [Estilos implementados](../yess-v4/src/styles/base.css)

La primera pantalla prioriza el saldo, la captura cotidiana y la comprobación de la operación. La ilustración del transporte es un SVG decorativo sin interacción. La navegación de los demás módulos se incorporará según su disponibilidad.

| Elemento | Regla |
|---|---|
| Fondo y superficies | Fondo #f5f7fb, panel blanco y borde #dce4ec. Ancho máximo 1060 px. |
| Tipografía | Familia del sistema, cifras tabulares, 15 px de cuerpo, 16 px en campos y 30 px para la captura de importes. |
| Jerarquía | Tinta #162c48, secundario #566b82, acción #2154b2, entrada #007767, error o saldo negativo #b32c3f. Conservar signos, texto y estado accesible además del color. |
| Componentes | Acciones con altura mínima de 44 px. Iconos Lucide incluidos en la compilación. Cuenta principal con estrella y aria-pressed. Diálogo nativo con cierre y Escape. |
| Adaptación | Hasta 940 px las cuentas siguen al historial. Hasta 640 px el editor se ancla abajo. Hasta 370 px los selectores pasan a una columna. Cuerpo del formulario desplazable y acciones fuera del desplazamiento. |
| Estados | Diferenciar lista vacía y filtro sin resultados. Mostrar errores de captura dentro del diálogo. Pedir confirmación antes de eliminar. |

## Interacciones por validar

Probar teclado virtual real, zoom al 200 %, orientación horizontal, lector de pantalla, contraste y textos largos. Mantener toque, teclado y puntero equivalentes al incorporar gráficas. El modo privacidad deberá cubrir saldos, listas y gráficos. La información financiera no se incluirá en la ficha del catálogo HBL.

## Alpha 2 · Preferencias de captura

Tema oscuro inicial con fondo #0c1421, superficie #141f30, texto #e7eef9, acción #8abaff y entradas #72e4c0. El botón de sol o luna permite cambiar al tema alternativo. El tema claro conserva la paleta anterior.

El importe usa teclado integrado por defecto en pantallas de hasta 640 px o puntero principal de precisión baja. En escritorio conserva la entrada física. El botón junto a Importe permite alternar sin borrar el valor. La primera cifra sustituye un importe precargado. Se admiten dos decimales, retroceso y limpieza total. Título y notas usan el teclado del dispositivo. El panel de acciones permanece separado del área desplazable.

Las preferencias se guardan en yess.v4.ui.theme, yess.v4.ui.touch y yess.v4.ui.desktop. El libro de prueba conserva la clave de Alpha 1. No hay migración ni cambios al cálculo. La persistencia en archivos locales puede variar entre navegadores y rutas.

## Prototipo de cuentas · Divulgación progresiva

Destacar el disponible personal y mostrar el saldo de cuenta como referencia. Tres cantidades con etiquetas y una barra proporcional distinguen disponible, reservado y ajeno. Desplegar personas y sobres solo a petición. La simulación separada permite comparar el efecto de cambiar la ubicación de fondos ajenos y de reservar fondos propios sin alterar el libro.

## Alpha 3 · Preferencia por cuentas agrupadas

La vista de ejemplo anterior queda sustituida por cuentas desplegables. El inicio alterna Disponible y Total propio. La pantalla Cuentas muestra total propio por grupo y mantiene crédito, resguardos y sobres en secciones separadas. El saldo físico solo se ve al desplegar la conciliación. Las acciones secundarias se abren al tocar la fila con tres puntos. La navegación mantiene cuatro destinos para reducir el número de opciones visibles.

## Alpha 3.1 · Selección por niveles

En movimientos, mostrar una sola fila por cuenta o categoría principal. Si tiene opciones compatibles, abrir su detalle. Para operar directamente sobre el grupo, ofrecer «Saldo directo» o «Usar sin subcategoría» cuando esté permitido. Conservar las restricciones de titular y tipo de movimiento.

La búsqueda inicial alcanza ambos niveles e ignora acentos y mayúsculas. Dentro de un grupo se limita a sus hijos. Volver permite cambiar de grupo. Cancelar conserva la elección anterior. En un libro de ejemplo nuevo, probar Gasto → Categoría → Teléfono → Mamá y repetir buscando «mama» desde el primer nivel.

En Personas, el nombre basta. El apodo sirve para localizar a la misma persona por otro nombre en el directorio. Se despliega al editar si ya tiene valor.

## Alpha 3.2 · Tarjetas de movimiento

Actividad e historiales comparten la misma tarjeta. El emoji corresponde al nivel elegido. La ruta completa distingue nombres repetidos, por ejemplo «Teléfono › Mío». Si hay un título personalizado, la ruta aparece debajo. La última línea conserva la cuenta y la fecha.

Mostrar importes de ingreso en verde con + y gastos en rojo con −. Las transferencias usan ⇄ y un importe neutro. El resumen diario y los accesos rápidos mantienen la misma distinción de color. El tipo del movimiento determina el color y el signo.

## Alpha 4 · Préstamos y deudas

Una tarjeta en Mi día indica el margen mensual. El mismo panel se abre desde Movimiento y desde el historial de cada préstamo. La selección de mes modifica el desglose. Los saldos actuales se mantienen identificados por separado. Cada tarjeta muestra dirección, contraparte, pendiente, avance, siguiente pago y neto por persona. El historial y el calendario se despliegan a petición.

La captura emplea el selector jerárquico de cuentas propias y comparte la preferencia de teclado del formulario diario. Los campos de cuotas dependen del plan. El registro de financiamiento se distingue con 🤝 en Actividad. El signo refleja el flujo efectivo. Las operaciones sin cuenta llevan la indicación «Sin flujo de efectivo».

## Alpha 5.0 · Tarjetas

Mi día mantiene separadas las tarjetas y los préstamos. La ficha muestra crédito disponible, línea utilizada y deuda. Comprar abre el editor de gasto. Pagar abre la transferencia con destino precargado. Cashback abre un ingreso en la tarjeta. El detalle del corte y los meses siguientes se puede desplegar por compra. El teclado integrado permite alternar entre precio original y total financiado. Editar en Cuentas conserva la identidad de la tarjeta.

## Alpha 5.1 · Compras para terceros

La opción de compra para terceros aparece en un gasto nuevo con tarjeta configurada. Se muestra un ejemplo con la primera cuota bancaria y la parte que cuenta para el límite. Actividad muestra una sola compra, con persona y porcentaje inicial. Al tocarla se abre la cuenta por cobrar con sus acciones de cobro y condonación. El desglose del límite distingue el importe ponderado de la obligación completa. Las tarjetas conservan el importe bancario y desglosan la parte ponderada en cada cuota.

## Alpha 5.2 · Datos y reparto

El botón JSON abre vista previa, conversión y exportación. Una franja identifica el modo temporal y permite guardar o volver a la demo. Actividad pagina en bloques de 100. Dividir compra está disponible en gastos nuevos con fondos propios o tarjeta configurada. La selección por niveles se usa en cada concepto. El detalle de la operación abre las cuentas por cobrar correspondientes.

## Alpha 5.3 · Editar reparto

El detalle de una compra dividida permite corregir el reparto. La cabecera recuerda los datos fijos del cargo y el pie indica cuánto falta o sobra. Usar restante completa la fila seleccionada tras descontar las demás. Si hubo movimientos vinculados, el selector de responsable queda bloqueado y aparece el importe cubierto.

## Alpha 6 · Renovaciones

El acceso de Mi día indica lo pendiente en el mes actual. El panel muestra pendiente y registrado por separado. Cada ficha identifica categoría, servicio, cuenta, fecha, frecuencia y beneficios. Las acciones siguen el estado del periodo. El formulario utiliza los selectores jerárquicos y el teclado numérico compartido. Los cambios al confirmar un gasto solo afectan a esa renovación.

## Alpha 7 · Vista histórica sustituida en 7.2

Mi día muestra el saldo conjunto guardado. El panel separa el margen semanal de la cobertura de cada ciclo. Las flechas recorren semanas de lunes a domingo. La ficha agrupa por finalidad, muestra el saldo por ubicación y permite desplegar las aportaciones. Apartar, Liberar y Gastar reutilizan el formulario diario con la ubicación seleccionada. Los objetivos y el tope comparten el teclado integrado. Los movimientos se confirman individualmente.

## Alpha 7.1 · Mi reparto

El panel de presupuestos abre la lista de reparto. La segunda pestaña conserva la gestión de saldos de los sobres. El selector R1–R4 no depende del calendario semanal. La casilla completa o libera la asignación y el importe abre el formulario de progreso. El resumen mensual se despliega bajo la lista.

## Alpha 7.2 · Sobres y saldos

La ficha muestra el nombre, total y ubicaciones. Al desplegar una ubicación se ofrecen Apartar, Liberar y Gastar. El usuario elige la subcuenta antes de abrir el movimiento. La planificación queda en Mi reparto.

## Alpha 8 · Metas y deseos

Mi día muestra la cantidad de metas activas. Las pestañas Activas, Deseos y Archivo ordenan por número de prioridad, con desempate alfabético. La tarjeta de meta muestra progreso, faltante, fecha orientativa y fecha deseada cuando existe. Historial despliega el detalle. La captura de importes utiliza el teclado integrado en móvil.

## Alpha 9 · Balance patrimonial

El acceso se ubica bajo la tarjeta principal. El disponible se presenta primero. Las secciones se despliegan por concepto y permiten consultar obligaciones. El dinero ajeno aparece al final con una etiqueta explícita de exclusión. La comparación utiliza el teclado compartido, permite elegir alcance y signo y presenta la diferencia antes de guardar. El historial está contraído al abrir el balance.

## Alpha 10 · Agenda y mes

El acceso de Mi día resume el próximo evento y señala pendientes anteriores. La agenda es la vista inicial. Mes organiza los días de lunes a domingo con puntos por tipo y etiquetas accesibles. Los eventos incluyen tipo, fecha, concepto y, cuando aplica, importe. Al abrir el módulo de origen se mantiene la selección del calendario para volver a la misma consulta.

## Alpha 11 · Proyecciones

El informe inicia con el saldo estimado al cierre y su variación frente a la previsión original. La gráfica usa cuatro series posibles y se acompaña de importes textuales. El desglose por mes y día distingue datos reales y previsiones. Los formularios comparten teclado integrado. El editor conserva el horizonte de cada escenario guardado para que la comparación con el original siga siendo válida.

## Alpha 12 · Balance y gráficas

Balance general abre el informe con patrimonio y totales propios. Las cuentas muestran el saldo directo y cada subcuenta aparece una vez. Transporte permite cambiar la selección. El importe fijo para los ratios se edita por separado.

Gráficas conserva el código verde de ingresos y rojo de gastos. Las barras tienen etiquetas accesibles y la línea tiene una tabla de cifras. La leyenda del pastel muestra nombre, importe y porcentaje. Las observaciones se mantienen plegadas.

## Alpha 13.1 · Directorio

Las tres vistas comparten buscador, estado y orden. El favorito usa estrella dorada y la cuenta principal conserva su estrella de texto. El modo personalizado habilita arrastre y botones de desplazamiento. Las operaciones se despliegan en cada fila. Archivo y fusión requieren una segunda acción explícita.

La ficha personal muestra seis importes en dos columnas, con resguardos separados del crédito. Los préstamos se despliegan antes del historial completo. El filtro Ocultos está en Actividad y no afecta las estadísticas.

## Alpha 13.2 · Etiquetas

Actividad reúne el catálogo, el filtro y el modo de asignación. En captura las etiquetas se muestran junto al título y las notas para mantener el registro rápido. Cada distintivo combina emoji, nombre y una franja de color. El selector señala las opciones elegidas y muestra el contador sobre dos. Al llegar al máximo se desactivan las demás opciones hasta retirar una selección.

El catálogo muestra las cifras históricas de cada etiqueta. Las gráficas conservan el mes, la cuenta y la categoría al cambiar el filtro de etiqueta. El selector de intersección aparece al elegir la primera etiqueta si hay otras disponibles.

## Alpha 13.3 · Captura

El título opcional y el interruptor Auto se sitúan antes del importe. Las sugerencias se presentan como botones. Los valores aplicados llevan contorno de color, un resumen de campos y la acción Deshacer. El teclado integrado conserva el foco inicial en el importe. Las notas y etiquetas permanecen plegadas.

Los selectores conservan la navegación por dos niveles. El botón inferior refleja la búsqueda. Cuando no hay coincidencias, Enter abre la creación con el nombre propuesto. El diálogo reducido permite confirmar o cancelar sin descartar la captura. Para las tarjetas se conserva el alta completa.

## Alpha 14.1 · Menú principal

Balance, Movimientos, Préstamos, Sobres y Más comparten barra superior en escritorio e inferior hasta 960 px. Balance mantiene el disponible como referencia y permite ordenar los demás bloques. Los estados Visible, Solo en Más y Desactivado afectan los accesos. Los flujos que dependen de registros existentes mantienen sus vínculos.

El engrane reúne los catálogos y las preferencias. Los estilos Azul y Nogal conservan el verde de ingresos y el rojo de gastos. La selección de tema admite el sistema. El autocompletado sigue siendo adaptativo con un interruptor general.

## Alpha 14.3.1 · Nogal y selector de libro

Azul sigue como opción predeterminada. Nogal sustituye a Bosque en el selector y en las preferencias locales. En modo oscuro combina fondo #211712, tarjetas #35251C y acentos #FFC588. En modo claro usa fondo #FAF2E6, tarjetas #FFFDF7 y acentos #90411B. La veta vectorial se limita a la tarjeta de saldo y queda integrada en el HTML para funcionar sin conexión. Los ingresos y gastos conservan sus signos y colores semánticos.

El selector junto a YESS indica el libro abierto o la copia temporal. El gestor muestra el número de libros, cuentas y movimientos, con opciones distintas para el libro actual y los inactivos. El estado de guardado aparece en el pie. Los conflictos de escritura requieren recuperar los cambios o recargar.

## Alpha 14.4 · Controles de privacidad

El ojo en la cabecera y la casilla de Privacidad representan la misma preferencia. Cuatro puntos sustituyen las cantidades sin cambiar los signos ni los colores de ingreso y gasto. Los campos numéricos precargados permanecen ocultos al recibir foco automático. Al tocar el campo se revela su contenido hasta que pierde el foco.

La exportación con códigos es una opción independiente. Al seleccionarla se desactiva la inclusión de texto personal y se informa de los datos que todavía son visibles. El respaldo JSON completo se identifica siempre como restaurable y contiene los datos íntegros.

## Alpha 14.5 · Estado de sincronización

El pie y Configuración abren el panel de GitHub Gist. El texto distingue funcionamiento local, bloqueo, cambios pendientes, operación en curso, espera de red, conflicto y coincidencia confirmada. El indicador de color complementa el texto. El panel muestra el libro, la última coincidencia y el tamaño estimado de la copia cifrada. Las versiones se comparan con el mismo formato de privacidad de importes de Balance. Los archivos de recuperación se identifican como JSON sin cifrar.

## Alpha 15.1 · Diagnóstico

El bloque de Balance se puede mover u ocultar. Configuración mantiene un acceso permanente. Solo una revisión manual vigente con errores críticos añade un aviso independiente del bloque. Las tarjetas distinguen severidad con texto, explican qué revisar y respetan la privacidad de importes. Las advertencias se pueden ignorar, posponer siete días o desactivar por regla. La vista previa indica el registro que se quitaría y compara los saldos antes de ofrecer la confirmación. El foco inicial queda en Cancelar.

## Alpha 15.1.1 · Duplicados

«Conservar ambos» o «Conservar todos» resuelve el caso y lo retira del informe. «Eliminar duplicado» abre la vista previa. Solo «Revisar en 7 días» y «Desactivar detección» se muestran en avisos ocultos. Si aparece otra copia, la tarjeta indica cuántos movimientos ya se confirmaron.

## Alpha 15.2 · Historial

Configuración y Diagnóstico abren el mismo historial local. Las tarjetas presentan el cambio más reciente primero, con fecha de guardado, tipo e importe cuando procede. El filtro Eliminados considera los movimientos retirados. El detalle distingue el antes y el después del efecto que tendría deshacer ahora. Cuando hay conflicto se explica el motivo y se omite la confirmación. La vista respeta la preferencia de ocultar importes. Borrar el historial requiere una segunda acción explícita.

## Alpha 15.3 · Comprobación matemática

El selector de mes queda en Diagnóstico. El resumen plegado conserva el mes auditado y el número de controles superados. Al desplegarlo aparecen las comprobaciones, saldos globales y cifras del periodo. El control de privacidad oculta importes. Las discrepancias se muestran como críticas sin ofrecer correcciones automáticas.

## 16.1 · Navegación y lectura de Balance

- El menú inicial contiene Balance, Movimientos, Deudas, Sobres y Más. Se pueden reasignar cuatro posiciones conservando Balance. Más agrupa destinos y filtra sin distinguir mayúsculas ni acentos.
- En móvil la captura se abre con +. En escritorio la barra lateral se puede contraer y contiene el acceso a Movimiento.
- La cabecera admite gesto horizontal y botones. La semana muestra flujos propios hasta hoy y excluye transferencias. Próximo pago considera vencimientos pendientes y cargos programados en el horizonte de un año. Las deudas sin fecha se consultan en Deudas.
- El orden manual de bloques tiene prioridad sobre el automático. Recordar los desgloses es opcional y empieza desactivado.
- La paleta ofrece 20 tonos y un campo hexadecimal con vista previa. Cancelar conserva el color original.

## 16.2.1 · Captura

La guía comparte el formulario y las validaciones de la vista completa. A partir de 761 píxeles muestra el resumen a la derecha. En móvil se compacta debajo de los campos. Los controles de importe aceptan el teclado físico y permiten alternar con la calculadora integrada. Las operaciones especiales de compra se completan en la vista completa. El acceso directo de edición mantiene su flujo anterior.

## 16.2.2 · Selección

Lista y cuadrícula se recuerdan independientemente por familia de selector. Las personas mantienen lista. Los grupos frecuentes aparecen una sola vez. En la búsqueda se distinguen las rutas con la categoría de origen. La acción al principio del segundo nivel permite elegir el grupo cuando el movimiento lo admite.

La vista previa de saldo de Movimiento usa centavos y excluye los saldos de otros apartados. La flecha indica el valor proyectado. Un importe negativo utiliza el color de gasto. Ocultar importes enmascara también estas vistas y las sugerencias.

## Alpha 16.2.3 · Captura por plantilla

La plantilla individual distingue guardado inmediato, captura de campos pendientes y revisión completa. Una selección múltiple presenta casillas, fecha común, importes editables y neto. La ficha de un movimiento ordinario permite abrir el editor desde el dato elegido. Para movimientos vinculados se mantiene el acceso a la operación de origen.

## Alpha 16.2.4 · Conciliación

La vista previa diferencia saldo registrado, faltante o sobrante y saldo final mediante texto y signo. La confirmación identifica la cuenta y ambos saldos. El análisis muestra faltantes y sobrantes por separado, con el detalle por cuenta desplegable. La división muestra el reparto exacto y el redondeo anticipa el resultado de cada botón.

## Alpha 16.2.5 · Selectores y desplazamiento

El selector móvil usa cuadrícula para cuentas, personas, categorías y etiquetas. El escritorio inicia cuentas y personas en lista. Una preferencia explícita de vista se conserva. El filtro Ajenas muestra la ubicación y titular junto a cada saldo. La pantalla de Deudas delega el desplazamiento vertical en el documento. Los diálogos modales conservan su desplazamiento interno.

## Alpha 16.3.1 · Préstamos

La preferencia local loanView conserva la elección entre Lista y Por persona. Los grupos se identifican por el ID de la persona, incluso si cambia su nombre. Los totales por cobrar y pagar se presentan por separado. El orden por saldo usa la suma de saldos visibles en cada grupo. Las fichas usan la fecha de origen, con desempate por el orden del libro. Los vínculos desde Actividad abren el grupo y el préstamo por su identidad. Los nombres buscados no se guardan.
