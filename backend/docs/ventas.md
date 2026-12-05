# Ventas — Spec 011

Base `/api/v1`; las respuestas JSON usan `{ ok, data, meta, error }`. Las
lecturas permiten JWT de Administrador o Vendedor. Los reportes requieren
Administrador con el permiso `Gestionar Ventas`.

## Endpoints implementados con datos físicos

| Método y ruta | Resultado |
|---|---|
| `GET /ventas?page&limit&q&estado&desde&hasta&cliente&fecha` | Lista ventas; búsqueda y filtros combinables. |
| `GET /ventas/:id` | Venta y detalle físico; devuelve `404` si no existe. |
| `GET /reportes/ventas?desde&hasta&cliente&estado&formato=pdf` | Reporte PDF usando datos existentes. |
| `GET /reportes/ventas?desde&hasta&cliente&estado&formato=xlsx&campos=codigo,total` | Exportación Excel de campos físicos permitidos. |

El reporte requiere rango `desde` y `hasta`; el límite de salida es 10 MiB.
El PDF es un reporte interno sin logo incorporado, no una factura electrónica
ni comprobante fiscal. Excel permite `id_venta`, `codigo`, `id_cliente`,
`cliente`, `documento_cliente`, `fecha`, `total`, `pago`, `saldo_pendiente`,
`tipo_transaccion`, `metodo_pago` y `estado`. Solicitar campos no almacenados
produce `501`.

## Escrituras y decisiones de negocio

| Método y ruta | Estado |
|---|---|
| `POST /ventas` | Crea una venta directa, su detalle y la salida/movimiento de inventario dentro de una transacción. |
| `PATCH /ventas/:id/confirmacion` | Pendiente: no hay estado de borrador definido; no se simula una confirmación. |
| `GET /ventas/:id/comprobante.pdf` | `501`: alcance fiscal pendiente TBD-03/TBD-04 y faltan campos del documento. |
| `POST /ventas/:id/productos` | Pendiente de una regla aprobada para edición posterior a la venta. |
| `DELETE /ventas/:id/productos/:idProducto` | Pendiente de una regla aprobada para edición posterior a la venta. |
| `PATCH /ventas/:id/anulacion` | Anula con motivo en una transacción, restituye inventario y recupera la reserva si el pedido vinculado sigue abierto. |
| `POST /pedidos/:id/venta` | Factura el pedido una sola vez; calcula pagos/abonos, consume reservas y registra movimientos dentro de una transacción. |

La anulación se restringe a Administrador con permiso `Gestionar Ventas`.
La salida de inventario de ventas directas respeta las reservas existentes. La
facturación del pedido consume stock y reserva una sola vez; el registro de
envío no vuelve a descontar el inventario. Los abonos aprobados previos a la
facturación se reflejan al crear la venta; aprobaciones/anulaciones posteriores
actualizan el pago y saldo de la venta activa vinculada.

## Tablas y brechas del esquema

Consultas: `Ventas`, `Detalle_Venta`, `Clientes`, `Metodos_de_pago`, `Producto`,
`Inventario`, `Movimiento_Inventario`, `Pedidos` y `Abonos`.
La cabecera tiene `valor_total`, `pago`, `saldo_pendiente`, `tipo_transaccion`,
`estado`, `fecha_creacion`, cliente y método de pago. El detalle almacena
cantidad, precio unitario y precio total.

`Ventas.pedido_id` (expuesto como `id_pedido` en la respuesta) depende de la
migración 005; `Ventas.id_vendedor`,
`Ventas.motivo_anulacion` y `Producto.stock_reservado` dependen de la 011.
`Pedidos.metodo_pago` proviene de la migración 001, ya aplicada. Aplicar
manualmente la secuencia oficial de
[`../database/PLAN_EJECUCION_MIGRACIONES.md`](../database/PLAN_EJECUCION_MIGRACIONES.md)
antes de desplegar estas escrituras. `Ventas.subtotal`, `Ventas.iva` y
`Detalle_Venta.costo_unitario` no se inventan: tarifa/régimen tributario siguen
sin definición (TBD-03/TBD-04). No se ejecutó SQL ni se modificó la base real.

## Errores y pruebas

- `401`: JWT ausente o inválido.
- `403`: rol o permiso insuficiente.
- `404`: venta no encontrada.
- `413`: reporte mayor a 10 MiB.
- `422`: filtros, campos o contenido inválidos.
- `501`: comprobante fiscal y campos tributarios aún pendientes.

Pruebas dirigidas desde `backend/`:
`node --test tests\\venta.model.test.js tests\\ventas.*.test.js`.
La integración real está condicionada a `RUN_DB_INTEGRATION=1` y configuración
de una base de pruebas; MySQL no se ha comprobado.
