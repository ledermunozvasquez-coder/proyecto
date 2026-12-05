const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutas = require('../src/routes/creditos-abonos.routes').crearRutasCreditosAbonos;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');

function filaCredito(id = 1) {
  return {
    id_credito: id,
    id_cliente: 2,
    cliente: 'Tienda Ropa Bella',
    documento_cliente: '890123456',
    tipo_cliente: 'Mayorista',
    cupo_maximo: '1250000',
    cuotas: 12,
    saldo_pendiente: '640000',
    estado_credito: 'Vigente',
    fecha_creacion: '2026-09-09',
    fecha_actualizacion: null,
    abonos: [],
  };
}

function filaAbono() {
  return {
    id_abono: 1,
    id_credito: 1,
    id_cliente: 2,
    cliente: 'Tienda Ropa Bella',
    documento_cliente: '890123456',
    monto: '500000',
    fecha: '2026-09-10 10:00:00',
    observaciones: 'Abono inicial',
    metodo_pago: 'Transferencia',
    id_pedido: 1,
    codigo_pedido: 'PED-001',
    codigo: 'AB-TEST',
    estado: 'pagado',
    saldo_pedido: '500000',
  };
}

function creditoValido() {
  return {
    id_cliente: 2,
    cupo_maximo: 5000000,
    dia_pago: 15,
    fecha_inicio: '2026-09-01',
    cuotas: 12,
    condiciones: 'Pago mensual',
  };
}

