const { pool } = require('../config/base-datos');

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

async function verificarClienteExiste(idCliente, conexion) {
  const [filas] = await conexion.execute(
    'SELECT id FROM Clientes WHERE id = ? AND estado_cliente = 1 LIMIT 1',
    [idCliente]
  );
  return filas.length > 0;
}

async function verificarClienteAsignado(idCliente, idVendedor, conexion) {
  const [filas] = await conexion.execute(
    `SELECT id
     FROM Clientes
     WHERE id = ? AND id_vendedor_asignado = ?
     LIMIT 1
     FOR UPDATE`,
    [idCliente, idVendedor]
  );
  return filas.length > 0;
}

async function verificarProductoExiste(idProducto, conexion) {
  const [filas] = await conexion.execute(
    `SELECT id, precio_venta
     FROM Producto
     WHERE id = ? AND estado = 1
     LIMIT 1
     FOR UPDATE`,
    [idProducto]
  );
  return filas.length > 0 ? filas[0] : null;
}

async function verificarStockSuficiente(idProducto, cantidad, conexion) {
  const [filas] = await conexion.execute(
    `SELECT i.cantidad, p.stock_reservado, p.estado
     FROM Inventario i
     INNER JOIN Producto p ON p.id = i.Producto_id
     WHERE i.Producto_id = ?
     LIMIT 1
     FOR UPDATE`,
    [idProducto]
  );
  if (filas.length === 0) return false;
  return Number(filas[0].estado) === 1
    && filas[0].stock_reservado != null
    && Number(filas[0].cantidad) - Number(filas[0].stock_reservado)
      >= Number(cantidad);
}

