# YESS 4.0 · Modelo de datos

[Especificación](MASTER_SPEC.md) · [Contrato Blazor v2](datos.md) · [Código de dominio](../yess-v4/src/core/ledger.ts)

## Esquema experimental del libro local

Clave exclusiva de la demo `yess.v4.alpha3.demo`. No se mezclan libros Alpha 1 o 2, el ejemplo anterior de resguardos ni el respaldo v2.

| Entidad | Campos y reglas |
|---|---|
| Book | version 4, revision creciente, primary apunta a una cuenta propia activa, items aporta catálogos y entries contiene el historial. |
| Item | id estable, type account/category/person, name, color, emoji, parent opcional y archived. Solo hay un nivel de descendencia. El orden es el del arreglo. |
| Cuenta | initial en centavos, nature, owner opcional vinculado a una persona, hidden para ocultar en inicio, reserved para excluir del disponible y envelope para agrupar reservas propias. |
| Categoría | scope de Ingreso, Gasto o Ambos. El filtro de captura aplica el alcance de cada fila. |
| Persona | alias y role. Vincular como contraparte de un movimiento es distinto de ser propietaria del saldo. |
| Entry | id, date local, kind, account, to solo en transferencia, cents positivo, category por ID o marca Transferencia, person opcional, title y note. |

El saldo directo suma el inicial y las entradas menos las salidas. Una transferencia debita y acredita con un solo registro. Corregir sustituye por ID y borrar revierte ambos efectos. Desde 16.2.5 se permite cambiar de propietario con aviso entre cuentas sin crédito. Las reservas propias no admiten saldo negativo. Un resguardo admite saldo negativo con advertencia.

El grupo suma su saldo directo y el de sus hijos propios sin crédito. Disponible excluye también reservas. Ocultar un grupo de inicio conserva los totales. La conciliación agrega resguardos, excluyendo crédito. El listado de resguardos muestra saldos por persona y ubicación. La actividad incluye resguardos identificados por el campo owner de origen y destino. Las estadísticas de ingresos y gastos los excluyen. Un crédito se presenta aparte con saldo firmado. No se calcula patrimonio neto en este incremento.

Separar dinero de apertura reasigna parte del saldo inicial del grupo al crear la subcuenta. La suma física se conserva. Se limita al saldo inicial y directo disponible. Una reserva compartida se identifica por el mismo texto de sobre y su total es una vista derivada. La versión de producción requerirá identificadores de sobre y un registro de cambios.

## Lectura del esquema 2

[preview.ts](../yess-v4/src/core/preview.ts) procesa en memoria un JSON de hasta 10 MB seleccionado por el usuario. Requiere nombre yess, versión 2 y cinco colecciones con IDs únicos en cada una. No escribe, importa, reconcilia ni envía información. Al cerrar se descartan los resultados. No se debe compartir el archivo.

- Cuenta = saldo inicial + ingresos − egresos. Una cuenta inexistente invalida la proyección.
- Flujo ordinario = neto por mes de ocurrencia, excluidas transferencias y las cuatro categorías de deuda. Solo se muestran meses con movimientos ordinarios.
- Referencia = tipo de obligación y texto heredado. El total pactado o principal se reduce por pagos o abonos asociados. Se alertan orígenes múltiples, pagos sin origen y excedentes. Una referencia inconsistente se investiga antes de aceptarla.
- Enlaces = referencias a catálogos inexistentes o falta de persona o referencia en deuda. Las transferencias se agrupan por día y monto. Una coincidencia múltiple requiere revisión aunque los importes estén balanceados.
- El análisis permite identificar diferencias. No comprueba la autenticidad del archivo ni sustituye una migración con validación completa.

## Diseño de producción pendiente

Conservar los identificadores de catálogo durante la migración. Vincular cada pago con deudaId y cada cuota con su calendario. Preservar referencia legible y fecha de alta. Distinguir una obligación de los movimientos que la liquidan.

Un sobre agrupa asignaciones con cuentaId, sobreId, periodo e importe. Reservar reduce la disponibilidad libre sin cambiar patrimonio. Mover entre cuentas cambia la ubicación y consumir la reserva enlaza con un solo movimiento. Un beneficio de una suscripción no genera otro cargo.

El lector v2 deberá producir un borrador separado, conciliar por cuenta, mes y obligación, detener casos ambiguos y permitir volver al documento original. Las credenciales y los estados de envío se excluyen del formato compartible.

## Alpha 4

El libro conserva la versión 4 y la clave de Alpha 3. Los campos nuevos son opcionales para poder leer libros sin préstamos. Una versión antigua puede rechazar el nuevo libro. Mantener copias separadas de prueba.

El movimiento inicial guarda loan.id igual a su propio ID y loan.opening con tipo, total pactado en centavos, cuotas y fecha límite opcional. Cada abono contiene el mismo loan.id y su desglose. El campo kind da el sentido del flujo si hay cuenta. El resultado económico se calcula con spending y economicKind. Un registro sin cuenta se admite para gastos financiados o compensaciones enlazadas. El editor ordinario impide alterar estos vínculos.

| Operación | Efecto inicial | Liquidación |
|---|---|---|
| Yo presté o pagué por alguien | Sale capital y aumenta lo que me deben | Entra el cobro. Solo intereses y cargos son ingreso |
| Me prestaron | Entra capital y aumenta lo que debo | Sale el abono. Solo intereses y cargos son gasto |
| Pagaron por mí o compra financiada | Se reconoce el gasto original y aumenta la deuda sin mover efectivo | Sale el abono y solo los cargos añaden gasto |
| Compensación | Dos registros recíprocos con pair, persona, fecha e importe comunes | Reduce ambas obligaciones sin flujo de cuenta |

### Cuotas y cargos

