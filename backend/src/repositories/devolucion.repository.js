const { pool } = require('../config/base-datos');

async function listar({ page, limit, id_venta, id_cliente, q, estado }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (id_venta) {
    condiciones.push('Ventas_id = ?');
    parametros.push(id_venta);
  }
  if (id_cliente) {
    condiciones.push('Clientes_id = ?');
    parametros.push(id_cliente);
  }
  if (q) {
    condiciones.push('motivo LIKE ?');
    parametros.push(`%${q}%`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, fecha, motivo, Ventas_id, Clientes_id
     FROM Devoluciones
     ${where}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Devoluciones ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, fecha, motivo, Ventas_id, Clientes_id
     FROM Devoluciones
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ fecha, motivo, id_venta, id_cliente, id_usuario }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Devoluciones (fecha, motivo, Ventas_id, Clientes_id)
     VALUES (?, ?, ?, ?)`,
    [fecha, motivo, id_venta, id_cliente]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { motivo }, connection) {
  await connection.execute(
    `UPDATE Devoluciones
     SET motivo = ?
     WHERE id = ?`,
    [motivo, id]
  );
}

async function cambiarEstado(id, estado, connection) {
  // Devoluciones no tiene columna estado en schema.sql; se elimina lógicamente si fuera necesario
  await connection.execute(
    `UPDATE Devoluciones
     SET motivo = CONCAT(motivo, ' [estado: ', ?, ']')
     WHERE id = ?`,
    [estado, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Devoluciones WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  cambiarEstado,
  eliminar,
};
