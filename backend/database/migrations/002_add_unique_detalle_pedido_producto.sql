-- ============================================================
-- Migración 002: Índice UNIQUE en Detalle_pedido(Pedidos_id, Producto_id)
-- ============================================================
-- Aplica (solo si no hay duplicados, ver comprobación previa):
ALTER TABLE Detalle_pedido
ADD CONSTRAINT uk_detalle_pedido_producto UNIQUE (Pedidos_id, Producto_id);

-- Reversa:
-- ALTER TABLE Detalle_pedido DROP INDEX uk_detalle_pedido_producto;
