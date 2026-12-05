# Plan de Ejecución de Migraciones — Pedidos → Ventas → Créditos → Abonos → Envíos

**Proyecto:** Almacén El Hueco  
**Estado:** Pendiente de aprobación y ejecución  
**Ubicación de archivos SQL:** `backend/database/migrations/`

---

## 1. Secuencia oficial de migraciones pendientes

Las migraciones 001 y 002 ya se aplicaron y no se vuelven a ejecutar. El archivo
007 no existe en la carpeta oficial: no se debe sustituir por un archivo de
`database/migraciones/`. La 009 es solo una comprobacion de la relacion ya creada
en 008 y no forma parte de la secuencia DDL.

Secuencia DDL pendiente: **003 (condicional), 004, 005, 006, 008, 010, 011**.
No ejecutar SQL desde este cierre. Revisar primero las validaciones de solo
lectura y confirmar respaldo/aprobacion manualmente.

| Orden | Archivo | Tabla afectada | Cambio | Espec / HU |
|-------|---------|----------------|--------|------------|
| Condicional | `003_create_historialcambios.sql` | `HistorialCambios` | Ejecutar solo si la tabla no existe. Si ya existe, comparar columnas y FK; `IF NOT EXISTS` no repara una tabla incompleta. Si existe parcialmente, detenerse y aprobar una reparacion explicita. | Spec 001 / RNF-SEG-07 |
| 2 | `004_add_credito_id_pedidos.sql` | `Pedidos` | Agrega `credito_id INT NULL` (FK → `Credito.id`) | Spec 009 RN-17 / Spec 010 |
| 3 | `005_add_pedido_id_ventas.sql` | `Ventas` | Agrega `pedido_id INT NULL` (FK → `Pedidos.id`), UNIQUE | Spec 011 HU-103 |
| 4 | `006_add_pedido_id_abonos.sql` | `Abonos` | Agrega `pedido_id INT NULL` (FK → `Pedidos.id`) | Spec 010 HU-87 / RF-CRE-10 |
| 5 | `008_create_cotizaciones_envio.sql` | `CotizacionEnvio` | Crea historial, incluyendo una sola `id_pedido INT NULL` y sus FK | Spec 013 HU-89 a HU-92 |
| Verificación, fuera del DDL | `009_add_id_pedido_cotizaciones_envio.sql` | `CotizacionEnvio` | Consulta de solo lectura; no agrega ni repara columna/FK, no contar como migracion ejecutada | Spec 013 HU-91 |
| 6 | `010_add_creditos_abonos_cliente_portal.sql` | `ROL`, `Clientes`, `Credito`, `Abonos` | Crea el rol Cliente si falta y agrega campos explicitados en Specs 008/010; `pedido_id` se conserva en 006 | Spec 008, Spec 010 |
| 7 | `011_add_pedido_venta_workflow.sql` | `Producto`, `Pedidos`, `Ventas` | Reserva de stock, confirmación, datos de envío/flete y auditoría de venta | Spec 009, Spec 011 |

---

## 2. Dependencias entre migraciones

| Migración | Depende de | Razón |
|-----------|------------|-------|
| 004 | `Credito` existe (schema.sql) | FK `credito_id → Credito(id)` |
| 005 | `Pedidos` existe (schema.sql) | FK `pedido_id → Pedidos(id)` |
| 006 | `Pedidos` existe (schema.sql) | FK `pedido_id → Pedidos(id)` |
| 008 | `Usuario` existe (schema.sql), `Pedidos` existe (schema.sql) | Crea tabla `CotizacionEnvio` con FK a ambas |
| 009 | `CotizacionEnvio` existe (migración 008) | Solo valida; no vuelve a agregar la columna ni la FK |
| 010 | 006, además de `Usuario`, `Clientes`, `Credito`, `Abonos`, `Pedidos` | Portal de cliente, gestión del crédito y ciclo de abonos |
| 011 | `Producto`, `Pedidos`, `Ventas`, `Usuario` | Ciclo de estados, inventario reservado y auditoría de ventas |

---

## 3. Registros históricos y NULLabilidad

Las columnas de relación y auditoría quedan NULLABLE para preservar registros
existentes. Los indicadores y contadores usan los DEFAULT explícitos de las
migraciones; aplicar la conciliación de reservas antes de activar Pedidos.

| Tabla | Registros existentes | Valor de nueva columna | Impacto |
|-------|---------------------|------------------------|---------|
| `Pedidos` | `PED-001` (seed.sql) | `credito_id = NULL` | Sin impacto, pedido sin crédito asociado |
| `Ventas` | `VT-001`, `VT-002` (seed.sql) | `pedido_id = NULL` | Sin impacto, ventas sin pedido asociado |
| `Abonos` | Abono id=1 (seed.sql) | `pedido_id = NULL` | Sin impacto, abono sin pedido asociado |
| `CotizacionEnvio` | Ninguna (tabla nueva por migración 008) | `id_pedido = NULL` | Sin impacto |
| `Clientes` | Clientes existentes | `Usuario_id`, `id_vendedor_asignado = NULL` | No se enlazan cuentas ni vendedores históricos automáticamente |
| `Credito` | Créditos existentes | Datos de calendario/auditoría nuevos = NULL | No se recalculan saldos |
| `Abonos` | Abonos existentes | Metadatos nuevos = NULL; `estado` tiene default `pagado` | No se ejecuta backfill; NULL legado se trata como pagado |
| `Producto` | Productos existentes | `stock_reservado = 0` por DEFAULT | No cambia stock físico, pero requiere conciliación con pedidos históricos abiertos antes de operar reservas |
| `Pedidos` | Pedidos existentes | `requiere_envio = 0`; fechas, transportadora, guía, flete y motivo = NULL | Conserva los pedidos históricos y no les atribuye envíos |
| `Ventas` | Ventas existentes | `id_vendedor`, `motivo_anulacion` = NULL | No atribuye vendedor ni motivo histórico no registrado |