- El total vacío toma el principal. La diferencia cubre intereses y comisiones. La propuesta proporcional usa cargos pendientes sobre saldo pendiente y redondeo a centavos. Se puede ajustar antes de guardar. Al compensar, la otra deuda usa la proporción automática. Un cobro superior al saldo requiere confirmar el excedente como ingreso por intereses o corregir el importe.
- Los abonos se aplican primero a la cuota más antigua. El reparto de centavos sobrantes comienza por la primera cuota. Mensual conserva el día base y lo limita al último día del mes. Semanal son siete días y quincenal quince. Las fechas personalizadas deben estar en orden y sumar el total. Se admiten hasta 600 cuotas.
- Desde 16.3.2.1 se permiten abonos individuales desde la fecha de origen, incluso entre pagos existentes. El historial se ordena por fecha descendente y conserva el orden del libro para empates. Las compensaciones mantienen el control cronológico de los dos préstamos. Las operaciones de préstamo se capturan hasta hoy. La fecha de vencimiento puede ser futura. Las consultas de cierre excluyen abonos de meses posteriores. Los saldos pendientes incluyen los cargos acordados.

### Compromisos

Book.policy agrupa límite, modo y fijos con inicio y fin inclusivos. Por defecto son 50 000 centavos en modo informativo. La suma incluye abonos de salida completos del mes, pendientes de cuotas o vencimientos de ese mes al cierre, y fijos activos. Una cuota pagada se descuenta de lo pendiente. Las deudas sin fecha cuentan al pagar. Las vencidas se identifican en la tarjeta y permanecen asignadas al mes previsto. La compensación reduce lo pendiente sin salida. Los fijos son previsiones independientes y no concilian automáticamente con transacciones.

El modo preventivo solicita confirmación y el restrictivo bloquea nuevos compromisos con fecha que incrementen el exceso de algún mes. Los dos permiten contabilizar pagos reales. El modo informativo solo muestra el margen. Las pruebas de dominio están en [loans.test.ts](../yess-v4/tests/loans.test.ts) y las de interfaz en [loans.spec.ts](../yess-v4/tests/loans.spec.ts).

## Alpha 5.0

La cuenta Crédito puede incluir card con línea en centavos, día de corte, día de pago, fecha de configuración, estado y mínimos por fecha de corte. El emisor, red, últimos cuatro dígitos, tasa y anualidad son opcionales. Los días se ajustan al último del mes sin alterar la referencia del mes siguiente. La compra del día de corte entra en ese ciclo. El pago vence en la primera ocurrencia del día elegido estrictamente posterior al corte. El saldo inicial negativo se asigna al ciclo de configuración.

- Contado genera un gasto único. A meses se añade terms con cantidad de cuotas, fecha de inicio y costo financiero total en centavos. Los centavos sobrantes se distribuyen en las primeras cuotas. El capital completo afecta el gasto en la fecha de compra y el costo financiero se reconoce al iniciar el plan. El diferimiento conserva el ID de la compra. El calendario anterior se usa para cierres previos a la conversión.
- El saldo utilizado incluye los cargos financieros pactados. La tasa y la anualidad solo sirven de referencia. Los planes no simulan intereses rotativos, comisiones futuras, mora ni bonificaciones del emisor.
- El abono desde una cuenta propia es una transferencia. Reduce efectivo y deuda, sin repetir el gasto. El cashback manual es un ingreso acreditado a la tarjeta. Reduce la deuda sin incrementar el efectivo. Un saldo a favor se presenta aparte.
- En cada consulta se agrupan las cuotas por vencimiento y se aplican los abonos acumulados a las cuotas más próximas primero. El pago estimado para no generar intereses es el pendiente de los cortes cerrados, incluidos los vencidos. El mínimo se registra por corte y se reduce por pagos posteriores al corte hasta el saldo facturado restante. El estado de cuenta del emisor es la referencia para pagar.
- El compromiso mensual suma lo efectivamente abonado durante el mes y las cuotas que aún faltan de ese mes. La proyección usa el 100 % de las obligaciones de tarjeta. No se crea una deuda duplicada en préstamos.
- Ver [dominio](../yess-v4/src/core/cards.ts), [pruebas de cálculo](../yess-v4/tests/cards.test.ts) y [pruebas de captura](../yess-v4/tests/cards.spec.ts).

## Alpha 5.1

Una compra nueva para un tercero vincula dos registros en la misma revisión. El cargo de tarjeta guarda claim con el ID de la cuenta por cobrar y el porcentaje confirmado. La apertura de préstamo usa loan.opening.purchase para referirse al cargo, con persona y fecha coincidentes. Esta apertura no mueve efectivo. El total por cobrar incluye los cargos pactados cuando hay meses con intereses. El precio y los cargos de esa compra se excluyen del consumo personal. Los cobros aumentan el saldo de la cuenta elegida y reducen el importe por cobrar. Los pagos al emisor se realizan por separado.

- Por defecto se copian fechas e importes de las cuotas bancarias al crear la compra. Se puede elegir un plazo libre, una fecha límite o un plan mensual con otra cantidad de cuotas y primer vencimiento. El calendario de la persona queda independiente.
- La prioridad es porcentaje de la compra, porcentaje de la persona y porcentaje general. El valor inicial es 75 %. Se aceptan enteros entre 0 y 100. Solo se ponderan compras de tarjeta marcadas explícitamente para otra persona. No se infiere un vínculo por asignar una persona a un movimiento.
- En cada cierre se aplican los cobros y compensaciones desde el principio del importe original y las condonaciones desde el final. Los importes ya recuperados o asumidos pesan 100 %. En una cuota de $100 con $40 recuperados, el importe ponderado al 75 % es $40 + $45 = $85. El cálculo opera en centavos. La ponderación se aplica a la parte correspondiente de los pagos efectivamente realizados en el mes y al pendiente de las cuotas que vencen en ese mes, evitando duplicar los abonos.
- Los modos preventivo y restrictivo usan el importe ponderado para compras nuevas. Se permite registrar hechos posteriores aunque aumenten el valor ponderado. El saldo del emisor, el uso de línea y el pago estimado conservan sus importes completos.
- Una condonación parcial o total solo se registra en una obligación por cobrar. El movimiento virtual lleva loan.waived. No genera ingreso, gasto ni flujo. Se puede deshacer el último evento. Eliminar el origen sin abonos elimina también la compra vinculada. La edición directa, el diferimiento posterior de compras ya vinculadas y la división entre varias personas quedan fuera de esta entrega.

