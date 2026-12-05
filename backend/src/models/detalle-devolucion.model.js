function crearDetalleDevolucion(fila) {
  return {
    id_detalle_devolucion: Number(fila.id),
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    precio_total: Number(fila.precio_total),
    id_devolucion: Number(fila.Devoluciones_id),
    id_producto: Number(fila.Producto_id),
  };
}

module.exports = {
  crearDetalleDevolucion,
};
