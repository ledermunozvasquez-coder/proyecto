const test = require('node:test');
const assert = require('node:assert/strict');
const { crearAbono } = require('../src/models/abono.model');

test('crearAbono normaliza datos físicos y valores históricos', () => {
  const abono = crearAbono({
    id_abono: 4,
    id_credito: 2,
    id_cliente: 1,
    cliente: 'Tienda Ropa Bella',
    documento_cliente: '890123456',
    monto: '500000.00',
    fecha: '2026-09-10 10:00:00',
    observaciones: 'Abono inicial',
    metodo_pago: 'Transferencia',
  });

  assert.equal(abono.id_abono, 4);
  assert.equal(abono.monto, 500000);
  assert.equal(abono.metodo_pago, 'Transferencia');
  assert.equal(abono.id_pedido, null);
  assert.equal(abono.estado, 'pagado');
  assert.equal(abono.soporte_url, null);
});
