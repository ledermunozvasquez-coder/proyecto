const test = require('node:test');
const assert = require('node:assert/strict');
const { crearVenta } = require('../src/models/venta.model');

test('crearVenta transforma valores físicos y declara ausentes sin inferirlos', () => {
  const venta = crearVenta({
    id_venta: 1,
    codigo: 'VT-001',
    id_cliente: 2,
    cliente: 'Cliente Mostrador',
    documento_cliente: '123',
    id_credito: null,
    pedido_id: 8,
    fecha: '2026-09-08 11:15:00',
    total: '118750.00',
    pago: '118750.00',
    saldo_pendiente: '0.00',
    tipo_transaccion: 'Contado',
    metodo_pago: 'Efectivo',
    estado: 'ACTIVA',
    detalles: [{
      id_detalle: 4,
      id_producto: 3,
      producto: 'Jean azul',
      cantidad: '2',
      precio_unitario: '25000.00',
      subtotal: '50000.00',
    }],
  });

  assert.equal(venta.total, 118750);
  assert.equal(venta.id_pedido, 8);
  assert.equal(venta.id_vendedor, null);
  assert.equal(venta.iva, null);
  assert.equal(venta.detalles[0].subtotal, 50000);
});
