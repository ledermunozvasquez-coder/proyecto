const express = require('express');
const repository = require('../repositories/detalle-venta.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioDetalleVenta } = require('../services/detalle-venta.service');
const crearControladorDetalleVenta = require('../controllers/detalle-venta.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/detalle-venta.validator');

function crearRutasDetalleVenta(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioDetalleVenta(repositorio);
  const controlador = crearControladorDetalleVenta(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/detalle-ventas',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/detalle-ventas/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/detalle-ventas',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/detalle-ventas/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/detalle-ventas/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasDetalleVenta();
module.exports.crearRutasDetalleVenta = crearRutasDetalleVenta;
