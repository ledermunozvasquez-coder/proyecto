function crearMetodoPago(fila) {
  return {
    id_metodo_pago: Number(fila.id),
    nombre: fila.nombre,
    descripcion: fila.descripcion,
  };
}

module.exports = {
  crearMetodoPago,
};
