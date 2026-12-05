const { pool } = require('../config/base-datos');

async function listar({ page, limit, id_pedido, id_producto }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (id_pedido) {
    condiciones.push('Pedidos_id = ?');
    parametros.push(id_pedido);
  }
  if (id_producto) {
    condiciones.push('Producto_id = ?');
    parametros.push(id_producto);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, Producto_id, cantidad, precio_unitario, precio_total, Pedidos_id
     FROM Detalle_pedido
     ${where}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Detalle_pedido ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, Producto_id, cantidad, precio_unitario, precio_total, Pedidos_id
     FROM Detalle_pedido
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ id_producto, cantidad, precio_unitario, precio_total, id_pedido, id_usuario }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Detalle_pedido (Producto_id, cantidad, precio_unitario, precio_total, Pedidos_id)
     VALUES (?, ?, ?, ?, ?)`,
    [id_producto, cantidad, precio_unitario, precio_total, id_pedido]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { cantidad, precio_unitario, precio_total }, connection) {
  await connection.execute(
    `UPDATE Detalle_pedido
     SET cantidad = ?, precio_unitario = ?, precio_total = ?
     WHERE id = ?`,
    [cantidad, precio_unitario, precio_total, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Detalle_pedido WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  eliminar,
};
