const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const crearRutasEnvio = require('../src/routes/envio.routes').crearRutasEnvio;
const manejarErrores = require('../src/middlewares/manejar-errores.middleware');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-for-unit-tests-32chars';

function crearAutenticarFalso(secreto) {
  return function autenticar(req, res, next) {
    const autorizacion = req.get('authorization') || '';
    const coincidencia = autorizacion.match(/^Bearer\s+(\S+)$/i);
    if (!coincidencia) {
      return res.status(401).json({ ok: false, error: { code: 'TOKEN_REQUERIDO' } });
    }
    try {
      jwt.verify(coincidencia[1], secreto, { algorithms: ['HS256'] });
    } catch (error) {
      return res.status(401).json({ ok: false, error: { code: 'TOKEN_INVALIDO' } });
    }
    req.usuario = { id: 1 };
    return next();
  };
}

function crearRequerirRolFalso(nombresRoles) {
  return async function requerirRol(req, res, next) {
    // En pruebas simulamos que el usuario tiene el rol requerido
    req.usuario.rol = 'Administrador';
    return next();
  };
}

function crearServicioFalso() {
  return {
    async geocodificar(direccion) {
      return {
        direccion_entrada: direccion,
        latitud: 6.2518,
        longitud: -75.5636,
        direccion_normalizada: 'Calle 10, Medellin, Colombia',
        proveedor: 'nominatim',
        desde_cache: false,
      };
    },
    async cotizar(origen, destino) {
      return {
        origen, destino,
        coordenadas: {
          origen: { latitud: 6.2518, longitud: -75.5636 },
          destino: { latitud: 6.2019, longitud: -75.5718 },
        },
        ruta: { distancia_km: 5.5, tiempo_min: 10, proveedor: 'openrouteservice', desde_cache: false },
        costo_flete: 11600,
        moneda: 'COP',
        aviso: null,
      };
    },
    async listarCotizaciones({ page = 1, limit = 10 }) {
      return {
        data: [],
        meta: { page: Number(page), limit: Number(limit), total: 0 },
      };
    },
  };
}

function crearApp(servicio) {
  const app = express();
  app.use(express.json());

  const autenticar = crearAutenticarFalso(process.env.JWT_SECRET);
  const bodega = crearRequerirRolFalso(['Administrador', 'Vendedor']);
  const proteger = [autenticar, bodega];

  const validarCampos = require('../src/middlewares/validar-campos.middleware');
  const { validarGeocodificar, validarCotizar, validarListarCotizaciones } =
    require('../src/middlewares/envio.validator');

  app.get(
    '/api/v1/envio/geocodificar',
    ...proteger,
    validarGeocodificar,
    validarCampos,
    async (req, res) => {
      const resultado = await servicio.geocodificar(req.query.direccion);
      res.json({
        ok: true,
        data: {
          direccion_entrada: resultado.direccion_entrada,
          latitud: resultado.latitud,
          longitud: resultado.longitud,
          direccion_normalizada: resultado.direccion_normalizada,
          proveedor: resultado.proveedor,
          desde_cache: Boolean(resultado.desde_cache),
        },
        meta: null,
        error: null,
      });
    }
  );

  app.get(
    '/api/v1/envio/cotizar',
    ...proteger,
    validarCotizar,
    validarCampos,
    async (req, res) => {
      const resultado = await servicio.cotizar(req.query.origen, req.query.destino);
      res.json({
        ok: true,
        data: resultado,
        meta: null,
        error: null,
      });
    }
  );

  app.get(
    '/api/v1/envio/cotizaciones',
    ...proteger,
    validarListarCotizaciones,
    validarCampos,
    async (req, res) => {
      const resultado = await servicio.listarCotizaciones(req.query);
      res.json({
        ok: true,
        data: resultado.data,
        meta: resultado.meta,
        error: null,
      });
    }
  );

  app.use((err, req, res, next) => {
    const status = err.statusCode || 500;
    res.status(status).json({
      ok: false,
      data: null,
      meta: null,
      error: {
        code: err.code || 'ERROR_INTERNO',
        message: err.message,
        details: err.details || null,
      },
    });
  });

  return app;
}

test('rutas de envio: geocodificar sin token -> 401', async (t) => {
  const servicio = crearServicioFalso();
  const app = crearApp(servicio);
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const respuesta = await fetch(`http://127.0.0.1:${port}/api/v1/envio/geocodificar?direccion=Calle 10`);
  assert.equal(respuesta.status, 401);
});

