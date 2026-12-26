# YESS 4.0 · Alpha 2

[Alcance](../docs/MASTER_SPEC.md) · [Datos](../docs/DATA_MODEL.md) · [Interfaz](../docs/DESIGN_SYSTEM.md)

Prototipo independiente del proyecto Blazor. Usa Node 22.12 o posterior y ejecuta dentro de yess-v4.

```sh
npm ci
npm run dev
```

Para validar y generar los dos formatos de entrega, ejecuta lo siguiente.

```sh
npm test
npm run standalone
npx playwright install chromium
npm run test:e2e
```

La generación valida TypeScript, compila con Vite y crea dist/YESS-4-Alpha2.html con CSS, JavaScript y licencia de Lucide incluidos. El servidor de pruebas usa la compilación de dist en el puerto 4173. Puedes indicar un Chromium ya instalado mediante CHROMIUM_PATH. La configuración de Netlify anterior se conserva sin cambios.

## Recorrido de aceptación

1. Abrir en un perfil nuevo. Verificar $100 ficticios en Efectivo.
2. Guardar el ingreso rápido de transporte por $50 y el gasto por $10. Reabrir y comprobar $140.
3. Transferir $30 a Metro. Comprobar $110 y $30. Tocar la operación para corregirla o eliminarla. El total debe permanecer en $140.
4. Cambiar la cuenta principal con la estrella y verificarla al iniciar otra captura.
5. Seleccionar Revisar respaldo y elegir una copia v2 sin credenciales. Abrir los desgloses y cerrar. Confirmar que el libro de prueba permanece separado.

La persistencia al abrir como archivo depende del navegador y de la ubicación. Para uso repetido, preferir un origen local estable. Esta versión permite eliminar movimientos de prueba sin recuperación. No usar como libro definitivo. No hay sincronización, despliegue ni instalación PWA en esta entrega.

## Verificación de Alpha 2

Compilación y cinco casos Vitest superados. Playwright validó el recorrido de captura, edición, transferencia y borrado a 320, 390, 768 y 1366 px y una prueba de lectura de respaldo sin escritura. Se añadieron dos pruebas de teclado y preferencias para un total de siete recorridos en navegador. Se comprobó el HTML autónomo en Chromium. Queda por verificar la experiencia en dispositivos físicos.

## Preferencias de Alpha 2

Usa el sol o la luna del encabezado para cambiar de tema. En móvil los números se introducen dentro del editor. Si el valor ya está precargado, el primer dígito lo sustituye. Para recuperar la entrada anterior pulsa Teclado del sistema. En escritorio la entrada física sigue activa por defecto.

## Ejemplo interactivo de cuentas

En Mis cuentas → Ver ejemplo, prueba mover dinero bajo resguardo y reservar dinero propio. Ambas acciones son reversibles y solo modifican el ejemplo. Al abrirlo de nuevo vuelve al estado inicial. El archivo dist/YESS-Cuentas.html generado por npm run standalone abre directamente el ejemplo. No es una nueva versión del modelo persistente.
