const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearDetalleVenta } = require('../models/detalle-venta.model');

function crearServicioDetalleVenta(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        id_venta: filtros.id_venta,
        id_producto: filtros.id_producto,
      });
      return {
        data: resultado.data.map(crearDetalleVenta),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Detalle de venta no encontrado', {
          statusCode: 404,
          code: 'DETALLE_VENTA_NO_ENCONTRADO',
        });
      }
      return {
        data: crearDetalleVenta(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        cantidad: datos.cantidad,
        precio_unitario: datos.precio_unitario,
        precio_total: datos.precio_total,
        id_venta: datos.id_venta,
        id_producto: datos.id_producto,
        id_usuario: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Detalle de venta no encontrado', {
          statusCode: 404,
          code: 'DETALLE_VENTA_NO_ENCONTRADO',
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
        throw new ErrorAplicacion('Detalle de venta no encontrado', {
          statusCode: 404,
          code: 'DETALLE_VENTA_NO_ENCONTRADO',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioDetalleVenta,
};
