const express = require('express');
const repository = require('../repositories/detalle-devolucion.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioDetalleDevolucion } = require('../services/detalle-devolucion.service');
const crearControladorDetalleDevolucion = require('../controllers/detalle-devolucion.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/detalle-devolucion.validator');

function crearRutasDetalleDevolucion(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioDetalleDevolucion(repositorio);
  const controlador = crearControladorDetalleDevolucion(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/detalle-devoluciones',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/detalle-devoluciones/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/detalle-devoluciones',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/detalle-devoluciones/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/detalle-devoluciones/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasDetalleDevolucion();
module.exports.crearRutasDetalleDevolucion = crearRutasDetalleDevolucion;
