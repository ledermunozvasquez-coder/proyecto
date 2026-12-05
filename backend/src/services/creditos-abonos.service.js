const ErrorAplicacion = require('../utils/error-aplicacion');
const crypto = require('node:crypto');
const PDFDocument = require('pdfkit');
const { crearCredito } = require('../models/credito.model');
const { crearAbono } = require('../models/abono.model');

const CAMPOS_CREDITO_PENDIENTES = [
  'La política de intereses de mora no está definida (TBD-07)',
];

const CAMPOS_ABONO_PENDIENTES = [];

function errorNoEncontrado(entidad) {
  const esCredito = entidad === 'crédito';
  return new ErrorAplicacion(
    esCredito ? 'Crédito no encontrado' : 'Abono no encontrado',
    {
      statusCode: 404,
      code: esCredito ? 'CREDITO_NO_ENCONTRADO' : 'ABONO_NO_ENCONTRADO',
    }
  );
}

function crearError(mensaje, statusCode, code, details = null) {
  return new ErrorAplicacion(mensaje, { statusCode, code, details });
}

async function ajustarSaldoVentaPorPedido(idPedido, monto, operacion, conexion) {
  const [ventas] = await conexion.execute(
    `SELECT id, valor_total, pago, saldo_pendiente
     FROM Ventas
     WHERE pedido_id = ? AND estado = 'ACTIVA'
     LIMIT 1
     FOR UPDATE`,
    [idPedido]
  );
  if (ventas.length === 0) return;

  const venta = ventas[0];
  const total = aCentavos(venta.valor_total);
  const saldoActual = aCentavos(venta.saldo_pendiente || 0);
  const montoCentavos = aCentavos(monto);
  const saldoNuevo = operacion === 'aprobar'
    ? saldoActual - montoCentavos
    : Math.min(total, saldoActual + montoCentavos);
  if (saldoNuevo < 0 || saldoNuevo > total) {
    throw crearError(
      'El saldo de la venta vinculada no es consistente con el abono',
      409,
      'SALDO_VENTA_INCONSISTENTE',
      { id_venta: Number(venta.id), saldo_actual: saldoActual / 100 }
    );
  }
  await conexion.execute(
    `UPDATE Ventas
     SET saldo_pendiente = ?, pago = ?
     WHERE id = ?`,
    [saldoNuevo / 100, (total - saldoNuevo) / 100, venta.id]
  );
}

function aCentavos(valor) {
  return Math.round(Number(valor) * 100);
}

function generarCodigo(prefijo, longitud) {
  return `${prefijo}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`
    .slice(0, longitud);
}

