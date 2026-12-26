# YESS 4 · Guía de migración JSON

**Alpha 5.2 · MXN · Libro local de prueba**

Empieza con una copia de tu respaldo v2 **sin credenciales**. Conserva el original intacto. Puedes convertir el archivo desde YESS sin transcribir el historial ni enviarlo a un servidor.

## 1. Primera prueba

1. Abre YESS-4-Alpha5.2.html. En el encabezado pulsa **JSON**.
2. Selecciona **YESS-Ejemplo-v4.json**. Al abrir la copia, el disponible debe ser **$245**. Más abajo encontrarás la conciliación.
3. Vuelve a JSON y selecciona tu copia v2. La app acepta un archivo de hasta 10 MB. Debe tener `__metadata.appName` igual a `yess`, `__metadata.schemaVersion` igual a 2 y las cinco colecciones del respaldo original.
4. Abre **Saldos por cuenta** y **Avisos**. En v2 el conversor calcula el saldo directo de cada cuenta antes y después. Si encuentra diferencias detiene la apertura.
5. Pulsa **Descargar JSON v4** para conservar el borrador convertido. También puedes elegir **Abrir copia temporal** para probar movimientos y revisar la interfaz.
6. Exporta el resultado con **JSON → Exportar copia como JSON**. Para trabajar en varias sesiones, **Guardar copia en este navegador** mantiene una única copia aparte. Tras recargar, entra en **JSON → Abrir copia guardada**. Para quitarla, pulsa **Eliminar copia guardada**.
7. **Volver al libro original** recupera el libro local que estaba abierto antes de importar. El archivo de origen sigue igual. La copia temporal se pierde al cerrar o recargar si no la guardaste o exportaste.

Los datos importados no se combinan con la demo. El almacenamiento del navegador depende del perfil y de la ubicación del HTML. Los archivos exportados y la copia local están en texto claro. No incluyas tokens, contraseñas, números completos de tarjeta ni códigos de seguridad. El conversor v2 selecciona los campos financieros y omite credenciales y estado de sincronización. Revisa cualquier dato sensible escrito en descripciones.

## 2. Cómo está organizado el libro

Usa **YESS-Plantilla-v4.json** si quieres empezar de cero. Incluye Efectivo con saldo cero y las categorías Transporte y Otro. **YESS-Ejemplo-v4.json** incluye relaciones completas. **YESS-Esquema-v4.json** describe campos y tipos en JSON Schema 2020-12. Sirve para validar con un editor. La aplicación además comprueba saldos, enlaces y reglas entre registros.

| Campo raíz | Qué contiene |
|---|---|
| `version` | El entero 4. La versión de la interfaz es 5.2, el formato de datos es 4. |
| `revision` | Contador de cambios. Empieza en 0. |
| `primary` | ID de la cuenta principal propia, activa y distinta de crédito. |
| `items` | Catálogo de cuentas, personas y categorías. Todos comparten un espacio de IDs únicos. |
| `entries` | Movimientos y operaciones de préstamo, del más reciente al más antiguo. Un ID por registro. |
| `policy` | Límite mensual, modalidad de aviso, ponderación y fijos. Opcional. |
| `goals` | Metas v2 conservadas como referencia. No hay seguimiento activo en esta versión. |

**Dinero.** Los importes del libro v4 son centavos enteros. $72 son `7200` y $35.50 son `3550`. El respaldo v2 usa pesos. Convierte una sola vez. La tasa y los porcentajes se escriben como porcentajes ordinarios, por ejemplo `75`. Las fechas de operaciones usan `AAAA-MM-DD` y los periodos `AAAA-MM`. Omite las propiedades opcionales que no uses. No escribas comentarios ni campos extra en el JSON.

### Cuentas y apartados

Cada elemento tiene `id`, `type`, `name`, `emoji` y `color` hexadecimal. En cuentas añade `nature` e `initial`. El saldo actual se calcula desde el inicial más el historial. **No copies el saldo actual como inicial si también vas a importar los movimientos que lo generaron.**

