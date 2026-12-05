const { body, param, query } = require('express-validator');

function validarObjeto(campos) {
  return body().custom((valor) => (
    valor
    && typeof valor === 'object'
    && !Array.isArray(valor)
    && Object.keys(valor).every((campo) => campos.includes(campo))
  )).withMessage('La solicitud contiene campos no permitidos');
}

const validarIdPedido = [
  param('id').isInt({ min: 1 })
    .withMessage('El id del pedido debe ser un entero positivo'),
];

const validarIdProducto = [
  param('idProducto').isInt({ min: 1 })
    .withMessage('El id del producto debe ser un entero positivo'),
];

const validarListar = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
  query('estado').optional().isIn([
    'pendiente', 'confirmado', 'preparando', 'entregado', 'enviado', 'anulado',
  ]).withMessage('El estado del pedido no es válido'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
  query('desde').optional().isISO8601({ strict: true })
    .withMessage('La fecha desde debe tener formato ISO 8601'),
  query('hasta').optional().isISO8601({ strict: true })
    .withMessage('La fecha hasta debe tener formato ISO 8601'),
  query('hasta').optional().custom((hasta, { req }) => (
    !req.query.desde || new Date(hasta) >= new Date(req.query.desde)
  )).withMessage('La fecha hasta debe ser igual o posterior a desde'),
  query('cliente').optional().trim().isLength({ max: 100 })
    .withMessage('El filtro de cliente no puede superar 100 caracteres'),
];

const validarCrear = [
  validarObjeto(['id_cliente', 'metodo_pago', 'productos', 'observaciones']),
  body('id_cliente').isInt({ min: 1 })
    .withMessage('El cliente debe ser un entero positivo'),
  body('metodo_pago').isIn(['efectivo', 'transferencia', 'credito'])
    .withMessage('El método de pago no es válido'),
  body('productos').isArray({ min: 1 })
    .withMessage('El pedido debe incluir al menos un producto'),
  body('productos').custom((productos) => (
    Array.isArray(productos)
    && productos.every((producto) => (
      producto
      && typeof producto === 'object'
      && !Array.isArray(producto)
      && Object.keys(producto).every((campo) => (
        ['id_producto', 'cantidad'].includes(campo)
      ))
    ))
  )).withMessage('Cada detalle solo puede contener producto y cantidad'),
  body('productos.*.id_producto').isInt({ min: 1 })
    .withMessage('El id del producto debe ser un entero positivo'),
  body('productos.*.cantidad').isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
  body('observaciones').optional({ nullable: true }).trim().isLength({ max: 100 })
    .withMessage('Las observaciones no pueden superar 100 caracteres'),
];

const validarCrearPropio = [
  validarObjeto(['metodo_pago', 'productos', 'observaciones']),
  body('metodo_pago').isIn(['efectivo', 'transferencia', 'credito'])
    .withMessage('El método de pago no es válido'),
  body('productos').isArray({ min: 1 })
    .withMessage('El pedido debe incluir al menos un producto'),
  body('productos').custom((productos) => (
    Array.isArray(productos)
    && productos.every((producto) => (
      producto
      && typeof producto === 'object'
      && !Array.isArray(producto)
      && Object.keys(producto).every((campo) => (
        ['id_producto', 'cantidad'].includes(campo)
      ))
    ))
  )).withMessage('Cada detalle solo puede contener producto y cantidad'),
  body('productos.*.id_producto').isInt({ min: 1 })
    .withMessage('El id del producto debe ser un entero positivo'),
  body('productos.*.cantidad').isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
  body('observaciones').optional({ nullable: true }).trim().isLength({ max: 100 }),
];

const validarAgregarProducto = [
  ...validarIdPedido,
  validarObjeto(['id_producto', 'cantidad']),
  body('id_producto').isInt({ min: 1 })
    .withMessage('El id del producto debe ser un entero positivo'),
  body('cantidad').isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
];

const validarQuitarProducto = [...validarIdPedido, ...validarIdProducto];

const validarCambioEstado = [
  ...validarIdPedido,
  validarObjeto(['estado']),
  body('estado').isIn(['confirmado', 'preparando', 'entregado'])
    .withMessage('El nuevo estado del pedido no es válido'),
];

const validarAnular = [
  ...validarIdPedido,
  validarObjeto(['motivo', 'confirmar']),
  body('motivo').trim().isLength({ min: 2, max: 200 })
    .withMessage('El motivo debe tener entre 2 y 200 caracteres'),
  body('confirmar').custom((valor) => valor === true)
    .withMessage('Debe confirmar la anulación'),
];

const validarPorVencer = [
  query('horas').optional().isInt({ min: 1, max: 24 })
    .withMessage('Las horas deben estar entre 1 y 24'),
];

const validarEnvio = [
  ...validarIdPedido,
  validarObjeto(['transportadora', 'numero_guia', 'valor_flete']),
  body('transportadora').trim().isLength({ min: 2, max: 60 })
    .withMessage('La transportadora debe tener entre 2 y 60 caracteres'),
  body('numero_guia').trim().isLength({ min: 2, max: 40 })
    .withMessage('El número de guía debe tener entre 2 y 40 caracteres'),
  body('valor_flete').isFloat({ min: 0, max: 99999999.99 }).bail()
    .custom((valor) => {
      const texto = String(valor);
      return !/[eE]/.test(texto)
        && (!texto.includes('.') || texto.split('.')[1].length <= 2);
    })
    .withMessage('El flete debe ser un monto no negativo con máximo dos decimales'),
];

const validarReporte = [
  query('desde').isISO8601({ strict: true })
    .withMessage('La fecha desde debe tener formato ISO 8601'),
  query('hasta').isISO8601({ strict: true })
    .withMessage('La fecha hasta debe tener formato ISO 8601'),
  query('hasta').custom((hasta, { req }) => new Date(hasta) >= new Date(req.query.desde))
    .withMessage('La fecha hasta debe ser igual o posterior a desde'),
  query('formato').isIn(['pdf', 'excel'])
    .withMessage('El formato debe ser pdf o excel'),
  query('estado').optional().isIn([
    'pendiente', 'confirmado', 'preparando', 'entregado', 'enviado', 'anulado',
  ]).withMessage('El estado del pedido no es válido'),
];

const validarPaginacionPropia = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
];

module.exports = {
  validarIdPedido,
  validarIdProducto,
  validarListar,
  validarCrear,
  validarCrearPropio,
  validarAgregarProducto,
  validarQuitarProducto,
  validarCambioEstado,
  validarAnular,
  validarPorVencer,
  validarEnvio,
  validarReporte,
  validarPaginacionPropia,
};
