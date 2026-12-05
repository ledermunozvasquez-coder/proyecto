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

const CAMPOS_CREDITO = `
  SELECT cr.id AS id_credito,
         cr.Clientes_id AS id_cliente,
         CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                   c.primer_apellido, c.segundo_apellido) AS cliente,
         c.documento AS documento_cliente,
         tc.nombre AS tipo_cliente,
         cr.cupo_maximo,
         cr.cuotas,
         cr.saldo_pendiente,
         cr.fecha_creacion,
         cr.fecha_actualizacion,
         cr.estado_credito,
         cr.codigo,
         cr.dia_pago,
         cr.fecha_inicio,
         cr.condiciones,
         cr.motivo_anulacion
  FROM Credito cr
  INNER JOIN Clientes c ON c.id = cr.Clientes_id
  INNER JOIN Tipo_Cliente tc ON tc.id = c.Tipo_Cliente_id`;

const CAMPOS_ABONO = `
  SELECT a.id AS id_abono,
         a.Credito_id AS id_credito,
         COALESCE(cr.Clientes_id, p.Clientes_id) AS id_cliente,
         CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                   c.primer_apellido, c.segundo_apellido) AS cliente,
         c.documento AS documento_cliente,
         a.pedido_id AS id_pedido,
         p.codigo AS codigo_pedido,
         a.monto,
         a.fecha,
         a.observaciones,
         mp.nombre AS metodo_pago,
         a.codigo,
         a.soporte_url,
         COALESCE(a.estado, 'pagado') AS estado,
         a.registrado_por,
         a.nota_credito,
         a.motivo_anulacion,
         CASE WHEN a.pedido_id IS NULL THEN NULL ELSE
           COALESCE((SELECT SUM(dp.precio_total) FROM Detalle_pedido dp
                     WHERE dp.Pedidos_id = a.pedido_id), 0)
           - COALESCE((SELECT SUM(CASE WHEN COALESCE(ax.estado, 'pagado') = 'pagado'
                                      THEN ax.monto ELSE 0 END)
                       FROM Abonos ax WHERE ax.pedido_id = a.pedido_id), 0)
         END AS saldo_pedido
  FROM Abonos a
  LEFT JOIN Credito cr ON cr.id = a.Credito_id
  LEFT JOIN Pedidos p ON p.id = a.pedido_id
  INNER JOIN Clientes c ON c.id = COALESCE(cr.Clientes_id, p.Clientes_id)
  INNER JOIN Metodos_de_pago mp ON mp.id = a.Metodos_de_pago_id`;

function construirFiltrosCreditos({ q, estado, id_vendedor_asignado }) {
  const condiciones = [];
  const parametros = [];
  if (q) {
    condiciones.push(`(
      LOWER(c.documento) LIKE LOWER(?) OR
      LOWER(c.primer_nombre) LIKE LOWER(?) OR
      LOWER(c.segundo_nombre) LIKE LOWER(?) OR
      LOWER(c.primer_apellido) LIKE LOWER(?) OR
      LOWER(c.segundo_apellido) LIKE LOWER(?) OR
      CAST(cr.cupo_maximo AS CHAR) LIKE ? OR
      CAST(cr.fecha_creacion AS CHAR) LIKE ? OR
      LOWER(cr.codigo) LIKE LOWER(?) OR
      LOWER(cr.estado_credito) LIKE LOWER(?)
    )`);
    parametros.push(...Array(9).fill(`%${q}%`));
  }
  if (estado) {
    condiciones.push('LOWER(cr.estado_credito) = LOWER(?)');
    parametros.push(estado);
  }
  if (id_vendedor_asignado) {
    condiciones.push('c.id_vendedor_asignado = ?');
    parametros.push(id_vendedor_asignado);
  }
  return {
    where: condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '',
    parametros,
  };
}

const ORDEN_CREDITOS = {
  fecha: 'cr.fecha_creacion',
  valor: 'cr.cupo_maximo',
  estado: 'cr.estado_credito',
  cliente: 'c.primer_nombre',
};