Ejemplo de elementos de `items` para tener $100 en Mercado Pago, de los que $35 pertenecen a mamá.

```json
[
  {"id":"mom","type":"person","name":"Mamá","emoji":"🌸","color":"#ec93bc","role":"Ambos","weight":75},
  {"id":"mp","type":"account","name":"Mercado Pago","emoji":"💳","color":"#4888cc","nature":"Débito","initial":6500},
  {"id":"held","type":"account","name":"Resguardo","emoji":"🌸","color":"#4888cc","nature":"Débito","initial":3500,"parent":"mp","owner":"mom"}
]
```

- `parent` apunta al grupo. Solo se admite un nivel de hijos. Si tus cuentas ficticias ya contienen su parte del saldo, conserva su ID e historial y añade el grupo. La cuenta padre solo debe llevar el dinero que queda fuera de los apartados.
- `owner` apunta a la persona dueña del dinero ajeno. La vista personal lo excluye. `hidden` solamente oculta. Una cuenta oculta todavía suma.
- `reserved:true` separa dinero propio del disponible. `envelope:"Sobre 120"` permite unir reservas en efectivo y virtuales bajo el mismo sobre.
- `nature` admite Efectivo, Débito, Monedero, Ahorro, Inversión, Crédito u Otra. Los apartados reservados y ajenos deben cerrar sin saldo negativo.

### Categorías, subcategorías y personas

Una categoría tiene `type:"category"` y `scope` igual a Ingreso, Gasto o Ambos. Una subcategoría apunta con `parent` a su categoría. El movimiento guarda el ID de la categoría más específica. En el ejemplo, `mine` enlaza con `phone` y se presenta como Teléfono › Mío.

Una persona o institución tiene `type:"person"`. Puede tener `alias`, `role` y `weight`. La ponderación de una compra concreta prevalece sobre la de la persona y esta sobre la general. Una persona mencionada en un gasto no genera por sí sola una deuda.

### Tarjetas

Una tarjeta es una cuenta de Crédito con un objeto `card`. No crees otra cuenta ni un préstamo personal por el mismo cargo.

```json
{
  "id":"plata","type":"account","name":"Plata","emoji":"💳","color":"#4888cc",
  "nature":"Crédito","initial":0,
  "card":{"limit":1000000,"cut":22,"pay":22,"since":"2026-12-01",
    "issuer":"Plata","network":"","digits":"","status":"Activa","minimums":{}}
}
```

La línea es $10,000. Corte y pago son días del 1 al 31. Si desconoces la red, emisor o últimos cuatro dígitos deja esas cadenas vacías. `minimums` relaciona fechas de corte con mínimos en centavos. Ejemplo: `{"2026-12-22":35000}`. Tasa anual `rate` y anualidad `annual` son opcionales. Un adeudo inicial usa signo negativo. El pago estimado debe cotejarse con el estado de cuenta del emisor.

## 3. Movimientos y vínculos

Cada registro de `entries` requiere `id`, `kind`, `date`, `account`, `cents`, `category`, `title` y `note`. Usa cadenas vacías para título y nota si no los necesitas. `cents` siempre es positivo. El tipo marca la dirección.

