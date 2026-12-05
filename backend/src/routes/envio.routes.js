const express = require('express');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirRol = require('../middlewares/requerir-rol.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/envio.validator');
const envioRepository = require('../repositories/envio.repository');
const rolesRepository = require('../repositories/roles.repository');
const pedidosRepository = require('../repositories/pedidos.repository');
const { crearServicioEnvio } = require('../services/envio.service');
const crearControladorEnvio = require('../controllers/envio.controller');
const ErrorAplicacion = require('../utils/error-aplicacion');

function crearRutasEnvio(dependencias = {}) {
  const repositorio = dependencias.repositorio || envioRepository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const repositorioPedidos = dependencias.pedidosRepository || pedidosRepository;
  const servicio = dependencias.service || crearServicioEnvio({
    repositorio,
  });
  const controlador = crearControladorEnvio(servicio);

  const router = express.Router();
  const autenticar = crearAutenticar(dependencias.jwtSecret);
  const bodega = crearRequerirRol(repositorioRoles, ['Administrador', 'Vendedor']);
  const proteger = [autenticar, bodega];
  const limitarCotizaciones = async (req, res, next) => {
    try {
      const idUsuario = Number(req.usuario.id);
      const esAdmin = await repositorioRoles.tieneRol(idUsuario, ['Administrador']);
      req.envioScope = esAdmin ? null : idUsuario;
      return next();
    } catch (error) {
      return next(error);
    }
  };
  const verificarPedidoAsignado = async (req, res, next) => {
    try {
      const idPedido = Number(req.params.id);
      if (!Number.isSafeInteger(idPedido) || idPedido < 1) return next();
      const idUsuario = Number(req.usuario.id);
      if (await repositorioRoles.tieneRol(idUsuario, ['Administrador'])) {
        return next();
      }
      const pedido = await repositorioPedidos.obtenerPorId(
        idPedido,
        undefined,
        { id_vendedor_asignado: idUsuario }
      );
      if (!pedido) {
        return next(new ErrorAplicacion('Pedido no encontrado', {
          statusCode: 404,
          code: 'PEDIDO_NO_ENCONTRADO',
        }));
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };

  router.get(
    '/envio/geocodificar',
    ...proteger,
    validadores.validarGeocodificar,
    validarCampos,
    controlador.geocodificar
  );

  router.get(
    '/envio/cotizar',
    ...proteger,
    validadores.validarCotizar,
    validarCampos,
    controlador.cotizar
  );

  router.get(
    '/envio/cotizaciones',
    ...proteger,
    limitarCotizaciones,
    validadores.validarListarCotizaciones,
    validarCampos,
    controlador.listarCotizaciones
  );

  router.post(
    '/pedidos/:id/cotizacion',
    ...proteger,
    verificarPedidoAsignado,
    validadores.validarRegistrarEnvio,
    validarCampos,
    controlador.registrarCotizacionEnPedido
  );

  return router;
}

module.exports = crearRutasEnvio();
module.exports.crearRutasEnvio = crearRutasEnvio;
