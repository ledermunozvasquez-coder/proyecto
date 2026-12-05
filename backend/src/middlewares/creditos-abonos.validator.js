const { body, param, query } = require('express-validator');

function validarObjeto(campos) {
  return body().custom((valor) => (
    valor
    && typeof valor === 'object'
    && !Array.isArray(valor)
    && Object.keys(valor).every((campo) => campos.includes(campo))
  )).withMessage('La solicitud contiene campos no permitidos');
}

const validarIdCredito = [
  param('id').isInt({ min: 1 })
    .withMessage('El id del crédito debe ser un entero positivo'),
];

const validarIdAbono = [
  param('id').isInt({ min: 1 })
    .withMessage('El id del abono debe ser un entero positivo'),
];

const validarFiltrosCreditos = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
  query('estado').optional().isIn(['habilitado', 'vencido', 'finalizado', 'anulado', 'Vigente'])
    .withMessage('El estado del crédito no es válido'),
  query('sort').optional().isIn(['fecha', 'valor', 'estado', 'cliente'])
    .withMessage('El criterio de orden no es válido'),
  query('order').optional().isIn(['asc', 'desc'])
    .withMessage('El orden debe ser asc o desc'),
  query('criterio').optional().isIn(['cliente', 'codigo', 'fecha', 'estado', 'cupo'])
    .withMessage('El criterio de búsqueda no es válido'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
];

const validarCrearCredito = [
  validarObjeto([
    'id_cliente',
    'cupo_maximo',
    'dia_pago',
    'fecha_inicio',
    'cuotas',
    'condiciones',
  ]),
  body('id_cliente').isInt({ min: 1 })
    .withMessage('El cliente debe ser un entero positivo'),
  body('cupo_maximo').isFloat({ min: 0 }).bail()
    .custom((cupo) => Number(cupo) > 0)
    .withMessage('El cupo debe ser mayor que cero'),
  body('dia_pago').isInt({ min: 1, max: 28 })
    .withMessage('El día de pago debe estar entre 1 y 28'),
  body('fecha_inicio').isISO8601({ strict: true })
    .withMessage('La fecha de inicio debe tener formato YYYY-MM-DD'),
  body('cuotas').isInt({ min: 1, max: 24 })
    .withMessage('El plazo debe estar entre 1 y 24 meses'),
  body('condiciones').trim().isLength({ max: 500 })
    .withMessage('Las condiciones no pueden superar 500 caracteres'),
];

const validarCambioEstado = [
  ...validarIdCredito,
  validarObjeto(['estado']),
  body('estado').isIn(['habilitado', 'vencido', 'finalizado'])
    .withMessage('El estado debe ser habilitado, vencido o finalizado'),
];

const validarAnularCredito = [
  ...validarIdCredito,
  validarObjeto(['motivo', 'confirmar']),
  body('motivo').trim().isLength({ min: 2, max: 200 })
    .withMessage('El motivo debe tener entre 2 y 200 caracteres'),
  body('confirmar').custom((valor) => valor === true)
    .withMessage('Debe confirmar la anulación'),
];

const validarFiltrosAbonos = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
  query('cliente').optional().trim().isLength({ max: 100 })
    .withMessage('El filtro de cliente no puede superar 100 caracteres'),
  query('estado').optional().isIn(['pendiente', 'pagado', 'anulado'])
    .withMessage('El estado del abono no es válido'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
  query('desde').optional().isISO8601({ strict: true })
    .withMessage('La fecha desde debe tener formato ISO 8601'),
  query('hasta').optional().isISO8601({ strict: true })
    .withMessage('La fecha hasta debe tener formato ISO 8601'),
  query('hasta').optional().custom((hasta, { req }) => (
    !req.query.desde || new Date(hasta) >= new Date(req.query.desde)
  )).withMessage('La fecha hasta debe ser igual o posterior a desde'),
];

const validarRegistrarAbono = [
  param('id').isInt({ min: 1 })
    .withMessage('El id del pedido debe ser un entero positivo'),
  validarObjeto(['metodo_pago', 'monto', 'soporte_url', 'nota_credito']),
  body('metodo_pago').isIn(['efectivo', 'transferencia'])
    .withMessage('El método de pago debe ser efectivo o transferencia'),
  body('monto').isFloat({ min: 0 }).bail()
    .custom((monto) => Number(monto) > 0)
    .bail()
    .custom((monto) => {
      const texto = String(monto);
      return !/[eE]/.test(texto)
        && (!texto.includes('.') || texto.split('.')[1].length <= 2);
    })
    .withMessage('El monto debe tener máximo dos decimales'),
  body('soporte_url').optional({ nullable: true }).isLength({ max: 255 })
    .withMessage('El soporte no puede superar 255 caracteres'),
  body('soporte_url')
    .if((_, { req }) => String(req.body.metodo_pago).toLowerCase() === 'transferencia')
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('El soporte debe ser una URL HTTP o HTTPS válida'),
  body('nota_credito').optional({ nullable: true }).trim().isLength({ max: 100 })
    .withMessage('La nota no puede superar 100 caracteres'),
];

const validarVerificacionAbono = [
  ...validarIdAbono,
  validarObjeto(['accion', 'motivo']),
  body('accion').isIn(['aprobar', 'rechazar'])
    .withMessage('La acción debe ser aprobar o rechazar'),
  body('motivo').if((_, { req }) => req.body.accion === 'rechazar')
    .trim().isLength({ min: 2, max: 200 })
    .withMessage('El motivo de rechazo debe tener entre 2 y 200 caracteres'),
];

const validarAnularAbono = [
  ...validarIdAbono,
  validarObjeto(['motivo', 'confirmar']),
  body('motivo').trim().isLength({ min: 2, max: 200 })
    .withMessage('El motivo debe tener entre 2 y 200 caracteres'),
  body('confirmar').custom((valor) => valor === true)
    .withMessage('Debe confirmar la anulación'),
];

const validarDiasVencimiento = [
  query('dias').optional().isInt({ min: 1, max: 30 })
    .withMessage('Los días deben estar entre 1 y 30'),
];

const validarCreditosPropios = [
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
  query('formato').optional().isIn(['pdf', 'excel'])
    .withMessage('El formato debe ser pdf o excel'),
];

const validarAbonosPropios = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
  query('estado').optional().isIn(['pendiente', 'pagado', 'anulado'])
    .withMessage('El estado del abono no es válido'),
  query('desde').optional().isISO8601({ strict: true })
    .withMessage('La fecha desde debe tener formato ISO 8601'),
  query('hasta').optional().isISO8601({ strict: true })
    .withMessage('La fecha hasta debe tener formato ISO 8601'),
  query('hasta').optional().custom((hasta, { req }) => (
    !req.query.desde || new Date(hasta) >= new Date(req.query.desde)
  )).withMessage('La fecha hasta debe ser igual o posterior a desde'),
];

module.exports = {
  validarIdCredito,
  validarIdAbono,
  validarFiltrosCreditos,
  validarCrearCredito,
  validarCambioEstado,
  validarAnularCredito,
  validarFiltrosAbonos,
  validarRegistrarAbono,
  validarVerificacionAbono,
  validarAnularAbono,
  validarDiasVencimiento,
  validarCreditosPropios,
  validarAbonosPropios,
};
