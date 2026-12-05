const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearTipoCliente } = require('../models/tipo-cliente.model');

function crearServicioTipoCliente(repository) {
  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
        estado: filtros.estado,
      });
      return {
        data: resultado.data.map(crearTipoCliente),
        meta: resultado.meta,
      };
    },

    async obtener(id) {
      const fila = await repository.obtenerPorId(Number(id));
      if (!fila) {
        throw new ErrorAplicacion('Tipo de cliente no encontrado', {
          statusCode: 404,
          code: 'TIPO_CLIENTE_NO_ENCONTRADO',
        });
      }
      return {
        data: crearTipoCliente(fila),
        meta: null,
      };
    },

    async crear(datos, usuario) {
      const idNuevo = await repository.insertar({
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        porcentaje: datos.porcentaje,
        idUsuarioCreador: Number(usuario.id),
      });
      return (await this.obtener(idNuevo)).data;
    },

    async actualizar(id, datos, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Tipo de cliente no encontrado', {
          statusCode: 404,
          code: 'TIPO_CLIENTE_NO_ENCONTRADO',
        });
      }
      await repository.actualizar(Number(id), {
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        porcentaje: datos.porcentaje,
      });
      return (await this.obtener(Number(id))).data;
    },

    async cambiarEstado(id, estado, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Tipo de cliente no encontrado', {
          statusCode: 404,
          code: 'TIPO_CLIENTE_NO_ENCONTRADO',
        });
      }
      await repository.cambiarEstado(Number(id), estado);
      return (await this.obtener(Number(id))).data;
    },

    async eliminar(id, usuario) {
      const existe = await repository.obtenerPorId(Number(id));
      if (!existe) {
        throw new ErrorAplicacion('Tipo de cliente no encontrado', {
          statusCode: 404,
          code: 'TIPO_CLIENTE_NO_ENCONTRADO',
        });
      }
      await repository.eliminar(Number(id));
    },
  };
}

module.exports = {
  crearServicioTipoCliente,
};
