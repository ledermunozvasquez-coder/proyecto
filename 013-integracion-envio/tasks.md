# Tareas — Spec 013: Cotizacion de envios y geocodificacion

**Estado:** implementacion de codigo parcial; integracion real y persistencia
MySQL pendientes.

## HU-89 — Geocodificar una direccion

- [x] Ruta `GET /envio/geocodificar`.
- [x] Validar entrada, llamar a Nominatim, cachear y controlar timeout/errores.
- [x] Probar el comportamiento con mocks.
- [ ] Verificar una solicitud real contra Nominatim.

## HU-90 — Cotizar un envio

- [x] Ruta `GET /envio/cotizar`.
- [x] Geocodificar origen/destino y consultar OpenRouteService.
- [x] Calcular costo usando parametros configurados y cache.
- [ ] Configurar `OPENROUTESERVICE_API_KEY` en el entorno local y verificar
  respuesta real; la clave no esta en repo ni en Postman.
- [x] Rechazar la falta de configuracion ORS; no hay fallback Haversine.

## HU-91 — Asociar cotizacion a pedido

- [x] Ruta adicional `POST /pedidos/:id/cotizacion`, que calcula y guarda
  cotizacion asociada al pedido.
- [x] Mantener `PATCH /pedidos/:id/envio` como ruta separada de Spec 009 para
  registrar transportadora, guia y flete.
- [x] Alinear la tabla de endpoints/criterios de esta Spec con esas dos rutas.
- [ ] Verificar la asociacion despues de aplicar migracion 008 en MySQL.

## HU-92 — Historial

- [x] Ruta `GET /envio/cotizaciones` y repositorio parametrizado.
- [x] Migracion oficial 008 crea `id_pedido`; migracion 009 es solo validacion.
- [ ] Aplicar migracion 008 manualmente y probar el historial en MySQL.

## HU-93 — Consumo real

- [x] Documentar variables, timeout, cache y manejo de errores.
- [x] Pruebas unitarias con mocks; no se presentan como llamadas reales.
- [ ] Configurar y probar Nominatim/ORS reales con clave ORS.
- [ ] No declarar la integracion completa hasta adjuntar evidencia real.
