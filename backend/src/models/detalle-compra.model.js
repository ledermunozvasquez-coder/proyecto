function crearDetalleCompra(fila) {
  return {
    id_detalle_compra: Number(fila.id),
    cantidad: Number(fila.cantidad),
    precio_unitario: Number(fila.precio_unitario),
    precio_total: Number(fila.precio_total),
    fecha_compra: fila.fecha_compra,
    id_compra: Number(fila.Compras_id),
    id_producto: Number(fila.Producto_id),
  };
}

module.exports = {
  crearDetalleCompra,
};
