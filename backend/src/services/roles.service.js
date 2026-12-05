const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearRol } = require('../models/rol.model');
const { crearPermiso } = require('../models/permiso.model');

function crearError(mensaje, statusCode, code, details = null) {
  return new ErrorAplicacion(mensaje, { statusCode, code, details });
}

function normalizarIdsPermisos(ids) {
  return [...new Set(ids.map(Number))];
}

function obtenerIdUsuario(usuario) {
  return Number(usuario.id_usuario ?? usuario.id);
}

function validarPermisosActivos(consultados, solicitados) {
  const disponibles = new Set(consultados.map((permiso) => Number(permiso.id_permiso)));
  if (solicitados.some((id) => !disponibles.has(id))) {
    throw crearError(
      'Uno o más permisos no existen o están inactivos',
      422,
      'PERMISOS_INVALIDOS'
    );
  }
}

function errorDuplicado(error) {
  if (error.code === 'ER_DUP_ENTRY') {
    throw crearError('Ya existe un rol con ese nombre', 409, 'ROL_DUPLICADO');
  }
  throw error;
}

async function registrarHistorial(repository, conexion, {
  entidad = 'ROL',
  idRegistro,
  accion,
  valoresAnteriores,
  valoresNuevos,
  idUsuario,
}) {
  await repository.registrarHistorial({
    entidad,
    idRegistro,
    accion,
    valoresAnteriores,
    valoresNuevos,
    idUsuario,
  }, conexion);
}

