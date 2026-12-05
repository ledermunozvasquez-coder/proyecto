-- ============================================================================
-- Migración 011: Soporte de ciclo de pedidos, stock reservado y ventas
-- Referencias: Spec 009 (HU-67 a HU-78), Spec 011 (HU-95 a HU-103)
-- Estado: Pendiente de aplicación manual
-- ============================================================================
-- Los campos de auditoría/flujo son NULLABLE para preservar registros
-- históricos. Producto.stock_reservado inicia en cero para el stock existente.

ALTER TABLE Producto
    ADD COLUMN stock_reservado INT NOT NULL DEFAULT 0,
    ADD CONSTRAINT chk_producto_stock_reservado CHECK (stock_reservado >= 0);

ALTER TABLE Pedidos
    ADD COLUMN fecha_confirmacion DATETIME NULL,
    ADD COLUMN requiere_envio TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN transportadora VARCHAR(60) NULL,
    ADD COLUMN numero_guia VARCHAR(40) NULL,
    ADD COLUMN valor_flete DECIMAL(10,2) NULL,
    ADD COLUMN motivo_anulacion VARCHAR(200) NULL;

ALTER TABLE Ventas
    ADD COLUMN id_vendedor INT NULL,
    ADD COLUMN motivo_anulacion VARCHAR(200) NULL,
    ADD CONSTRAINT fk_venta_vendedor
        FOREIGN KEY (id_vendedor)
        REFERENCES Usuario(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE;

-- Reversa (solo con autorización y respaldo):
-- ALTER TABLE Ventas DROP FOREIGN KEY fk_venta_vendedor;
-- ALTER TABLE Ventas DROP COLUMN id_vendedor, DROP COLUMN motivo_anulacion;
-- ALTER TABLE Pedidos DROP COLUMN fecha_confirmacion, DROP COLUMN requiere_envio,
--   DROP COLUMN transportadora, DROP COLUMN numero_guia, DROP COLUMN valor_flete,
--   DROP COLUMN motivo_anulacion;
-- ALTER TABLE Producto DROP CHECK chk_producto_stock_reservado;
-- ALTER TABLE Producto DROP COLUMN stock_reservado;
