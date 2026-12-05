function crearDetallePedido(fila) {
  return {
    id_detalle_pedido: Number(fila.id),
    id_producto: Number(fila.Producto_id),
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    precio_total: Number(fila.precio_total),
    id_pedido: Number(fila.Pedidos_id),
  };
}

module.exports = {
  crearDetallePedido,
};
