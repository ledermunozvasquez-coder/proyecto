const test = require('node:test');
const assert = require('node:assert/strict');
const { crearServicioPedidos } = require('../src/services/pedidos.service');

function filaPedido(id = 1) {
  return {
    id_pedido: id,
    codigo: `PED-${String(id).padStart(3, '0')}`,
    id_cliente: 2,
    cliente: 'Ever Julio',
    documento_cliente: '1001234567',
    id_vendedor: 1,
    vendedor: 'Clara El Hueco',
    fecha_pedido: '2026-09-12',
    fecha_registro: '2026-09-12',
    fecha_vencimiento: null,
    estado: 'pendiente',
    observaciones: null,
    total_calculado: '50000.00',
    detalles: [],
  };
}

test('listar normaliza filtros y añade metadatos de columnas ausentes', async () => {
  let filtros;
  const servicio = crearServicioPedidos({
    async listar(valor) {
      filtros = valor;
      return { data: [filaPedido()], meta: { page: 1, limit: 10, total: 1 } };
    },
  }, {
    async reservar() {},
  });
  const resultado = await servicio.listar({ q: ' PED-001 ', estado: 'pendiente' });

  assert.deepEqual(filtros, {
    page: 1,
    limit: 10,
    q: 'PED-001',
    estado: 'pendiente',
    desde: undefined,
    hasta: undefined,
    cliente: '',
    id_vendedor_asignado: undefined,
    id_cliente_usuario: undefined,
  });
  assert.equal(resultado.data[0].total, 50000);
  assert.equal(resultado.meta.total_origen, 'Suma de Detalle_pedido.precio_total');
  assert.ok(resultado.meta.campos_no_disponibles.some((campo) => (
    campo.includes('subtotal e IVA')
  )));
});

test('obtener devuelve el detalle físico y 404 cuando no existe', async () => {
  const servicio = crearServicioPedidos({
    async obtenerPorId(id) { return id === 1 ? filaPedido() : null; },
  });
  assert.equal((await servicio.obtener(1)).data.codigo, 'PED-001');
  await assert.rejects(servicio.obtener(99), {
    statusCode: 404,
    code: 'PEDIDO_NO_ENCONTRADO',
  });
});

test('listar pedidos aplica el alcance de vendedor recibido del middleware', async () => {
  let filtrosRecibidos;
  const servicio = crearServicioPedidos({
    async listar(filtros) {
      filtrosRecibidos = filtros;
      return { data: [], meta: { page: 1, limit: 10, total: 0 } };
    },
  });

  await servicio.listar({ id_vendedor_asignado: 7 });

  assert.equal(filtrosRecibidos.id_vendedor_asignado, 7);
});

test('listar pedidos propios y próximos a vencer consulta repositorios implementados', async () => {
  let usuarioConsultado;
  let horasConsultadas;
  const servicio = crearServicioPedidos({
    async listarPropios(idUsuario, filtros) {
      usuarioConsultado = idUsuario;
      return { data: [], meta: { page: filtros.page, limit: filtros.limit, total: 0 } };
    },
    async listarPorVencer(horas) {
      horasConsultadas = horas;
      return [];
    },
  });

  const propios = await servicio.listarPropios(12);
  const vencimientos = await servicio.listarPorVencer(48, 12);

  assert.equal(usuarioConsultado, 12);
  assert.equal(propios.meta.total, 0);
  assert.equal(horasConsultadas, 24);
  assert.deepEqual(vencimientos, []);
});

