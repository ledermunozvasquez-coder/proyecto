const test = require('node:test');
const assert = require('node:assert/strict');
const { crearServicioCreditosAbonos } = require('../src/services/creditos-abonos.service');

function filaCredito(id = 1, saldo = '500') {
  return {
    id_credito: id,
    id_cliente: 2,
    cliente: 'Tienda Ropa Bella',
    documento_cliente: '890123456',
    tipo_cliente: 'Mayorista',
    cupo_maximo: '1250',
    cuotas: 12,
    saldo_pendiente: saldo,
    estado_credito: 'Vigente',
    fecha_creacion: '2026-09-09',
    fecha_actualizacion: null,
    abonos: [],
  };
}

function filaAbono(id = 1) {
  return {
    id_abono: id,
    id_credito: 1,
    id_cliente: 2,
    cliente: 'Tienda Ropa Bella',
    documento_cliente: '890123456',
    monto: '200',
    fecha: '2026-09-10 10:00:00',
    observaciones: 'Abono inicial',
    metodo_pago: 'Transferencia',
  };
}

test('listarCreditos normaliza filtros y comunica datos faltantes', async () => {
  let filtros;
  const servicio = crearServicioCreditosAbonos({
    async listarCreditos(valor) {
      filtros = valor;
      return { data: [filaCredito()], meta: { page: 1, limit: 10, total: 1 } };
    },
  });
  const resultado = await servicio.listarCreditos({
    q: ' Tienda ',
    sort: 'valor',
    order: 'asc',
  });

  assert.deepEqual(filtros, {
    page: 1,
    limit: 10,
    q: 'Tienda',
    estado: undefined,
    sort: 'valor',
    order: 'asc',
    id_vendedor_asignado: undefined,
  });
  assert.equal(resultado.data[0].saldo_pendiente, 500);
  assert.equal(resultado.data[0].dia_pago, null);
  assert.ok(resultado.meta.campos_no_disponibles
    .some((campo) => campo.includes('TBD-07')));
});

test('obtenerCredito devuelve abonos y 404 para inexistente', async () => {
  const servicio = crearServicioCreditosAbonos({
    async obtenerCreditoPorId(id) { return id === 1 ? filaCredito() : null; },
  });
  assert.equal((await servicio.obtenerCredito(1)).data.id_credito, 1);
  await assert.rejects(servicio.obtenerCredito(99), {
    statusCode: 404,
    code: 'CREDITO_NO_ENCONTRADO',
  });
});

test('solo finaliza crédito sin saldo y persiste el cambio de estado', async () => {
  let estadoGuardado;
  const servicio = crearServicioCreditosAbonos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute(sql, parametros) {
          if (sql.startsWith('SELECT id, saldo_pendiente')) {
            return [[{
              id: parametros[0],
              saldo_pendiente: parametros[0] === 1 ? '500' : '0',
            }]];
          }
          return [{ affectedRows: 1 }];
        },
      });
    },
    async actualizarEstadoCredito(id, estado) {
      estadoGuardado = { id, estado };
      return true;
    },
  });

  await assert.rejects(servicio.cambiarEstadoCredito(1, 'finalizado'), {
    statusCode: 409,
    code: 'CREDITO_CON_SALDO',
  });
  assert.deepEqual(
    await servicio.cambiarEstadoCredito(2, 'finalizado'),
    { id_credito: 2, estado: 'finalizado' }
  );
  assert.deepEqual(estadoGuardado, { id: 2, estado: 'finalizado' });
});

test('listarAbonos normaliza datos y permite filtrar por estado persistido', async () => {
  const servicio = crearServicioCreditosAbonos({
    async listarAbonos({ page, limit }) {
      return { data: [filaAbono()], meta: { page, limit, total: 1 } };
    },
  });
  const resultado = await servicio.listarAbonos({});
  assert.equal(resultado.data[0].monto, 200);
  assert.equal(resultado.data[0].estado, 'pagado');
  assert.equal(resultado.meta.total, 1);
  let filtros;
  const servicioConFiltro = crearServicioCreditosAbonos({
    async listarAbonos(valor) {
      filtros = valor;
      return { data: [], meta: { page: 1, limit: 10, total: 0 } };
    },
  });
  await servicioConFiltro.listarAbonos({ estado: 'pagado' });
  assert.equal(filtros.estado, 'pagado');
});

test('obtenerAbono devuelve datos físicos y 404 para inexistente', async () => {
  const servicio = crearServicioCreditosAbonos({
    async obtenerAbonoPorId(id) { return id === 1 ? filaAbono() : null; },
  });
  assert.equal((await servicio.obtenerAbono(1)).data.metodo_pago, 'Transferencia');
  await assert.rejects(servicio.obtenerAbono(99), {
    statusCode: 404,
    code: 'ABONO_NO_ENCONTRADO',
  });
});

