# Arquitectura y guía funcional

[Inicio](../README.md) · [Datos](datos.md) · [Riesgos](auditoria.md)

Las rutas de código parten de [YESSMobilePWA](../YESS%20MV/YESSMobilePWA). Es una aplicación del lado del cliente en .NET 8, con cultura es-MX, WebAssembly y DevServer 8.0.11, Radzen.Blazor 5.9.4 y Bootstrap 5.3.0-alpha1 desde CDN. No hay un servidor de negocio ni una base de datos de la aplicación en el árbol revisado.

```mermaid
flowchart TD
    R["App.razor y MainLayout"] --> P["Páginas Razor"]
    P --> A["ArchivoService"]
    P --> D["DeudaCalculatorService"]
    A --> L["localStorage"]
    A --> G["Gist, subida diferida"]
    A --> E["IEventService"]
    E --> V["Vistas suscritas"]
    P --> C["Configuración"]
    C --> M["Gist manual y JSON local"]
```

Cada página trabaja con una copia deserializada. El cálculo de deuda recibe esa copia y devuelve resultados derivados. Guardar vuelve a escribir el documento entero. Este detalle explica por qué una copia antigua de una pantalla puede desplazar cambios más recientes.

## Mapa de pantallas

| Ruta y archivo en Pages | Operación y punto de entrada | Cómo interpretar el resultado |
|---|---|---|
| `/`, `/resumen` · Resumen.razor | CalcularMetricas, 478–573 | Mes actual frente al anterior, cinco categorías, proyección, siete movimientos y tres metas. La actividad reciente incluye deuda y excluye transferencias. |
| `/balance` · Balance.razor | CargarDatos, 669–723 | Suma saldos por visibilidad y agrega deuda por contraparte. Omite movimientos si falta la cuenta. |
| `/movimientos` · Movimientos.razor | CargarMovimientos, AbrirModal, GuardarMovimiento y EliminarMovimiento, 761–998 | Búsqueda por descripción, referencia o meta. Filtros por tipo, cuenta, categoría, persona, meta, fechas e importes. Agrupa por mes, con tabla y tarjetas móviles. |
| `/prestamos` · Prestamos.razor | CargarDeudas, GuardarPago y GuardarNuevoPrestamo, 683–810 | Desde aquí se conserva la referencia al pagar o cobrar. Hay listas de pendientes y completados. |
| `/dashboard` · Dashboard.razor | CalcularMetricas y ConstruirLineaGastos, 338–513 | Filtros de año, semestre y mes. Agrupa por categoría y calcula series para gráficas. |
| `/metas` · Metas.razor | CalcularAhorros, ClasificarMetas y GuardarCambios, 411–649 | Crear, editar, ordenar, completar, reactivar, archivar, restaurar o eliminar. La prioridad ordena la presentación. |
| `/configuracion` · Configuracion.razor | CalcularSaldosActuales, 439. Catálogos, 503–716. Datos y Gist, 718 en adelante | Gestiona cuentas, categorías y personas. Permite importar, exportar y restablecer. El restablecimiento pide dos confirmaciones, elimina la clave local y recarga. |

## Qué cambia al registrar una operación

| Acción | Registros escritos | Efecto |
|---|---|---|
| Ingreso o egreso ordinario | Un movimiento | Suma o resta en la cuenta y participa en los flujos del periodo. |
| Transferencia | Egreso en origen e ingreso en destino de igual monto, ambos de categoría Transferencia | El total entre ambas cuentas se conserva. Las sumas brutas de Movimientos incluyen ambos lados. |
| Recibir préstamo | Ingreso de categoría Préstamo | Aumenta el saldo y nace una obligación por el monto final o el recibido. |
| Prestar a otra persona | Egreso de categoría Cargo | Disminuye el saldo y nace un derecho de cobro. |
| Pagar o cobrar desde Préstamos | Pago como egreso o Abono como ingreso, con referencia copiada | Cambia la cuenta y reduce el pendiente de la obligación vinculada. |
| Aportar a meta | Ingreso con metaId | Se suma al avance. La pantalla ofrece el selector en ingresos a cuentas llamadas Nu o Revolut. |

**Saldos.** Configuración y Balance parten de saldoInicial + ingresos − egresos. Al editar el saldo actual, Configuración obtiene un nuevo saldo inicial restando el neto de los movimientos. Esto modifica la base histórica sin añadir una operación de ajuste. Balance calcula patrimonio como Corriente + Oculto + por cobrar − por pagar. Ajeno, Transporte y Ahorro se muestran aparte. Antes de cambiar esa fórmula hay que acordar qué representa el indicador.

**Flujos.** Resumen y Dashboard excluyen Transferencia, Cargo, Préstamo, Pago y Abono. Por eso pagar una cuota sí reduce el efectivo aunque el indicador de gastos ordinarios permanezca igual. La proyección mensual divide el gasto acumulado entre días transcurridos y multiplica por días del mes. El indicador clasifica el porcentaje gasto/ingreso como sano por debajo de 80, justo hasta antes de 100 y déficit desde 100. Véase F12 para el caso de ingreso cero.

**Deuda.** CalcularDeudasDetalle agrupa pagos y abonos por referencia, suma importes, cuenta operaciones y conserva la última fecha. Exige cuenta y persona resolubles para el origen. Un saldo positivo queda pendiente y uno en cero con pagos queda completado. CalcularDeudasResumen agrupa pendientes por nombre de contraparte. Los plazos muestran el número de pagos registrados frente al pactado. Una parcialidad puede contener varios abonos, por lo que esa barra no acredita cuotas completas.

**Metas.** AhorradoActual suma ingresos vinculados. La proyección usa el ahorro dividido entre los meses desde la creación, con mínimo de un mes, y redondea hacia arriba los meses restantes. Completar es una acción manual. No hay distribución automática por prioridad.

## Componentes y dependencias

- App resuelve rutas y MainLayout mantiene la navegación y el aviso de respaldo. NavMenu y MainLayout incluyen SyncIndicator. La navegación inferior usa siete enlaces con emojis. El diseño cambia alrededor de 768 px.
- Movimientos usa los tres modales de alta rápida. Préstamos usa cuenta y persona. Ambos muestran ToastNotification. GenericModal, GenericTable y TableColumn existen, pero no se localizaron usos de los dos componentes genéricos en las páginas.
- Program registra IArchivoService, IExportService, IDeudaCalculatorService, ValidationService, eventos, HttpClient y Radzen. ArchivoService y Configuración también construyen clientes HTTP propios. El cálculo de deuda es compartido y las páginas mantienen varias proyecciones locales.
- Models/Mappers contiene transformaciones de préstamos, movimientos y metas. Las páginas siguen construyendo vistas directamente. Los enumerados conviven con comparaciones de texto. Inyectar ValidationService o IExportService no implica que la interfaz esté llamando a sus métodos.
- index.html proporciona getFileContent y downloadFile. El worker de desarrollo deja pasar las peticiones. El publicado precarga activos del manifiesto, limpia cachés anteriores y resuelve navegaciones mediante index.html. La copia local de Bootstrap no es la que enlaza el HTML.