test('rutas de envio: geocodificar con token y direccion valida -> 200', async (t) => {
  const servicio = crearServicioFalso();
  const app = crearApp(servicio);
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const respuesta = await fetch(
    `http://127.0.0.1:${port}/api/v1/envio/geocodificar?direccion=Calle%2010%20Medellin`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  assert.equal(respuesta.status, 200);
  const cuerpo = await respuesta.json();
  assert.equal(cuerpo.ok, true);
  assert.equal(cuerpo.data.direccion_entrada, 'Calle 10 Medellin');
  assert.equal(cuerpo.data.latitud, 6.2518);
  assert.equal(cuerpo.error, null);
});

test('rutas de envio: cotizar con origen y destino validos -> 200', async (t) => {
  const servicio = crearServicioFalso();
  const app = crearApp(servicio);
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const respuesta = await fetch(
    `http://127.0.0.1:${port}/api/v1/envio/cotizar?origen=Calle%2010%20Medellin&destino=Calle%2020%20Medellin`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  assert.equal(respuesta.status, 200);
  const cuerpo = await respuesta.json();
  assert.equal(cuerpo.ok, true);
  assert.ok(cuerpo.data.ruta.distancia_km > 0);
  assert.ok(cuerpo.data.costo_flete > 0);
  assert.equal(cuerpo.data.moneda, 'COP');
  assert.equal(cuerpo.error, null);
});

test('rutas de envio: cotizar sin origen -> 422', async (t) => {
  const servicio = crearServicioFalso();
  const app = crearApp(servicio);
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const respuesta = await fetch(
    `http://127.0.0.1:${port}/api/v1/envio/cotizar?destino=Calle%2020%20Medellin`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  assert.equal(respuesta.status, 422);
  const cuerpo = await respuesta.json();
  assert.equal(cuerpo.ok, false);
  assert.equal(cuerpo.error.code, 'VALIDACION_FALLIDA');
});

test('rutas de envio: listar cotizaciones -> 200 con sobre uniforme', async (t) => {
  const servicio = crearServicioFalso();
  const app = crearApp(servicio);
  const server = app.listen(0);
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const token = jwt.sign({ sub: '1' }, process.env.JWT_SECRET);
  const respuesta = await fetch(
    `http://127.0.0.1:${port}/api/v1/envio/cotizaciones?page=1&limit=10`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  assert.equal(respuesta.status, 200);
  const cuerpo = await respuesta.json();
  assert.equal(cuerpo.ok, true);
  assert.deepEqual(cuerpo.meta, { page: 1, limit: 10, total: 0 });
  assert.equal(cuerpo.error, null);
});

test('rutas reales guardan cotización calculada y limitan pedido al vendedor asignado', async (t) => {
  let cotizacionGuardada;
  let filtrosLista;
  const service = {
    async cotizar(origen, destino) {
      return {
        origen,
        destino,
        lat_origen: 6.25,
        lng_origen: -75.56,
        lat_destino: 6.2,
        lng_destino: -75.57,
        distancia_km: 7.5,
        tiempo_min: 30,
        costo_flete: 14000,
        proveedor_ruta: 'openrouteservice',
      };
    },
    async registrarCotizacion(datos) {
      cotizacionGuardada = datos;
      return { id_cotizacion: 32, distancia_km: datos.distanciaKm };
    },
    async listarCotizaciones(filtros) {
      filtrosLista = filtros;
      return { data: [], meta: { page: 1, limit: 10, total: 0 } };
    },
  };
  const rolesRepository = {
    async tieneRol(id, roles) {
      return (id === 1 && roles.includes('Administrador'))
        || (id === 2 && roles.includes('Vendedor'));
    },
  };
  const pedidosRepository = {
    async obtenerPorId(id, connection, filtros) {
      return id === 9 && filtros.id_vendedor_asignado === 2 ? { id_pedido: 9 } : null;
    },
  };
  const app = express();
  app.use(express.json());
  app.use('/api/v1', crearRutasEnvio({
    repositorio: {},
    rolesRepository,
    pedidosRepository,
    service,
    jwtSecret: process.env.JWT_SECRET,
  }));
  app.use(manejarErrores);
  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  }));
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  const token = jwt.sign({ sub: '2' }, process.env.JWT_SECRET);
  const respuesta = await fetch(`${baseUrl}/pedidos/9/cotizacion`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      origen: 'Origen comprobado',
      destino: 'Destino comprobado',
    }),
  });
  assert.equal(respuesta.status, 200);
  assert.equal(cotizacionGuardada.idPedido, 9);
  assert.equal(cotizacionGuardada.idUsuario, 2);
  assert.equal(cotizacionGuardada.distanciaKm, 7.5);

  const listado = await fetch(`${baseUrl}/envio/cotizaciones?page=1&limit=10`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(listado.status, 200);
  assert.equal(filtrosLista.idUsuario, 2);
});
