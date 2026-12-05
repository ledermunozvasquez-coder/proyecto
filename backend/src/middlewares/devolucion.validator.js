const { body, param, query } = require('express-validator');

const validarId = [
  param('id').isInt({ min: 1 })
    .withMessage('El ID debe ser un entero positivo'),
];

const validarPaginacion = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La página debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El límite debe estar entre 1 y 100'),
  query('id_venta').optional().isInt({ min: 1 })
    .withMessage('El ID de venta debe ser un entero positivo'),
  query('id_cliente').optional().isInt({ min: 1 })
    .withMessage('El ID de cliente debe ser un entero positivo'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
  query('estado').optional().isIn(['activo', 'inactivo', '1', '0'])
    .withMessage('El estado debe ser activo o inactivo'),
];

function validarCamposPermitidos(campos, permitirVacio = false) {
  return body().custom((valor) => (
    valor
    && typeof valor === 'object'
    && !Array.isArray(valor)
    && (permitirVacio || Object.keys(valor).length > 0)
    && Object.keys(valor).every((campo) => campos.includes(campo))
  )).withMessage('La solicitud contiene campos no permitidos o está vacía');
}

const validarCrear = [
  validarCamposPermitidos(['fecha', 'motivo', 'id_venta', 'id_cliente']),
  body('fecha').isISO8601({ strict: true })
    .withMessage('La fecha debe tener formato ISO 8601'),
  body('motivo').optional().trim().isLength({ max: 100 })
    .withMessage('El motivo no puede superar 100 caracteres'),
  body('id_venta').isInt({ min: 1 })
    .withMessage('El ID de venta es obligatorio'),
  body('id_cliente').isInt({ min: 1 })
    .withMessage('El ID de cliente es obligatorio'),
];

const validarActualizar = [
  ...validarId,
  validarCamposPermitidos(['motivo']),
  body('motivo').optional().trim().isLength({ max: 100 })
    .withMessage('El motivo no puede superar 100 caracteres'),
];

const validarCambiarEstado = [
  ...validarId,
  body('estado').isIn(['activo', 'inactivo', '1', '0'])
    .withMessage('El estado debe ser activo o inactivo'),
];

module.exports = {
  validarId,
  validarPaginacion,
  validarCrear,
  validarActualizar,
  validarCambiarEstado,
};
