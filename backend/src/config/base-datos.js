const db = require('./db');

module.exports = {
  pool: db.pool,
  cerrarPool: db.cerrarPool,
};