test('rutas de créditos y abonos validan, limitan alcance y responden sin 501', async (t) => {
  let filtrosCreditos;
  let filtrosAbonos;
  let filtrosAbonoDetalle;
  const repository = {
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute(sql, parametros) {
          if (sql.includes('SELECT c.id, c.estado_cliente')) {
            return [[{
              id: parametros[0],
              estado_cliente: 1,
              tipo_cliente: 'Mayorista',
            }]];
          }
          if (sql.includes('SELECT id FROM Credito') &&
              sql.includes('AND Clientes_id = ?')) {
            return [[{ id: parametros[0] }]];
          }
          if (sql.includes('SELECT id FROM Credito')) return [[]];
          if (sql.includes('SELECT id FROM Clientes')) return [[{ id: 2 }]];
          if (sql.includes('FROM Pedidos p')) {
            return [[{
              id: parametros[0],
              Clientes_id: 2,
              credito_id: 1,
              metodo_pago: 'Credito',
              estado: 'pendiente',
              total_pedido: '1000000',
            }]];
          }
          if (sql.includes('FROM Metodos_de_pago')) return [[{ id: 2 }]];
          if (sql.includes('SELECT credito_id FROM Pedidos')) {
            return [[{ credito_id: 1 }]];
          }
          if (sql.includes('SELECT saldo_pendiente, estado_credito')) {
            return [[{ saldo_pendiente: '640000', estado_credito: 'Vigente' }]];
          }
          if (sql.includes('SELECT saldo_pendiente FROM Credito')) {
            return [[{ saldo_pendiente: '640000' }]];
          }
          if (sql.includes('SELECT id, saldo_pendiente FROM Credito')) {
            return [[{ id: parametros[0], saldo_pendiente: '640000' }]];
          }
          if (sql.includes('SELECT id, estado_credito FROM Credito')) {
            return [[{ id: parametros[0], estado_credito: 'Vigente' }]];
          }
          if (sql.includes('FROM Ventas')) return [[]];
          return [{ affectedRows: 1 }];
        },
      });
    },
    async listarCreditos(filtros) {
      filtrosCreditos = filtros;
      const { page, limit } = filtros;
      return { data: [filaCredito()], meta: { page, limit, total: 1 } };
    },
    async crearCredito() { return 10; },
    async listarCreditosPropios(idUsuario, { page, limit }) {
      return {
        data: [{ ...filaCredito(), usuario_consultante: idUsuario }],
        meta: { page, limit, total: 1 },
      };
    },
    async listarCreditosPorVencer() { return []; },
    async obtenerCreditoPorId(id) {
      return id === 1 || id === 10 ? filaCredito(id) : null;
    },
    async listarAbonos(filtros) {
      filtrosAbonos = filtros;
      const { page, limit } = filtros;
      return { data: [filaAbono()], meta: { page, limit, total: 1 } };
    },
    async listarAbonosPropios(idUsuario, { page, limit }) {
      return {
        data: [{ ...filaAbono(), usuario_consultante: idUsuario }],
        meta: { page, limit, total: 1 },
      };
    },
    async obtenerAbonoPorId(id, connection, idVendedor, idClienteUsuario) {
      filtrosAbonoDetalle = { idVendedor, idClienteUsuario };
      return id === 1 ? filaAbono() : null;
    },
    async obtenerAbonoConBloqueo() {
      return {
        id: 1,
        Credito_id: 1,
        pedido_id: 1,
        monto: '100',
        estado: 'pagado',
      };
    },
    async obtenerSaldoComprometidoPedido() { return 0; },
    async obtenerSaldoAbonosPorPedido() { return 0; },
    async insertarAbono() { return { id_abono: 5 }; },
    async actualizarSaldoCredito() { return true; },
    async actualizarEstadoAbono() { return true; },
    async actualizarEstadoCredito() { return true; },
  };
  const rolesRepository = {
    async tieneRol(id, roles) {
      const nombre = id === 1
        ? 'Administrador'
        : id === 2 ? 'Vendedor' : 'Cliente';
      return roles.includes(nombre);
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutas({
    repository,
    rolesRepository,
    jwtSecret: process.env.JWT_SECRET,
  }));
  app.use(manejarErrores);

  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  }));
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const admin = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const vendedor = jwt.sign({ sub: '2' }, process.env.JWT_SECRET);
  const cliente = jwt.sign({ sub: '3' }, process.env.JWT_SECRET);
  const headers = (token, json = false) => ({
    Authorization: `Bearer ${token}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  });

  assert.equal((await fetch(`${baseUrl}/creditos`)).status, 401);

  const listaAdmin = await fetch(`${baseUrl}/creditos?page=1&sort=fecha`, {
    headers: headers(admin),
  });
  assert.equal(listaAdmin.status, 200);
  assert.equal((await listaAdmin.json()).data[0].dia_pago, null);

  const listaVendedor = await fetch(`${baseUrl}/creditos`, {
    headers: headers(vendedor),
  });
  assert.equal(listaVendedor.status, 200);
  assert.equal(filtrosCreditos.id_vendedor_asignado, 2);

  const detalle = await fetch(`${baseUrl}/creditos/1`, {
    headers: headers(admin),
  });
  assert.equal(detalle.status, 200);
  assert.equal((await detalle.json()).data.estado, 'Vigente');
  assert.equal((await fetch(`${baseUrl}/creditos/99`, {
    headers: headers(admin),
  })).status, 404);

  const vendedorCrea = await fetch(`${baseUrl}/creditos`, {
    method: 'POST',
    headers: headers(vendedor, true),
    body: JSON.stringify(creditoValido()),
  });
  assert.equal(vendedorCrea.status, 403);

  const creditoInvalido = await fetch(`${baseUrl}/creditos`, {
    method: 'POST',
    headers: headers(admin, true),
    body: JSON.stringify({ ...creditoValido(), dia_pago: 30 }),
  });
  assert.equal(creditoInvalido.status, 422);

  const creditoBloqueado = await fetch(`${baseUrl}/creditos`, {
    method: 'POST',
    headers: headers(admin, true),
    body: JSON.stringify(creditoValido()),
  });
  assert.equal(creditoBloqueado.status, 201);

  const finalizarConSaldo = await fetch(`${baseUrl}/creditos/1/estado`, {
    method: 'PATCH',
    headers: headers(admin, true),
    body: JSON.stringify({ estado: 'finalizado' }),
  });
  assert.equal(finalizarConSaldo.status, 409);

  const anulacionCredito = await fetch(`${baseUrl}/creditos/1/anulacion`, {
    method: 'PATCH',
    headers: headers(admin, true),
    body: JSON.stringify({ motivo: 'Saldo en mora', confirmar: true }),
  });
  assert.equal(anulacionCredito.status, 200);

  const porVencer = await fetch(`${baseUrl}/creditos/por-vencer?dias=5`, {
    headers: headers(admin),
  });
  assert.equal(porVencer.status, 200);

  const listarAbonos = await fetch(`${baseUrl}/abonos?page=1`, {
    headers: headers(admin),
  });
  assert.equal(listarAbonos.status, 200);
  assert.equal((await listarAbonos.json()).data[0].id_pedido, 1);

  const vendedorAbonos = await fetch(`${baseUrl}/abonos`, {
    headers: headers(vendedor),
  });
  assert.equal(vendedorAbonos.status, 200);
  assert.equal(filtrosAbonos.id_vendedor_asignado, 2);

  const estadoNoDisponible = await fetch(`${baseUrl}/abonos?estado=pagado`, {
    headers: headers(admin),
  });
  assert.equal(estadoNoDisponible.status, 200);

  const detalleAbono = await fetch(`${baseUrl}/abonos/1`, {
    headers: headers(admin),
  });
  assert.equal(detalleAbono.status, 200);
  assert.equal((await fetch(`${baseUrl}/abonos/99`, {
    headers: headers(admin),
  })).status, 404);

  const abonoInvalido = await fetch(`${baseUrl}/pedidos/1/abonos`, {
    method: 'POST',
    headers: headers(admin, true),
    body: JSON.stringify({ metodo_pago: 'efectivo', monto: 0 }),
  });
  assert.equal(abonoInvalido.status, 422);

  const abonoBloqueado = await fetch(`${baseUrl}/pedidos/1/abonos`, {
    method: 'POST',
    headers: headers(admin, true),
    body: JSON.stringify({ metodo_pago: 'efectivo', monto: 100 }),
  });
  assert.equal(abonoBloqueado.status, 201);

  const verificacion = await fetch(`${baseUrl}/abonos/1/verificacion`, {
    method: 'PATCH',
    headers: headers(admin, true),
    body: JSON.stringify({ accion: 'aprobar' }),
  });
  assert.equal(verificacion.status, 409);

  const anulacionAbono = await fetch(`${baseUrl}/abonos/1/anulacion`, {
    method: 'PATCH',
    headers: headers(admin, true),
    body: JSON.stringify({ motivo: 'Pago duplicado', confirmar: true }),
  });
  assert.equal(anulacionAbono.status, 200);

  const pdfAbono = await fetch(`${baseUrl}/abonos/1/pdf`, {
    headers: headers(admin),
  });
  assert.equal(pdfAbono.status, 200);

  const abonoPropio = await fetch(`${baseUrl}/clientes/me/pedidos/1/abonos`, {
    method: 'POST',
    headers: headers(cliente, true),
    body: JSON.stringify({
      metodo_pago: 'transferencia',
      monto: 100,
      soporte_url: 'https://example.test/receipt',
    }),
  });
  assert.equal(abonoPropio.status, 201);

  const misCreditos = await fetch(`${baseUrl}/clientes/me/creditos`, {
    headers: headers(cliente),
  });
  assert.equal(misCreditos.status, 200);

  const misAbonos = await fetch(`${baseUrl}/clientes/me/abonos`, {
    headers: headers(cliente),
  });
  assert.equal(misAbonos.status, 200);

  const abonosCliente = await fetch(`${baseUrl}/abonos`, {
    headers: headers(cliente),
  });
  assert.equal(abonosCliente.status, 200);
  assert.equal(filtrosAbonos.id_cliente_usuario, 3);

  const detalleAbonoCliente = await fetch(`${baseUrl}/abonos/1`, {
    headers: headers(cliente),
  });
  assert.equal(detalleAbonoCliente.status, 200);
  assert.deepEqual(filtrosAbonoDetalle, {
    idVendedor: null,
    idClienteUsuario: 3,
  });
});
