# YESS 4.0 · Arquitectura TypeScript

[Inicio](../README.md) · [Decisiones de producto](decisiones.md) · [Contrato heredado](datos.md) · [Pruebas](pruebas.md)

**D10 · 25 de diciembre de 2026 · Decisión aceptada.** Migrar YESS a TypeScript modular para alinearlo con HBL Suite. El código Blazor sigue disponible como referencia funcional y de compatibilidad. Esta revisión define el destino de la migración. La [Alpha 2](../yess-v4/README.md) implementa el primer recorrido de captura y diagnóstico. La migración definitiva sigue pendiente.

## Integración con HBL

La [arquitectura de HBL](https://github.com/KironBz/HBL-Suite/blob/c68e64cd805888b37a0bfa1f1f1ba53ca4584739/docs/ARCHITECTURE.md) mantiene independientes las aplicaciones grandes. Su [proyecto actual](https://github.com/KironBz/HBL-Suite/blob/c68e64cd805888b37a0bfa1f1f1ba53ca4584739/package.json) utiliza TypeScript, Vite, npm, Vitest y Playwright. Se propone adoptar las mismas herramientas con HTML semántico, CSS y TypeScript estricto. La salida será estática y YESS tendrá su propio proceso de publicación.

Propuesta inicial para el catálogo Personal de HBL: registrar únicamente identificador estable, nombre, icono, versión y URL de apertura. La aplicación podrá abrirse directamente. Mantener saldos, movimientos, referencias y credenciales fuera de HBL. Desplegar en un origen independiente y probar la instalación sin conexión antes de anunciar esa capacidad.

## Límites del código propuesto

Ubicar el nuevo proyecto en `yess-v4/` durante la transición. Mantener la aplicación anterior en su ruta actual. No cambiar la publicación existente mientras se construye la nueva versión.

| Directorio bajo yess-v4 | Responsabilidad | Restricción |
|---|---|---|
| src/core | Importes en centavos enteros, fechas, identificadores y reglas de saldo | Sin DOM, almacenamiento ni HTTP. Validar rango y precisión al importar. |
| src/modules | Casos de uso y vistas por dominio | Cada acción financiera entra por un único caso de uso. Los informes consumen los mismos cálculos. |
| src/components y src/styles | Campos, navegación, teclado numérico y presentación adaptable | Sin cálculo de deuda ni escritura directa en el libro. |
| src/services | Adaptadores de persistencia local, respaldos y Gist opcional | Guardar localmente primero. Detectar conflictos entre revisiones y conservar cambios sin enviar. |
| src/migrations | Lectores versionados, transformaciones y reporte de diferencias | Leer el respaldo de origen sin modificarlo. Aislar casos ambiguos para revisión. |
| tests | Casos sintéticos de dominio, importación y uso móvil | Prohibido incluir respaldos personales o tokens. |

La demo utiliza localStorage en una clave exclusiva. La elección para producción sigue pendiente de pruebas de escritura y recuperación. No compartir la clave heredada ni el Gist activo durante las pruebas. Un identificador legible puede cambiar sin romper el vínculo interno de una deuda. Una transferencia constituye una operación con dos efectos inseparables.

## Primer incremento · Alpha 2

1. Preparar compilación y pruebas reproducibles, con un perfil de datos sintéticos aislado.
2. Implementar captura rápida de transporte en ambos sentidos. Probar cuenta principal, fecha de hoy, importe editable, título opcional, corrección y anulación. Verificar teclado móvil y escritorio.
3. Ensayar importación v2 en modo de vista previa. Comparar por cuenta, mes y obligación, marcar transferencias ambiguas y conservar los datos originales. No crear movimientos reales al abrir la vista previa.
4. Probar el recorrido con saldo inicial 100, ingreso 50 y egreso 10. Debe quedar 140 al cerrar y abrir la aplicación. Un traslado de 30 a otra cuenta propia deja el total en 140.

## Ramas y salida

La rama develop/yess-v4 parte de la auditoría 8140a05. Incorporar cada cambio mediante ramas breves con código, pruebas y documentación. Antes de integrar en Pruebas revisar su divergencia con main y el cambio de eventos descrito en F01 y F02. Mantener el despliegue de validación aislado de los datos reales. Pasar a main tras verificar paridad, importación, recuperación y aprobación de la versión. Conservar una etiqueta de la última versión comprobada antes de sustituirla.

