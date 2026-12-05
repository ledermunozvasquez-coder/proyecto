const { pool } = require('../config/base-datos');

async function listar({ page, limit, id_venta, id_producto }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (id_venta) {
    condiciones.push('Ventas_id = ?');
    parametros.push(id_venta);
  }
  if (id_producto) {
    condiciones.push('Producto_id = ?');
    parametros.push(id_producto);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT id, cantidad, precio_unitario, precio_total,
            Ventas_id, Producto_id
     FROM Detalle_Venta
     ${where}
     ORDER BY id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Detalle_Venta ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT id, cantidad, precio_unitario, precio_total,
            Ventas_id, Producto_id
     FROM Detalle_Venta
     WHERE id = ? LIMIT 1`,
    [id]
  );
  return filas[0] || null;
}

async function insertar({ cantidad, precio_unitario, precio_total, id_venta, id_producto, id_usuario }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO Detalle_Venta (cantidad, precio_unitario, precio_total, Ventas_id, Producto_id)
     VALUES (?, ?, ?, ?, ?)`,
    [cantidad, precio_unitario, precio_total, id_venta, id_producto]
  );
  return Number(resultado.insertId);
}

async function actualizar(id, { cantidad, precio_unitario, precio_total }, connection) {
  await connection.execute(
    `UPDATE Detalle_Venta
     SET cantidad = ?, precio_unitario = ?, precio_total = ?
     WHERE id = ?`,
    [cantidad, precio_unitario, precio_total, id]
  );
}

async function eliminar(id, connection) {
  await connection.execute('DELETE FROM Detalle_Venta WHERE id = ?', [id]);
}

module.exports = {
  listar,
  obtenerPorId,
  insertar,
  actualizar,
  eliminar,
};
