const test = require('node:test');
const assert = require('node:assert/strict');
const crearServicioInventario = require('../src/services/inventario.service');

function crearRepository(cantidadInicial = 10, stockReservado = 2, estadoProducto = 1) {
  const llamadas = [];
  let transacciones = 0;
  let reservado = stockReservado;
  const repository = {
    async ejecutarTransaccion(operacion) {
      transacciones += 1;
      return operacion({ transaccion: true });
    },
    async obtenerPorProducto(idProducto, conexion) {
      llamadas.push(['obtener', idProducto, conexion]);
      return {
        id_inventario: 4,
        id_producto: idProducto,
        cantidad: cantidadInicial,
      };
    },
    async obtenerEstadoProductoParaActualizar(idProducto, conexion) {
      llamadas.push(['obtener-estado', idProducto, conexion]);
      return {
        id_inventario: 4,
        id_producto: idProducto,
        stock_fisico: cantidadInicial,
        stock_reservado: reservado,
        estado_producto: estadoProducto,
      };
    },
    async actualizarCantidad(idInventario, cantidad, conexion) {
      llamadas.push(['actualizar', idInventario, cantidad, conexion]);
    },
    async actualizarReservado(idProducto, cantidad, conexion) {
      reservado = cantidad;
      llamadas.push(['actualizar-reservado', idProducto, cantidad, conexion]);
    },
    async crearMovimiento(datos, conexion) {
      llamadas.push(['movimiento', datos, conexion]);
      return 7;
    },
    async obtenerMovimientos(filtros) {
      llamadas.push(['movimientos', filtros]);
      return { data: [], meta: { total: 0 } };
    },
  };
  return {
    repository,
    llamadas,
    get transacciones() { return transacciones; },
  };
}

test('registrarEntrada actualiza existencias y agrega movimiento en la misma transacción', async () => {
  const { repository, llamadas } = crearRepository(10);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.registrarEntrada({
    idProducto: 2,
    cantidad: 3,
    motivo: 'Recepción',
    idUsuario: 8,
  });

  assert.deepEqual(resultado, {
    id_producto: 2,
    cantidad_anterior: 10,
    cantidad_actual: 13,
    id_movimiento: 7,
  });
  assert.equal(llamadas[1][2], 13);
  assert.equal(llamadas[2][1].tipo, 'ENTRADA');
  assert.equal(llamadas[2][1].cantidad, 3);
  assert.equal(llamadas[2][1].idUsuario, 8);
});

test('ajuste ascendente registra solo la diferencia como movimiento', async () => {
  const { repository, llamadas } = crearRepository(10);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.ajustarExistencias({
    idProducto: 2,
    cantidadFisica: 12,
    motivo: 'Conteo',
    idUsuario: 8,
  });

  assert.equal(resultado.cantidad_actual, 12);
  assert.equal(llamadas[1][2], 12);
  assert.deepEqual(llamadas[2][1], {
    tipo: 'AJUSTE',
    cantidad: 2,
    motivo: 'Conteo',
    idInventario: 4,
    idUsuario: 8,
  });
});

test('ajustes descendentes siguen bloqueados y reservas exigen cantidad positiva', async () => {
  const { repository, llamadas } = crearRepository(10);
  const servicio = crearServicioInventario(repository);

  await assert.rejects(servicio.ajustarExistencias({
    idProducto: 2,
    cantidadFisica: 8,
    motivo: 'Conteo',
    idUsuario: 8,
  }), {
    statusCode: 501,
    code: 'ESQUEMA_INVENTARIO_PENDIENTE',
  });
  assert.equal(llamadas.some(([tipo]) => tipo === 'actualizar'), false);
  assert.equal(llamadas.some(([tipo]) => tipo === 'movimiento'), false);
  await assert.rejects(
    servicio.reservar({ idProducto: 2, cantidad: 0 }),
    { statusCode: 422, code: 'CANTIDAD_INVALIDA' }
  );
});

test('ajuste sin diferencia devuelve error de validación de negocio', async () => {
  const { repository } = crearRepository(10);
  const servicio = crearServicioInventario(repository);
  await assert.rejects(servicio.ajustarExistencias({
    idProducto: 2,
    cantidadFisica: 10,
    motivo: 'Conteo',
    idUsuario: 8,
  }), { statusCode: 422, code: 'AJUSTE_SIN_CAMBIOS' });
});

test('entrada y conteo físico rechazan cantidades fuera de rango', async () => {
  const { repository, llamadas } = crearRepository();
  const servicio = crearServicioInventario(repository);

  await assert.rejects(
    servicio.registrarEntrada({ idProducto: 2, cantidad: -1 }),
    { statusCode: 422, code: 'CANTIDAD_INVALIDA' }
  );
  await assert.rejects(
    servicio.ajustarExistencias({ idProducto: 2, cantidadFisica: 1.5 }),
    { statusCode: 422, code: 'CANTIDAD_FISICA_INVALIDA' }
  );
  assert.equal(llamadas.length, 0);
});