async function insertar(datos, conexion) {
  const [resultado] = await conexion.execute(
    `INSERT INTO Pedidos (
       codigo, fecha_pedido, observaciones, estado, fecha_vencimiento,
       fecha_creacion, fecha_actualizacion, Clientes_id, Usuario_id, metodo_pago, credito_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.codigo,
      datos.fecha_pedido,
      datos.observaciones || null,
      datos.estado || 'PENDIENTE',
      datos.fecha_vencimiento || null,
      datos.fecha_creacion,
      datos.fecha_actualizacion,
      datos.Clientes_id,
      datos.Usuario_id,
      datos.metodo_pago || null,
      datos.credito_id || null,
    ]
  );
  return Number(resultado.insertId);
}

async function insertarDetalle(datos, conexion) {
  await conexion.execute(
    `INSERT INTO Detalle_pedido (
       Producto_id, cantidad, precio_unitario, precio_total, Pedidos_id
     ) VALUES (?, ?, ?, ?, ?)`,
    [
      datos.Producto_id,
      datos.cantidad,
      datos.precio_unitario,
      datos.precio_total,
      datos.Pedidos_id,
    ]
  );
}

async function actualizarEstado(id, datos, conexion) {
  if (!conexion) {
    throw new Error('actualizarEstado requiere una conexión válida');
  }
  const campos = [];
  const valores = [];
  if (datos.estado !== undefined) {
    campos.push('estado = ?');
    valores.push(datos.estado);
  }
  if (datos.requiere_envio !== undefined) {
    campos.push('requiere_envio = ?');
    valores.push(datos.requiere_envio);
  }
  if (datos.transportadora !== undefined) {
    campos.push('transportadora = ?');
    valores.push(datos.transportadora);
  }
  if (datos.numero_guia !== undefined) {
    campos.push('numero_guia = ?');
    valores.push(datos.numero_guia);
  }
  if (datos.valor_flete !== undefined) {
    campos.push('valor_flete = ?');
    valores.push(datos.valor_flete);
  }
  if (datos.fecha_confirmacion !== undefined) {
    campos.push('fecha_confirmacion = ?');
    valores.push(datos.fecha_confirmacion);
  }
  if (datos.confirmarAhora === true) {
    campos.push(
      'fecha_confirmacion = CURRENT_TIMESTAMP',
      'fecha_vencimiento = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 24 HOUR)'
    );
  }
  if (datos.motivo_anulacion !== undefined) {
    campos.push('motivo_anulacion = ?');
    valores.push(datos.motivo_anulacion);
  }
  if (campos.length === 0) return false;
  valores.push(id);
  const [resultado] = await conexion.execute(
    `UPDATE Pedidos SET ${campos.join(', ')} WHERE id = ?`,
    valores
  );
  return resultado.affectedRows > 0;
}

const CAMPOS_PEDIDO = `
  SELECT p.id AS id_pedido,
         p.codigo,
         p.Clientes_id AS id_cliente,
         CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                   c.primer_apellido, c.segundo_apellido) AS cliente,
         c.documento AS documento_cliente,
         p.Usuario_id AS id_vendedor,
         CONCAT_WS(' ', u.primer_nombre, u.segundo_nombre,
                   u.primer_apellido, u.segundo_apellido) AS vendedor,
         p.fecha_pedido,
         p.fecha_creacion AS fecha_registro,
         p.fecha_vencimiento,
         p.estado,
         p.observaciones,
         p.metodo_pago,
         p.credito_id,
         p.fecha_confirmacion,
         p.requiere_envio,
         p.transportadora,
         p.numero_guia,
         p.valor_flete,
         p.motivo_anulacion,
         COALESCE((
           SELECT SUM(dp_total.precio_total)
           FROM Detalle_pedido dp_total
           WHERE dp_total.Pedidos_id = p.id
         ), 0) AS total_calculado,
         COALESCE((
           SELECT SUM(a_total.monto)
           FROM Abonos a_total
           WHERE a_total.pedido_id = p.id
             AND COALESCE(a_total.estado, 'pagado') = 'pagado'
         ), 0) AS total_abonado
  FROM Pedidos p
  INNER JOIN Clientes c ON c.id = p.Clientes_id
  INNER JOIN Usuario u ON u.id = p.Usuario_id`;

function construirFiltros({
  q, estado, desde, hasta, cliente,
  id_vendedor_asignado, id_cliente_usuario,
}) {
  const condiciones = [];
  const parametros = [];

  if (q) {
    condiciones.push(`(
      LOWER(p.codigo) LIKE LOWER(?) OR
      CAST(p.fecha_pedido AS CHAR) LIKE ? OR
      CAST(COALESCE((
        SELECT SUM(dp_busqueda.precio_total)
        FROM Detalle_pedido dp_busqueda
        WHERE dp_busqueda.Pedidos_id = p.id
      ), 0) AS CHAR) LIKE ? OR
      LOWER(c.documento) LIKE LOWER(?) OR
      LOWER(c.primer_nombre) LIKE LOWER(?) OR
      LOWER(c.segundo_nombre) LIKE LOWER(?) OR
      LOWER(c.primer_apellido) LIKE LOWER(?) OR
      LOWER(c.segundo_apellido) LIKE LOWER(?)
    )`);
    parametros.push(...Array(8).fill(`%${q}%`));
  }
  if (estado) {
    condiciones.push('LOWER(p.estado) = LOWER(?)');
    parametros.push(estado);
  }
  if (desde) {
    condiciones.push('p.fecha_pedido >= ?');
    parametros.push(desde);
  }
  if (hasta) {
    condiciones.push('p.fecha_pedido < DATE_ADD(?, INTERVAL 1 DAY)');
    parametros.push(hasta);
  }
  if (cliente) {
    if (/^\d+$/.test(cliente)) {
      condiciones.push('(p.Clientes_id = ? OR c.documento = ?)');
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
  if (id_vendedor_asignado) {
    condiciones.push('c.id_vendedor_asignado = ?');
    parametros.push(id_vendedor_asignado);
  }
  if (id_cliente_usuario) {
    condiciones.push('c.Usuario_id = ?');
    parametros.push(id_cliente_usuario);
  }

  return {
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
  };
}

async function listar({
  page, limit, q, estado, desde, hasta, cliente,
  id_vendedor_asignado, id_cliente_usuario,
}, connection = pool) {
  const filtros = construirFiltros({
    q, estado, desde, hasta, cliente, id_vendedor_asignado, id_cliente_usuario,
  });
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `${CAMPOS_PEDIDO}
     ${filtros.where}
     ORDER BY p.fecha_pedido DESC, p.id DESC
     LIMIT ? OFFSET ?`,
    [...filtros.parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Pedidos p
     INNER JOIN Clientes c ON c.id = p.Clientes_id
     INNER JOIN Usuario u ON u.id = p.Usuario_id
     ${filtros.where}`,
    filtros.parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerPorId(id, connection = pool, filtros = {}) {
  const condiciones = ['p.id = ?'];
  const parametros = [id];
  if (filtros.id_vendedor_asignado) {
    condiciones.push('c.id_vendedor_asignado = ?');
    parametros.push(filtros.id_vendedor_asignado);
  }
  if (filtros.id_cliente_usuario) {
    condiciones.push('c.Usuario_id = ?');
    parametros.push(filtros.id_cliente_usuario);
  }
  const [pedidos] = await connection.execute(
    `${CAMPOS_PEDIDO} WHERE ${condiciones.join(' AND ')} LIMIT 1`,
    parametros
  );
  if (pedidos.length === 0) return null;

  const [detalles] = await connection.execute(
    `SELECT dp.id AS id_detalle,
            dp.Producto_id AS id_producto,
            pr.nombre AS producto,
            dp.cantidad,
            dp.precio_unitario,
            dp.precio_total AS subtotal
     FROM Detalle_pedido dp
     INNER JOIN Producto pr ON pr.id = dp.Producto_id
     WHERE dp.Pedidos_id = ?
     ORDER BY dp.id`,
    [id]
  );
  return { ...pedidos[0], detalles };
}

async function obtenerClientePorUsuario(idUsuario, connection = pool) {
  const [clientes] = await connection.execute(
    `SELECT id AS id_cliente
     FROM Clientes
     WHERE Usuario_id = ? AND estado_cliente = 1
     LIMIT 1`,
    [idUsuario]
  );
  return clientes[0] || null;
}

async function listarPropios(
  idUsuario,
  { page, limit, q, estado, desde, hasta },
  connection = pool
) {
  const filtros = construirFiltros({
    q, estado, desde, hasta, cliente: '', id_cliente_usuario: idUsuario,
  });
  const condiciones = [filtros.where.replace(/^WHERE\s+/i, '')].filter(Boolean);
  const parametros = [...filtros.parametros];
  const where = `WHERE ${condiciones.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `${CAMPOS_PEDIDO} ${where}
     ORDER BY p.fecha_pedido DESC, p.id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Pedidos p
     INNER JOIN Clientes c ON c.id = p.Clientes_id
     INNER JOIN Usuario u ON u.id = p.Usuario_id
     ${where}`,
    parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerDetalleParaActualizar(idPedido, idProducto, conexion) {
  const [filas] = await conexion.execute(
    `SELECT id, cantidad, precio_unitario, precio_total
     FROM Detalle_pedido
     WHERE Pedidos_id = ? AND Producto_id = ?
     LIMIT 1
     FOR UPDATE`,
    [idPedido, idProducto]
  );
  return filas[0] || null;
}

async function actualizarDetalle(idDetalle, cantidad, precioUnitario, conexion) {
  await conexion.execute(
    `UPDATE Detalle_pedido
     SET cantidad = ?, precio_unitario = ?, precio_total = ?
     WHERE id = ?`,
    [cantidad, precioUnitario, precioUnitario * cantidad, idDetalle]
  );
}

async function eliminarDetalle(idPedido, idProducto, conexion) {
  await conexion.execute(
    'DELETE FROM Detalle_pedido WHERE Pedidos_id = ? AND Producto_id = ?',
    [idPedido, idProducto]
  );
}

async function listarDetallesParaActualizar(idPedido, conexion) {
  const [filas] = await conexion.execute(
    `SELECT Producto_id AS id_producto, cantidad
     FROM Detalle_pedido
     WHERE Pedidos_id = ?
     ORDER BY Producto_id
     FOR UPDATE`,
    [idPedido]
  );
  return filas;
}

async function listarPorVencer(horas = 2, connection = pool, idVendedor = null) {
  const vendedorCondicion = idVendedor ? ' AND c.id_vendedor_asignado = ?' : '';
  const [filas] = await connection.execute(
    `SELECT p.id AS id_pedido,
            p.codigo,
            p.fecha_vencimiento,
            p.estado,
            p.metodo_pago,
            p.credito_id,
            p.Clientes_id AS id_cliente,
            CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                      c.primer_apellido, c.segundo_apellido) AS cliente,
            COALESCE((SELECT SUM(dp.precio_total)
                      FROM Detalle_pedido dp
                      WHERE dp.Pedidos_id = p.id), 0) AS total,
            COALESCE((SELECT SUM(a.monto)
                      FROM Abonos a
                      WHERE a.pedido_id = p.id
                        AND COALESCE(a.estado, 'pagado') = 'pagado'), 0) AS total_abonado
     FROM Pedidos p
     INNER JOIN Clientes c ON c.id = p.Clientes_id
     WHERE p.estado IN ('PENDIENTE', 'CONFIRMADO', 'PREPARANDO')
       ${vendedorCondicion}
       AND p.fecha_vencimiento IS NOT NULL
       AND p.fecha_vencimiento >= CURRENT_TIMESTAMP
       AND p.fecha_vencimiento <= DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? HOUR)
     ORDER BY p.fecha_vencimiento, p.id`,
    idVendedor ? [idVendedor, horas] : [horas]
  );
  return filas.map((fila) => ({
    ...fila,
    saldo_pendiente: Number(fila.total) - Number(fila.total_abonado),
  }));
}

async function listarParaReporte({ desde, hasta, estado }, connection = pool) {
  const condiciones = [];
  const parametros = [];
  if (desde) {
    condiciones.push('p.fecha_pedido >= ?');
    parametros.push(desde);
  }
  if (hasta) {
    condiciones.push('p.fecha_pedido < DATE_ADD(?, INTERVAL 1 DAY)');
    parametros.push(hasta);
  }
  if (estado) {
    condiciones.push('LOWER(p.estado) = LOWER(?)');
    parametros.push(estado);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const [filas] = await connection.execute(
    `${CAMPOS_PEDIDO} ${where}
     ORDER BY p.fecha_pedido, p.id`,
    parametros
  );
  return filas;
}

module.exports = {
  listar,
  obtenerPorId,
  ejecutarTransaccion,
  verificarClienteExiste,
  verificarClienteAsignado,
  verificarProductoExiste,
  verificarStockSuficiente,
  insertar,
  insertarDetalle,
  actualizarEstado,
  obtenerClientePorUsuario,
  listarPropios,
  obtenerDetalleParaActualizar,
  actualizarDetalle,
  eliminarDetalle,
  listarDetallesParaActualizar,
  listarPorVencer,
  listarParaReporte,
};
