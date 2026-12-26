# Decisiones para la próxima versión

[Inicio](../README.md) · [Comportamiento actual](arquitectura.md)

Registro de producto del 25 de diciembre de 2026. Estas son prioridades de diseño. La versión auditada aún no implementa el conjunto. Los importes personales, nombres de cuentas reales y preferencias financieras individuales deben permanecer en configuración privada.

| Decisión | Motivo | Criterio de aceptación |
|---|---|---|
| D01 · Conservar el historial y estabilizar el núcleo | El usuario valora el funcionamiento existente. | Comparar saldos, vínculos y totales por mes antes y después de cualquier migración. |
| D02 · Priorizar captura cotidiana | Transporte se repite como ingreso y como gasto. | Favoritos independientes por sentido, cuenta e importe editable. Hoy y cuenta principal preseleccionados. Título y notas opcionales. Captura usable con teclado y pantalla pequeña. |
| D03 · Separar deuda y cobros | Una deuda a plazo admite varios abonos. | ID estable por obligación, referencia visible, pagos parciales, calendario de cuotas y tratamiento explícito del excedente. Pago único de menor prioridad. |
| D04 · Combinar presupuesto y sobres | Un objetivo de reserva puede repartirse entre efectivo y apartados digitales. | Ver ubicación, comprometido, apartado, consumido y faltante. Una transferencia real mueve saldo una vez. Una asignación virtual solo reserva. El consolidado no añade otra cuenta al patrimonio. |
| D05 · Adaptar la previsión a la temporada | Una beca puede financiar transporte durante un periodo limitado. | Plantillas por periodo, semanas reales y fondos específicos. Proyectar sin crear ingresos reales. El límite personal incluye cuotas y suscripciones. Mostrar por separado el objetivo reservado y la obligación efectiva. |
| D06 · Suscripciones y tarjetas | Puede cambiar quién paga o quién recibe el servicio. | Propio, compartido o recuperable por periodo. Un beneficio incluido no genera otro cobro. Tarjeta personalizable, corte, pago, MSI y separación entre compra y liquidación. |
| D07 · Análisis y personalización | Los usuarios necesitan comparar periodos desde móvil y escritorio. | Color e icono por entidad, subcategorías, gráficos consultables al tacto o con ratón, privacidad, historial y conciliación. Diferenciar gastos pequeños registrados de diferencias sin explicar. |
| D08 · Mantener metas y calendario secundarios | La prioridad de una meta es flexible. | Conservar objetivos registrados y permitir cambiar el orden sin bloquear otras aportaciones. |
| D09 · Mantener respaldo y portabilidad | El historial debe sobrevivir a cambios de plataforma. | Vista previa de importación, copia previa, detección de conflictos, Gist opcional y JSON versionado sin credenciales. |

## Decisiones pendientes

- Elegir entre continuar con Blazor y migrar a JavaScript modular una vez estabilizado el núcleo. Comparar una misma captura móvil, conservación de datos, pruebas, publicación y mantenibilidad.
- Definir patrimonio total frente a disponible, reglas de sobrantes, excedentes y conciliación de pares antiguos. Mantener separados compromisos mensuales y ciclos de cuatro semanas.
- Probar el formulario de transferencia y los pagos rápidos con usuarios antes de adoptar una interfaz concreta. Las ideas de prototipos requieren validar sus cálculos por separado.

Para registrar un cambio, añadir fecha, decisión, motivo, impacto en datos, criterio de aceptación y enlace a la revisión que lo implementa. Conservar la decisión anterior si fue sustituida.
