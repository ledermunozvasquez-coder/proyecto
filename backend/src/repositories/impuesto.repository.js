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
    parametros.push(estado === 'activo' || estado === '1' || estado === 1 ? 1 : 0);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, nombre, porcentaje, descripcion, estado
     FROM Impuestos
     ${where}
     ORDER BY nombre, id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Impuestos ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, nombre, porcentaje, descripcion, estado
     FROM Impuestos
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ nombre, porcentaje, descripcion, idUsuarioCreador }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Impuestos (nombre, porcentaje, descripcion)
     VALUES (?, ?, ?)`,
    [nombre, porcentaje, descripcion]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { nombre, porcentaje, descripcion }, connection) {
  await connection.execute(
    `UPDATE Impuestos
     SET nombre = ?, porcentaje = ?, descripcion = ?
     WHERE id = ?`,
    [nombre, porcentaje, descripcion, id]
  );
}

async function cambiarEstado(id, estado, connection) {
  const valor = estado === 'activo' || estado === '1' || estado === 1 ? 1 : 0;
  await connection.execute(
    `UPDATE Impuestos
     SET estado = ?
     WHERE id = ?`,
    [valor, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Impuestos WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  cambiarEstado,
  eliminar,
};
