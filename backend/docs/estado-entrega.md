# Estado de entrega del backend

## Dictamen

**No se declara terminado.** El codigo contiene avances funcionales, pero quedan bloqueos verificables:

- No se ha ejecutado ninguna prueba de integracion MySQL ni se ha confirmado el esquema real.
- Las migraciones pendientes no han sido aplicadas; las escrituras dependientes de ellas no estan listas para despliegue.
- La clave `OPENROUTESERVICE_API_KEY` no esta configurada en el entorno de este proyecto y no se ha probado una llamada real de cotizacion.
- Cuatro operaciones de Ventas responden `501` o siguen condicionadas a decisiones fiscales/de negocio.
- La rubrica oficial SENA no se encontro y por tanto no se puede puntuar.
- Las Specs 009-013 citan un SRS v2.0 que no esta disponible. La unica fuente normativa SRS encontrada es v1.0. La integracion de envios de Spec 013 debe reportarse separada: envios estan fuera del alcance declarado por el SRS v1.0.

El inventario total contiene **159 rutas registradas**. La coleccion Postman unificada se sincronizo a esas 159 rutas: se retiraron ocho solicitudes que no correspondian a rutas reales y se agregaron las cinco rutas que faltaban. Tener una ruta registrada no significa que el requerimiento este completo o que se haya validado contra MySQL.

## Fuentes y limites de evaluacion

- SRS disponible: [`../../v1.0/SRS-Almacen_El_hueco-v1.0.md`](../../v1.0/SRS-Almacen_El_hueco-v1.0.md).
- La rubrica SENA no esta en el repositorio; su cumplimiento permanece **no evaluable** hasta recibir la version oficial.
- La matriz historica de Specs 001-008 esta en [`auditoria-bloqueos-esquema.md`](auditoria-bloqueos-esquema.md). Sus porcentajes/contadores anteriores no se usan como resultado de este cierre; se deben interpretar como diagnostico previo, no como certificacion actual.
- El README raiz describe el flujo de spec-kit, no el arranque del backend. La guia de ejecucion actual es [`../README.md`](../README.md).

## Endpoints de Specs 009-013

Los estados de esta matriz separan logica presente en codigo, dependencia de migraciones y evidencia de integracion. “Implementado en codigo” no equivale a probado en una base migrada.

### Spec 009 — Pedidos

| Metodo y ruta | Estado actual |
|---|---|
| `GET /pedidos` | Implementado; incluye filtros, paginacion y alcance por rol. MySQL pendiente. |
| `GET /pedidos/:id` | Implementado; detalle sujeto a alcance del usuario. MySQL pendiente. |
| `POST /pedidos` | Implementado transaccionalmente; depende de `004` y `011`, y de conciliar reservas historicas antes del despliegue. |
| `POST /clientes/me/pedidos` | Implementado; requiere el enlace cliente-cuenta de `010`. Notificacion de correo no implementada (TBD-02). |
| `GET /clientes/me/pedidos` | Implementado; requiere el enlace cliente-cuenta de `010`. |
| `POST /pedidos/:id/productos` | Implementado con validacion/transaccion; requiere reservas de `011`. |
| `DELETE /pedidos/:id/productos/:idProducto` | Implementado con liberacion transaccional; requiere reservas de `011`. |
| `PATCH /pedidos/:id/estado` | Implementado. La anulacion automatica programada de pedidos vencidos no esta implementada; existe consulta de alertas. |
| `PATCH /pedidos/:id/anulacion` | Implementado transaccionalmente con motivo; requiere las columnas de `011`. |
| `GET /pedidos/:id/pdf` | Implementado en codigo; no validado con MySQL migrado. |
| `GET /pedidos/por-vencer` | Implementado como consulta; no reemplaza el proceso programado de anulacion automatica. |
| `PATCH /pedidos/:id/envio` | Implementado para registrar transportadora, guia y flete; requiere `011`. La politica de cobro de flete sigue pendiente. |
| `GET /reportes/pedidos` | Implementado en codigo; el alcance de metricas completas depende de datos y migraciones. |

### Spec 010 — Creditos y abonos

