const test = require('node:test');
const { before } = require('node:test');
const assert = require('node:assert/strict');
const repository = require('../src/repositories/indicadores.repository');
const { assertSafeTestDatabase } = require('./helpers/integration-database');

before(() => {
  if (process.env.RUN_DB_INTEGRATION === '1') assertSafeTestDatabase();
});
test('consulta indicadores físicos contra MySQL', {
  skip: process.env.RUN_DB_INTEGRATION !== '1',
}, async () => {
  const ventas = await repository.consultarPeriodo({
    desde: '2026-01-01',
    hasta: '2027-01-01',
  });
  const categorias = await repository.listarExistenciasPorCategoria();
  assert.equal(typeof ventas.total_ventas, 'number');
  assert.ok(Array.isArray(categorias));
});