[Dominio](../yess-v4/src/core/thirdParty.ts) · [Pruebas de cálculo](../yess-v4/tests/thirdParty.test.ts) · [Pruebas de interfaz](../yess-v4/tests/thirdParty.spec.ts)

## Alpha 5.2

[Guía de migración](YESS-Migracion-v4.md) · [Contrato JSON](../yess-v4/src/core/book.schema.json) · [Conversor](../yess-v4/src/core/importer.ts) · [Reparto](../yess-v4/src/core/split.ts)

La raíz mantiene version 4 y admite goals como referencia. La copia temporal solo pasa a yess.v4.alpha52.import por guardado manual. Los registros review participan en saldos directos, pero quedan pendientes de conciliación económica. La app compara la suma en centavos para cada cuenta v2. La conciliación de saldos por sí sola no garantiza la clasificación correcta.

El cargo raíz de una compra dividida contiene parts y su categoría de referencia corresponde a la primera parte. Los informes usan la categoría y el importe de cada parte. Las partes ajenas crean aperturas virtuales enlazadas mediante claim. Cada mensualidad se distribuye proporcionalmente sobre el saldo restante de cada concepto. La última parte recibe el residuo en centavos. Los cargos financieros se reparten de la misma forma y solo la porción propia se reconoce como gasto personal. Un borrado revierte todo el grupo cuando no existen abonos.

## Alpha 5.3 · Correcciones de reparto

Se conserva el esquema 4. Al editar, el borrador identifica cada préstamo mediante su ID original, independiente de la posición de la fila. Este dato de edición no se escribe en el JSON. El guardado conserva la identidad del cargo, su posición, cuenta, fecha, precio y condiciones financieras. Recalcula el reparto de cargos financieros y cuotas y valida el conjunto en una revisión.

Si una parte tiene cobros, compensaciones o condonaciones, se conserva la persona y el total revisado debe cubrir al menos el importe resuelto, descontando excedentes ajenos al capital pactado. Quitar la parte o reasignarla requiere deshacer antes los movimientos vinculados. Las partes nuevas crean sus propios préstamos cuando corresponde. Se puede corregir el historial de gasto y de compromisos porque el cambio se aplica a la compra original.

## Alpha 6

El libro v4 admite `subscriptions` opcional. Cada vigencia contiene `id`, `name`, `cents`, `account`, `category`, `start` (fecha local), `every` (1, 2, 3, 6 o 12 meses), `benefits` (textos sin coste) y `skips` (meses omitidos). Son opcionales `person` y `end` (mes inclusivo). El día se ajusta al último disponible en cada mes. Una edición desde un mes posterior cierra la vigencia anterior y crea otro identificador. Se rechazan cambios que eliminen cargos registrados.

Cada gasto confirmado lleva `renewal` con `service` y `period` (AAAA-MM). La pareja es única. La fecha real, importe, persona y cuenta pertenecen al movimiento. Cuando se adelanta el importe completo por otra persona, `claim` enlaza la cuenta por cobrar, libre para efectivo o débito y con el vencimiento de la tarjeta para crédito. Se mantiene el importe completo del adelanto en efectivo o débito para el límite. La tarjeta usa la ponderación de la persona o la general.

La previsión de débito se sustituye por el gasto real en el mes del movimiento. En crédito se prevé al vencimiento y, al confirmar, el calendario bancario toma el relevo. El resumen de Suscripciones agrupa por periodo del servicio. La comprobación preventiva o restrictiva al crear y editar contempla el primer año de cada vigencia y los meses conocidos de compromisos. Los cargos efectivos se pueden registrar aunque excedan el límite. El historial se conserva dentro del libro local.

## Alpha 7 · Histórico de planes anteriores a 7.2

El objeto opcional `budget` del libro v4 contiene `weekly` en centavos (25 000 por defecto) y `plans`. Cada plan guarda `id`, `bag` (nombre del sobre), `accounts` (identificadores de los apartados propios reservados), `target` en centavos y fechas locales inclusivas `start` y `end`. Se permiten hasta 366 días y se rechazan ciclos superpuestos en el mismo sobre. La vinculación de cuentas se fija al crear el ciclo. El libro conserva los registros al borrar el plan.

Los importes se reconstruyen con el saldo inicial y los movimientos fechados hasta la consulta o cierre. Una transferencia entre apartados del mismo sobre es interna. Apartar y liberar modifican el aporte neto. Los gastos o abonos a tarjeta desde el sobre cuentan como utilización. Las transferencias entre sobres redistribuyen la reserva y se neutralizan en el total semanal. El dinero ajeno y el crédito quedan excluidos de los apartados.

El faltante equivale al objetivo menos el saldo reservado y lo utilizado durante el ciclo, con mínimo cero. El saldo anterior se aprovecha. La sugerencia divide lo que falta entre la semana actual y los lunes restantes hasta la fecha objetivo. Se descuenta lo ya aportado esta semana y se reparten primero los centavos residuales. Los adelantos reducen las siguientes aportaciones. Al terminar, el déficit queda en el ciclo cerrado. El tope semanal es informativo, global y no versionado. El margen se calcula restando el aporte neto positivo del conjunto de sobres. Los pronósticos solo usan movimientos registrados y pueden cambiar al corregirlos.

