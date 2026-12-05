function crearDevolucion(fila) {
  return {
    id_devolucion: Number(fila.id),
    fecha: fila.fecha,
    motivo: fila.motivo,
    id_venta: Number(fila.Ventas_id),
    id_cliente: Number(fila.Clientes_id),
  };
}

module.exports = {
  crearDevolucion,
};
