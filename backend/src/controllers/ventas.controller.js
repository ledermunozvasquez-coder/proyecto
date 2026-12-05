const { responderExito } = require('../utils/respuesta-api');

function crearControladorVentas(servicio) {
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
      const resultado = await servicio.obtener(req.params.id);
      responderExito(res, resultado.data, resultado.meta);
    }),

    generarReporte: ejecutar(async (req, res) => {
      const archivo = await servicio.generarReporte(req.query);
      res.type(archivo.tipo)
        .setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .status(200)
        .send(archivo.contenido);
    }),

    crear: ejecutar(async (req, res) => {
      const resultado = await servicio.crear(req.body, req.usuario);
      responderExito(res, resultado.data, resultado.meta, 201);
    }),

    confirmar: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.confirmar(req.params.id, req.usuario)
      );
    }),

    generarComprobante: ejecutar(async (req, res) => {
      const archivo = await servicio.generarComprobante(req.params.id);
      res.type('application/pdf')
        .setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .status(200)
        .send(archivo.contenido);
    }),

    agregarProducto: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.agregarProducto(req.params.id, req.body, req.usuario)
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

    anular: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.anular(req.params.id, req.body, req.usuario)
      );
    }),

    facturarPedido: ejecutar(async (req, res) => {
      const resultado = await servicio.facturarPedido(req.params.id, req.usuario);
      responderExito(res, resultado.data, resultado.meta, 201);
    }),
  };
}

module.exports = crearControladorVentas;
