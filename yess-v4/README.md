# YESS 4.0 · Alpha 5.0

[Alcance](../docs/MASTER_SPEC.md) · [Datos](../docs/DATA_MODEL.md) · [Interfaz](../docs/DESIGN_SYSTEM.md)

Libro local ficticio con la misma clave de Alpha 3. Los libros existentes conservan su catálogo. La prueba no importa datos de versiones anteriores. YESS v2 se puede analizar en modo de lectura. La versión actual no sincroniza ni reemplaza el sistema de producción.

## Recorrido de Alpha 5.0

1. En Mi día abre Tarjetas de crédito → + Tarjeta. Prueba con una línea de $10,000 y corte y pago el día 22. El saldo inicial es cero salvo que indiques una deuda anterior con signo negativo. Para configurar una cuenta de crédito previa, entra en Cuentas → Crédito → Editar.
2. En Comprar elige la categoría, registra $6,000 y selecciona Meses sin intereses con 12 meses. La deuda aumenta $6,000. Disponible en efectivo conserva su valor y el crédito disponible baja a $4,000. Abre Mensualidades futuras para ver el detalle por compra.
3. Prueba Pagar con $100 desde Efectivo. La deuda baja a $5,900 y se liberan $100 de línea. Los pagos también pueden registrarse como transferencias hacia la tarjeta.
4. Para diferir una compra de contado sin abonos, abre el movimiento en la tarjeta y cambia la modalidad. Introduce el total pactado si incluye intereses. El nuevo plan inicia en la fecha de la conversión.
5. Registra el mínimo del corte conforme al estado de cuenta. Usa Cashback cuando el abono ya esté acreditado. Comprueba las cifras en el desglose mensual de Préstamos y deudas.
6. Para editar la tarjeta, usa Cuentas. Cambiar los días de corte o pago recalcula todo el calendario de la tarjeta, incluso meses anteriores.

La versión trabaja con movimientos registrados localmente. El cálculo del pago para no generar intereses es una estimación. No modela excepciones del emisor, ajustes de días inhábiles ni intereses automáticos. Los cargos para terceros y las compras divididas quedan para entregas posteriores. [Reglas de tarjetas](../docs/DATA_MODEL.md#alpha-50).

## Recorrido

1. En Mi día hay $165 disponibles. Mercado Pago presenta $65 y Efectivo $100. En Cuentas, desplegar Mercado Pago y pulsar Conciliar saldo completo. Sus $100 físicos incluyen $35 bajo resguardo de Mamá. Buscar Mamá en Cuentas permite localizar el dinero por ubicación.
2. En Mi día, transferir $20 de Mercado Pago a Mercado Pago › Deudas. El saldo disponible global queda en $145. Pulsar el texto Disponible para ver los $165 propios. Revisar Sobre 120 en Cuentas. Agrupa los apartados con el mismo nombre de sobre, sin sumar dos veces el dinero.
3. Crear subcuentas dentro de un grupo. Si el dinero ya estaba registrado como saldo inicial, dejar marcada la opción de separarlo. Desmarcarla solo para importes adicionales. Para fondos recibidos más adelante, utilizar Transferir entre cuentas del mismo dueño. Para registrar resguardos nuevos, crear primero la persona y seleccionar esa persona como dueña de la subcuenta.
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

El archivo dist/YESS-4-Alpha5.0.html incluye CSS, JavaScript y la licencia de Lucide. Al abrirlo directamente la persistencia depende del navegador y de la ubicación. Playwright acepta CHROMIUM_PATH para usar una instalación local. El servidor de pruebas utiliza dist en el puerto 4173. Netlify continúa apuntando a Blazor.

Las pruebas cubren dominio y captura en Chromium. Verificar con teclado virtual real antes de publicar. No hay sincronización con bancos, reglas semanales de sobres, cuentas multiusuario ni restauración definitiva en esta versión.

## Recorrido de Alpha 4

1. En Mi día pulsa Préstamos y deudas. También se abre desde Movimiento → Préstamos y abonos. Usa + Préstamo y elige una persona o registra una institución.
2. Prueba Me prestaron con $1,000 el 31 de enero de un año pasado. Deja vacío el total y elige Pagos libres. Registra un abono de $500 el 15 de febrero del mismo año.
3. Cambia el mes y abre Desglose del mes. Con el libro vacío, enero tiene $1,000 de financiamiento recibido, flujo de +$1,000 y $1,000 por pagar al cierre. Febrero muestra $500 de capital devuelto, flujo de −$500 y $500 por pagar. Ingresos y gastos ordinarios quedan en cero en ambos meses. Las tarjetas de préstamos muestran el estado actual.
4. Prueba $500 en cinco cuotas fijas. Abona $40 y luego $160. La primera cuota queda parcial y después aparecen dos cubiertas. Toca un movimiento en Actividad para abrir su historial. Para corregirlo, deshaz los abonos desde el último en orden inverso. Solo se puede eliminar un origen sin abonos.
5. Con dos obligaciones opuestas de la misma persona, pulsa Compensar y confirma el importe. El efectivo se conserva. Deshacer elimina los dos apuntes de la compensación.
6. Límite y fijos permite elegir importe y modo y sumar suscripciones a la previsión. Los fijos no crean pagos automáticos. Registra el gasto cuando lo pagues. Para preservar los meses anteriores, indica el último mes de vigencia en vez de quitar el fijo.

[Reglas de cálculo y almacenamiento](../docs/DATA_MODEL.md#alpha-4). El HTML abierto como archivo puede guardar un libro distinto por ruta. Conserva tu copia previa. Usa datos de prueba hasta completar la migración y la restauración.
