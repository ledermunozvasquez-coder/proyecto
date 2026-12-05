const express = require('express');
const repository = require('../repositories/metodo-pago.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioMetodoPago } = require('../services/metodo-pago.service');
const crearControladorMetodoPago = require('../controllers/metodo-pago.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/metodo-pago.validator');

function crearRutasMetodoPago(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioMetodoPago(repositorio);
  const controlador = crearControladorMetodoPago(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/metodos-pago',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/metodos-pago/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/metodos-pago',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/metodos-pago/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/metodos-pago/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasMetodoPago();
module.exports.crearRutasMetodoPago = crearRutasMetodoPago;
