-- ============================================================
-- Migración 001: Agregar metodo_pago a Pedidos
-- ============================================================
-- Aplica:
ALTER TABLE Pedidos
ADD COLUMN metodo_pago VARCHAR(45) NULL COMMENT 'Método de pago del pedido';

-- Reversa:
-- ALTER TABLE Pedidos DROP COLUMN metodo_pago;
