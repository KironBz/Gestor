# YESS 4.0 · Especificación maestra

[Inicio](../README.md) · [Decisiones](decisiones.md) · [Modelo](DATA_MODEL.md) · [Diseño](DESIGN_SYSTEM.md)

La operación diaria debe poder registrarse con una mano. Los informes deben explicar cómo se llegó a cada saldo. HBL podrá abrir la aplicación de forma independiente sin recibir el contenido del libro. Una versión de demostración nunca escribe sobre el historial real.

## Estado de los módulos

| ID | Alcance y criterio de aceptación | Alpha 3 |
|---|---|---|
| 01 Inicio | Mostrar el saldo de las cuentas y las entradas y gastos del día. Cambiar al guardar y al revertir. | Disponible en el libro de prueba |
| 02 Movimientos | Ingresos y gastos de transporte precargados, captura libre, anotaciones, historial, filtro por tipo, edición, eliminación y transferencias. | Disponible con teclado integrado. Favoritos personalizables pendientes |
| 03 Cuentas | Seleccionar cuenta principal, comparar saldos y distinguir recursos propios, reservados y ajenos. | Grupos, saldos directos, principal, archivo, resguardos y crédito separado |
| 04 Préstamos | Diferenciar recibir y prestar. Admitir plazo, total pactado, abonos parciales y resumen por persona. Conservar vínculo al editar. | Alpha 5.1 · Condonaciones, cobros vinculados, alta, pagos, compensación y reversión. Edición individual desde 16.3.2.1 |
| 05 Tarjetas | Ficha visual, límite, corte, vencimiento, compra, MSI y liquidación. Cargar el gasto una sola vez. | Alpha 5.3 · Edición de repartos, compras divididas y para terceros, ponderación, ciclos estimados, compras, diferimiento, pagos y cashback manual |
| 06 Suscripciones | Vigencia, importe, renovación, beneficios incluidos y responsable por periodo. Una recuperación de tercero debe conservar su vínculo. | Alpha 6 · Renovación manual, omisiones, versión por vigencia, beneficios, cargos vinculados, recuperación y conversión de fijos |
| 07 Presupuestos | Mi reparto lleva el seguimiento manual de cuatro rondas independientes por mes. Los sobres agrupan apartados y suman su saldo. | Alpha 7.2 · Casillas, avances parciales y reasignación. Agrupación, edición y desglose por ubicación |
| 08 Metas | Deseos y hasta cinco metas activas con prioridad numérica. | Alpha 8 · Compra, ahorro, emergencia, aportaciones, historial, estimación y archivo reversible |
| 09 Balance | Separar patrimonio, efectivo disponible, deuda y fondos de terceros. Conciliar con saldos externos. | Alpha 9 · Balance desglosado, comparación manual por ubicación o saldo directo e historial de revisiones |
| 10 Calendario | Consultar cortes, pagos, cobros, renovaciones y fechas de metas sin cambiar la fecha contable. | Alpha 10 · Agenda de 30 días, pendientes anteriores, calendario mensual, filtros y enlaces al origen |
| 11 Proyección | Perfiles con y sin beca, compromisos recurrentes y límite personal configurable. Un presupuesto reservado puede exceder el importe realmente debido. | Alpha 11 · Original, real, recálculo diario y comparación de escenarios independientes | |
| 12 Estadísticas | Consultar saldos, transporte, endeudamiento normal y real. Comparar seis meses de actividad. | Alpha 12 · Balance general, filtros por mes, categoría y cuenta, barras, pastel, evolución y observaciones opcionales |
| 13 Catálogos | Categorías y subcategorías, personas, colores y emojis editables con ID estable. | Alpha 13.1 · Favoritos, orden, fichas por persona, archivo reversible y vista previa de fusión. Alpha 13.2 · Hasta dos etiquetas por movimiento, catálogo, asignación y gráficas con filtros cruzados. Alpha 13.3 · Alta desde selectores, sugerencias locales y autocompletado reversible por título y tipo |
| 14 Configuración | Privacidad, exportación segura, vista previa, migración reversible, sincronización opcional y control de conflictos. | Alpha 14.5 · Gist cifrado por libro, revisión de versiones y reintentos. Ocultación visual de importes y seudonimización de informes. Respaldo JSON v4, resumen para IA, movimientos en JSON y CSV, Excel y aviso semanal. Hasta tres libros locales en IndexedDB, creación desde JSON y control de conflictos entre pestañas. Navegación, configuración y plantillas. Importación de prueba v2 y v4, exportación v4, copia local separada |
| 15.1 Diagnóstico | Revisión manual, advertencias silenciables, errores críticos visibles y corrección de duplicados con vista previa. | Alpha 15.1.1 permite conservar duplicados legítimos y protege los ya confirmados. |
| 15.2 Historial | Consultar cambios y recuperar operaciones completas con vista previa, protección de vínculos y confirmación. | 50 cambios locales por libro |
| 15.3 Auditoría | Comparar patrimonio, saldos, préstamo y crédito, flujo, gráficas y compromisos. | [Siete controles manuales y pruebas de regresión](AUDITORIA-15.3.md) |
| 16.1 Inicio | Consultar saldos propios, semana, pagos y variación mensual. Personalizar navegación, editar tarjetas y elegir colores en móvil. | [Guía de Balance](../yess-v4/README.md) |
| 16.2.1 Captura | Guía adaptable, resumen editable, calculadora, hora opcional y un borrador por libro. | [Uso y atajos](../yess-v4/README.md) |
| 16.2.2 Selectores | Alternar lista y cuadrícula, anticipar saldos y gestionar patrones por libro. | [Guía](../yess-v4/README.md) |
| 16.2.3 Plantillas y fichas | Combinar operaciones, confirmar una selección, deshacer el conjunto y consultar cada movimiento. | [Guía](../yess-v4/README.md) |
| 16.2.4 Ajustes | Conciliar saldos directos, analizar diferencias por cuenta, dividir y redondear importes. | [Guía](../yess-v4/README.md) |
| 16.2.5 Resguardos | Historial y selección por titular, advertencias, cuadrículas móviles y desplazamiento en Deudas. | [Guía](../yess-v4/README.md) |
| 16.3.1 Préstamos | Buscar, ordenar y agrupar por persona. Historial con signos según el flujo real. | [Guía](../yess-v4/README.md) |
| 16.3.2.1 Edición individual | Corrección del origen, calendario, abonos históricos y pagos individuales con vista previa. | [Guía](../yess-v4/README.md) |

