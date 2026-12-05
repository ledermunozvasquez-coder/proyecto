const express = require('express');
const repository = require('../repositories/devolucion.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioDevolucion } = require('../services/devolucion.service');
const crearControladorDevolucion = require('../controllers/devolucion.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/devolucion.validator');

function crearRutasDevolucion(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioDevolucion(repositorio);
  const controlador = crearControladorDevolucion(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/devoluciones',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/devoluciones/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/devoluciones',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/devoluciones/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.patch(
    '/devoluciones/:id/estado',
    ...proteger,
    validadores.validarCambiarEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.delete(
    '/devoluciones/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasDevolucion();
module.exports.crearRutasDevolucion = crearRutasDevolucion;
