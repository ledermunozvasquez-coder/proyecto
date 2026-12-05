# Backend Almacen El Hueco

## Fuente y estado de requisitos

- El unico SRS disponible en el repositorio es [`../v1.0/SRS-Almacen_El_hueco-v1.0.md`](../v1.0/SRS-Almacen_El_hueco-v1.0.md).
- Las Specs 009-013 contienen requisitos operativos y extensiones; varias citan un SRS v2.0 que no esta disponible. La Spec 013 de envios es adicional y no forma parte del alcance de envios del SRS v1.0.
- Consulte [`docs/estado-entrega.md`](docs/estado-entrega.md) para el estado actual, bloqueos y matriz de endpoints. La rubrica oficial SENA no esta en el repositorio.

## Ejecucion local

Requiere Node.js 20 o posterior y MySQL compatible con el esquema del proyecto.

1. Instale dependencias con `npm install`.
2. Copie `.env.example` a `.env` y configure MySQL y `JWT_SECRET`.
3. Inicie la API con `npm run dev`; su prefijo es `/api/v1`.
4. Importe `Almacen_El_Hueco_API.postman_collection.json` en Postman. Las solicitudes usan `baseUrl` y `token` como variables; la coleccion no incluye credenciales.

No ejecute `schema.sql` sobre una base existente: contiene operaciones destructivas. Las migraciones se aplican manualmente y requieren respaldo, validaciones previas y aprobacion del responsable de la base.

## Migraciones manuales

Las migraciones `001` y `002` de `database/migrations/` ya se aplicaron; no las ejecute otra vez. Para bases con esas migraciones, la secuencia pendiente es:

1. `003_create_historialcambios.sql` — solo si `HistorialCambios` no existe; si existe, validar columnas y FK antes de decidir.
2. `004_add_credito_id_pedidos.sql`
3. `005_add_pedido_id_ventas.sql`
4. `006_add_pedido_id_abonos.sql`
5. `008_create_cotizaciones_envio.sql`
6. `010_add_creditos_abonos_cliente_portal.sql`
7. `011_add_pedido_venta_workflow.sql`

`009_add_id_pedido_cotizaciones_envio.sql` es una validacion de solo lectura; no agrega DDL ni se aplica como migracion. La migracion 008 ya crea `CotizacionEnvio.id_pedido` y su FK. No mezcle estos archivos con `database/migraciones/`, que es una secuencia legada distinta.

Antes de ejecutar DDL, revise [`database/PLAN_EJECUCION_MIGRACIONES.md`](database/PLAN_EJECUCION_MIGRACIONES.md), [`database/VALIDACIONES_PREVIAS_MIGRACIONES.sql`](database/VALIDACIONES_PREVIAS_MIGRACIONES.sql), [`database/ROLLBACK_MIGRACIONES.md`](database/ROLLBACK_MIGRACIONES.md) y [`database/CAMBIOS.md`](database/CAMBIOS.md). Este cierre no ejecuto SQL ni modifico una base de datos.

## Pruebas

- `npm test`: pruebas unitarias y de rutas; las pruebas MySQL se omiten por defecto.
- La suite MySQL requiere una base aislada cuyo nombre termine en `_test`, `NODE_ENV=test`, `RUN_DB_INTEGRATION=1` y `ALLOW_DB_INTEGRATION=YES`. La barrera rechaza otros nombres de base antes de ejecutar consultas.

Ejemplo en PowerShell (configure tambien host/usuario/clave para la base aislada):

```powershell
$env:NODE_ENV = 'test'
$env:DB_NAME = 'almacen_test'
$env:RUN_DB_INTEGRATION = '1'
$env:ALLOW_DB_INTEGRATION = 'YES'
npm run test:integration
```

No habilite estas variables contra produccion ni contra la base `almacen`. La integracion MySQL no se ha ejecutado y sigue pendiente de una base de pruebas con las migraciones aprobadas.

## Envio y variables externas

Nominatim se configura mediante `EXTERNAL_API_BASE_URL`. Para cotizar distancia y duracion reales, configure `OPENROUTESERVICE_API_KEY` localmente en `.env`; la clave es requerida por el codigo y nunca debe guardarse en el repositorio ni en Postman. Sin ella, la cotizacion no se puede validar. No hay fallback Haversine simulado.