### Decisiones pendientes de implementar en 16.3.2

- 16.3.2.2. Ampliaciones, traslado de pagos entre préstamos compatibles de la misma persona, historial por préstamo y distribución del excedente tras cubrir primero la deuda elegida. Si no quedan deudas, ofrecer ingreso, devolución, deuda a favor de la persona o resguardo.
- 16.3.2.3. Cobro o pago múltiple con un movimiento bancario y desglose por préstamo consultable en ambos sentidos. Orden configurable por antigüedad o saldo menor y reparto manual. Consolidación con antecedentes.

## Decisiones para tarjetas en 16.3 · Pendiente de implementación

Aplicar pagos a lo vencido primero, después al saldo facturado y luego anticipar el periodo abierto. Por ejemplo, un abono de $300 cubre $200 pendientes y anticipa $100 de los $350 en curso. Las cuotas futuras por $1,200 quedan intactas. El remanente después del periodo abierto queda a favor por defecto. Permitir adelantar cuotas solo si corresponde a la tarjeta y se solicita. Mostrar la propuesta editable antes de guardar.

Distinguir pago, adelanto, depósito a favor, reembolso, cashback y ajuste. Conservar el movimiento de transferencia del pago sin duplicar gastos. Separar el corte calculado del confirmado y conservar diferencias. Registrar el desglose por periodo y compra.

## Secuencia de entrega

1. **Validación diaria.** Probar captura móvil, importes, historial y recuperación al reabrir. [Recorrido](../yess-v4/README.md).
2. **Integridad histórica.** Resolver incidencias de la [auditoría](auditoria.md) que afecten al lector. Incorporar catálogos, préstamos, comprobación de saldos y migración reversible antes de abrir el libro real.
3. **Planificación.** Integrar tarjetas y suscripciones con obligaciones y sobres. Conservar la independencia entre la lista de reparto y los saldos de los sobres. Una previsión nunca crea un asiento.
4. **Publicación.** Probar copia y restauración, bloqueo ante conflictos, actualización sin conexión, accesibilidad y apertura desde HBL. Validar en Pruebas antes de promover a main.

## Condiciones de continuidad

Cada cambio de dato debe incluir su regla, prueba y migración. Un usuario que nunca active Gist debe conservar la operación local. Los saldos de la demo son ejemplos. Las preferencias y cifras privadas del usuario quedan fuera del repositorio.

### Validación pendiente

- Verificar el intercambio entre dos dispositivos con un Gist de prueba y un libro ficticio. La migración de información real se revisará al final.
