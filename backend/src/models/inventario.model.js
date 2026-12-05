function crearInventario(fila) {
  return {
    id_inventario: Number(fila.id),
    cantidad: Number(fila.cantidad),
    stock_minimo: Number(fila.stock_minimo),
    stock_maximo: fila.stock_maximo === null ? null : Number(fila.stock_maximo),
    id_producto: Number(fila.Producto_id),
    fecha_actualizacion: fila.fecha_actualizacion,
    estado: fila.estado === 1 ? 'activo' : 'inactivo',
  };
}

module.exports = {
  crearInventario,
};
