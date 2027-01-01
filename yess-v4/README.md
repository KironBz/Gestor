# YESS 4.0 · Beta 1.25 · Desarrollo

## 16.9.1b · Conciliar resguardos

En Actividad → Conciliar o ajustar saldo abre Cuenta o apartado y elige Resguardos · dinero ajeno. Confirma el dueño y escribe el saldo real de ese resguardo. Para la migración elige Apertura o migración. Desde Balance patrimonial → Comparar con saldo real también puedes pasar el importe a Conciliar saldo directo. La comparación de un grupo completo no reparte dinero entre sus partes.

El ajuste con fecha de hoy aparece en Movimientos como ajeno y modifica únicamente el resguardo. Los saldos ajenos negativos se permiten con aviso. Se excluyen de disponible, patrimonio, ingresos, gastos y fugas personales. Los ajustes no admiten tarjetas de crédito. La Beta 1.24 y anteriores rechazan los ajustes ajenos al validar el libro. Actualiza ambos dispositivos antes de sincronizar y conserva un respaldo del libro previo.

## 16.9.1a · Alineación de formularios

Los campos de la misma fila se alinean por el borde inferior en tarjetas y préstamos, incluso con etiquetas de dos líneas. Pruebas a 320, 390 y 1366 píxeles. El formato del libro no cambia.

Para migrar un saldo directo después de registrar los movimientos, guarda un respaldo y usa Conciliar o ajustar saldo → Conciliar con el saldo real → Apertura o migración. Escribe el saldo observado. YESS calcula la diferencia en la fecha local de hoy y la excluye de ingresos, gastos y fugas desconocidas. Ajusta cada apartado por separado. La cuenta principal lleva solo el saldo fuera de los apartados. El ajuste cambia el patrimonio y no reconstruye los saldos de fechas anteriores. Verifica las obligaciones de crédito en Tarjetas.

## 16.8.5 · Informes y conclusiones automáticas

Abre Más → Estadísticas → Informes, cierres y auditoría para IA. También hay un acceso en Balance y gráficas. Mes, trimestre, semestre y año usan periodos naturales. Semana empieza el domingo. Los informes escolares y de vacaciones admiten las fechas del calendario o un intervalo propio. El historial inicia en el primer movimiento y el corte siempre es hasta hoy.

### Lectura

- La primera pantalla contiene cuentas al inicio y al cierre, patrimonio neto, ingresos, consumo y salidas. El saldo inicial corresponde al cierre del día anterior. Consumo sigue la compra y salidas sigue el efectivo propio, incluidos préstamos y pagos. Una compra con tarjeta y su pago aparecen en series distintas. Los fondos ajenos se excluyen de los totales propios.
- En el gráfico, rojo representa consumo y azul representa salidas. Abre el desglose para consultar los importes mensuales. El capítulo de endeudamiento usa el mes final. Las referencias usan el intervalo anterior, o el periodo escolar anterior registrado. Las previsiones y estimaciones históricas dependen de los calendarios, catálogos y preferencias actuales. Las fechas sin registros no demuestran ausencia de gastos.
- Se muestran cuatro conclusiones y las demás se expanden. Hay reglas locales configurables, con mensajes de atención, mejoras, información y curiosidades. La estrella guarda la conclusión en la biblioteca. El detalle muestra dos barras, hasta cien referencias a movimientos existentes y antecedentes guardados. La referencia puede representar el periodo anterior, el límite, un objetivo o el importe esperado, según el mensaje. Son indicios para revisar.
- Escuela utiliza asistencias y operaciones vinculadas al calendario. Identifica becas por el título y gastos educativos por categoría. Las vacaciones se analizan bajo demanda. Los tres apartados son estimaciones por gasto hormiga, otras salidas y reserva, sin modificar saldos. Con fecha de regreso se estima margen diario al ritmo observado. No se generan informes preventivos.
- El resumen de inicio de mes es opcional al abrir Informes. No hay bitácora mensual.

### Cierres

El asistente admite 16 comprobaciones voluntarias en cuatro pasos. La descarga de respaldo y la revisión de sincronización requieren una acción explícita. El borrador queda en este navegador, separado por libro y mes. El último día del mes se habilita guardar. El cierre no modifica movimientos, tarjetas, reparto ni importes. Es posible guardar informes sin cerrar.

El campo opcional reports conserva los totales, capítulos, series, conclusiones, comprobaciones y favoritos. La observación opcional pertenece al cierre. No se copia el libro. El control de cambios revisa movimientos hasta el corte, datos relevantes de sus cuentas y catálogos, y el reparto del intervalo. Al editar estos datos YESS avisa y conserva el original. La biblioteca permite comparar con la versión recalculada. No se detectan cambios de preferencias del navegador ni todos los cambios de previsiones. El control de cambios no certifica integridad criptográfica. Usa esta versión en ambos dispositivos antes de sincronizar informes.

### Archivos

- PDF mediante impresión del navegador, Excel con tres hojas, JSON de resultados, HTML independiente y PNG de resumen con hasta doce meses. Los formatos visuales usan el tema activo o una presentación clara. El JSON de resultados no restaura el libro.
- Los doce perfiles para IA permiten revisar el JSON exacto antes de descargarlo. No hay conexión con modelos externos. Se conservan títulos, nombres e importes. Se omiten notas, descripciones, la observación del cierre y las credenciales. Los archivos siguen conteniendo datos financieros personales. El respaldo completo del asistente es distinto y conserva los campos privados del libro.
- Auditoría completa analiza el historial desde el primer movimiento hasta el corte, con saldos, vínculos, pagos, hallazgos del diagnóstico y siete comprobaciones matemáticas por mes. El resto de perfiles limita los movimientos al intervalo. Los inventarios reflejan la configuración del libro consultado. Preparar para IA recalcula con el libro actual incluso al partir de un cierre guardado. Las cifras numéricas monetarias se expresan en centavos. Las anualidades previstas ya entran en la comprobación de obligaciones.

## 16.8.4 · Endeudamiento y salud financiera

Abre Más → Estadísticas → Endeudamiento y salud financiera o toca el minipanel de Balance. Deudas abre el simulador y Sobres abre la cobertura. El resumen permite ocultar bloques. Los importes son estimaciones basadas en el libro activo.

### Decidir una compra

En Compras a meses escribe el total final, los plazos y el primer mes de pago. Se suman los centavos sobrantes a las primeras cuotas. Se busca el plazo mínimo entre 1 y 120 y el primer inicio posible dentro de 132 meses. El simulador considera el límite mensual y devuelve el margen o exceso de cada mes. Con $400 de margen constante, $1,200.01 exige al menos cuatro pagos. El usuario puede seguir registrando operaciones conforme a su política actual de Deudas. El simulador no crea movimientos ni conoce límites de plazos del proveedor.

- **Compromiso.** Incluye abonos, cuotas pendientes, préstamos con calendario, pagos de tarjeta y suscripciones. Los préstamos sin fecha entran cuando se pagan. Los cargos financiados y las renovaciones con tarjeta se computan al pagar o vencer. Los fijos manuales de Deudas se indican por separado y se excluyen de los ratios y la simulación. El total original se reconstruye con el calendario vigente y los pagos del mes. No es una copia congelada del día 1.
- **Anualidad.** En la tarjeta puedes configurar el importe y la fecha del próximo cargo. Cada año se proyecta el pago conforme al corte y vencimiento. Un gasto de la misma tarjeta y mes de cargo con «Anualidad» en el concepto sustituye la previsión. Si cambia de mes actualiza la fecha. Sin fecha solo entran los cargos registrados. Evita planear la misma anualidad en Suscripciones.
- **Ingresos.** Marca extraordinarios al capturar o editar un ingreso. El escenario habitual suma ingresos ordinarios registrados y calendario pendiente desde hoy, incluidos periodos activos e ingresos recurrentes. Vincula las entradas ya recibidas a su previsión. La alternativa promedia hasta tres meses anteriores con registros. El comparativo con extraordinarios incorpora los del mes actual. No se cuentan préstamos recibidos o cobrados como ingreso.
- **Ratios.** Normal y conservador dividen el total íntegro entre el ingreso base. Real resta transporte fijo al denominador. Real con cobertura descuenta únicamente el transporte sin fondo. El transporte manual sustituye el programado y se interpreta como pendiente para el cierre. Ponderado aplica los porcentajes de cada compra de terceros aún sin recuperar. Personal calcula la misma exposición con peso cero. Al cobrar todo, la cuota bancaria pendiente vuelve al 100 %. Un denominador no positivo queda sin base.
- **Compromisos.** Doce meses de importes y márgenes. El adelanto simulado reparte el dinero por vencimiento, empezando por lo atrasado, durante un horizonte de 120 meses. No modifica intereses ni el libro. La última cuota programada no garantiza saldar deudas sin plazo. Las suscripciones se muestran también anualizadas a la tarifa actual.
- **Terceros.** Concentración, historial diario, tiempos de liquidación sin condonaciones y recuperación sobre el importe pactado. La cobertura adelantada es una aproximación por cuotas de terceros vencidas sin recuperar. No acredita que el banco haya recibido el pago.
- **Vacaciones.** En Liquidez se apartan pagos pendientes y vencidos sin depender de cobros. Se excluyen del libre los fondos de transporte y se usan una sola vez los sobres seleccionados para obligaciones actuales. Se cuentan meses completos hasta el fin elegido, máximo doce meses posteriores. Las provisiones de $100 para gastos pequeños, $100 de reserva y $100 flexibles son editables y no apartan dinero real. El periodo automático utiliza eventos sin clases del calendario. Puede cambiarse manualmente.
- **Puntuación experimental.** Media sin ponderar de los componentes con datos, acotados a 0–100. Se incluyen liquidez, margen mensual, excedente de ingreso habitual, pagos, independencia de cobros, sobres, evolución patrimonial, gasto hormiga, concentración por cuenta principal, crédito, reparto y metas. En vacaciones se omite el excedente. Niveles de 80, 60 y 40 puntos. Un historial incompleto, especialmente durante la migración, altera la puntuación. El semáforo del límite es independiente y cambia al 50, 75, 90 y por encima del 100 % por defecto.
- **Persistencia.** El límite, la marca extraordinary de cada ingreso y la fecha annualDate de la tarjeta viajan en el JSON. Usa la misma versión en los dispositivos antes de sincronizar esos campos opcionales. La selección de sobres, transporte, temporada, comparador, colores del semáforo por umbral y bloques se conserva por navegador y libro.

## 16.8.3 · Gastos hormiga, fugas y hábitos

En Más → Estadísticas abre Gastos hormiga, fugas y hábitos. El resumen también aparece en Balance general y en el informe del periodo. Elige una fecha final y un mes, 30 días, 3, 6 o 12 meses naturales o el historial. Los comparativos usan la misma cantidad de días inmediatamente anteriores.

- **Hormiga.** El criterio inicial toma compras propias de hasta $30 inclusive. Excluye por nombre transporte, educación, escuela, comisiones e intereses, además de renovaciones identificadas y cargos financieros. Se parte del consumo, por lo que no entran el principal prestado, los traspasos internos, pagos de tarjeta, ajustes y dinero ajeno. Las partes propias de una compra dividida se analizan individualmente. El umbral es una aproximación, sin cotejo automático contra el reparto. Toca una compra para cambiar su clasificación por partida, concepto, categoría exacta o fragmento. La última regla tiene prioridad, también en meses anteriores. Partidas idénticas del mismo movimiento comparten regla. La simulación de ahorro es solo visual.
- **Fugas.** Se suman únicamente ajustes Desconocido pendientes. La última comparación negativa por cuenta o grupo se presenta aparte si no hay una corrección coincidente desde entonces. La coincidencia usa fecha, importe y cuenta. No acredita la causa. Las pistas abarcan desde el último saldo directo coincidente anterior o 30 días, con hasta 12 coincidencias por lista y tres combinaciones entre los 35 gastos recientes. Revisa las pistas antes de actuar. Guardar una hipótesis conserva el saldo. Convertir reclasifica el movimiento por su importe íntegro. Vincular retira el ajuste repetido y cambia el saldo, previa confirmación. Explicar conserva el ajuste fuera del consumo. El historial del libro permite deshacer cambios.
- **Hábitos.** El cierre mensual resume lo registrado hasta la fecha seleccionada. La antigüedad media del dinero es una estimación global de consumo contra ingresos en orden de llegada. Los días sin registro pueden inflar las rachas. Los periodos escolares y excepciones determinan los días con clases. El tiempo de liquidación solo considera préstamos otorgados en el periodo y cubiertos sin condonación. Se sugieren plantillas tras tres compras con título coincidente. Los cambios requieren cinco compras en tres fechas previas. Se destacan categorías sin referencia, frecuencia o media duplicada y aumentos de al menos 50 % en el total.
- **Preferencias.** Solo está activo el aviso mensual de gastos hormiga, inicialmente $300. El umbral opcional de diferencias es $100. Son valores de prueba editables por navegador y libro. Las reglas e investigaciones viajan con el JSON en los campos opcionales antRules e investigations. Usa esta versión en ambos dispositivos antes de intercambiar libros que ya contengan esos campos. Las versiones anteriores pueden rechazar campos nuevos.

## 16.8.2 · Gráficas, comparaciones y mapa de calor

Abre Estadísticas → Gráficas. El panel interactivo aparece antes del informe mensual clásico. Ambos tienen filtros independientes. Panel permite elegir la gráfica principal y ocultar secciones. En Filtros puedes guardar combinaciones con nombre por libro en este navegador. Los favoritos conservan la fecha de referencia.

