const { pool } = require('../config/base-datos');

const CAMPOS_VENTA = `
  SELECT v.id AS id_venta,
         v.codigo,
         v.pedido_id,
         v.Clientes_id AS id_cliente,
         CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                   c.primer_apellido, c.segundo_apellido) AS cliente,
         c.documento AS documento_cliente,
         v.Credito_id AS id_credito,
         v.fecha_creacion AS fecha,
         v.valor_total AS total,
         v.pago,
         v.saldo_pendiente,
         v.tipo_transaccion,
         mp.nombre AS metodo_pago,
         v.id_vendedor,
         CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre,
                   u.primer_apellido, u.segundo_apellido) AS vendedor,
         v.motivo_anulacion,
         v.estado
  FROM Ventas v
  INNER JOIN Clientes c ON c.id = v.Clientes_id
  LEFT JOIN Usuario u ON u.id = v.id_vendedor
  LEFT JOIN Metodos_de_pago mp ON mp.id = v.Metodos_de_pago_id`;

function construirFiltros({ q, estado, desde, hasta, cliente, fecha }) {
  const condiciones = [];
  const parametros = [];

  if (q) {
    condiciones.push(`(
      LOWER(v.codigo) LIKE LOWER(?) OR
      CAST(v.id AS CHAR) LIKE ? OR
      CAST(v.valor_total AS CHAR) LIKE ? OR
      LOWER(c.documento) LIKE LOWER(?) OR
      LOWER(CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                      c.primer_apellido, c.segundo_apellido)) LIKE LOWER(?) OR
      CAST(v.fecha_creacion AS CHAR) LIKE ?
    )`);
    parametros.push(...Array(6).fill(`%${q}%`));
  }
  if (estado) {
    condiciones.push('LOWER(v.estado) = LOWER(?)');
    parametros.push(estado);
  }
  if (desde) {
    condiciones.push('v.fecha_creacion >= ?');
    parametros.push(desde);
  }
  if (hasta) {
    condiciones.push('v.fecha_creacion < DATE_ADD(?, INTERVAL 1 DAY)');
    parametros.push(hasta);
  }
  if (cliente) {
    if (/^\d+$/.test(cliente)) {
      condiciones.push('(v.Clientes_id = ? OR c.documento = ?)');
      parametros.push(Number(cliente), cliente);
    } else {
      condiciones.push(`(
        LOWER(c.documento) LIKE LOWER(?) OR
        LOWER(CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                        c.primer_apellido, c.segundo_apellido)) LIKE LOWER(?)
      )`);
      parametros.push(`%${cliente}%`, `%${cliente}%`);
    }
  }
  if (fecha) {
    condiciones.push('DATE(v.fecha_creacion) = ?');
    parametros.push(fecha);
  }

  return {
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
  };
}

async function listar(
  { page, limit, q, estado, desde, hasta, cliente, fecha },
  connection = pool
) {
  const filtros = construirFiltros({ q, estado, desde, hasta, cliente, fecha });
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `${CAMPOS_VENTA}
     ${filtros.where}
     ORDER BY v.fecha_creacion DESC, v.id DESC
     LIMIT ? OFFSET ?`,
    [...filtros.parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Ventas v
     INNER JOIN Clientes c ON c.id = v.Clientes_id
     ${filtros.where}`,
    filtros.parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function listarParaReporte(
  { q, estado, desde, hasta, cliente, fecha },
  connection = pool
) {
  const filtros = construirFiltros({ q, estado, desde, hasta, cliente, fecha });
  const [filas] = await connection.execute(
    `${CAMPOS_VENTA}
     ${filtros.where}
     ORDER BY v.fecha_creacion DESC, v.id DESC`,
    filtros.parametros
  );
  return filas;
}

async function obtenerPorId(id, connection = pool) {
  const [ventas] = await connection.execute(
    `${CAMPOS_VENTA} WHERE v.id = ? LIMIT 1`,
    [id]
  );
  if (ventas.length === 0) return null;

  const [detalles] = await connection.execute(
    `SELECT dv.id AS id_detalle,
            dv.Producto_id AS id_producto,
            p.nombre AS producto,
            dv.cantidad,
            dv.precio_unitario,
            dv.precio_total AS subtotal
     FROM Detalle_Venta dv
     INNER JOIN Producto p ON p.id = dv.Producto_id
     WHERE dv.Ventas_id = ?
     ORDER BY dv.id`,
    [id]
  );
  return { ...ventas[0], detalles };
}

async function insertar(datos, conexion) {
  const [resultado] = await conexion.execute(
    `INSERT INTO Ventas (
       codigo, valor_total, pago, saldo_pendiente,
       fecha_creacion, fecha_actualizacion, tipo_transaccion, estado,
       Clientes_id, Metodos_de_pago_id, Credito_id, pedido_id, id_vendedor
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.codigo,
      datos.valor_total,
      datos.pago ?? null,
      datos.saldo_pendiente ?? null,
      datos.fecha_creacion,
      datos.fecha_actualizacion || null,
      datos.tipo_transaccion,
      datos.estado || 'ACTIVA',
      datos.Clientes_id,
      datos.Metodos_de_pago_id,
      datos.Credito_id ?? null,
      datos.pedido_id ?? datos.Pedidos_id ?? null,
      datos.id_vendedor ?? null,
    ]
  );
  return Number(resultado.insertId);
}

async function insertarDetalle(datos, conexion) {
  await conexion.execute(
    `INSERT INTO Detalle_Venta (
       cantidad, precio_unitario, precio_total, Ventas_id, Producto_id
     ) VALUES (?, ?, ?, ?, ?)`,
    [
      datos.cantidad,
      datos.precio_unitario,
      datos.precio_total,
      datos.Ventas_id,
      datos.Producto_id,
    ]
  );
}

async function ejecutarTransaccion(operacion, baseDatos = pool) {
  const conexion = await baseDatos.getConnection();
  try {
    await conexion.beginTransaction();
    const resultado = await operacion(conexion);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

module.exports = {
  listar,
  listarParaReporte,
  obtenerPorId,
  insertar,
  insertarDetalle,
  ejecutarTransaccion,
};
