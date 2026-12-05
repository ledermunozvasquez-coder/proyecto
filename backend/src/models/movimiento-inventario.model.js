function crearMovimientoInventario(fila) {
  return {
    id_movimiento_inventario: Number(fila.id),
    tipo_movimiento: fila.tipo_movimiento,
    cantidad: Number(fila.cantidad),
    motivo: fila.motivo,
    fecha: fila.fecha,
    id_inventario: Number(fila.Inventario_id),
    id_usuario: Number(fila.Usuario_id),
  };
}

module.exports = {
  crearMovimientoInventario,
};
