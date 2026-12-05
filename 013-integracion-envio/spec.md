# Feature Specification: Cotización de envíos y geocodificación

**Feature Branch**: `013-integracion-envio`  
**Created**: 2026-12-01  
**Status**: Draft; codigo existente no implica integracion real verificada.
**Proyecto**: Sistema de Gestión de Compras, Inventario y Ventas (Almacén El Hueco (Medellín)) · **SRS encontrado**: v1.0 (envios fuera de alcance) · **Historias**: HU-89 – HU-93
**Input**: "Permite calcular el costo y tiempo de entrega de un pedido enviando la dirección del cliente a una API externa de geocodificación (Nominatim) y una API externa de rutas (OpenRouteService), para que el vendedor conozca el flete estimado antes de registrar el envío. Actores: Administrador, Vendedor, Cliente."

> Spec adicional de API externa. Consume servicios reales (Nominatim para geocodificación y OpenRouteService para distancia/tiempo de ruta). No es una API ficticia ni consumo solo desde frontend.

> Estado de implementacion: ORS requiere `OPENROUTESERVICE_API_KEY`; sin clave no se calcula ruta y no existe fallback Haversine. El repositorio tiene pruebas con mocks, pero no evidencia de llamadas reales ni de MySQL migrado. La referencia a SRS v2.0 citada en versiones anteriores no se puede verificar porque ese archivo no esta disponible.

## Escenarios de usuario y pruebas (User Scenarios & Testing) *(obligatorio)*

### Historia 1 — Geocodificar una dirección (Prioridad: P1) · HU-89

**Como** Vendedor, **quiero** convertir una dirección de entrega en coordenadas geográficas, **para** calcular la ruta de envío.

**Prueba independiente (Independent Test)**: Se prueba de forma aislada invocando `GET /api/v1/envio/geocodificar?direccion=...`, verificando escenarios 1 a 3.

**Escenarios de aceptación (Acceptance Scenarios)**:

1. **Dado** una dirección válida de Medellín, **cuando** solicito geocodificación, **entonces** el sistema devuelve latitud, longitud y la dirección normalizada (200).
2. **Dado** una dirección inexistente o inválida, **cuando** solicito geocodificación, **entonces** el sistema responde que no se encontró la dirección (404 o 422).
3. **Dado** la API externa no responde o responde con error (502/503/504), **cuando** solicito geocodificación, **entonces** el sistema responde un error de servicio externo sin fallar la aplicación (502/503/504).

### Historia 2 — Cotizar envío entre bodega y cliente (Prioridad: P1) · HU-90

**Como** Vendedor, **quiero** obtener la distancia estimada, el tiempo de viaje y el costo de flete entre la bodega y la dirección del cliente, **para** informar al cliente antes de despachar.

**Prueba independiente (Independent Test)**: Se prueba de forma aislada invocando `GET /api/v1/envio/cotizar?origen=...&destino=...`, verificando escenarios 1 a 4.

**Escenarios de aceptación (Acceptance Scenarios)**:

1. **Dado** origen y destino válidos dentro del área de cobertura, **cuando** solicito la cotización, **entonces** el sistema devuelve distancia (km), tiempo estimado (min) y costo de flete calculado (200).
2. **Dado** el destino queda fuera del área de cobertura de la API de rutas, **cuando** solicito la cotización, **entonces** el sistema informa que no se puede calcular la ruta (404 o 422).
3. **Dado** la API de rutas responde 502/503/504, **cuando** solicito la cotización, **entonces** el sistema responde el error del servicio externo sin exponer trazas internas (502/503/504).
4. **Dado** ya se consultó la misma ruta recientemente, **cuando** vuelvo a consultar, **entonces** el sistema responde desde la caché sin llamar nuevamente a la API externa.

### Historia 3 — Registrar cotización en un pedido (Prioridad: P2) · HU-91

**Como** Vendedor, **quiero** asociar el resultado de una cotización de envío a un pedido, **para** que el valor del flete quede registrado al despachar.

**Prueba independiente (Independent Test)**: Se prueba invocando `POST /api/v1/pedidos/:id/cotizacion` para calcular y asociar una cotizacion. El registro posterior de transportadora, guia y flete se hace con `PATCH /api/v1/pedidos/:id/envio` (ruta de Spec 009).

**Escenarios de aceptación (Acceptance Scenarios)**:

1. **Dado** un pedido y direcciones validas, **cuando** uso `POST /api/v1/pedidos/:id/cotizacion`, **entonces** se persiste la cotizacion asociada. Despues, `PATCH /api/v1/pedidos/:id/envio` registra transportadora, guia y flete.
2. **Dado** un pedido sin venta activa o con saldo pendiente, **cuando** intento registrar el envio mediante PATCH, **entonces** el sistema lo impide (409).

