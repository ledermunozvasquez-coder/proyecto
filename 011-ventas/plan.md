# Plan tecnico — Spec 011: Ventas

**Rama:** `011-ventas`
**SRS disponible:** v1.0; la Spec detalla HU-95–HU-103
**Estado:** lecturas, reporte, venta directa basica, anulacion y facturacion de
pedidos tienen logica en codigo; cierre funcional y despliegue siguen pendientes.

## Alcance implementado en codigo

- Listado, detalle y reportes PDF/XLSX con los campos que existen fisicamente.
- Crear venta directa, registrar lineas y salida de inventario dentro de una
  transaccion.
- Anular venta con motivo y restaurar inventario dentro de una transaccion.
- Facturar pedido una sola vez, enlazar la venta y consumir reservas dentro de
  una transaccion.

La venta directa usa `Producto.precio_venta`; no demuestra el calculo de
precio/margen por tipo de cliente, IVA ni costo unitario historico solicitado
por la Spec. Las operaciones de confirmar venta, editar lineas y generar
comprobante fiscal permanecen bloqueadas/no definidas.

## Migraciones y despliegue

La secuencia pendiente requiere, como minimo, 003 (condicional), 004, 005, 006,
010 y 011 para relaciones de pedido, reserva de existencias, vendedor y
trazabilidad. La secuencia unica completa y sus comprobaciones se documentan en
[`../backend/database/PLAN_EJECUCION_MIGRACIONES.md`](../backend/database/PLAN_EJECUCION_MIGRACIONES.md).
No ejecutar SQL desde este plan; no repetir migraciones 001/002.

`Ventas.pedido_id` depende de 005; `Ventas.id_vendedor`, motivo de anulacion y
`Producto.stock_reservado` dependen de 011. Las columnas `subtotal`, `iva` y
`Detalle_Venta.costo_unitario` no se agregan en las migraciones pendientes.

## Decisiones no resueltas

- `TBD-03/TBD-04`: regimen fiscal, tasa de IVA y alcance legal del comprobante.
- Flujo de borrador/confirmacion y edicion de lineas antes de confirmar.
- La regla de precio/margen historico por tipo de cliente.

No presentar reportes internos como factura o comprobante legal. Las respuestas
501 se mantienen en operaciones bloqueadas hasta resolver esas dependencias.

## Verificacion

Las pruebas unitarias usan dependencias simuladas. No se ha ejecutado MySQL.
La venta directa, anulacion y facturacion no se consideran aceptacion de extremo
a extremo hasta ejecutar la suite de integracion en una base aislada `_test`
con migraciones aplicadas.
