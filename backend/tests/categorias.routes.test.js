const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutasCategorias = require('../src/routes/categorias.routes').crearRutasCategorias;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');

test('rutas de categorías aplican permiso, validación y bloqueos documentados', async (t) => {
  const repository = {
    async esAdministradorConPermiso(id, permiso) {
      return id === 1 && permiso === 'Gestionar Productos';
    },
    async listar({ page, limit }) {
      return {
        data: [{
          id_categoria: 1,
          nombre: 'Jeans',
          descripcion: 'Pantalones',
          fecha_creacion: '2026-09-01',
          fecha_actualizacion: null,
          estado: 1,
          cantidad_productos: 0,
        }],
        meta: { page, limit, total: 1 },
      };
    },
    async existeNombre() {
      return false;
    },
    async crear() {
      return {
        id_categoria: 2,
        nombre: 'Dama',
        descripcion: 'Ropa de dama',
        fecha_creacion: '2026-09-01',
        fecha_actualizacion: null,
        estado: 1,
        cantidad_productos: 0,
      };
    },
    async obtenerPorId(id) {
      return id > 0
        ? {
          id_categoria: id,
          nombre: 'Jeans',
          descripcion: 'Pantalones',
          fecha_creacion: '2026-09-01',
          fecha_actualizacion: null,
          estado: 1,
          cantidad_productos: 0,
          productos: [],
        }
        : null;
    },
    async actualizarEstado(id, estado) {
      return {
        id_categoria: id,
        nombre: 'Jeans',
        descripcion: 'Pantalones',
        fecha_creacion: '2026-09-01',
        fecha_actualizacion: '2026-09-02',
        estado,
        cantidad_productos: 0,
      };
    },
    async contarProductos(id) {
      return id === 2 ? 1 : 0;
    },
    async eliminar() {
      return true;
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutasCategorias({
    repository,
    rolesRepository: repository,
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

  assert.equal((await fetch(`${baseUrl}/categorias`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/categorias`, {
    headers: { Authorization: `Bearer ${vendedor}` },
  })).status, 403);

  const listado = await fetch(`${baseUrl}/categorias?q=jean`, {
    headers: { Authorization: `Bearer ${admin}` },
  });
  assert.equal(listado.status, 200);
  assert.equal((await listado.json()).data[0].nombre, 'Jeans');

  const creada = await fetch(`${baseUrl}/categorias`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${admin}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ nombre: 'Dama', descripcion: 'Ropa de dama' }),
  });
  assert.equal(creada.status, 201);

  const invalida = await fetch(`${baseUrl}/categorias`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${admin}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ nombre: '' }),
  });
  assert.equal(invalida.status, 422);

  const parentNoDisponible = await fetch(`${baseUrl}/categorias`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${admin}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      nombre: 'Shorts',
      descripcion: 'Pantalones cortos',
      id_categoria_padre: 1,
    }),
  });
  assert.equal(parentNoDisponible.status, 501);

  const conProductos = await fetch(`${baseUrl}/categorias/2`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${admin}` },
  });
  assert.equal(conProductos.status, 409);

  const historial = await fetch(`${baseUrl}/categorias/1/historial`, {
    headers: { Authorization: `Bearer ${admin}` },
  });
  assert.equal(historial.status, 501);
});
