function crearCredito(fila) {
  return {
    id_credito: Number(fila.id_credito),
    id_cliente: Number(fila.id_cliente),
    cliente: fila.cliente,
    documento_cliente: fila.documento_cliente,
    tipo_cliente: fila.tipo_cliente,
    cupo_maximo: Number(fila.cupo_maximo),
    cuotas: Number(fila.cuotas),
    saldo_pendiente: Number(fila.saldo_pendiente),
    estado: fila.estado_credito,
    fecha_creacion: fila.fecha_creacion,
    fecha_actualizacion: fila.fecha_actualizacion,
    codigo: fila.codigo || null,
    dia_pago: fila.dia_pago == null ? null : Number(fila.dia_pago),
    fecha_inicio: fila.fecha_inicio || null,
    condiciones: fila.condiciones || null,
    motivo_anulacion: fila.motivo_anulacion || null,
    cupo_disponible: Number(fila.cupo_maximo) - Number(fila.saldo_pendiente),
    abonos: Array.isArray(fila.abonos)
      ? fila.abonos.map((abono) => ({
        id_abono: Number(abono.id_abono),
        monto: Number(abono.monto),
        fecha: abono.fecha,
        observaciones: abono.observaciones,
        metodo_pago: abono.metodo_pago,
      }))
      : undefined,
    pedidos: Array.isArray(fila.pedidos)
      ? fila.pedidos.map((pedido) => {
        const total = Number(pedido.total);
        const totalAbonado = Number(pedido.total_abonado);
        return {
          id_pedido: Number(pedido.id_pedido),
          codigo: pedido.codigo,
          estado: pedido.estado,
          fecha_pedido: pedido.fecha_pedido,
          fecha_vencimiento: pedido.fecha_vencimiento,
          total,
          total_abonado: totalAbonado,
          saldo_pendiente: total - totalAbonado,
        };
      })
      : undefined,
  };
}

module.exports = { crearCredito };
