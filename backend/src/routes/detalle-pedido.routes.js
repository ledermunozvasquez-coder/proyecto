const express = require('express');
const repository = require('../repositories/detalle-pedido.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioDetallePedido } = require('../services/detalle-pedido.service');
const crearControladorDetallePedido = require('../controllers/detalle-pedido.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/detalle-pedido.validator');

function crearRutasDetallePedido(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioDetallePedido(repositorio);
  const controlador = crearControladorDetallePedido(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/detalle-pedidos',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/detalle-pedidos/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/detalle-pedidos',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/detalle-pedidos/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/detalle-pedidos/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasDetallePedido();
module.exports.crearRutasDetallePedido = crearRutasDetallePedido;
