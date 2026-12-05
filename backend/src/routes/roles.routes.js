const express = require('express');
const repository = require('../repositories/roles.repository');
const { crearServicioRoles } = require('../services/roles.service');
const crearControladorRoles = require('../controllers/roles.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/roles.validator');

function crearRutasRoles(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const router = express.Router();
  const servicio = crearServicioRoles(repositorio);
  const controlador = crearControladorRoles(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorio),
  ];

  router.get('/roles', ...proteger, validadores.validarPaginacion, validarCampos, controlador.listarRoles);
  router.get('/roles/:id', ...proteger, validadores.validarIdRol, validarCampos, controlador.obtenerRol);
  router.post('/roles', ...proteger, validadores.validarCrearRol, validarCampos, controlador.crearRol);
  router.put('/roles/:id', ...proteger, validadores.validarActualizarRol, validarCampos, controlador.actualizarRol);
  router.delete('/roles/:id', ...proteger, validadores.validarIdRol, validarCampos, controlador.eliminarRol);
  router.get(
    '/permisos',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listarPermisosDisponibles
  );
  router.post(
    '/roles/:id/permisos',
    ...proteger,
    validadores.validarAsociarPermisos,
    validarCampos,
    controlador.asociarPermisos
  );
  router.get(
    '/roles/:id/permisos',
    ...proteger,
    validadores.validarListarPermisosDeRol,
    validarCampos,
    controlador.listarPermisosDeRol
  );
  router.delete(
    '/roles/:id/permisos/:idPermiso',
    ...proteger,
    validadores.validarRetirarPermiso,
    validarCampos,
    controlador.retirarPermiso
  );

  return router;
}

module.exports = crearRutasRoles();
module.exports.crearRutasRoles = crearRutasRoles;
