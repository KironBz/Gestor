# YESS 4.0 · Alpha 3.2

[Alcance](../docs/MASTER_SPEC.md) · [Datos](../docs/DATA_MODEL.md) · [Interfaz](../docs/DESIGN_SYSTEM.md)

Libro local ficticio con la misma clave de Alpha 3. Los libros existentes conservan su catálogo. La prueba no importa datos de versiones anteriores. YESS v2 se puede analizar en modo de lectura. La versión actual no sincroniza ni reemplaza el sistema de producción.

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

El archivo dist/YESS-4-Alpha3.2.html incluye CSS, JavaScript y la licencia de Lucide. Al abrirlo directamente la persistencia depende del navegador y de la ubicación. Playwright acepta CHROMIUM_PATH para usar una instalación local. El servidor de pruebas utiliza dist en el puerto 4173. Netlify continúa apuntando a Blazor.

Alpha 3.2 pasó siete pruebas de dominio y trece casos de navegador en Chromium. Verificar con teclado virtual real antes de publicar. No hay facturación de tarjetas, cuotas, reglas semanales de sobres, cuentas multiusuario ni restauración definitiva en esta versión.
