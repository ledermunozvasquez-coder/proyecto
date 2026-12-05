function crearRolPermiso(fila) {
  return {
    id_rol: Number(fila.ROL_id),
    id_permiso: Number(fila.Permisos_id),
  };
}

module.exports = {
  crearRolPermiso,
};
