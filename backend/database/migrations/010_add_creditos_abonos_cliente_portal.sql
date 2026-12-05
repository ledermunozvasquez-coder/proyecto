-- ============================================================================
-- Migración 010: Soporte de créditos, abonos y portal de cliente
-- Referencias: Spec 008, Spec 010 (HU-80, HU-85, HU-87 a HU-92)
-- Estado: Pendiente de aplicación manual
-- ============================================================================
-- Prevalidar Clientes.Usuario_id, las columnas añadidas y restricciones
-- homónimas con VALIDACIONES_PREVIAS_MIGRACIONES.sql.
-- Todas las columnas que relacionan registros históricos son NULLABLE.

INSERT IGNORE INTO ROL (nombre, fecha_creacion)
VALUES ('Cliente', CURRENT_DATE);

ALTER TABLE Clientes
    ADD COLUMN Usuario_id INT NULL COMMENT 'Cuenta opcional del portal del cliente',
    ADD COLUMN id_vendedor_asignado INT NULL COMMENT 'Vendedor responsable del cliente',
    ADD CONSTRAINT uk_cliente_usuario UNIQUE (Usuario_id),
    ADD CONSTRAINT fk_cliente_usuario
        FOREIGN KEY (Usuario_id)
        REFERENCES Usuario(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,
    ADD CONSTRAINT fk_cliente_vendedor
        FOREIGN KEY (id_vendedor_asignado)
        REFERENCES Usuario(id)
        ON DELETE SET NULL
        ON UPDATE CASCADE;

ALTER TABLE Credito
    ADD COLUMN codigo VARCHAR(15) NULL,
    ADD COLUMN dia_pago TINYINT NULL,
    ADD COLUMN fecha_inicio DATE NULL,
    ADD COLUMN condiciones VARCHAR(500) NULL,
    ADD COLUMN motivo_anulacion VARCHAR(200) NULL,
    ADD COLUMN id_otorgado_por INT NULL,
    ADD UNIQUE KEY uk_credito_codigo (codigo),
    ADD CONSTRAINT fk_credito_otorgado_por
        FOREIGN KEY (id_otorgado_por)
        REFERENCES Usuario(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE;

ALTER TABLE Abonos
    MODIFY COLUMN Credito_id INT NULL,
    ADD COLUMN codigo VARCHAR(20) NULL,
    ADD COLUMN soporte_url VARCHAR(255) NULL,
    ADD COLUMN estado ENUM('pendiente', 'pagado', 'anulado') NULL DEFAULT 'pagado',
    ADD COLUMN registrado_por ENUM('bodega', 'cliente') NULL,
    ADD COLUMN nota_credito VARCHAR(100) NULL,
    ADD COLUMN motivo_anulacion VARCHAR(200) NULL,
    ADD UNIQUE KEY uk_abono_codigo (codigo);

-- Reversa (solo con autorización y respaldo):
-- ALTER TABLE Abonos DROP INDEX uk_abono_codigo;
-- ALTER TABLE Abonos DROP COLUMN codigo, DROP COLUMN soporte_url,
--   DROP COLUMN estado, DROP COLUMN registrado_por,
--   DROP COLUMN nota_credito, DROP COLUMN motivo_anulacion;
-- ALTER TABLE Abonos MODIFY COLUMN Credito_id INT NOT NULL;
-- ALTER TABLE Credito DROP FOREIGN KEY fk_credito_otorgado_por;
-- ALTER TABLE Credito DROP INDEX uk_credito_codigo;
-- ALTER TABLE Credito DROP COLUMN codigo, DROP COLUMN dia_pago,
--   DROP COLUMN fecha_inicio, DROP COLUMN condiciones,
--   DROP COLUMN motivo_anulacion, DROP COLUMN id_otorgado_por;
-- ALTER TABLE Clientes DROP FOREIGN KEY fk_cliente_usuario;
-- ALTER TABLE Clientes DROP FOREIGN KEY fk_cliente_vendedor;
-- ALTER TABLE Clientes DROP INDEX uk_cliente_usuario;
-- ALTER TABLE Clientes DROP COLUMN Usuario_id, DROP COLUMN id_vendedor_asignado;
-- DELETE FROM ROL
-- WHERE nombre = 'Cliente'
--   AND NOT EXISTS (SELECT 1 FROM Usuario WHERE ROL_id = ROL.id);