function crearServicioRoles(repository) {
  return {
    async listarRoles({ page = 1, limit = 10, q = '' } = {}) {
      const resultado = await repository.listarRoles({
        page: Number(page),
        limit: Number(limit),
        q: q.trim(),
      });
      return {
        data: resultado.data.map(crearRol),
        meta: resultado.meta,
      };
    },

    buscarRoles(filtros) {
      return this.listarRoles(filtros);
    },

    async obtenerRol(idRol) {
      const fila = await repository.obtenerRolPorId(idRol);
      if (!fila) {
        throw new ErrorAplicacion('Rol no encontrado', {
          statusCode: 404,
          code: 'ROL_NO_ENCONTRADO',
        });
      }
      return {
        data: {
          ...crearRol(fila),
          permisos: fila.permisos.map(crearPermiso),
        },
        meta: null,
      };
    },

    async crearRol(datos, usuario) {
      const permisos = normalizarIdsPermisos(datos.permisos);
      let idRol;
      try {
        idRol = await repository.ejecutarTransaccion(async (conexion) => {
          const permisosActivos = await repository.obtenerPermisosPorIds(
            permisos,
            true,
            conexion
          );
          validarPermisosActivos(permisosActivos, permisos);

          const nombreExistente = await repository.existeNombreRol(
            datos.nombre,
            null,
            conexion
          );
          if (nombreExistente) {
            throw crearError('Ya existe un rol con ese nombre', 409, 'ROL_DUPLICADO');
          }

          const idNuevo = await repository.insertarRol(
            { nombre: datos.nombre },
            conexion
          );
          await repository.insertarPermisosRol(idNuevo, permisos, conexion);
          await registrarHistorial(repository, conexion, {
            idRegistro: idNuevo,
            accion: 'CREAR',
            valoresAnteriores: null,
            valoresNuevos: {
              nombre: datos.nombre,
              permisos,
            },
            idUsuario: obtenerIdUsuario(usuario),
          });
          return idNuevo;
        });
      } catch (error) {
        errorDuplicado(error);
      }

      const resultado = await this.obtenerRol(idRol);
      return resultado.data;
    },

    async actualizarRol(idRol, cambios, usuario) {
      try {
        await repository.ejecutarTransaccion(async (conexion) => {
          const rol = await repository.obtenerRolBloqueado(idRol, conexion);
          if (!rol) {
            throw crearError('Rol no encontrado', 404, 'ROL_NO_ENCONTRADO');
          }

          const usuariosAsociados = await repository.contarUsuariosPorRol(
            idRol,
            false,
            conexion
          );
          const cambiaNombre = cambios.nombre !== undefined
            && cambios.nombre !== rol.nombre;
          if (cambiaNombre && usuariosAsociados > 0) {
            throw crearError(
              'El rol tiene usuarios asociados; solo puede editar su descripción',
              409,
              'ROL_CON_USUARIOS'
            );
          }

          if (cambiaNombre && await repository.existeNombreRol(
            cambios.nombre,
            idRol,
            conexion
          )) {
            throw crearError('Ya existe un rol con ese nombre', 409, 'ROL_DUPLICADO');
          }

          const nuevosValores = {
            nombre: cambios.nombre ?? rol.nombre,
          };
          await repository.actualizarRol(idRol, nuevosValores, conexion);
          await registrarHistorial(repository, conexion, {
            idRegistro: idRol,
            accion: 'ACTUALIZAR',
            valoresAnteriores: {
              nombre: rol.nombre,
            },
            valoresNuevos: nuevosValores,
            idUsuario: obtenerIdUsuario(usuario),
          });
        });
      } catch (error) {
        errorDuplicado(error);
      }
      return (await this.obtenerRol(idRol)).data;
    },

    async eliminarRol(idRol, usuario) {
      await repository.ejecutarTransaccion(async (conexion) => {
        const rol = await repository.obtenerRolBloqueado(idRol, conexion);
        if (!rol) {
          throw crearError('Rol no encontrado', 404, 'ROL_NO_ENCONTRADO');
        }
        const usuariosAsociados = await repository.contarUsuariosPorRol(
          idRol,
          false,
          conexion
        );
        if (usuariosAsociados > 0) {
          throw crearError(
            'No se puede eliminar un rol con usuarios asociados',
            409,
            'ROL_CON_USUARIOS'
          );
        }
        const permisos = await repository.obtenerIdsPermisosDeRol(idRol, conexion);
        await registrarHistorial(repository, conexion, {
          idRegistro: idRol,
          accion: 'ELIMINAR',
          valoresAnteriores: { ...rol, permisos },
          valoresNuevos: null,
          idUsuario: obtenerIdUsuario(usuario),
        });
        await repository.eliminarRol(idRol, conexion);
      });
    },

    async listarPermisosDisponibles({ page = 1, limit = 10, q = '' } = {}) {
      const resultado = await repository.listarPermisosDisponibles({
        page: Number(page),
        limit: Number(limit),
        q: q.trim(),
      });
      return {
        ...resultado,
        data: resultado.data.map(crearPermiso),
      };
    },

    async asociarPermisos(idRol, ids, usuario) {
      const permisosSolicitados = normalizarIdsPermisos(ids);
      await repository.ejecutarTransaccion(async (conexion) => {
        const rol = await repository.obtenerRolBloqueado(idRol, conexion);
        if (!rol) {
          throw crearError('Rol no encontrado', 404, 'ROL_NO_ENCONTRADO');
        }
        const permisosActivos = await repository.obtenerPermisosPorIds(
          permisosSolicitados,
          true,
          conexion
        );
        validarPermisosActivos(permisosActivos, permisosSolicitados);

        const anteriores = await repository.obtenerIdsPermisosDeRol(idRol, conexion);
        const existentes = new Set(anteriores.map(Number));
        const nuevos = permisosSolicitados.filter((id) => !existentes.has(id));
        if (nuevos.length > 0) {
          await repository.insertarPermisosRol(idRol, nuevos, conexion);
          await registrarHistorial(repository, conexion, {
            entidad: 'ROLES_has_Permisos',
            idRegistro: idRol,
            accion: 'ASOCIAR_PERMISOS',
            valoresAnteriores: { permisos: anteriores },
            valoresNuevos: { permisos: [...anteriores, ...nuevos] },
            idUsuario: obtenerIdUsuario(usuario),
          });
        }
      });
      const resultado = await this.obtenerRol(idRol);
      return resultado.data.permisos;
    },

    async listarPermisosDeRol(idRol, { page = 1, limit = 10, q = '' } = {}) {
      const rol = await repository.obtenerRolPorId(idRol);
      if (!rol) {
        throw new ErrorAplicacion('Rol no encontrado', {
          statusCode: 404,
          code: 'ROL_NO_ENCONTRADO',
        });
      }
      const resultado = await repository.listarPermisosDeRol({
        idRol,
        page: Number(page),
        limit: Number(limit),
        q: q.trim(),
      });
      return {
        data: resultado.data.map(crearPermiso),
        meta: resultado.meta,
      };
    },

    buscarPermisosDeRol(idRol, filtros) {
      return this.listarPermisosDeRol(idRol, filtros);
    },

    async retirarPermiso(idRol, idPermiso, usuario) {
      await repository.ejecutarTransaccion(async (conexion) => {
        const rol = await repository.obtenerRolBloqueado(idRol, conexion);
        if (!rol) {
          throw crearError('Rol no encontrado', 404, 'ROL_NO_ENCONTRADO');
        }
        const anteriores = await repository.obtenerIdsPermisosDeRol(idRol, conexion);
        const ids = anteriores.map(Number);
        if (!ids.includes(Number(idPermiso))) {
          throw crearError(
            'El permiso no está asociado al rol',
            404,
            'PERMISO_NO_ASOCIADO'
          );
        }
        if (ids.length <= 1) {
          throw crearError(
            'Un rol debe conservar al menos un permiso',
            409,
            'ULTIMO_PERMISO_ROL'
          );
        }
        await repository.eliminarPermisoRol(idRol, idPermiso, conexion);
        await registrarHistorial(repository, conexion, {
          entidad: 'ROLES_has_Permisos',
          idRegistro: idRol,
          accion: 'RETIRAR_PERMISO',
          valoresAnteriores: { permisos: ids },
          valoresNuevos: {
            permisos: ids.filter((id) => id !== Number(idPermiso)),
          },
          idUsuario: obtenerIdUsuario(usuario),
        });
      });
    },
  };
}

module.exports = {
  crearServicioRoles,
};
