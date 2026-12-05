const test = require('node:test');
const assert = require('node:assert/strict');
const { crearServicioRoles } = require('../src/services/roles.service');

function crearRepositorioBase() {
  const estado = {
    roles: [{
      id_rol: 1,
      nombre: 'Bodeguero',
      descripcion: 'Acceso de bodega',
      estado: 'activo',
      id_usuario_creador: 7,
      fecha_creacion: '2026-09-01T00:00:00.000Z',
      fecha_actualizacion: null,
    }],
    permisos: [
      { id_permiso: 1, nombre: 'Ver inventario', estado: 'activo' },
      { id_permiso: 2, nombre: 'Gestionar compras', estado: 'activo' },
      { id_permiso: 3, nombre: 'Permiso inactivo', estado: 'inactivo' },
    ],
    asociaciones: new Map([[1, [1]]]),
    usuariosPorRol: 0,
    historial: [],
  };
  const repositorio = {
    estado,
    async ejecutarTransaccion(operacion) {
      return operacion({});
    },
    async obtenerPermisosPorIds(ids) {
      return estado.permisos.filter((permiso) => ids.includes(permiso.id_permiso)
        && permiso.estado === 'activo');
    },
    async existeNombreRol(nombre, excluirId) {
      return estado.roles.some((rol) => rol.nombre === nombre && rol.id_rol !== excluirId);
    },
    async insertarRol(rol) {
      const id = Math.max(0, ...estado.roles.map((item) => item.id_rol)) + 1;
      estado.roles.push({
        id_rol: id,
        nombre: rol.nombre,
        descripcion: rol.descripcion,
        estado: rol.estado,
        id_usuario_creador: rol.idUsuarioCreador,
        fecha_creacion: '2026-09-01T00:00:00.000Z',
        fecha_actualizacion: null,
      });
      return id;
    },
    async insertarPermisosRol(idRol, ids) {
      estado.asociaciones.set(idRol, [
        ...new Set([...(estado.asociaciones.get(idRol) || []), ...ids]),
      ]);
    },
    async obtenerRolPorId(id) {
      const rol = estado.roles.find((item) => item.id_rol === id);
      if (!rol) return null;
      return {
        ...rol,
        permisos: (estado.asociaciones.get(id) || [])
          .map((idPermiso) => estado.permisos.find((item) => item.id_permiso === idPermiso)),
      };
    },
    async obtenerRolBloqueado(id) {
      return estado.roles.find((item) => item.id_rol === id) || null;
    },
    async contarUsuariosPorRol() {
      return estado.usuariosPorRol;
    },
    async actualizarRol(id, valores) {
      Object.assign(estado.roles.find((item) => item.id_rol === id), valores);
    },
    async cambiarEstadoRol(id, valor) {
      estado.roles.find((item) => item.id_rol === id).estado = valor;
    },
    async obtenerIdsPermisosDeRol(id) {
      return [...(estado.asociaciones.get(id) || [])];
    },
    async eliminarPermisoRol(idRol, idPermiso) {
      estado.asociaciones.set(
        idRol,
        estado.asociaciones.get(idRol).filter((id) => id !== idPermiso)
      );
    },
    async eliminarRol(id) {
      estado.roles = estado.roles.filter((rol) => rol.id_rol !== id);
    },
    async registrarHistorial(entrada) {
      estado.historial.push(entrada);
    },
    async listarRoles() {
      return { data: [], meta: { page: 1, limit: 10, total: 0 } };
    },
    async listarPermisosDisponibles() {
      return { data: [], meta: { page: 1, limit: 10, total: 0 } };
    },
    async listarPermisosDeRol({ idRol }) {
      const data = (estado.asociaciones.get(idRol) || [])
        .map((id) => estado.permisos.find((permiso) => permiso.id_permiso === id));
      return { data, meta: { page: 1, limit: 10, total: data.length } };
    },
  };
  return repositorio;
}

const usuario = { id: 8 };

test('crear rol asocia permisos activos y audita la operación', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);

  const rol = await servicio.crearRol({
    nombre: 'Auxiliar',
    descripcion: 'Acceso auxiliar',
    permisos: [1, 2, 1],
  }, usuario);

  assert.equal(rol.nombre, 'Auxiliar');
  assert.equal(rol.estado, null);
  assert.equal(rol.id_usuario_creador, null);
  assert.deepEqual(repositorio.estado.asociaciones.get(2), [1, 2]);
  assert.equal(repositorio.estado.historial[0].accion, 'CREAR');
  assert.deepEqual(repositorio.estado.historial[0].valoresNuevos.permisos, [1, 2]);
});