- **Ingresos y gastos.** Las barras comparan ingresos y gastos y la línea azul representa el neto. Toca la leyenda para ocultar series, un intervalo para consultar movimientos o el encabezado de fechas para elegir otro periodo. Puedes deslizar el encabezado o usar las flechas. La escala automática usa horas para un día, días para semana y mes, semanas para bimestre, meses para trimestre, semestre y año. Las operaciones sin hora se conservan en una columna independiente. El selector permite ajustar la escala.
- **Categorías.** Entra en una categoría desde su ficha para separar las subcategorías de los cargos directos. La vista plana mezcla todos los niveles. Otros agrupa participaciones estrictamente inferiores al umbral, inicialmente 5 %. Cero desactiva la agrupación. El radar representa los primeros diez grupos. La tabla conserva todos. La comparación de categorías usa el intervalo anterior y el historial mensual respeta los filtros.
- **Mapa.** El formato inicial es semestral. Un día pasado sin registros cuenta como día sin gasto. Se omiten fechas futuras. La vista de actividad usa el volumen directo de la cuenta, con transferencias. La ficha permite abrir el día en Calendario. El mapa admite hasta un año.
- **Evolución.** Hasta tres líneas de cierre. El dinero en resguardo se consulta por separado. La evolución y las proyecciones usan saldos completos y no se recortan por categorías, personas o tipos. La reconstrucción usa saldos iniciales y clasificación actuales. La precisión histórica depende de los movimientos registrados.
- **Recorrido.** El origen de los fondos es una distribución proporcional estimada. Se muestran importes de salida por cuenta y categoría, con saldo anterior necesario o remanente para equilibrar. El diagrama de compromisos identifica préstamos, tarjetas y suscripciones registrados. La cascada completa reconcilia saldo inicial y final. Con filtros o en Consumo parte de cero y presenta el cambio neto.
- **Comparaciones.** Las selecciones múltiples se combinan con O dentro de un filtro y Y entre filtros. La cuenta principal incluye apartados propios. Las compras divididas de flujo se separan por persona. Consumo solo incluye la parte propia. Los cargos o abonos entre cuentas propias no cambian el flujo global. La comparación entre periodos o semestres usa los intervalos elegidos.
- **Real y proyectado.** Se une el saldo de hoy con los dos escenarios de cobro de préstamos del calendario. El intervalo máximo es de tres años. La simulación no crea movimientos. Las gráficas se pueden ampliar, consultar en tabla y descargar en SVG. Ocultar montos suprime las cifras monetarias del gráfico y sus fichas. El archivo conserva la forma de las series y los nombres visibles.

## 16.8.1 · Estadísticas y balance general

En Balance y gráficas toca el intervalo para elegir fechas o una comparación. Al abrir se selecciona el mes actual hasta hoy. Los intervalos naturales completos se comparan contra el bloque anterior. Un intervalo parcial se compara con los días inmediatamente anteriores de igual duración. Las medias usan tres o seis meses completos anteriores al inicio, incluyendo meses sin registros. La opción Hoy usa un intervalo de igual duración que termina hoy. El porcentaje se omite si la referencia es cero.

- **Flujo de dinero.** Entradas y salidas de fondos propios, incluidos préstamos, cobros, pagos y disposiciones de crédito. Se excluyen movimientos de resguardo, transferencias internas, conciliaciones y registros por revisar. Las suscripciones muestran el consumo propio registrado en renovaciones. No se deben sumar de nuevo al total.
- **Consumo.** Usa el registro de la compra, desglosa comisiones y excluye capital de préstamos. La ficha de gasto muestra también las salidas del periodo. Cada gráfica mensual puede alternar entre flujo y consumo.
- **Patrimonio.** Propio más saldos a favor en tarjetas y cuentas por cobrar menos deuda. La vista conservadora descuenta todos los cobros y la ponderada reconoce inicialmente el 75 % de ellos. Personalizar cambia este porcentaje sin modificar el límite de compromisos. La gráfica presenta seis cierres estimados.
- **Disponible.** Propio menos reservas. Con $500 propios y $150 reservados son $350 disponibles. Un vencimiento de $100 dentro del mes deja $250 en Tras compromisos. Los pendientes se calculan con vencimientos y renovaciones hasta el final del mes de corte, incluidos atrasos. Ahorro suma las cuentas de tipo Ahorro y sus subcuentas. Puede coincidir con reservas, transporte o metas.
- **Cuentas.** Las tarjetas muestran saldos directos. Abre los apartados para consultar el grupo. La ficha incluye evolución por fechas de actividad, movimientos, conciliaciones y peso sobre el dinero propio. Institución usa el emisor de la tarjeta o el nombre de la cuenta principal. Los resguardos están separados. El ranking de rendimientos usa ingresos registrados en Rendimientos o sus subcategorías. Su creación es explícita.
- **Histórico.** Se reconstruye con los movimientos fechados y saldos iniciales. Las clasificaciones, límites y condiciones editables usan la información disponible hoy. Los datos anteriores a una migración incompleta son estimaciones. El bloque de metas activas, los ajustes de transporte y el ratio mensual muestran la situación actual. Las gráficas tienen su propio selector mensual.
- **Preferencias.** Orden por arrastre o flechas, visibles, favoritos, perspectiva y vista de cuentas se guardan por libro en el navegador. Los importes de las fichas aclaran los cálculos. Los datos operativos no cambian al consultar estadísticas.


## 16.7.3 · Cierres mensuales y compras simuladas

En Proyecciones abre **Ver cierres y simular una compra**. En Calendario encontrarás la misma consulta debajo del resumen. Al abrir se calcula desde el saldo propio de hoy, incluidas reservas y sin dinero ajeno, hasta el cierre semestral. En junio y diciembre se propone el cierre del siguiente semestre. También puedes elegir el final de un periodo activo, un mes, seis meses, un año o una fecha concreta.

- **Cobros.** Nada, la mitad y todo comparan cobros de préstamos. Por defecto se usa 0 %, igual que Calendario. Los vencidos y sin plazo solo se proyectan al indicar una fecha. El resto de las entradas conserva sus importes. Los días transcurridos ya están en el saldo actual.
- **Compra.** En Opciones introduce el total final, con cargos incluidos, de uno a 120 pagos y la fecha de la primera salida. Un solo pago representa contado. Las cuotas mantienen el día original, ajustado en meses cortos. Los centavos sobrantes se reparten desde la primera cuota. Se informa el saldo sin compra y lo que quedaría pendiente después del horizonte. La prueba se descarta al cerrar.
- **Meses.** Las barras representan la magnitud del saldo al cierre. Abre un mes para revisar entradas, salidas y días con actividad prevista. El primer y último mes pueden ser parciales. El margen utiliza los compromisos ponderados del mes completo más las cuotas simuladas dentro del horizonte. El primer saldo negativo y el mínimo corresponden a cierres diarios futuros. La consulta no genera movimientos ni calcula intereses.
- **Escenarios guardados.** Cuando hay periodos activos, un escenario nuevo toma los ingresos de Calendario. También se puede simular un ingreso manual o combinar ambas fuentes. En el modo combinado, el periodo escolar sustituye al ingreso manual en las fechas coincidentes y los periodos generales se añaden. Los escenarios anteriores conservan el modo combinado. El resumen del formulario usa la fuente elegida. Los días recurrentes previos al primer mes simulado y posteriores a hoy se incluyen en el saldo de apertura.


## 16.7.2 · Periodos e ingresos recurrentes

En Calendario abre **Periodos e ingresos recurrentes**. También puedes consultar el módulo desde Proyecciones y Estadísticas. Balance muestra el acceso de hoy dentro de Registro rápido si activaste el bloque.

- Crea un periodo escolar o general. Por defecto son 16 semanas desde la fecha indicada, lunes a viernes, ingreso de $50 y transporte de $10. También admite fechas inclusivas, importes por día y copia de un periodo sin sus excepciones ni registros. El límite por periodo es de 104 semanas o 732 días por fechas.
- La confirmación diaria permite modificar el importe, confirmar ambas operaciones o solo una, y marcar asistencia. Para un adelanto abre la fecha de asistencia y marca que recibiste el dinero el día anterior. La entrada conserva la fecha real y el transporte se confirma al asistir. Los importes confirmados reemplazan la previsión. Un monto menor no genera una deuda.
- Las plantillas aportan valores iniciales y título. Las coincidencias manuales usan tipo, fecha y categoría, además de la cuenta admitida para gastos. Elige el movimiento o crea otro deliberadamente. Para eliminar un movimiento vinculado, desvincula el día primero y vuelve a asociar los que quieras conservar. Los lotes generan movimientos individuales, se detienen ante posibles duplicados o cuentas ambiguas y se guardan como un cambio.
- El modo automático requiere habilitación en cada navegador. Al abrir la aplicación con un libro activo solo intenta el día actual. Si encuentra coincidencias, requiere revisión. No corre en segundo plano. Los días pasados se revisan en Pendientes. En modo manual solo se vinculan movimientos existentes.
- Se pueden aplicar excepciones por día, intervalo o selección múltiple. Las excepciones explícitas prevalecen sobre eventos personales sin clases. Los periodos generales continúan durante las vacaciones. En Proyecciones el periodo escolar sustituye al cálculo escolar del simulador en las fechas comunes. Los periodos adicionales se suman. En el cierre futuro del calendario se incluyen pendientes de hoy desde mañana si no hay coincidencias.
- Libre descuenta el transporte confirmado que sale del ingreso diario. Con fondo separado, los gastos reducen el saldo propio global y el fondo, conservando libre el ingreso. Se usan los saldos directos de las cuentas dedicadas, incluyendo aportaciones. El porcentaje es gasto registrado del periodo dividido entre ese gasto más saldo actual. La cobertura sigue el orden de los viajes pendientes sin asumir recargas. La pérdida por ausencia cuenta días ya pasados o actuales con ingreso suspendido y sin asistencia prevista.
- Al cerrar, revisa el resumen y confirma el archivo. La proyección omite periodos cerrados. Pueden reabrirse. La programación y los vínculos se guardan en el campo opcional periods del libro. Usa la misma versión en tus dispositivos antes de intercambiar libros que ya incluyan periodos.


## 16.7.1 · Calendario financiero

La vista inicial es el mes actual. Cambia de periodo con las flechas o desliza horizontalmente en la cuadrícula. Semana respeta el día inicial configurado. Semestre usa enero–junio y julio–diciembre. Toca un mes para abrirlo, el título para saltar a otro mes o «Ir a fecha» para abrir un día.

- En móvil se muestra el neto diario y en escritorio las entradas y salidas. Los puntos distinguen ingresos, gastos, transferencias, pendientes, metas, avisos y eventos cubiertos. El detalle se abre abajo en móvil y a la derecha en escritorio.
- Un abono anticipado figura en la fecha real. «Cubierto» en el vencimiento es una referencia opcional sin efecto en los totales. Un pago parcial deja pendiente la diferencia. Los vencidos conservan su fecha y se reúnen en el encabezado.
- Los filtros afectan eventos e importes registrados. Los saldos usan el libro completo y solo dinero propio. Un ajuste puede modificar el saldo aunque no aparezca como actividad. Se excluyen movimientos ajenos, conciliaciones, rondas y recordatorios independientes.
- Desde un día pasado o actual puedes abrir los formularios de movimientos, préstamos, abonos y suscripciones. La conciliación compara con el saldo actual y se abre desde Hoy.
- Las previsiones se guardan en calendarPlans, opcional para libros anteriores. Un evento personal necesita presupuesto o días sin clases. El costo se aplica una vez al inicio. «Sin clases» interrumpe el ingreso y transporte escolar en Proyecciones. Registrar un movimiento y vincularlo al evento retira la previsión del cálculo. Eliminar la previsión conserva el movimiento.
- El cierre proyectado usa hasta 120 meses, sin suponer cobros futuros de préstamos ni ingresos escolares automáticos. El cálculo hacia adelante incluye las previsiones y renovaciones de hoy pendientes desde mañana, respetando el vencimiento de la tarjeta. Los importes vencidos de préstamos y tarjetas se descuentan al iniciar la proyección. Los eventos personales anteriores sin confirmar quedan para revisión. Las metas por sí solas no generan gastos.


## 16.6.4 · Estimaciones, historial y estadísticas de metas

En **Metas y deseos** abre **Resumen y compras posibles**. Es una consulta. No crea movimientos, reserva dinero ni modifica las metas.

- **Tarjetas y detalle.** La fecha principal usa el avance neto de los últimos 28 días con al menos dos fechas. En su ausencia usa las rondas futuras del destino vinculado, con días de referencia 1, 8, 15 y 22. El cálculo descuenta marcas existentes, omite meses cerrados y supone que R4 se repite en meses sin guardar. Busca hasta diez años. Con fecha deseada, divide lo pendiente entre las semanas restantes, incluyendo la semana parcial y redondeando al centavo superior. Una fecha vencida no genera cuotas negativas.
- **Precio.** Al crear o editar una compra introduce el precio observado y, opcionalmente, el precio al que te interesaría comprar. Las tarjetas destacan cuando el precio registrado es igual o inferior. Detalles muestra los extremos observados. El historial registra los cambios introducidos a mano. No se consultan tiendas automáticamente.
- **Historial.** Incluye aportaciones, retiros, precios, fecha deseada, fuentes, notas y cumplimiento. Los movimientos de cuentas se calculan con las asignaciones actuales. No registra cambios de prioridad ni pausas. Compras conserva su desglose, abonos y datos anteriores de la meta.
- **Resumen.** El ahorro en cuentas y el avance manual o de reparto se muestran por separado. Tras 60 días sin avance se señala una meta activa incompleta con una fecha de referencia. La duración media usa la primera activación conocida y la adquisición o cumplimiento. Se agrupa por año del logro y cada compra mixta cuenta una vez como financiada. El ahorro frente a la estimación suma diferencias positivas entre el objetivo y el costo personal con cargos, excluyendo regalos. Las metas antiguas sin fecha de cierre aparecen aparte.
- **Margen.** Se excluyen saldos ajenos, crédito, dinero reservado y asignaciones de cuentas activas. Se descuentan las renovaciones pendientes del mes hasta hoy y los pagos previstos por Proyecciones hasta el final del mes siguiente. Se conserva el mínimo diario. Por defecto no se anticipan ingresos ni cobros. Puedes elegir un escenario local que cubra ambos meses para incluir sus supuestos. No descuenta aportaciones manuales, gastos imprevistos ni deudas sin fecha. Revisa esas cantidades antes de gastar.
- **Cada opción por separado.** Dos deseos que aparecen juntos podrían superar el margen al comprarlos a la vez. Para estimar cuándo cubrir una meta vinculada se usa el faltante. Para una meta manual se exige el importe total por posible solapamiento con el saldo actual.
- **Compatibilidad.** Los campos opcionales de respaldo son `createdOn`, `startedOn`, `finishedOn`, `buyAt` y `changes`. Se conservan registros antiguos sin reconstruir fechas desconocidas. Utiliza copias de prueba en versiones compatibles.

