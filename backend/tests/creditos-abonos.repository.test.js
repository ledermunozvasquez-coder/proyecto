const test = require('node:test');
const assert = require('node:assert/strict');
const repository = require('../src/repositories/creditos-abonos.repository');

test('listarCreditos aplica filtros y una ordenación con columnas permitidas', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      return sql.includes('COUNT(*)')
        ? [[{ total: '2' }]]
        : [[{ id_credito: 1 }]];
    },
  };
  const resultado = await repository.listarCreditos({
    page: 2,
    limit: 5,
    q: 'Tienda',
    estado: 'Vigente',
    sort: 'valor',
    order: 'asc',
  }, connection);

  assert.equal(resultado.data[0].id_credito, 1);
  assert.deepEqual(resultado.meta, { page: 2, limit: 5, total: 2 });
  assert.deepEqual(llamadas[0].parametros, [
    ...Array(9).fill('%Tienda%'),
    'Vigente',
    5,
    5,
  ]);
  assert.deepEqual(llamadas[1].parametros, [
    ...Array(9).fill('%Tienda%'),
    'Vigente',
  ]);
  assert.match(llamadas[0].sql, /ORDER BY cr\.cupo_maximo ASC, cr\.id DESC/);
});

test('obtenerCreditoPorId trae abonos y pedidos asociados al crédito', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      if (sql.includes('FROM Pedidos p')) {
        return [[{ id_pedido: 7, total: '500', total_abonado: '100' }]];
      }
      if (sql.includes('FROM Abonos')) return [[{ id_abono: 2, monto: '100' }]];
      return [[{ id_credito: 9, cupo_maximo: '500' }]];
    },
  };
  const credito = await repository.obtenerCreditoPorId(9, connection);

  assert.equal(credito.abonos[0].id_abono, 2);
  assert.equal(credito.pedidos[0].id_pedido, 7);
  assert.deepEqual(llamadas.map((llamada) => llamada.parametros), [
    [9],
    [9],
    [9],
  ]);
});

test('listarAbonos filtra cliente, texto y fechas mediante parámetros', async () => {
  const llamadas = [];
  const connection = {
    async execute(sql, parametros) {
      llamadas.push({ sql, parametros });
      return sql.includes('COUNT(*)')
        ? [[{ total: '1' }]]
        : [[{ id_abono: 5, monto: '200' }]];
    },
  };
  const resultado = await repository.listarAbonos({
    page: 1,
    limit: 10,
    q: '200',
    cliente: '890123456',
    desde: '2026-09-01',
    hasta: '2026-09-30',
  }, connection);

  assert.equal(resultado.data[0].id_abono, 5);
  assert.deepEqual(resultado.meta, { page: 1, limit: 10, total: 1 });
  assert.deepEqual(llamadas[0].parametros, [
    ...Array(9).fill('%200%'),
    890123456,
    '890123456',
    '2026-09-01',
    '2026-09-30',
    10,
    0,
  ]);
  assert.deepEqual(llamadas[1].parametros, [
    ...Array(9).fill('%200%'),
    890123456,
    '890123456',
    '2026-09-01',
    '2026-09-30',
  ]);
});

test('actualizarEstadoCredito usa estado e id como valores parametrizados', async () => {
  let llamada;
  const connection = {
    async execute(sql, parametros) {
      llamada = { sql, parametros };
      return [{ affectedRows: 1 }];
    },
  };
  assert.equal(await repository.actualizarEstadoCredito(3, 'finalizado', connection), true);
  assert.deepEqual(llamada.parametros, ['finalizado', null, 3]);
});
