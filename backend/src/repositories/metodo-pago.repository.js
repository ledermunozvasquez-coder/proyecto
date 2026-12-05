const { pool } = require('../config/base-datos');

async function listar({ page, limit, q }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (q) {
    condiciones.push('nombre LIKE ?');
    parametros.push(`%${q}%`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, nombre, descripcion
     FROM Metodos_de_pago
     ${where}
     ORDER BY nombre, id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Metodos_de_pago ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, nombre, descripcion
     FROM Metodos_de_pago
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ nombre, descripcion, idUsuarioCreador }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Metodos_de_pago (nombre, descripcion)
     VALUES (?, ?)`,
    [nombre, descripcion]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { nombre, descripcion }, connection) {
  await connection.execute(
    `UPDATE Metodos_de_pago
     SET nombre = ?, descripcion = ?
     WHERE id = ?`,
    [nombre, descripcion, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Metodos_de_pago WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  eliminar,
};
