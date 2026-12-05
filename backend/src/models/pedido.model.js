function crearDetallePedido(fila) {
  return {
    id_detalle: Number(fila.id_detalle),
    id_producto: Number(fila.id_producto),
    producto: fila.producto,
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    subtotal: Number(fila.subtotal),
  };
}

function crearPedido(fila) {
  const pedido = {
    id_pedido: Number(fila.id_pedido),
    codigo: fila.codigo,
    id_cliente: Number(fila.id_cliente),
    cliente: fila.cliente,
    documento_cliente: fila.documento_cliente,
    id_vendedor: Number(fila.id_vendedor),
    vendedor: fila.vendedor,
    fecha_pedido: fila.fecha_pedido,
    fecha_registro: fila.fecha_registro,
    fecha_vencimiento: fila.fecha_vencimiento,
    estado: fila.estado,
    observaciones: fila.observaciones,
    metodo_pago: fila.metodo_pago ?? null,
    fecha_confirmacion: fila.fecha_confirmacion || null,
    subtotal: Number(fila.total_calculado || 0),
    iva: null,
    total: Number(fila.total_calculado || 0),
    total_abonado: Number(fila.total_abonado || 0),
    saldo: Number(fila.total_calculado || 0) - Number(fila.total_abonado || 0),
    requiere_envio: Boolean(fila.requiere_envio),
    transportadora: fila.transportadora || null,
    numero_guia: fila.numero_guia || null,
    valor_flete: fila.valor_flete == null ? null : Number(fila.valor_flete),
    motivo_anulacion: fila.motivo_anulacion || null,
  };
  if (Array.isArray(fila.detalles)) {
    pedido.detalles = fila.detalles.map(crearDetallePedido);
  }
  return pedido;
}

module.exports = { crearPedido, crearDetallePedido };
