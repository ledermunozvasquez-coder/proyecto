const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutasPedidos = require('../src/routes/pedidos.routes').crearRutasPedidos;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');
const ErrorAplicacion = require('../src/utils/error-aplicacion');

function filaPedido() {
  return {
    id_pedido: 1,
    codigo: 'PED-001',
    id_cliente: 2,
    cliente: 'Ever Julio',
    documento_cliente: '1001234567',
    id_vendedor: 1,
    vendedor: 'Clara El Hueco',
    fecha_pedido: '2026-09-12',
    fecha_registro: '2026-09-12',
    fecha_vencimiento: null,
    estado: 'pendiente',
    observaciones: 'Camisetas',
    total_calculado: '50000.00',
    total: 50000,
    saldo: null,
    detalles: [],
  };
}

function pedidoValido() {
  return {
    id_cliente: 2,
    metodo_pago: 'efectivo',
    productos: [{ id_producto: 1, cantidad: 2 }],
  };
}

test('rutas de pedidos consultan datos físicos, validan y permiten crear pedidos', async (t) => {
  let filtrosLista;
  let usuarioCreador;
  const repository = {
    async obtenerPorId(id) {
      return id === 1 ? filaPedido() : null;
    },
  };
  const service = {
    async listar(filtros) {
      filtrosLista = filtros;
      return { data: [filaPedido()], meta: { page: 1, limit: 10, total: 1 } };
    },
    async obtener(id, filtros) {
      if (Number(id) !== 1) {
        throw new ErrorAplicacion('Pedido no encontrado', {
          statusCode: 404,
          code: 'PEDIDO_NO_ENCONTRADO',
        });
      }
      return { data: filaPedido(), meta: { id_vendedor_asignado: filtros.id_vendedor_asignado } };
    },
    async crear(datos, usuario) {
      usuarioCreador = usuario;
      return { data: { ...filaPedido(), metodo_pago: datos.metodo_pago } };
    },
    async crearPropio() {
      return { data: { ...filaPedido(), metodo_pago: 'efectivo' }, meta: null };
    },
    async listarPropios() { return { data: [], meta: { page: 1, limit: 10, total: 0 } }; },
    async listarPorVencer() { return []; },
    async cambiarEstado(id, estado) { return { id_pedido: Number(id), estado }; },
    async generarReporte() {
      return {
        nombre: 'reporte-pedidos.pdf',
        tipo: 'application/pdf',
        contenido: Buffer.from('pdf'),
      };
    },
  };
  const rolesRepository = {
    async tieneRol(id, roles) {
      return (id === 1 && roles.includes('Administrador'))
        || (id === 2 && roles.includes('Vendedor'))
        || (id === 3 && roles.includes('Cliente'));
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutasPedidos({
    repository,
    rolesRepository,
    service,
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

  assert.equal((await fetch(`${baseUrl}/pedidos`)).status, 401);

  const lista = await fetch(`${baseUrl}/pedidos?page=1&estado=pendiente`, {
    headers: headers(vendedor),
  });
  assert.equal(lista.status, 200);
  const listaJson = await lista.json();
  assert.equal(listaJson.data[0].total, 50000);
  assert.equal(listaJson.data[0].saldo, null);
  assert.equal(filtrosLista.id_vendedor_asignado, 2);

  const listaCliente = await fetch(`${baseUrl}/pedidos`, {
    headers: headers(cliente),
  });
  assert.equal(listaCliente.status, 200);
  assert.equal(filtrosLista.id_cliente_usuario, 3);

  const detalle = await fetch(`${baseUrl}/pedidos/1`, {
    headers: headers(vendedor),
  });
  assert.equal(detalle.status, 200);
  assert.equal((await detalle.json()).data.codigo, 'PED-001');
  assert.equal((await fetch(`${baseUrl}/pedidos/99`, {
    headers: headers(vendedor),
  })).status, 404);

  const pedidoInvalido = await fetch(`${baseUrl}/pedidos`, {
    method: 'POST',
    headers: headers(vendedor, true),
    body: JSON.stringify({
      ...pedidoValido(),
      productos: [{ id_producto: 1, cantidad: 0 }],
    }),
  });
  assert.equal(pedidoInvalido.status, 422);

  const creado = await fetch(`${baseUrl}/pedidos`, {
    method: 'POST',
    headers: headers(vendedor, true),
    body: JSON.stringify(pedidoValido()),
  });
  assert.equal(creado.status, 201);
  const creadoJson = await creado.json();
  assert.equal(creadoJson.data.codigo, 'PED-001');
  assert.equal(creadoJson.data.metodo_pago, 'efectivo');
  assert.equal(usuarioCreador.id_vendedor_asignado, 2);

  const clientePropio = await fetch(`${baseUrl}/clientes/me/pedidos`, {
    method: 'POST',
    headers: headers(cliente, true),
    body: JSON.stringify({
      metodo_pago: 'efectivo',
      productos: [{ id_producto: 1, cantidad: 1 }],
    }),
  });
  assert.equal(clientePropio.status, 201);
  assert.equal((await clientePropio.json()).data.codigo, 'PED-001');
  const propiosCliente = await fetch(`${baseUrl}/clientes/me/pedidos`, {
    headers: headers(cliente),
  });
  assert.equal(propiosCliente.status, 200);
  const propiosVendedor = await fetch(`${baseUrl}/clientes/me/pedidos`, {
    headers: headers(vendedor),
  });
  assert.equal(propiosVendedor.status, 403);

  const listarPorVencer = await fetch(`${baseUrl}/pedidos/por-vencer?horas=2`, {
    headers: headers(admin),
  });
  assert.equal(listarPorVencer.status, 200);

  const filtroInvalido = await fetch(`${baseUrl}/pedidos/por-vencer?horas=0`, {
    headers: headers(admin),
  });
  assert.equal(filtroInvalido.status, 422);

  const cambioEstado = await fetch(`${baseUrl}/pedidos/1/estado`, {
    method: 'PATCH',
    headers: headers(admin, true),
    body: JSON.stringify({ estado: 'confirmado' }),
  });
  assert.equal(cambioEstado.status, 200);

  const reporte = await fetch(
    `${baseUrl}/reportes/pedidos?desde=2026-09-01&hasta=2026-09-30&formato=pdf`,
    { headers: headers(admin) }
  );
  assert.equal(reporte.status, 200);
});
