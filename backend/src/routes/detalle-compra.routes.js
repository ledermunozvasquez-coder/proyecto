const express = require('express');
const repository = require('../repositories/detalle-compra.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioDetalleCompra } = require('../services/detalle-compra.service');
const crearControladorDetalleCompra = require('../controllers/detalle-compra.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/detalle-compra.validator');

function crearRutasDetalleCompra(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioDetalleCompra(repositorio);
  const controlador = crearControladorDetalleCompra(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/detalle-compras',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/detalle-compras/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/detalle-compras',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/detalle-compras/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.delete(
    '/detalle-compras/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasDetalleCompra();
module.exports.crearRutasDetalleCompra = crearRutasDetalleCompra;
