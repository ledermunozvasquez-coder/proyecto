const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const repository = require('../src/repositories/roles.repository');

test('listarRoles busca por nombre o descripción y pagina con parámetros SQL', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      return sql.includes('COUNT(*)')
        ? [[{ total: 1 }]]
        : [[{
          id_rol: 2,
          nombre: 'Vendedor',
          fecha_creacion: '2026-09-01',
          fecha_actualizacion: null,
        }]];
    },
  };

  const resultado = await repository.listarRoles({
    page: 1,
    limit: 10,
    q: 'vend',
  }, connection);

  assert.equal(resultado.data[0].nombre, 'Vendedor');
  assert.deepEqual(llamadas[0].parametros, ['%vend%', 10, 0]);
  assert.deepEqual(llamadas[1].parametros, ['%vend%']);
  assert.match(llamadas[0].sql, /nombre LIKE \?/);
});

test('listarPermisosDeRol filtra por id o nombre sin interpolar la búsqueda', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      return sql.includes('COUNT(*)')
        ? [[{ total: 1 }]]
        : [[{ id_permiso: 5, nombre: 'Gestionar Ventas' }]];
    },
  };

  const resultado = await repository.listarPermisosDeRol({
    idRol: 1,
    page: 2,
    limit: 5,
    q: '5',
  }, connection);

  assert.equal(resultado.data[0].id_permiso, 5);
  assert.deepEqual(llamadas[0].parametros, [1, 5, '%5%', 5, 5]);
  assert.match(llamadas[0].sql, /p\.id = \? OR p\.nombre LIKE \?/);
});

test('listarPermisosDisponibles usa filtros y paginación parametrizados', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      if (sql.includes('COUNT(*)')) {
        return [[{ total: '12' }]];
      }
      return [[{
        id_permiso: 4,
        nombre: 'Gestionar Roles',
        fecha_creacion: '2026-09-01',
        fecha_actualizacion: null,
      }]];
    },
  };

  const resultado = await repository.listarPermisosDisponibles({
    page: 2,
    limit: 5,
    q: 'Roles%',
  }, connection);

  assert.deepEqual(resultado, {
    data: [{
      id_permiso: 4,
      nombre: 'Gestionar Roles',
      fecha_creacion: '2026-09-01',
      fecha_actualizacion: null,
    }],
    meta: { page: 2, limit: 5, total: 12 },
  });
  assert.deepEqual(llamadas[0].parametros, ['%Roles%%', 5, 5]);
  assert.deepEqual(llamadas[1].parametros, ['%Roles%%']);
  assert.match(llamadas[0].sql, /LIMIT \? OFFSET \?/);
});

test('esAdministradorConPermiso consulta usuario activo, rol y permiso con parámetros', async () => {
  let llamada;
  const connection = {
    async execute(sql, parametros) {
      llamada = { sql, parametros };
      return [[{ id: 8 }]];
    },
  };

  assert.equal(
    await repository.esAdministradorConPermiso(8, 'Gestionar Roles', connection),
    true
  );
  assert.deepEqual(llamada.parametros, [8, 'Administrador', 'Gestionar Roles']);
  assert.match(llamada.sql, /u\.estado = 1/);
});

test('tienePermiso comprueba permiso asignado a usuario activo con parámetros', async () => {
  let llamada;
  const connection = {
    async execute(sql, parametros) {
      llamada = { sql, parametros };
      return [[{ id: 8 }]];
    },
  };

  assert.equal(await repository.tienePermiso(8, 'Gestionar Compras', connection), true);
  assert.deepEqual(llamada.parametros, [8, 'Gestionar Compras']);
  assert.match(llamada.sql, /u\.estado = 1/);
  assert.doesNotMatch(llamada.sql, /r\.nombre =/);
  assert.doesNotMatch(llamada.sql, /r\.estado/);
  assert.doesNotMatch(llamada.sql, /p\.estado/);
});

test('tieneRol limita acceso a roles permitidos mediante parámetros', async () => {
  let llamada;
  const connection = {
    async execute(sql, parametros) {
      llamada = { sql, parametros };
      return [[{ id: 8 }]];
    },
  };

  assert.equal(await repository.tieneRol(8, ['Administrador', 'Vendedor'], connection), true);
  assert.deepEqual(llamada.parametros, [8, 'Administrador', 'Vendedor']);
  assert.match(llamada.sql, /r\.nombre IN \(\?, \?\)/);
  assert.match(llamada.sql, /u\.estado = 1/);
  assert.doesNotMatch(llamada.sql, /r\.estado/);
  assert.equal(await repository.tieneRol(8, [], connection), false);
});

test('registrarHistorial serializa valores JSON y parametriza los datos', async () => {
  let llamada;
  const connection = {
    async execute(sql, parametros) {
      llamada = { sql, parametros };
      return [{ affectedRows: 1 }];
    },
  };

  await repository.registrarHistorial({
    entidad: 'ROL',
    idRegistro: 4,
    accion: 'ACTUALIZAR',
    valoresAnteriores: { nombre: 'Bodega' },
    valoresNuevos: { nombre: 'Almacén' },
    idUsuario: 8,
  }, connection);

  assert.deepEqual(llamada.parametros, [
    'ROL',
    4,
    'ACTUALIZAR',
    '{"nombre":"Bodega"}',
    '{"nombre":"Almacén"}',
    8,
  ]);
  assert.match(llamada.sql, /INSERT INTO HistorialCambios/);
});

test('ejecutarTransaccion confirma y libera, o revierte ante errores', async () => {
  const eventos = [];
  const conexion = {
    async beginTransaction() { eventos.push('begin'); },
    async commit() { eventos.push('commit'); },
    async rollback() { eventos.push('rollback'); },
    release() { eventos.push('release'); },
  };
  const baseDatos = { async getConnection() { return conexion; } };

  assert.equal(
    await repository.ejecutarTransaccion(async () => 'ok', baseDatos),
    'ok'
  );
  assert.deepEqual(eventos, ['begin', 'commit', 'release']);

  eventos.length = 0;
  await assert.rejects(
    repository.ejecutarTransaccion(async () => {
      throw new Error('fallo');
    }, baseDatos),
    /fallo/
  );
  assert.deepEqual(eventos, ['begin', 'rollback', 'release']);
});