### Historia 4 — Historial de cotizaciones (Prioridad: P3) · HU-92

**Como** Administrador, **quiero** ver el historial de cotizaciones de envío realizadas, **para** auditar los costos de flete.

**Prueba independiente (Independent Test)**: Se prueba de forma aislada invocando `GET /api/v1/envio/cotizaciones?page&limit`, verificando escenarios 1 a 2.

**Escenarios de aceptación (Acceptance Scenarios)**:

1. **Dado** cotizaciones previas, **cuando** consulto el historial, **entonces** veo fecha, origen, destino, distancia y costo, paginados (200).
2. **Dado** que no hay cotizaciones, **cuando** consulto el historial, **entonces** veo una lista vacía (200).

### Historia 5 — Consumo en vivo de API externa (Prioridad: P1) · HU-93

**Como** Desarrollador, **quiero** que la integración funcione contra las APIs reales de Nominatim y OpenRouteService, **para** validar que el valor agregado es real y no simulado.

**Prueba independiente (Independent Test)**: Se ejecuta contra las APIs reales con variables de entorno configuradas, verificando escenarios 1 a 2.

**Escenarios de aceptación (Acceptance Scenarios)**:

1. **Dado** variables de entorno `EXTERNAL_API_BASE_URL`, `EXTERNAL_API_TIMEOUT_MS` y `OPENROUTESERVICE_API_KEY`, **cuando** se solicita una cotizacion, **entonces** el servicio usa la configuracion externa real. La clave ORS es obligatoria para calcular rutas.
2. **Dado** una petición real a Nominatim con una dirección de Medellín, **cuando** la API responde, **entonces** el sistema devuelve coordenadas reales (200 en vivo).

## Requerimientos (Requirements) *(obligatorio)*

### Requerimientos funcionales (Functional Requirements)

- **FR-EXT-01**: El sistema DEBE geocodificar direcciones usando la API pública de Nominatim (OpenStreetMap), devolviendo latitud, longitud y dirección normalizada. *(RF-EXT-01 · HU-89)*
- **FR-EXT-02**: El sistema DEBE calcular distancia y tiempo estimado entre dos puntos usando OpenRouteService (perfil driving-car). *(RF-EXT-02 · HU-90)*
- **FR-EXT-03**: El sistema DEBE calcular el costo de flete como base fija + costo por kilómetro, parametrizable por variable de entorno. *(RF-EXT-03 · HU-90)*
- **FR-EXT-04**: El sistema DEBE aplicar un timeout configurable a cada llamada a la API externa y responder 504 si se excede. *(RF-EXT-04 · HU-93)*
- **FR-EXT-05**: El sistema DEBE responder 502/503 cuando la API externa devuelva errores de servidor o no esté disponible. *(RF-EXT-05 · HU-89, HU-90)*
- **FR-EXT-06**: El sistema DEBE cachear las respuestas de geocodificación y cotización por un TTL configurable, evitando llamadas repetidas a la API externa. *(RF-EXT-06 · HU-90)*
- **FR-EXT-07**: El sistema DEBE exponer geocodificacion/cotizacion/historial bajo `/api/v1/envio/*` y la asociacion a pedido bajo `/api/v1/pedidos/:id/cotizacion`, siguiendo `{ ok, data, meta, error }`. *(RF-EXT-07 · HU-89 a HU-92)*
- **FR-EXT-08**: El sistema DEBE validar todas las entradas con express-validator antes de llamar a la API externa (422 para datos inválidos). *(RF-EXT-08 · HU-89 a HU-92)*
- **FR-EXT-09**: El sistema DEBE requerir autenticacion JWT y rol Administrador o Vendedor en endpoints de cotizacion; los endpoints de pedido conservan las reglas de acceso de Spec 009. *(RF-EXT-09 · HU-89 a HU-92)*
- **FR-EXT-10**: El sistema DEBE registrar cada cotización exitosa en una tabla de historial con origen, destino, distancia, tiempo, costo y usuario. *(RF-EXT-10 · HU-90, HU-92)*

### Requerimientos no funcionales aplicables

- La llamada a la API externa se hace desde el backend (nunca solo desde frontend).
- Las claves de API y URLs se configuran mediante variables de entorno (`.env` fuera del repo, `.env.example` documentado).
- No se exponen claves de API ni trazas internas al cliente.
- Consulta SQL parametrizada con `mysql2/promise` para el historial de cotizaciones.

### Entidades clave (Key Entities)

- **CotizacionEnvio**: Registro de cotizacion. Atributos: id_cotizacion, origen, destino, lat_origen, lng_origen, lat_destino, lng_destino, distancia_km, tiempo_min, costo_flete, fecha_consulta, id_usuario, id_pedido opcional.
- **Geocodificacion**: Resultado de geocodificación. Atributos: direccion_entrada, latitud, longitud, direccion_normalizada, proveedor, fecha_consulta.

