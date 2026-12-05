const { responderExito } = require('../utils/respuesta-api');

function crearControladorCreditosAbonos(servicio) {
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
    listarCreditos: ejecutar(async (req, res) => {
      const resultado = await servicio.listarCreditos(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),
    obtenerCredito: ejecutar(async (req, res) => {
      const resultado = await servicio.obtenerCredito(
        req.params.id,
        req.query.id_vendedor_asignado
      );
      responderExito(res, resultado.data, resultado.meta);
    }),
    crearCredito: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.crearCredito(req.body, req.usuario),
        null,
        201
      );
    }),
    cambiarEstadoCredito: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.cambiarEstadoCredito(req.params.id, req.body.estado)
      );
    }),
    anularCredito: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.anularCredito(req.params.id, req.body)
      );
    }),
    listarCreditosPropios: ejecutar(async (req, res) => {
      const resultado = await servicio.listarCreditosPropios(
        req.usuario.id,
        req.query
      );
      responderExito(res, resultado.data, resultado.meta);
    }),
    registrarAbono: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.registrarAbono(req.params.id, req.body, req.usuario),
        null,
        201
      );
    }),
    registrarAbonoPropio: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.registrarAbonoPropio(
          req.usuario.id,
          req.params.id,
          req.body
        ),
        null,
        201
      );
    }),
    verificarAbono: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.verificarAbono(req.params.id, req.body)
      );
    }),
    listarAbonos: ejecutar(async (req, res) => {
      const resultado = await servicio.listarAbonos(req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),
    listarAbonosPropios: ejecutar(async (req, res) => {
      const resultado = await servicio.listarAbonosPropios(
        req.usuario.id,
        req.query
      );
      responderExito(res, resultado.data, resultado.meta);
    }),
    obtenerAbono: ejecutar(async (req, res) => {
      const resultado = await servicio.obtenerAbono(req.params.id, req.query);
      responderExito(res, resultado.data, resultado.meta);
    }),
    anularAbono: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.anularAbono(req.params.id, req.body)
      );
    }),
    generarPdfAbono: ejecutar(async (req, res) => {
      const archivo = await servicio.generarPdfAbono(req.params.id, req.query);
      res.type('application/pdf')
        .setHeader('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .status(200)
        .send(archivo.contenido);
    }),
    listarCreditosPorVencer: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.listarCreditosPorVencer(
          req.query.dias,
          req.query.id_vendedor_asignado
        )
      );
    }),
    enviarRecordatorio: ejecutar(async (req, res) => {
      responderExito(
        res,
        await servicio.enviarRecordatorio(
          req.params.id,
          req.query.id_vendedor_asignado
        )
      );
    }),
  };
}

module.exports = crearControladorCreditosAbonos;
