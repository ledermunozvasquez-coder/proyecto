function crearAbono(fila) {
  return {
    id_abono: Number(fila.id_abono),
    id_credito: fila.id_credito == null ? null : Number(fila.id_credito),
    id_cliente: Number(fila.id_cliente),
    cliente: fila.cliente,
    documento_cliente: fila.documento_cliente,
    monto: Number(fila.monto),
    fecha: fila.fecha,
    observaciones: fila.observaciones,
    metodo_pago: fila.metodo_pago,
    id_pedido: fila.id_pedido == null ? null : Number(fila.id_pedido),
    codigo: fila.codigo || null,
    soporte_url: fila.soporte_url || null,
    nota_credito: fila.nota_credito || null,
    estado: fila.estado || 'pagado',
    saldo_pedido: fila.saldo_pedido == null ? null : Number(fila.saldo_pedido),
    motivo_anulacion: fila.motivo_anulacion || null,
    codigo_pedido: fila.codigo_pedido || null,
  };
}

module.exports = { crearAbono };
