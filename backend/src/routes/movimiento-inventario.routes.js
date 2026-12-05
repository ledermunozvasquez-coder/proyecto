const express = require('express');
const repository = require('../repositories/movimiento-inventario.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioMovimientoInventario } = require('../services/movimiento-inventario.service');
const crearControladorMovimientoInventario = require('../controllers/movimiento-inventario.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/movimiento-inventario.validator');

function crearRutasMovimientoInventario(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioMovimientoInventario(repositorio);
  const controlador = crearControladorMovimientoInventario(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/movimientos-inventario',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/movimientos-inventario/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/movimientos-inventario',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/movimientos-inventario/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/movimientos-inventario/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasMovimientoInventario();
module.exports.crearRutasMovimientoInventario = crearRutasMovimientoInventario;