---

## 4. Comprobaciones previas obligatorias (solo lectura)

El responsable de la base debe revisar las consultas de
`VALIDACIONES_PREVIAS_MIGRACIONES.sql` antes de aplicar DDL. Este cierre no las
ejecuta contra una base.

---

## 5. Orden de reversión (si es necesario)

Aplicar en orden inverso a la aplicación:

| Orden | Archivo | Tabla | Columna/Tabla a eliminar |
|-------|---------|-------|-------------------------|
| 1 (primero en revertir) | `011_add_pedido_venta_workflow.sql` | `Producto`, `Pedidos`, `Ventas` | Columnas de flujo |
| 2 | `010_add_creditos_abonos_cliente_portal.sql` | `Clientes`, `Credito`, `Abonos` | Columnas de cartera/portal |
| 3 | `008_create_cotizaciones_envio.sql` | `CotizacionEnvio` | Tabla completa |
| 4 | `006_add_pedido_id_abonos.sql` | `Abonos` | `pedido_id` |
| 5 | `005_add_pedido_id_ventas.sql` | `Ventas` | `pedido_id` |
| 6 | `004_add_credito_id_pedidos.sql` | `Pedidos` | `credito_id` |
| 7 (último) | `003_create_historialcambios.sql` | `HistorialCambios` | Tabla |
| Nota | `009_add_id_pedido_cotizaciones_envio.sql` | `CotizacionEnvio` | No ejecuta DDL; no requiere reversa propia |

Cada migración incluye su sentencia `REVERSA` comentada al final del archivo SQL.

---

## 6. Riesgos conocidos

| Riesgo | Nivel | Mitigación |
|--------|-------|------------|
| Migración 007 de `migraciones/` (CotizacionEnvio) no aplicada | Alto | La migración 008 de `migrations/` crea la tabla `CotizacionEnvio`. No aplicar `migraciones/007_cotizaciones_envio.sql` si ya se aplicó `migrations/008_create_cotizaciones_envio.sql` para evitar error de tabla duplicada. |
| Migración 004 de `migraciones/` ya agrega `credito_id` a Pedidos | Medio | Si se aplica 004 de `migraciones/` antes que esta 004 de `migrations/`, habrá conflicto de columna duplicada. No aplicar ambas. |
| Migración 006 de `migraciones/` ya agrega `id_pedido` a Ventas y Abonos | Medio | Si se aplica 006 de `migraciones/` antes que estas de `migrations/`, habrá conflicto. No aplicar ambas. |
| Doble facturación de pedido | Medio | El UNIQUE en `Ventas.pedido_id` lo previene, pero solo si la migración 005 se aplica antes de cualquier facturación. |

---

## 6.1 Comprobación previa a 008 (CotizacionEnvio)

```sql
SELECT COUNT(*) AS tabla_existe
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'CotizacionEnvio';
```

Si el resultado es 1, verificar todas las columnas y restricciones de 008. No
aplicar 008 sobre una tabla existente ni usar 009 para reparar una tabla
incompleta. Si el resultado es 0, aplicar 008 una sola vez. La consulta 009 es
opcional como verificacion posterior y no se ejecuta como migracion.

---

## 7. Notas adicionales

- Las migraciones en `backend/database/migraciones/` (001 a 007) son propuestas **no aplicadas**. Algunas contienen columnas adicionales no incluidas en este diseño aprobado (por ejemplo, 004_pedidos.sql agrega muchas columnas además de credito_id). **No aplicar ambas migraciones para la misma tabla** para evitar columnas duplicadas.
- Las migraciones 001 y 002 de `migrations/` ya fueron aplicadas (segun el estado informado). No volver a ejecutarlas.
- La migracion 003 se ejecuta solo si `HistorialCambios` no existe. Si existe, comprobar estructura/FK; `CREATE TABLE IF NOT EXISTS` no valida ni repara la tabla existente.
- La migración 008 crea la tabla `CotizacionEnvio` que es requerida por la migración 009.
- `Pedidos.metodo_pago` procede de la migración 001 ya aplicada; no debe añadirse otra vez en las pendientes.
- `Pedidos.valor_flete` se añade una sola vez en la migración 011. La política que define si el flete se cobra al cliente sigue pendiente; no se suma automáticamente al saldo.
- `stock_reservado DEFAULT 0` no reconcilia pedidos históricos. Antes de habilitar reservas, calcular y verificar el stock reservado histórico conforme al procedimiento autorizado; no ejecutar un backfill especulativo.