## 16.6.3 · Compras, regalos y pagos pendientes

En Metas y deseos elige **Adquirir**. En cuadrícula con varias tarjetas, abre **Detalles**. En Compras verás qué has adquirido y qué saldo queda por pagar. La adquisición libera un espacio de meta activa. Los pagos de tarjeta y préstamo se actualizan desde sus movimientos.

- **Me lo regalaron** pide fecha, admite descripción y segunda mano, y no registra gastos ni ingresos. Puedes conservar el nombre general de la meta y detallar el modelo en Producto y condición.
- **Contado** admite uno o varios gastos propios ya registrados. En **Mixta** puedes combinar esos gastos con una fuente de crédito. Para un préstamo en efectivo o una disposición se vincula el gasto completo. Para el cargo directo se agrega solo lo pagado por separado. Un movimiento nuevo permanece aunque canceles el vínculo.
- **Compra dividida** muestra tu parte y la de otras personas. El saldo con el banco incluye todas las partes pendientes. Las cuotas se agrupan por periodo. Cobrar a otra persona no liquida una cuota bancaria.
- El comparativo descuenta del precio estimado el costo con cargos menos el importe base de terceros. Cuando hay diferencia favorable y la deuda está liquidada, puedes revisar una nueva asignación si quedan metas activas, dejar los fondos donde están o preparar una transferencia desde un apartado vinculado al disponible en Desglose e historial. La transferencia propuesta se limita al saldo positivo sin asignar y requiere guardar el movimiento. La diferencia de precio no es dinero nuevo.
- Liquidar deuda, Servicio y Personalizada son tipos de seguimiento de ahorro. Cumplir una meta de deuda no registra un abono. El abono se registra en Deudas.
- Los campos opcionales de adquisición son `gift`, `product`, `used` y `more`. Los vínculos anteriores siguen funcionando. Prueba con una copia antes de intercambiar archivos con otra versión.

## 16.6.2 · Ahorro y fuentes de una meta

En **Metas y deseos → Activas → Asignar ahorro**, selecciona la cuenta que contiene el dinero. Revisa la propuesta antes de guardar. La distribución por prioridad asigna tres partes por meta alta, dos por media y una por baja. La opción secuencial completa primero la de mayor prioridad. Ambas respetan el faltante y dejan sin asignar lo que sobre. Para asignar a una meta concreta usa Editar → Seguimiento.

- Cada fuente usa una cantidad fija en centavos o un porcentaje en centésimas de punto. Cada cuenta aporta su saldo directo positivo. Los apartados se eligen por separado. Añadir un sobre incorpora sus integrantes actuales una sola vez. Cambiar después la composición del sobre no cambia esas fuentes.
- Los porcentajes se calculan sobre el saldo directo, redondeados hacia abajo al centavo. Después se cubren importes fijos por prioridad. Si se retiran fondos, un importe fijo vuelve a cubrirse al recuperar el saldo. Una asignación no crea transferencias, no modifica el disponible global ni descuenta compromisos futuros. Los fondos de terceros y el crédito quedan fuera.
- La vista previa de Asignar ahorro excluye metas con historial manual, seguimiento solo por reparto o un porcentaje de la cuenta elegida. Para una meta vinculada a cuentas, Mi reparto solo sirve de referencia. Los libros anteriores conservan su vínculo completo hasta que se edite. Para nuevas fuentes debe indicarse el monto o porcentaje explícitamente.
- Al guardar movimientos que reducen el ahorro neto de una meta activa se pide confirmación. El historial calcula el impacto de los movimientos con las reglas actuales, usando concepto, nota o categoría. Si cambias las asignaciones se recalcula. No constituye una bitácora histórica de reglas.
- El respaldo incorpora el campo opcional `goals[].sources`. La primera fuente figura en `account` como destino predeterminado. Para probar esta beta usa una copia de tu libro y mantén la sincronización separada de versiones anteriores.

## 16.6.1 · Organizar metas y deseos

Abre **Metas y deseos → + Deseo**. Basta el nombre para guardar una idea. Añade el propósito, importe, nivel, número y fecha deseada cuando los conozcas. Desde $500 se sugiere activarla y puedes decidirlo también para compras escolares menores. Hay cinco espacios activos. Volver a Deseos conserva las aportaciones y saca la meta de las sugerencias del reparto. El archivo distingue entre descartadas, archivadas y cumplidas.

- La cuadrícula es inicial en móvil y la lista en escritorio. Este navegador recuerda la última vista. En cuadrícula con varias tarjetas, abre Detalles para editar y consultar las acciones secundarias.
- Personalizar y organizar permite añadir una colección, hasta dos etiquetas del catálogo, emoji, color, tienda y enlace. La búsqueda funciona por nombre, finalidad, notas, tienda, colección o etiqueta dentro de la pestaña. Las compras vinculadas conservan su vista financiera.
- Se ordena primero por nivel y luego por número. Arrastra desde ⠿ dentro del mismo nivel o pulsa Subir y Bajar en Detalles. La búsqueda debe estar vacía para reordenar. Los libros sin nivel se tratan como Media.
- La fecha deseada es opcional. El historial de precios registra los importes introducidos desde esta versión. Vincular una compra no añade un precio artificial. Los campos nuevos son opcionales. Para intercambiar respaldos con nuevos campos usa versiones compatibles en ambos dispositivos.

## 16.5.4 · Cierre mensual e historial de repartos

En Sobres → Mi reparto, abre un mes guardado y elige **Revisar y cerrar mes**. Puedes probarlo en la demo de enero, que simula el 31 de enero sin guardar en el libro. Despliega cada ronda para consultar lo reunido frente al objetivo.

- El cierre es manual y reversible para meses actuales y anteriores. Se puede cerrar con pendientes. El historial muestra los meses guardados del más reciente al más antiguo. Las propuestas sin guardar quedan fuera.
- Una ronda completa requiere cubrir cada destino. El dinero de más en un destino no completa otro automáticamente. El cierre conserva las casillas y los importes originales y no genera movimientos.
- **Ver el mes siguiente** abre el reparto existente o una propuesta basada en R4. **Copiar cuatro rondas** guarda cada objetivo con avance cero, solo si el mes siguiente aún no está guardado. Si cambian tus deudas, usa la sugerencia del nuevo mes.
- El JSON guarda la fecha de cierre en el campo opcional `cycles[].closedOn`. Los libros anteriores se leen como abiertos. Al reabrir se elimina esa fecha y se habilita la edición. El historial muestra el estado actual de cada mes, sin conservar versiones sucesivas de un mismo cierre.

## 16.5.3 · Reparto sugerido

En Sobres → Mi reparto, selecciona el mes y pulsa **Sugerir reparto del mes**. Para probar con datos ficticios elige **Probar reparto de enero → Probar sugerencia con deudas y metas**. En ese escenario hay $250 por ronda, $100 de tarjeta, $158 de préstamo, $242 de suscripciones y $140 para una meta cada mes. Quedan $90 por ronda. El ejemplo nunca se guarda.

- Se consultan los vencimientos pendientes de préstamos y tarjetas, incluidos los atrasos en el mes actual. Los cobros a favor quedan fuera. Los préstamos sin fecha quedan a elección del usuario. Las reglas fijas configuradas se suman por separado, por lo que conviene comprobar que no repitan un servicio.
- Los servicios se agrupan por sus vínculos de reparto, con reservas explícitas de anualidades y redondeos existentes. Una suscripción ordinaria a crédito se sugiere en el mes de pago estimado. Si ya se registró, cuenta el cargo real pendiente de la tarjeta. El indicador de compromisos usa la ponderación habitual. No reduce el pago exigible a la tarjeta.
- Para cada meta activa con fecha se divide el faltante actual entre los meses desde el elegido hasta el deseado, ambos incluidos. Las metas sin fecha y los destinos adicionales de la plantilla anterior empiezan en cero. Los saldos de sobres se consultan como referencia. Puedes ajustar cada importe en la propuesta sin modificar los movimientos originales.
- El redondeo es hacia arriba por destino y ronda. En centavos se reparten los residuos entre las rondas menos cargadas. El sobrante va a Gasto libre. Es una distribución uniforme y no garantiza liquidez el día del vencimiento.
- Solo se aplica a un mes actual o futuro sin marcas. Una plantilla guardada requiere confirmación para sustituirse. Se conservan los vínculos del mes. No se crean movimientos, vínculos nuevos ni pagos. Las cuatro rondas comienzan con avances en cero. Después de aplicar se puede editar cada ronda por separado.

## 16.5.2 · Mi reparto

Abre Sobres → Mi reparto → Probar reparto de enero. La demo en memoria usa cuatro rondas ficticias de $250. En la primera hay $120 para Sobre 120, $50 para Suscripciones y $40 para Ahorro. Redistribuye $5 de Ahorro a Suscripciones, suma $5.50 y marca Gasto libre. Las otras rondas permanecen vacías. Salir descarta la demo. Las dos demos de Sobres son independientes.

- Al crear una plantilla puedes partir del ejemplo general o del de enero. El de enero propone $120, $60.50, $35 y $34.50 por ronda. Al guardar se crean cuatro rondas vacías. No se agregan movimientos ni se transfieren fondos.
- Toca una casilla para completar un destino o desmarcarlo. Toca el importe para sumar un abono, cambiar el total o retirar una parte. Redistribuir mueve una cantidad ya reunida entre destinos de la misma ronda, con vista previa. Las metas que siguen el reparto reflejan las nuevas marcas.
- Editar plantilla permite cambiar una ronda, esa ronda y las siguientes, o todo el mes. El editor muestra el total mensual proyectado y protege los destinos con aportaciones. La primera ronda ofrece dos opciones porque aplicar desde ella equivale al mes completo.
- Si no has guardado el mes, se propone repetir la última ronda anterior. Copiar otro mes permite conservar las cuatro distribuciones distintas del mes elegido, con los avances en cero. El destino debe estar sin avances. Los vínculos con suscripciones del mes de destino se conservan.
- Se reutiliza el formato de ciclos existente. La redistribución conserva el total de la ronda y respeta los saldos de las cuentas y los sobres.

## 16.5.1 · Sobres y saldos

Abre Sobres → Sobres y saldos → Probar con $250. La demo de enero de 2027 usa un libro de ejemplo en memoria que se descarta al salir. No se guarda, exporta ni sincroniza. Comienza con $70 físicos y $50 digitales en Sobre 120, $50 en Suscripciones, $40 en Ahorro y $40 libres. La referencia de suscripciones es $242 entre cuatro rondas. Prueba mover $10.50 del efectivo libre a Suscripciones o trasladar $20 entre los apartados de Sobre 120.

- Cada sobre agrupa cuentas o subcuentas propias reservadas y activas. Para incluir el saldo directo de una cuenta, primero debe estar excluida del disponible. Los importes de apartados hijos se contabilizan por separado. La ubicación se clasifica por la naturaleza de la cuenta principal. Efectivo se muestra como físico y el resto como digital.
- El objetivo opcional de saldo se conserva en `envelopeTargets` por nombre de sobre y en centavos. Desde Editar sobre se puede renombrar, cambiar el objetivo o vaciarlo para dejar de comparar. El objetivo acompaña al nuevo nombre y se elimina al desagrupar. Los respaldos antiguos no necesitan objetivos.
- El avance mide el dinero que hay ahora. Al gastar puede bajar. Los sobrantes de un sobre no cancelan automáticamente los faltantes de otro. Mi reparto conserva sus casillas y rondas de forma independiente.
- Mover abre una vista previa y luego el formulario de transferencia. Solo el guardado final crea un movimiento. Dentro del mismo sobre cambia la ubicación. Entre sobres cambian ambos saldos. Las disposiciones de tarjeta a un apartado pasan por la validación del crédito.
- Actualiza ambos dispositivos antes de sincronizar libros con objetivos de saldo.

## Beta 1.7 · Metas y compras

En Metas y deseos, **Adquirir** permite elegir contado, tarjeta, préstamo o compra mixta. El botón **Cumplir** conserva el cierre sencillo. Una compra ya cerrada puede vincularse desde Archivo. Las compras vinculadas se consultan en Compras, incluidas las liquidadas. No ocupan plazas de ahorro ni aparecen como compras futuras en las simulaciones.

- Cada meta guarda solo referencias en `acquisition`. El campo `expense` identifica un gasto propio de contado y `source` el cargo en tarjeta o préstamo recibido. No se reutiliza un movimiento en otra meta. Antes de borrar un movimiento vinculado, usa Desvincular para devolver la meta a Deseos. El libro conserva los movimientos.
- Si pagaste con tarjeta o con una compra financiada, la operación ya representa el precio. Puedes sumar un segundo gasto propio si pagaste un anticipo. Si retiraste crédito o recibiste un préstamo en dinero, vincula también el gasto completo. El precio será el importe de ese gasto y los recursos propios serán la diferencia frente al principal recibido.
- Elige operaciones completas destinadas a una sola compra. Se admite una fuente de financiamiento y un gasto de contado como máximo. No se prorratean compras divididas, resguardos ni suscripciones. El editor de movimientos y el de préstamos guardan cada operación nueva por separado. Cancelar la vinculación no deshace esos registros.
- La adquisición representa la compra realizada. La liquidación se calcula como (costo total − pendiente) / costo total, incluyendo cargos y el aporte inicial. Las cuotas solo cuentan cuando quedan cubiertas. Para tarjeta se consultan las cuotas del cargo original y sus abonos aplicados, para préstamos se usa el historial hasta hoy y se cubre primero el contrato original. Las ampliaciones posteriores se excluyen del precio.
- Ejemplo con $1,000 de precio y $600 a seis meses sin intereses. Dos cuotas de $100 cubiertas dejan $400 por pagar, con 100 % adquirido y 60 % liquidado. La hoja de compras y sus porcentajes de financiamiento se basan en el precio original sin cargos posteriores.
- Los libros anteriores siguen siendo válidos. Para compartir los vínculos por Gist o respaldo, usa esta versión o una posterior en todos los dispositivos.

