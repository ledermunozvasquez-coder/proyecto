-- ============================================================================
-- VALIDACIONES PREVIAS A LAS MIGRACIONES (Solo lectura)
-- Proyecto: Almacén El Hueco
-- Ejecutar contra la base de datos real ANTES de aplicar cualquier migración.
-- No modifica datos ni estructura.
-- ============================================================================

-- 1. Verificar que las tablas base existen
SELECT
    'Pedidos' AS tabla,
    COUNT(*) AS existe
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
UNION ALL
SELECT 'Ventas', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Ventas'
UNION ALL
SELECT 'Abonos', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Abonos'
UNION ALL
SELECT 'Credito', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Credito'
UNION ALL
SELECT 'Usuario', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Usuario'
UNION ALL
SELECT 'CotizacionEnvio', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'CotizacionEnvio'
UNION ALL
SELECT 'HistorialCambios', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'HistorialCambios'
UNION ALL
SELECT 'Producto', COUNT(*)
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Producto'
;

-- 2. Verificar que las columnas NUEVAS no existan ya (evitar conflictos)
SELECT
    'Pedidos.credito_id' AS columna,
    COUNT(*) AS existe
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'credito_id'
UNION ALL
SELECT 'Ventas.pedido_id', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Ventas'
  AND COLUMN_NAME = 'pedido_id'
UNION ALL
SELECT 'Abonos.pedido_id', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Abonos'
  AND COLUMN_NAME = 'pedido_id'
UNION ALL
SELECT 'CotizacionEnvio.id_pedido', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'CotizacionEnvio'
  AND COLUMN_NAME = 'id_pedido'
UNION ALL
SELECT 'Clientes.Usuario_id', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Clientes'
  AND COLUMN_NAME = 'Usuario_id'
UNION ALL
SELECT 'Clientes.id_vendedor_asignado', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Clientes'
  AND COLUMN_NAME = 'id_vendedor_asignado'
UNION ALL
SELECT 'Credito.codigo', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Credito'
  AND COLUMN_NAME = 'codigo'
UNION ALL
SELECT 'Abonos.estado', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Abonos'
  AND COLUMN_NAME = 'estado'
UNION ALL
SELECT 'Producto.stock_reservado', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Producto'
  AND COLUMN_NAME = 'stock_reservado'
UNION ALL
SELECT 'Pedidos.fecha_confirmacion', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'fecha_confirmacion'
UNION ALL
SELECT 'Pedidos.valor_flete', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'valor_flete'
UNION ALL
SELECT 'Pedidos.motivo_anulacion', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'motivo_anulacion'
UNION ALL
SELECT 'Pedidos.requiere_envio', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'requiere_envio'
UNION ALL
SELECT 'Ventas.id_vendedor', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Ventas'
  AND COLUMN_NAME = 'id_vendedor'
UNION ALL
SELECT 'Ventas.motivo_anulacion', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Ventas'
  AND COLUMN_NAME = 'motivo_anulacion'
;

-- 3. Verificar que las claves foráneas destino existan (Credito.id, Pedidos.id, Usuario.id)
SELECT
    'Credito.id' AS columna_pk,
    COUNT(*) AS existe
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Credito'
  AND COLUMN_NAME = 'id'
  AND COLUMN_KEY = 'PRI'
UNION ALL
SELECT 'Pedidos.id', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Pedidos'
  AND COLUMN_NAME = 'id'
  AND COLUMN_KEY = 'PRI'
UNION ALL
SELECT 'Usuario.id', COUNT(*)
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'Usuario'
  AND COLUMN_NAME = 'id'
  AND COLUMN_KEY = 'PRI'
;

-- 4. Verificar que no existan ya las restricciones FK con los mismos nombres
SELECT
    'fk_pedido_credito' AS restriccion,
    COUNT(*) AS existe
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_pedido_credito'
UNION ALL
SELECT 'fk_venta_pedido', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_venta_pedido'
UNION ALL
SELECT 'uk_venta_pedido', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'uk_venta_pedido'
UNION ALL
SELECT 'fk_abono_pedido', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_abono_pedido'
UNION ALL
SELECT 'fk_cotizacion_pedido', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_cotizacion_pedido'
UNION ALL
SELECT 'fk_cotizacion_usuario', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_cotizacion_usuario'
UNION ALL
SELECT 'fk_historial_usuario', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_historial_usuario'
UNION ALL
SELECT 'fk_cliente_usuario', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_cliente_usuario'
UNION ALL
SELECT 'fk_cliente_vendedor', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_cliente_vendedor'
UNION ALL
SELECT 'fk_credito_otorgado_por', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_credito_otorgado_por'
UNION ALL
SELECT 'fk_venta_vendedor', COUNT(*)
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME = 'fk_venta_vendedor'
;

-- 5. Verificar duplicados en Ventas.pedido_id (si la columna ya existiera por alguna razón)
--    Si la columna no existe, esta consulta fallará (esperado). Ejecutar solo si la columna ya existe.
-- SELECT pedido_id, COUNT(*) AS repeticiones
-- FROM Ventas
-- WHERE pedido_id IS NOT NULL
-- GROUP BY pedido_id
-- HAVING COUNT(*) > 1;

-- 6. Verificar registros existentes que quedarán con NULL en las nuevas columnas
SELECT
    'Pedidos sin credito_id' AS tabla,
    COUNT(*) AS registros_afectados
FROM Pedidos
UNION ALL
SELECT 'Ventas sin pedido_id', COUNT(*)
FROM Ventas
UNION ALL
SELECT 'Abonos sin pedido_id', COUNT(*)
FROM Abonos
;

-- 7. HistorialCambios: si ya existe, verificar que tenga estas columnas
--    y FK antes de omitir la migración 003.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'HistorialCambios'
ORDER BY ORDINAL_POSITION;

SELECT CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'HistorialCambios'
  AND REFERENCED_TABLE_NAME IS NOT NULL;

-- 8. Revisar tipos de las columnas FK añadidas y sus destinos antes de aplicar.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND (
    (TABLE_NAME = 'Pedidos' AND COLUMN_NAME = 'credito_id')
    OR (TABLE_NAME = 'Ventas' AND COLUMN_NAME IN ('pedido_id', 'id_vendedor'))
    OR (TABLE_NAME = 'Abonos' AND COLUMN_NAME IN ('pedido_id', 'Credito_id'))
    OR (TABLE_NAME = 'CotizacionEnvio' AND COLUMN_NAME IN ('id_pedido', 'id_usuario'))
    OR (TABLE_NAME = 'Clientes' AND COLUMN_NAME IN ('Usuario_id', 'id_vendedor_asignado'))
  )
ORDER BY TABLE_NAME, COLUMN_NAME;

-- 9. Duplicados/collisions de nombres de restricciones en las tablas objetivo.
SELECT CONSTRAINT_NAME, TABLE_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE TABLE_SCHEMA = DATABASE()
  AND CONSTRAINT_NAME IN (
    'fk_pedido_credito', 'fk_venta_pedido', 'uk_venta_pedido',
    'fk_abono_pedido', 'fk_cotizacion_pedido', 'fk_cotizacion_usuario',
    'fk_historial_usuario', 'fk_cliente_usuario', 'fk_cliente_vendedor',
    'fk_credito_otorgado_por', 'fk_venta_vendedor', 'uk_cliente_usuario',
    'uk_credito_codigo', 'uk_abono_codigo', 'chk_producto_stock_reservado'
  )
ORDER BY CONSTRAINT_NAME, TABLE_NAME;
