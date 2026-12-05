# Tareas — Spec 010: Creditos y abonos

Marcar como implementado en codigo no significa que la operacion haya sido
validada contra MySQL. La base real no se modifico.

## Creditos

- [x] Listar/filtrar creditos y aplicar alcance de vendedor.
- [x] Consultar detalle y abonos relacionados.
- [x] Crear credito con validaciones de cliente, estado y cupo.
- [x] Cambiar estado y anular con motivo en transaccion.
- [x] Consultar creditos propios y proximos a vencer.
- [ ] Resolver politica de intereses/mora y limites pendientes (TBD-07).
- [ ] Aplicar migraciones oficiales y verificar contra MySQL.

## Abonos

- [x] Listar/detallar abonos con alcance de administrador, vendedor y cliente.
- [x] Registrar pagos de bodega y reportes propios de cliente.
- [x] Validar soporte, credito/pedido, saldo restante y pagos duplicados.
- [x] Aprobar/rechazar y anular abonos con motivo donde corresponde.
- [x] Actualizar saldos relacionados dentro de transacciones y bloqueos.
- [x] Generar comprobante PDF de abono en codigo.
- [ ] Aplicar migraciones 004, 006 y 010 antes del despliegue.
- [ ] Ejecutar pruebas de integracion MySQL en base aislada `_test`.

## Notificaciones y entrega

- [ ] Configurar un transporte real de correo (TBD-02). El endpoint de
  recordatorio responde `503 SERVICIO_CORREO_NO_CONFIGURADO`.
- [x] Actualizar documentacion de API y coleccion Postman.
- [x] Documentar secuencia/rollback manual sin ejecutar SQL.
- [ ] Obtener decision sobre la diferencia entre abonos del SRS v1.0 y abonos
  asociados a pedidos de la Spec 010, sin alterar datos historicos.
