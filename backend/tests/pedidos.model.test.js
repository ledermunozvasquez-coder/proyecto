const test = require('node:test');
const assert = require('node:assert/strict');
const { crearPedido } = require('../src/models/pedido.model');

test('crearPedido normaliza datos físicos y marca importes no persistidos', () => {
  const pedido = crearPedido({
    id_pedido: 7,
    codigo: 'PED-007',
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
  });

  assert.equal(pedido.id_pedido, 7);
  assert.equal(pedido.subtotal, 50000);
  assert.equal(pedido.total, 50000);
  assert.equal(pedido.metodo_pago, null);
  assert.equal(pedido.iva, null);
  assert.equal(pedido.saldo, 50000);
});

test('crearPedido normaliza detalles físicos', () => {
  const pedido = crearPedido({
    id_pedido: 7,
    id_cliente: 2,
    id_vendedor: 1,
    total_calculado: 500,
    detalles: [{
      id_detalle: 4,
      id_producto: 9,
      producto: 'Jean azul',
      cantidad: '2',
      precio_unitario: '250',
      subtotal: '500',
    }],
  });

  assert.deepEqual(pedido.detalles[0], {
    id_detalle: 4,
    id_producto: 9,
    producto: 'Jean azul',
    cantidad: 2,
    precio_unitario: 250,
    subtotal: 500,
  });
});
