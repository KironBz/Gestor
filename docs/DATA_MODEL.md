# YESS 4.0 · Modelo de datos

[Especificación](MASTER_SPEC.md) · [Contrato Blazor v2](datos.md) · [Código de dominio](../yess-v4/src/core/ledger.ts)

## Esquema experimental del libro local

La clave exclusiva es `yess.v4.alpha1.demo`. La versión 4 identifica el prototipo en esa clave. El formato persistente de producción aún no está cerrado. El libro abre con una base ficticia de 10000 centavos en Efectivo y cero en las demás cuentas. Esta base está en código y no cuenta como ingreso.

| Entidad | Campos y reglas |
|---|---|
| Book | version 4, revision entera creciente, primary entre las cuentas disponibles y entries con ID único. |
| Entry | id UUID estable en nuevas altas, date como día local YYYY-MM-DD, kind en Ingreso, Gasto o Transferencia, account de origen o receptora del ingreso. |
| Importe | cents en centavos MXN enteros positivos. Hasta diez cifras enteras y dos decimales en el campo. El separador puede ser punto o coma. |
| Destino | to solo para transferencia. Origen y destino distintos. Un único registro produce dos efectos opuestos. |
| Presentación | category obligatoria. title y note admiten cadena vacía. No participan en identidad ni aritmética. |

Al corregir se sustituye el registro por ID. Al eliminar se quita la operación entera. La suma de saldos incluye todas las cuentas de la demo y permite negativos visibles. El historial ordena por fecha descendente y conserva el orden de alta en el mismo día. La vista de hoy excluye transferencias. No hay historial de versiones de las ediciones en esta fase.

El servicio lee y compara la copia anterior antes de escribir. Si es distinta, pide recargar. Esta comparación no garantiza exclusión mutua entre escrituras simultáneas. Un libro inválido bloquea la captura. No se inicializa encima de él.

## Lectura del esquema 2

[preview.ts](../yess-v4/src/core/preview.ts) procesa en memoria un JSON de hasta 10 MB seleccionado por el usuario. Requiere nombre yess, versión 2 y cinco colecciones con IDs únicos en cada una. No escribe, importa, reconcilia ni envía información. Al cerrar se descartan los resultados. No se debe compartir el archivo.

- Cuenta = saldo inicial + ingresos − egresos. Una cuenta inexistente invalida la proyección.
- Flujo ordinario = neto por mes de ocurrencia, excluidas transferencias y las cuatro categorías de deuda. Solo se muestran meses con movimientos ordinarios.
- Referencia = tipo de obligación y texto heredado. El total pactado o principal se reduce por pagos o abonos asociados. Se alertan orígenes múltiples, pagos sin origen y excedentes. Una referencia inconsistente se investiga antes de aceptarla.
- Enlaces = referencias a catálogos inexistentes o falta de persona o referencia en deuda. Las transferencias se agrupan por día y monto. Una coincidencia múltiple requiere revisión aunque los importes estén balanceados.
- El análisis permite identificar diferencias. No comprueba la autenticidad del archivo ni sustituye una migración con validación completa.

## Diseño de producción pendiente

Usar IDs estables para cuentas, personas y categorías en lugar de las etiquetas fijas de la demo. Vincular cada pago con deudaId y cada cuota con su calendario. Preservar referencia legible y fecha de alta. Distinguir una obligación de los movimientos que la liquidan.

Un sobre agrupa asignaciones con cuentaId, sobreId, periodo e importe. Reservar reduce la disponibilidad libre sin cambiar patrimonio. Mover entre cuentas cambia la ubicación y consumir la reserva enlaza con un solo movimiento. Un beneficio de una suscripción no genera otro cargo.

El lector v2 deberá producir un borrador separado, conciliar por cuenta, mes y obligación, detener casos ambiguos y permitir volver al documento original. Las credenciales y los estados de envío se excluyen del formato compartible.
