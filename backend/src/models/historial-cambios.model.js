function crearHistorialCambio(fila) {
  return {
    id_historial: Number(fila.id),
    tabla: fila.tabla,
    id_registro: Number(fila.id_registro),
    accion: fila.accion,
    valores_anteriores: fila.valores_anteriores
      ? typeof fila.valores_anteriores === 'string'
        ? JSON.parse(fila.valores_anteriores)
        : fila.valores_anteriores
      : null,
    valores_nuevos: fila.valores_nuevos
      ? typeof fila.valores_nuevos === 'string'
        ? JSON.parse(fila.valores_nuevos)
        : fila.valores_nuevos
      : null,
    id_usuario: Number(fila.Usuario_id),
    fecha: fila.fecha,
  };
}

module.exports = {
  crearHistorialCambio,
};
