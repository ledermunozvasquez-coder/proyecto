function crearDetalleVenta(fila) {
  return {
    id_detalle: Number(fila.id_detalle),
    id_producto: Number(fila.id_producto),
    producto: fila.producto,
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    subtotal: Number(fila.subtotal),
  };
}

function crearVenta(fila) {
  const venta = {
    id_venta: Number(fila.id_venta),
    codigo: fila.codigo,
    id_cliente: Number(fila.id_cliente),
    cliente: fila.cliente,
    documento_cliente: fila.documento_cliente,
    id_vendedor: fila.id_vendedor == null ? null : Number(fila.id_vendedor),
    vendedor: fila.vendedor || null,
    id_credito: fila.id_credito == null ? null : Number(fila.id_credito),
    id_pedido: fila.pedido_id == null ? null : Number(fila.pedido_id),
    fecha: fila.fecha,
    total: Number(fila.total),
    pago: fila.pago == null ? null : Number(fila.pago),
    saldo_pendiente: fila.saldo_pendiente == null
      ? null
      : Number(fila.saldo_pendiente),
    tipo_transaccion: fila.tipo_transaccion,
    metodo_pago: fila.metodo_pago || null,
    estado: fila.estado,
    subtotal: null,
    iva: null,
    motivo_anulacion: fila.motivo_anulacion || null,
  };

  if (Array.isArray(fila.detalles)) {
    venta.detalles = fila.detalles.map(crearDetalleVenta);
  }
  return venta;
}

module.exports = { crearVenta, crearDetalleVenta };
