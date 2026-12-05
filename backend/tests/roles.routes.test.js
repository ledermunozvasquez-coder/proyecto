const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutasRoles = require('../src/routes/roles.routes').crearRutasRoles;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');

function crearRepositorio() {
  const roles = [{
    id_rol: 1,
    nombre: 'Administrador',
    descripcion: 'Rol base',
    estado: 'activo',
    id_usuario_creador: 1,
    permisos: [1],
  }];
  const permisos = [
    { id_permiso: 1, nombre: 'Gestionar Roles', descripcion: null, estado: 'activo' },
    { id_permiso: 2, nombre: 'Gestionar Compras', descripcion: null, estado: 'activo' },
  ];
  const relaciones = new Map([[1, [1]]]);
  const historial = [];
  return {
    async esAdministradorConPermiso(id, permiso) {
      return id === 1 && permiso === 'Gestionar Roles';
    },
    async ejecutarTransaccion(operacion) {
      return operacion({});
    },
    async listarPermisosDisponibles({ page, limit }) {
      return {
        data: permisos,
        meta: { page, limit, total: permisos.length },
      };
    },
    async listarRoles({ page, limit }) {
      return { data: roles, meta: { page, limit, total: roles.length } };
    },
    async obtenerRolPorId(id) {
      const rol = roles.find((item) => item.id_rol === id);
      return rol
        ? {
          ...rol,
          permisos: (relaciones.get(id) || [])
            .map((idPermiso) => permisos.find((item) => item.id_permiso === idPermiso)),
        }
        : null;
    },
    async listarPermisosDeRol({ idRol, page, limit }) {
      const data = (relaciones.get(idRol) || [])
        .map((idPermiso) => permisos.find((item) => item.id_permiso === idPermiso));
      return { data, meta: { page, limit, total: data.length } };
    },
    async obtenerPermisosPorIds(ids) {
      return permisos.filter((permiso) => ids.includes(permiso.id_permiso)
        && permiso.estado === 'activo');
    },
    async existeNombreRol(nombre, excluirId) {
      return roles.some((rol) => rol.nombre === nombre && rol.id_rol !== excluirId);
    },
    async insertarRol(rol) {
      const id = Math.max(...roles.map((item) => item.id_rol)) + 1;
      roles.push({
        id_rol: id,
        ...rol,
        id_usuario_creador: rol.idUsuarioCreador,
        permisos: [],
      });
      return id;
    },
    async insertarPermisosRol(id, ids) {
      relaciones.set(id, [...new Set([...(relaciones.get(id) || []), ...ids])]);
    },
    async obtenerRolBloqueado(id) {
      return roles.find((rol) => rol.id_rol === id) || null;
    },
    async contarUsuariosPorRol() {
      return 0;
    },
    async actualizarRol(id, valores) {
      Object.assign(roles.find((rol) => rol.id_rol === id), valores);
    },
    async cambiarEstadoRol(id, estado) {
      roles.find((rol) => rol.id_rol === id).estado = estado;
    },
    async obtenerIdsPermisosDeRol(id) {
      return [...(relaciones.get(id) || [])];
    },
    async registrarHistorial(entrada) {
      historial.push(entrada);
    },
    async eliminarPermisoRol(id, idPermiso) {
      relaciones.set(id, relaciones.get(id).filter((valor) => valor !== idPermiso));
    },
    async eliminarRol(id) {
      const index = roles.findIndex((rol) => rol.id_rol === id);
      roles.splice(index, 1);
      relaciones.delete(id);
    },
  };
}

test('rutas de Spec 001 aplican autenticación, permisos, validación y operaciones', async (t) => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutasRoles({
    repository: crearRepositorio(),
    jwtSecret: process.env.JWT_SECRET,
  }));
  app.use(manejarErrores);

  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  await new Promise((resolve) => server.once('listening', resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const admin = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const vendedor = jwt.sign({ sub: '2' }, process.env.JWT_SECRET);
  const adminHeaders = { Authorization: `Bearer ${admin}` };

  const sinToken = await fetch(`${baseUrl}/permisos`);
  assert.equal(sinToken.status, 401);

  const denegada = await fetch(`${baseUrl}/permisos`, {
    headers: { Authorization: `Bearer ${vendedor}` },
  });
  assert.equal(denegada.status, 403);

  const catalogo = await fetch(`${baseUrl}/permisos?page=2&limit=5&q=Roles`, {
    headers: adminHeaders,
  });
  assert.equal(catalogo.status, 200);
  assert.equal((await catalogo.json()).ok, true);

  for (const ruta of [
    '/roles?page=1',
    '/roles?q=vend',
    '/roles/1',
    '/roles/1/permisos',
    '/roles/1/permisos?q=1',
  ]) {
    const respuesta = await fetch(`${baseUrl}${ruta}`, { headers: adminHeaders });
    assert.equal(respuesta.status, 200, ruta);
    assert.equal((await respuesta.json()).ok, true);
  }

  const creado = await fetch(`${baseUrl}/roles`, {
    method: 'POST',
    headers: { ...adminHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Bodeguero',
      descripcion: 'Acceso de bodega',
      permisos: [1],
    }),
  });
  assert.equal(creado.status, 201);
  assert.equal((await creado.json()).data.nombre, 'Bodeguero');

  const duplicado = await fetch(`${baseUrl}/roles`, {
    method: 'POST',
    headers: { ...adminHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Bodeguero',
      descripcion: 'Acceso de bodega',
      permisos: [1],
    }),
  });
  assert.equal(duplicado.status, 409);

  const actualizado = await fetch(`${baseUrl}/roles/2`, {
    method: 'PUT',
    headers: { ...adminHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ descripcion: 'Acceso a inventario' }),
  });
  assert.equal(actualizado.status, 200);

  const permisoAsociado = await fetch(`${baseUrl}/roles/1/permisos`, {
    method: 'POST',
    headers: { ...adminHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ permisos: [2] }),
  });
  assert.equal(permisoAsociado.status, 201);

  const permisoRetirado = await fetch(`${baseUrl}/roles/1/permisos/1`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  assert.equal(permisoRetirado.status, 204);

  const eliminado = await fetch(`${baseUrl}/roles/2`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  assert.equal(eliminado.status, 204);
});
