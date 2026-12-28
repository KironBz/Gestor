# YESS 4 · Auditoría matemática de la Alpha 15.3

## Cómo leer la revisión

Abre **Balance → Diagnóstico**, elige un mes y pulsa **Revisar libro**. Despliega **Comprobación matemática**. Un resultado de 7 de 7 indica que los controles internos coinciden. Dos compras idénticas, una recarga olvidada o un movimiento asignado a una categoría equivocada pueden resultar coherentes aritméticamente. Usa la conciliación para comparar con efectivo contado o estados de cuenta.

Los saldos y el patrimonio abarcan el libro completo. Los tres controles mensuales corresponden al mes del selector. Cambiar el mes no ejecuta una revisión. La fecha que aparece junto al resultado identifica la última revisión. El resultado se invalida al modificar el libro.

## Controles que se ejecutan en el navegador

| Control | Comparación |
|---|---|
| Saldos y dinero ajeno | Reconstrucción por cuenta en centavos enteros desde la apertura. Suma directa de disponible, reservado y resguardo sin volver a sumar los apartados al grupo. |
| Patrimonio neto | Dinero propio más derechos de cobro y saldos de crédito a favor, menos préstamos por pagar y deuda de tarjetas y cuentas de crédito. |
| Préstamos y abonos | Monto final menos abonos aplicados y condonaciones. Los excedentes se separan. Se compara con capital e intereses restantes y con el reparto de cada cuota. |
| Tarjetas y cuotas | Saldo a favor menos cuotas pendientes frente al saldo contable del crédito. Cada cuota conserva entre cero y el importe original. |
| Flujo propio | Cambio mensual de fondos propios frente al desglose de Préstamos. Las transferencias internas se cancelan. Un pago a crédito reduce los fondos propios. |
| Ingresos y gastos | Comparación entre las partidas de las gráficas y el desglose del mes. Se excluyen resguardos, capital de préstamos y movimientos en revisión. |
| Compromisos | Pagos efectivos, cuotas pendientes en la agenda al cierre, suscripciones y fijos. Se revisan el monto bruto y el ajuste por terceros. Una renovación registrada en tarjeta pasa a las cuotas bancarias. |

Se reutilizan los datos y algunas reglas del calendario y las gráficas. Por eso los controles se complementan con pruebas que fijan los importes esperados sin consultar el resultado de la aplicación. Las diferencias detectadas se muestran como críticas y nunca generan ajustes de saldo.

## Cinco discrepancias reproducidas y corregidas

| Caso de prueba | Resultado anterior | Resultado corregido |
|---|---|---|
| Un pasaje de $10 en Transporte › Camión durante tres meses de referencia | Sumaba $3.33 al promedio mensual de gastos hormiga | Aporta $0 al promedio |
| Simular el cobro del 50 % de $300.03 en tres cuotas de $100.01 | $150.03 por redondear las cuotas por separado | $150.02 al redondear el importe acumulado por préstamo |
| Salida de $10 pendiente de clasificar | Flujo de $0 aunque el saldo bajó | Flujo de −$10 y gasto clasificado de $0 |
| Compra de $10 en crédito sin calendario y abono de $4 desde efectivo | La compra se trataba como salida de efectivo y el cierre omitía la deuda | Gasto de $10, salida de efectivo de $4 y deuda de $6. Sin fecha inventada |
| Tarjeta liquidada en marzo y cancelada después, con $10 pendientes al cierre de febrero | Al reconstruir febrero la agenda omitía la cuota | La agenda al cierre de febrero conserva $10. Al cierre de marzo ya no quedan pagos |

## Pruebas adicionales

- En 16 semanas de cinco días a $50 se reciben $4,000. Si se gastan $10 diarios desde esa bolsa, quedan $3,200. Con transporte cubierto aparte se conservan los $4,000.
- Para una compra de $272, con $200 propios y $72 a cargo de otra persona, el gasto propio es $200. El banco exige $272. Con la parte ajena al 75 % se cuentan $254 para el límite. Si esa persona paga antes del vencimiento, el cobro salda su parte, pero los $272 siguen pendientes con el banco.
- Un préstamo de $1,000 del 31 de enero en dos cuotas y un abono de $500 el 15 de febrero producen un compromiso de $500 en febrero y $500 pendientes en marzo.
- Un traslado de $25 a un apartado, marcado además en el reparto, aporta $25 a la meta vinculada y conserva el total propio.
- Se verifican la renovación de una suscripción con tarjeta, la exportación del gasto propio y 72 combinaciones de fechas, plazos e importes para tarjetas y préstamos.

## Alcance

Se usaron libros de prueba. No se importaron datos reales ni se contactó a bancos. El informe comprueba consistencia interna con las reglas de YESS. No reconstruye comisiones que falten, no valida las condiciones contractuales del emisor y no sustituye la conciliación. El formato de respaldo sigue siendo v4. Las proyecciones guardadas mantienen su línea original y el cálculo actual usa las correcciones.

[Motor](../yess-v4/src/core/mathAudit.ts) · [Pruebas de cálculo](../yess-v4/tests/math.test.ts) · [Pruebas de interfaz](../yess-v4/tests/math.spec.ts)
