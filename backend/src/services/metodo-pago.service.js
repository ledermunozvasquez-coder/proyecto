const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearMetodoPago } = require('../models/metodo-pago.model');

function crearServicioMetodoPago(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
      });
      return {
        data: resultado.data.map(crearMetodoPago),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Metodo de pago no encontrado', {
          statusCode: 404,
          code: 'METODO_PAGO_NO_ENCONTRADO',
        });
      }
      return {
        data: crearMetodoPago(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        idUsuarioCreador: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Metodo de pago no encontrado', {
          statusCode: 404,
          code: 'METODO_PAGO_NO_ENCONTRADO',
        });
      }
      await repository.actualizar(Number(id), {
        nombre: datos.nombre,
        descripcion: datos.descripcion,
      });
      return (await this.obtener(Number(id))).data;
    },

    async eliminar(id, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Metodo de pago no encontrado', {
          statusCode: 404,
          code: 'METODO_PAGO_NO_ENCONTRADO',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioMetodoPago,
};
