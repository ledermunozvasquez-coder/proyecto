const express = require('express');
const repository = require('../repositories/usuarios.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioUsuarios } = require('../services/usuarios.service');
const crearControladorUsuarios = require('../controllers/usuarios.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/usuarios.validator');

function crearRutasUsuarios(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioUsuarios(
    repositorio,
    dependencias.passwordHasher
  );
  const controlador = crearControladorUsuarios(servicio);
  const autenticar = crearAutenticar(dependencias.jwtSecret);
  const administrar = crearRequerirAdministrador(
    repositorioRoles,
    'Gestionar Usuarios'
  );

  router.get('/usuarios/me', autenticar, controlador.obtenerMiPerfil);
  router.put(
    '/usuarios/me',
    autenticar,
    validadores.validarPerfil,
    validarCampos,
    controlador.actualizarMiPerfil
  );

  router.get(
    '/usuarios',
    autenticar,
    administrar,
    validadores.validarFiltros,
    validarCampos,
    controlador.listar
  );
  router.post(
    '/usuarios',
    autenticar,
    administrar,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.get(
    '/usuarios/:id',
    autenticar,
    administrar,
    validadores.validarIdUsuario,
    validarCampos,
    controlador.obtener
  );
  router.put(
    '/usuarios/:id',
    autenticar,
    administrar,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.patch(
    '/usuarios/:id/estado',
    autenticar,
    administrar,
    validadores.validarCambioEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.delete(
    '/usuarios/:id',
    autenticar,
    administrar,
    validadores.validarIdUsuario,
    validarCampos,
    controlador.eliminar
  );

  router.get(
    '/reportes/usuarios',
    autenticar,
    administrar,
    validadores.validarReporte,
    validarCampos,
    controlador.generarReporte
  );

  return router;
}

module.exports = crearRutasUsuarios();
module.exports.crearRutasUsuarios = crearRutasUsuarios;
