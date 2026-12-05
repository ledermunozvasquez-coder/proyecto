# Plan tecnico — Spec 013: Cotizacion de envios y geocodificacion

**Rama:** `013-integracion-envio`
**Fuente:** Spec adicional; el SRS v1.0 disponible deja envios fuera de alcance.
**Estado:** rutas y cliente HTTP implementados; uso real de ORS y persistencia
MySQL no verificados.

## Alcance implementado

- Geocodificar con Nominatim, cache y timeout configurable.
- Cotizar distancia, tiempo y costo mediante OpenRouteService.
- Persistir y listar el historial de cotizaciones y asociar una nueva cotizacion
  al pedido.
- Manejar errores de validacion, timeout y disponibilidad externa sin exponer
  credenciales.

Nominatim puede usarse sin API key. OpenRouteService requiere
`OPENROUTESERVICE_API_KEY`; sin clave el codigo no calcula una ruta y no usa
fallback Haversine ni una integracion simulada.

## Rutas reales

| Metodo | Ruta | Comportamiento |
|---|---|---|
| `GET` | `/api/v1/envio/geocodificar?direccion=` | Geocodificar con Nominatim. |
| `GET` | `/api/v1/envio/cotizar?origen=&destino=` | Consultar Nominatim y calcular ruta con ORS; requiere clave. |
| `POST` | `/api/v1/pedidos/:id/cotizacion` | Calcular y guardar cotizacion asociada al pedido. Ruta adicional respecto a la tabla sugerida por la Spec. |
| `GET` | `/api/v1/envio/cotizaciones?page&limit` | Leer historial; requiere migracion 008 aplicada. |

`PATCH /api/v1/pedidos/:id/envio` pertenece al flujo de Spec 009 y registra
transportadora, guia y valor de flete; no calcula ni persiste el historial de
cotizacion.

## Configuracion

| Variable | Funcion |
|---|---|
| `EXTERNAL_API_BASE_URL` | URL base de Nominatim. |
| `EXTERNAL_API_TIMEOUT_MS` | Timeout de llamadas externas. |
| `EXTERNAL_API_CACHE_TTL_MS` | TTL de cache de geocodificacion/cotizacion. |
| `OPENROUTESERVICE_API_URL` | URL base de ORS. |
| `OPENROUTESERVICE_API_KEY` | Clave requerida para consultar rutas reales; definir solo en `.env` local/secret store. |
| `FLETE_BASE_FIJA` | Componente fijo del calculo del flete. |
| `FLETE_COSTO_POR_KM` | Componente por kilometro. |

No pegar la clave en Postman, documentacion versionada ni respuestas API. Si no
hay clave, documentar la configuracion necesaria y dejar pendiente la prueba
real; no simular el resultado.

## Esquema

La migracion oficial `backend/database/migrations/008_create_cotizaciones_envio.sql`
crea `CotizacionEnvio`, incluyendo una sola columna `id_pedido` y su FK. La
migracion 009 es solo una consulta de validacion y no debe ejecutarse como DDL.
La carpeta `database/migraciones/` es legada y no se usa en la secuencia oficial.

## Verificacion

Hay pruebas unitarias con mocks de red y pruebas de rutas; no equivalen a una
llamada real. No se ha confirmado la clave ORS ni ejecutado el historial contra
MySQL. La prueba real queda pendiente hasta configurar la clave y una base
aislada migrada.
