# Auditoría técnica · 25 de diciembre de 2026

[Inicio](../README.md) · [Inventario y fuentes por archivo](inventario.md) · [Pruebas de aceptación](pruebas.md)

**Conclusión.** Conviene estabilizar el guardado, las referencias y la compilación antes de rediseñar la captura. El cálculo de deuda ya cuenta con un servicio reutilizable. El mayor riesgo es que una operación válida termine borrando o desvinculando otras. Estos hallazgos siguen abiertos. El cambio es documental y de diagnóstico.

## Alcance y evidencia

Base [adeb787](https://github.com/KironBz/Gestor/tree/adeb7870fd7372537f833ac67fa38455425caad5). Se revisaron el árbol, contratos, referencias cruzadas, rutas, reglas de negocio, almacenamiento, componentes, adaptabilidad y publicación. Se compararon los [ocho archivos distintos respecto de Pruebas en 91439b9](https://github.com/KironBz/Gestor/compare/91439b9...adeb787). En esa base anterior existían los métodos Raise y una sola definición de Recargar en Balance. No se ha certificado que esa rama sea desplegable.

**E** designa evidencia directa en el código. **R** designa un riesgo inferido que requiere reproducción en ejecución. Los números corresponden a las líneas de la base auditada, bajo YESSMobilePWA. No se encontró proyecto de pruebas ni workflow de CI en el árbol. GitHub no mostró comprobaciones para el commit base. El entorno carecía de SDK .NET y no se ejecutó la PWA. Las versiones instaladas en dispositivos pueden ser distintas.

## P0 · Antes de publicar o realizar restauraciones

| ID | Evidencia | Consecuencia y corrección verificable |
|---|---|---|
| F01 · E | Pages/Balance.razor 663 y 803 | Dos Recargar() con idéntica firma. Conservar un método para suscribir y desuscribir. Validar con build Release. |
| F02 · E | Pages/Movimientos.razor 968, 974, 993 y Prestamos.razor 744, 803 llaman RaiseMovimientoChanged y RaiseDeudaChanged. Services/EventService.cs 7–169 define Notify…Async. Components/EventSubscriber.razor 10–41 espera eventos y argumentos anteriores. | Los miembros usados no están definidos en la implementación actual. Migrar productores y suscriptores juntos, incluido el componente aunque no se renderice. Publicar eventos después de persistir. |
| F03 · R | Layout/MainLayout.razor 49–83 conserva datos desde la inicialización. ExportarAhora serializa y guarda esa misma instancia. | Si se agrega un registro después de aparecer el aviso, el botón podría exportar y restaurar la instantánea anterior. Leer el estado vigente y separar la actualización de metadatos de la escritura del libro. |
| F04 · E | Pages/Configuracion.razor 718–738 y 946–982. Services/ArchivoService.cs 47–83 | Importar deserializa y reemplaza sin comprobar integridad. Un objeto vacío puede producir listas vacías. Un fallo de lectura también devuelve datos nuevos. Bloquear escritura tras error, validar y preservar la última copia antes de sustituir. |
| F05 · R | Services/ArchivoService.cs 86–159, 227–239. Configuracion.razor 817–982 | Una subida iniciada puede finalizar después de un guardado reciente y persistir el documento anterior. La descarga marca limpio y GuardarAsync vuelve a marcar cambios. No hay fusión ni control de revisión remoto. Serializar escrituras y actualizar estado solo para la revisión enviada. |
| F06 · E | Layout/MainLayout.razor 74–82, Pages/Configuracion.razor 741–778, Models/DatosApp.cs 18–25, 121–128 | El aviso y la exportación completa incluyen credenciales si están configuradas. La copia sin credenciales preserva datos personales. Usar una lista explícita de campos exportables y excluir secretos por defecto. |

## P1 · Integridad de operaciones

| ID | Evidencia | Consecuencia y corrección verificable |
|---|---|---|
| F07 · E | Movimientos.razor 234–235, 289–290, 879–923, 985–998 | Dos movimientos sin identificador de pareja y borrado por ID individual. Cambiar una edición a Transferencia agrega dos filas y deja el original. Introducir transferenciaId, editar y revertir el par en una operación. |
| F08 · E | Movimientos.razor 77, 540–541, 899–920 | El filtro Transferencia compara Tipo y los asientos usan Ingreso o Egreso. Filtrar por categoría de la pareja. |
| F09 · E | Models/Movimientos.cs 128–173, DeudaCalculatorService.cs 34–57, 84–96 | La referencia usa prefijo, cinco caracteres, fecha y monto truncado. Dos orígenes pueden compartir pagos. Añadir deudaId estable y mantener referencia legible. Revisar coincidencias múltiples antes de migrar. |
| F10 · E | Movimientos.razor 800–829, 942–968, 985–998. Prestamos.razor 727–743 | Al editar se reconstruye la entidad preservando el ID, pero se recalculan fecha de registro y referencia. Un pago puede perder el vínculo y borrar el origen deja dependientes. Conservar identidad y validar dependencias al editar o eliminar. |
| F11 · E | Prestamos.razor 163–169, 715–721. DeudaCalculatorService.cs 74–78, 113–117 | Se permite confirmar un sobrepago. El saldo negativo no entra en pendientes ni completados. Contar movimientos tampoco equivale a contar cuotas. Definir tratamiento del excedente y calendario de vencimientos. |
| F12 · E | Resumen.razor 483–509, 580–585 | Con ingreso cero y egresos positivos el porcentaje queda en cero y la pantalla indica sano. Usar un estado explícito sin ingresos. El último día termina a medianoche. Usar inicio inclusivo y mes siguiente exclusivo para fechas con hora. |
| F13 · E | Metas.razor 411–422, 577–585. Movimientos.razor 413–424 | Borrar una meta deja metaId sin destino. Cambiar el nombre de ciertas cuentas oculta el selector. Archivar metas vinculadas y habilitar aportaciones mediante atributos estables. |
| F14 · E | DatosApp.cs 33–43, 108–109. ArchivoService.cs 31–42, 62–72, 245–295. Models/Movimientos.cs 58–90 | Sin metadatos, los valores iniciales pueden aparentar v2. Los campos antiguos se limpian al guardar. Valores inválidos pueden fallar en los setters antes de migrar. Detectar versión en el JSON original, migrar en memoria, validar y rechazar versiones futuras. |
| F15 · E | Movimientos.razor 382, 942–959. Prestamos.razor 731–742, 786–801. DeudaCalculatorService.cs 45–51, 84–90 | El formulario general permite orígenes sin persona que se omiten del cálculo. La vía especializada guarda categoría textual sin categoriaId. Exigir contraparte en deuda, validar catálogos y resolver categorías independientemente de la vía. |
| F16 · E | Program.cs 30–35, ArchivoService.cs 42–44, Components/EventSubscriber.razor 3 | La clase concreta y la interfaz tienen registros DI independientes. Los observadores pueden escuchar una instancia distinta. Compartir una instancia y comprobar una única recarga por confirmación. |

## P2 · Interfaz, mantenimiento y publicación

| ID | Evidencia | Acción recomendada |
|---|---|---|
| F17 · R | Movimientos.razor 301–431 y wwwroot/css/app.css 197–216 | El diálogo alto usa centrado, mientras el desplazamiento interior exige modal-dialog-scrollable. Probar teclado abierto, conservar Guardar al alcance y ofrecer monto y cuenta al inicio. |
| F18 · E | Services/ExportService.cs 38–52, Configuracion.razor 168–175 | Una selección vacía para CSV devuelve todos los movimientos. La vista expone JSON. Antes de habilitar CSV separar explícitamente completo de filtrado y probar celdas de texto. |
| F19 · E | Services/ValidationService.cs, Models/Mappers, Movimientos.razor 761–783, Resumen.razor 429–444 | Las reglas y proyecciones paralelas pueden divergir. Unificar validaciones por operación y probar los consumidores antes de retirar clases sin uso. |
| F20 · R | wwwroot/index.html 8–56 y service-worker.published.js 9–54 | Bootstrap depende del CDN aun con una distribución local. Validar recarga sin red y actualización de caché. Revisar ambas rutas base si se sirve en subcarpeta. |
| F21 · E | Pages/Configuracion.razor 439–454, 543–562 y Balance.razor 680–714 | Ajustar el saldo actual reescribe el inicial. El patrimonio excluye ahorro y transporte. Acordar el significado de cada total y registrar ajustes explícitos para poder conciliar. |
| F22 · E | Models/DatosApp.cs 83–88, Layout/MainLayout.razor 62–82 y ArchivoService.cs 123–130 | UltimaExportacion comparte LastSync. Una subida automática puede aplazar el aviso de copia local. Separar fechas y comprobarlas al entrar. |
| F23 · E | Pages/Configuracion.razor 523–703 y Components/ModalAgregar*.razor | Las altas rápidas solo comprueban el nombre antes de construir la entidad. Configuración revisa duplicados. Consolidar reglas y evitar combinar contrapartes homónimas en el resumen por nombre. |

## Orden de trabajo

1. F01, F02 y F16 en una rama de estabilización. Compilar y probar eventos antes de cambiar reglas financieras.
2. F03–F06, F14 y F22. Ensayar restauraciones, migración y conflictos con datos ficticios.
3. F07–F11, F13, F15 y F23. Introducir vínculos estables de forma reversible. Nunca emparejar ambiguos por aproximación sin revisión.
4. F12, F18, F19 y F21. Acordar indicadores, validaciones y pruebas de coherencia antes de rediseñar pantallas.
5. F17 y F20. Validar captura, accesibilidad y PWA en dispositivos reales. Repetir el conjunto de pruebas antes de desplegar.
