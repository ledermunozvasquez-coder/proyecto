# Indicadores de desempeño — Spec 012

Base `/api/v1`. Todos los endpoints requieren JWT de Administrador con permiso
`Gestionar Ventas` (RN-24). Las consultas usan agregaciones SQL parametrizadas y
excluyen ventas cuyo estado físico sea `ANULADA`.

## Endpoints

| Ruta | Parámetros | Datos devueltos |
|---|---|---|
| `GET /indicadores/ventas-comparativo` | `periodos` con dos o más valores separados por coma | Total de ventas por periodo, variación respecto al anterior y detalle semanal. |
| `GET /indicadores/pareto-productos` | `desde`, `hasta`; opcional `formato=pdf` | Productos hasta el 80% acumulado por valor; rotación indicada como no disponible. |
| `GET /indicadores/ventas-categoria` | `desde`, `hasta` | Unidades y valor vendidos por categoría. |
| `GET /indicadores/compras-ganancias` | `mes=YYYY-MM` | Compras/ventas de ese mes y tres meses previos, ganancia bruta no disponible, existencias actuales por categoría. |

`periodos` acepta `YYYY-MM`, `YYYY-Www`, `YYYY-Qn` o `YYYY`; ejemplo:
`/indicadores/ventas-comparativo?periodos=2026-10,2026-11`. Si el total del
periodo anterior es cero, `variacion_porcentual` es `"N/A"` en lugar de dividir
por cero. Cuando se incluye `vendedor`, el servicio devuelve `501` actualmente:
el filtro no esta implementado aunque la migracion 011 agrega `Ventas.id_vendedor`.

Ejemplo de uso:

```text
GET /api/v1/indicadores/ventas-categoria?desde=2026-10-01&hasta=2026-10-31
Authorization: Bearer <token>
```

Los reportes de Pareto PDF son documentos internos de hasta 10 MiB, sin logo
incorporado; incluyen la limitación de rotación.

## Tablas y límites

- Ventas por periodo: `Ventas.fecha_creacion`, `valor_total`, `estado`.
- Pareto: `Ventas` → `Detalle_Venta` → `Producto`.
- Categorías: `Ventas` → `Detalle_Venta` → `Producto` → `Categoria`.
- Compras: `Compras.fecha_creacion`, `valor_total`.
- Existencias: `Categoria` → `Producto` → `Inventario.cantidad`.

El codigo no implementa filtros por vendedor (responde `501`) aunque `Ventas.id_vendedor`
se agrega con la migracion pendiente 011. El esquema/migraciones propuestas no
aportan `Detalle_Venta.costo_unitario` ni historial de existencias, de modo que
no se calcula ganancia bruta historica ni rotacion con stock promedio.
`Compras.estado` no existe, por lo que las sumas mensuales no pueden excluir
compras anuladas.
Las existencias informadas son el inventario físico actual.

Las brechas y propuestas SQL constan en `backend/database/CAMBIOS.md`; no se
han aprobado ni aplicado. `schema.sql` y `seed.sql` no se modificaron.

## Errores

- `401`: JWT ausente o inválido.
- `403`: el usuario no es Administrador con permiso.
- `413`: PDF superior a 10 MiB.
- `422`: periodo, formato o fechas inválidas.
- `501 ESQUEMA_INDICADORES_PENDIENTE`: filtro o métrica depende de datos ausentes.

Pruebas dirigidas desde `backend/`: `node --test tests\\indicadores.*.test.js`.
La integración real depende de `RUN_DB_INTEGRATION=1` y configuración de la
base de pruebas; MySQL no se ha comprobado.
