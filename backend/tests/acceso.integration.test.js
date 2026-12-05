const test = require('node:test');
const { before } = require('node:test');
const assert = require('node:assert/strict');
const repository = require('../src/repositories/acceso.repository');
const { assertSafeTestDatabase } = require('./helpers/integration-database');

before(() => {
  if (process.env.RUN_DB_INTEGRATION === '1') assertSafeTestDatabase();
});
test('consulta la cuenta semilla de acceso en MySQL', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const usuario = await repository.obtenerUsuarioPorCorreo(
    'admin@elhueco.com'
  );
  assert.ok(usuario);
  assert.equal(Number(usuario.estado), 1);
  assert.equal(usuario.correo, 'clara.benavidez12@gmail.com');
  assert.ok(typeof usuario.hash_contrasena === 'string');
});
