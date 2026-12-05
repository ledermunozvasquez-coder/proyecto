-- ============================================================================
-- Migración 006: Agregar pedido_id a Abonos (Spec 010 HU-87 / RF-CRE-10)
-- Proyecto: Almacén El Hueco
-- Estado: Pendiente de aprobación y aplicación sobre base de datos real
-- ============================================================================
-- Precondición: La tabla Pedidos debe existir (ya existe en schema.sql).
--               La columna pedido_id no debe existir previamente en Abonos.
--               Los registros históricos de abonos quedarán con pedido_id = NULL
--               hasta que se asigne mediante backfill o decisión de negocio.
-- ============================================================================

ALTER TABLE Abonos
    ADD COLUMN pedido_id INT NULL COMMENT 'Pedido asociado al abono (FK a Pedidos.id)',
    ADD CONSTRAINT fk_abono_pedido
        FOREIGN KEY (pedido_id)
        REFERENCES Pedidos(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE;

-- Reversa:
-- ALTER TABLE Abonos DROP FOREIGN KEY fk_abono_pedido;
-- ALTER TABLE Abonos DROP COLUMN pedido_id;
