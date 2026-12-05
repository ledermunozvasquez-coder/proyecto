const { pool } = require('../config/base-datos');

async function listar({ page, limit, id_inventario, id_usuario, tipo_movimiento, q }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (id_inventario) {
    condiciones.push('Inventario_id = ?');
    parametros.push(id_inventario);
  }
  if (id_usuario) {
    condiciones.push('Usuario_id = ?');
    parametros.push(id_usuario);
  }
  if (tipo_movimiento) {
    condiciones.push('tipo_movimiento = ?');
    parametros.push(tipo_movimiento);
  }
  if (q) {
    condiciones.push('motivo LIKE ?');
    parametros.push(`%${q}%`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, tipo_movimiento, cantidad, motivo, fecha,
            Inventario_id, Usuario_id
     FROM Movimiento_Inventario
     ${where}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Movimiento_Inventario ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, tipo_movimiento, cantidad, motivo, fecha,
            Inventario_id, Usuario_id
     FROM Movimiento_Inventario
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ tipo_movimiento, cantidad, motivo, id_inventario, id_usuario }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Movimiento_Inventario (tipo_movimiento, cantidad, motivo, fecha, Inventario_id, Usuario_id)
     VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, ?)`,
    [tipo_movimiento, cantidad, motivo, id_inventario, id_usuario]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { motivo }, connection) {
  await connection.execute(
    `UPDATE Movimiento_Inventario
     SET motivo = ?
     WHERE id = ?`,
    [motivo, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Movimiento_Inventario WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  eliminar,
};
