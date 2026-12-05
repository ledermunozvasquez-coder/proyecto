const { responderExito } = require('../utils/respuesta-api');

function crearControladorPedidos(servicio) {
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
      const resultado = await servicio.listar({
        ...req.query,
        ...req.pedidoScope,
      });
      responderExito(res, resultado.data, resultado.meta);
    }),

    listarPropios: ejecutar(async (req, res) => {
      const resultado = await servicio.listarPropios(req.usuario.id, req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),

    obtener: ejecutar(async (req, res) => {
      const resultado = await servicio.obtener(req.params.id, {
        ...req.query,
        ...req.pedidoScope,
      });
      responderExito(res, resultado.data, resultado.meta);
    }),

    crear: ejecutar(async (req, res) => {
      const resultado = await servicio.crear(
        req.body,
        req.usuario,
      );
      responderExito(res, resultado.data, resultado.meta, 201);
    }),

    crearPropio: ejecutar(async (req, res) => {
      const resultado = await servicio.crearPropio(req.usuario.id, req.body);
      responderExito(res, resultado.data, resultado.meta, 201);
    }),

    agregarProducto: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.agregarProducto(
          req.params.id,
          req.body,
          req.usuario
        )
      );
    }),

    quitarProducto: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.quitarProducto(
          req.params.id,
          req.params.idProducto,
          req.usuario
        )
      );
    }),

    cambiarEstado: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.cambiarEstado(
          req.params.id,
          req.body.estado,
          req.usuario
        )
      );
    }),

    anular: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.anular(req.params.id, req.body, req.usuario)
      );
    }),

    generarPdf: ejecutar(async (req, res) => {
      const archivo = await servicio.generarPdf(req.params.id, {
        ...req.query,
        ...req.pedidoScope,
      });
      res.type('application/pdf')
        .setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .status(200)
        .send(archivo.contenido);
    }),

    listarPorVencer: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.listarPorVencer(
          req.query.horas,
          req.pedidoScope && req.pedidoScope.id_vendedor_asignado
        )
      );
    }),

    enviar: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.enviar(req.params.id, req.body, req.usuario)
      );
    }),

    generarReporte: ejecutar(async (req, res) => {
      const archivo = await servicio.generarReporte(req.query, req.usuario);
      res.type(archivo.tipo)
        .setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .status(200)
        .send(archivo.contenido);
    }),
  };
}

module.exports = crearControladorPedidos;
