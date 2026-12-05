const { pool } = require('../config/base-datos');

async function crearCotizacion({ origen, destino, latOrigen, lngOrigen, latDestino, lngDestino,
  distanciaKm, tiempoMin, costoFlete, idUsuario, idPedido = null }, connection = pool) {
  const [resultado] = await connection.execute(
    `INSERT INTO CotizacionEnvio
      (origen, destino, lat_origen, lng_origen, lat_destino, lng_destino,
       distancia_km, tiempo_min, costo_flete, fecha_consulta, id_usuario, id_pedido)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
    [origen, destino, latOrigen, lngOrigen, latDestino, lngDestino,
     distanciaKm, tiempoMin, costoFlete, idUsuario, idPedido]
  );
  return { id_cotizacion: resultado.insertId };
}

async function listarCotizaciones({ page, limit, idUsuario }, connection = pool) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
  const offset = (pageNum - 1) * limitNum;
  const where = idUsuario ? 'WHERE id_usuario = ?' : '';
  const parametros = idUsuario ? [Number(idUsuario)] : [];

  const [filas] = await connection.execute(
    `SELECT id_cotizacion, origen, destino, lat_origen, lng_origen, lat_destino,
            lng_destino, distancia_km, tiempo_min, costo_flete, fecha_consulta, id_usuario,
            id_pedido
     FROM CotizacionEnvio
     ${where}
     ORDER BY fecha_consulta DESC, id_cotizacion DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limitNum, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM CotizacionEnvio ${where}`,
    parametros
  );

  return {
    data: filas,
    meta: { page: pageNum, limit: limitNum, total: Number(conteo[0].total) },
  };
}

module.exports = {
  crearCotizacion,
  listarCotizaciones,
};
