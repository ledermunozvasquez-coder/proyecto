function crearDetalleVenta(fila) {
  return {
    id_detalle_venta: Number(fila.id),
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    precio_total: Number(fila.precio_total),
    id_venta: Number(fila.Ventas_id),
    id_producto: Number(fila.Producto_id),
  };
}

module.exports = {
  crearDetalleVenta,
};
