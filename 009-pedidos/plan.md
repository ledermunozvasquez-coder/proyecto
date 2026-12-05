# Plan Técnico — Spec 009: Pedidos

**Rama**: `009-pedidos`
**SRS**: v1.0 disponible; la Spec detalla HU-67 – HU-79
**Constitución**: Principios I–VII aplicables
**Estado**: rutas y logica de pedidos conectadas en codigo; despliegue pendiente
de migraciones oficiales y de pruebas MySQL. No ejecutar SQL desde este plan.

## 1. Alcance

Implementar pedidos y las operaciones relacionadas usando transacciones, las migraciones versionadas de `database/migrations/` y limites explicitos para comportamientos aun no resueltos. La respuesta 501 no se utiliza como sustituto de implementar la logica; si el esquema requerido no se ha aplicado, el despliegue no esta listo. No se altera `schema.sql` ni `seed.sql`.

## 2. Endpoints (13 únicos + 1 tarea programada)

| # | Método | Ruta | HU | Prioridad |
|---|--------|------|----|-----------|
| 1 | POST | `/api/v1/pedidos` | HU-67 | P1 |
| 2 | POST | `/api/v1/clientes/me/pedidos` | HU-68 | P1 |
| 3 | POST | `/api/v1/pedidos/:id/productos` | HU-69 | P1 |
| 4 | DELETE | `/api/v1/pedidos/:id/productos/:idProducto` | HU-70 | P2 |
| 5 | PATCH | `/api/v1/pedidos/:id/estado` | HU-71 | P1 |
| 6 | GET | `/api/v1/pedidos?page&limit&estado&q&desde&hasta&cliente` | HU-72, HU-73 | P1, P2 |
| 7 | GET | `/api/v1/clientes/me/pedidos` | HU-72 | P1 |
| 8 | GET | `/api/v1/pedidos/:id` | HU-74 | P2 |
| 9 | PATCH | `/api/v1/pedidos/:id/anulacion` | HU-75 | P1 |
| 10 | GET | `/api/v1/pedidos/:id/pdf` | HU-76 | P2 |
| 11 | GET | `/api/v1/pedidos/por-vencer?horas=2` | HU-77 | P1 |
| 12 | PATCH | `/api/v1/pedidos/:id/envio` | HU-78 | P2 |
| 13 | GET | `/api/v1/reportes/pedidos?desde&hasta&formato` | HU-79 | P3 |

**Tarea programada (HU-77)**: ejecutar cada 5 minutos para anular pedidos confirmados sin crédito con saldo pendiente cuyo vencimiento de 24h expiró.

## 3. Dependencias de módulos

| Módulo | Contrato necesario | Estado |
|--------|-------------------|--------|
| 005-productos | Catálogo/precios y servicio central de inventario | Reservas/transacciones implementadas en codigo; `stock_reservado` requiere migracion 011 y conciliacion de pedidos historicos |
| 008-clientes | Cliente, tipo y estado | Vinculo portal/asignacion vendedor depende de migracion 010 |
| 003-gestion-acceso | JWT y `req.usuario` | Implementado; relacion cuenta-cliente depende de migracion 010 |

## 4. Cambios de base de datos (`backend/database/CAMBIOS.md`)

Las propuestas de `CAMBIOS.md` se versionan en `database/migrations/`. La
secuencia pendiente para una base con 001/002 aplicadas es 003 (condicional),
004, 005, 006, 008, 010 y 011. La 004 aporta `Pedidos.credito_id`; 006 relaciona
abonos y pedidos; 010 habilita el portal cliente; 011 aporta reservas y datos de
envio/anulacion. No se agregan subtotal/IVA ni saldos de cabecera: el servicio
deriva total, abonos y saldo de las lineas y abonos. No mezclar con la secuencia
legada `database/migraciones/`.

Columnas reutilizadas del SQL original: `id`, `codigo`, `fecha_pedido`, `fecha_vencimiento` (mapeado a vencimiento de pago), `Usuario_id` (mapeado a vendedor), `Clientes_id`, `estado`, `fecha_creacion`, `fecha_actualizacion`, `observaciones`.

## 5. Reglas de negocio (RN-)

- **RN-14**: Al crear el pedido los productos se separan (stock reservado); producto repetido actualiza cantidad; no se separan más unidades que disponibles.
- **RN-15**: Pedido confirmado sin crédito no pagado en 24h se anula automáticamente y productos vuelven al stock.
- **RN-16**: Solo se agregan o quitan productos en pedidos pendientes o en preparación.
- **RN-17**: Pedidos a crédito suman al saldo del crédito del cliente y no tienen vencimiento de 24h.

## 6. TBD pendientes (no inventar valores)

| ID | Qué falta | Impacto |
|----|-----------|---------|
| TBD-02 | Mecanismo de notificaciones al correo | Notificaciones registradas pero no implementadas como envío real |
| FR-026 | Tiempo máximo pedido pagado sin recoger; quién paga el flete | Afecta lógica de envío y anulación automática |

## 7. Transacciones

Una vez aprobados y desplegados los campos/restricciones faltantes, las operaciones que modifican varias tablas deberán ejecutarse en una transacción:
- Crear pedido: Pedidos + Detalle_pedido + Producto.stock_reservado + Movimiento_Inventario
- Agregar producto a pedido: Detalle_pedido + Producto.stock_reservado
- Quitar producto de pedido: Detalle_pedido + Producto.stock_reservado
- Anular pedido: Pedidos + Detalle_pedido + Producto.stock_reservado + Movimiento_Inventario

La logica de estas escrituras esta implementada en codigo con transacciones y
bloqueos. El despliegue permanece bloqueado hasta aplicar y validar las
migraciones requeridas, conciliar reservas historicas y probar contra MySQL.

## 8. Resultado y verificacion

- Los endpoints de la tabla tienen rutas, controladores y logica de servicio en
  codigo; no se consideran verificados hasta ejecutar integracion MySQL.
- Las respuestas calculan total/saldo desde detalles y abonos. Correo (TBD-02),
  politica de flete (FR-026) y anulacion automatica programada siguen pendientes.
- El PDF, alertas y reportes estan implementados en codigo, pero no probados
  contra un esquema migrado.
- La suite MySQL requiere una base aislada con sufijo `_test`; ver
  [`backend/README.md`](../backend/README.md) y
  [`backend/docs/estado-entrega.md`](../backend/docs/estado-entrega.md).