async function listarCreditos(
  { page, limit, q, estado, sort = 'fecha', order = 'desc', id_vendedor_asignado },
  connection = pool
) {
  const filtros = construirFiltrosCreditos({ q, estado, id_vendedor_asignado });
  const offset = (page - 1) * limit;
  const columnaOrden = ORDEN_CREDITOS[sort] || ORDEN_CREDITOS.fecha;
  const direccion = order === 'asc' ? 'ASC' : 'DESC';
  const [filas] = await connection.execute(
    `${CAMPOS_CREDITO}
     ${filtros.where}
     ORDER BY ${columnaOrden} ${direccion}, cr.id DESC
     LIMIT ? OFFSET ?`,
    [...filtros.parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Credito cr
     INNER JOIN Clientes c ON c.id = cr.Clientes_id
     INNER JOIN Tipo_Cliente tc ON tc.id = c.Tipo_Cliente_id
     ${filtros.where}`,
    filtros.parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerCreditoPorId(id, connection = pool, idVendedor = null) {
  const vendedorCondicion = idVendedor ? ' AND c.id_vendedor_asignado = ?' : '';
  const [creditos] = await connection.execute(
    `${CAMPOS_CREDITO} WHERE cr.id = ?${vendedorCondicion} LIMIT 1`,
    idVendedor ? [id, idVendedor] : [id]
  );
  if (creditos.length === 0) return null;
  const [abonos] = await connection.execute(
    `${CAMPOS_ABONO}
     WHERE a.Credito_id = ?
     ORDER BY a.fecha DESC, a.id DESC`,
    [id]
  );
  const [pedidos] = await connection.execute(
    `SELECT p.id AS id_pedido,
            p.codigo,
            p.estado,
            p.fecha_pedido,
            p.fecha_vencimiento,
            COALESCE((SELECT SUM(dp.precio_total)
                      FROM Detalle_pedido dp
                      WHERE dp.Pedidos_id = p.id), 0) AS total,
            COALESCE((SELECT SUM(a.monto)
                      FROM Abonos a
                      WHERE a.pedido_id = p.id
                        AND COALESCE(a.estado, 'pagado') = 'pagado'), 0) AS total_abonado
     FROM Pedidos p
     WHERE p.credito_id = ?
     ORDER BY p.fecha_pedido DESC, p.id DESC`,
    [id]
  );
  return { ...creditos[0], abonos, pedidos };
}

async function crearCredito(datos, conexion) {
  const [resultado] = await conexion.execute(
    `INSERT INTO Credito (
       codigo, cupo_maximo, cuotas, saldo_pendiente, fecha_creacion,
       fecha_actualizacion, estado_credito, Clientes_id, dia_pago,
       fecha_inicio, condiciones, id_otorgado_por
     ) VALUES (?, ?, ?, 0, CURRENT_DATE(), CURRENT_DATE(), 'habilitado', ?, ?, ?, ?, ?)`,
    [
      datos.codigo,
      datos.cupo_maximo,
      datos.cuotas,
      datos.id_cliente,
      datos.dia_pago,
      datos.fecha_inicio,
      datos.condiciones || null,
      datos.id_otorgado_por,
    ]
  );
  return Number(resultado.insertId);
}

async function listarCreditosPropios(idUsuario, { page, limit, q }) {
  const condiciones = ['c.Usuario_id = ?'];
  const parametros = [idUsuario];
  if (q) {
    condiciones.push(`(
      LOWER(cr.codigo) LIKE LOWER(?) OR
      CAST(cr.fecha_inicio AS CHAR) LIKE ? OR
      CAST(cr.cupo_maximo AS CHAR) LIKE ?
    )`);
    parametros.push(...Array(3).fill(`%${q}%`));
  }
  const where = `WHERE ${condiciones.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [data] = await pool.execute(
    `${CAMPOS_CREDITO} ${where}
     ORDER BY cr.fecha_creacion DESC, cr.id DESC
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await pool.execute(
    `SELECT COUNT(*) AS total
     FROM Credito cr
     INNER JOIN Clientes c ON c.id = cr.Clientes_id
     INNER JOIN Tipo_Cliente tc ON tc.id = c.Tipo_Cliente_id
     ${where}`,
    parametros
  );
  return {
    data,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function listarCreditosPorVencer(
  dias = 5,
  connection = pool,
  idVendedor = null
) {
  const vendedorCondicion = idVendedor
    ? ' AND c.id_vendedor_asignado = ?'
    : '';
  const parametros = idVendedor ? [idVendedor, dias] : [dias];
  const [filas] = await connection.execute(
    `SELECT cr.id AS id_credito, cr.codigo, cr.Clientes_id AS id_cliente,
            CONCAT_WS(' ', c.primer_nombre, c.segundo_nombre,
                      c.primer_apellido, c.segundo_apellido) AS cliente,
            cr.saldo_pendiente, cr.estado_credito, cr.dia_pago,
            CASE
              WHEN cr.dia_pago >= DAY(CURRENT_DATE())
                THEN STR_TO_DATE(CONCAT(
                  YEAR(CURRENT_DATE()), '-', LPAD(MONTH(CURRENT_DATE()), 2, '0'),
                  '-', LPAD(cr.dia_pago, 2, '0')
                ), '%Y-%m-%d')
              ELSE STR_TO_DATE(CONCAT(
                YEAR(DATE_ADD(CURRENT_DATE(), INTERVAL 1 MONTH)), '-',
                LPAD(MONTH(DATE_ADD(CURRENT_DATE(), INTERVAL 1 MONTH)), 2, '0'),
                '-', LPAD(cr.dia_pago, 2, '0')
              ), '%Y-%m-%d')
            END AS proxima_fecha_pago
     FROM Credito cr
     INNER JOIN Clientes c ON c.id = cr.Clientes_id
     WHERE cr.saldo_pendiente > 0
       ${vendedorCondicion}
       AND LOWER(cr.estado_credito) IN ('habilitado', 'vigente', 'vencido')
       AND (
         LOWER(cr.estado_credito) = 'vencido'
         OR (
           CASE
             WHEN cr.dia_pago >= DAY(CURRENT_DATE())
               THEN STR_TO_DATE(CONCAT(
                 YEAR(CURRENT_DATE()), '-', LPAD(MONTH(CURRENT_DATE()), 2, '0'),
                 '-', LPAD(cr.dia_pago, 2, '0')
               ), '%Y-%m-%d')
             ELSE STR_TO_DATE(CONCAT(
               YEAR(DATE_ADD(CURRENT_DATE(), INTERVAL 1 MONTH)), '-',
               LPAD(MONTH(DATE_ADD(CURRENT_DATE(), INTERVAL 1 MONTH)), 2, '0'),
               '-', LPAD(cr.dia_pago, 2, '0')
             ), '%Y-%m-%d')
           END
         ) <= DATE_ADD(CURRENT_DATE(), INTERVAL ? DAY)
       )
     ORDER BY proxima_fecha_pago, cr.id`,
    parametros
  );
  return filas;
}

async function obtenerAbonoConBloqueo(id, conexion) {
  const [filas] = await conexion.execute(
    `SELECT a.id, a.Credito_id, a.pedido_id, a.monto,
            a.Metodos_de_pago_id, COALESCE(a.estado, 'pagado') AS estado,
            p.Clientes_id
     FROM Abonos a
     LEFT JOIN Pedidos p ON p.id = a.pedido_id
     WHERE a.id = ?
     FOR UPDATE`,
    [id]
  );
  return filas[0] || null;
}

async function actualizarEstadoAbono(id, estado, motivo, conexion) {
  await conexion.execute(
    `UPDATE Abonos
     SET estado = ?, motivo_anulacion = ?
     WHERE id = ?`,
    [estado, motivo || null, id]
  );
}

function construirFiltrosAbonos({
  q, cliente, desde, hasta, estado, id_vendedor_asignado, id_cliente_usuario,
}) {
  const condiciones = [];
  const parametros = [];
  if (q) {
    condiciones.push(`(
      CAST(a.monto AS CHAR) LIKE ? OR
      CAST(a.fecha AS CHAR) LIKE ? OR
      LOWER(a.codigo) LIKE LOWER(?) OR
      LOWER(a.observaciones) LIKE LOWER(?) OR
      LOWER(c.documento) LIKE LOWER(?) OR
      LOWER(c.primer_nombre) LIKE LOWER(?) OR
      LOWER(c.segundo_nombre) LIKE LOWER(?) OR
      LOWER(c.primer_apellido) LIKE LOWER(?) OR
      LOWER(c.segundo_apellido) LIKE LOWER(?)
    )`);
    parametros.push(...Array(9).fill(`%${q}%`));
  }
  if (cliente) {
    if (/^\d+$/.test(cliente)) {
      condiciones.push('(c.id = ? OR c.documento = ?)');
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
  if (desde) {
    condiciones.push('a.fecha >= ?');
    parametros.push(desde);
  }
  if (hasta) {
    condiciones.push('a.fecha < DATE_ADD(?, INTERVAL 1 DAY)');
    parametros.push(hasta);
  }
  if (estado) {
    condiciones.push("COALESCE(a.estado, 'pagado') = ?");
    parametros.push(estado);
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

async function listarAbonos(
  {
    page, limit, q, cliente, desde, hasta, estado,
    id_vendedor_asignado, id_cliente_usuario,
  },
  connection = pool
) {
  const filtros = construirFiltrosAbonos({
    q, cliente, desde, hasta, estado, id_vendedor_asignado, id_cliente_usuario,
  });
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `${CAMPOS_ABONO}
     ${filtros.where}
     ORDER BY a.fecha DESC, a.id DESC
     LIMIT ? OFFSET ?`,
    [...filtros.parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Abonos a
     LEFT JOIN Credito cr ON cr.id = a.Credito_id
     LEFT JOIN Pedidos p ON p.id = a.pedido_id
     INNER JOIN Clientes c ON c.id = COALESCE(cr.Clientes_id, p.Clientes_id)
     INNER JOIN Metodos_de_pago mp ON mp.id = a.Metodos_de_pago_id
     ${filtros.where}`,
    filtros.parametros
  );
  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerAbonoPorId(
  id,
  connection = pool,
  idVendedor = null,
  idClienteUsuario = null
) {
  const vendedorCondicion = idVendedor ? ' AND c.id_vendedor_asignado = ?' : '';
  const clienteCondicion = idClienteUsuario ? ' AND c.Usuario_id = ?' : '';
  const parametros = [id];
  if (idVendedor) parametros.push(idVendedor);
  if (idClienteUsuario) parametros.push(idClienteUsuario);
  const [filas] = await connection.execute(
    `${CAMPOS_ABONO} WHERE a.id = ?${vendedorCondicion}${clienteCondicion} LIMIT 1`,
    parametros
  );
  return filas[0] || null;
}

async function insertarAbono(datos, conexion) {
  const [resultado] = await conexion.execute(
    `INSERT INTO Abonos (
       monto, fecha, observaciones, Credito_id, Metodos_de_pago_id,
       pedido_id, codigo, soporte_url, estado, registrado_por,
       nota_credito, motivo_anulacion
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.monto,
      datos.fecha || new Date().toISOString().slice(0, 19).replace('T', ' '),
      datos.observaciones || null,
      datos.Credito_id,
      datos.Metodos_de_pago_id,
      datos.pedido_id || datos.id_pedido || null,
      datos.codigo || null,
      datos.soporte_url || null,
      datos.estado || 'pagado',
      datos.registrado_por || 'bodega',
      datos.nota_credito || null,
      datos.motivo_anulacion || null,
    ]
  );
  return { id_abono: resultado.insertId };
}

async function obtenerSaldoAbonosPorPedido(idPedido, conexion = pool) {
  const [filas] = await conexion.execute(
    `SELECT COALESCE(SUM(monto), 0) AS total_abonado
     FROM Abonos
     WHERE pedido_id = ?
       AND COALESCE(estado, 'pagado') = 'pagado'`,
    [idPedido]
  );
  return Number(filas[0].total_abonado || 0);
}

async function obtenerSaldoComprometidoPedido(idPedido, conexion) {
  const [filas] = await conexion.execute(
    `SELECT COALESCE(SUM(monto), 0) AS total_comprometido
     FROM Abonos
     WHERE pedido_id = ?
       AND COALESCE(estado, 'pagado') IN ('pagado', 'pendiente')`,
    [idPedido]
  );
  return Number(filas[0].total_comprometido || 0);
}

async function actualizarSaldoCredito(idCredito, nuevoSaldo, conexion) {
  const [resultado] = await conexion.execute(
    `UPDATE Credito
     SET saldo_pendiente = ?, fecha_actualizacion = CURRENT_DATE()
     WHERE id = ?`,
    [nuevoSaldo, idCredito]
  );
  return resultado.affectedRows > 0;
}

async function actualizarEstadoCredito(id, estado, connection = pool, motivo = null) {
  const [resultado] = await connection.execute(
    `UPDATE Credito
     SET estado_credito = ?, motivo_anulacion = ?,
         fecha_actualizacion = CURRENT_DATE()
     WHERE id = ?`,
    [estado, motivo, id]
  );
  if (resultado.affectedRows > 0) return true;
  const [filas] = await connection.execute(
    'SELECT id FROM Credito WHERE id = ? LIMIT 1',
    [id]
  );
  return filas.length > 0;
}

module.exports = {
  ejecutarTransaccion,
  listarCreditos,
  obtenerCreditoPorId,
  crearCredito,
  listarCreditosPropios,
  listarCreditosPorVencer,
  listarAbonos,
  listarAbonosPropios: async (idUsuario, filtros) => listarAbonos({
    ...filtros,
    id_cliente_usuario: idUsuario,
  }),
  obtenerAbonoPorId,
  obtenerAbonoConBloqueo,
  actualizarEstadoAbono,
  insertarAbono,
  obtenerSaldoAbonosPorPedido,
  obtenerSaldoComprometidoPedido,
  actualizarSaldoCredito,
  actualizarEstadoCredito,
};
