const express = require('express');
const repository = require('../repositories/categorias.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioCategorias } = require('../services/categorias.service');
const crearControladorCategorias = require('../controllers/categorias.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/categorias.validator');

function crearRutasCategorias(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioCategorias(repositorio);
  const controlador = crearControladorCategorias(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles, 'Gestionar Productos'),
  ];

  router.get(
    '/categorias',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.post(
    '/categorias',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.get(
    '/categorias/:id',
    ...proteger,
    validadores.validarIdCategoria,
    validarCampos,
    controlador.obtener
  );
  router.patch(
    '/categorias/:id',
    ...proteger,
    validadores.validarActualizacion,
    validarCampos,
    controlador.actualizar
  );
  router.put(
    '/categorias/:id',
    ...proteger,
    validadores.validarActualizacion,
    validarCampos,
    controlador.actualizar
  );
  router.patch(
    '/categorias/:id/estado',
    ...proteger,
    validadores.validarCambioEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.delete(
    '/categorias/:id',
    ...proteger,
    validadores.validarIdCategoria,
    validarCampos,
    controlador.eliminar
  );
  router.get(
    '/categorias/:id/historial',
    ...proteger,
    validadores.validarIdCategoria,
    validarCampos,
    controlador.obtenerHistorial
  );
  router.post(
    '/categorias/:id/historial/:idHistorial/restauracion',
    ...proteger,
    validadores.validarIdHistorial,
    validarCampos,
    controlador.restaurarHistorial
  );

  return router;
}

module.exports = crearRutasCategorias();
module.exports.crearRutasCategorias = crearRutasCategorias;
