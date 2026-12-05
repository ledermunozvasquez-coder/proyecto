
const express = require('express');

const healthRoutes = require('./health.routes');
const rolesRoutes = require('./roles.routes');
const usuariosRoutes = require('./usuarios.routes');
const accesoRoutes = require('./acceso.routes');
const categoriasRoutes = require('./categorias.routes');
const productosRoutes = require('./productos.routes');
const proveedoresRoutes = require('./proveedores.routes');
const comprasRoutes = require('./compras.routes');
const clientesRoutes = require('./clientes.routes');
const pedidosRoutes = require('./pedidos.routes');
const creditosAbonosRoutes = require('./creditos-abonos.routes');
const ventasRoutes = require('./ventas.routes');
const indicadoresRoutes = require('./indicadores.routes');
const envioRoutes = require('./envio.routes');
const tipoClienteRoutes = require('./tipo-cliente.routes');
const impuestoRoutes = require('./impuesto.routes');
const detalleCompraRoutes = require('./detalle-compra.routes');
const detalleVentaRoutes = require('./detalle-venta.routes');
const metodoPagoRoutes = require('./metodo-pago.routes');
const detallePedidoRoutes = require('./detalle-pedido.routes');
const devolucionRoutes = require('./devolucion.routes');
const detalleDevolucionRoutes = require('./detalle-devolucion.routes');
const movimientoInventarioRoutes = require('./movimiento-inventario.routes');

const router = express.Router();

// Estado y comprobación del servicio
router.use(healthRoutes);

// Seguridad y acceso
router.use(rolesRoutes);
router.use(usuariosRoutes);
router.use(accesoRoutes);

// Catálogo
router.use(categoriasRoutes);
router.use(productosRoutes);
router.use(proveedoresRoutes);
router.use(clientesRoutes);
router.use(tipoClienteRoutes);
router.use(impuestoRoutes);

// Compras
router.use(comprasRoutes);
router.use(detalleCompraRoutes);

// Pedidos
router.use(pedidosRoutes);
router.use(detallePedidoRoutes);

// Créditos y abonos
router.use(creditosAbonosRoutes);

// Ventas
router.use(ventasRoutes);
router.use(detalleVentaRoutes);
router.use(metodoPagoRoutes);

// Devoluciones e inventario
router.use(devolucionRoutes);
router.use(detalleDevolucionRoutes);
router.use(movimientoInventarioRoutes);

// Indicadores y servicios complementarios
router.use(indicadoresRoutes);
router.use(envioRoutes);

module.exports = router;
