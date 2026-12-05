const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearDevolucion } = require('../models/devolucion.model');

function crearServicioDevolucion(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        id_venta: filtros.id_venta,
        id_cliente: filtros.id_cliente,
        q: (filtros.q || '').trim(),
        estado: filtros.estado,
      });
      return {
        data: resultado.data.map(crearDevolucion),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Devolucion no encontrada', {
          statusCode: 404,
          code: 'DEVOLUCION_NO_ENCONTRADA',
        });
      }
      return {
        data: crearDevolucion(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        fecha: datos.fecha,
        motivo: datos.motivo,
        id_venta: datos.id_venta,
        id_cliente: datos.id_cliente,
        id_usuario: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Devolucion no encontrada', {
          statusCode: 404,
          code: 'DEVOLUCION_NO_ENCONTRADA',
        });
      }
      await repository.actualizar(Number(id), {
        motivo: datos.motivo,
      });
      return (await this.obtener(Number(id))).data;
    },

    async cambiarEstado(id, estado, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Devolucion no encontrada', {
          statusCode: 404,
          code: 'DEVOLUCION_NO_ENCONTRADA',
        });
      }
      await repository.cambiarEstado(Number(id), estado);
      return (await this.obtener(Number(id))).data;
    },

    async eliminar(id, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Devolucion no encontrada', {
          statusCode: 404,
          code: 'DEVOLUCION_NO_ENCONTRADA',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioDevolucion,
};
