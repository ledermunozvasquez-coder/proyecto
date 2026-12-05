const { query, body, param } = require('express-validator');

function validarObjeto(campos) {
  return body().custom((valor) => (
    valor
    && typeof valor === 'object'
    && !Array.isArray(valor)
    && Object.keys(valor).every((campo) => campos.includes(campo))
  )).withMessage('La solicitud contiene campos no permitidos');
}

const validarGeocodificar = [
  query('direccion').trim().isLength({ min: 3, max: 200 })
    .withMessage('La direccion debe tener entre 3 y 200 caracteres'),
];

const validarCotizar = [
  query('origen').trim().isLength({ min: 3, max: 200 })
    .withMessage('El origen debe tener entre 3 y 200 caracteres'),
  query('destino').trim().isLength({ min: 3, max: 200 })
    .withMessage('El destino debe tener entre 3 y 200 caracteres'),
];

const validarListarCotizaciones = [
  query('page').optional().isInt({ min: 1 })
    .withMessage('La pagina debe ser un entero positivo'),
  query('limit').optional().isInt({ min: 1, max: 100 })
    .withMessage('El limite debe estar entre 1 y 100'),
];

const validarRegistrarEnvio = [
  param('id').isInt({ min: 1 })
    .withMessage('El id del pedido debe ser un entero positivo'),
  validarObjeto(['origen', 'destino']),
  body('origen').trim().isLength({ min: 3, max: 200 })
    .withMessage('El origen debe tener entre 3 y 200 caracteres'),
  body('destino').trim().isLength({ min: 3, max: 200 })
    .withMessage('El destino debe tener entre 3 y 200 caracteres'),
];

module.exports = {
  validarGeocodificar,
  validarCotizar,
  validarListarCotizaciones,
  validarRegistrarEnvio,
};
