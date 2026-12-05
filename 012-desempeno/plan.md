# Plan técnico — Spec 012: Desempeño organizacional

**Rama prevista**: `012-desempeno`
**SRS disponible**: v1.0; la Spec detalla HU-104–HU-107.
**Estado**: indicadores de agregación física implementados parcialmente.

## Alcance implementado

- Comparación de totales de ventas de dos o más periodos semanales, mensuales,
  trimestrales o anuales, con detalle semanal y manejo de variación indefinida.
- Pareto de productos por valor vendido, recortado al umbral acumulado del 80%,
  con exportación PDF.
- Ventas agrupadas por categoría con unidades y valor.
- Compras mensuales físicas, ventas mensuales y existencias agregadas por
  categoría.
- JWT, acceso exclusivo a Administrador con permiso `Gestionar Ventas`,
  validaciones y pruebas unitarias simuladas.

## Límites deliberados del esquema

Los indicadores por vendedor responden `501` en el codigo actual. La migracion
011 propone `Ventas.id_vendedor`, pero el filtro no esta implementado y seguira
pendiente despues de aplicar esa migracion. La rotacion no se calcula porque el esquema no persiste existencias
promedio históricas. La ganancia bruta se devuelve como `null`: no se usa
`Producto.precio_compra` actual como costo histórico porque
`Detalle_Venta.costo_unitario` no existe.

`Compras.estado` tampoco existe; el total mensual de compras se entrega con
esta limitación explícita y no afirma excluir compras anuladas. El inventario
de categoría usa `Inventario.cantidad` como existencia física actual, sin
interpretarla como existencia histórica o disponibilidad.

## Relaciones consultadas

Ventas por producto/categoría: `Ventas` → `Detalle_Venta` → `Producto` →
`Categoria`. Existencias por categoría: `Categoria` → `Producto` →
`Inventario`. Compras: `Compras.fecha_creacion` y `Compras.valor_total`.

No se modificaron `schema.sql`, `seed.sql` ni `CAMBIOS.md`. Las columnas
pendientes ya están propuestas en `backend/database/CAMBIOS.md` y no se
consideran aprobadas.

## Validación

Pruebas dirigidas:
`node --test tests\\indicadores.*.test.js`.
La integración MySQL se omite hasta contar con una base de pruebas y
credenciales confirmadas; no se ha verificado conexión real.
