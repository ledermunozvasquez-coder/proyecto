# Envíos — Spec 013

Las rutas están bajo `/api/v1` y requieren JWT de Administrador o Vendedor.
Las respuestas siguen `{ ok, data, meta, error }`.

## Endpoints

| Método y ruta | Comportamiento |
|---|---|
| `GET /envio/geocodificar?direccion=...` | Geocodifica una dirección con Nominatim. |
| `GET /envio/cotizar?origen=...&destino=...` | Geocodifica ambos puntos, obtiene distancia/duración real de ruta con OpenRouteService y calcula el costo configurado. |
| `GET /envio/cotizaciones?page&limit` | Lista el historial de cotizaciones, incluida su relación opcional con pedido. |
| `POST /pedidos/:id/cotizacion` | Recibe solo direcciones; el servidor calcula coordenadas, ruta y costo antes de guardar la cotización asociada al pedido. No acepta métricas externas provistas por el cliente. |

## Configuración

Definir `OPENROUTESERVICE_API_KEY` como secreto de entorno para habilitar las
rutas. La variable está en `backend/.env.example` vacía; se debe proporcionar
en el entorno de ejecución y nunca guardarla en el repositorio. También pueden
configurarse `OPENROUTESERVICE_API_URL`, `EXTERNAL_API_BASE_URL`,
`EXTERNAL_API_TIMEOUT_MS`, `EXTERNAL_API_CACHE_TTL_MS`, `FLETE_BASE_FIJA` y
`FLETE_COSTO_POR_KM`.

Si falta la clave, el cálculo de ruta devuelve
`503 OPENROUTESERVICE_API_KEY_REQUERIDA`; no genera una distancia o duración
aproximada. Las fallas de proveedor se notifican explícitamente. Nominatim se
consulta de forma serial con al menos un segundo entre solicitudes y se aplica
caché con TTL.

La tabla de historial se crea con `008_create_cotizaciones_envio.sql`. La
migración 009 solo valida `id_pedido`; no debe volver a agregar esa columna.
Aplicar manualmente la secuencia oficial de
[`../database/PLAN_EJECUCION_MIGRACIONES.md`](../database/PLAN_EJECUCION_MIGRACIONES.md)
antes de registrar cotizaciones. Guardar una cotización no marca por sí solo el
pedido como enviado ni agrega el flete a su saldo; la responsabilidad de ese
costo sigue pendiente de definición.

## Pruebas

Desde `backend/`: `node --test tests\\envio.service.test.js
tests\\envio.routes.test.js`. Las pruebas de proveedor usan un servidor HTTP
local simulado; no se hicieron llamadas de prueba a Nominatim/OpenRouteService
ni a la base de datos real.
