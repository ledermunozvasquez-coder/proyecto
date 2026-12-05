-- ============================================================
-- Migración 003: Crear tabla HistorialCambios
-- ============================================================
-- Requerida por el servicio de roles para auditoría de cambios
-- (crearRol, actualizarRol, cambiarEstadoRol, eliminarRol,
--  asociarPermisos, retirarPermiso)
-- ============================================================
-- Aplica:
CREATE TABLE IF NOT EXISTS HistorialCambios (
    id INT NOT NULL AUTO_INCREMENT,
    tabla VARCHAR(45) NOT NULL COMMENT 'Nombre de la tabla afectada',
    id_registro INT NOT NULL COMMENT 'Id del registro afectado',
    accion VARCHAR(45) NOT NULL COMMENT 'Tipo de acción (CREAR, ACTUALIZAR, ELIMINAR, etc.)',
    valores_anteriores JSON NULL COMMENT 'Valores antes del cambio',
    valores_nuevos JSON NULL COMMENT 'Valores después del cambio',
    Usuario_id INT NOT NULL COMMENT 'Usuario que realizó el cambio',
    fecha DATETIME NOT NULL COMMENT 'Fecha y hora del cambio',
    PRIMARY KEY (id),
    CONSTRAINT fk_historial_usuario
        FOREIGN KEY (Usuario_id)
        REFERENCES Usuario(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='RF-31: Trazabilidad de operaciones';

-- Reversa:
-- DROP TABLE IF EXISTS HistorialCambios;