## Alpha 7.1

El campo opcional `cycles` contiene un registro por mes guardado (`month` en AAAA-MM). Cada `rounds` contiene cuatro listas independientes con destinos ordenados por prioridad. Cada destino guarda `name`, `target` y `saved` en centavos para los importes. El estado completo se deriva de `saved >= target`. El total de avances no puede superar la suma de objetivos de la ronda.

Al consultar un mes sin registrar se propone la R4 del último mes anterior guardado, con avances a cero. Confirmar o modificar crea una copia independiente. Editar desde una ronda conserva los avances por nombre desde esa ronda hasta R4 y protege los destinos con avances frente a borrado o cambio de nombre. Las marcas carecen de efectos contables. El dinero que queda en los apartados sigue en el libro al cambiar de mes.

## Alpha 7.2 · Agrupación de saldos

El nombre en Item.envelope identifica el grupo actual. El saldo es la suma de los saldos directos de los apartados propios reservados activos de ese grupo. Renombrar o desagrupar modifica la etiqueta. Se conservan movimientos, reservas y avances de cycles. Se conserva el campo budget de libros anteriores en las exportaciones sin usar sus planes ni su tope en la interfaz. Los planes históricos pueden mantener el nombre anterior después de reagrupar.

## Alpha 8 · Metas

El arreglo opcional goals conserva id, name, target en centavos, priority, completed y archived. Los campos nuevos son opcionales. active permite hasta cinco activas con importe positivo. type clasifica compra, ahorro o fondo de emergencia. due y note registran fecha deseada y notas. final congela la cifra alcanzada. Los deseos pendientes de versiones anteriores quedan inactivos.

Una meta manual suma history (fecha, centavos con signo y nota) y, si se selecciona destination, los avances de ese nombre en cycles desde el mes since. La coincidencia es por nombre. Si se cambia el nombre del destino futuro hay que revisar el vínculo. Sincronizar las casillas es reversible. Un retiro manual solo puede reducir aportaciones manuales.

Si existe account, el saldo inicial y los movimientos de esa subcuenta son la fuente del progreso. Las casillas se muestran por separado. Se evita que dos metas activas compartan cuenta o destino. Las metas vinculadas muestran la historia de la subcuenta, incluso anterior a la activación.

La fecha orientativa divide el faltante por el avance diario neto de los últimos 28 días. Se requieren dos fechas distintas y avance neto positivo. Las rondas carecen de fecha de depósito y se aproximan con los días 1, 8, 15 y 22. El cálculo omite horizontes superiores a 36 500 días.

## Alpha 9 · Balance patrimonial

El balance se calcula a partir del libro completo, sin duplicar importes derivados. El disponible suma saldos directos de cuentas propias libres y el total propio incluye las reservas. El patrimonio neto es el total propio más cobros pendientes y saldos a favor de crédito, menos los préstamos por pagar y la deuda de crédito. Se usan los importes finales pactados pendientes, incluyendo cargos acordados. La deuda de una tarjeta corresponde a su saldo contable negativo, incluidas las compras a plazos. Cada cuenta de crédito con saldo positivo se presenta a favor. La ponderación del límite mensual no reduce el pasivo.

Una compra por encargo mantiene dos vínculos independientes. El cobro extingue el derecho frente a la persona y aumenta el efectivo. La deuda bancaria permanece hasta registrar el pago. Una condonación reduce lo recuperable. Los resguardos se muestran fuera del patrimonio. Una marca de reparto o una meta manual carecen de efecto contable.

El campo opcional checks conserva revisiones en orden de registro. Cada una guarda account, label, date, group, expected y observed. Los importes son centavos con signo. La diferencia se calcula como observed menos expected. Cuando group es verdadero se incluyen los saldos directos de la ubicación y sus apartados, incluso resguardos. Cada registro conserva las cifras originales aunque se corrijan movimientos después. La revisión nunca crea un asiento ni modifica la base de apertura.

## Alpha 10 · Calendario financiero

El calendario es una consulta derivada. Conserva el JSON v4 sin añadir colecciones. Las cuotas pendientes se calculan con los abonos y condonaciones registrados hasta hoy. Las deudas sin fecha quedan fuera. Cada tarjeta agrupa importes pendientes por vencimiento de acuerdo con su calendario de cortes. Se usa la obligación íntegra ante el emisor. El total por cobrar conserva el vínculo independiente con el tercero.

Los importes de renovaciones pendientes se muestran aparte. Las omisiones y los periodos registrados se excluyen. Los cortes y las fechas deseadas de metas activas tienen importe cero para el cálculo. La agenda muestra los pagos, cobros y renovaciones pendientes anteriores en una sección separada. Las fechas de corte pasadas y las metas antiguas solo se consultan en su mes. Los saldos son los pendientes actuales, incluso al navegar por otro mes.

## Alpha 11 · Proyección de dinero propio

Los escenarios se almacenan fuera del libro en yess.sim11.demo o yess.sim11.import. Cada objeto guarda id, fecha de creación, parámetros actuales y una serie diaria de saldos iniciales en centavos. Editar conserva la serie. Duplicar toma una nueva instantánea. Se comparan periodos coincidentes. El JSON del libro queda intacto.

El cálculo parte de los saldos de apertura propios y aplica ingresos, gastos y transferencias según su efecto neto. Incluye reservas, excluye fondos ajenos y cuenta el pago bancario cuando sale dinero de la cuenta propia. A partir de mañana se aplican las fechas del calendario, los supuestos y el ingreso configurado. Los movimientos con fecha contable futura no se consideran realizados. Antes de un horizonte futuro se incorporan los compromisos conocidos que vencen entre mañana y el comienzo del horizonte.