test('listarMovimientos delega el filtro al repositorio de inventario', async () => {
  const { repository, llamadas } = crearRepository();
  const servicio = crearServicioInventario(repository);
  const filtros = { idProducto: 2, page: 1, limit: 10 };
  await servicio.listarMovimientos(filtros);
  assert.deepEqual(llamadas[0], ['movimientos', filtros]);
});

test('reservar descuenta solo de la disponibilidad y no del stock físico', async () => {
  const { repository, llamadas } = crearRepository(10, 2);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.reservar({
    idProducto: 2,
    cantidad: 3,
    idUsuario: 8,
  });

  assert.deepEqual(resultado, {
    id_producto: 2,
    cantidad_reservada: 3,
    stock_reservado: 5,
    disponible: 5,
  });
  assert.deepEqual(
    llamadas.find(([tipo]) => tipo === 'actualizar-reservado'),
    ['actualizar-reservado', 2, 5, { transaccion: true }]
  );
  assert.equal(llamadas.some(([tipo]) => tipo === 'movimiento'), false);
});

test('reservar rechaza cantidades superiores a la disponibilidad', async () => {
  const { repository, llamadas } = crearRepository(10, 8);
  const servicio = crearServicioInventario(repository);

  await assert.rejects(
    servicio.reservar({ idProducto: 2, cantidad: 3 }),
    (error) => error.statusCode === 409
      && error.code === 'STOCK_INSUFICIENTE'
      && error.details.disponibles === 2
  );
  assert.equal(llamadas.some(([tipo]) => tipo === 'actualizar-reservado'), false);
});

test('liberarReserva restituye disponibilidad sin modificar existencias físicas', async () => {
  const { repository, llamadas } = crearRepository(10, 5);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.liberarReserva({ idProducto: 2, cantidad: 2 });

  assert.deepEqual(resultado, {
    id_producto: 2,
    cantidad_liberada: 2,
    stock_reservado: 3,
    disponible: 7,
  });
  assert.equal(llamadas.some(([tipo]) => tipo === 'actualizar'), false);
});

test('reponerReserva permite recuperar reserva de venta anulada aun si el producto está inactivo', async () => {
  const { repository, llamadas } = crearRepository(10, 0, 0);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.reponerReserva({
    idProducto: 2,
    cantidad: 2,
  });

  assert.equal(resultado.stock_reservado, 2);
  assert.deepEqual(
    llamadas.find(([tipo]) => tipo === 'actualizar-reservado'),
    ['actualizar-reservado', 2, 2, { transaccion: true }]
  );
});

test('registrarSalida usa stock disponible y crea un movimiento en la transacción', async () => {
  const { repository, llamadas } = crearRepository(10, 4);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.registrarSalida({
    idProducto: 2,
    cantidad: 3,
    motivo: 'Venta',
    idUsuario: 8,
  });

  assert.equal(resultado.cantidad_actual, 7);
  assert.equal(resultado.stock_reservado, 4);
  assert.deepEqual(llamadas.find(([tipo]) => tipo === 'movimiento')[1], {
    tipo: 'SALIDA',
    cantidad: 3,
    motivo: 'Venta',
    idInventario: 4,
    idUsuario: 8,
  });
});

test('registrarSalida de un pedido entrega solo la cantidad reservada', async () => {
  const { repository, llamadas } = crearRepository(10, 4);
  const servicio = crearServicioInventario(repository);

  const resultado = await servicio.registrarSalida({
    idProducto: 2,
    cantidad: 3,
    motivo: 'Pedido entregado',
    idUsuario: 8,
    reservada: true,
  });

  assert.equal(resultado.cantidad_actual, 7);
  assert.equal(resultado.stock_reservado, 1);
  assert.ok(llamadas.some(([, id, cantidad]) => (
    id === 2 && cantidad === 1
  )));
});

test('no opera con reservas históricas sin conciliar', async () => {
  const { repository } = crearRepository(10, null);
  const servicio = crearServicioInventario(repository);

  await assert.rejects(
    servicio.reservar({ idProducto: 2, cantidad: 1 }),
    { statusCode: 503, code: 'RESERVAS_SIN_BACKFILL' }
  );
});

test('las operaciones de inventario pueden compartir la transacción del módulo llamador', async () => {
  const { repository, llamadas, transacciones } = crearRepository(10, 4);
  const servicio = crearServicioInventario(repository);
  const conexion = { transaccionExterna: true };

  await servicio.registrarSalida({
    idProducto: 2,
    cantidad: 2,
    idUsuario: 8,
    conexion,
  });

  assert.equal(transacciones, 0);
  assert.ok(llamadas.some(([, , , usada]) => usada === conexion));
});
