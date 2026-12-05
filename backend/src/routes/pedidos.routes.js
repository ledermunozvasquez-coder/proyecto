const express = require('express');
const pedidosRepository = require('../repositories/pedidos.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioPedidos } = require('../services/pedidos.service');
const crearControladorPedidos = require('../controllers/pedidos.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirRol = require('../middlewares/requerir-rol.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/pedidos.validator');
const ErrorAplicacion = require('../utils/error-aplicacion');

function crearRutasPedidos(dependencias = {}) {
  const repositorio = dependencias.repository || pedidosRepository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const servicio = dependencias.service || crearServicioPedidos(
    repositorio,
    dependencias.inventory
  );
  const controlador = crearControladorPedidos(servicio);
  const router = express.Router();
  const autenticar = crearAutenticar(dependencias.jwtSecret);
  const rolesBodega = crearRequerirRol(
    repositorioRoles,
    ['Administrador', 'Vendedor']
  );
  const soloAdministrador = crearRequerirRol(
    repositorioRoles,
    ['Administrador']
  );
  const soloCliente = crearRequerirRol(repositorioRoles, ['Cliente']);
  const alcancePedido = async (req, res, next) => {
    try {
      const idUsuario = Number(req.usuario.id);
      if (await repositorioRoles.tieneRol(idUsuario, ['Administrador'])) {
        req.pedidoScope = {};
        return next();
      }
      if (await repositorioRoles.tieneRol(idUsuario, ['Vendedor'])) {
        req.pedidoScope = { id_vendedor_asignado: idUsuario };
        return next();
      }
      if (await repositorioRoles.tieneRol(idUsuario, ['Cliente'])) {
        req.pedidoScope = { id_cliente_usuario: idUsuario };
        return next();
      }
      return next(new ErrorAplicacion('Acceso denegado', {
        statusCode: 403,
        code: 'ACCESO_DENEGADO',
      }));
    } catch (error) {
      return next(error);
    }
  };
  const limitarPorVendedor = (req, res, next) => {
    repositorioRoles.tieneRol(Number(req.usuario.id), ['Vendedor'])
      .then((esVendedor) => {
        req.pedidoScope = esVendedor
          ? { id_vendedor_asignado: Number(req.usuario.id) }
          : {};
        next();
      })
      .catch(next);
  };
  const limitarCreacionAVendedor = async (req, res, next) => {
    try {
      if (await repositorioRoles.tieneRol(Number(req.usuario.id), ['Vendedor'])) {
        req.usuario.id_vendedor_asignado = Number(req.usuario.id);
      }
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
      const pedido = await repositorio.obtenerPorId(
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
    '/reportes/pedidos',
    autenticar,
    soloAdministrador,
    validadores.validarReporte,
    validarCampos,
    controlador.generarReporte
  );
  router.post(
    '/clientes/me/pedidos',
    autenticar,
    soloCliente,
    validadores.validarCrearPropio,
    validarCampos,
    controlador.crearPropio
  );
  router.get(
    '/clientes/me/pedidos',
    autenticar,
    soloCliente,
    validadores.validarPaginacionPropia,
    validarCampos,
    controlador.listarPropios
  );
  router.get(
    '/pedidos/por-vencer',
    autenticar,
    rolesBodega,
    limitarPorVendedor,
    validadores.validarPorVencer,
    validarCampos,
    controlador.listarPorVencer
  );
  router.get(
    '/pedidos',
    autenticar,
    alcancePedido,
    validadores.validarListar,
    validarCampos,
    controlador.listar
  );
  router.post(
    '/pedidos',
    autenticar,
    rolesBodega,
    limitarCreacionAVendedor,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.post(
    '/pedidos/:id/productos',
    autenticar,
    rolesBodega,
    verificarPedidoAsignado,
    validadores.validarAgregarProducto,
    validarCampos,
    controlador.agregarProducto
  );
  router.delete(
    '/pedidos/:id/productos/:idProducto',
    autenticar,
    rolesBodega,
    verificarPedidoAsignado,
    validadores.validarQuitarProducto,
    validarCampos,
    controlador.quitarProducto
  );
  router.patch(
    '/pedidos/:id/estado',
    autenticar,
    rolesBodega,
    verificarPedidoAsignado,
    validadores.validarCambioEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.patch(
    '/pedidos/:id/anulacion',
    autenticar,
    rolesBodega,
    verificarPedidoAsignado,
    validadores.validarAnular,
    validarCampos,
    controlador.anular
  );
  router.get(
    '/pedidos/:id/pdf',
    autenticar,
    alcancePedido,
    validadores.validarIdPedido,
    validarCampos,
    controlador.generarPdf
  );
  router.patch(
    '/pedidos/:id/envio',
    autenticar,
    rolesBodega,
    verificarPedidoAsignado,
    validadores.validarEnvio,
    validarCampos,
    controlador.enviar
  );
  router.get(
    '/pedidos/:id',
    autenticar,
    alcancePedido,
    validadores.validarIdPedido,
    validarCampos,
    controlador.obtener
  );

  return router;
}

module.exports = crearRutasPedidos();
module.exports.crearRutasPedidos = crearRutasPedidos;