Los pagos fechados pendientes se consideran al 100 %. Los vencidos se sitúan mañana. Los préstamos por pagar sin fecha no se programan. Los cobros con fecha admiten 100 %, 50 % y 0 %. Los atrasados y sin plazo requieren una fecha hipotética. Las renovaciones futuras con tarjeta pasan a su vencimiento. Las renovaciones anteriores sin confirmar no se descuentan. Los fijos simples se estiman el último día del mes. El límite personal se compara solo con las obligaciones futuras del mes, sin ponderar ni incluir compras al contado.

El histórico de gastos hormiga promedia tres meses completos, incluidos meses sin registros. Incluye gastos simples propios de hasta $50 y excluye transporte, crédito, pagos vinculados, compras divididas, préstamos y revisiones. La cantidad se reparte por día natural, con los centavos restantes al principio. Las cuotas simuladas mensuales usan la misma regla y ajustan el día al fin de mes. Los pagos simulados posteriores al horizonte se informan aparte.

## Alpha 12 · Estadísticas

Los informes se calculan en centavos al abrir la vista. Cada movimiento aporta el importe económico de monthly. Las transferencias, pagos de capital, resguardos y registros en revisión quedan fuera de las gráficas. Los repartos aportan los conceptos propios por separado y los cargos propios de tarjeta entran al comenzar el plan. El filtro de cuenta toma el ID exacto y el de categoría incluye sus hijas.

Pagos mensuales = deuda y crédito pagados + cuotas pendientes del mes + suscripciones de forecast. Las renovaciones cargadas a tarjeta se contabilizan por las cuotas. Se omiten la ponderación personal del límite y las reglas genéricas de proyección. Normal = pagos / ingresos registrados. Real = pagos / (ingresos registrados − transporte fijo). Sin una base positiva se omite el porcentaje. Un importe vacío deja el real sin calcular.

La clave local yess.transport.v12. seguida del ID de la cuenta principal guarda los IDs de transporte. El sufijo .fixed.AAAA-MM identifica el gasto fijo de cada mes. Estas preferencias se comparten entre libros con la misma clave en el navegador y quedan fuera del JSON. No generan movimientos.

## Alpha 13.1 · Catálogos

El libro v4 admite catalogOrder opcional. smart prioriza favoritos y luego frecuencia, usage toma la frecuencia, name usa orden alfabético en español y manual conserva el orden de items. Cada movimiento cuenta una vez por elemento y grupo, incluso con varias partes. Se excluye la apertura auxiliar de una compra para terceros.

Item añade favorite, description, relation, hideHistory y archivedBy opcionales. Se conserva alias de archivos previos. La relación libre es independiente de role. El archivo de un grupo marca con archivedBy solo las hijas que estaban activas. La restauración respeta archivos anteriores. hideHistory cambia el filtro de Actividad sin modificar el cálculo financiero.

La fusión trabaja sobre una copia y la valida antes de confirmar una única revisión. Actualiza referencias de movimientos, partes, suscripciones, cuentas dependientes, resguardos y cuenta principal. Mantiene IDs de movimientos, vínculos de préstamos y ponderaciones históricas. Suma aperturas de cuentas compatibles y amplía el alcance de categorías a Ambos cuando difieren. Una colisión de nombres o una transferencia interna impide confirmar. La vista previa no escribe en almacenamiento.

## Alpha 13.2 · Etiquetas

Los campos son opcionales en el libro v4. tags es una lista ordenada de objetos con id estable, name, emoji, color hexadecimal y archived opcional. Cada movimiento admite tagIds con cero a dos identificadores distintos que deben existir en tags. El validador del libro aplica el límite y las referencias también al importar. Archivar conserva las asignaciones. Cambiar la posición solo reordena tags.

La etiqueta cubre el movimiento completo. Cada concepto económico hereda las referencias de su movimiento y se filtra una sola vez. El cruce exige ambas etiquetas. Las transferencias y el capital devuelto no se contabilizan como gastos. En compras divididas únicamente contribuyen la parte propia y sus cargos aplicables. Las estadísticas incluyen el historial oculto según la política de Alpha 13.1. Las tarjetas de distintas etiquetas pueden compartir movimientos y no son sumables.

## Alpha 13.3.1 · Registro inteligente

La captura consulta el libro activo sin generar un perfil adicional. El interruptor local yess.v4.ui.auto se guarda por navegador y queda fuera del JSON. Se normalizan espacios, mayúsculas y acentos. Las entradas de Transporte sin título se reconocen por categoría. Se separan ingresos y gastos y se excluyen transferencias, préstamos, compras divididas, resguardos, crédito, renovaciones, planes, cuentas por cobrar, registros en revisión y elementos archivados.

Las propuestas usan hasta diez registros en orden descendente de fecha. Para aplicar un valor hacen falta al menos tres coincidencias exactas de título y tipo. Se exige una frecuencia mínima del 80 % para cuenta y categoría y del 100 % para persona. El importe usa únicamente las tres coincidencias más recientes. Si las tres son iguales, se completa ese valor aunque haya otros más antiguos. De lo contrario, se sugieren hasta dos valores distintos en orden de recencia. A igualdad de fecha se respeta el orden del libro, donde las altas nuevas se insertan al inicio. El usuario conserva el control de los campos que modifica. Las sugerencias no cambian el libro. El alta rápida se valida y guarda en una revisión independiente, con el mismo formato v4 de los catálogos.

## Alpha 14.1 · Plantillas

El libro v4 admite una lista opcional `templates`. Si falta, se ofrecen dos accesos de transporte según el catálogo y la cuenta principal. Una lista vacía indica que se retiraron todos. El primer cambio guarda la lista y fija las cuentas de cada plantilla. Una fusión de catálogo actualiza los identificadores. Si dejaría una transferencia con origen y destino iguales, se rechaza.

