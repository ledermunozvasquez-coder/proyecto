-- ============================================================================
-- Migración 005: Agregar pedido_id a Ventas con UNIQUE (Spec 011 HU-103)
-- Proyecto: Almacén El Hueco
-- Estado: Pendiente de aprobación y aplicación sobre base de datos real
-- ============================================================================
-- Precondición: La tabla Pedidos debe existir (ya existe en schema.sql).
--               La columna pedido_id no debe existir previamente en Ventas.
--               Verificar duplicados antes de crear el UNIQUE:
--               SELECT pedido_id, COUNT(*) FROM Ventas GROUP BY pedido_id HAVING COUNT(*) > 1;
--               (Nota: como la columna es nueva, no hay duplicados posibles inicialmente.)
-- ============================================================================

ALTER TABLE Ventas
    ADD COLUMN pedido_id INT NULL COMMENT 'Pedido facturado por esta venta (FK a Pedidos.id)',
    ADD CONSTRAINT fk_venta_pedido
        FOREIGN KEY (pedido_id)
        REFERENCES Pedidos(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    ADD CONSTRAINT uk_venta_pedido UNIQUE (pedido_id);

-- Reversa:
-- ALTER TABLE Ventas DROP INDEX uk_venta_pedido;
-- ALTER TABLE Ventas DROP FOREIGN KEY fk_venta_pedido;
-- ALTER TABLE Ventas DROP COLUMN pedido_id;