test('un mismo soporte de transferencia no puede registrarse dos veces', async () => {
  let abonosInsertados = 0;
  const servicio = crearServicioCreditosAbonos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute(sql) {
          if (sql.includes('FROM Pedidos p')) {
            return [[{
              id: 8,
              Clientes_id: 2,
              credito_id: null,
              metodo_pago: 'Transferencia',
              estado: 'pendiente',
              total_pedido: '500.00',
            }]];
          }
          if (sql.includes('FROM Metodos_de_pago')) return [[{ id: 2 }]];
          if (sql.includes('SELECT id FROM Abonos')) return [[{ id: 4 }]];
          return [[]];
        },
      });
    },
    async obtenerSaldoComprometidoPedido() { return 0; },
    async insertarAbono() {
      abonosInsertados += 1;
      return { id_abono: 5 };
    },
  });

  await assert.rejects(
    servicio.registrarAbono(8, {
      monto: 100,
      metodo_pago: 'transferencia',
      soporte_url: 'https://example.test/receipt',
    }, { id: 1 }),
    { statusCode: 409, code: 'SOPORTE_ABONO_DUPLICADO' }
  );
  assert.equal(abonosInsertados, 0);
});

test('un abono mayor al saldo del pedido se rechaza antes de insertarse', async () => {
  let abonosInsertados = 0;
  const servicio = crearServicioCreditosAbonos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute(sql) {
          if (sql.includes('FROM Pedidos p')) {
            return [[{
              id: 8,
              credito_id: null,
              metodo_pago: 'Efectivo',
              estado: 'pendiente',
              total_pedido: '100.00',
            }]];
          }
          return [[]];
        },
      });
    },
    async obtenerSaldoComprometidoPedido() { return 0; },
    async insertarAbono() {
      abonosInsertados += 1;
      return { id_abono: 5 };
    },
  });

  await assert.rejects(
    servicio.registrarAbono(8, { monto: 100.01, metodo_pago: 'efectivo' }, { id: 1 }),
    { statusCode: 409, code: 'MONTO_EXCEDE_SALDO_PEDIDO' }
  );
  assert.equal(abonosInsertados, 0);
});

test('aprobar y anular un abono sincroniza saldos de crédito y venta', async () => {
  const abono = {
    id: 5,
    Credito_id: 1,
    pedido_id: 8,
    monto: '100.00',
    estado: 'pendiente',
  };
  let saldoCredito = 300;
  const venta = {
    id: 12,
    valor_total: 500,
    pago: 200,
    saldo_pendiente: 300,
  };
  const servicio = crearServicioCreditosAbonos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute(sql, parametros) {
          if (sql.includes('SELECT p.id, p.credito_id')) {
            return [[{ id: 8, credito_id: 1, total_pedido: '500.00' }]];
          }
          if (sql.includes('SELECT credito_id FROM Pedidos')) {
            return [[{ credito_id: 1 }]];
          }
          if (sql.includes('SELECT saldo_pendiente FROM Credito')) {
            return [[{ saldo_pendiente: saldoCredito }]];
          }
          if (sql.includes('FROM Ventas')) return [[{ ...venta }]];
          if (sql.includes('UPDATE Ventas')) {
            venta.saldo_pendiente = parametros[0];
            venta.pago = parametros[1];
          }
          return [[]];
        },
      });
    },
    async obtenerAbonoConBloqueo() { return abono; },
    async obtenerSaldoAbonosPorPedido() { return 100; },
    async actualizarSaldoCredito(id, saldo) { saldoCredito = saldo; },
    async actualizarEstadoAbono(id, estado) { abono.estado = estado; },
  });

  await servicio.verificarAbono(5, { accion: 'aprobar' });
  assert.equal(venta.saldo_pendiente, 200);
  assert.equal(venta.pago, 300);
  assert.equal(saldoCredito, 200);
  assert.equal(abono.estado, 'pagado');

  await servicio.anularAbono(5, { motivo: 'Pago duplicado', confirmar: true });
  assert.equal(venta.saldo_pendiente, 300);
  assert.equal(venta.pago, 200);
  assert.equal(saldoCredito, 300);
  assert.equal(abono.estado, 'anulado');
});

test('un recordatorio sin transporte de correo configurado falla explícitamente', async () => {
  const servicio = crearServicioCreditosAbonos({
    async obtenerCreditoPorId() { return filaCredito(); },
  });
  await assert.rejects(servicio.enviarRecordatorio(1), {
    statusCode: 503,
    code: 'SERVICIO_CORREO_NO_CONFIGURADO',
  });
});
