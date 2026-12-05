function crearTipoCliente(fila) {
  return {
    id_tipo_cliente: Number(fila.id),
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    porcentaje: Number(fila.porcentaje),
    estado: fila.estado === 1 ? 'activa' : 'inactiva',
  };
}

module.exports = {
  crearTipoCliente,
};
