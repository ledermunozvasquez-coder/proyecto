const ErrorAplicacion = require('../utils/error-aplicacion');

function validarCantidad(cantidad) {
  const normalizada = Number(cantidad);
  if (!Number.isSafeInteger(normalizada) || normalizada <= 0) {
    throw new ErrorAplicacion('La cantidad debe ser un entero positivo', {
      statusCode: 422,
      code: 'CANTIDAD_INVALIDA',
    });
  }
  return normalizada;
}

function ejecutarOperacion(repository, conexion, operacion) {
  return conexion
    ? operacion(conexion)
    : repository.ejecutarTransaccion(operacion);
}

async function obtenerEstadoDisponible(repository, idProducto, conexion) {
  const inventario = await repository.obtenerEstadoProductoParaActualizar(
    idProducto,
    conexion
  );
  if (!inventario) {
    throw new ErrorAplicacion('No existe inventario para el producto', {
      statusCode: 404,
      code: 'INVENTARIO_NO_ENCONTRADO',
    });
  }
  if (inventario.stock_reservado === null || inventario.stock_reservado === undefined) {
    throw new ErrorAplicacion(
      'Las reservas existentes deben conciliarse antes de operar sobre el producto',
      {
        statusCode: 503,
        code: 'RESERVAS_SIN_BACKFILL',
        details: { id_producto: Number(idProducto) },
      }
    );
  }

  const stockFisico = Number(inventario.stock_fisico);
  const stockReservado = Number(inventario.stock_reservado);
  if (!Number.isSafeInteger(stockFisico) || !Number.isSafeInteger(stockReservado)
      || stockFisico < 0 || stockReservado < 0 || stockReservado > stockFisico) {
    throw new ErrorAplicacion('Las existencias físicas y reservadas son inconsistentes', {
      statusCode: 409,
      code: 'INVENTARIO_INCONSISTENTE',
      details: { id_producto: Number(idProducto) },
    });
  }
  return {
    inventario,
    stockFisico,
    stockReservado,
    disponible: stockFisico - stockReservado,
  };
}