## Criterios de éxito (Success Criteria) *(obligatorio)*

### Resultados medibles (Measurable Outcomes)

- **SC-EXT-01**: Una geocodificación exitosa devuelve coordenadas válidas en menos de 5 segundos (o error controlado de la API externa).
- **SC-EXT-02**: Una cotización exitosa incluye distancia (km), tiempo (min) y costo de flete (COP).
- **SC-EXT-03**: Las llamadas repetidas a la misma ruta dentro del TTL de caché no vuelven a contactar la API externa.

## Supuestos (Assumptions)

- Se requiere acceso a internet para llamar a Nominatim y OpenRouteService.
- OpenRouteService requiere una API key para calcular rutas. Sin ella, la cotizacion falla de forma explicita; no se usa fallback Haversine.
- Las direcciones de origen y destino se envían como texto libre; la geocodificación las resuelve antes de calcular la ruta.

## Insumos para `/speckit.plan` (no normativo)

**API REST sugerida** (base `/api/v1`, sobre `{ ok, data, meta, error }`):

| Método | Ruta | Propósito | HU |
|---|---|---|---|
| GET | `/api/v1/envio/geocodificar?direccion=` | Geocodificar una dirección (Nominatim) | HU-89 |
| GET | `/api/v1/envio/cotizar?origen=&destino=` | Calcular distancia, tiempo y costo de flete (OpenRouteService) | HU-90 |
| POST | `/api/v1/pedidos/:id/cotizacion` | Calcular y asociar una cotizacion al pedido (ruta de codigo no incluida en la tabla sugerida original) | HU-91 |
| PATCH | `/api/v1/pedidos/:id/envio` | Registrar envio con transportadora, guia y flete despues de verificar el pago | HU-91 / Spec 009 |
| GET | `/api/v1/envio/cotizaciones?page&limit` | Historial de cotizaciones de envío | HU-92 |

**Pantallas (frontend vanilla):**
- Pedidos › Detalle › Cotizar envío — HU-89, HU-90
- Pedidos › Detalle › Registrar envío — HU-91
- Configuración › Historial de envíos — HU-92

**Modelo de datos (lógico):**

*CotizacionEnvio*

| Atributo | Tipo | Restricciones |
|---|---|---|
| id_cotizacion | INT | PK |
| origen | VARCHAR(200) | dirección de origen |
| destino | VARCHAR(200) | dirección de destino |
| lat_origen | DECIMAL(10,7) | latitud de origen |
| lng_origen | DECIMAL(10,7) | longitud de origen |
| lat_destino | DECIMAL(10,7) | latitud de destino |
| lng_destino | DECIMAL(10,7) | longitud de destino |
| distancia_km | DECIMAL(10,2) | distancia en kilómetros |
| tiempo_min | INT | tiempo estimado en minutos |
| costo_flete | DECIMAL(10,2) | costo estimado en COP |
| fecha_consulta | DATETIME | fecha y hora de la consulta |
| id_usuario | INT | FK a Usuario |

**Reglas de negocio:**

- **RN-EXT-01**: El costo de flete = base_fija + (distancia_km × costo_por_km). Valores por defecto: base 5.000 COP, 1.200 COP/km.
- **RN-EXT-02**: La caché de cotizaciones tiene un TTL de 60 minutos por defecto.
- **RN-EXT-03**: El timeout de llamadas a la API externa es de 10 segundos por defecto.

**Validaciones de campos por historia:**

- HU-89: `direccion` (string, 3–200 caracteres, obligatorio)
- HU-90: `origen` y `destino` (string, 3–200 caracteres, obligatorios)
- HU-91: `transportadora` (2–60), `numero_guia` (2–40), `valor_flete` (≥0)

## Trazabilidad

| Historia spec | HU | RF | Excel |
|---|---|---|---|
| 1 | HU-89 | RF-EXT-01, RF-EXT-04, RF-EXT-05, RF-EXT-08, RF-EXT-09 | HU_EXT_01 |
| 2 | HU-90 | RF-EXT-02, RF-EXT-03, RF-EXT-04, RF-EXT-05, RF-EXT-06, RF-EXT-08, RF-EXT-09 | HU_EXT_02 |
| 3 | HU-91 | RF-EXT-07, RF-EXT-08, RF-EXT-09 | HU_EXT_03 |
| 4 | HU-92 | RF-EXT-07, RF-EXT-08, RF-EXT-09, RF-EXT-10 | HU_EXT_04 |
| 5 | HU-93 | RF-EXT-01, RF-EXT-02, RF-EXT-04, RF-EXT-05 | HU_EXT_05 |
