# Cómo empezar con un mes completo

La fecha propuesta para iniciar el detalle diario es el 1 de diciembre de 2026. El saldo de referencia es el del cierre del 30 de noviembre. Conservar el respaldo anterior permite consultar los meses anteriores sin capturar de nuevo todas las operaciones.

## Antes de importar

1. Exporta tanto el libro de origen como el que ya tiene las cuentas y tarjetas configuradas. Haz el ensayo en una copia separada. Evita sincronizar el ensayo sobre el libro principal.
2. Termina las personas y categorías necesarias para identificar obligaciones y movimientos. Anota el saldo real y la fecha de cada cuenta, apartado y tarjeta. Separa la parte directa de cada cuenta de sus apartados.
3. Conserva las deudas por cobrar y pagar que seguían abiertas al corte, incluso las que se terminaron de pagar en diciembre. Para reconstruir plazos, considera la apertura original y los abonos anteriores. Las deudas cerradas antes del corte pueden quedarse en el respaldo, excepto si están vinculadas a otra operación que continúa activa.
4. Incluye los movimientos desde el 1 de diciembre, incluidas las transferencias. Un pago de deuda registrado en su módulo ya tiene movimiento. Evita agregarlo también como gasto. Comprueba por separado las compras a meses de tarjeta, los cobros a familiares y los pagos al banco.
5. Conserva metas, sobres, saldos ajenos, suscripciones y compromisos activos. Comprueba que los saldos vinculados a las metas y sobres no se añadan dos veces.

## Calcular la apertura por cuenta

**Apertura = saldo de referencia − efecto neto de los movimientos que se vayan a incluir hasta esa fecha.** Cuenta las entradas con signo positivo y las salidas con signo negativo. Una transferencia resta en origen y suma en destino.

Si al cierre del 30 de noviembre tenías $600 y el historial seleccionado incluye un préstamo entregado en febrero por $200 sin abonos, la apertura de esa cuenta será $800, siempre que esa sea la única operación previa seleccionada que afecte a esa cuenta. La entrega resta $200 y deja los $600 correctos para iniciar diciembre. Si el préstamo fue recibido en lugar de entregado, su efecto cambia de signo. Un acuerdo sin movimiento de efectivo no modifica la apertura.

Si solo conoces el saldo actual, usa la misma fórmula con todos los movimientos seleccionados hasta la fecha exacta del saldo. Por ejemplo, $850 actuales menos $250 de entradas y más $100 de salidas dan $700 de apertura. Al registrar esos movimientos, vuelves a $850.

En tarjetas registra la deuda inicial con signo negativo y excluye lo que ya se reconstruirá mediante compras y pagos. La deuda inicial se trata como una sola cuota. Para conservar los vencimientos de una compra a meses, reproduce el plan y sus abonos antes de comparar el estado de cuenta.

## Validación

YESS bloquea el campo de apertura cuando una cuenta tiene movimientos o subcuentas. Si ya está bloqueado, prepara la apertura en la copia de migración antes de importar. Evita crear ingresos o gastos ficticios para cuadrar esa diferencia. Esta versión no automatiza el corte.

Antes de adoptar el libro, compara saldo directo y total por cuenta, efectivo propio y ajeno, deudas de cada persona, saldo de tarjeta, cuotas próximas y disponible. Los meses anteriores al corte tendrán datos parciales. Para comparaciones completas usa diciembre de 2026 en adelante.

## Conciliar si ya empezaste con saldos en cero

1. Guarda un respaldo JSON. Completa los movimientos de cada cuenta hasta el momento en que consultes su saldo real. Comprueba que no hayas registrado dos veces los préstamos o abonos que ya generaron movimientos.
2. Abre Movimientos → Conciliar o ajustar saldo. Elige una cuenta propia sin crédito y Conciliar con el saldo real. Para una cuenta principal usa únicamente el saldo directo, excluyendo apartados y resguardos. Concilia cada apartado propio por separado.
3. Escribe el saldo que realmente tienes. Si la aplicación marca −$200 y tienes $50, escribe 50. Revisa que aparezca una diferencia de +$250. Elige Apertura o migración para la diferencia debida al inicio en cero. Usa Desconocido si la causa sigue sin identificarse.
4. Confirma y comprueba el resultado en Movimientos → Ajustes. Este asiento tiene la fecha de registro. Corrige el saldo actual sin reconstruir días anteriores ni alterar las estadísticas de ingresos y gastos. Si después capturas una operación anterior, revisa otra vez la diferencia para evitar duplicarla.
5. Los resguardos y las tarjetas se revisan por separado. Registra las operaciones reales de cada titular. En crédito verifica el importe adeudado y los pagos, pues un saldo negativo puede representar deuda pendiente.
