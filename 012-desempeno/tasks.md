# Tareas — Spec 012: Desempeño organizacional

Marcar `[X]` únicamente cuando se implementó y verificó. Las métricas sin
soporte físico se informan como pendientes, no se aproximan con columnas de
significado diferente.

## HU-104 — Ventas comparativas

- [X] Crear consultas SQL parametrizadas para ventas agregadas por rango y semana.
- [X] Aceptar periodos semanales, mensuales, trimestrales y anuales.
- [X] Calcular variación entre periodos y devolver `N/A` cuando el periodo previo es cero.
- [X] Validar Administrador, JWT y filtros.
- [ ] Filtrar comparativo por vendedor: el servicio responde 501 aunque la
  migración 011 propone `Ventas.id_vendedor`; implementar el filtro después de
  validar el esquema.

## HU-105 — Pareto de productos

- [X] Agregar unidades/valor vendidos por producto y calcular el umbral acumulado 80%.
- [X] Exportar el Pareto filtrado a PDF con límite de 10 MiB.
- [X] Devolver metadatos de rotación no disponible.
- [ ] Filtrar Pareto por vendedor: el servicio responde 501 aunque la
  migración 011 propone `Ventas.id_vendedor`; implementar el filtro después de
  validar el esquema.
- [ ] Calcular rotación: falta existencia promedio histórica.

## HU-106 — Ventas por categoría

- [X] Agrupar ventas físicas por categoría, unidades y valor dentro de fechas.
- [X] Excluir ventas con estado físico `ANULADA`.
- [ ] Añadir exportación adicional si se decide formato en la especificación; la ruta sugerida no define formato.

## HU-107 — Compras, ganancias y existencias

- [X] Consultar compras y ventas físicas del mes y los tres meses previos.
- [X] Listar existencias actuales agregadas por categoría.
- [X] Exponer ganancia bruta como no disponible sin costo histórico de artículos.
- [ ] Calcular ganancia bruta: falta `Detalle_Venta.costo_unitario`.
- [ ] Excluir compras anuladas: falta `Compras.estado`.

## Transversales

- [X] Crear servicio, controlador, validador, rutas y repositorio planos.
- [X] Registrar las rutas en `src/routes/index.js`.
- [X] Probar repositorio, servicio, permisos y validaciones con dobles.
- [X] Preparar integración MySQL opcional, documentación y colección Postman.
- [ ] Ejecutar integración real al configurar base de pruebas y credenciales.