function crearServicioInventario(repository) {
  return {
    async registrarEntrada({ idProducto, cantidad, motivo, idUsuario, conexion }) {
      const unidades = validarCantidad(cantidad);
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const inventario = await repository.obtenerPorProducto(
          idProducto,
          conexionOperacion
        );
        if (!inventario) {
          throw new ErrorAplicacion('No existe inventario para el producto', {
            statusCode: 404,
            code: 'INVENTARIO_NO_ENCONTRADO',
          });
        }

        const nuevaCantidad = Number(inventario.cantidad) + unidades;
        await repository.actualizarCantidad(
          inventario.id_inventario,
          nuevaCantidad,
          conexionOperacion
        );
        const idMovimiento = await repository.crearMovimiento({
          tipo: 'ENTRADA',
          cantidad: unidades,
          motivo,
          idInventario: inventario.id_inventario,
          idUsuario,
        }, conexionOperacion);
        return {
          id_producto: Number(idProducto),
          cantidad_anterior: Number(inventario.cantidad),
          cantidad_actual: nuevaCantidad,
          id_movimiento: idMovimiento,
        };
      });
    },

    async ajustarExistencias({
      idProducto,
      cantidadFisica,
      motivo,
      idUsuario,
      conexion,
    }) {
      const nueva = Number(cantidadFisica);
      if (!Number.isSafeInteger(nueva) || nueva < 0) {
        throw new ErrorAplicacion('La existencia física debe ser un entero no negativo', {
          statusCode: 422,
          code: 'CANTIDAD_FISICA_INVALIDA',
        });
      }
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const inventario = await repository.obtenerPorProducto(
          idProducto,
          conexionOperacion
        );
        if (!inventario) {
          throw new ErrorAplicacion('No existe inventario para el producto', {
            statusCode: 404,
            code: 'INVENTARIO_NO_ENCONTRADO',
          });
        }

        const anterior = Number(inventario.cantidad);
        if (nueva < anterior) {
          throw new ErrorAplicacion(
            'No se puede reducir el stock sin poder verificar las unidades reservadas',
            {
              statusCode: 501,
              code: 'ESQUEMA_INVENTARIO_PENDIENTE',
              details: {
                pendiente: 'Producto.stock_reservado no existe en schema.sql',
              },
            }
          );
        }
        if (nueva === anterior) {
          throw new ErrorAplicacion('El conteo no cambia la existencia actual', {
            statusCode: 422,
            code: 'AJUSTE_SIN_CAMBIOS',
          });
        }

        const diferencia = nueva - anterior;
        await repository.actualizarCantidad(
          inventario.id_inventario,
          nueva,
          conexionOperacion
        );
        const idMovimiento = await repository.crearMovimiento({
          tipo: 'AJUSTE',
          cantidad: diferencia,
          motivo,
          idInventario: inventario.id_inventario,
          idUsuario,
        }, conexionOperacion);
        return {
          id_producto: Number(idProducto),
          cantidad_anterior: anterior,
          cantidad_actual: nueva,
          id_movimiento: idMovimiento,
        };
      });
    },

    async reservar({ idProducto, cantidad, conexion }) {
      const unidades = validarCantidad(cantidad);
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const estado = await obtenerEstadoDisponible(
          repository,
          idProducto,
          conexionOperacion
        );
        if (Number(estado.inventario.estado_producto) !== 1) {
          throw new ErrorAplicacion('No se puede reservar un producto inactivo', {
            statusCode: 409,
            code: 'PRODUCTO_INACTIVO',
          });
        }
        if (estado.disponible < unidades) {
          throw new ErrorAplicacion('No hay unidades disponibles suficientes', {
            statusCode: 409,
            code: 'STOCK_INSUFICIENTE',
            details: { disponibles: estado.disponible },
          });
        }

        const nuevoReservado = estado.stockReservado + unidades;
        await repository.actualizarReservado(
          idProducto,
          nuevoReservado,
          conexionOperacion
        );
        return {
          id_producto: Number(idProducto),
          cantidad_reservada: unidades,
          stock_reservado: nuevoReservado,
          disponible: estado.disponible - unidades,
        };
      });
    },

    async liberarReserva({ idProducto, cantidad, conexion }) {
      const unidades = validarCantidad(cantidad);
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const estado = await obtenerEstadoDisponible(
          repository,
          idProducto,
          conexionOperacion
        );
        if (estado.stockReservado < unidades) {
          throw new ErrorAplicacion('La reserva a liberar supera las unidades reservadas', {
            statusCode: 409,
            code: 'RESERVA_INSUFICIENTE',
            details: { reservadas: estado.stockReservado },
          });
        }
        const nuevoReservado = estado.stockReservado - unidades;
        await repository.actualizarReservado(
          idProducto,
          nuevoReservado,
          conexionOperacion
        );
        return {
          id_producto: Number(idProducto),
          cantidad_liberada: unidades,
          stock_reservado: nuevoReservado,
          disponible: estado.disponible + unidades,
        };
      });
    },

    async reponerReserva({ idProducto, cantidad, conexion }) {
      const unidades = validarCantidad(cantidad);
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const estado = await obtenerEstadoDisponible(
          repository,
          idProducto,
          conexionOperacion
        );
        const nuevoReservado = estado.stockReservado + unidades;
        if (nuevoReservado > estado.stockFisico) {
          throw new ErrorAplicacion(
            'La reserva restaurada supera las existencias físicas',
            {
              statusCode: 409,
              code: 'INVENTARIO_INCONSISTENTE',
              details: { id_producto: Number(idProducto) },
            }
          );
        }
        await repository.actualizarReservado(
          idProducto,
          nuevoReservado,
          conexionOperacion
        );
        return {
          id_producto: Number(idProducto),
          cantidad_reservada: unidades,
          stock_reservado: nuevoReservado,
        };
      });
    },

    async registrarSalida({
      idProducto,
      cantidad,
      motivo,
      idUsuario,
      reservada = false,
      conexion,
    }) {
      const unidades = validarCantidad(cantidad);
      return ejecutarOperacion(repository, conexion, async (conexionOperacion) => {
        const estado = await obtenerEstadoDisponible(
          repository,
          idProducto,
          conexionOperacion
        );
        if (!reservada && Number(estado.inventario.estado_producto) !== 1) {
          throw new ErrorAplicacion('No se puede vender un producto inactivo', {
            statusCode: 409,
            code: 'PRODUCTO_INACTIVO',
          });
        }
        if (reservada && estado.stockReservado < unidades) {
          throw new ErrorAplicacion('La salida supera las unidades reservadas', {
            statusCode: 409,
            code: 'RESERVA_INSUFICIENTE',
            details: { reservadas: estado.stockReservado },
          });
        }
        if (!reservada && estado.disponible < unidades) {
          throw new ErrorAplicacion('No hay unidades disponibles suficientes', {
            statusCode: 409,
            code: 'STOCK_INSUFICIENTE',
            details: { disponibles: estado.disponible },
          });
        }

        const nuevoStock = estado.stockFisico - unidades;
        const nuevoReservado = reservada
          ? estado.stockReservado - unidades
          : estado.stockReservado;
        await repository.actualizarCantidad(
          estado.inventario.id_inventario,
          nuevoStock,
          conexionOperacion
        );
        if (reservada) {
          await repository.actualizarReservado(
            idProducto,
            nuevoReservado,
            conexionOperacion
          );
        }
        const idMovimiento = await repository.crearMovimiento({
          tipo: 'SALIDA',
          cantidad: unidades,
          motivo,
          idInventario: estado.inventario.id_inventario,
          idUsuario,
        }, conexionOperacion);
        return {
          id_producto: Number(idProducto),
          cantidad_anterior: estado.stockFisico,
          cantidad_actual: nuevoStock,
          stock_reservado: nuevoReservado,
          id_movimiento: idMovimiento,
        };
      });
    },

    async listarMovimientos(filtros) {
      return repository.obtenerMovimientos(filtros);
    },
  };
}

module.exports = crearServicioInventario;