| Caso | Cómo se representa |
|---|---|
| Transporte | Ingreso de 5000 o Gasto de 1000. Ambos apuntan a su cuenta y a la categoría Transporte. |
| Transferencia | Un registro con `kind:"Transferencia"`, `account` de origen, `to` de destino y `category:"Transferencia"`. |
| Compra personal a MSI | Gasto en la cuenta de crédito por el precio total. Añade `terms` con `count` de 2 a 120, `from` y `fee:0`. |
| Compra con intereses | `terms.fee` es el costo financiero total en centavos, adicional al precio. En un diferimiento, `from` marca la fecha de conversión. |
| Pago de tarjeta | Transferencia de una cuenta propia hacia la tarjeta. No registres otro gasto. |
| Préstamo | El movimiento de origen lleva `category:"Financiamiento"`, `person` y `loan`. Su `loan.id` coincide con el ID del origen. Cada pago tiene su ID y repite ese `loan.id`. |
| Cuotas | `loan.opening.final` guarda el total acordado. `plan` contiene fechas e importes que deben sumar el total. Un arreglo vacío admite pagos libres o una sola fecha `deadline`. |
| Compra para alguien | `claim.id` enlaza con la cuenta por cobrar. `loan.opening.purchase` apunta de vuelta a la compra. La apertura virtual lleva `account:""`. |
| Compra dividida | Un cargo con `parts`. Cada parte tiene título, categoría e importe. Las ajenas incluyen `person` y `claim`. Cada préstamo virtual enlaza a la misma compra. |
| Condonación | Evento `loan.waived:true` sin cuenta de efectivo. Reduce la deuda por cobrar. Una compensación usa dos eventos con `loan.pair` recíproco. |

Para relaciones complejas conviene crear una operación en la interfaz, exportarla y reutilizar su estructura. Conserva el orden de los eventos del mismo día, con el más reciente primero.

## 4. Qué hace la conversión v2

| Origen | Conversión y revisión |
|---|---|
| `cuentas` | Los IDs adquieren el prefijo `a-`. Se conserva la base de apertura. Oculto se oculta, Transporte pasa a Monedero, Ahorro a Ahorro. Las demás usan Otra hasta clasificarlas. |
| `Ajeno` | Se crea un titular provisional por cuenta. Verifica a quién pertenece. No se deduce del nombre. |
| `personas` y `categorias` | Prefijos `p-` y `c-`. Egreso pasa a Gasto. La app usa el nombre si falta el ID de categoría y avisa de categorías incompatibles. |
| `movimientos` | Prefijo `m-`. Se conserva el día de `fechaOcurrido`, la descripción y la referencia. Se convierten pesos a centavos. |
| Transferencias | Solo se unen una entrada y una salida inequívocas del mismo día e importe, de cuentas distintas con igual titular. Revisa las coincidencias contra el original. |
| Préstamo / Pago | Deuda por pagar. Se vincula por familia, referencia automática y persona. |
| Cargo / Abono | Cuenta por cobrar. Se aplica el mismo criterio. Si hay plazos, se estiman mensuales desde el origen. El costo adicional se distribuye proporcionalmente entre abonos. |
| Casos por revisar | El apunte `review` conserva su efecto en el saldo y se excluye de informes ordinarios y préstamos. Revisa el aviso antes de clasificarlo. Guardarlo como movimiento ordinario quita esa marca. |
| Metas | Se conservan ID, nombre, objetivo, prioridad y estados. Las fechas administrativas y la sincronización no se migran. |

El conversor no deduce tarjetas, grupos de cuentas ficticias, subcategorías ni compras compartidas a partir de nombres. Configura esos casos tras conciliar. No se puede reconstruir un contrato bancario a partir de un saldo. Si hay enlaces ambiguos, corrígelos en una copia del v2 y vuelve a convertir antes de sumar nuevos movimientos.

## 5. Control del ejemplo

En YESS-Ejemplo-v4.json, Efectivo termina con $200. Mercado Pago tiene $45 directos, $20 reservados y $35 ajenos. El disponible personal es **$245** y el total propio **$265**. Plata tiene un cargo de $272 a dos meses. $200 son tuyos y $72 de papá. La deuda personal de otro préstamo es $60.

Cada mensualidad bancaria es $136. Para tu límite cuenta $100 + el 75 % de $36, es decir $127. Con el fijo ficticio de $99, enero de 2027 muestra **$226 ponderados y $235 completos**. Si las cifras coinciden, ya comprobaste la carga de cuentas, reservas, titulares, préstamos, cuotas y ponderación.

Antes de usar tu historial, compara por separado saldos, transferencias, deuda de cada tarjeta y pendientes por persona. Exporta el borrador corregido, ábrelo otra vez y comprueba las cifras. Este formato de prueba no reemplaza el respaldo original.