function crearServicioCreditosAbonos(repository) {
  function adjuntarMeta(data, meta, camposNoDisponibles) {
    return {
      data,
      meta: {
        ...meta,
        campos_no_disponibles: camposNoDisponibles,
      },
    };
  }

  async function obtenerCreditoActivoPorCliente(conexion, idCliente) {
    const [filas] = await conexion.execute(
      `SELECT id, cupo_maximo, saldo_pendiente, estado_credito
       FROM Credito
       WHERE Clientes_id = ?
         AND LOWER(estado_credito) IN ('vigente', 'habilitado')
       LIMIT 1`,
      [idCliente]
    );
    return filas.length > 0 ? filas[0] : null;
  }

  async function validarCupoCredito(conexion, idCliente, montoPedido) {
    const credito = await obtenerCreditoActivoPorCliente(conexion, idCliente);
    if (!credito) {
      throw crearError(
        'El cliente no tiene un crédito vigente para cubrir este pedido',
        409,
        'CUPO_CREDITO_INSUFICIENTE',
        { id_cliente: idCliente, monto_pedido: montoPedido }
      );
    }
    const cupoDisponibleCentavos = aCentavos(credito.cupo_maximo)
      - aCentavos(credito.saldo_pendiente);
    if (cupoDisponibleCentavos < aCentavos(montoPedido)) {
      const cupoDisponible = cupoDisponibleCentavos / 100;
      throw crearError(
        'El cupo de crédito disponible es insuficiente para este pedido',
        409,
        'CUPO_CREDITO_INSUFICIENTE',
        {
          id_cliente: idCliente,
          cupo_disponible: cupoDisponible,
          monto_pedido: Number(montoPedido),
        }
      );
    }
    return credito.id;
  }

  async function validarSoporteNoDuplicado(conexion, idPedido, soporteUrl) {
    if (!soporteUrl) return;
    const [abonosDuplicados] = await conexion.execute(
      `SELECT id FROM Abonos
       WHERE pedido_id = ?
         AND soporte_url = ?
         AND COALESCE(estado, 'pagado') <> 'anulado'
       LIMIT 1
       FOR UPDATE`,
      [idPedido, soporteUrl]
    );
    if (abonosDuplicados.length > 0) {
      throw crearError(
        'El soporte ya está asociado a un abono de este pedido',
        409,
        'SOPORTE_ABONO_DUPLICADO'
      );
    }
  }

  return {
    async listarCreditos(filtros = {}) {
      const resultado = await repository.listarCreditos({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
        estado: filtros.estado,
        sort: filtros.sort || 'fecha',
        order: filtros.order || 'desc',
        id_vendedor_asignado: filtros.id_vendedor_asignado,
      });
      return adjuntarMeta(
        resultado.data.map(crearCredito),
        resultado.meta,
        CAMPOS_CREDITO_PENDIENTES
      );
    },

    async obtenerCredito(id, idVendedor = null) {
      const fila = await repository.obtenerCreditoPorId(
        Number(id),
        undefined,
        idVendedor
      );
      if (!fila) throw errorNoEncontrado('crédito');
      return adjuntarMeta(
        crearCredito(fila),
        undefined,
        CAMPOS_CREDITO_PENDIENTES
      );
    },

    async cambiarEstadoCredito(id, estado) {
      if (!['habilitado', 'vencido', 'finalizado'].includes(estado)) {
        throw new ErrorAplicacion('El estado del crédito no es válido', {
          statusCode: 422,
          code: 'ESTADO_CREDITO_INVALIDO',
        });
      }
      await repository.ejecutarTransaccion(async (conexion) => {
        const [filas] = await conexion.execute(
          'SELECT id, saldo_pendiente FROM Credito WHERE id = ? FOR UPDATE',
          [Number(id)]
        );
        if (filas.length === 0) throw errorNoEncontrado('crédito');
        if (estado === 'finalizado' && Number(filas[0].saldo_pendiente) !== 0) {
          throw crearError(
            'No se puede finalizar un crédito con saldo pendiente',
            409,
            'CREDITO_CON_SALDO',
            { saldo_pendiente: Number(filas[0].saldo_pendiente) }
          );
        }
        await repository.actualizarEstadoCredito(Number(id), estado, conexion);
      });
      return { id_credito: Number(id), estado };
    },

    async listarAbonos(filtros = {}) {
      const resultado = await repository.listarAbonos({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
        cliente: (filtros.cliente || '').trim(),
        desde: filtros.desde,
        hasta: filtros.hasta,
        estado: filtros.estado,
        id_vendedor_asignado: filtros.id_vendedor_asignado,
        id_cliente_usuario: filtros.id_cliente_usuario,
      });
      return adjuntarMeta(
        resultado.data.map(crearAbono),
        resultado.meta,
        CAMPOS_ABONO_PENDIENTES
      );
    },

    async obtenerAbono(id, filtros = {}) {
      const fila = await repository.obtenerAbonoPorId(
        Number(id),
        undefined,
        filtros.id_vendedor_asignado || null,
        filtros.id_cliente_usuario || null
      );
      if (!fila) throw errorNoEncontrado('abono');
      return adjuntarMeta(
        crearAbono(fila),
        undefined,
        CAMPOS_ABONO_PENDIENTES
      );
    },

    async crearCredito(datos, usuario) {
      const idCredito = await repository.ejecutarTransaccion(async (conexion) => {
        const [clientes] = await conexion.execute(
          `SELECT c.id, c.estado_cliente, tc.nombre AS tipo_cliente
           FROM Clientes c
           INNER JOIN Tipo_Cliente tc ON tc.id = c.Tipo_Cliente_id
           WHERE c.id = ?
           FOR UPDATE`,
          [Number(datos.id_cliente)]
        );
        if (clientes.length === 0 || Number(clientes[0].estado_cliente) !== 1) {
          throw crearError('El cliente no existe o está inactivo', 404, 'CLIENTE_NO_ENCONTRADO');
        }
        if (String(clientes[0].tipo_cliente).toLowerCase() !== 'mayorista') {
          throw crearError('Solo los clientes mayoristas pueden tener crédito', 409, 'CLIENTE_NO_MAYORISTA');
        }
        const [activos] = await conexion.execute(
          `SELECT id FROM Credito
           WHERE Clientes_id = ?
             AND LOWER(estado_credito) IN ('habilitado', 'vigente')
           LIMIT 1
           FOR UPDATE`,
          [Number(datos.id_cliente)]
        );
        if (activos.length > 0) {
          throw crearError('El cliente ya tiene un crédito habilitado', 409, 'CREDITO_ACTIVO_EXISTENTE');
        }
        return repository.crearCredito({
          ...datos,
          codigo: generarCodigo('CR', 15),
          id_otorgado_por: Number(usuario.id),
        }, conexion);
      });
      const credito = await repository.obtenerCreditoPorId(idCredito);
      return crearCredito(credito);
    },
    async anularCredito(id, datos) {
      if (!datos.motivo || datos.motivo.trim().length < 2 || !datos.confirmar) {
        throw crearError(
          'El motivo y la confirmación son obligatorios',
          422,
          'ANULACION_CREDITO_INVALIDA'
        );
      }
      await repository.ejecutarTransaccion(async (conexion) => {
        const [filas] = await conexion.execute(
          'SELECT id, estado_credito FROM Credito WHERE id = ? FOR UPDATE',
          [Number(id)]
        );
        if (filas.length === 0) throw errorNoEncontrado('crédito');
        if (String(filas[0].estado_credito).toLowerCase() === 'anulado') {
          throw crearError('El crédito ya está anulado', 409, 'CREDITO_YA_ANULADO');
        }
        await repository.actualizarEstadoCredito(
          Number(id),
          'anulado',
          conexion,
          datos.motivo.trim()
        );
      });
      return { id_credito: Number(id), estado: 'anulado', motivo: datos.motivo.trim() };
    },
    async listarCreditosPropios(idUsuario, filtros = {}) {
      const resultado = await repository.listarCreditosPropios(
        Number(idUsuario),
        {
          page: Number(filtros.page || 1),
          limit: Number(filtros.limit || 10),
          q: (filtros.q || '').trim(),
        }
      );
      return adjuntarMeta(
        resultado.data.map(crearCredito),
        resultado.meta,
        CAMPOS_CREDITO_PENDIENTES
      );
    },
    async registrarAbono(idPedido, datos, usuario) {
      const idAbono = await repository.ejecutarTransaccion(async (conexion) => {
        const [pedido] = await conexion.execute(
          `SELECT p.id, p.Clientes_id, p.credito_id, p.metodo_pago, p.estado,
                  COALESCE((SELECT SUM(dp.precio_total)
                            FROM Detalle_pedido dp
                            WHERE dp.Pedidos_id = p.id), 0) AS total_pedido
           FROM Pedidos p WHERE p.id = ?
           FOR UPDATE`,
          [Number(idPedido)]
        );
        if (pedido.length === 0) {
          throw crearError('Pedido no encontrado', 404, 'PEDIDO_NO_ENCONTRADO');
        }
        if (String(pedido[0].estado).toLowerCase() === 'anulado') {
          throw crearError('No se puede abonar un pedido anulado', 409, 'PEDIDO_ANULADO');
        }

        const montoAbono = Number(datos.monto);
        if (!Number.isFinite(montoAbono) || montoAbono <= 0) {
          throw crearError(
            'El monto del abono debe ser mayor a cero',
            422,
            'MONTO_INVALIDO'
          );
        }
        const totalComprometido = await repository.obtenerSaldoComprometidoPedido(
          Number(idPedido),
          conexion
        );
        const saldoPedidoCentavos = aCentavos(pedido[0].total_pedido)
          - aCentavos(totalComprometido);
        const saldoPedido = saldoPedidoCentavos / 100;
        if (saldoPedidoCentavos < 0) {
          throw crearError(
            'La suma de abonos registrados supera el total del pedido',
            409,
            'SALDO_PEDIDO_INCONSISTENTE'
          );
        }
        if (aCentavos(montoAbono) > saldoPedidoCentavos) {
          throw crearError(
            `El monto del abono (${montoAbono}) supera el saldo pendiente del pedido (${saldoPedido})`,
            409,
            'MONTO_EXCEDE_SALDO_PEDIDO',
            { monto_abono: montoAbono, saldo_pedido: saldoPedido }
          );
        }

        const idCredito = pedido[0].credito_id == null
          ? null
          : Number(pedido[0].credito_id);
        if (String(pedido[0].metodo_pago).toLowerCase() === 'credito' && !idCredito) {
          throw crearError('El pedido a crédito no tiene crédito asociado', 409, 'PEDIDO_SIN_CREDITO');
        }
        if (datos.Credito_id != null && Number(datos.Credito_id) !== idCredito) {
          throw crearError('El crédito no corresponde al pedido', 409, 'CREDITO_NO_CORRESPONDE_PEDIDO');
        }
        if (String(datos.metodo_pago).toLowerCase() === 'transferencia' &&
            (!datos.soporte_url || !datos.soporte_url.trim())) {
          throw crearError('El soporte de transferencia es obligatorio', 422, 'SOPORTE_REQUERIDO');
        }
        await validarSoporteNoDuplicado(
          conexion,
          Number(idPedido),
          datos.soporte_url && datos.soporte_url.trim()
        );

        const [metodos] = await conexion.execute(
          'SELECT id FROM Metodos_de_pago WHERE LOWER(nombre) = LOWER(?) LIMIT 1',
          [datos.metodo_pago]
        );
        if (metodos.length === 0) {
          throw crearError(
            'El método de pago no existe',
            422,
            'METODO_PAGO_NO_ENCONTRADO',
            { metodo_pago: datos.metodo_pago }
          );
        }

        const resultado = await repository.insertarAbono({
          monto: montoAbono,
          fecha: new Date().toISOString().slice(0, 19).replace('T', ' '),
          observaciones: datos.observaciones || null,
          Credito_id: idCredito,
          Metodos_de_pago_id: metodos[0].id,
          pedido_id: Number(idPedido),
          codigo: generarCodigo('AB', 20),
          soporte_url: datos.soporte_url || null,
          estado: 'pagado',
          registrado_por: 'bodega',
          nota_credito: datos.nota_credito || null,
        }, conexion);

        if (idCredito) {
          const [credito] = await conexion.execute(
            'SELECT saldo_pendiente, estado_credito FROM Credito WHERE id = ? FOR UPDATE',
            [idCredito]
          );
          if (credito.length === 0) {
            throw crearError('Crédito no encontrado', 404, 'CREDITO_NO_ENCONTRADO');
          }
          const nuevoSaldoCentavos = aCentavos(credito[0].saldo_pendiente)
            - aCentavos(montoAbono);
          if (nuevoSaldoCentavos < 0) {
            throw crearError(
              'El abono excede el saldo pendiente del crédito',
              409,
              'MONTO_EXCEDE_SALDO_CREDITO',
              { monto_abono: montoAbono, saldo_credito: Number(credito[0].saldo_pendiente) }
            );
          }
          await repository.actualizarSaldoCredito(
            idCredito,
            nuevoSaldoCentavos / 100,
            conexion
          );
        }

        return { id_abono: resultado.id_abono };
      });

      return {
        id_abono: idAbono.id_abono,
        mensaje: 'Abono registrado correctamente',
        id_pedido: Number(idPedido),
      };
    },

    async registrarAbonoPropio(idUsuario, idPedido, datos) {
      if (String(datos.metodo_pago).toLowerCase() !== 'transferencia') {
        throw crearError(
          'El cliente solo puede reportar transferencias',
          422,
          'METODO_PAGO_NO_PERMITIDO'
        );
      }
      if (!datos.soporte_url || !datos.soporte_url.trim()) {
        throw crearError('El soporte de transferencia es obligatorio', 422, 'SOPORTE_REQUERIDO');
      }
      const idAbono = await repository.ejecutarTransaccion(async (conexion) => {
        const [clientes] = await conexion.execute(
          `SELECT id FROM Clientes
           WHERE Usuario_id = ? AND estado_cliente = 1
           FOR UPDATE`,
          [Number(idUsuario)]
        );
        if (clientes.length === 0) {
          throw crearError('La cuenta no está vinculada a un cliente activo', 403, 'CLIENTE_NO_VINCULADO');
        }
        const [pedidos] = await conexion.execute(
          `SELECT p.id, p.Clientes_id, p.credito_id, p.estado, p.metodo_pago,
                  COALESCE((SELECT SUM(dp.precio_total)
                            FROM Detalle_pedido dp
                            WHERE dp.Pedidos_id = p.id), 0) AS total_pedido
           FROM Pedidos p
           WHERE p.id = ? AND p.Clientes_id = ?
           FOR UPDATE`,
          [Number(idPedido), Number(clientes[0].id)]
        );
        if (pedidos.length === 0) {
          throw crearError('Pedido no encontrado para este cliente', 404, 'PEDIDO_NO_ENCONTRADO');
        }
        const pedido = pedidos[0];
        if (String(pedido.estado).toLowerCase() === 'anulado') {
          throw crearError('No se puede reportar un abono a un pedido anulado', 409, 'PEDIDO_ANULADO');
        }
        const comprometido = await repository.obtenerSaldoComprometidoPedido(
          Number(idPedido),
          conexion
        );
        const saldoCentavos = aCentavos(pedido.total_pedido) - aCentavos(comprometido);
        const saldo = saldoCentavos / 100;
        const monto = Number(datos.monto);
        if (!Number.isFinite(monto) || monto <= 0) {
          throw crearError('El monto debe ser mayor a cero', 422, 'MONTO_INVALIDO');
        }
        if (saldoCentavos < 0 || aCentavos(monto) > saldoCentavos) {
          throw crearError('El monto supera el saldo pendiente del pedido', 409, 'MONTO_EXCEDE_SALDO_PEDIDO', {
            monto_abono: monto,
            saldo_pedido: saldo,
          });
        }
        const [metodos] = await conexion.execute(
          `SELECT id FROM Metodos_de_pago
           WHERE LOWER(nombre) = LOWER(?) LIMIT 1`,
          [datos.metodo_pago]
        );
        if (metodos.length === 0) {
          throw crearError('Método de pago no encontrado', 422, 'METODO_PAGO_NO_ENCONTRADO');
        }
        if (String(pedido.metodo_pago).toLowerCase() === 'credito' &&
            pedido.credito_id == null) {
          throw crearError(
            'El pedido a crédito no tiene un crédito asociado',
            409,
            'PEDIDO_SIN_CREDITO'
          );
        }
        if (pedido.credito_id != null) {
          const [creditos] = await conexion.execute(
            `SELECT id FROM Credito
             WHERE id = ? AND Clientes_id = ?
             FOR UPDATE`,
            [Number(pedido.credito_id), Number(clientes[0].id)]
          );
          if (creditos.length === 0) {
            throw crearError(
              'El crédito no corresponde al cliente del pedido',
              409,
              'CREDITO_NO_CORRESPONDE_PEDIDO'
            );
          }
        }
        await validarSoporteNoDuplicado(
          conexion,
          Number(idPedido),
          datos.soporte_url.trim()
        );
        const resultado = await repository.insertarAbono({
          monto,
          observaciones: datos.observaciones || null,
          Credito_id: pedido.credito_id,
          Metodos_de_pago_id: metodos[0].id,
          pedido_id: Number(idPedido),
          codigo: generarCodigo('AB', 20),
          soporte_url: datos.soporte_url.trim(),
          estado: 'pendiente',
          registrado_por: 'cliente',
          nota_credito: datos.nota_credito || null,
        }, conexion);
        return resultado.id_abono;
      });
      return {
        id_abono: idAbono,
        id_pedido: Number(idPedido),
        estado: 'pendiente',
        mensaje: 'Abono reportado; queda pendiente de verificación.',
      };
    },
    async verificarAbono(id, datos) {
      if (!['aprobar', 'rechazar'].includes(datos.accion)) {
        throw crearError('La acción debe ser aprobar o rechazar', 422, 'ACCION_INVALIDA');
      }
      if (datos.accion === 'rechazar' &&
          (!datos.motivo || datos.motivo.trim().length < 2)) {
        throw crearError('El motivo de rechazo es obligatorio', 422, 'MOTIVO_RECHAZO_REQUERIDO');
      }
      await repository.ejecutarTransaccion(async (conexion) => {
        const abono = await repository.obtenerAbonoConBloqueo(Number(id), conexion);
        if (!abono) throw errorNoEncontrado('abono');
        if (abono.estado !== 'pendiente') {
          throw crearError('Solo se pueden verificar abonos pendientes', 409, 'ABONO_NO_PENDIENTE');
        }
        if (datos.accion === 'rechazar') {
          await repository.actualizarEstadoAbono(
            Number(id),
            'anulado',
            datos.motivo.trim(),
            conexion
          );
          return;
        }
        if (!abono.pedido_id) {
          throw crearError(
            'El abono no está asociado a un pedido y no se puede aprobar automáticamente',
            409,
            'ABONO_SIN_PEDIDO'
          );
        }
        const [pedidos] = await conexion.execute(
          `SELECT p.id, p.credito_id,
                  COALESCE((SELECT SUM(dp.precio_total) FROM Detalle_pedido dp
                            WHERE dp.Pedidos_id = p.id), 0) AS total_pedido
           FROM Pedidos p WHERE p.id = ? FOR UPDATE`,
          [abono.pedido_id]
        );
        if (pedidos.length === 0) throw crearError('Pedido del abono no encontrado', 404, 'PEDIDO_NO_ENCONTRADO');
        const totalPagado = await repository.obtenerSaldoAbonosPorPedido(abono.pedido_id, conexion);
        const saldoCentavos = aCentavos(pedidos[0].total_pedido)
          - aCentavos(totalPagado);
        const saldo = saldoCentavos / 100;
        if (saldoCentavos < 0 || aCentavos(abono.monto) > saldoCentavos) {
          throw crearError('La aprobación excede el saldo pendiente del pedido', 409, 'MONTO_EXCEDE_SALDO_PEDIDO', {
            monto_abono: Number(abono.monto),
            saldo_pedido: saldo,
          });
        }
        if (pedidos[0].credito_id == null ? abono.Credito_id != null
          : Number(pedidos[0].credito_id) !== Number(abono.Credito_id)) {
          throw crearError('El crédito del abono no corresponde al pedido', 409, 'CREDITO_NO_CORRESPONDE_PEDIDO');
        }
        if (abono.Credito_id != null) {
          const [creditos] = await conexion.execute(
            'SELECT saldo_pendiente FROM Credito WHERE id = ? FOR UPDATE',
            [abono.Credito_id]
          );
          if (creditos.length === 0) throw errorNoEncontrado('crédito');
          const saldoCredito = Number(creditos[0].saldo_pendiente);
          if (aCentavos(abono.monto) > aCentavos(saldoCredito)) {
            throw crearError('El abono supera el saldo del crédito', 409, 'MONTO_EXCEDE_SALDO_CREDITO');
          }
          await repository.actualizarSaldoCredito(
            Number(abono.Credito_id),
            (aCentavos(saldoCredito) - aCentavos(abono.monto)) / 100,
            conexion
          );
        }
        await ajustarSaldoVentaPorPedido(
          Number(abono.pedido_id),
          Number(abono.monto),
          'aprobar',
          conexion
        );
        await repository.actualizarEstadoAbono(Number(id), 'pagado', null, conexion);
      });
      return { id_abono: Number(id), estado: datos.accion === 'aprobar' ? 'pagado' : 'anulado' };
    },
    async listarAbonosPropios(idUsuario, filtros = {}) {
      const resultado = await repository.listarAbonosPropios(
        Number(idUsuario),
        {
          page: Number(filtros.page || 1),
          limit: Number(filtros.limit || 10),
          q: (filtros.q || '').trim(),
          estado: filtros.estado,
          desde: filtros.desde,
          hasta: filtros.hasta,
        }
      );
      return adjuntarMeta(
        resultado.data.map(crearAbono),
        resultado.meta,
        CAMPOS_ABONO_PENDIENTES
      );
    },
    async anularAbono(id, datos) {
      if (!datos.motivo || datos.motivo.trim().length < 2 || !datos.confirmar) {
        throw crearError('El motivo y la confirmación son obligatorios', 422, 'ANULACION_ABONO_INVALIDA');
      }
      await repository.ejecutarTransaccion(async (conexion) => {
        const abono = await repository.obtenerAbonoConBloqueo(Number(id), conexion);
        if (!abono) throw errorNoEncontrado('abono');
        if (abono.estado !== 'pagado') {
          throw crearError('Solo se pueden anular abonos pagados', 409, 'ABONO_NO_PAGADO');
        }
        if (!abono.pedido_id) {
          throw crearError('El abono no está asociado a un pedido', 409, 'ABONO_SIN_PEDIDO');
        }
        const [pedidos] = await conexion.execute(
          'SELECT credito_id FROM Pedidos WHERE id = ? FOR UPDATE',
          [abono.pedido_id]
        );
        if (pedidos.length === 0) throw crearError('Pedido del abono no encontrado', 404, 'PEDIDO_NO_ENCONTRADO');
        if (pedidos[0].credito_id == null ? abono.Credito_id != null
          : Number(pedidos[0].credito_id) !== Number(abono.Credito_id)) {
          throw crearError('El crédito del abono no corresponde al pedido', 409, 'CREDITO_NO_CORRESPONDE_PEDIDO');
        }
        if (abono.Credito_id != null) {
          const [creditos] = await conexion.execute(
            'SELECT saldo_pendiente FROM Credito WHERE id = ? FOR UPDATE',
            [abono.Credito_id]
          );
          if (creditos.length === 0) throw errorNoEncontrado('crédito');
          await repository.actualizarSaldoCredito(
            Number(abono.Credito_id),
            (aCentavos(creditos[0].saldo_pendiente) + aCentavos(abono.monto)) / 100,
            conexion
          );
        }
        await ajustarSaldoVentaPorPedido(
          Number(abono.pedido_id),
          Number(abono.monto),
          'anular',
          conexion
        );
        await repository.actualizarEstadoAbono(
          Number(id),
          'anulado',
          datos.motivo.trim(),
          conexion
        );
      });
      return {
        id_abono: Number(id),
        estado: 'anulado',
        motivo: datos.motivo.trim(),
      };
    },
    async generarPdfAbono(id, filtros = {}) {
      const resultado = await this.obtenerAbono(id, filtros);
      const abono = resultado.data;
      const contenido = await new Promise((resolve, reject) => {
        const documento = new PDFDocument({ size: 'A4', margin: 48 });
        const partes = [];
        documento.on('data', (parte) => partes.push(parte));
        documento.on('error', reject);
        documento.on('end', () => resolve(Buffer.concat(partes)));
        documento.fontSize(18).text('Almacén El Hueco', { align: 'center' });
        documento.moveDown();
        documento.fontSize(14).text('Comprobante de abono');
        documento.moveDown();
        documento.fontSize(10)
          .text(`Código: ${abono.codigo || `AB-${abono.id_abono}`}`)
          .text(`Cliente: ${abono.cliente || 'No disponible'}`)
          .text(`Pedido: ${abono.codigo_pedido || abono.id_pedido || 'No asociado'}`)
          .text(`Método: ${abono.metodo_pago || 'No disponible'}`)
          .text(`Valor: ${Number(abono.monto).toFixed(2)}`)
          .text(`Fecha: ${abono.fecha || 'No disponible'}`)
          .text(`Saldo del pedido: ${abono.saldo_pedido == null ? 'No disponible' : Number(abono.saldo_pedido).toFixed(2)}`)
          .text(`Estado: ${abono.estado || 'pagado'}`);
        documento.end();
      });
      if (contenido.length > 10 * 1024 * 1024) {
        throw crearError('El comprobante supera 10 MB', 413, 'PDF_ABONO_SUPERA_LIMITE');
      }
      return {
        nombre: `comprobante-abono-${Number(id)}.pdf`,
        contenido,
      };
    },
    async listarCreditosPorVencer(dias = 5, idVendedor = null) {
      return repository.listarCreditosPorVencer(
        Math.min(30, Math.max(1, Number(dias) || 5)),
        undefined,
        idVendedor
      );
    },
    async enviarRecordatorio(id, idVendedor = null) {
      const resultado = await this.obtenerCredito(id, idVendedor);
      if (resultado.data.saldo_pendiente <= 0) {
        throw crearError(
          'El crédito no tiene saldo pendiente para recordatorio',
          409,
          'CREDITO_SIN_SALDO'
        );
      }
      throw crearError(
        'El transporte de correo no está configurado; no se envió ningún recordatorio',
        503,
        'SERVICIO_CORREO_NO_CONFIGURADO'
      );
    },
  };
}

module.exports = {
  crearServicioCreditosAbonos,
  CAMPOS_CREDITO_PENDIENTES,
  CAMPOS_ABONO_PENDIENTES,
};