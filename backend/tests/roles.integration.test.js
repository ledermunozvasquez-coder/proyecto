const test = require('node:test');
const { before } = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'integration-only-secret-for-tests-32chars';

const jwt = require('jsonwebtoken');
const app = require('../src/config/app');
const entorno = require('../src/config/entorno');
const { pool, cerrarPool } = require('../src/config/base-datos');
const { assertSafeTestDatabase } = require('./helpers/integration-database');

before(() => {
  if (process.env.RUN_DB_INTEGRATION === '1') assertSafeTestDatabase();
});
test('Spec 001 opera contra MySQL con la migración de roles aplicada', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async (t) => {
  const [administradores] = await pool.execute(
    `SELECT u.id
     FROM Usuario u
     INNER JOIN ROL r ON r.id = u.ROL_id
     INNER JOIN ROLES_has_Permisos rp ON rp.ROL_id = r.id
     INNER JOIN Permisos p ON p.id = rp.Permisos_id
     WHERE u.estado = 1
       AND r.estado = 'activo'
       AND p.estado = 'activo'
       AND r.nombre = ?
       AND p.nombre = ?
     ORDER BY u.id
     LIMIT 1`,
    ['Administrador', 'Gestionar Roles']
  );
  assert.ok(administradores.length > 0, 'Se requiere un Administrador semilla activo');

  const tokenAdmin = jwt.sign(
    { sub: String(administradores[0].id) },
    entorno.jwtSecret,
    { expiresIn: '1h' }
  );
  const server = app.listen(0);
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await cerrarPool();
  });
  await new Promise((resolve) => server.once('listening', resolve));

  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const headers = { Authorization: `Bearer ${tokenAdmin}` };
  const permisosRespuesta = await fetch(`${baseUrl}/permisos?page=1&limit=100`, { headers });
  assert.equal(permisosRespuesta.status, 200);
  const permisos = (await permisosRespuesta.json()).data;
  assert.ok(permisos.length >= 2, 'Se requieren dos permisos activos para probar asociaciones');

  const nombre = `Integracion${Date.now().toString().slice(-8)}`;
  let idRol;
  let eliminado = false;
  try {
    const crear = await fetch(`${baseUrl}/roles`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre,
        descripcion: 'Rol temporal de integración',
        permisos: [permisos[0].id_permiso],
      }),
    });
    assert.equal(crear.status, 201);
    idRol = (await crear.json()).data.id_rol;

    const asociar = await fetch(`${baseUrl}/roles/${idRol}/permisos`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ permisos: [permisos[1].id_permiso] }),
    });
    assert.equal(asociar.status, 201);

    const retirar = await fetch(
      `${baseUrl}/roles/${idRol}/permisos/${permisos[0].id_permiso}`,
      { method: 'DELETE', headers }
    );
    assert.equal(retirar.status, 204);

    const actualizar = await fetch(`${baseUrl}/roles/${idRol}`, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ descripcion: 'Descripción actualizada en integración' }),
    });
    assert.equal(actualizar.status, 200);

    const inactivar = await fetch(`${baseUrl}/roles/${idRol}/estado`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: 'inactivo' }),
    });
    assert.equal(inactivar.status, 200);

    const borrar = await fetch(`${baseUrl}/roles/${idRol}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(borrar.status, 204);
    eliminado = true;
  } finally {
    if (idRol && !eliminado) {
      const borrar = await fetch(`${baseUrl}/roles/${idRol}`, {
        method: 'DELETE',
        headers,
      });
      assert.equal(borrar.status, 204, 'Debe limpiar el rol temporal de integración');
    }
  }
});