| Metodo y ruta | Estado actual |
|---|---|
| `GET /creditos` | Implementado; alcance vendedor filtrado por asignacion. Depende de `010` para asignacion. |
| `POST /creditos` | Implementado transaccionalmente; depende de `010` y de resolver TBD-07. |
| `GET /creditos/:id` | Implementado; saldo/relaciones sujetos al esquema migrado. |
| `GET /clientes/me/creditos` | Implementado; depende de `Clientes.Usuario_id` de `010`. |
| `PATCH /creditos/:id/estado` | Implementado; valida que no se finalice con saldo pendiente. |
| `PATCH /creditos/:id/anulacion` | Implementado con motivo; depende de `010`. |
| `GET /creditos/por-vencer` | Implementado como consulta; depende de calendario contractual de `010`. |
| `POST /creditos/:id/recordatorio` | Parcial/bloqueado: responde `503 SERVICIO_CORREO_NO_CONFIGURADO`; no se simula envio. |
| `POST /pedidos/:id/abonos` | Implementado transaccionalmente; valida saldo, metodo y soporte; depende de `006` y `010`. |
| `POST /clientes/me/pedidos/:id/abonos` | Implementado como reporte de abono pendiente; depende del enlace de cliente en `010`. |
| `GET /abonos` | Implementado con filtros y alcance por rol; requiere `010` para estado. |
| `GET /clientes/me/abonos` | Implementado; depende del enlace cliente-cuenta. |
| `GET /abonos/:id` | Implementado; detalle con relaciones del esquema migrado. |
| `PATCH /abonos/:id/verificacion` | Implementado transaccionalmente; aprobacion/rechazo con control de saldo. |
| `PATCH /abonos/:id/anulacion` | Implementado transaccionalmente con motivo y ajuste de saldos. |
| `GET /abonos/:id/pdf` | Implementado en codigo; MySQL pendiente. |

### Spec 011 — Ventas

| Metodo y ruta | Estado actual |
|---|---|
| `POST /ventas` | Parcial: venta directa, detalle e inventario se escriben en transaccion; usa `precio_venta` y no calcula los margenes/IVA requeridos por la spec/SRS. Depende de `011`. |
| `GET /ventas` | Implementado para datos fisicos y filtros; MySQL pendiente. |
| `PATCH /ventas/:id/confirmacion` | Pendiente: devuelve `501`; falta flujo de borrador/confirmacion acordado. |
| `GET /ventas/:id/comprobante.pdf` | Pendiente: devuelve `501` por decisiones fiscales TBD-03/TBD-04 y campos ausentes. |
| `POST /ventas/:id/productos` | Pendiente: devuelve `501`; el flujo de edicion previo a confirmacion no esta definido/completo. |
| `DELETE /ventas/:id/productos/:idProducto` | Pendiente: devuelve `501`; el flujo de edicion previo a confirmacion no esta definido/completo. |
| `PATCH /ventas/:id/anulacion` | Implementado transaccionalmente con restauracion de existencias; requiere `011` y esquema aplicado. |
| `GET /ventas/:id` | Implementado para cabecera y lineas; MySQL pendiente. |
| `POST /pedidos/:id/venta` | Implementado con bloqueo y prevencion de doble facturacion; depende de `005`, `006`, `011` y MySQL migrado. |
| `GET /reportes/ventas` | Implementado para campos fisicos; campos ausentes responden `501`, y los PDF no son comprobantes fiscales. |

### Spec 012 — Desempeno

| Metodo y ruta | Estado actual |
|---|---|
| `GET /indicadores/ventas-comparativo` | Parcial: agregaciones disponibles; filtro por vendedor responde `501` en codigo y no se habilita solo con la migracion 011. |
| `GET /indicadores/pareto-productos` | Parcial: ventas/PDF disponibles; rotacion historica no calculable y filtro vendedor responde `501` aun despues de la migracion 011. |
| `GET /indicadores/ventas-categoria` | Implementado para datos fisicos; MySQL pendiente. |
| `GET /indicadores/compras-ganancias` | Parcial: totales/stock actual disponibles; ganancia bruta historica y exclusion de compras anuladas no calculables con el esquema actual. |

### Spec 013 — Envio (extension fuera de SRS v1.0)

| Metodo y ruta | Estado actual |
|---|---|
| `GET /envio/geocodificar` | Implementado con Nominatim, cache y timeout; no se ha verificado contra la API real. |
| `GET /envio/cotizar` | Implementado con OpenRouteService; requiere `OPENROUTESERVICE_API_KEY`. Sin clave no se calcula ruta; no hay fallback simulado. No validado en vivo. |
| `GET /envio/cotizaciones` | Implementado; requiere la tabla de migracion `008`. MySQL pendiente. |
| `PATCH /pedidos/:id/envio` | Ruta de Spec 009 para registrar transportadora/guia/flete; no es la ruta que calcula y guarda el historial de cotizacion. |
| `POST /pedidos/:id/cotizacion` | Ruta adicional en codigo: cotiza y asocia al pedido; requiere clave ORS y tabla `CotizacionEnvio`. La tabla de rutas sugeridas en Spec 013 no la enumera. |

