const express = require('express');
const repository = require('../repositories/impuesto.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioImpuesto } = require('../services/impuesto.service');
const crearControladorImpuesto = require('../controllers/impuesto.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/impuesto.validator');

function crearRutasImpuesto(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioImpuesto(repositorio);
  const controlador = crearControladorImpuesto(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/impuestos',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/impuestos/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/impuestos',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/impuestos/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.patch(
    '/impuestos/:id/estado',
    ...proteger,
    validadores.validarCambiarEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.delete(
    '/impuestos/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasImpuesto();
module.exports.crearRutasImpuesto = crearRutasImpuesto;
