# Créditos y abonos — Spec 010

API bajo `/api/v1`. Las respuestas JSON siguen `{ ok, data, meta, error }`.
La cartera exige aplicar manualmente las migraciones versionadas antes de usar
las operaciones que dependen de sus nuevas columnas. Este trabajo no ejecuta
DDL ni cambia la base de datos real.

## Endpoints

| Método y ruta | Comportamiento |
|---|---|
| `GET /creditos?page&limit&estado&sort&order&q` | Lista créditos; los vendedores solo ven clientes asignados. |
| `POST /creditos` | Administrador crea crédito para cliente mayorista activo. |
| `GET /creditos/:id` | Detalle de crédito, abonos y pedidos con saldo calculado. |
| `GET /clientes/me/creditos` | Créditos de la cuenta del cliente autenticado. |
| `PATCH /creditos/:id/estado` | Cambia estado; impide finalizar si hay saldo pendiente. |
| `PATCH /creditos/:id/anulacion` | Administrador anula con motivo y confirmación. |
| `GET /creditos/por-vencer?dias=5` | Lista créditos con saldo próximos a vencer o vencidos. |
| `POST /creditos/:id/recordatorio` | Responde `503 SERVICIO_CORREO_NO_CONFIGURADO`; no simula un envío. |
| `POST /pedidos/:id/abonos` | Bodega registra un abono pagado y aplica el saldo de crédito. |
| `POST /clientes/me/pedidos/:id/abonos` | Cliente reporta transferencia pendiente con soporte. |
| `PATCH /abonos/:id/verificacion` | Administrador aprueba o rechaza; rechazo exige motivo. |
| `GET /abonos?page&limit&cliente&estado&q&desde&hasta` | Lista paginada; vendedor y cliente quedan limitados a su cartera. |
| `GET /clientes/me/abonos` | Lista abonos vinculados al cliente autenticado. |
| `GET /abonos/:id` | Detalle de abono, soporte y saldo del pedido. |
| `PATCH /abonos/:id/anulacion` | Administrador anula con motivo y repone el saldo de crédito. |
| `GET /abonos/:id/pdf` | Genera un comprobante PDF de hasta 10 MB. |

Las operaciones que modifican abonos bloquean el pedido/abono/crédito dentro de
una transacción. Se rechazan montos sobre el saldo disponible y un soporte de
transferencia ya utilizado en el mismo pedido. Los abonos históricos sin estado
se interpretan como `pagado`. Al aprobar o anular un abono de un pedido ya
facturado, también se recalculan el pago y saldo pendiente de la venta activa
asociada, en la misma transacción.

## Migraciones

Secuencia oficial para una base con 001 y 002 ya aplicadas:

1. `003_create_historialcambios.sql`
2. `004_add_credito_id_pedidos.sql`
3. `005_add_pedido_id_ventas.sql`
4. `006_add_pedido_id_abonos.sql`
5. `008_create_cotizaciones_envio.sql`
6. `010_add_creditos_abonos_cliente_portal.sql`
7. `011_add_pedido_venta_workflow.sql`

`009_add_id_pedido_cotizaciones_envio.sql` solo verifica la columna creada por
008; no debe aplicarse como DDL. Consultar
[`PLAN_EJECUCION_MIGRACIONES.md`](../database/PLAN_EJECUCION_MIGRACIONES.md),
[`ROLLBACK_MIGRACIONES.md`](../database/ROLLBACK_MIGRACIONES.md) y
[`VALIDACIONES_PREVIAS_MIGRACIONES.sql`](../database/VALIDACIONES_PREVIAS_MIGRACIONES.sql)
antes de cualquier ejecución manual. No repetir 001/002.

La tasa/política de mora sigue sin definición de negocio (TBD-07) y se señala
en `meta.campos_no_disponibles`. El transporte de correo (TBD-02) tampoco está
configurado; el endpoint de recordatorio no afirma haber enviado nada.

## Errores relevantes

- `401` token ausente o inválido; `403` rol insuficiente.
- `404` crédito, abono, cliente o pedido no encontrado.
- `409` saldo excedido, crédito ya activo, abono ya procesado o estado inválido.
- `422` entrada inválida.
- `503 SERVICIO_CORREO_NO_CONFIGURADO` cuando se solicita un recordatorio.

Desde `backend/`: `node --test tests\\creditos-abonos.*.test.js tests\\credito.model.test.js tests\\abono.model.test.js`.
Las pruebas con MySQL solo se ejecutan si `RUN_DB_INTEGRATION=1` y el usuario
configura una base de pruebas; no se han usado para este cambio.
