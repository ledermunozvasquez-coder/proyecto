const { responderExito, responderError } = require('../utils/respuesta-api');

function crearControladorEnvio(servicio) {
  function ejecutar(accion) {
    return async (req, res, next) => {
      try {
        await accion(req, res);
      } catch (error) {
        next(error);
      }
    };
  }

  return {
    geocodificar: ejecutar(async (req, res) => {
      const resultado = await servicio.geocodificar(req.query.direccion);
      responderExito(res, {
        direccion_entrada: resultado.direccion_entrada,
        latitud: resultado.latitud,
        longitud: resultado.longitud,
        direccion_normalizada: resultado.direccion_normalizada,
        proveedor: resultado.proveedor,
        desde_cache: Boolean(resultado.desde_cache),
      });
    }),

    cotizar: ejecutar(async (req, res) => {
      const resultado = await servicio.cotizar(req.query.origen, req.query.destino);
      responderExito(res, {
        origen: resultado.origen,
        destino: resultado.destino,
        coordenadas: {
          origen: { latitud: resultado.lat_origen, longitud: resultado.lng_origen },
          destino: { latitud: resultado.lat_destino, longitud: resultado.lng_destino },
        },
        ruta: {
          distancia_km: resultado.distancia_km,
          tiempo_min: resultado.tiempo_min,
          proveedor: resultado.proveedor_ruta,
          desde_cache: Boolean(resultado.desde_cache),
        },
        costo_flete: resultado.costo_flete,
        moneda: 'COP',
        aviso: resultado.aviso || null,
      });
    }),

    registrarCotizacionEnPedido: ejecutar(async (req, res) => {
      const { id } = req.params;
      const {
        origen, destino,
      } = req.body;

      const idUsuario = Number(req.usuario && req.usuario.id);
      const cotizacion = await servicio.cotizar(origen, destino);

      const resultado = await servicio.registrarCotizacion({
        origen: cotizacion.origen,
        destino: cotizacion.destino,
        latOrigen: cotizacion.lat_origen,
        lngOrigen: cotizacion.lng_origen,
        latDestino: cotizacion.lat_destino,
        lngDestino: cotizacion.lng_destino,
        distanciaKm: cotizacion.distancia_km,
        tiempoMin: cotizacion.tiempo_min,
        costoFlete: cotizacion.costo_flete,
        idUsuario,
        idPedido: Number(id),
      });

      responderExito(res, {
        id_pedido: Number(id),
        id_cotizacion: resultado.id_cotizacion,
        distancia_km: cotizacion.distancia_km,
        tiempo_min: cotizacion.tiempo_min,
        costo_flete: cotizacion.costo_flete,
        moneda: 'COP',
      }, null, 200);
    }),

    listarCotizaciones: ejecutar(async (req, res) => {
      const resultado = await servicio.listarCotizaciones({
        ...req.query,
        idUsuario: req.envioScope,
      });
      responderExito(res, resultado.data, resultado.meta);
    }),
  };
}

module.exports = crearControladorEnvio;
