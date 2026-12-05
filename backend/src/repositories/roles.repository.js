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

async function listarRoles({ page, limit, q }, connection = pool) {
  const where = q ? 'WHERE nombre LIKE ?' : '';
  const parametros = q ? [`%${q}%`] : [];
  const offset = (page - 1) * limit;

  const [filas] = await connection.execute(
    `SELECT r.id AS id_rol, r.nombre, r.fecha_creacion, r.fecha_actualizacion
     FROM ROL r
     ${where}
     ORDER BY r.nombre, r.id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM ROL ${where}`,
    parametros
  );

  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function obtenerRolPorId(idRol, connection = pool) {
  const [roles] = await connection.execute(
    `SELECT r.id AS id_rol, r.nombre, r.fecha_creacion, r.fecha_actualizacion
     FROM ROL r
     WHERE r.id = ?`,
    [idRol]
  );
  if (roles.length === 0) {
    return null;
  }

  const [permisos] = await connection.execute(
    `SELECT p.id AS id_permiso, p.nombre, p.fecha_creacion, p.fecha_actualizacion
     FROM ROLES_has_Permisos rp
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     WHERE rp.ROL_id = ?
     ORDER BY p.nombre, p.id`,
    [idRol]
  );
  return { ...roles[0], permisos };
}

async function listarPermisosDeRol({ idRol, page, limit, q }, connection = pool) {
  const condiciones = ['rp.ROL_id = ?'];
  const parametros = [idRol];

  if (q) {
    if (/^\d+$/.test(q)) {
      condiciones.push('(p.id = ? OR p.nombre LIKE ?)');
      parametros.push(Number(q), `%${q}%`);
    } else {
      condiciones.push('p.nombre LIKE ?');
      parametros.push(`%${q}%`);
    }
  }

  const where = `WHERE ${condiciones.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [filas] = await connection.execute(
    `SELECT p.id AS id_permiso, p.nombre, p.fecha_creacion, p.fecha_actualizacion
     FROM ROLES_has_Permisos rp
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     ${where}
     ORDER BY p.nombre, p.id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM ROLES_has_Permisos rp
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     ${where}`,
    parametros
  );

  return {
    data: filas,
    meta: { page, limit, total: Number(conteo[0].total) },
  };
}

async function listarPermisosDisponibles({ page, limit, q }, connection = pool) {
  const condiciones = [];
  const parametros = [];

  if (q) {
    condiciones.push('nombre LIKE ?');
    parametros.push(`%${q}%`);
  }

  const where = condiciones.length > 0
    ? `WHERE ${condiciones.join(' AND ')}`
    : '';
  const offset = (page - 1) * limit;

  const [filas] = await connection.execute(
    `SELECT id AS id_permiso, nombre, fecha_creacion, fecha_actualizacion
     FROM Permisos
     ${where}
     ORDER BY nombre, id
     LIMIT ? OFFSET ?`,
    [...parametros, limit, offset]
  );
  const [conteo] = await connection.execute(
    `SELECT COUNT(*) AS total FROM Permisos ${where}`,
    parametros
  );

  return {
    data: filas,
    meta: {
      page,
      limit,
      total: Number(conteo[0].total),
    },
  };
}

async function esAdministradorConPermiso(idUsuario, nombrePermiso, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT u.id
     FROM Usuario u
     INNER JOIN ROL r ON r.id = u.ROL_id
     INNER JOIN ROLES_has_Permisos rp ON rp.ROL_id = r.id
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     WHERE u.id = ?
       AND u.estado = 1
       AND r.nombre = ?
       AND p.nombre = ?
     LIMIT 1`,
    [idUsuario, 'Administrador', nombrePermiso]
  );
  return filas.length > 0;
}

