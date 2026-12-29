# YESS · Gestor de finanzas personales

**[YESS 4.0 Beta 1](https://yessmv.netlify.app/) · TypeScript y PWA** · [Decisión de migración a TypeScript y plan de trabajo](docs/arquitectura-v4.md). La [Beta 1](yess-v4/README.md) permite aplicar pagos por corte y compra, comparar estados de cuenta, consolidar préstamos, repartir un movimiento entre varias deudas, distribuir excedentes, ampliar préstamos, trasladar abonos, corregir préstamos y abonos históricos, buscar y agrupar préstamos por persona, filtrar movimientos por propietario, transferir entre resguardos, conciliar saldos, analizar diferencias por cuenta, combinar plantillas, abrir fichas de movimientos, consultar movimientos por día y mes, revisar el saldo posterior, gestionar las sugerencias del historial, capturar movimientos por pasos, recuperar borradores, consultar el resumen semanal, elegir los accesos principales, gestionar tarjetas desde Deudas, comprobar saldos y cálculos mensuales, consultar y deshacer cambios del libro, recuperar movimientos eliminados, diagnosticar el libro manualmente, revisar posibles duplicados antes de corregirlos, sincronizar un libro cifrado con GitHub Gist, ocultar importes, sustituir nombres por códigos en los informes, exportar respaldos JSON, resúmenes para IA, Excel y CSV, mantener hasta tres libros en IndexedDB, organizar el Balance, configurar la navegación, usar plantillas y completar movimientos a partir del historial local, crear registros desde los selectores, agrupar movimientos con hasta dos etiquetas, cruzar sus estadísticas, personalizar, ordenar, archivar y fusionar catálogos, consultar fichas financieras por persona, revisar todas las cuentas, explorar ingresos y gastos por mes y categoría, simular y comparar escenarios sin cambiar el libro, revisar una agenda de 30 días y el calendario mensual, consultar el balance patrimonial, comparar saldos externos, convertir deseos en metas, seguir ahorros manuales o vinculados a subcuentas, registrar cuatro rondas independientes por mes, agrupar subcuentas en sobres para consultar sus saldos, gestionar suscripciones con beneficios y cobros a terceros, importar JSON en una copia separada, dividir compras, corregir repartos y probar compras para terceros, tarjetas de crédito, préstamos, compromisos mensuales, cuentas, subcuentas, personas, categorías y captura diaria en un libro de prueba.

- [Guía de migración v2 a v4](docs/YESS-Migracion-v4.md)
- [Instalación y recorrido de prueba](yess-v4/README.md)
- [Especificación y alcance](docs/MASTER_SPEC.md)
- [Modelo de datos y transición](docs/DATA_MODEL.md)
- [Sistema de diseño](docs/DESIGN_SYSTEM.md)

Las instrucciones siguientes corresponden a la aplicación heredada.

## Versión actual

Aplicación Blazor WebAssembly para registrar movimientos, administrar préstamos y metas, y consultar saldos y tendencias. El navegador guarda el documento financiero en localStorage. La copia en GitHub Gist es opcional.

**Estado al 25 de diciembre de 2026** · Se auditó [main en adeb787](https://github.com/KironBz/Gestor/tree/adeb7870fd7372537f833ac67fa38455425caad5). Hay firmas duplicadas y llamadas incompatibles con la nueva API de eventos. La compilación sigue pendiente de verificación. Evita publicar esta revisión sobre una instalación con datos reales hasta resolver los bloqueos y validar la restauración.

## Por dónde empezar

| Si necesitas… | Consulta |
|---|---|
| Entender una pantalla, un cálculo o un flujo | [Arquitectura y guía funcional](docs/arquitectura.md) |
| Cambiar el formato de datos o recuperar un respaldo | [Datos, sincronización y recuperación](docs/datos.md) |
| Priorizar correcciones y localizar evidencia | [Auditoría técnica](docs/auditoria.md) |
| Preparar una entrega y comprobar regresiones | [Pruebas y mantenimiento](docs/pruebas.md) |
| Consultar el alcance previsto de YESS 4.0 | [Decisiones y evolución](docs/decisiones.md) |
| Localizar archivos de la versión auditada | [Inventario de 114 archivos](docs/inventario.md) |

## Desarrollo local

Ejecuta desde la raíz del repositorio con el SDK .NET 8.0.422 indicado por `global.json` y acceso al origen de paquetes. El contenedor de desarrollo usa la imagen general 8.0. Comprueba la versión antes de restaurar.

```sh
dotnet --version
cd "YESS MV/YESSMobilePWA"
dotnet restore
dotnet build -c Release --no-restore
dotnet run --launch-profile http
```

Consulta la URL del proceso. El perfil HTTP declara el puerto 5062. Usa un perfil de navegador separado, datos ficticios y credenciales vacías. Para generar el sitio estático, ejecuta `dotnet publish -c Release -o publish` desde el directorio del proyecto. Netlify apunta a `publish/wwwroot` y la aplicación espera la raíz del dominio.

## Antes de tocar datos

Usa **Configuración → Exportar sin credenciales** y conserva el original fuera del repositorio. El archivo mantiene información personal. No uses el aviso de copia de la pantalla principal para compartir un respaldo. Lee [las precauciones de restauración](docs/datos.md) antes de importar.

La [auditoría anterior](https://github.com/KironBz/Gestor/blob/adeb7870fd7372537f833ac67fa38455425caad5/README.md) queda disponible en el historial. Sus estimaciones de incidencias y horas no se utilizan como resultados comprobados.

