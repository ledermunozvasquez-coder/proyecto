# Tareas — Spec 011: Ventas

Las tareas con [x] reflejan logica presente en codigo, no una prueba contra
MySQL. La base real no se modifico.

## Consultas y reportes

- [x] Listado, filtros y detalle con lineas fisicas.
- [x] Reportes PDF/XLSX de campos almacenados y limite de tamano.
- [x] Validaciones, JWT, roles y permiso de reporte.
- [ ] Verificar consultas contra MySQL con las migraciones aplicadas.

## Escrituras

- [x] Crear venta directa, detalle, inventario y movimientos en transaccion.
- [ ] Calcular margenes/tarifas e IVA segun la decision de negocio; la creacion
  actual usa `precio_venta`.
- [x] Anular venta con motivo y restaurar inventario transaccionalmente.
- [x] Facturar pedido una sola vez, enlazar pedido/venta y consumir reservas.
- [ ] Aplicar migraciones 005, 006 y 011 (ademas de prerrequisitos) y validar
  contra MySQL.
- [ ] Implementar confirmacion de venta (`PATCH /ventas/:id/confirmacion`).
- [ ] Definir e implementar edicion de lineas (`POST/DELETE
  /ventas/:id/productos`) en un flujo de borrador aprobado.
- [ ] Resolver TBD-03/TBD-04 y emitir comprobante fiscal real. El endpoint
  actual devuelve 501; el reporte interno no es factura.

## Entrega

- [x] Documentar limites y rutas en `backend/docs/ventas.md`.
- [x] Actualizar coleccion Postman con rutas y payloads actuales.
- [ ] Ejecutar pruebas de integracion MySQL en base aislada `_test`.
- [ ] Adjuntar decision de negocio/fiscal y evidencia de integracion.
