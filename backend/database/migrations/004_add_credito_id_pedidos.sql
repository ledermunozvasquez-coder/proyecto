-- ============================================================================
-- Migración 004: Agregar credito_id a Pedidos (Spec 009 RN-17 / Spec 010)
-- Proyecto: Almacén El Hueco
-- Estado: Pendiente de aprobación y aplicación sobre base de datos real
-- ============================================================================
-- Precondición: La tabla Credito debe existir (ya existe en schema.sql).
--               La columna Credito_id no debe existir previamente en Pedidos.
--               Verificar con: SELECT COLUMN_NAME FROM information_schema.COLUMNS
--               WHERE TABLE_NAME = 'Pedidos' AND COLUMN_NAME = 'credito_id';
-- ============================================================================

ALTER TABLE Pedidos
    ADD COLUMN credito_id INT NULL COMMENT 'Credito utilizado para este pedido (FK a Credito.id)',
    ADD CONSTRAINT fk_pedido_credito
        FOREIGN KEY (credito_id)
        REFERENCES Credito(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE;

-- Reversa:
-- ALTER TABLE Pedidos DROP FOREIGN KEY fk_pedido_credito;
-- ALTER TABLE Pedidos DROP COLUMN credito_id;