test('crear rol rechaza nombres duplicados y permisos inexistentes o inactivos', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);

  await assert.rejects(
    servicio.crearRol({
      nombre: 'Bodeguero',
      descripcion: 'Otro acceso',
      permisos: [1],
    }, usuario),
    (error) => error.statusCode === 409 && error.code === 'ROL_DUPLICADO'
  );
  await assert.rejects(
    servicio.crearRol({
      nombre: 'Auxiliar',
      descripcion: 'Acceso auxiliar',
      permisos: [3],
    }, usuario),
    (error) => error.statusCode === 422 && error.code === 'PERMISOS_INVALIDOS'
  );
});

test('actualizar nombre solo cuando no hay usuarios asociados', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);

  // Con usuarios asociados, cambiar el nombre está bloqueado
  repositorio.estado.usuariosPorRol = 2;
  await assert.rejects(
    servicio.actualizarRol(1, { nombre: 'Auxiliar' }, usuario),
    (error) => error.statusCode === 409 && error.code === 'ROL_CON_USUARIOS'
  );

  // Sin usuarios asociados, se puede actualizar el nombre
  repositorio.estado.usuariosPorRol = 0;
  const actualizado = await servicio.actualizarRol(
    1,
    { nombre: 'Bodega y recepción' },
    usuario
  );

  assert.equal(actualizado.nombre, 'Bodega y recepción');
  assert.equal(repositorio.estado.historial.length, 1);
  assert.equal(repositorio.estado.historial[0].accion, 'ACTUALIZAR');
});

test('eliminar rol rechaza dependencias y audita antes de borrar', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);
  repositorio.estado.usuariosPorRol = 1;
  await assert.rejects(
    servicio.eliminarRol(1, usuario),
    (error) => error.statusCode === 409 && error.code === 'ROL_CON_USUARIOS'
  );

  repositorio.estado.usuariosPorRol = 0;
  await servicio.eliminarRol(1, usuario);
  assert.equal(repositorio.estado.roles.length, 0);
  assert.equal(repositorio.estado.historial[0].accion, 'ELIMINAR');
});

test('asociar permisos es idempotente y audita solo asociaciones nuevas', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);

  const permisos = await servicio.asociarPermisos(1, [1, 2], usuario);
  assert.deepEqual(permisos.map((permiso) => permiso.id_permiso), [1, 2]);
  assert.equal(repositorio.estado.historial.length, 1);
  assert.equal(repositorio.estado.historial[0].accion, 'ASOCIAR_PERMISOS');

  await servicio.asociarPermisos(1, [1, 2], usuario);
  assert.equal(repositorio.estado.historial.length, 1);
});

test('retirar permiso conserva uno como mínimo y audita el cambio', async () => {
  const repositorio = crearRepositorioBase();
  const servicio = crearServicioRoles(repositorio);
  await assert.rejects(
    servicio.retirarPermiso(1, 1, usuario),
    (error) => error.statusCode === 409 && error.code === 'ULTIMO_PERMISO_ROL'
  );

  repositorio.estado.asociaciones.set(1, [1, 2]);
  await servicio.retirarPermiso(1, 2, usuario);
  assert.deepEqual(repositorio.estado.asociaciones.get(1), [1]);
  assert.equal(repositorio.estado.historial[0].accion, 'RETIRAR_PERMISO');
});

test('los listados incluyen campos de dominio disponibles', async () => {
  const repositorio = crearRepositorioBase();
  repositorio.listarRoles = async () => ({
    data: [{
      id_rol: 1,
      nombre: 'Bodeguero',
      descripcion: 'Acceso de bodega',
      estado: 'activo',
      fecha_creacion: '2026-09-01',
      fecha_actualizacion: null,
    }],
    meta: { page: 1, limit: 10, total: 1 },
  });
  const servicio = crearServicioRoles(repositorio);

  const resultado = await servicio.listarRoles();
  assert.equal(resultado.data[0].descripcion, 'Acceso de bodega');
  assert.equal(resultado.data[0].estado, 'activo');
  assert.deepEqual(resultado.meta, { page: 1, limit: 10, total: 1 });
});
