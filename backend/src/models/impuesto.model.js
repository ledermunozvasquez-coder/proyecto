function crearImpuesto(fila) {
  return {
    id_impuesto: Number(fila.id),
    nombre: fila.nombre,
    porcentaje: Number(fila.porcentaje),
    descripcion: fila.descripcion,
    estado: fila.estado === 1 ? 'activo' : 'inactivo',
  };
}

module.exports = {
  crearImpuesto,
};
