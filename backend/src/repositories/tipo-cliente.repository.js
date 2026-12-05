const { pool } = require('../config/base-datos');

async function listar({ page, limit, q, estado }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (q) {
    condiciones.push('nombre LIKE ?');
    parametros.push(`%${q}%`);
  }
  if (estado !== undefined) {
    condiciones.push('estado = ?');
    parametros.push(estado === 'activa' || estado === '1' || estado === 1 ? 1 : 0);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, nombre, descripcion, porcentaje, estado
     FROM Tipo_Cliente
     ${where}
     ORDER BY nombre, id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Tipo_Cliente ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, nombre, descripcion, porcentaje, estado
     FROM Tipo_Cliente
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ nombre, descripcion, porcentaje, idUsuarioCreador }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Tipo_Cliente (nombre, descripcion, porcentaje, fecha_creacion, fecha_actualizacion)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [nombre, descripcion, porcentaje]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { nombre, descripcion, porcentaje }, connection) {
  await connection.execute(
    `UPDATE Tipo_Cliente
     SET nombre = ?, descripcion = ?, porcentaje = ?, fecha_actualizacion = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [nombre, descripcion, porcentaje, id]
  );
}

async function cambiarEstado(id, estado, connection) {
  const valor = estado === 'activa' || estado === '1' || estado === 1 ? 1 : 0;
  await connection.execute(
    `UPDATE Tipo_Cliente
     SET estado = ?, fecha_actualizacion = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [valor, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Tipo_Cliente WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  cambiarEstado,
  eliminar,
};
