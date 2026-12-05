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
  validarCamposPermitidos(['nombre', 'descripcion']),
  body('nombre').trim().isLength({ min: 2, max: 45 })
    .withMessage('El nombre debe tener entre 2 y 45 caracteres'),
  body('descripcion').optional({ nullable: true }).trim().isLength({ max: 100 })
    .withMessage('La descripción no puede superar 100 caracteres'),
];

const validarActualizar = [
  ...validarId,
  validarCamposPermitidos(['nombre', 'descripcion']),
  body('nombre').optional().trim().isLength({ min: 2, max: 45 })
    .withMessage('El nombre debe tener entre 2 y 45 caracteres'),
  body('descripcion').optional({ nullable: true }).trim().isLength({ max: 100 })
    .withMessage('La descripción no puede superar 100 caracteres'),
];

module.exports = {
  validarId,
  validarPaginacion,
  validarCrear,
  validarActualizar,
};
