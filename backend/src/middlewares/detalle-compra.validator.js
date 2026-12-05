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
  query('id_compra').optional().isInt({ min: 1 })
    .withMessage('El ID de compra debe ser un entero positivo'),
  query('id_producto').optional().isInt({ min: 1 })
    .withMessage('El ID de producto debe ser un entero positivo'),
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
  validarCamposPermitidos(['cantidad', 'precio_unitario', 'precio_total', 'fecha_compra', 'id_compra', 'id_producto']),
  body('cantidad').isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
  body('precio_unitario').isFloat({ min: 0 })
    .withMessage('El precio unitario debe ser un número no negativo'),
  body('precio_total').isFloat({ min: 0 })
    .withMessage('El precio total debe ser un número no negativo'),
  body('fecha_compra').isISO8601({ strict: true })
    .withMessage('La fecha de compra debe tener formato ISO 8601'),
  body('id_compra').isInt({ min: 1 })
    .withMessage('El ID de compra es obligatorio'),
  body('id_producto').isInt({ min: 1 })
    .withMessage('El ID de producto es obligatorio'),
];

const validarActualizar = [
  ...validarId,
  validarCamposPermitidos(['cantidad', 'precio_unitario', 'precio_total']),
  body('cantidad').optional().isInt({ min: 1 })
    .withMessage('La cantidad debe ser un entero positivo'),
  body('precio_unitario').optional().isFloat({ min: 0 })
    .withMessage('El precio unitario debe ser un número no negativo'),
  body('precio_total').optional().isFloat({ min: 0 })
    .withMessage('El precio total debe ser un número no negativo'),
];

module.exports = {
  validarId,
  validarPaginacion,
  validarCrear,
  validarActualizar,
};