La Spec 013 y su plan/tareas contenian afirmaciones incompatibles con el codigo: clave ORS opcional, fallback Haversine, pruebas reales completas y migracion 007 de una carpeta legada. El codigo exige clave, no usa fallback y la migracion oficial es `008_create_cotizaciones_envio.sql`. La documentacion se sincroniza con esos hechos, sin afirmar integracion real comprobada.

## SRS v1.0, otras Specs y rubrica

- Specs 001-008: consultar las secciones correspondientes de [`auditoria-bloqueos-esquema.md`](auditoria-bloqueos-esquema.md); ahi se describen rutas disponibles, brechas del esquema, datos personales, autenticacion, inventario, compras y clientes. Sus antiguos porcentajes de disponibilidad estan retirados por no representar acceptance tests actuales.
- SRS v1.0 y Specs 009-012: la comparacion esta separada arriba para pedidos, cartera, ventas e indicadores. No se infiere que una referencia de las Specs a SRS v2.0 sea requisito del SRS v1.0.
- Rúbrica SENA: **no evaluable**, archivo oficial no encontrado. Solicitarla antes de cerrar puntaje o evidencias.
- Pendientes transversales: correo (TBD-02), reglas de credito/mora (TBD-07), fiscalidad y comprobante (TBD-03/TBD-04), flete, anulacion programada de pedidos, evidencias de ejecucion real, y conciliacion de stock reservado.

## Secuencia manual de migraciones

Para una base donde `001` y `002` ya fueron aplicadas, la secuencia DDL propuesta es:

1. `003_create_historialcambios.sql` solo si la tabla no existe. Si ya existe, comparar todas sus columnas/tipos/FK; no asumir que `CREATE TABLE IF NOT EXISTS` la repara. Si existe parcialmente, detener y preparar una reparacion aprobada.
2. `004_add_credito_id_pedidos.sql`
3. `005_add_pedido_id_ventas.sql`
4. `006_add_pedido_id_abonos.sql`
5. `008_create_cotizaciones_envio.sql`
6. `010_add_creditos_abonos_cliente_portal.sql`
7. `011_add_pedido_venta_workflow.sql`

`009_add_id_pedido_cotizaciones_envio.sql` es solo una consulta de validacion; no se ejecuta como migracion DDL. La migracion 008 crea `id_pedido` y su FK una sola vez. No ejecutar `001`/`002`, no mezclar con `database/migraciones/`, no ejecutar SQL ni `schema.sql` destructivo sobre una base existente. Detalles y rollback propuesto en [`../database/PLAN_EJECUCION_MIGRACIONES.md`](../database/PLAN_EJECUCION_MIGRACIONES.md), [`../database/ROLLBACK_MIGRACIONES.md`](../database/ROLLBACK_MIGRACIONES.md) y [`../database/VALIDACIONES_PREVIAS_MIGRACIONES.sql`](../database/VALIDACIONES_PREVIAS_MIGRACIONES.sql).

## Pruebas de integracion MySQL

Se agrego `npm run test:integration` y una prueba de esquema para las migraciones 003-011. Las pruebas MySQL requieren `NODE_ENV=test`, `DB_NAME` con sufijo `_test`, `RUN_DB_INTEGRATION=1` y confirmacion explicita `ALLOW_DB_INTEGRATION=YES`. La suite rechaza otros nombres de base antes de consultar; no se ejecuto durante este cierre.

Pendiente antes de aceptar la entrega: crear/configurar una base desechable de pruebas, aplicar ahi las migraciones aprobadas, correr `npm run test:integration`, corregir cualquier fallo y guardar el resultado/evidencia. La existencia de la suite no equivale a integracion aprobada.

## Preparacion del repositorio

- Coleccion unificada sincronizada con 159 rutas registradas; colecciones modulares de Pedidos, Creditos-Abonos, Ventas y Envio actualizadas para contratos faltantes y estados de configuracion.
- `.env.example` documenta variables externas y la barrera de integracion; las claves no se agregaron.
- README de backend creado con arranque, migraciones y pruebas.
- No se hizo commit, push, tag, stage ni operacion destructiva.

## Criterios de cierre

**Cumplido en esta preparacion:** inventario de rutas contra Postman; ajuste de colecciones; documentacion de la secuencia manual; prueba de esquema de migraciones preparada; proteccion de pruebas MySQL; variables externas documentadas; cambios persistidos en el worktree.

**Pendiente:** rubrica oficial, ejecucion MySQL en base aislada, verificacion real de migraciones y operaciones, prueba real de Nominatim/ORS con clave, resolver 501/decisiones de Ventas, tareas automaticas y completar las brechas de SRS identificadas en Specs 001-008. Por estos bloqueos, no hay declaracion de entrega final.
