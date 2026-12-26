# Contrato de datos y recuperación

[Inicio](../README.md) · [Hallazgos](auditoria.md) · [Control de respaldo](../tools/revisar_respaldo.py)

## Documento local de esquema 2

La clave `yes_gestor_data` contiene JSON serializado por System.Text.Json. Los nombres proceden de los atributos JsonPropertyName de Models. Los importes se manejan como decimal en C#. Las fechas de ocurrencia pueden carecer de hora y las de registro se asignan al construir. Conservar la zona y el día financiero al migrar.

| Nodo | Campos persistidos | Uso |
|---|---|---|
| __metadata | schemaVersion, lastSync, lastModified, appName | Versión 2 y nombre yess. Última exportación comparte lastSync. |
| __credentials | token, gistId | Configuración local sensible. Las propiedades auxiliares GitHubToken y GitHubGistId delegan en este nodo. |
| __syncStatus | dataChanged, isSyncing, lastError, retryCount, nextRetryAt | Estado local de envío. |
| cuentas | id, nombre, visibilidad, saldoInicial, color | Visibilidad admite Corriente, Oculto, Ajeno, Transporte o Ahorro. SaldoActual se recalcula. |
| categorias | id, nombre, tipoPermitido | Ingreso, Egreso o Ambos. La lógica también depende del texto guardado en el movimiento. |
| personas | id, nombre, tipo | Deudor, Acreedor, Ambos o Ninguno. |
| metas | id, nombre, montoObjetivo, prioridad, icono, fechaCreacion, completada, archivada, fechaCompletada, fechaArchivada | Un número de prioridad menor se presenta primero. AhorradoActual se deriva. |
| movimientos | id, fechaOcurrido, fechaRegistro, tipo, categoria, cuentaId, categoriaId, personaId, descripcion, monto, montoFinal, plazos, referenciaAuto, metaId | Cuenta obligatoria para un registro útil. monto positivo. montoFinal y plazos opcionales positivos. Los enlaces a categoría, persona y meta pueden estar vacíos. |

Los campos heredados version, ultimaExportacion, gitHubToken y gitHubGistId se limpian al guardar. Las migraciones usan Metadata.SchemaVersion y AppName. Probar entradas antiguas en un perfil vacío antes de importarlas. No asumir que un JSON que se puede abrir es compatible.

```mermaid
erDiagram
    CUENTA ||--o{ MOVIMIENTO : registra
    PERSONA o|--o{ MOVIMIENTO : participa
    CATEGORIA o|--o{ MOVIMIENTO : clasifica
    META o|--o{ MOVIMIENTO : recibe
```

Estas relaciones son lógicas y el formato no impone claves foráneas. DeudaPendiente y ResumenDeuda son resultados calculados. No existe una colección persistida de préstamos ni de parejas de transferencia.

**Ejemplo ficticio.** Un ingreso Préstamo de 100 con montoFinal 120 genera una referencia PR. Un egreso Pago por 30 con esa referencia deja 90 pendientes. La cuenta queda 70 por encima de su base si ambas operaciones usan la misma cuenta. El flujo ordinario de Resumen excluye ambas. Un pago con descripción idéntica pero sin referencia no reduce la deuda.

## Qué se escribe y dónde

1. ArchivoService.GuardarAsync cambia lastModified, marca dataChanged, limpia campos heredados, escribe el documento local, notifica saldo y programa el envío si existen token e ID.
2. Cada guardado reemplaza el temporizador pendiente. Tras 60 segundos se intenta PATCH de `yes_gestor_data.json`. Hay hasta cuatro intentos con esperas de 7, 15 y 20 segundos. Un 401 borra el token en el flujo automático. El temporizador vive en la aplicación abierta.
3. La subida manual de Configuración crea un Gist con public=false si falta ID o actualiza el existente. El contenido previsto incluye metadatos y cinco colecciones, sin nodos de credenciales ni estado de sincronización. Los datos financieros siguen siendo privados del usuario y deben tratarse como sensibles.
4. La descarga manual hace GET, busca el nombre exacto de archivo, conserva las credenciales actuales y sustituye los datos mediante GuardarAsync. No compara versiones ni combina dispositivos. Guardar puede programar otra subida.
5. Exportar completo y el aviso de copia serializan datos con configuración local. Exportar sin credenciales clona el documento y limpia credenciales, campos heredados de acceso y estado de sincronización. CSV solo representa movimientos y no permite reconstruir el documento completo.

## Cómo ensayar una recuperación

1. Si el historial sigue visible, exportar sin credenciales desde Configuración. Conservar dos copias independientes fuera de Git. Si la app aparece vacía inesperadamente, detener las escrituras y preservar el valor local original antes de recargar, borrar o importar.
2. Ejecutar localmente el control opcional con Python 3.9 o posterior desde la raíz del proyecto. No necesita acceso a red.

   ```sh
   python tools/revisar_respaldo.py "/ruta/privada/copia.json"
   ```

   Cero indica que no se detectaron alertas en las reglas comprobadas. Uno indica alertas o una entrada ilegible. El programa lee el archivo sin cambiarlo e imprime solo conteos o un error genérico. Busca IDs duplicados, enlaces rotos, sentidos inesperados, referencias ausentes o repetidas y posibles sobrepagos. Agrupa transferencias por día e importe. Dos operaciones legítimas de igual monto el mismo día dan una alerta de ambigüedad. No demuestra integridad completa ni repara datos.

3. Usar un perfil de navegador aislado sin Gist configurado y una copia sin credenciales. Importar allí. Verificar cantidades por colección, saldo por cuenta, pagos por origen, metas y fechas. Cerrar, reabrir y repetir la comparación.
4. Si hay diferencias, mantener el original intacto y comparar las copias fuera de producción. No reemplazar el Gist para intentar resolver un conflicto. Elegir la versión correcta antes de reconectar dispositivos.
5. Si se compartió involuntariamente una copia con token, revocar ese token y sustituirlo. Un respaldo sin credenciales también contiene nombres, descripciones e importes. Para incidencias públicas usar únicamente ejemplos inventados.