async function tienePermiso(idUsuario, nombrePermiso, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT u.id
     FROM Usuario u
     INNER JOIN ROLES_has_Permisos rp ON rp.ROL_id = u.ROL_id
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     INNER JOIN ROL r ON r.id = u.ROL_id
     WHERE u.id = ?
       AND u.estado = 1
       AND p.nombre = ?
     LIMIT 1`,
    [idUsuario, nombrePermiso]
  );
  return filas.length > 0;
}

async function tieneRol(idUsuario, nombresRoles, connection = pool) {
  if (!Array.isArray(nombresRoles) || nombresRoles.length === 0) {
    return false;
  }
  const marcadores = nombresRoles.map(() => '?').join(', ');
  const [filas] = await connection.execute(
    `SELECT u.id
     FROM Usuario u
     INNER JOIN ROL r ON r.id = u.ROL_id
     WHERE u.id = ?
       AND u.estado = 1
       AND r.nombre IN (${marcadores})
     LIMIT 1`,
    [idUsuario, ...nombresRoles]
  );
  return filas.length > 0;
}

async function obtenerRolBloqueado(idRol, connection) {
  const [filas] = await connection.execute(
    `SELECT r.id AS id_rol, r.nombre, r.fecha_creacion, r.fecha_actualizacion
     FROM ROL r
     WHERE r.id = ?
     FOR UPDATE`,
    [idRol]
  );
  return filas[0] || null;
}

async function contarUsuariosPorRol(idRol, soloActivos = false, connection = pool) {
  const estado = soloActivos ? 'AND estado = 1' : '';
  const [filas] = await connection.execute(
    `SELECT COUNT(*) AS total
     FROM Usuario
     WHERE ROL_id = ? ${estado}`,
    [idRol]
  );
  return Number(filas[0].total);
}

async function existeNombreRol(nombre, excluirId = null, connection = pool) {
  const excluir = excluirId === null ? '' : 'AND id <> ?';
  const parametros = excluirId === null ? [nombre] : [nombre, excluirId];
  const [filas] = await connection.execute(
    `SELECT id
     FROM ROL
     WHERE nombre = ? ${excluir}
     LIMIT 1`,
    parametros
  );
  return filas.length > 0;
}

async function obtenerPermisosPorIds(ids, soloActivos = false, connection = pool) {
  if (ids.length === 0) {
    return [];
  }
  const marcadores = ids.map(() => '?').join(', ');
  const [filas] = await connection.execute(
    `SELECT id AS id_permiso, nombre, fecha_creacion, fecha_actualizacion
     FROM Permisos
     WHERE id IN (${marcadores})
     ORDER BY id
     FOR UPDATE`,
    ids
  );
  return filas;
}

async function obtenerIdsPermisosDeRol(idRol, connection = pool) {
  const [filas] = await connection.execute(
    `SELECT Permisos_id AS id_permiso
     FROM ROLES_has_Permisos
     WHERE ROL_id = ?
     ORDER BY Permisos_id
     FOR UPDATE`,
    [idRol]
  );
  return filas.map((fila) => Number(fila.id_permiso));
}

async function insertarRol({ nombre }, connection) {
  const [resultado] = await connection.execute(
    `INSERT INTO ROL (
       nombre, fecha_creacion, fecha_actualizacion
     ) VALUES (?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [nombre]
  );
  return Number(resultado.insertId);
}

async function insertarPermisosRol(idRol, ids, connection) {
  if (ids.length === 0) {
    return;
  }
  const valores = ids.map(() => '(?, ?)').join(', ');
  const parametros = ids.flatMap((idPermiso) => [idRol, idPermiso]);
  await connection.execute(
    `INSERT INTO ROLES_has_Permisos (ROL_id, Permisos_id)
     VALUES ${valores}`,
    parametros
  );
}

async function actualizarRol(idRol, { nombre }, connection) {
  await connection.execute(
    `UPDATE ROL
     SET nombre = ?, fecha_actualizacion = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [nombre, idRol]
  );
}

async function eliminarPermisoRol(idRol, idPermiso, connection) {
  await connection.execute(
    `DELETE FROM ROLES_has_Permisos
     WHERE ROL_id = ? AND Permisos_id = ?`,
    [idRol, idPermiso]
  );
}

async function eliminarRol(idRol, connection) {
  await connection.execute(
    'DELETE FROM ROLES_has_Permisos WHERE ROL_id = ?',
    [idRol]
  );
  await connection.execute('DELETE FROM ROL WHERE id = ?', [idRol]);
}

async function registrarHistorial({
  entidad,
  idRegistro,
  accion,
  valoresAnteriores,
  valoresNuevos,
  idUsuario,
}, connection) {
  await connection.execute(
    `INSERT INTO HistorialCambios (
       tabla, id_registro, accion, valores_anteriores, valores_nuevos,
       Usuario_id, fecha
     ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [
      entidad,
      idRegistro,
      accion,
      valoresAnteriores === null ? null : JSON.stringify(valoresAnteriores),
      valoresNuevos === null ? null : JSON.stringify(valoresNuevos),
      idUsuario,
    ]
  );
}

module.exports = {
  ejecutarTransaccion,
  listarRoles,
  obtenerRolPorId,
  listarPermisosDeRol,
  listarPermisosDisponibles,
  esAdministradorConPermiso,
  tienePermiso,
  tieneRol,
  obtenerRolBloqueado,
  contarUsuariosPorRol,
  existeNombreRol,
  obtenerPermisosPorIds,
  obtenerIdsPermisosDeRol,
  insertarRol,
  insertarPermisosRol,
  actualizarRol,
  eliminarPermisoRol,
  eliminarRol,
  registrarHistorial,
};