Cada plantilla guarda `id`, `title`, `kind`, `account`, `category`, `cents`, `pin` e `instant`. Admite `to` para transferencias, `person` para ingresos o gastos y hasta dos `tagIds`. Cero centavos indica importe variable y obliga a abrir el editor. El registro inmediato genera un movimiento con fecha local e identificador nuevo. La reversión solo actúa sobre ese movimiento mientras el libro sigue en la misma revisión.

La cuenta predeterminada es `primary`. Las preferencias del navegador usan el prefijo `yess.v4.ui.` y quedan fuera del JSON. Los importes siguen en centavos de MXN y las fechas del libro en YYYY-MM-DD.

## Alpha 14.2 · Persistencia local

La base IndexedDB `yess.v4.library` contiene `books` y `preferences`. La clave `active` recuerda el último libro elegido. Cada registro contiene un ID estable, nombre, fecha de actualización, versión de escritura aleatoria (`stamp`) y `data` con el libro v4. El JSON exportado conserva el formato de `data` y excluye la identidad local. Duplicar asigna otro ID y conserva los vínculos internos.

El guardado retira la versión esperada e inserta la siguiente en una sola transacción con índice único por ID. Si otra pestaña sustituyó esa versión, la inserción falla y toda la transacción se revierte. Se ofrece un JSON de recuperación con los cambios en memoria. Al eliminar un libro queda únicamente una reserva de ID y versión para impedir que una pestaña antigua lo restaure. El índice por nombre excluye estas reservas. La comprobación del máximo de tres y de nombres repetidos se hace dentro de la transacción de creación.

En la primera apertura se valida y copia `yess.v4.alpha3.demo` cuando está disponible. Se conserva esa clave como respaldo para versiones anteriores. La copia manual `yess.v4.alpha52.import` se puede abrir y convertir en otro libro. Las vistas temporales siguen compartiendo un espacio de prueba. Proyecciones y ajustes de transporte se guardan en localStorage bajo un prefijo por libro y quedan fuera del JSON y del duplicado. El libro heredado mantiene sus claves originales. La interfaz comparte preferencias locales entre libros. El almacenamiento local depende del navegador, origen y perfil.

## Alpha 14.3 · Exportaciones por libro

- El JSON v4 contiene el libro en centavos y pasa por el validador nativo antes de solicitar la descarga. Excluye la identidad local, la configuración del dispositivo, los escenarios de proyección y la selección de transporte.
- El JSON para análisis agrega los conceptos de Estadísticas por mes y categoría. Los totales se calculan en centavos antes de expresarse en pesos. También alimentan las dos primeras hojas del XLSX. Las filas no son una reconstrucción del libro.
- El listado en JSON, CSV y la tercera hoja del XLSX representan una fila por entrada original, incluidas operaciones fuera del balance personal. Los textos se almacenan como cadenas en XLSX. El CSV evita que se interpreten como fórmulas los valores con inicios de fórmula.
- Cada registro IndexedDB incluye la fecha local de creación. La actualización desde 14.2 utiliza la fecha de la última modificación como referencia inicial. El dato local yess.backup.<id> registra el día en que se solicitó una descarga completa. El aviso compara días del calendario local al iniciar, volver al primer plano y durante el uso. Los informes, las copias temporales y la sincronización no reinician el plazo.

## Alpha 14.4 · Privacidad

La preferencia local `yess.v4.ui.amounts` cambia la presentación de los importes. La clave `yess.v4.ui.coded` preselecciona el uso de códigos en informes nuevos. Ambas preferencias se comparten entre libros del mismo navegador y origen. El esquema financiero y el respaldo JSON v4 permanecen intactos.

Para generar un informe con códigos, el exportador crea un mapa transitorio por tipo de entidad e ID. Un ID de cuenta mantiene el mismo código tanto en origen como en destino de una transferencia. El detalle y las categorías del XLSX usan el mismo mapa. Los códigos se asignan por orden de aparición y pueden cambiar entre archivos. La tabla de correspondencias nunca se exporta. El resultado conserva importes, fechas y clasificaciones, por lo que se trata de seudonimización y existe riesgo de reidentificación.

## Alpha 14.5 · Gist por libro

Adaptación de GITHUB_GIST_SYNC_STANDARD.md v1.0. IndexedDB conserva la autoridad local. La clave yess.gist.v1.<id> en localStorage guarda ID de Gist, versión remota confirmada, marca local, fecha de última coincidencia, política automática y token opcional. Si la marca local cambia tras guardar, el libro tiene cambios por enviar. Ninguno de estos valores viaja en el esquema de exportación. Borrar un libro también retira su vínculo local.

El formato remoto yess.gist.v1 encapsula metadatos y un libro v4 validado. El adaptador usa Web Crypto con AES-GCM de 256 bits, IV aleatorio de 12 bytes y clave derivada de la frase con PBKDF2-HMAC-SHA256, 600 000 iteraciones y sal aleatoria de 16 bytes. La versión del formato forma parte de los datos autenticados. La frase y las credenciales quedan fuera de la carga. Un filtro rechaza patrones comunes de credenciales antes de cifrar. El libro local y los JSON descargados permanecen sin cifrar.

La sincronización lee el Gist secreto y comprueba el formato, los límites, la integridad y el esquema nativo. Compara el contenido y la huella del conjunto de archivos con la última versión confirmada. Antes de enviar vuelve a leer el Gist y verifica la marca persistida en IndexedDB. En una actualización se añade un nombre único y solo se retiran las versiones ya observadas. Una lectura posterior confirma el contenido recibido. Si aparecen ramas simultáneas, se requiere elegir la copia y confirmar su publicación. Se admiten hasta ocho versiones simultáneas en un Gist exclusivo de YESS. No se garantiza exclusión mutua entre dispositivos ni se fusionan operaciones automáticamente.