test('crear pedido valida cliente, producto, stock y ejecuta en transacción', async () => {
  const usuario = { id: 1 };
  let transaccionEjecutada = false;
  let insertarLlamado = false;
  let detalleLlamado = false;

  const servicio = crearServicioPedidos({
    async ejecutarTransaccion(operacion) {
      transaccionEjecutada = true;
      return operacion({
        async execute() { return [{ insertId: 1 }]; },
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
      });
    },
    async verificarClienteExiste() { return true; },
    async verificarProductoExiste() {
      return { id: 1, precio_venta: '25000.00' };
    },
    async verificarStockSuficiente() { return true; },
    async insertar() {
      insertarLlamado = true;
      return 1;
    },
    async insertarDetalle() {
      detalleLlamado = true;
    },
    async obtenerPorId(id) {
      return {
        id_pedido: id,
        codigo: 'PED-001',
        id_cliente: 2,
        cliente: 'Ever Julio',
        id_vendedor: 1,
        vendedor: 'Vendedor',
        fecha_pedido: '2026-09-12',
        fecha_registro: '2026-09-12',
        fecha_vencimiento: null,
        estado: 'PENDIENTE',
        observaciones: null,
        metodo_pago: 'efectivo',
        fecha_confirmacion: null,
        subtotal: null,
        iva: null,
        total: 50000,
        total_abonado: null,
        saldo: null,
        requiere_envio: null,
        transportadora: null,
        numero_guia: null,
        motivo_anulacion: null,
        detalles: [{ id_producto: 1, cantidad: 2, precio_unitario: 25000, precio_total: 50000 }],
      };
    },
  }, {
    async reservar() {},
  });

  const resultado = await servicio.crear({
    id_cliente: 2,
    metodo_pago: 'efectivo',
    productos: [{ id_producto: 1, cantidad: 2 }],
  }, usuario);

  assert.ok(transaccionEjecutada, 'debe ejecutar en transacción');
  assert.ok(insertarLlamado, 'debe insertar el pedido');
  assert.ok(detalleLlamado, 'debe insertar el detalle');
  assert.equal(resultado.data.codigo, 'PED-001');
  assert.equal(resultado.data.metodo_pago, 'efectivo');
  assert.equal(resultado.data.detalles.length, 1);
});

test('crear rechaza cuando el cliente no existe', async () => {
  const servicio = crearServicioPedidos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute() { return [{ insertId: 1 }]; },
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
      });
    },
    async verificarClienteExiste() { return false; },
  });

  await assert.rejects(
    servicio.crear({
      id_cliente: 999,
      metodo_pago: 'efectivo',
      productos: [{ id_producto: 1, cantidad: 1 }],
    }, { id: 1 }),
    (error) => error.statusCode === 404 && error.code === 'CLIENTE_NO_ENCONTRADO'
  );
});

test('crear rechaza cuando el producto no existe', async () => {
  const servicio = crearServicioPedidos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute() { return [{ insertId: 1 }]; },
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
      });
    },
    async verificarClienteExiste() { return true; },
    async verificarProductoExiste() { return null; },
  });

  await assert.rejects(
    servicio.crear({
      id_cliente: 2,
      metodo_pago: 'efectivo',
      productos: [{ id_producto: 999, cantidad: 1 }],
    }, { id: 1 }),
    (error) => error.statusCode === 404 && error.code === 'PRODUCTO_NO_ENCONTRADO'
  );
});

test('crear rechaza cuando el stock es insuficiente', async () => {
  const servicio = crearServicioPedidos({
    async ejecutarTransaccion(operacion) {
      return operacion({
        async execute() { return [{ insertId: 1 }]; },
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {},
      });
    },
    async verificarClienteExiste() { return true; },
    async verificarProductoExiste() {
      return { id: 1, precio_venta: '25000.00' };
    },
    async insertar() { return 1; },
  }, {
    async reservar() {
      throw Object.assign(new Error('Stock insuficiente'), {
        statusCode: 409,
        code: 'STOCK_INSUFICIENTE',
      });
    },
  });

  await assert.rejects(
    servicio.crear({
      id_cliente: 2,
      metodo_pago: 'efectivo',
      productos: [{ id_producto: 1, cantidad: 100 }],
    }, { id: 1 }),
    (error) => error.statusCode === 409 && error.code === 'STOCK_INSUFICIENTE'
  );
});