## Beta 1.6 · 16.3.5 · Disposiciones de crédito y metas

Esta revisión incorpora las suscripciones de 16.4.4. El número 16.3.5 identifica el módulo de tarjetas.

- Desde Tarjetas → Transferir o retirar o desde Movimientos → Transferencia, selecciona una tarjeta activa como origen. El destino puede ser una cuenta propia, efectivo o un resguardo ajeno. No se permite otra tarjeta. El resguardo requiere confirmar el cambio de propietario y no genera préstamo automático.
- La cuenta de destino recibe el importe capturado. El cargo consume saldo a favor o genera deuda en la tarjeta. El capital transferido no suma ingresos ni gastos. Solo los cargos financieros entran en gastos. Por defecto se aplica al corte correspondiente a la fecha. Se admiten mensualidades con o sin intereses.
- En Datos opcionales de la tarjeta, drawFee guarda una comisión fija en centavos o un porcentaje en centésimas de punto porcentual. Se redondea al centavo y se puede sustituir por un monto en cada movimiento. En meses con intereses, captura el total sin la comisión. Se distribuye el cargo completo entre las cuotas. terms.fee incluye intereses y comisión, terms.commission identifica la parte de comisión. count = 1 solo se admite en disposiciones con comisión al contado.
- En Metas → Seguimiento elige saldo directo de una cuenta o subcuenta propia. Se excluyen apartados hijos, resguardos y tarjetas. Solo una meta activa por saldo. Al alcanzar el objetivo, pulsa Cumplir antes de registrar la compra. La cifra queda guardada en final y la operación de compra se registra aparte. Alcanzar el importe con crédito no reduce la deuda.
- Los libros anteriores conservan sus vínculos. Para abrir un respaldo con disposiciones, actualiza los dispositivos a esta versión antes de sincronizar.

## Beta 1.5 · 16.4.4 · Suscripciones, avisos y simulación

En **Suscripciones** revisa el resumen del mes elegido y los próximos cobros desde hoy. Las tarjetas agrupan los periodos de cada servicio. Ábrelas para confirmar, editar o consultar el historial. La lista y la cuadrícula se recuerdan en este navegador.