Los fallos temporales reintentan la sincronización tras 7, 15 y 20 segundos, respetando las esperas indicadas al recibir 429. La creación inicial no se reintenta automáticamente para evitar duplicados. Un error 401 descarta el token. Una copia pública, incompleta, desconocida o incompatible detiene el intercambio. La confirmación de coincidencia conserva la referencia a la última versión validada. Los cambios locales posteriores quedan pendientes.

Referencias técnicas

- https://docs.github.com/en/rest/gists/gists
- https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

## Alpha 15.1 · Diagnóstico local

El JSON v4 permanece igual. La clave local `yess.diagnostic.<id del libro>` almacena la fecha de la revisión, la versión local del libro, reglas, referencias y preferencias para ignorar, posponer o desactivar advertencias. El informe se invalida al cambiar la versión. El almacenamiento es independiente de la copia financiera y no viaja con los respaldos ni con Gist. En una importación temporal se mantiene en memoria. Al eliminar el libro también se limpia su clave de diagnóstico.

La comparación de movimientos usa tipo, fecha, importe en centavos, origen, destino, categoría, persona, título, nota y etiquetas sin importar su orden. El grupo se identifica por los identificadores de sus miembros. Una tercera captura genera otra coincidencia. La conciliación más reciente se determina por el orden de inserción y distingue cuenta individual de grupo.

La vista previa genera otro libro mediante la operación ordinaria de eliminación y valida sus saldos. La confirmación comprueba que la versión siga vigente y pasa por la misma cola de escritura y detección de conflictos que el resto de movimientos.

## Alpha 15.1.1 · Confirmaciones de duplicados

El diagnóstico local guarda en `approved` pares de identificador y huella SHA-256 de los campos comparados. Al editar o eliminar una entrada se descarta su confirmación. Cada revisión manual comprueba las huellas y excluye los grupos totalmente confirmados. Si solo una parte está confirmada, la vista previa excluye esas entradas de la selección de la copia a eliminar. La decisión no altera el JSON del libro. Las exclusiones individuales indefinidas de duplicados de la versión anterior se descartan al cargar, respetando las pospuestas y las reglas desactivadas.

## Alpha 15.2 · Recuperación por libro

Cada guardado de contenido escribe el libro y su cambio en la misma transacción IndexedDB. El contador local `seq` del registro de biblioteca avanza con cada escritura. La tienda `preferences` usa la clave compuesta `['journal', id, seq]`. La transacción descarta los cambios que excedan el límite de 50. Renombrar mantiene el contador y borrar el libro limpia su historial. El formato del JSON v4 permanece igual.

Cada cambio guarda el origen, la hora, los movimientos afectados antes y después y los valores de las demás secciones que cambiaron. Para restaurar movimientos eliminados se guarda su posición relativa. Un reordenamiento explícito conserva ambas secuencias de identificadores. El historial contiene datos financieros locales, incluso datos eliminados. Los respaldos, las copias de libro y Gist solo reciben el contenido vigente.

La recuperación compara el registro actual con el estado posterior guardado. Para movimientos la comparación se hace por identificador. Para los demás datos, por sección entera. Si hay conflicto, la recuperación se detiene. El libro propuesto pasa por la validación habitual. La confirmación vuelve a comprobar la versión persistida antes de guardar. Una recuperación genera una nueva revisión con referencia al cambio original. La recuperación de un libro descargado desde Gist no modifica la configuración de conexión.

## Alpha 15.3 · Comprobación matemática

El informe local de diagnóstico admite el mes revisado y hallazgos críticos de tipo math. Los importes calculados se conservan en memoria. El JSON v4 permanece igual. La reconstrucción usa centavos enteros con BigInt y contrasta los resultados con los totales de la interfaz. Las cuentas de crédito sin calendario conservan saldo y pagos sin generar cuotas. El flujo incluye el importe de apuntes sin clasificar aunque estos no participen en las gráficas de gastos. El cobro simulado redondea el acumulado por préstamo y asigna a cada fecha la diferencia con el acumulado anterior.

[Reglas y ejemplos](AUDITORIA-15.3.md)

## Alpha 16.1 · Compatibilidad y tarjetas

El libro conserva la versión 4. Se admite Monedero en los respaldos existentes y se presenta como Transporte. Las cuentas nuevas de este tipo usan Transporte. Los filtros explícitos de transporte en estadísticas tienen prioridad sobre la selección sugerida. Los lectores anteriores pueden desconocer el tipo nuevo.

La edición conserva el identificador de la tarjeta. Cambiar el corte o el día de pago puede modificar el calendario calculado incluso para compras anteriores. Los acuerdos independientes con terceros conservan sus condiciones. Un saldo distinto de cero o una suscripción vigente bloquean el retiro. Con saldo cero y relaciones anteriores se ofrece archivar. Solo se elimina sin vínculos y con confirmación.

Las preferencias locales navOrder y rememberPanels controlan accesos y desgloses. El resumen semanal se deriva de los movimientos. Cambiar de vista no genera operaciones.

## Alpha 16.2.1 · Hora y borradores

El campo opcional `entries[].time` admite HH:mm de 00:00 a 23:59 en hora local. La fecha contable conserva el formato anterior. Los lectores con esquema estricto anterior pueden rechazar el nuevo campo. La calculadora conserva las fracciones durante la operación y guarda únicamente el resultado en centavos.

El borrador de Movimiento se conserva sin cifrar en localStorage del navegador, separado por libro. Puede incluir notas y nombres. Se elimina al guardar, descartar o eliminar el libro. Se excluye de exportaciones JSON, sincronización y copias temporales. No equivale a un respaldo. La importación de datos anteriores admite movimientos sin hora.

## 16.2.2 · Aprendizaje en el dispositivo

