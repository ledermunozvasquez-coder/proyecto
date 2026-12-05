const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutasUsuarios = require('../src/routes/usuarios.routes').crearRutasUsuarios;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');

test('rutas de usuarios validan autenticación, permisos, datos y perfil propio', async (t) => {
  const repository = {
    async esAdministradorConPermiso(id, permiso) {
      return id === 1 && permiso === 'Gestionar Usuarios';
    },
    async existeRol(id) {
      return id === 2;
    },
    async crear(datos) {
      assert.match(datos.contrasena, /^\$2b\$10\$/);
      return {
        id_usuario: 3,
        primer_nombre: datos.primer_nombre,
        primer_apellido: datos.primer_apellido,
        tipo_documento: datos.tipo_documento,
        documento: datos.documento,
        correo: datos.correo,
        celular: datos.celular,
        direccion: datos.direccion,
        id_rol: datos.id_rol,
        rol: 'Vendedor',
        estado: 1,
      };
    },
    async obtenerPorId(id) {
      return id === 1
        ? {
          id_usuario: 1,
          primer_nombre: 'Dueña',
          primer_apellido: 'Hueco',
          tipo_documento: 'CC',
          documento: '12345678',
          correo: 'duena@example.com',
          celular: '3001234567',
          direccion: 'Calle 1',
          id_rol: 1,
          rol: 'Administrador',
          estado: 1,
        }
        : null;
    },
    async actualizar(id, datos) {
      return {
        id_usuario: id,
        primer_nombre: datos.primer_nombre || 'Dueña',
        primer_apellido: datos.primer_apellido || 'Hueco',
        tipo_documento: 'CC',
        documento: '12345678',
        correo: datos.correo || 'duena@example.com',
        celular: datos.celular || '3001234567',
        direccion: datos.direccion || 'Calle 1',
        id_rol: 1,
        rol: 'Administrador',
        estado: 1,
      };
    },
    async listarParaReporte() {
      return {
        data: [{
          id_usuario: 1,
          primer_nombre: 'Dueña',
          primer_apellido: 'Hueco',
          tipo_documento: 'CC',
          documento: '12345678',
          correo: 'duena@example.com',
          celular: '3001234567',
          direccion: 'Calle 1',
          id_rol: 1,
          rol: 'Administrador',
          estado: 1,
        }],
        totales: { total: 1, activos: 1, inactivos: 0 },
      };
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutasUsuarios({
    repository,
    rolesRepository: repository,
    jwtSecret: process.env.JWT_SECRET,
    passwordHasher: {
      async hash() {
        return '$2b$10$test-hash';
      },
    },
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
  const headersAdmin = { Authorization: `Bearer ${admin}` };
  const sinToken = await fetch(`${baseUrl}/usuarios`);
  assert.equal(sinToken.status, 401);

  const denegada = await fetch(`${baseUrl}/usuarios`, {
    headers: { Authorization: `Bearer ${vendedor}` },
  });
  assert.equal(denegada.status, 403);

  const datosInvalidos = await fetch(`${baseUrl}/usuarios`, {
    method: 'POST',
    headers: { ...headersAdmin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo: 'no-es-correo' }),
  });
  assert.equal(datosInvalidos.status, 422);
  assert.equal((await datosInvalidos.json()).error.code, 'VALIDACION_FALLIDA');

  const creado = await fetch(`${baseUrl}/usuarios`, {
    method: 'POST',
    headers: { ...headersAdmin, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Ana',
      apellido: 'Pérez',
      tipo_documento: 'CC',
      documento: '12345678',
      correo: 'ana@example.com',
      celular: '3001234567',
      direccion: 'Calle 1',
      contrasena: 'Password!',
      id_rol: 2,
    }),
  });
  assert.equal(creado.status, 201);
  const cuerpoCreado = await creado.json();
  assert.equal(cuerpoCreado.ok, true);
  assert.equal(Object.hasOwn(cuerpoCreado.data, 'contrasena'), false);
  assert.deepEqual(cuerpoCreado.meta, null);

  const invalida = await fetch(`${baseUrl}/usuarios?page=0`, {
    headers: headersAdmin,
  });
  assert.equal(invalida.status, 422);

  const perfilProhibido = await fetch(`${baseUrl}/usuarios/me`, {
    method: 'PUT',
    headers: { ...headersAdmin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_rol: 2 }),
  });
  assert.equal(perfilProhibido.status, 403);

  const perfil = await fetch(`${baseUrl}/usuarios/me`, { headers: headersAdmin });
  assert.equal(perfil.status, 200);
  assert.equal((await perfil.json()).data.id_usuario, 1);

  const formatoInvalido = await fetch(`${baseUrl}/reportes/usuarios?formato=csv`, {
    headers: headersAdmin,
  });
  assert.equal(formatoInvalido.status, 422);

  const pdf = await fetch(`${baseUrl}/reportes/usuarios?formato=pdf`, {
    headers: headersAdmin,
  });
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get('content-type'), /application\/pdf/);
  assert.match(pdf.headers.get('content-disposition'), /usuarios\.pdf/);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});
