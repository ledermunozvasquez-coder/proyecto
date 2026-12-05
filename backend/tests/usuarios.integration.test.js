const test = require('node:test');
const { before } = require('node:test');
const assert = require('node:assert/strict');
const repository = require('../src/repositories/usuarios.repository');
const { assertSafeTestDatabase } = require('./helpers/integration-database');

before(() => {
  if (process.env.RUN_DB_INTEGRATION === '1') assertSafeTestDatabase();
});
test('consulta la lista de usuarios contra MySQL', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const resultado = await repository.listar({ page: 1, limit: 1 });
  assert.equal(resultado.meta.page, 1);
  assert.equal(resultado.meta.limit, 1);
  assert.ok(Array.isArray(resultado.data));
});
