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

El saldo directo suma el inicial y las entradas menos las salidas. Una transferencia debita y acredita con un solo registro. Corregir sustituye por ID y borrar revierte ambos efectos. Las transferencias de terceros requieren un destino del mismo propietario. Las reservas y los resguardos no admiten saldo negativo.

El grupo suma su saldo directo y el de sus hijos propios sin crédito. Disponible excluye también reservas. Ocultar un grupo de inicio conserva los totales. La conciliación agrega resguardos, excluyendo crédito. El listado de resguardos muestra saldos por persona y ubicación. Las entradas de resguardo no se muestran en la actividad personal. Un crédito se presenta aparte con saldo firmado. No se calcula patrimonio neto en este incremento.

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
