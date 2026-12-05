const { responderExito } = require('../utils/respuesta-api');

function crearControladorRoles(servicio) {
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
    listarRoles: ejecutar(async (req, res) => {
      const resultado = req.query.q
        ? await servicio.buscarRoles(req.query)
        : await servicio.listarRoles(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    buscarRoles: ejecutar(async (req, res) => {
      const resultado = await servicio.buscarRoles(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    obtenerRol: ejecutar(async (req, res) => {
      const resultado = await servicio.obtenerRol(Number(req.params.id));
      responderExito(res, resultado.data, resultado.meta);
    }),

    crearRol: ejecutar(async (req, res) => {
      responderExito(res, await servicio.crearRol(req.body, req.usuario), null, 201);
    }),

    actualizarRol: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.actualizarRol(Number(req.params.id), req.body, req.usuario)
      );
    }),

    eliminarRol: ejecutar(async (req, res) => {
      await servicio.eliminarRol(Number(req.params.id), req.usuario);
      res.status(204).end();
    }),

    listarPermisosDisponibles: ejecutar(async (req, res) => {
      const resultado = await servicio.listarPermisosDisponibles(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    asociarPermisos: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.asociarPermisos(Number(req.params.id), req.body.permisos, req.usuario),
        null,
        201
      );
    }),

    listarPermisosDeRol: ejecutar(async (req, res) => {
      const resultado = req.query.q
        ? await servicio.buscarPermisosDeRol(Number(req.params.id), req.query)
        : await servicio.listarPermisosDeRol(Number(req.params.id), req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    buscarPermisosDeRol: ejecutar(async (req, res) => {
      const resultado = await servicio.buscarPermisosDeRol(
        Number(req.params.id),
        req.query
      );
      responderExito(res, resultado.data, resultado.meta);
    }),

    retirarPermiso: ejecutar(async (req, res) => {
      await servicio.retirarPermiso(
        Number(req.params.id),
        Number(req.params.idPermiso),
        req.usuario
      );
      res.status(204).end();
    }),
  };
}

module.exports = crearControladorRoles;