- En **Icono y recordatorios** elige detección por nombre, insignia del catálogo, iniciales o emoji. Configura el emoji y color en Personalización. El catálogo incluye marcas de entretenimiento, productividad, plataformas, telefonía y comercio. Incluye trazados SVG de Simple Icons 15.22.0 y 11.15.0 (CC0, https://simpleicons.org) e insignias tipográficas para Meli+, Telcel, Telmex, Disney+ y Starlink. Funciona sin consultar servicios externos.
- Los avisos aparecen en Balance, Suscripciones y Calendario. El filtro Avisos permite revisar fechas sin sumar gastos. Se anticipan tres días al cobro, cambio de precio o último día gratuito. La cancelación manual se recuerda siete y tres días antes y el mismo día. Puedes personalizar estos intervalos entre cero y treinta días o vaciarlos. No se envían notificaciones del sistema ni se cancelan contratos.
- **Análisis rápido** muestra equivalentes a la tarifa del cierre del mes elegido. Un año equivalente supone mantener el precio y la frecuencia durante todo el año. Los registros y la estimación de periodos anteriores a YESS se muestran por separado. Al simular una baja, los cobros evitados a 365 días consideran pagos ya registrados, omisiones, promociones y fechas de finalización. El porcentaje representa la parte del límite atribuible a suscripciones antes de otras deudas.
- En **Proyecciones → Crear o editar escenario → Simular cancelaciones** elige una fecha para cada baja. El escenario compara el saldo final con el que tendrías manteniendo los servicios. Se conservan los pagos ya registrados y los vencimientos de compras con tarjeta. Los escenarios se guardan en el navegador y no modifican el libro ni sus repartos.
- El respaldo del servicio admite los campos opcionales `logo`, `noticeDays` y `cancelDays`. Prueba la versión con un libro independiente del Gist de producción.
## Beta 1.4 · 16.4.3 · Suscripciones y reparto

Abre **Preparar reparto** desde Suscripciones o desde Sobres → Reparto. Se propone el próximo mes o el mes futuro seleccionado. Elige un destino de la plantilla, todas las suscripciones o una selección y el redondeo hacia arriba. Revisa los importes antes de aplicar. YESS suma los conceptos antes de dividir entre cuatro y redondear. El importe exacto se redondea hacia arriba al centavo para evitar faltantes.

- Las propuestas solo se ven al abrir el panel. Aplicar actualiza las cuatro rondas futuras del destino. Los meses con avances están protegidos. Desvincular conserva los importes. No se generan transferencias. Para usar varios grupos, prepara primero los destinos en la plantilla y evita repetir servicios.
- Para una anualidad se busca la siguiente renovación pendiente. Se descuenta solo lo asignado a ese servicio y fecha en el apartado elegido. Se divide el faltante entre los meses desde el reparto hasta el cobro, excluyendo el mes del cargo y con un mínimo de uno. Se propone una reserva por servicio, en un apartado. Si el saldo cambia, revisa la asignación al preparar el mes siguiente. La suma de las asignaciones para un apartado no puede superar su saldo al aplicar la propuesta.
- **Compartir suscripción** admite importes ajenos fijos o porcentajes. El resto te corresponde. La renovación registra una compra dividida con cuentas por cobrar. Puedes reunir el pago completo, solo tu parte o tu parte más la proporción ponderada. Esta elección cambia el reparto. Para el límite personal, una compra con tarjeta conserva el peso bancario de cada persona. Un pago dividido de contado cuenta por tu parte.
- Si otra persona cubre el servicio, elige **Pagan por mí · crear deuda** para registrar tu parte sin movimiento de efectivo. Se registra una cuota por ese importe con la fecha indicada. El gasto directo se usa cuando entregas el dinero al registrar.
- Las reglas opcionales viven en `subscriptions[].sharing` y `cycles[].links`. Los importes están en centavos y los porcentajes en centésimas de punto porcentual. Usa una copia independiente para probar. Las versiones anteriores pueden rechazar un libro con estos campos.
## Beta 1.3 · 16.4.2 · Renovaciones e historial

En **Más → Suscripciones** abre **Historial y pendientes**. La lista reúne las versiones de un servicio, ordena los pendientes por fecha y distingue la renovación prevista del pago real. Los pagos de tarjeta muestran corte y vencimiento según la fecha de compra. Un pago anticipado o atrasado conserva la próxima fecha de renovación.

- Para pagar varios periodos, márcalos, indica la fecha real y revisa sus importes y cuentas. Se guarda un movimiento por periodo en una misma operación. Si un importe falla, se rechaza todo el conjunto. Para cambiar de cuenta, pagar por otra persona o vincular un movimiento existente, abre el periodo y regístralo individualmente.
- **Omitir** permite dejar una nota y distinguir omisión, pago externo o periodo gratuito. Se retira la previsión sin generar movimientos. **Reactivar** recupera la previsión y requiere confirmación manual.
- **Preparar para confirmar** es la opción inicial. **Solo recordar** deja el importe en blanco. Los avisos se ven dentro de la aplicación.
- **Registrar automáticamente** admite importes fijos con autorización por navegador y libro. Se ejecuta al guardar la regla, al abrir YESS y al entrar en Suscripciones. Solo crea registros locales desde la activación. No ejecuta cobros bancarios. Los posibles duplicados de la misma fecha, cuenta, sentido e importe quedan pendientes. Cada ejecución procesa hasta 60 registros automáticos. Tras revertir o desvincular un movimiento, el periodo queda en revisión manual.
- La autorización local se guarda fuera del JSON y de Gist. Sincroniza antes de cambiar de equipo. Dos copias desconectadas que se modifican de forma independiente todavía pueden generar conflictos. La prueba de esta versión debe utilizar un libro separado del Gist de producción.

El esquema conserva las claves de renovación existentes. Cada servicio puede incorporar `action`, `autoFrom`, `exceptions` y `holds`. Las notas de omisión se incluyen en el respaldo del libro.

## Beta 1.2 · 16.4.1 · Administración de suscripciones

En **Más → Suscripciones** elige un mes y pulsa **Editar**. También puedes editar después de registrar un pago o en un mes sin cargo. Busca los servicios fuera del mes en **Otros servicios**. La próxima renovación indica desde cuándo aplican las nuevas condiciones. Comprueba esa fecha antes de guardar. Los cargos ya registrados conservan el título, importe, cuenta y categoría originales.

- Selecciona suscripción, servicio, membresía, gasto o ingreso recurrente. Los ingresos previstos aparecen como cobros y quedan fuera del límite de gastos. Cada operación requiere confirmación.
- La frecuencia inicial es mensual. Quincenal significa cada 15 días. Los intervalos personalizados admiten días, semanas y meses. Una membresía de 12 mensualidades usa frecuencia mensual y un último mes de pago. Un cargo único por año usa frecuencia anual.
- En **Estado, importe variable y cancelación**, la cancelación manual es la opción inicial. Una fecha de cancelación marca el servicio como pendiente y mantiene las previsiones. Confirma con el proveedor y cambia el estado a Cancelada. Fin automático y Último mes de pago incluyen el mes elegido en el calendario. La pausa suspende los próximos cobros. Para reanudar elige Activa y revisa la próxima fecha.
- En **Variable**, indica un importe estimado para planear. Manual deja el campo en blanco al confirmar. Último importe y Promedio usan los pagos registrados de la serie.
- En **Promociones, precios y personalización**, el último día gratuito está incluido. El precio base es el que pagarás al terminar la prueba. Para un descuento temporal, indica el precio promocional como base y programa el precio posterior. En **Precios y detalles** puedes consultar las variaciones y su equivalente mensual y anual estimado.
- Cada versión conserva su identificador. Las ediciones comparten el campo opcional `series`, con `until` como límite exclusivo de la versión anterior. El campo `renewal.period` conserva YYYY-MM en frecuencias mensuales y usa YYYY-MM-DD en intervalos de días. Las versiones anteriores de YESS pueden rechazar estos campos nuevos. Prueba con datos ficticios o con una copia independiente, sin vincular el Gist habitual.

## Despliegue y uso diario

La rama de producción es `main`. La rama de pruebas es `develop/yess-v4`. Netlify usa la configuración de la raíz, Node 24, base `yess-v4`, comando `npm run build` y carpeta de publicación `dist`. El código Blazor anterior se conserva en `legacy/yess-v3`. Para volver al sitio anterior, restaura un despliegue anterior de Netlify. Conserva por separado las exportaciones de cada versión.

Abre [Balance](https://yessmv.netlify.app/) o [Movimientos](https://yessmv.netlify.app/movimientos). Espera a ver «Disponible sin conexión» antes de desconectarte. Si ya tenías la PWA anterior, cierra todas sus ventanas y vuelve a abrirla con conexión. Las actualizaciones esperan al cierre de las ventanas activas. El icono de instalación usa Zafiro y el logotipo de la interfaz cambia con el tema.

Los libros quedan en IndexedDB por navegador y origen. Un perfil nuevo inicia un libro vacío. Exporta un JSON desde el HTML que usabas antes. Importa el archivo en un libro separado y verifica saldos, préstamos y tarjetas antes de usarlo como principal. Evita borrar el almacenamiento del sitio. La caché de la PWA incluye únicamente la interfaz. Gist necesita conexión. El despliegue no contiene libros personales ni credenciales.

## 17.1 · Validar la sincronización entre PC y celular

Abre **Configuración → Sincronización · GitHub Gist → 17.1 · Probar PC ↔ celular** con conexión a internet. Usa la misma cuenta de GitHub con permiso de lectura y escritura de Gists en ambos equipos. Puedes usar el token de Sincronización si ya está disponible o introducir uno en el campo de prueba. Este último se limpia al cerrar el diálogo. Mantén los tokens fuera de mensajes y capturas.

1. En PC, pulsa **Crear prueba**. YESS crea un Gist secreto «YESS 4 · Prueba 17.1» con un ingreso ficticio de $50. Tras leerlo y descifrarlo, muestra el código. Cópialo al celular por un medio privado. Incluye el ID y la clave exclusiva de la prueba.
2. En el celular, elige **Responder desde el celular**, pega el código y pulsa **Responder**. YESS registra un gasto ficticio de $10 y comprueba la copia remota. Repetir el paso conserva un solo gasto.
3. En el mismo navegador de la PC, pulsa **Comprobar respuesta**. Si recargaste, selecciona el paso 3 y pega el código. El resultado válido es **Ida y vuelta confirmada** con $40 y ambos movimientos intactos. Si sigue en $50, aún falta la respuesta.
4. Abre el enlace al Gist de prueba y elimínalo en GitHub cuando termines. El libro personal y su configuración quedan separados. En la PC se conserva una marca local de origen por ID, sin el token ni la clave de prueba.

La prueba verifica el intercambio manual cifrado. La sincronización automática del libro habitual, los conflictos y el funcionamiento sin conexión requieren comprobaciones aparte. Las pruebas de navegador en el repositorio simulan las respuestas de GitHub.

Para validar un cambio ejecuta `npm ci`, `npm run build`, `npm test` y `npm run test:e2e` con Chromium disponible. En producción comprueba también la ruta anterior, la instalación y la recarga sin red.

## Alpha 16.3.3

## Alpha 16.3.3 · Pagos de tarjeta por periodo

Exporta un JSON antes de actualizar. Usa esta versión en ambos dispositivos. Las transferencias históricas a la tarjeta se interpretan como pagos normales y los ingresos anteriores como cashback. Al reconstruir el historial puede cambiar el reparto por periodos si antes se adelantaban cuotas automáticamente. Se conserva el saldo contable. Revisa las operaciones anteriores que deban clasificarse de otro modo.

En **Deudas → Tarjetas → Pagar**, indica la cuenta de origen, el importe y la fecha real. En **Aplicar como** puedes revisar las compras y los periodos afectados antes de guardar. En **Pagos y abonos** y en la ficha de Movimientos puedes consultar el reparto después.

- **Pago de tarjeta** cubre lo vencido, lo facturado vigente y el periodo abierto en ese orden. Un pago de $300 con $200 vencidos y $350 en curso deja $250 en curso. Los $1,200 de cuotas posteriores permanecen intactos.
- **Solo lo facturado** conserva el resto a favor. **Depósito a favor** reserva la transferencia completa hasta el próximo corte. El depósito reduce el efectivo y la deuda neta, pero se excluye del total de pagos del mes.
- **Adelantar mensualidades** requiere marcar la opción al editar la tarjeta. El importe debe alcanzar una cuota futura, aunque sea parcialmente. YESS sigue el orden cronológico. No se recalculan comisiones ni intereses.
- **Otros abonos** distingue cashback, reembolso y ajuste a favor. Solo el cashback figura como ingreso estadístico. Un reembolso conserva el gasto original y reduce el saldo de la tarjeta.

Las compras del día de corte entran en ese cierre. Si compra y pago comparten día, YESS procesa primero las compras. Los abonos del mismo día siguen el orden de registro. El saldo a favor se aplica en cortes posteriores. El reparto se recalcula al cambiar fechas, operaciones o plazos.

En **Confirmar y comparar cortes** guarda el importe que figura en el estado de cuenta. La diferencia con el cálculo queda visible. Es una referencia y no genera un ajuste automático. El mínimo se registra aparte. Comprueba la estimación con tu institución, especialmente si procesa los adelantos de otra forma.

## Alpha 16.3.2.3 · Un movimiento para varios préstamos

En **Deudas → Cobrar o pagar varios** elige la persona y el sentido de la operación. Escribe el importe, la fecha y la cuenta. YESS propone aplicar el dinero por antigüedad. Puedes elegir el menor saldo o escribir los importes a mano. Al modificar una parte pasas al modo manual. Para guardar, al menos dos préstamos deben recibir dinero y las partes deben sumar exactamente el total. Para liquidar uno solo o registrar un excedente utiliza el botón individual.

Si recibes $100 en una transferencia para Pastel, Queso y Comida, puedes repartir $41.28, $20 y $38.72. Movimientos muestra un cobro de $100 y su ficha abre los tres préstamos. Desde cada historial, **Ver reparto** abre la misma ficha. Para corregirlo utiliza **Deshacer reparto completo** y vuelve a capturarlo. Los cobros individuales anteriores conservan su presentación.

**Consolidar** permite elegir dos o más préstamos activos de la misma persona y sentido, ponerles un nombre y consultar el saldo total. Despliega el grupo para abrir sus antecedentes, pagar o cobrar en conjunto o separarlos. Cada deuda mantiene sus condiciones y sus movimientos. Si queda una activa, se paga desde su ficha individual. Puedes buscar los préstamos por el nombre del grupo.

Exporta un respaldo antes de actualizar y utiliza la misma versión en ambos dispositivos.

## Alpha 16.3.2.2 · Excedentes, ampliaciones e historial

En **Deudas → Cobrar**, elige primero el préstamo que te indicaron. Si recibes más de lo pendiente, revisa el reparto sugerido por antigüedad. Puedes elegir el saldo menor primero, escribir importes por préstamo u omitir el reparto. Solo se ofrecen préstamos compatibles de la misma persona abiertos en la fecha del cobro.

Por ejemplo, recibes $100 para liquidar $41.28 de Pastel. Si eliges el saldo menor primero y quedan Queso por $20 y Comida por $80, se aplican $20 a Queso y $38.72 a Comida. En Movimientos aparecen tres cobros vinculados, por un total de $100. Para cualquier resto elige ingreso por intereses, devolución inmediata (queda el neto), deuda sin plazo o resguardo de esa persona. También puedes corregir la cifra antes de guardar.

En **Detalle e historial** puedes ampliar un préstamo de dinero activo. El capital adicional se registra en la fecha de entrega y aumenta la última cuota cuando hay plazos. Los intereses pactados se conservan. Para trasladar un abono individual completo elige otro préstamo con saldo suficiente, de la misma persona y sentido. Se conservan fecha, importe y cuenta y se recalcula el interés aplicable.

Si una corrección deja un excedente se ofrece repartirlo cuando cabe en parte del cobro corregido o del último cobro ordinario. Si consume el cobro completo o afecta varios, revisa los abonos individualmente. **Historial de modificaciones** filtra los últimos 50 cambios locales del libro. Revisa el conjunto de cambios antes de deshacer un reparto.

Antes de cambiar de versión exporta el JSON. Usa la misma versión en tus dispositivos para leer ampliaciones y devoluciones.

## Alpha 16.3.2.1 · Corregir préstamos y abonos

Abre **Deudas → Detalle e historial → Editar préstamo** en la lista o dentro de una persona. Puedes corregir concepto, titular, cuenta, fecha de origen, capital, total pactado y calendario. El tipo permanece fijo. Si el total está vacío, se usa el capital. Puedes añadir notas y seleccionar hasta dos etiquetas existentes. Abre **Ver calendario actualizado** para comprobar el reparto antes de guardar.

El editor sustituye el movimiento original. Cambiar la cuenta revierte su efecto en la anterior y lo aplica a la elegida. Cambiar de persona actualiza los pagos vinculados. Se solicita confirmación para cambiar titular, capital, total pactado o calendario. Si una compensación impide cambiar de persona, revisa primero la operación emparejada.

Ejemplo de recálculo: con $1,200 de total y $400 abonados, pasar de seis a doce mensualidades cambia el avance de 2/6 a 4/12. El pendiente permanece en $800. Un abono adicional de $50 deja parcialmente cubierta la quinta cuota. Los abonos anteriores conservan su importe, fecha y cuenta.

Dentro de **Historial** usa **Editar abono** para cambiar importe, fecha, cuenta o intereses incluidos. **Eliminar** pide confirmación y revierte solo ese pago. Para agregar uno omitido usa **Abonar** o **Cobrar** con su fecha real. Un préstamo liquidado aparece en Liquidados. Si eliminas un pago y vuelve a quedar saldo pendiente, reaparece en Activos.

Las compras vinculadas conservan la persona, fecha y capital de origen. Puedes cambiar el calendario personal de cobro y la ponderación de una compra con tarjeta sin cambiar las condiciones bancarias. Condonaciones y compensaciones conservan su propia reversión.

Si una corrección deja un excedente o un reparto de capital e intereses incompatible, YESS bloquea el guardado y conserva el libro anterior. La ampliación de capital, el traslado de pagos, la distribución de excedentes y el cobro múltiple quedan para entregas posteriores. Exporta tu JSON antes de actualizar.

## Alpha 16.3.1 · Buscar y agrupar préstamos

En **Deudas** elige Lista o Por persona. El navegador recuerda esta vista. El orden inicial se basa en la fecha de origen, con el préstamo más reciente primero, aunque hayas capturado primero el más antiguo. Puedes ordenar por fecha ascendente, saldo mayor o menor, próximo vencimiento o nombre de la persona. Los préstamos sin vencimiento se colocan al final al ordenar por fecha de pago.

Busca por concepto, nombre, tipo o importe. Prueba “mama”, “teléfono 250” o “por cobrar”. El importe se busca en el original, el total pactado y el saldo pendiente. La búsqueda monetaria se desactiva al ocultar importes. Cada grupo suma los resultados visibles en cada sentido. Debo hoy y Me deben hoy mantienen los totales generales. Abre la persona y luego Detalle e historial para ver el desglose, las cuotas y los movimientos.

Los signos indican el flujo de la cuenta. Recibir y cobrar aparecen en verde (+), prestar y pagar en rojo (−). Compensar reduce dos deudas opuestas de la misma persona sin mover dinero. Se identifica en azul. Las condonaciones y los orígenes sin efectivo aparecen en color neutro.

## Alpha 16.2.5 · Dinero ajeno y captura móvil

Al registrar un ingreso, gasto o transferencia abre Cuenta, Origen o Destino. **Ajenas** reúne los resguardos disponibles por persona y ubicación, incluidos los apartados. **Todas** conserva la navegación por cuenta y subcuenta. En móvil las cuentas y personas comienzan en cuadrícula si no habías elegido otra vista. Puedes alternar con Lista.

En **Movimientos** usa el filtro de propietario para ver todos los registros, propios, ajenos o los de una persona. Las transferencias que tocan un resguardo aparecen una vez, en Ajenos y bajo cada titular ajeno involucrado. Los registros ocultos al archivar se consultan en Ocultos.

- Si hay $100 en Mercado Pago y $35 pertenecen a mamá, tu saldo propio sigue siendo $65. Un gasto de $10 del resguardo deja $25 de mamá y $65 tuyos.
- Si transfieres $10 tuyos al resguardo, tu saldo baja a $55. Confirma el cambio de propietario. La operación no crea préstamo ni gasto.
- Si una operación deja un saldo ajeno negativo o lo hace más negativo, comprueba el aviso. Cancelar descarta la operación. El bloqueo de reservas propias sigue activo. Los pagos a tarjetas requieren fondos propios.

Antes de intercambiar un libro, exporta una copia y usa la nueva versión en los dos dispositivos. Las versiones anteriores pueden rechazar traspasos entre titulares o resguardos negativos.

## Alpha 16.2.4 · Conciliación y operaciones especiales

**Movimientos → Conciliar o ajustar saldo** trabaja sobre el saldo directo actual de una cuenta propia o un apartado. Para Mercado Pago captura lo que queda fuera de sus apartados y del dinero en resguardo. Para ajustar Transporte selecciona ese apartado. Crédito y resguardos quedan fuera. Se mantiene la protección de los saldos reservados.

1. Elige conciliar con el saldo real, sumar o restar una cantidad. Si YESS muestra $150 y cuentas $50, captura $50 en la primera opción o resta $100. Usa solo uno de los métodos.
2. Revisa el saldo anterior, la diferencia y el saldo final. Selecciona el motivo y añade una nota opcional. Usa **Apertura o migración** para fondos previos al registro. Si faltan movimientos por capturar, termina de registrarlos antes de ajustar para evitar contarlos dos veces.
3. Confirma. El ajuste se registra hoy y modifica el saldo y el patrimonio. Si ambas cifras coinciden no se crea un movimiento. El filtro **Ajustes** permite consultar la ficha, eliminar un ajuste incorrecto y volver a capturarlo. También puedes deshacer el cambio desde el historial local.

**Balance patrimonial → Comparar con saldo real** conserva su comparación informativa. Solo al comparar el saldo directo de una cuenta propia sin crédito aparece el acceso para conciliar. No se reparten diferencias de un grupo automáticamente.

**Estadísticas → Balance general → Diferencias por cuenta** muestra faltantes, sobrantes y neto mensual o histórico. Las cuentas se ordenan por faltante bruto. Un sobrante posterior no oculta un faltante anterior. El filtro inicial muestra solo diferencias desconocidas. Elige todas para incluir la apertura y las correcciones. Los ajustes quedan fuera de las gráficas de consumo e ingresos y del aprendizaje automático.

**Importe → Más operaciones** distribuye los centavos restantes. Para $100 entre tres personas hay dos partes de $33.33 y una de $33.34. Elige cuál te corresponde. También puedes redondear hacia arriba, hacia abajo o al múltiplo más cercano de $1, $5, $10, $50 o $100. Solo se modifica el importe del formulario. Para gestionar deudas por persona usa Dividir compra.

Exporta el libro antes de cambiar de versión y actualiza ambos dispositivos. Un lector anterior puede rechazar el nuevo campo de los ajustes.

## Alpha 16.2.3 · Plantillas y ficha de movimiento

En **Balance → Plantillas → Individual** elige entre guardar al instante, completar los datos pendientes o revisar la ficha completa. En las plantillas que requieren intervención puedes fijar datos, pedirlos al usarla, aprovechar sugerencias locales o dejar campos opcionales vacíos. Si falta información para completar un dato automático, YESS te lo pide. Usa cuentas propias sin crédito. Las reservas conservan su límite de saldo.

En **Plantillas → Múltiple** combina al menos dos plantillas. Prueba crear «Día de clases» con los dos accesos de transporte. Al abrirlo revisa la fecha y los importes. Si solo recibiste los $50, desmarca el gasto de $10. Con ambos seleccionados el neto es +$40. Las transferencias entre cuentas no cambian ese neto. El grupo se ejecuta solo al confirmarlo, sin programación semanal.

YESS valida las filas en orden. Si una falla, se cancela el registro completo. Puedes deshacer el conjunto durante ocho segundos desde el aviso o después desde el historial local mientras conserve ese cambio. Cada movimiento se puede consultar por separado.

En **Movimientos**, toca un registro para ver su ficha. Toca un dato para editarlo. Puedes duplicar un movimiento ordinario como borrador de hoy, crear una plantilla o consultar el historial. Las operaciones vinculadas se gestionan en sus módulos de origen.

Antes de cambiar de archivo exporta un respaldo JSON. Usa esta versión en ambos dispositivos para conservar los campos nuevos al intercambiar el libro.

## Alpha 16.2.2.1 · Movimientos por día

Movimientos agrupa las operaciones por fecha y muestra el día de la semana, el mes escrito y el año. Hoy y Ayer se calculan con la fecha local. Las horas capturadas siguen visibles. El selector de mes combina los filtros de tipo y etiqueta y solo afecta a esta pantalla. Balance conserva su lista breve y el formato de fecha elegido.

**Excluir del disponible** reserva el saldo directo de la cuenta o apartado. El dinero sigue en el total propio. Puedes pagar con él mientras haya saldo suficiente. Transferir $35 desde una cuenta disponible de $100 a una reserva deja $65 disponibles y $100 propios. Gastar $10 de la reserva deja $65 disponibles y $90 propios. La transferencia no es gasto y el pago ordinario sí. Cada subcuenta tiene su propia marca.

## Alpha 16.2.2 · Selectores y aprendizaje

- El selector de categorías empieza en cuadrícula y el de cuentas en lista. El botón superior permite alternar y recuerda cada vista. Las primeras cuatro opciones con al menos dos usos se ordenan por frecuencia. El resto conserva el orden del catálogo sin repetir elementos.
- Toca el grupo y selecciona **Ninguno** o **Saldo directo** para usar el nivel principal. Prueba buscar “telefono mio” o “papa”. Puedes ocultar el número de subcuentas desde Configuración → Registro.
- Durante la captura, la flecha muestra el saldo actual y el que quedaría al guardar. En tarjetas muestra el crédito disponible. El saldo directo de una cuenta excluye sus apartados. La proyección al editar sustituye el registro original. Los saldos del selector corresponden al libro completo, incluso si estás registrando una fecha anterior.
- En **Movimiento**, escribe al menos dos caracteres. YESS muestra hasta tres sugerencias. Una combinación completa puede aportar cuenta, categoría, persona, importe y etiquetas respetando los campos que editaste. El día de la semana desempata combinaciones igual de frecuentes. Los importes de transporte se adaptan cuando coinciden los últimos tres registros del mismo tipo.
- En **Configuración → Registro → Administrar aprendizaje**, busca una combinación, conviértela en una plantilla revisable, silénciala o permite que vuelva a aprenderse desde cero. Reiniciar conserva todos los movimientos y plantillas.
- Para continuar una migración entre PC y móvil, exporta un respaldo al cerrar la primera sesión y ábrelo en el segundo dispositivo antes de seguir registrando. Los respaldos son copias completas. Evita capturar dos mitades independientes del mismo libro y esperar que se sumen al importar.

## Alpha 16.2.1 · Captura guiada

Pulsa **+** o **Movimiento**. Elige el tipo, escribe el título o sáltalo, indica el importe y selecciona cuenta y categoría. En transferencias el último paso es el destino. Las sugerencias aprendidas pueden acortar el recorrido. Toca un valor del resumen para corregirlo. Guarda en cuanto los valores visibles sean correctos.

- **Vista completa** muestra el mismo movimiento con fecha, hora opcional, persona, notas, etiquetas y opciones de compra. El botón recuerda la vista elegida para el tamaño de pantalla. Escape o deslizar el encabezado hacia abajo permiten abrir la vista completa puntualmente.
- **Enter** avanza desde título e importe. **Tab** recorre controles. **Ctrl + Enter** guarda desde el formulario. Desde el selector confirma primero la opción.
- En el importe puedes escribir operaciones. Multiplicación y división tienen prioridad. El porcentaje en 200 − 10% equivale a descontar $20. Más operaciones permite usar una parte aproximada o redondear al peso más cercano. Para conservar el reparto exacto entre varias personas utiliza Dividir compra.
- **Guardar y añadir otro** mantiene la fecha. La casilla Captura continua en Vista completa mantiene además la cuenta y abre otro movimiento al guardar. El aviso permite deshacer el último registro durante unos segundos si el libro no ha cambiado.
- Al volver a pulsar + puedes recuperar o descartar el último borrador de ese libro. Se conserva localmente en el navegador. Los accesos rápidos, ediciones y copias temporales no reemplazan este borrador.
- Consulta la [guía para iniciar con un mes completo](../docs/CORTE-MIGRACION.md) antes de reconstruir movimientos.

## Alpha 16.1.1 · Desplazamiento

Tarjetas, Préstamos y Sobres permiten desplazarse hasta el final de la página. Solo se bloquea el fondo cuando se abre una ventana modal, por ejemplo al editar una tarjeta.

## Alpha 16.1 · Balance y navegación

Al abrir Balance ves el disponible, el total propio y el resumen de la semana. Toca el importe principal para intercambiar los saldos. Desliza la tarjeta o usa los botones para consultar la semana, el próximo pago o el cambio mensual. La semana empieza el domingo o el lunes según tu configuración y termina hoy. La comparación mensual usa ingresos menos gastos hasta el mismo día del mes anterior, con ajuste al último día si el mes es más corto.

En **Configuración → Menú principal** puedes elegir y ordenar cuatro accesos. Balance se conserva y Más queda al final con un buscador. Deudas reúne préstamos y tarjetas. En escritorio puedes contraer el menú lateral. Usa **Movimiento** en esa barra o **+** en móvil. Puedes guardar qué desgloses de préstamos y tarjetas dejas abiertos y ordenar los bloques de Balance manualmente.

En **Deudas → Tarjetas**, elige la tarjeta para editarla. Si cambias el corte o el pago, comprueba el calendario recalculado. Para eliminarla debe estar en cero y sin vínculos. Si tiene historial, puedes archivarla una vez liquidada y sin suscripciones vigentes. Restaura desde Cuentas filtrando por archivados.

El tipo Monedero ahora aparece como **Transporte**. En móvil toca el color para abrir una paleta o introducir seis dígitos hexadecimales.

**Antes de cambiar de archivo**, exporta el JSON desde la versión donde capturaste tus cuentas. Si no aparecen en la nueva, importa el respaldo en otro libro y compara los saldos antes de continuar. Conserva el original. Esta versión admite el tipo Monedero anterior.

[Alcance](../docs/MASTER_SPEC.md) · [Datos](../docs/DATA_MODEL.md) · [Interfaz](../docs/DESIGN_SYSTEM.md)

## Alpha 15.3 · Auditoría matemática

Desde **Balance → Diagnóstico**, elige un mes y pulsa **Revisar libro**. Despliega **Comprobación matemática** para consultar siete controles y ver la diferencia entre el compromiso completo y el importe que cuenta para tu límite. El disponible y el patrimonio corresponden al libro completo. Los controles de flujo, ingresos, gastos y compromisos usan el mes indicado junto al resultado.

La revisión conserva únicamente el mes y los identificadores de los controles fallidos junto al informe local. Si vuelves a abrir el archivo, repite la revisión para recuperar el detalle de importes. Puedes consultar los [casos de prueba, las cinco correcciones y los límites de la auditoría](../docs/AUDITORIA-15.3.md).

## Alpha 15.2 · Historial de cambios y recuperación

Abre **Configuración → Datos y respaldos → Historial de cambios** o entra desde **Diagnóstico**. El filtro **Eliminados** muestra las operaciones en las que se quitó al menos un movimiento. Elige una tarjeta para consultar el antes y el después, los saldos que cambiarían y el disponible resultante. **Confirmar y deshacer** revierte toda la operación seleccionada. Puedes deshacer la recuperación desde la nueva tarjeta.

Por ejemplo, si eliminaste un gasto de transporte de $10 y luego recibiste $50, recuperarlo conserva el ingreso posterior. El disponible baja $10. Si intentas quitar un préstamo que ya tiene abonos, primero tendrás que revisar los abonos. Una modificación posterior en el mismo movimiento o sección puede impedir la recuperación.

El historial conserva los últimos 50 cambios de contenido de cada libro guardado, a partir de esta versión. Permanece en IndexedDB de este navegador. Incluye datos de los registros eliminados hasta que salgan del historial. No se exporta, copia ni sincroniza. Si deshaces algo, el saldo y los movimientos resultantes sí forman parte del libro normal. Las copias temporales, preferencias visuales y confirmaciones del diagnóstico quedan fuera. **Borrar historial local** requiere confirmación y conserva los datos actuales. Mantén los respaldos habituales.

## Alpha 15.1.1 · Confirmar movimientos legítimos

**Conservar ambos** o **Conservar todos** resuelve la coincidencia sin modificar saldos. Desaparece del diagnóstico y de los avisos ocultos. Un movimiento nuevo idéntico vuelve a abrir la revisión. La vista previa solo propone eliminar una copia que todavía no has confirmado. Editar un movimiento obliga a comprobar de nuevo las coincidencias que genere.

**Revisar en 7 días** aplaza el caso y **Desactivar detección** afecta a la regla completa. Ambos controles son reversibles. Los duplicados ignorados en 15.1 se presentan de nuevo para que los confirmes explícitamente. Estas decisiones se guardan por libro en el navegador y quedan fuera del respaldo JSON y de Gist.

## Alpha 15.1 · Diagnóstico manual

Abre **Balance → Diagnóstico → Revisar libro**. También puedes entrar desde **Configuración → Datos y respaldos** si ocultaste el bloque. La revisión se ejecuta al pulsar el botón. Al cambiar el libro, el informe se marca como desactualizado.

- **Advertencia** indica algo que conviene comprobar. Dos viajes iguales pueden ser válidos. También se señalan registros pendientes de revisión, efectivo o monederos en negativo, crédito por encima de su límite y diferencias en la última conciliación de cada cuenta o grupo. La diferencia corresponde al momento de la comparación.
- **Crítico** indica un fallo en la validación del libro o una discrepancia entre el saldo de un préstamo y sus cuotas pendientes. El aviso se mantiene visible en Balance mientras el resultado sea vigente. Los controles de importación siguen rechazando los archivos incompatibles antes de abrirlos.
- En las demás advertencias, **Ignorar caso** oculta esa coincidencia. **Posponer 7 días** la oculta temporalmente. **Desactivar regla** afecta a toda esa clase de advertencias del mismo libro. Puedes revertir las tres decisiones en **Avisos ocultos y reglas desactivadas**. Los errores críticos siempre se muestran.

### Prueba rápida con el libro de demostración

1. Registra dos gastos de transporte de $10 en efectivo con los mismos datos y fecha. El disponible pasa de $165 a $145.
2. Revisa el libro. Si fueron dos viajes, pulsa **Conservar ambos**. Si duplicaste el registro, abre **Eliminar duplicado** para ver la vista previa. Verás el identificador de la copia, las cuentas afectadas y el cambio de $145 a $155.
3. **Cancelar** conserva ambos. **Confirmar eliminación** quita únicamente la copia indicada tras validar el resultado. Vuelve a revisar el libro para actualizar el informe.

Las correcciones se limitan a duplicados simples sin crédito ni vínculos especiales. Los préstamos, pagos de suscripciones, cargos financiados y compras divididas o para terceros se gestionan en sus módulos. Haz un respaldo antes de confirmar una eliminación si necesitas poder deshacerla. La revisión no sustituye una conciliación con el banco.

## Alpha 14.5 · Sincronización opcional con GitHub Gist

La app funciona sin conexión. La sincronización está desactivada hasta que la configures. Haz la primera prueba con un libro de ejemplo. Antes de conectar un libro importante, exporta el JSON completo en ambos dispositivos.

### Primer dispositivo

1. Abre **Configuración → Datos y respaldos → Sincronización · GitHub Gist**. Comprueba el nombre del libro.
2. En GitHub crea un token personal con acceso de lectura y escritura a Gists. Pégalo solo en YESS. Usa **Probar conexión** para verificar la cuenta. La prueba de identidad no comprueba la escritura hasta crear o actualizar un Gist.
3. Selecciona **Crear un Gist secreto nuevo**. Escribe dos veces una frase larga, única y diferente del token. Guárdala en un gestor de contraseñas. Quien pierda la frase necesitará el libro local o un JSON anterior para crear otra conexión.
4. Pulsa **Crear y subir copia cifrada** y espera la confirmación. Copia el ID. Usa un Gist distinto por libro. Esta versión evita escribir sobre Gists de YESS antiguo o que contengan archivos ajenos.

### Segundo dispositivo

1. Crea un libro en blanco y abre la misma pantalla. Elige **Vincular uno de YESS 14.5**.
2. Introduce el ID, un token autorizado y la misma frase. Revisa el saldo, los movimientos y la revisión antes de elegir **Usar esta versión en el dispositivo**. YESS solicita una descarga JSON sin cifrar de la versión local previa. Verifica el archivo y guárdalo en privado.
3. Al recargar, vuelve a desbloquear la conexión. Si guardaste el token en este navegador solo tendrás que ingresar la frase. Al cambiar de dispositivo pulsa **Sincronizar ahora** antes de editar. Los cambios remotos se aplican con confirmación.

### Funcionamiento y límites

- La app guarda primero en IndexedDB. El libro activo y desbloqueado espera un minuto desde la última edición antes de subir cambios. Puedes desactivar la subida automática. Al cerrar la página cesa el temporizador. Las ediciones pendientes se detectan por la versión del libro al volver a abrirlo.
- Si hay cambios en ambos lados, se detiene la subida. Descarga las versiones que quieras conservar antes de elegir una. La decisión se aplica al libro completo. Los números de revisión sirven como referencia y dos dispositivos pueden tener la misma revisión con movimientos diferentes.
- Por defecto el token se mantiene en memoria. Recordarlo lo guarda sin cifrar en localStorage. Evita esta opción en equipos compartidos. La frase solo se utiliza en memoria. El contenido del Gist se cifra en el navegador. Cualquier persona con el enlace puede obtener los datos cifrados y consultar los metadatos del Gist.
- **Bloquear sesión** descarta la frase. **Desvincular** elimina el vínculo y el token guardado de ese libro. El Gist y su historial siguen en GitHub. Si quieres revocar el token, hazlo en GitHub.
- El límite de esta versión es de 960 KB de contenido cifrado por archivo. Los JSON de respaldo siguen disponibles. Las preferencias, simulaciones, parámetros locales de transporte y copias temporales quedan fuera de la sincronización. El recordatorio semanal sigue siendo independiente.
- Pruebas automatizadas con API simulada. Queda pendiente una verificación con un Gist de prueba y credenciales reales del titular. Usa un navegador con IndexedDB y Web Crypto. Si el navegador limita el acceso desde archivos locales, utiliza una instalación HTTPS de confianza.

[Documentación de la API de Gists](https://docs.github.com/en/rest/gists/gists) · [Visibilidad de Gists](https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists)

## Alpha 14.4 · Privacidad

**Si alguien puede ver tu pantalla**, toca el ojo de la barra. Los importes de consulta se muestran como cuatro puntos. Al editar, toca el campo o pulsa Enter para ver su contenido. Se oculta al salir del campo. Los nombres, textos libres, gráficas, porcentajes y signos siguen visibles. El ocultamiento es visual y los valores originales siguen en el libro.

**Si vas a compartir un informe**, abre Configuración → Exportar y respaldar. Selecciona Resumen para IA, Movimientos simplificados, Excel o CSV y marca **Sustituir nombres por códigos**. En Configuración → Privacidad puedes dejar la casilla preseleccionada. YESS sustituye las cuentas, categorías y etiquetas por códigos, suprime los conceptos, las personas y las notas y utiliza un nombre de archivo genérico. El mismo código se mantiene en todas las hojas de un Excel. Revisa el resultado antes de compartirlo. Las fechas y cantidades reales pueden ayudar a reconocer operaciones.

**Para restaurar el libro** usa el respaldo completo JSON v4. Conserva los nombres, notas e importes originales con independencia del ojo o de las preferencias de informes. Guarda este archivo en privado.

## Alpha 14.3.1 · Nogal

Desde **Configuración → Apariencia** elige Azul o Nogal. El modo oscuro combina café tostado y miel. El claro usa roble y crema. El selector de tema sigue admitiendo el modo del sistema. Si el navegador tenía Bosque seleccionado, YESS cambia la preferencia a Nogal. Azul sigue como predeterminado.

## Alpha 14.3 · Exportar y respaldar

En **Configuración → Datos y respaldos → Exportar y respaldar** revisa el libro de origen y selecciona el formato.

| Formato | Qué contiene | Uso |
|---|---|---|
| Respaldo JSON v4 | Todo el libro activo, incluidas personas, notas y operaciones ocultas | Restauración en YESS |
| Resumen para IA | Ingresos, gastos y diferencias mensuales, con desglose por categoría | Análisis sin nombres de cuentas ni notas |
| JSON simplificado | Listado con nombres legibles e importes en pesos | Otras herramientas |
| Excel | Balance mensual, categorías y listado de movimientos | Filtros y análisis en hoja de cálculo |
| CSV | Listado de movimientos UTF-8 separado por comas | Tratamiento tabular |

Los informes admiten mes actual, semestre natural, todo el historial o dos fechas inclusivas. En los listados sin códigos puedes incluir concepto, persona y notas. Las etiquetas y nombres de categoría o cuenta podrían identificar a alguien incluso sin marcar esa opción. Revisa el contenido antes de compartirlo. YESS prepara los archivos en el navegador.

El balance incluye solo ingresos y gastos propios según las reglas de Estadísticas. El listado también muestra transferencias, capital de préstamos y dinero ajeno. Los importes se leen junto al tipo y la clasificación. No sumes las filas como si todas fueran gastos.

Cada libro tiene su aviso de respaldo a los siete días. Solo pedir un JSON v4 completo del libro reinicia el plazo. El navegador no comunica a YESS si terminaste la descarga. Verifica el archivo antes de borrar datos. Para recuperarlo usa **Importar JSON y gestionar copias → Abrir copia temporal → Guardar como libro nuevo**. El importador admite hasta 10 MB.

## Alpha 14.2 · Mis libros

- Toca el nombre junto a YESS o entra en **Configuración → Administrar libros**. Al empezar desde cero, Personal tiene una cuenta Efectivo en $0 y categorías básicas. Para seguir los recorridos de prueba de las versiones anteriores crea un libro con **Ejemplo**.
- Puedes tener hasta tres libros locales. Elige entre un libro en blanco, un ejemplo o un duplicado independiente del actual. El nombre se cambia desde el libro abierto. Para eliminar un libro abre primero otro, exporta el que quieras conservar y confirma escribiendo su nombre.
- Cada cambio de libro vuelve a cargar la aplicación. Los movimientos, cuentas, etiquetas, plantillas y obligaciones pertenecen al libro abierto. Toca **Configuración → Apariencia → Nogal** para probar la paleta de madera. Las preferencias de interfaz son comunes a todo el navegador en ese origen.
- **Antes de cambiar de archivo HTML**, exporta el JSON desde la versión anterior. Si el navegador permite leer el libro local anterior al iniciar la base, se crea Libro anterior sin sobrescribir el original. En otro perfil, dirección o ruta puede aparecer Personal en cero. Para recuperar una exportación abre **Configuración → Datos y respaldos → Importar JSON → Abrir copia temporal**. Revisa los totales, toca el aviso de copia temporal y elige **Guardar como libro nuevo**. La copia manual de prueba de la versión anterior sigue en Abrir copia guardada.
- El guardado automático es local. La parte inferior indica cuándo terminó. Si dos pestañas cambian el mismo libro, la segunda ofrece descargar su versión antes de recargar. Conserva exportaciones externas, sobre todo antes de limpiar el navegador. Cada libro puede vincularse por separado a GitHub Gist.

[Guía de migración](../docs/YESS-Migracion-v4.md) · [Plantilla](examples/YESS-Plantilla-v4.json) · [Ejemplo](examples/YESS-Ejemplo-v4.json) · [Esquema](src/core/book.schema.json)

## Alpha 14.1 · Navegación y configuración

1. **Balance** muestra el disponible, los cuatro últimos movimientos que pasen los filtros y los bloques de resumen. **Movimientos** abre la actividad completa. **Préstamos** y **Sobres** conservan el menú principal durante la consulta.
2. En **Más** puedes abrir las funciones disponibles. Abre **Configuración** desde ahí o con el engrane. Arriba están Cuentas, Categorías y Personas. En Mi libro encontrarás Etiquetas, Plantillas y la cuenta predeterminada.
3. En **Organizar Balance** sube y baja los bloques. Visible deja el acceso en Balance, Solo en Más lo retira también de la barra principal y Desactivado lo quita de ambos menús. Los movimientos y los cálculos vinculados siguen disponibles. El disponible permanece arriba.
4. Prueba los estilos en oscuro, claro o según el sistema. La fecha por defecto es YYYY/MM/DD y el calendario comienza en domingo. Los controles nativos siguen el formato del sistema. El teclado y el autocompletado se pueden cambiar en Registro.
5. En **Plantillas** puedes fijar ingresos, gastos y transferencias entre cuentas propias sin crédito. Deja el importe vacío para completarlo al registrar. Con importe fijo puedes activar el registro inmediato. Prueba una transferencia de $20 de Efectivo a Mercado Pago › Deudas. El disponible de la demo pasa de $165 a $145. Deshacer registro revierte la operación mientras no haya otro cambio en el libro.
6. Para probar respaldos usa **Configuración → Datos y respaldos**. Una copia temporal requiere guardado o exportación manual.

## Alpha 13.3.1 · Registro inteligente

En **Balance → + Movimiento** el título opcional está sobre el importe. Escribe dos o más caracteres para buscar títulos anteriores. Al elegir o completar un título, YESS consulta hasta diez coincidencias recientes del mismo tipo. Con uno o dos ejemplos ofrece botones para elegir los datos. Desde tres registros, completa cuentas y categorías con al menos 80 % de coincidencia y persona con unanimidad. El importe se rellena si los tres últimos importes coinciden. Cuando varían, aparecen hasta dos importes recientes para elegir. Si borras el importe a mano, queda vacío hasta que escribas o elijas una sugerencia.

**Deshacer** revierte lo que YESS rellenó y conserva los cambios manuales. **✦ Auto** activa o desactiva la función en este navegador. Revisa la propuesta y pulsa Guardar. Los accesos de importe fijo, la edición de registros, transferencias y flujos especializados conservan su captura propia.

Para probarlo en la demo registra tres ingresos de transporte con el acceso rápido de $50. Abre un nuevo ingreso normal y escribe Transporte. Los gastos de pasaje de $10 se consultan por separado.

En los selectores de cuenta y categoría pulsa **+ Crear**, o busca un nombre y usa el botón que incluye tu búsqueda. Al crear dentro de un grupo se propone ese padre. Para personas elige **Buscar o crear ＋**. El elemento se guarda al pulsar **Crear y elegir**, incluso si luego cancelas el movimiento. Las cuentas rápidas empiezan en cero. Los límites y condiciones de tarjetas se configuran en el formulario completo.

## Alpha 13.2 · Etiquetas

- **Balance → Actividad → Etiquetas** abre el catálogo. Crea etiquetas con nombre, emoji y color. Puedes cambiar su posición, archivarlas y restaurarlas.
- En un movimiento abre **Título, notas y etiquetas**. Elige cero, una o dos etiquetas. Si creas una ahí, se guarda en el catálogo aunque canceles el movimiento.
- Para registros anteriores, crea primero una etiqueta. En **Actividad → Asignar** toca los movimientos que quieres clasificar. Confirma cada cambio con **Aplicar** y sal con **Listo**. Funciona también para pagos, renovaciones y compras divididas visibles en Actividad.
- Cada tarjeta de etiqueta muestra ingresos, gastos y neto propios desde el primer registro. **Ver actividad** filtra la lista habitual. **Gráficas** abre el último mes con importe económico para esa etiqueta. Puedes cruzarla con otra en **También contiene**, además de elegir cuenta, categoría y mes. Las archivadas siguen disponibles en las consultas.

Ejemplo con un gasto de $180 etiquetado Proyecto y Semestre, y otro de $10 solo en Semestre. El total general y Semestre dan $190. Proyecto da $180 y el cruce de ambas también da $180. Sumar los totales de las etiquetas duplicaría el primer gasto.

## Alpha 13.1 · Catálogos

Usa **Cuentas**, **Categorías** o **Personas**. Abre el grupo y luego el registro que quieres modificar. Puedes cambiar nombre, emoji, color y favorito. Las cuentas y categorías admiten descripción. En Personas puedes añadir una relación opcional y configurar la ponderación bancaria.

- **Orden** se comparte entre catálogos y selectores principales. Inicia con favoritos y frecuencia de uso. También permite frecuencia, alfabético o personalizado. En personalizado arrastra entre elementos del mismo grupo o usa Subir y Bajar.
- **Personas → Ficha · Historial** reúne préstamos y deudas con su saldo, resguardos, importes prestados, recuperados y condonados e historial cronológico. La ponderación se aplica a compras bancarias, sin reducir lo que la persona debe.
- **Editar → Archivar** permite ocultar los movimientos en Balance. Para verlos elige **Actividad → Ocultos**. El historial, las gráficas y los saldos conservan sus importes. Vuelve a **Archivados → Gestionar → Restaurar** para reactivar. Una cuenta debe estar en cero y otra debe ser la principal. Una persona con resguardos vinculados debe mantenerse activa.
- **Fusionar** combina dos elementos activos del mismo grupo. Conserva el segundo o escribe un nuevo nombre para heredar la configuración del primero. Revisa el destino, las referencias y el saldo antes de confirmar. Es permanente. Exporta una copia si quieres conservar la organización anterior. Las tarjetas, las transferencias entre los dos orígenes, las cuentas conciliadas o ligadas a metas o planes y los resguardos incompatibles tienen protecciones.

## Alpha 12 · Balance y gráficas

En Balance abre **Balance y gráficas**. El balance reúne los saldos directos, el patrimonio, las deudas y los cobros pendientes. El dinero ajeno se muestra aparte. En **Elegir cuentas de transporte** marca Monedero, Metro, Metro 2 y, cuando exista, Mercado Pago › Transporte. Ese subtotal ya forma parte de tu dinero.

En Endeudamiento escribe cuánto gastarás en transporte este mes de tus ingresos ordinarios. Si lo cubre por completo la beca, escribe 0. Con $1,000 registrados de ingresos, $500 de pagos y $200 de transporte fijo, el normal marca 50 % y el real 62.5 %. Los porcentajes cambian a medida que registras ingresos.

En **Gráficas**, cambia de mes y filtra por categoría o cuenta. Las barras y la línea terminan en el mes elegido. Pulsa una barra para cambiar el periodo o la leyenda del pastel para filtrar. Despliega las cifras, las observaciones y los conceptos para revisar los importes.

## Alpha 11 · Proyecciones

1. Desde Balance abre Proyecciones → + Nuevo. Elige el primer mes y una duración de uno, seis o doce meses. El semestre inicial propone $50 de lunes a viernes durante 16 semanas. Ajusta el inicio de clases y pulsa 16 semanas para recalcular el último día.
2. Usa transporte diario de $0 con beca o escribe el importe que pagas. Elige los días hábiles. Para excluir festivos o faltas añade Vacaciones con el mismo inicio y fin. Un cambio de ingreso reemplaza la cantidad diaria desde su fecha.
3. Elige qué proporción esperas recuperar. Para incluir préstamos sin fecha y cobros vencidos indica una fecha hipotética futura. Los gastos hormiga se prorratean por día, con importe manual o promedio de los tres meses completos anteriores.
4. Añade compras, préstamos recibidos o suscripciones. Una compra puede tomar el precio de una meta. Para pagos a meses revisa el primer vencimiento, número de cuotas e importe total si hay intereses. Guarda el escenario para congelar la primera línea de saldos.
5. Abre el desglose mensual y después un día para ver los flujos. Editar conserva la línea original y las fechas del periodo. Duplicar permite cambiar el intervalo o probar otras decisiones. Compara planes del mismo intervalo o el efecto de recibir todo, la mitad o nada.
6. El saldo es el dinero propio, incluidas reservas. El pasado y hoy usan movimientos registrados. La simulación empieza mañana. Los días anteriores al primer guardado se conocen como datos reales, sin reconstruir previsiones que nunca se guardaron.

Los escenarios quedan en el navegador, separados del JSON. Las copias importadas comparten una lista de escenarios que se recalculan con la copia abierta. Ningún supuesto genera asientos, confirmaciones o sincronización. Si un supuesto se empieza a registrar de verdad, quítalo del escenario para evitar duplicar cuotas futuras.

## Alpha 10 · Calendario financiero

1. En Balance abre Calendario financiero, debajo del balance. La agenda cubre hoy y los 29 días siguientes. Despliega Fechas anteriores para revisar pendientes previos.
2. Selecciona Mes para explorar una fecha. Los puntos indican pagos, cobros y otros eventos. Elige un día para limitar la lista y los importes, o vuelve al mes completo. El filtro permite ver solo pagos, cobros, cortes, renovaciones o metas.
3. Toca un evento para ir a su módulo. Al confirmar una renovación, hacer un abono o cobrar una cuota, la agenda se actualiza. Consulta Actividad para revisar operaciones ya registradas.
4. Prueba con una suscripción de $99. Su próxima renovación aparece como previsión independiente. Al registrarla con tarjeta, el cargo queda incluido en la deuda bancaria que corresponda al corte. Una nueva renovación puede coincidir con ese vencimiento.

Los recordatorios son internos. El calendario no genera pagos, edita fechas ni envía notificaciones. Los préstamos sin plazo permanecen en Préstamos y deudas.

## Alpha 9 · Balance patrimonial

1. Desde Balance pulsa Balance patrimonial bajo el disponible. Despliega los importes para ver las ubicaciones y los préstamos. Toca una obligación para consultar su historial.
2. En la demo, Mercado Pago tiene $65 propios y $35 en resguardo. Efectivo aporta $100 propios. El disponible inicial es $165. Reservar $50 del efectivo deja $115 disponibles y conserva el total propio de $165.
3. En Comparar con saldo real elige Mercado Pago. La cuenta completa incluye los $35 ajenos para comparar los $100 físicos o bancarios. Si el banco muestra $95, YESS indica una diferencia de $5. Elige Solo la cuenta principal si la cifra del banco excluye los apartados.
4. Guarda la revisión para consultarla más adelante. Si hay diferencia, busca movimientos faltantes o duplicados antes de corregir el registro. En tarjetas compara la deuda total o el saldo a favor, sin usar el límite de crédito.

El balance refleja el libro completo, incluidos movimientos futuros que ya estén registrados. No incluye bienes sin registrar ni previsiones. Las metas, sobres y marcas del reparto no se suman nuevamente.

## Alpha 8 · Metas y deseos

1. En Balance → Metas y deseos → + Deseo escribe un nombre y elige Compra, Ahorro o Fondo de emergencia. Puedes añadir precio u objetivo, fecha deseada y notas. La prioridad 1 aparece primero.
2. Al decidir ahorrar, captura el objetivo y pulsa Activar. Se admiten hasta cinco metas activas. Pausar la devuelve a Deseos. El archivo permite recuperar metas cumplidas o archivadas.
3. Manual permite registrar aportes o retiros sin mover saldos. Si eliges un destino de Mi reparto, sus avances desde el mes indicado se suman a tus aportes manuales. Registra cada aporte por una sola vía. Para corregir una marca usa Mi reparto.
4. Si seleccionas una subcuenta propia, su saldo completo es el avance. Transferir abre el formulario habitual. Si además elegiste un destino del reparto, sus marcas quedan como referencia. Usa una subcuenta dedicada por meta.
5. Al alcanzar el objetivo, Cumplir guarda el resultado en Archivo. No se registra una compra automática. Los deseos importados se conservan sin activación automática.

## Alpha 7.1 · Mi reparto

1. Abre Balance → Presupuestos y sobres → Mi reparto → Crear plantilla. Ajusta el ejemplo de $250 a tus prioridades. Usa ↑ para subir un destino o × para quitarlo.
2. Elige R1, R2, R3 o R4. Cada ronda es independiente. Toca el cuadro para completar la meta. Para registrar avances parciales toca el importe y elige sumar, cambiar el total o retirar.
3. Desmarcar devuelve todo el importe al reparto. Para reasignarlo, toca el importe de otro destino y suma lo que corresponda. Se permite superar un objetivo individual dentro del total de la ronda. Al gastar dinero ya reunido puedes mantener la marca.
4. Despliega Mes para consultar los acumulados. Al cambiar de mes se propone la plantilla de la última ronda guardada con avances en cero. Ajusta las deudas en R1 antes de empezar. Si cambian a mitad de mes, editar desde R3 modifica R3 y R4. Los importes anteriores se conservan.
5. El seguimiento es manual. Para mover dinero entre apartados abre Sobres y saldos. Los movimientos bancarios y los pagos no modifican las marcas.

## Alpha 7.2 · Sobres y saldos

1. Abre Presupuestos y sobres → Sobres y saldos. Pulsa + Sobre para agrupar apartados propios reservados o crear subcuentas en cero. Cada apartado pertenece a un solo sobre.
2. En Sobre 120 elige Efectivo › Sobre físico y aparta $70. Luego elige Mercado Pago › Deudas y aparta $50. El sobre muestra $120 con el desglose por ubicación. Cada acción abre el formulario de movimientos para confirmar la operación.
3. Liberar devuelve dinero a una cuenta disponible. Gastar registra un gasto desde ese apartado. Para pagar préstamos, tarjetas o suscripciones usa su formulario habitual.
4. Editar sobre permite cambiar el nombre y sus integrantes. Desagrupar conserva los saldos y las subcuentas, que siguen reservadas. Puedes cambiar su reserva en Cuentas.
5. Los planes de versiones anteriores se conservan en el JSON por compatibilidad. El presupuesto se controla desde las casillas y los importes de Mi reparto.

## Alpha 6 · Suscripciones

1. En Balance abre Suscripciones → + Servicio. Meli+ propone Ocio con Disney+ incluido. Google IA Pro propone Educación. Captura el precio y primer cobro. Ninguna plantilla trae precios o pagos reales.
2. Revisa el mes con las flechas. El importe previsto se incorpora al límite mensual. Confirma el cargo cuando ocurra. Si ya existe un gasto personal simple con igual fecha, cuenta e importe, puedes vincularlo sin mover dinero otra vez.
3. Elige quién lo cubre en cada renovación. Si adelantas el dinero, abre Ver cobro para registrar una devolución en Préstamos. Volver a elegir Yo el mes siguiente conserva el cobro previo.
4. Omite un periodo, reactívalo o finaliza el seguimiento. En la versión 16.4.1 también puedes editar después de pagar. Para corregir un cargo confirmado, deshaz primero sus abonos y luego revierte el cargo. Desvincular conserva el gasto personal.
5. Convierte un fijo desde el mes elegido para evitar dos previsiones. Los servicios nunca realizan pagos externos ni cancelan contratos. El resumen muestra el mes seleccionado. Los meses anteriores se consultan con las flechas.

## Alpha 5.3 · Edición de repartos

En Actividad o en la tarjeta, abre una compra dividida y pulsa Editar reparto. Puedes cambiar conceptos, notas, categorías, importes y porcentajes. Usa el botón Usar restante de una fila para completar el total. La cuenta, el cargo, la fecha y la financiación se mantienen. Cancelar descarta el borrador.

Para probar, registra $272 repartidos entre tú ($200) y otra persona ($72). Cobra $40. Cambia su parte a $60 y usa el restante para la tuya. Quedan $20 por cobrar y el gasto personal se actualiza a $212. Si indicas $30 para la otra persona, el guardado se detiene porque ya cubrió $40.

## Alpha 5.2 · División de compras

En un gasto nuevo pulsa Dividir compra. Añade dos o más conceptos con importe, categoría y responsable. La suma debe coincidir con el cargo. Hay una sola operación y un préstamo por parte ajena. En Actividad abre el desglose para cobrar o borrar el conjunto. Deshaz antes cualquier abono asociado. Desde la Alpha 5.3 puedes editar el reparto en su detalle.

## Recorrido de Alpha 5.1

1. En Personas elige un contacto o usa Mamá en la demo. En Tarjetas de crédito crea una tarjeta con línea de $10,000 y días de corte y pago 22.
2. Pulsa Comprar, captura $1,200 a 12 meses sin intereses y marca **Compré para otra persona**. Elige Mamá y deja 75 %. La primera cuota bancaria es $100. Para el límite cuenta $75 mientras siga pendiente de cobro.
3. Guarda y toca la compra. La tarjeta tiene $1,200 de deuda y el préstamo muestra $1,200 por cobrar. No se registra como consumo personal.
4. Pulsa Cobrar y captura $300. Las primeras tres cuotas pasan al 100 %. Abre Mensualidades futuras y despliega una fecha para ver qué importe cuenta. En Préstamos y deudas cambia el mes para comparar la suma ponderada y la completa.
5. Pulsa Condonar y escribe $200. Se cubren las últimas dos cuotas. Quedan $700 por cobrar y la deuda bancaria sigue en $1,200 mientras no pagues al banco. El detalle separa condonaciones y cobros. Para revertir usa Deshacer condonación.
6. En Límite y fijos cambia el porcentaje general o define el de una persona desde Personas → Editar. Cada compra conserva el porcentaje confirmado al guardarla. El ajuste modifica tu margen de planificación y deja intacto el pago bancario.

[Reglas de vinculación y ponderación](../docs/DATA_MODEL.md#alpha-51). Usa datos de prueba. Si abres cada HTML en una ruta diferente, el navegador puede crear libros locales independientes.

## Recorrido de Alpha 5.0

1. En Balance abre Tarjetas de crédito → + Tarjeta. Prueba con una línea de $10,000 y corte y pago el día 22. El saldo inicial es cero salvo que indiques una deuda anterior con signo negativo. Para configurar una cuenta de crédito previa, entra en Cuentas → Crédito → Editar.
2. En Comprar elige la categoría, registra $6,000 y selecciona Meses sin intereses con 12 meses. La deuda aumenta $6,000. Disponible en efectivo conserva su valor y el crédito disponible baja a $4,000. Abre Mensualidades futuras para ver el detalle por compra.
3. Prueba Pagar con $100 desde Efectivo. La deuda baja a $5,900 y se liberan $100 de línea. Los pagos también pueden registrarse como transferencias hacia la tarjeta.
4. Para diferir una compra de contado sin abonos, abre el movimiento en la tarjeta y cambia la modalidad. Introduce el total pactado si incluye intereses. El nuevo plan inicia en la fecha de la conversión.
5. Registra el mínimo del corte conforme al estado de cuenta. Usa Otros abonos → Cashback cuando el abono ya esté acreditado. Comprueba las cifras en el desglose mensual de Préstamos y deudas.
6. Para editar la tarjeta, usa Cuentas. Cambiar los días de corte o pago recalcula todo el calendario de la tarjeta, incluso meses anteriores.

La versión trabaja con movimientos registrados localmente. El cálculo del pago para no generar intereses es una estimación. No modela excepciones del emisor, ajustes de días inhábiles ni intereses automáticos. Se admiten compras divididas desde Alpha 5.2. [Reglas de tarjetas](../docs/DATA_MODEL.md#alpha-50).

## Recorrido

1. En Balance hay $165 disponibles. Mercado Pago presenta $65 y Efectivo $100. En Cuentas, desplegar Mercado Pago y pulsar Conciliar saldo completo. Sus $100 físicos incluyen $35 bajo resguardo de Mamá. Buscar Mamá en Cuentas permite localizar el dinero por ubicación.
2. En Balance, transferir $20 de Mercado Pago a Mercado Pago › Deudas. El saldo disponible global queda en $145. Pulsar el texto Disponible para ver los $165 propios. Revisar Sobre 120 en Cuentas. Agrupa los apartados con el mismo nombre de sobre, sin sumar dos veces el dinero.
3. Crear subcuentas dentro de un grupo. Si el dinero ya estaba registrado como saldo inicial, dejar marcada la opción de separarlo. Desmarcarla solo para importes adicionales. Para fondos recibidos más adelante, utilizar Transferir entre cuentas y comprobar los titulares. Para registrar resguardos nuevos, crear primero la persona y seleccionar esa persona como dueña de la subcuenta.
4. Pulsar la fila con tres puntos para editar, archivar, consultar operaciones o cambiar el orden. Elegir una nueva cuenta principal desde Editar. Solo se archivan cuentas a cero y sin descendientes activos. Se conservan los enlaces históricos.
5. Desde Categorías añadir una subcategoría y desde Personas probar el apodo opcional. Crear un gasto vinculado y comprobar ambos historiales. Los conteos por categoría son directos. El historial de una persona incluye sus resguardos.
6. El teclado integrado se puede alternar con el del sistema. El sol o la luna cambian el tema. Las preferencias visuales son independientes del libro.

## Desarrollo

Desde yess-v4 con Node 22.12 o posterior, ejecutar npm ci y npm run dev. Para compilar y probar siguen disponibles estos comandos.

```sh
npm test
npm run standalone
npx playwright install chromium
npm run test:e2e
```

El archivo dist/YESS-4-Beta1.16-16.7.1.html incluye CSS, JavaScript y la licencia de Lucide. Al abrirlo directamente la persistencia depende del navegador y de la ubicación. Playwright acepta CHROMIUM_PATH para usar una instalación local. El servidor de pruebas utiliza dist en el puerto 4173. Netlify publica la compilación web de YESS 4.

Las pruebas cubren dominio y captura en Chromium. Verificar con teclado virtual real antes de publicar. No hay sincronización con bancos, reglas semanales de sobres, cuentas multiusuario ni restauración definitiva en esta versión.

## Recorrido de Alpha 4

1. En Balance pulsa Préstamos y deudas. También se abre desde Movimiento → Préstamos y abonos. Usa + Préstamo y elige una persona o registra una institución.
2. Prueba Me prestaron con $1,000 el 31 de enero de un año pasado. Deja vacío el total y elige Pagos libres. Registra un abono de $500 el 15 de febrero del mismo año.
3. Cambia el mes y abre Desglose del mes. Con el libro vacío, enero tiene $1,000 de financiamiento recibido, flujo de +$1,000 y $1,000 por pagar al cierre. Febrero muestra $500 de capital devuelto, flujo de −$500 y $500 por pagar. Ingresos y gastos ordinarios quedan en cero en ambos meses. Las tarjetas de préstamos muestran el estado actual.
4. Prueba $500 en cinco cuotas fijas. Abona $40 y luego $160. La primera cuota queda parcial y después aparecen dos cubiertas. Toca un movimiento en Actividad para abrir su historial. Para corregirlo, deshaz los abonos desde el último en orden inverso. Solo se puede eliminar un origen sin abonos.
5. Con dos obligaciones opuestas de la misma persona, pulsa Compensar y confirma el importe. El efectivo se conserva. Deshacer elimina los dos apuntes de la compensación.
6. Límite y fijos permite elegir importe y modo y sumar suscripciones a la previsión. Los fijos no crean pagos automáticos. Registra el gasto cuando lo pagues. Para preservar los meses anteriores, indica el último mes de vigencia en vez de quitar el fijo.

[Reglas de cálculo y almacenamiento](../docs/DATA_MODEL.md#alpha-4). El HTML abierto como archivo puede guardar un libro distinto por ruta. Conserva tu copia previa. Usa datos de prueba hasta completar la migración y la restauración.
