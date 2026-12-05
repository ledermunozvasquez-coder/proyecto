const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearDetalleDevolucion } = require('../models/detalle-devolucion.model');

function crearServicioDetalleDevolucion(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        id_devolucion: filtros.id_devolucion,
        id_producto: filtros.id_producto,
      });
      return {
        data: resultado.data.map(crearDetalleDevolucion),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Detalle de devolucion no encontrado', {
          statusCode: 404,
          code: 'DETALLE_DEVOLUCION_NO_ENCONTRADO',
        });
      }
      return {
        data: crearDetalleDevolucion(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        id_devolucion: datos.id_devolucion,
        id_producto: datos.id_producto,
        cantidad: datos.cantidad,
        precio_unitario: datos.precio_unitario,
        precio_total: datos.precio_total,
        id_usuario: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Detalle de devolucion no encontrado', {
          statusCode: 404,
          code: 'DETALLE_DEVOLUCION_NO_ENCONTRADO',
        });
      }
      await repository.actualizar(Number(id), {
        cantidad: datos.cantidad,
        precio_unitario: datos.precio_unitario,
        precio_total: datos.precio_total,
      });
      return (await this.obtener(Number(id))).data;
    },

    async eliminar(id, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Detalle de devolucion no encontrado', {
          statusCode: 404,
          code: 'DETALLE_DEVOLUCION_NO_ENCONTRADO',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioDetalleDevolucion,
};
