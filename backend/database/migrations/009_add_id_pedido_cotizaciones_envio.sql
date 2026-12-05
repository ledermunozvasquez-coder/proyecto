-- ============================================================================
-- Migración 009: Agregar id_pedido a CotizacionEnvio (Spec 013 HU-91)
-- Proyecto: Almacén El Hueco
-- Estado: Pendiente de aprobación y aplicación sobre base de datos real
-- ============================================================================
-- Estado: No ejecuta ALTER TABLE.
-- Motivo: La migración 008 ya crea id_pedido y fk_cotizacion_pedido.
-- Ejecutar 009 solo valida que la relación quedó creada.

SELECT
    COUNT(*) AS relaciones_id_pedido_cotizacion
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'CotizacionEnvio'
  AND COLUMN_NAME = 'id_pedido';
