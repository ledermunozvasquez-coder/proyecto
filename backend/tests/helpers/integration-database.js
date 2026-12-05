const entorno = require('../../src/config/entorno');

function assertSafeTestDatabase() {
  if (entorno.nodeEnv !== 'test') {
    throw new Error('Las pruebas MySQL requieren NODE_ENV=test');
  }
  if (!entorno.dbName.toLowerCase().endsWith('_test')) {
    throw new Error('Las pruebas MySQL requieren DB_NAME con sufijo _test');
  }
  if (process.env.ALLOW_DB_INTEGRATION !== 'YES') {
    throw new Error('Defina ALLOW_DB_INTEGRATION=YES para habilitar pruebas MySQL');
  }
}

module.exports = { assertSafeTestDatabase };
