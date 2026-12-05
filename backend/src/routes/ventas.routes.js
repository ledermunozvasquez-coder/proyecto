const express = require('express');
const ventasRepository = require('../repositories/ventas.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioVentas } = require('../services/ventas.service');
const crearControladorVentas = require('../controllers/ventas.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirRol = require('../middlewares/requerir-rol.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/ventas.validator');

function crearRutasVentas(dependencias = {}) {
  const repositorio = dependencias.repository || ventasRepository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const servicio = dependencias.service || crearServicioVentas(
    repositorio,
    dependencias.generadoresReportes,
    dependencias.inventory
  );
  const controlador = crearControladorVentas(servicio);
  const router = express.Router();
  const autenticar = crearAutenticar(dependencias.jwtSecret);
  const rolesBodega = crearRequerirRol(
    repositorioRoles,
    ['Administrador', 'Vendedor']
  );
  const permisosAdmin = crearRequerirAdministrador(
    repositorioRoles,
    'Gestionar Ventas'
  );

  router.get(
    '/reportes/ventas',
    autenticar,
    permisosAdmin,
    validadores.validarReporte,
    validarCampos,
    controlador.generarReporte
  );
  router.post(
    '/ventas',
    autenticar,
    rolesBodega,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.get(
    '/ventas',
    autenticar,
    rolesBodega,
    validadores.validarListado,
    validarCampos,
    controlador.listar
  );
  router.patch(
    '/ventas/:id/confirmacion',
    autenticar,
    rolesBodega,
    validadores.validarIdVenta,
    validarCampos,
    controlador.confirmar
  );
  router.get(
    '/ventas/:id/comprobante.pdf',
    autenticar,
    rolesBodega,
    validadores.validarIdVenta,
    validarCampos,
    controlador.generarComprobante
  );
  router.post(
    '/ventas/:id/productos',
    autenticar,
    rolesBodega,
    validadores.validarAgregarProducto,
    validarCampos,
    controlador.agregarProducto
  );
  router.delete(
    '/ventas/:id/productos/:idProducto',
    autenticar,
    rolesBodega,
    validadores.validarQuitarProducto,
    validarCampos,
    controlador.quitarProducto
  );
  router.patch(
    '/ventas/:id/anulacion',
    autenticar,
    permisosAdmin,
    validadores.validarAnular,
    validarCampos,
    controlador.anular
  );
  router.get(
    '/ventas/:id',
    autenticar,
    rolesBodega,
    validadores.validarIdVenta,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/pedidos/:id/venta',
    autenticar,
    rolesBodega,
    validadores.validarIdPedido,
    validarCampos,
    controlador.facturarPedido
  );

  return router;
}

module.exports = crearRutasVentas();
module.exports.crearRutasVentas = crearRutasVentas;
