const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearMovimientoInventario } = require('../models/movimiento-inventario.model');

function crearServicioMovimientoInventario(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        id_inventario: filtros.id_inventario,
        id_usuario: filtros.id_usuario,
        tipo_movimiento: filtros.tipo_movimiento,
        q: (filtros.q || '').trim(),
      });
      return {
        data: resultado.data.map(crearMovimientoInventario),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Movimiento de inventario no encontrado', {
          statusCode: 404,
          code: 'MOVIMIENTO_INVENTARIO_NO_ENCONTRADO',
        });
      }
      return {
        data: crearMovimientoInventario(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        tipo_movimiento: datos.tipo_movimiento,
        cantidad: datos.cantidad,
        motivo: datos.motivo,
        id_inventario: datos.id_inventario,
        id_usuario: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Movimiento de inventario no encontrado', {
          statusCode: 404,
          code: 'MOVIMIENTO_INVENTARIO_NO_ENCONTRADO',
        });
      }
      await repository.actualizar(Number(id), {
        motivo: datos.motivo,
      });
      return (await this.obtener(Number(id))).data;
    },

    async eliminar(id, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Movimiento de inventario no encontrado', {
          statusCode: 404,
          code: 'MOVIMIENTO_INVENTARIO_NO_ENCONTRADO',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioMovimientoInventario,
};