El formato del libro permanece en v4. El historial genera combinaciones por tipo, título normalizado, cuenta, categoría, persona, importe y etiquetas activas. Si falta el título, se utiliza el nombre de la categoría. Se omiten transferencias, resguardos, préstamos, renovaciones, pagos financiados, compras divididas y registros pendientes de revisión. Los nombres y notas de terceros no se envían a ningún modelo externo.

El orden de las sugerencias se calcula por frecuencia, coincidencias del día de la semana y fecha. La confianza para completar campos se evalúa con hasta diez coincidencias recientes. Una persona o un conjunto de etiquetas requieren unanimidad y al menos tres registros. La cuenta y la categoría requieren un 80 % y tres registros como mínimo. Las correcciones manuales se respetan.

El navegador guarda localmente los identificadores de registros olvidados y las claves de combinaciones silenciadas por libro bajo yess.v4.learn. Estas preferencias locales pueden incluir título e importe, se guardan sin cifrar y se excluyen del JSON y de Gist. Se retiran al eliminar el libro. El historial permite reconstruir sugerencias en otro dispositivo. Reiniciar el aprendizaje no reinicia los frecuentes del selector, que dependen del uso del catálogo.

## Alpha 16.2.3 · Plantillas

El libro v4 admite los campos opcionales complete, note y rules en cada plantilla, además de instant. Las reglas por campo son fixed, ask, auto y empty. El arreglo opcional bundles guarda id, title, pin y lines. Cada línea refiere a una plantilla individual por ref y conserva su selección inicial en include. Para borrar una plantilla primero hay que quitar sus referencias.

Cada ejecución múltiple asigna un nuevo batch y guarda batchName en los movimientos creados. Editar la plantilla después deja intactas las ejecuciones anteriores. El historial registra una única modificación del libro por ejecución. Las versiones anteriores pueden perder estos campos al guardar.

## Alpha 16.2.4 · Diferencias de saldo

El campo opcional `Entry.adjustment` incluye `before` y `after` en centavos al confirmar, `mode` (real, add o subtract) y `reason` (Desconocido, Apertura o Corrección). La diferencia firmada debe coincidir con el tipo e importe del asiento. Los saldos históricos son instantáneas. Una edición posterior del libro no los recalcula. El campo identifica un ajuste incluso si se cambia el nombre de su categoría.

Un ajuste mueve fondos propios a la fecha de registro y conserva el saldo inicial. Se crea una categoría compatible de Ajustes de saldo si hace falta. Las comparaciones informativas en `checks` se mantienen independientes. El libro sigue en versión 4 y los registros anteriores no requieren conversión.


### Correcciones de préstamos · 16.3.2.1

El editor conserva la versión 4 del libro y los identificadores del préstamo y de sus movimientos. Una corrección genera una sola revisión recuperable desde el historial local. La aplicación comprueba capital, cargos, fechas, saldo de reservas y vínculos antes de confirmar. Las modificaciones no reescriben los importes de abonos existentes al cambiar el plan. Solo se reconstruye como plan fijo un calendario que coincida en todas las fechas e importes. Los demás se ofrecen como cuotas personalizadas.


## Alpha 16.3.2.2 · Eventos de préstamo

Los importes se guardan en centavos. Un movimiento con `loan.increase` aumenta el capital desde su fecha. Tiene el sentido de la apertura, con comisión cero. La proyección suma las ampliaciones al total y a la última cuota sin reescribir la apertura. Un traslado conserva el identificador del abono, cambia el vínculo y recalcula la parte de intereses.

Cada cobro del reparto referencia su propio préstamo y comparte `batch` con los demás. La devolución inmediata conserva el neto en `cents` y el importe devuelto en `loan.refund`. Los intereses adicionales se incluyen en `loan.fee` y se identifican en `loan.extra`. El dinero por devolver abre una deuda y el resguardo genera una entrada en una cuenta ajena del titular. El historial de modificaciones usa el diario local y compara los vínculos anteriores y posteriores.


## Alpha 16.3.2.3 · Reparto múltiple y consolidación

Una sola entrada contabiliza el flujo bancario. El campo opcional `loan.shares` identifica al menos dos préstamos distintos, cada uno con `id`, `cents` y `fee`. La referencia principal coincide con el primer identificador. Los importes y los intereses suman los totales respectivos. Todos los orígenes pertenecen a la misma persona, tienen el mismo sentido y existen a la fecha del pago. Para consultar el avance de un préstamo se proyecta únicamente su parte con el identificador del movimiento único. La reversión elimina la operación completa.

El objeto opcional `loan.bundle` en cada apertura contiene el identificador y nombre del grupo. El saldo consolidado se obtiene sumando pendientes. Separar elimina únicamente esta asociación. La consolidación conserva los plazos, el capital y los intereses originales. Los lotes de excedentes registrados con `batch` siguen siendo entradas independientes.


## Alpha 16.3.3 · Tarjetas

El formato del libro sigue en versión 4. En cada tarjeta, el indicador opcional `advances` habilita nuevos adelantos y `confirmed` relaciona fechas de corte ISO con importes en centavos. El dato confirmado se mantiene independiente del saldo y del mínimo.

El campo opcional `entry.cardAction` admite `payment`, `billed`, `advance` y `deposit` en transferencias a tarjetas. En ingresos de tarjeta admite `cashback`, `refund` y `adjustment`. Las entradas antiguas sin campo se interpretan como pago o cashback según el tipo. Las partidas se reconstruyen en orden cronológico a partir del libro. El cálculo identifica compra, parte, número de cuota, corte, vencimiento, tramo aplicado y uso posterior del saldo a favor. No se duplican movimientos. Cambiar un movimiento anterior puede modificar el reparto posterior.

La suma de cuotas pendientes menos el crédito a favor equivale al negativo del saldo contable. La deuda neta se limita a cero cuando hay saldo positivo. Los descuentos por terceros se calculan sobre los tramos efectivamente pagados y los pendientes del mes.
