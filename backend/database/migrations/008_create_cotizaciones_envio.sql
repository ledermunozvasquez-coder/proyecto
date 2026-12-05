-- ============================================================================
-- Migración 008: Crear tabla CotizacionEnvio (Spec 013 - API externa)
-- Proyecto: Almacén El Hueco
-- Estado: Pendiente de aprobación y aplicación sobre base de datos real
-- ============================================================================
-- Precondición: La tabla Usuario debe existir (ya existe en schema.sql).
--               La tabla CotizacionEnvio no debe existir previamente.
-- ============================================================================

CREATE TABLE IF NOT EXISTS CotizacionEnvio (
    id_cotizacion INT NOT NULL AUTO_INCREMENT,
    origen VARCHAR(200) NOT NULL,
    destino VARCHAR(200) NOT NULL,
    lat_origen DECIMAL(10,7) NOT NULL,
    lng_origen DECIMAL(10,7) NOT NULL,
    lat_destino DECIMAL(10,7) NOT NULL,
    lng_destino DECIMAL(10,7) NOT NULL,
    distancia_km DECIMAL(10,2) NOT NULL,
    tiempo_min INT NOT NULL,
    costo_flete DECIMAL(10,2) NOT NULL,
    fecha_consulta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_usuario INT NOT NULL,
    id_pedido INT NULL COMMENT 'Pedido asociado a la cotización de envío (FK a Pedidos.id)',
    PRIMARY KEY (id_cotizacion),
    CONSTRAINT fk_cotizacion_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES Usuario(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_cotizacion_pedido
        FOREIGN KEY (id_pedido)
        REFERENCES Pedidos(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB COMMENT='Spec 013: Historial de cotizaciones de envío (Nominatim + OpenRouteService)';

-- Reversa:
-- ALTER TABLE CotizacionEnvio DROP FOREIGN KEY fk_cotizacion_pedido;
-- ALTER TABLE CotizacionEnvio DROP FOREIGN KEY fk_cotizacion_usuario;
-- DROP TABLE IF EXISTS CotizacionEnvio;
