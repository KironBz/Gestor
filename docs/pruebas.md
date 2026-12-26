# Pruebas y mantenimiento

[Inicio](../README.md) · [Auditoría](auditoria.md) · [Contrato JSON](datos.md)

## Verificación de la revisión base

- Se verificaron el árbol de 114 archivos, los 61 identificadores Git de las fuentes y la diferencia con la rama Pruebas. Se rastrearon operaciones, nombres de eventos, inyección, filtros, agrupaciones, persistencia y caminos de recuperación.
- Se ejecutaron cinco pruebas sintéticas del revisor de respaldos con Python. El diagnóstico también se aplicó localmente a una copia de usuario. Ninguna copia ni resultado personal forma parte del repositorio.
- La aplicación no se compiló ni se ejecutó en esta auditoría por falta de SDK .NET. No se usaron credenciales, Gists reales ni el despliegue de producción. La matriz siguiente especifica resultados de aceptación, algunos incompatibles con el código actual.

## Comandos de control

Desde la raíz, ejecutar `python -B tools/test_respaldo.py` para validar el diagnóstico sin escribir caché. Para la aplicación seguir el [arranque del README](../README.md). Registrar versión de SDK, commit, plataforma y resultado. La compilación debe terminar sin errores y la publicación debe generar wwwroot con el manifiesto de activos. Agregar un proyecto de pruebas .NET antes de considerar que hay cobertura del motor.

## Matriz de regresión

Emplear datos sintéticos en perfiles aislados. Cada prueba empieza con un documento independiente. Usar un cliente HTTP simulado para Gist.

| Caso | Preparación y acción | Resultado exigido |
|---|---|---|
| T01 · Compilación | Restaurar, compilar y publicar en Release. Visitar las siete secciones y volver al inicio. | Sin firma duplicada, miembros ausentes ni fallos de inyección. Una recarga por cambio tras navegar varias veces. |
| T02 · Movimiento | Cuenta de 100, agregar ingreso de 20 y gasto de 5. Editar gasto a 8 y eliminarlo. | Saldos sucesivos 120, 115, 112 y 120. El ID y la fecha de registro se preservan al editar. |
| T03 · Transferencia | A con 100 y B con 0. Transferir 30. Filtrar, editar a 40 y revertir. | 70/30, luego 60/40 y 100/0. Suma constante. Filtrado localiza ambas partes. Rechazar cuentas iguales. |
| T04 · Préstamo | Principal 100, final 120, tres cuotas. Abonar 10 y 30 a la primera. | Pendiente 80 y dos movimientos para una cuota. Probar liquidación exacta y exceso de un centavo sin desaparición del historial. |
| T05 · Cargo | Dos personas y dos cargos del mismo día con descripción y monto idénticos. Cobrar solo uno. | El otro conserva íntegro su saldo. Editar texto o fecha no desvincula el cobro. |
| T06 · Reportes | Mes sin ingresos y con un gasto el último día a las 18 h. Incluir un traspaso y un pago. | Gasto incluido sin duplicar traslados. Pago visible en caja. El estado no se presenta como sano. |
| T07 · Metas y catálogos | Crear cuenta, persona y categoría desde ambas rutas. Aportar a una meta y archivarla. Intentar eliminarla. | Mismas reglas de duplicados, enlaces conservados, ahorro idéntico en Resumen y Metas. |
| T08 · Copia | Mostrar aviso, registrar un ingreso y exportar desde el aviso. Reabrir y recuperar en perfil vacío. | El último ingreso persiste y la copia predeterminada carece de credenciales. Verificar importes, relaciones y fechas. |
| T09 · Compatibilidad | Ensayar v1, v2, versión futura, objeto vacío, JSON incompleto, IDs repetidos y campos inválidos. | Migración reproducible o rechazo sin sustituir el documento vigente. Un error de lectura no permite guardar vacío. |
| T10 · Concurrencia | Retrasar respuesta A, guardar B, completar A. Simular 401, red caída, reintento y descarga con cambios locales. | B sobrevive. Se distingue pendiente de sincronizado. No se destruyen cambios sin resolver el conflicto. |
| T11 · Interfaz | Probar 320, 360, 390, 768 y 1366 px, teclado abierto, orientación horizontal y zoom 200 %. | Monto, cuenta, errores, Guardar y Cancelar alcanzables. Foco visible, etiquetas accesibles, sin desplazamiento horizontal involuntario. |
| T12 · PWA | Servir la publicación, visitar ruta profunda, recargar sin red y actualizar versión al reconectar. | Se conserva el historial, los estilos siguen disponibles y la nueva versión sustituye la caché anterior. |
| T13 · Exportación | Filtrar a cero movimientos, seleccionar uno y exportar campos con comillas, coma y salto de línea. | Cero filas cuando no hay selección. Solo la fila elegida después. Ninguna credencial ni columna desplazada. |

## Cómo mantener el mapa al día

1. En cada cambio registrar en la revisión la ruta afectada, regla anterior, regla nueva y riesgo de migración. Enlazar F y T correspondientes.
2. Actualizar arquitectura si cambian pantallas, contratos o cálculos. Si cambia el formato persistido, documentar lectura de versiones anteriores, ejemplo sintético y recuperación antes de publicar.
3. Cerrar un hallazgo con commit, caso ejecutado y resultado observado. Diferenciar prueba manual, estática y automatizada. Dejar abiertos los casos que no se pudieron ejecutar.
4. Conservar el inventario histórico. Para una nueva auditoría crear otra instantánea con `git ls-tree -r -l HEAD`, comparar con la anterior y anotar archivos incorporados o retirados.
5. No adjuntar datos personales al repositorio. Antes de desplegar, verificar la copia sin credenciales y ensayar restauración y reversión en un origen aislado.
