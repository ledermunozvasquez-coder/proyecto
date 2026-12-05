const express = require('express');
const repository = require('../repositories/tipo-cliente.repository');
const rolesRepository = require('../repositories/roles.repository');
const { crearServicioTipoCliente } = require('../services/tipo-cliente.service');
const crearControladorTipoCliente = require('../controllers/tipo-cliente.controller');
const crearAutenticar = require('../middlewares/autenticar.middleware');
const crearRequerirAdministrador = require('../middlewares/requerir-administrador.middleware');
const validarCampos = require('../middlewares/validar-campos.middleware');
const validadores = require('../middlewares/tipo-cliente.validator');

function crearRutasTipoCliente(dependencias = {}) {
  const repositorio = dependencias.repository || repository;
  const repositorioRoles = dependencias.rolesRepository || rolesRepository;
  const router = express.Router();
  const servicio = crearServicioTipoCliente(repositorio);
  const controlador = crearControladorTipoCliente(servicio);
  const proteger = [
    crearAutenticar(dependencias.jwtSecret),
    crearRequerirAdministrador(repositorioRoles),
  ];

  router.get(
    '/tipo-clientes',
    ...proteger,
    validadores.validarPaginacion,
    validarCampos,
    controlador.listar
  );
  router.get(
    '/tipo-clientes/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.obtener
  );
  router.post(
    '/tipo-clientes',
    ...proteger,
    validadores.validarCrear,
    validarCampos,
    controlador.crear
  );
  router.put(
    '/tipo-clientes/:id',
    ...proteger,
    validadores.validarActualizar,
    validarCampos,
    controlador.actualizar
  );
  router.patch(
    '/tipo-clientes/:id/estado',
    ...proteger,
    validadores.validarCambiarEstado,
    validarCampos,
    controlador.cambiarEstado
  );
  router.delete(
    '/tipo-clientes/:id',
    ...proteger,
    validadores.validarId,
    validarCampos,
    controlador.eliminar
  );

  return router;
}

module.exports = crearRutasTipoCliente();
module.exports.crearRutasTipoCliente = crearRutasTipoCliente;
