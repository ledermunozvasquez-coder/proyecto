# Pedidos — Spec 009

Base URL: `/api/v1`. Las respuestas JSON siguen `{ ok, data, meta, error }`.
Las operaciones requieren JWT. Administradores pueden consultar y operar todos
los pedidos; vendedores quedan limitados a clientes asignados; clientes solo
consultan sus propios pedidos. Los reportes son exclusivos de Administrador.

## Endpoints

| Método y ruta | Comportamiento |
|---|---|
| `GET /pedidos?page&limit&estado&q&desde&hasta&cliente` | Lista pedidos dentro del alcance del rol autenticado. |
| `GET /pedidos/:id` | Consulta pedido y líneas, con el mismo alcance de propietario. |
| `POST /pedidos` | Crea pedido de un cliente (Administrador/Vendedor), valida cliente/productos, reserva stock y cupo de crédito en una transacción. |
| `POST /clientes/me/pedidos` | Crea pedido asociado al cliente vinculado a la cuenta autenticada. |
| `GET /clientes/me/pedidos` | Lista los pedidos propios del cliente autenticado. |
| `POST /pedidos/:id/productos` | Actualiza/agrega cantidad; ajusta reserva y crédito en una transacción. |
| `DELETE /pedidos/:id/productos/:idProducto` | Elimina una línea y libera la reserva, salvo si el pedido tiene abonos. |
| `PATCH /pedidos/:id/estado` | Transiciona estados válidos; confirma vencimiento y registra la salida al entregar si aún no se facturó. |
| `PATCH /pedidos/:id/anulacion` | Anula con motivo/confirmación; libera stock y cupo de crédito de manera transaccional. |
| `GET /pedidos/:id/pdf` | Descarga comprobante PDF con detalle, total, abonos y saldo calculados. |
| `GET /pedidos/por-vencer?horas=2` | Lista vencimientos dentro de 1–24 horas; vendedores solo ven clientes asignados. |
| `PATCH /pedidos/:id/envio` | Registra transportadora, guía y flete; requiere una venta activa vinculada y no vuelve a descontar inventario ya consumido al facturar. |
| `GET /reportes/pedidos?desde&hasta&formato` | Descarga PDF o Excel; exclusivo de Administrador. |

Errores de validación devuelven `422`; pedidos inexistentes `404`; falta de
autenticación/permisos `401`/`403`. Sin transporte de correo configurado, la
operación de envío se completa pero declara explícitamente
`notificacion.estado = no_enviada`.

## Datos y despliegue

El total se deriva de `Detalle_pedido.precio_total`; abonado se deriva de
`Abonos` aprobados y el saldo es calculado, no persistido en la cabecera. La
migración 010 incorpora el vínculo de portal/cliente y la asignación del
vendedor. La migración 011 aporta reservas de stock, fechas y campos de envío,
incluido `Pedidos.valor_flete`. No se agregaron columnas de subtotal/IVA ni se
inventaron tasas tributarias.

Antes de habilitar el código en producción, el usuario debe revisar y aplicar
manualmente la secuencia documentada en
[`../database/PLAN_EJECUCION_MIGRACIONES.md`](../database/PLAN_EJECUCION_MIGRACIONES.md).
No ejecutar el SQL de migraciones 001/002, ya aplicadas. Se debe conciliar el
stock reservado de pedidos preexistentes con el procedimiento aprobado antes
de aceptar nuevas reservas; no se ejecutó SQL ni se modificó una base real.
La política del SRS sobre quién asume el flete continúa sin definición y por
ello `valor_flete` no se agrega automáticamente al saldo del pedido.

## Pruebas

Desde `backend/`, ejecutar `npm test`. Las pruebas unitarias usan dependencias
simuladas; la integración contra MySQL solo corre con `RUN_DB_INTEGRATION=1` y
configuración de base de pruebas. La base real no se ha verificado.
