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
  query('id_inventario').optional().isInt({ min: 1 })
    .withMessage('El ID de inventario debe ser un entero positivo'),
  query('id_usuario').optional().isInt({ min: 1 })
    .withMessage('El ID de usuario debe ser un entero positivo'),
  query('tipo_movimiento').optional().isIn(['ENTRADA', 'SALIDA', 'REINGRESO'])
    .withMessage('El tipo de movimiento debe ser ENTRADA, SALIDA o REINGRESO'),
  query('q').optional().trim().isLength({ max: 100 })
    .withMessage('La búsqueda no puede superar 100 caracteres'),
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
  validarCamposPermitidos(['tipo_movimiento', 'cantidad', 'motivo', 'id_inventario']),
  body('tipo_movimiento').isIn(['ENTRADA', 'SALIDA', 'REINGRESO'])
    .withMessage('El tipo de movimiento debe ser ENTRADA, SALIDA o REINGRESO'),
  body('cantidad').isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
  body('motivo').trim().isLength({ min: 2, max: 100 })
    .withMessage('El motivo debe tener entre 2 y 100 caracteres'),
  body('id_inventario').isInt({ min: 1 })
    .withMessage('El ID de inventario es obligatorio'),
];

const validarActualizar = [
  ...validarId,
  validarCamposPermitidos(['motivo']),
  body('motivo').optional().trim().isLength({ min: 2, max: 100 })
    .withMessage('El motivo debe tener entre 2 y 100 caracteres'),
];

module.exports = {
  validarId,
  validarPaginacion,
  validarCrear,
  validarActualizar,
};
