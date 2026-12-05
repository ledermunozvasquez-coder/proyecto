const ErrorAplicacion = require('../utils/error-aplicacion');
const { crearPedido } = require('../models/pedido.model');
const crearServicioInventario = require('./inventario.service');
const inventarioRepository = require('../repositories/inventario.repository');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const TAMANO_MAXIMO_ARCHIVO = 10 * 1024 * 1024;

const CAMPOS_PEDIDO_PENDIENTES = [
  'Pedidos.subtotal e IVA no son columnas físicas; el total se deriva de Detalle_pedido',
];

function errorNoEncontrado() {
  return new ErrorAplicacion('Pedido no encontrado', {
    statusCode: 404,
    code: 'PEDIDO_NO_ENCONTRADO',
  });
}

function crearError(mensaje, statusCode, code, details = null) {
  return new ErrorAplicacion(mensaje, { statusCode, code, details });
}

function aCentavos(valor) {
  return Math.round(Number(valor) * 100);
}

function crearServicioPedidos(
  repository,
  inventario = crearServicioInventario(inventarioRepository)
) {
  function adjuntarMeta(data, meta = {}) {
    return {
      data,
      meta: {
        ...meta,
        campos_no_disponibles: CAMPOS_PEDIDO_PENDIENTES,
        total_origen: 'Suma de Detalle_pedido.precio_total',
      },
    };
  }

  async function obtenerCreditoActivoPorCliente(conexion, idCliente) {
    const [filas] = await conexion.execute(
      `SELECT id, cupo_maximo, saldo_pendiente, estado_credito
       FROM Credito
       WHERE Clientes_id = ?        AND LOWER(estado_credito) IN ('vigente', 'habilitado')
       LIMIT 1
       FOR UPDATE`,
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
    const disponibleCentavos = aCentavos(credito.cupo_maximo)
      - aCentavos(credito.saldo_pendiente);
    if (disponibleCentavos < aCentavos(montoPedido)) {
      const cupoDisponible = disponibleCentavos / 100;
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
    await conexion.execute(
      `UPDATE Credito
       SET saldo_pendiente = saldo_pendiente + ?, fecha_actualizacion = CURRENT_DATE
       WHERE id = ?`,
      [Number(montoPedido), credito.id]
    );
    return credito.id;
  }

  function consolidarProductos(productos) {
    const cantidades = new Map();
    for (const producto of productos) {
      const idProducto = Number(producto.id_producto);
      const cantidad = (cantidades.get(idProducto) || 0) + Number(producto.cantidad);
      if (!Number.isSafeInteger(cantidad) || cantidad <= 0) {
        throw crearError('La cantidad total del producto no es válida', 422, 'CANTIDAD_INVALIDA', {
          id_producto: idProducto,
        });
      }
      cantidades.set(idProducto, cantidad);
    }
    return Array.from(cantidades, ([id_producto, cantidad]) => ({
      id_producto,
      cantidad,
    }));
  }

  return {
    async listar(filtros = {}) {
      const resultado = await repository.listar({
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
        estado: filtros.estado,
        desde: filtros.desde,
        hasta: filtros.hasta,
        cliente: (filtros.cliente || '').trim(),
        id_vendedor_asignado: filtros.id_vendedor_asignado,
        id_cliente_usuario: filtros.id_cliente_usuario,
      });
      return adjuntarMeta(resultado.data.map(crearPedido), resultado.meta);
    },

    async obtener(id, filtros = {}) {
      const fila = await repository.obtenerPorId(Number(id), undefined, filtros);
      if (!fila) throw errorNoEncontrado();
      return adjuntarMeta(crearPedido(fila));
    },

    async crear(datos, usuario) {
      const idPedido = await repository.ejecutarTransaccion(async (conexion) => {
        // 1. Validar cliente
        const clienteExiste = await repository.verificarClienteExiste(
          datos.id_cliente,
          conexion
        );
        if (!clienteExiste) {
          throw crearError('Cliente no encontrado', 404, 'CLIENTE_NO_ENCONTRADO');
        }
        if (usuario.id_vendedor_asignado) {
          const clienteAsignado = await repository.verificarClienteAsignado(
            datos.id_cliente,
            usuario.id_vendedor_asignado,
            conexion
          );
          if (!clienteAsignado) {
            throw crearError(
              'El cliente no está asignado a este vendedor',
              403,
              'CLIENTE_NO_ASIGNADO'
            );
          }
        }

        // 2. Validar productos y obtener precios históricos
        const detalles = [];
        for (const item of consolidarProductos(datos.productos)) {
          const producto = await repository.verificarProductoExiste(
            item.id_producto,
            conexion
          );
          if (!producto) {
            throw crearError(
              `Producto ${item.id_producto} no encontrado`,
              404,
              'PRODUCTO_NO_ENCONTRADO'
            );
          }

          const precioUnitario = Number(producto.precio_venta);
          const precioTotal = precioUnitario * Number(item.cantidad);

          detalles.push({
            Producto_id: item.id_producto,
            cantidad: Number(item.cantidad),
            precio_unitario: precioUnitario,
            precio_total: precioTotal,
          });
        }

        // 4. Calcular total del pedido
        const totalPedido = detalles.reduce(
          (suma, d) => suma + d.precio_total,
          0
        );

        if (totalPedido <= 0) {
          throw crearError(
            'El total del pedido debe ser mayor a cero',
            422,
            'TOTAL_PEDIDO_INVALIDO'
          );
        }

        // 5. Validar cupo de crédito si el método de pago es crédito
        let idCredito = null;
        if (datos.metodo_pago === 'credito') {
          idCredito = await validarCupoCredito(conexion, datos.id_cliente, totalPedido);
        }

        // 6. Generar código del pedido
        const codigo = `PED-${Date.now().toString().slice(-6)}`;
        const ahora = new Date().toISOString().slice(0, 10);

        // 7. Insertar pedido en transacción
        const idNuevo = await repository.insertar(
          {
            codigo,
            fecha_pedido: ahora,
            observaciones: datos.observaciones,
            estado: 'PENDIENTE',
            fecha_vencimiento: null,
            fecha_creacion: ahora,
            fecha_actualizacion: null,
            Clientes_id: datos.id_cliente,
            Usuario_id: Number(usuario.id),
            metodo_pago: datos.metodo_pago,
            credito_id: idCredito,
          },
          conexion
        );

        // 8. Reservar stock e insertar los detalles del pedido
        for (const detalle of detalles) {
          await inventario.reservar({
            idProducto: detalle.Producto_id,
            cantidad: detalle.cantidad,
            conexion,
          });
          await repository.insertarDetalle(
            { ...detalle, Pedidos_id: idNuevo },
            conexion
          );
        }

        return idNuevo;
      });

      return await this.obtener(idPedido);
    },

    async crearPropio(idUsuario, datos) {
      const cliente = await repository.obtenerClientePorUsuario(Number(idUsuario));
      if (!cliente) {
        throw crearError(
          'La cuenta autenticada no está vinculada a un cliente activo',
          403,
          'CLIENTE_NO_VINCULADO'
        );
      }
      return this.crear(
        { ...datos, id_cliente: Number(cliente.id_cliente) },
        { id: Number(idUsuario) }
      );
    },

    async listarPropios(idUsuario, filtros = {}) {
      const resultado = await repository.listarPropios(Number(idUsuario), {
        page: Number(filtros.page || 1),
        limit: Number(filtros.limit || 10),
        q: (filtros.q || '').trim(),
        estado: filtros.estado,
        desde: filtros.desde,
        hasta: filtros.hasta,
      });
      return adjuntarMeta(resultado.data.map(crearPedido), resultado.meta);
    },

    async agregarProducto(id, datos) {
      const idPedido = Number(id);
      const idProducto = Number(datos.id_producto);
      const cantidadSolicitada = Number(datos.cantidad);
      if (!Number.isSafeInteger(cantidadSolicitada) || cantidadSolicitada < 1) {
        throw crearError('La cantidad debe ser un entero positivo', 422, 'CANTIDAD_INVALIDA');
      }
      await repository.ejecutarTransaccion(async (conexion) => {
        const [pedidos] = await conexion.execute(
          `SELECT id, Clientes_id, metodo_pago, credito_id, estado
           FROM Pedidos WHERE id = ? FOR UPDATE`,
          [idPedido]
        );
        if (pedidos.length === 0) throw errorNoEncontrado();
        const pedido = pedidos[0];
        const estado = String(pedido.estado).toLowerCase();
        if (!['pendiente', 'preparando'].includes(estado)) {
          throw crearError(
            'Solo se pueden modificar pedidos pendientes o en preparación',
            409,
            'PEDIDO_NO_MODIFICABLE'
          );
        }
        const [productos] = await conexion.execute(
          `SELECT id, precio_venta, estado
           FROM Producto WHERE id = ? FOR UPDATE`,
          [idProducto]
        );
        if (productos.length === 0) {
          throw crearError('Producto no encontrado', 404, 'PRODUCTO_NO_ENCONTRADO');
        }
        if (Number(productos[0].estado) !== 1) {
          throw crearError('No se puede agregar un producto inactivo', 409, 'PRODUCTO_INACTIVO');
        }
        const detalle = await repository.obtenerDetalleParaActualizar(
          idPedido,
          idProducto,
          conexion
        );
        const cantidadActual = detalle ? Number(detalle.cantidad) : 0;
        const diferencia = cantidadSolicitada - cantidadActual;
        const precioUnitario = Number(productos[0].precio_venta);
        const valorDiferencia = precioUnitario * diferencia;
        if (diferencia === 0) return;

        const [abonos] = await conexion.execute(
          `SELECT COALESCE(SUM(monto), 0) AS total
           FROM Abonos
           WHERE pedido_id = ?
             AND COALESCE(estado, 'pagado') IN ('pagado', 'pendiente')`,
          [idPedido]
        );
        if (Number(abonos[0].total) > 0) {
          throw crearError(
            'No se puede modificar un pedido que ya tiene abonos registrados',
            409,
            'PEDIDO_CON_ABONOS'
          );
        }

        if (diferencia > 0) {
          await inventario.reservar({
            idProducto,
            cantidad: diferencia,
            conexion,
          });
        } else {
          await inventario.liberarReserva({
            idProducto,
            cantidad: Math.abs(diferencia),
            conexion,
          });
        }
        if (String(pedido.metodo_pago).toLowerCase() === 'credito') {
          const [creditos] = await conexion.execute(
            `SELECT id, cupo_maximo, saldo_pendiente, estado_credito
             FROM Credito
             WHERE id = ? AND Clientes_id = ?
             FOR UPDATE`,
            [pedido.credito_id, pedido.Clientes_id]
          );
          if (creditos.length === 0) {
            throw crearError('Crédito no encontrado para el pedido', 409, 'CREDITO_NO_CORRESPONDE_PEDIDO');
          }
          const credito = creditos[0];
          const saldoNuevo = aCentavos(credito.saldo_pendiente) + aCentavos(valorDiferencia);
          if (diferencia > 0 && (
            !['vigente', 'habilitado'].includes(String(credito.estado_credito).toLowerCase())
            || saldoNuevo > aCentavos(credito.cupo_maximo)
          )) {
            throw crearError('El cupo disponible es insuficiente para ampliar el pedido', 409, 'CUPO_CREDITO_INSUFICIENTE');
          }
          if (saldoNuevo < 0) {
            throw crearError('El saldo del crédito quedaría inconsistente', 409, 'SALDO_CREDITO_INCONSISTENTE');
          }
          await conexion.execute(
            `UPDATE Credito
             SET saldo_pendiente = ?, fecha_actualizacion = CURRENT_DATE
             WHERE id = ?`,
            [saldoNuevo / 100, credito.id]
          );
        }
        if (detalle) {
          await repository.actualizarDetalle(
            detalle.id,
            cantidadSolicitada,
            precioUnitario,
            conexion
          );
        } else {
          await repository.insertarDetalle({
            Producto_id: idProducto,
            cantidad: cantidadSolicitada,
            precio_unitario: precioUnitario,
            precio_total: precioUnitario * cantidadSolicitada,
            Pedidos_id: idPedido,
          }, conexion);
        }
      });
      return (await this.obtener(idPedido)).data;
    },

    async quitarProducto(id, idProducto) {
      const idPedido = Number(id);
      const idProductoNumerico = Number(idProducto);
      await repository.ejecutarTransaccion(async (conexion) => {
        const [pedidos] = await conexion.execute(
          `SELECT id, Clientes_id, metodo_pago, credito_id, estado
           FROM Pedidos WHERE id = ? FOR UPDATE`,
          [idPedido]
        );
        if (pedidos.length === 0) throw errorNoEncontrado();
        const pedido = pedidos[0];
        if (!['pendiente', 'preparando'].includes(String(pedido.estado).toLowerCase())) {
          throw crearError(
            'Solo se pueden modificar pedidos pendientes o en preparación',
            409,
            'PEDIDO_NO_MODIFICABLE'
          );
        }
        const detalle = await repository.obtenerDetalleParaActualizar(
          idPedido,
          idProductoNumerico,
          conexion
        );
        if (!detalle) {
          throw crearError('El producto no pertenece al pedido', 404, 'DETALLE_PEDIDO_NO_ENCONTRADO');
        }
        const [abonos] = await conexion.execute(
          `SELECT COALESCE(SUM(monto), 0) AS total
           FROM Abonos
           WHERE pedido_id = ?
             AND COALESCE(estado, 'pagado') IN ('pagado', 'pendiente')`,
          [idPedido]
        );
        if (Number(abonos[0].total) > 0) {
          throw crearError(
            'No se puede modificar un pedido que ya tiene abonos registrados',
            409,
            'PEDIDO_CON_ABONOS'
          );
        }
        const detalles = await repository.listarDetallesParaActualizar(idPedido, conexion);
        if (detalles.length <= 1) {
          throw crearError(
            'No se puede dejar un pedido sin productos; anule el pedido en su lugar',
            409,
            'PEDIDO_SIN_PRODUCTOS'
          );
        }
        await inventario.liberarReserva({
          idProducto: idProductoNumerico,
          cantidad: Number(detalle.cantidad),
          conexion,
        });
        if (String(pedido.metodo_pago).toLowerCase() === 'credito') {
          const [creditos] = await conexion.execute(
            `SELECT id, saldo_pendiente FROM Credito
             WHERE id = ? AND Clientes_id = ? FOR UPDATE`,
            [pedido.credito_id, pedido.Clientes_id]
          );
          if (creditos.length === 0) {
            throw crearError('Crédito no encontrado para el pedido', 409, 'CREDITO_NO_CORRESPONDE_PEDIDO');
          }
          const saldoNuevo = aCentavos(creditos[0].saldo_pendiente)
            - aCentavos(detalle.precio_total);
          if (saldoNuevo < 0) {
            throw crearError('El saldo del crédito quedaría inconsistente', 409, 'SALDO_CREDITO_INCONSISTENTE');
          }
          await conexion.execute(
            `UPDATE Credito
             SET saldo_pendiente = ?, fecha_actualizacion = CURRENT_DATE
             WHERE id = ?`,
            [saldoNuevo / 100, creditos[0].id]
          );
        }
        await repository.eliminarDetalle(idPedido, idProductoNumerico, conexion);
      });
      return (await this.obtener(idPedido)).data;
    },

    async cambiarEstado(id, nuevoEstado, usuario) {
      const estadosPermitidos = ['confirmado', 'preparando', 'entregado'];
      if (!estadosPermitidos.includes(nuevoEstado)) {
        throw crearError(
          'El estado no es válido para este cambio; use la ruta de envío para marcarlo enviado',
          422,
          'ESTADO_PEDIDO_INVALIDO'
        );
      }

      await repository.ejecutarTransaccion(async (conexion) => {
        const [filas] = await conexion.execute(
          `SELECT id, estado, metodo_pago
           FROM Pedidos WHERE id = ? FOR UPDATE`,
          [Number(id)]
        );
        if (filas.length === 0) throw errorNoEncontrado();
        const pedido = filas[0];
        const estadoActual = String(pedido.estado).toLowerCase();
        const transicionesPermitidas = {
          pendiente: ['confirmado'],
          confirmado: ['preparando'],
          preparando: ['entregado'],
          enviado: ['entregado'],
        };
        if (!(transicionesPermitidas[estadoActual] || []).includes(nuevoEstado)) {
          throw crearError(
            `No se puede cambiar el pedido de '${pedido.estado}' a '${nuevoEstado}'`,
            409,
            'TRANSICION_ESTADO_INVALIDA'
          );
        }
        if (nuevoEstado === 'entregado' && estadoActual !== 'enviado') {
          const [totales] = await conexion.execute(
            `SELECT
               COALESCE((SELECT SUM(dp.precio_total)
                         FROM Detalle_pedido dp
                         WHERE dp.Pedidos_id = p.id), 0) AS total,
               COALESCE((SELECT SUM(a.monto)
                         FROM Abonos a
                         WHERE a.pedido_id = p.id
                           AND COALESCE(a.estado, 'pagado') = 'pagado'), 0) AS abonado
             FROM Pedidos p WHERE p.id = ?`,
            [Number(id)]
          );
          const saldo = aCentavos(totales[0].total) - aCentavos(totales[0].abonado);
          if (saldo > 0 && String(pedido.metodo_pago).toLowerCase() !== 'credito') {
            throw crearError(
              'No se puede entregar un pedido con saldo pendiente sin crédito',
              409,
              'PEDIDO_SIN_PAGAR',
              { saldo_pendiente: saldo / 100 }
            );
          }
          const [ventas] = await conexion.execute(
            `SELECT id
             FROM Ventas
             WHERE pedido_id = ? AND estado = 'ACTIVA'
             LIMIT 1
             FOR UPDATE`,
            [Number(id)]
          );
          if (ventas.length === 0) {
            const detalles = await repository.listarDetallesParaActualizar(
              Number(id),
              conexion
            );
            for (const detalle of detalles) {
              await inventario.registrarSalida({
                idProducto: detalle.id_producto,
                cantidad: detalle.cantidad,
                motivo: `Entrega del pedido ${id}`,
                idUsuario: Number(usuario.id),
                reservada: true,
                conexion,
              });
            }
          }
        }
        await repository.actualizarEstado(
          Number(id),
          {
            estado: nuevoEstado,
            confirmarAhora: nuevoEstado === 'confirmado',
          },
          conexion
        );
      });
      return { id_pedido: Number(id), estado: nuevoEstado };
    },

    async anular(id, datos, usuario) {
      if (!datos.motivo || datos.motivo.trim().length < 2) {
        throw crearError(
          'El motivo de anulación es obligatorio',
          422,
          'MOTIVO_ANULACION_REQUERIDO'
        );
      }

      if (!datos.confirmar) {
        throw crearError(
          'Debe confirmar la anulación',
          422,
          'CONFIRMACION_ANULACION_REQUERIDA'
        );
      }

      await repository.ejecutarTransaccion(async (conexion) => {
        const [filas] = await conexion.execute(
          `SELECT id, codigo, estado, metodo_pago, credito_id, Clientes_id
           FROM Pedidos WHERE id = ? FOR UPDATE`,
          [Number(id)]
        );
        if (filas.length === 0) throw errorNoEncontrado();
        const pedido = filas[0];
        const estado = String(pedido.estado).toLowerCase();
        if (['entregado', 'enviado', 'anulado'].includes(estado)) {
          throw crearError(
            `No se puede anular un pedido en estado ${pedido.estado}`,
            409,
            'PEDIDO_NO_SE_PUEDE_ANULAR'
          );
        }
        const [ventas] = await conexion.execute(
          `SELECT id FROM Ventas
           WHERE pedido_id = ? AND estado = 'ACTIVA'
           LIMIT 1 FOR UPDATE`,
          [Number(id)]
        );
        if (ventas.length > 0) {
          throw crearError(
            'Anule primero la venta vinculada antes de anular el pedido',
            409,
            'PEDIDO_CON_VENTA_ACTIVA'
          );
        }
        const detalles = await repository.listarDetallesParaActualizar(
          Number(id),
          conexion
        );
        for (const detalle of detalles) {
          await inventario.liberarReserva({
            idProducto: detalle.id_producto,
            cantidad: detalle.cantidad,
            conexion,
          });
        }
        if (String(pedido.metodo_pago).toLowerCase() === 'credito' && pedido.credito_id) {
          const [totales] = await conexion.execute(
            `SELECT
               COALESCE((SELECT SUM(dp.precio_total)
                         FROM Detalle_pedido dp
                         WHERE dp.Pedidos_id = p.id), 0) AS total,
               COALESCE((SELECT SUM(a.monto)
                         FROM Abonos a
                         WHERE a.pedido_id = p.id
                           AND COALESCE(a.estado, 'pagado') = 'pagado'), 0) AS abonado
             FROM Pedidos p WHERE p.id = ?`,
            [Number(id)]
          );
          const saldoPorLiberar = aCentavos(totales[0].total)
            - aCentavos(totales[0].abonado);
          const [creditos] = await conexion.execute(
            `SELECT id, saldo_pendiente FROM Credito
             WHERE id = ? AND Clientes_id = ? FOR UPDATE`,
            [pedido.credito_id, pedido.Clientes_id]
          );
          if (creditos.length === 0 ||
              aCentavos(creditos[0].saldo_pendiente) < saldoPorLiberar) {
            throw crearError(
              'El saldo del crédito no permite liberar este pedido',
              409,
              'SALDO_CREDITO_INCONSISTENTE'
            );
          }
          await conexion.execute(
            `UPDATE Credito
             SET saldo_pendiente = ?, fecha_actualizacion = CURRENT_DATE
             WHERE id = ?`,
            [(aCentavos(creditos[0].saldo_pendiente) - saldoPorLiberar) / 100, pedido.credito_id]
          );
        }
        await repository.actualizarEstado(
          Number(id),
          { estado: 'anulado', motivo_anulacion: datos.motivo.trim() },
          conexion
        );
      });
      return {
        id_pedido: Number(id),
        estado: 'anulado',
        motivo: datos.motivo.trim(),
      };
    },

    async generarPdf(id, filtros = {}) {
      const pedido = (await this.obtener(id, filtros)).data;
      const contenido = await new Promise((resolve, reject) => {
        const documento = new PDFDocument({ size: 'A4', margin: 48 });
        const fragmentos = [];
        documento.on('data', (fragmento) => fragmentos.push(fragmento));
        documento.on('error', reject);
        documento.on('end', () => resolve(Buffer.concat(fragmentos)));
        documento.fontSize(18).text('Almacén El Hueco', { align: 'center' });
        documento.moveDown().fontSize(14).text(`Pedido ${pedido.codigo}`);
        documento.fontSize(10)
          .text(`Cliente: ${pedido.cliente}`)
          .text(`Estado: ${pedido.estado}`)
          .text(`Fecha: ${pedido.fecha_pedido}`)
          .moveDown();
        for (const detalle of pedido.detalles || []) {
          documento.text(
            `${detalle.producto} | ${detalle.cantidad} x ${detalle.precio_unitario.toFixed(2)} `
            + `= ${detalle.subtotal.toFixed(2)}`
          );
        }
        documento.moveDown()
          .text(`Total: ${pedido.total.toFixed(2)}`)
          .text(`Abonado: ${pedido.total_abonado.toFixed(2)}`)
          .text(`Saldo: ${pedido.saldo.toFixed(2)}`);
        documento.end();
      });
      if (contenido.length > 10 * 1024 * 1024) {
        throw crearError('El PDF supera el límite de 10 MB', 413, 'PDF_PEDIDO_SUPERA_LIMITE');
      }
      return {
        nombre: `pedido-${Number(id)}.pdf`,
        contenido,
      };
    },

    async listarPorVencer(horas = 2, idVendedor = null) {
      return repository.listarPorVencer(
        Math.min(24, Math.max(1, Number(horas) || 2)),
        undefined,
        idVendedor
      );
    },

    async generarReporte(filtros = {}) {
      if (!['pdf', 'excel'].includes(filtros.formato)) {
        throw crearError('El formato debe ser pdf o excel', 422, 'FORMATO_REPORTE_INVALIDO');
      }
      const pedidos = (await repository.listarParaReporte({
        desde: filtros.desde,
        hasta: filtros.hasta,
        estado: filtros.estado,
      })).map(crearPedido);
      let contenido;
      let tipo;
      let extension;
      if (filtros.formato === 'pdf') {
        contenido = await new Promise((resolve, reject) => {
          const documento = new PDFDocument({ size: 'A4', margin: 40 });
          const fragmentos = [];
          documento.on('data', (fragmento) => fragmentos.push(fragmento));
          documento.on('error', reject);
          documento.on('end', () => resolve(Buffer.concat(fragmentos)));
          documento.fontSize(18).text('Almacén El Hueco', { align: 'center' });
          documento.moveDown().fontSize(14).text('Informe de pedidos');
          documento.fontSize(9);
          for (const pedido of pedidos) {
            documento.text(
              `${pedido.codigo} | ${pedido.fecha_pedido} | ${pedido.cliente} | `
              + `${pedido.estado} | ${pedido.total.toFixed(2)} | saldo ${pedido.saldo.toFixed(2)}`
            );
          }
          documento.end();
        });
        tipo = 'application/pdf';
        extension = 'pdf';
      } else {
        const libro = new ExcelJS.Workbook();
        const hoja = libro.addWorksheet('Pedidos');
        hoja.columns = [
          { header: 'Código', key: 'codigo', width: 18 },
          { header: 'Cliente', key: 'cliente', width: 30 },
          { header: 'Fecha', key: 'fecha_pedido', width: 16 },
          { header: 'Estado', key: 'estado', width: 16 },
          { header: 'Total', key: 'total', width: 16 },
          { header: 'Abonado', key: 'total_abonado', width: 16 },
          { header: 'Saldo', key: 'saldo', width: 16 },
        ];
        for (const pedido of pedidos) {
          hoja.addRow(pedido);
        }
        contenido = Buffer.from(await libro.xlsx.writeBuffer());
        tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        extension = 'xlsx';
      }
      if (contenido.length > TAMANO_MAXIMO_ARCHIVO) {
        throw crearError('El informe supera el límite de 10 MB', 413, 'REPORTE_PEDIDOS_SUPERA_LIMITE');
      }
      return {
        nombre: `reporte-pedidos.${extension}`,
        tipo,
        contenido,
      };
    },

    async enviar(id, datos, usuario) {
      // Validar campos de envío
      if (!datos.transportadora || datos.transportadora.trim().length < 2) {
        throw crearError(
          'La transportadora es obligatoria y debe tener al menos 2 caracteres',
          422,
          'VALIDACION_FALLIDA',
          { campo: 'transportadora' }
        );
      }
      if (!datos.numero_guia || datos.numero_guia.trim().length < 2) {
        throw crearError(
          'El número de guía es obligatorio y debe tener al menos 2 caracteres',
          422,
          'VALIDACION_FALLIDA',
          { campo: 'numero_guia' }
        );
      }
      const valorFlete = Number(datos.valor_flete);
      if (!Number.isFinite(valorFlete) || valorFlete < 0 ||
          /[eE]/.test(String(datos.valor_flete)) ||
          (String(datos.valor_flete).includes('.') &&
            String(datos.valor_flete).split('.')[1].length > 2)) {
        throw crearError(
          'El valor del flete debe ser un monto no negativo con máximo dos decimales',
          422,
          'VALOR_FLETE_INVALIDO'
        );
      }

      await repository.ejecutarTransaccion(async (conexion) => {
        const [filas] = await conexion.execute(
          `SELECT id, estado, metodo_pago, credito_id, Clientes_id
           FROM Pedidos
           WHERE id = ?
           FOR UPDATE`,
          [Number(id)]
        );
        if (filas.length === 0) throw errorNoEncontrado();
        const pedido = filas[0];

        if (!['confirmado', 'preparando'].includes(String(pedido.estado).toLowerCase())) {
          throw crearError(
            'El pedido debe estar confirmado o en preparación para enviarse',
            409,
            'ESTADO_PEDIDO_NO_PERMITE_ENVIO',
            { estado: pedido.estado }
          );
        }

        const [columnaVenta] = await conexion.execute(
          `SELECT COUNT(*) AS existe
           FROM information_schema.COLUMNS
           WHERE TABLE_SCHEMA = DATABASE()
             AND TABLE_NAME = 'Ventas'
             AND COLUMN_NAME = 'pedido_id'`
        );
        if (Number(columnaVenta[0].existe) !== 1) {
          throw crearError(
            'Debe aplicarse la migración 005 antes de registrar envíos',
            503,
            'MIGRACION_REQUERIDA'
          );
        }

        const [ventas] = await conexion.execute(
          `SELECT id, Credito_id, saldo_pendiente, estado
           FROM Ventas
           WHERE pedido_id = ?
           LIMIT 1
           FOR UPDATE`,
          [Number(id)]
        );
        if (ventas.length === 0 || ventas[0].estado !== 'ACTIVA') {
          throw crearError(
            'El pedido no tiene una venta activa que permita verificar el pago',
            409,
            'PEDIDO_SIN_VENTA',
            { id_pedido: Number(id) }
          );
        }

        const venta = ventas[0];
        if (Number(venta.saldo_pendiente || 0) !== 0 &&
            String(pedido.metodo_pago).toLowerCase() !== 'credito') {
          throw crearError(
            'El pedido tiene saldo pendiente y no puede enviarse',
            409,
            'PEDIDO_SIN_PAGAR',
            { id_pedido: Number(id), saldo_pendiente: Number(venta.saldo_pendiente) }
          );
        }

        if (String(pedido.metodo_pago).toLowerCase() === 'credito') {
          if (!pedido.credito_id || !venta.Credito_id ||
              Number(pedido.credito_id) !== Number(venta.Credito_id)) {
            throw crearError(
              'El crédito de la venta no corresponde al crédito del pedido',
              409,
              'CREDITO_NO_CORRESPONDE_PEDIDO'
            );
          }
        } else if (!['efectivo', 'transferencia'].includes(
          String(pedido.metodo_pago).toLowerCase()
        )) {
          throw crearError(
            'El método de pago no es válido para envío',
            409,
            'METODO_PAGO_INVALIDO_ENVIO'
          );
        }

        await repository.actualizarEstado(Number(id), {
          estado: 'enviado',
          requiere_envio: true,
          transportadora: datos.transportadora.trim(),
          numero_guia: datos.numero_guia.trim(),
          valor_flete: valorFlete,
        }, conexion);
      });

      return {
        id_pedido: Number(id),
        estado: 'enviado',
        transportadora: datos.transportadora.trim(),
        numero_guia: datos.numero_guia.trim(),
        valor_flete: valorFlete,
        notificacion: {
          estado: 'no_enviada',
          motivo: 'El transporte de correo no está configurado.',
        },
      };
    },
  };
}

module.exports = {
  crearServicioPedidos,
  CAMPOS_PEDIDO_PENDIENTES,
};