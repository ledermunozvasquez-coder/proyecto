const { responderExito } = require('../utils/respuesta-api');

function crearControladorTipoCliente(servicio) {
  function ejecutar(accion) {
    return async (req, res, next) => {
      try {
        await accion(req, res);
      } catch (error) {
        next(error);
      }
    };
  }

  return {
    listar: ejecutar(async (req, res) => {
      const resultado = await servicio.listar(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    obtener: ejecutar(async (req, res) => {
      const resultado = await servicio.obtener(Number(req.params.id));
      responderExito(res, resultado.data, resultado.meta);
    }),

    crear: ejecutar(async (req, res) => {
      responderExito(res, await servicio.crear(req.body, req.usuario), null, 201);
    }),

    actualizar: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.actualizar(Number(req.params.id), req.body, req.usuario)
      );
    }),

    cambiarEstado: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.cambiarEstado(
          Number(req.params.id),
          req.body.estado,
          req.usuario
        )
      );
    }),

    eliminar: ejecutar(async (req, res) => {
      await servicio.eliminar(Number(req.params.id), req.usuario);
      res.status(204).end();
    }),
  };
}

module.exports = crearControladorTipoCliente;
