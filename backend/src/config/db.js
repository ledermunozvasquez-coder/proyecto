const mysql = require('mysql2/promise');
const entorno = require('./entorno');

const pool = mysql.createPool({
  host: entorno.dbHost,
  port: entorno.dbPort,
  user: entorno.dbUser,
  password: entorno.dbPassword,
  database: entorno.dbName,
  waitForConnections: true,
  connectionLimit: entorno.dbConnectionLimit,
  queueLimit: 0,
  // decimalNumbers: true, // opcional: devuelve DECIMAL como número en vez de string
});

async function probarConexion() {
  const conexion = await pool.getConnection();
  try {
    await conexion.execute('SELECT 1 AS prueba');
  } finally {
    conexion.release();
  }
}

async function cerrarPool() {
  await pool.end();
}

module.exports = {
  pool,
  probarConexion,
  cerrarPool,
};
