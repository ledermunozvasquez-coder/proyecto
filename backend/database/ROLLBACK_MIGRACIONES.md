# Rollback de Migraciones — Pedidos → Ventas → Créditos → Abonos → Envíos

**Proyecto:** Almacén El Hueco  
**Estado:** Documentación de reversión (solo lectura)  
**Ubicación:** `backend/database/ROLLBACK_MIGRACIONES.md`

**Advertencia:** este documento no autoriza ni ejecuta reversiones. Antes de
revertir, detener la aplicacion, respaldar la base y comprobar que el DDL a
retirar fue creado por la migracion correspondiente. En particular, no borrar
`HistorialCambios` si ya existia antes de la migracion 003.

---

## 1. Orden de reversión

Aplicar en orden inverso a la aplicación:

| Orden | Archivo | Tabla | Columna/Tabla a eliminar |
|-------|---------|-------|-------------------------|
| 1 (primero en revertir) | `011_add_pedido_venta_workflow.sql` | `Producto`, `Pedidos`, `Ventas` | Columnas de flujo |
| 2 | `010_add_creditos_abonos_cliente_portal.sql` | `Clientes`, `Credito`, `Abonos` | Columnas de cartera/portal |
| 3 | `008_create_cotizaciones_envio.sql` | `CotizacionEnvio` | Tabla completa |
| 4 | `006_add_pedido_id_abonos.sql` | `Abonos` | `pedido_id` |
| 5 | `005_add_pedido_id_ventas.sql` | `Ventas` | `pedido_id` |
| 6 | `004_add_credito_id_pedidos.sql` | `Pedidos` | `credito_id` |
| 7 (último en revertir) | `003_create_historialcambios.sql` | `HistorialCambios` | Tabla |
| Nota | `009_add_id_pedido_cotizaciones_envio.sql` | `CotizacionEnvio` | No ejecuta DDL |

Cada migración incluye su sentencia `REVERSA` comentada al final del archivo SQL.

---

## 2. Sentencias de reversión por migración

### 004_add_credito_id_pedidos.sql

```sql
-- Reversa de migración 004
ALTER TABLE Pedidos DROP FOREIGN KEY fk_pedido_credito;
ALTER TABLE Pedidos DROP COLUMN credito_id;
```

### 005_add_pedido_id_ventas.sql

```sql
-- Reversa de migración 005
ALTER TABLE Ventas DROP INDEX uk_venta_pedido;
ALTER TABLE Ventas DROP FOREIGN KEY fk_venta_pedido;
ALTER TABLE Ventas DROP COLUMN pedido_id;
```

### 006_add_pedido_id_abonos.sql

```sql
-- Reversa de migración 006
ALTER TABLE Abonos DROP FOREIGN KEY fk_abono_pedido;
ALTER TABLE Abonos DROP COLUMN pedido_id;
```

### 008_create_cotizaciones_envio.sql

```sql
-- Reversa de migración 008
ALTER TABLE CotizacionEnvio DROP FOREIGN KEY fk_cotizacion_pedido;
ALTER TABLE CotizacionEnvio DROP FOREIGN KEY fk_cotizacion_usuario;
DROP TABLE IF EXISTS CotizacionEnvio;
```

Ejecutar esta reversa de 008 solo si la tabla fue creada por 008 y no contiene
datos que deban conservarse. La migracion 009 es una comprobacion de solo
lectura y no tiene reversa propia.

### 003_create_historialcambios.sql

```sql
-- Solo si se verifico que 003 creo la tabla y los datos pueden eliminarse:
-- DROP TABLE HistorialCambios;
```

La instruccion de 003 se deja comentada deliberadamente: si la tabla existia
antes de la migracion, eliminarla seria una perdida de datos ajena al cambio.

### 009_add_id_pedido_cotizaciones_envio.sql

```sql
-- Reversa de migración 009
-- No existe reversa DDL propia.
-- id_pedido se elimina únicamente al revertir la migración 008.
```

### 010_add_creditos_abonos_cliente_portal.sql

```sql
-- Consultar las sentencias de reversa comentadas al final de la migración 010.
-- Primero hacer respaldo y detener la aplicación.
-- Eliminar el rol Cliente solo después de comprobar que ningún Usuario lo usa.
```

### 011_add_pedido_venta_workflow.sql

```sql
-- Consultar las sentencias de reversa comentadas al final de la migración 011.
-- Primero hacer respaldo y detener la aplicación.
```

---

## 3. Riesgos de reversión

| Riesgo | Nivel | Descripción | Mitigación |
|--------|-------|-------------|------------|
| Pérdida de datos en columnas nuevas | Medio | Las columnas `credito_id`, `pedido_id`, `id_pedido` pueden contener datos asignados tras la aplicación. Al hacer `DROP COLUMN`, esos datos se pierden irreversiblemente. | Realizar backup de la base de datos antes de aplicar cualquier migración. |
| Referencias de código a columnas nuevas | Alto | Si el código JavaScript ya consulta `credito_id`, `pedido_id` o `id_pedido`, revertir la migración provocará errores de consulta SQL (columna desconocida). | No revertir sin haber revertido primero el código que depende de esas columnas. |
| Datos históricos con NULL | Bajo | Los registros históricos quedan con NULL en las nuevas columnas. No hay datos que perder de registros preexistentes. | Ninguna. |
| Orden incorrecto de reversión | Medio | Revertir en orden incorrecto puede eliminar columnas todavía referenciadas por la aplicación. | Seguir el orden inverso estrictamente: 011 → 010 → 008 → 006 → 005 → 004 → 003. |

---

## 4. Procedimiento seguro de reversión

1. **Backup completo** de la base de datos MySQL antes de iniciar.
2. **Detener la aplicación** que consume la base de datos (para evitar consultas a columnas que se eliminarán).
3. **Ejecutar reversiones en orden inverso** (011, 010, 008, 006, 005, 004, 003). La migración 009 no ejecuta DDL.
4. **Verificar** después de cada reversión que la columna/tabla ya no exista:
   ```sql
   SELECT COLUMN_NAME FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = '<tabla>'
     AND COLUMN_NAME = '<columna>';
   ```
5. **Reiniciar la aplicación** solo si el código ya no referencia las columnas eliminadas.

---

## 5. Escenario de rollback parcial

Si una migración intermedia falla durante la aplicación (por ejemplo, la 005 falla pero la 004 ya se aplicó):

- **Estado:** `Pedidos.credito_id` existe, `Ventas.pedido_id` no existe.
- **Acción:** Revertir solo la migración que falló y las posteriores que se hayan aplicado. Si 004 se aplicó correctamente y 005 falló, no revertir 004; solo corregir o revertir 005.
- **Verificación:** Confirmar que las columnas aplicadas correctamente siguen presentes.

---

## 6. Comandos de verificación post-reversión

```sql
-- Verificar que las columnas fueron eliminadas
SELECT TABLE_NAME, COLUMN_NAME
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME IN ('Pedidos', 'Ventas', 'Abonos', 'CotizacionEnvio')
  AND COLUMN_NAME IN ('credito_id', 'pedido_id', 'id_pedido')
ORDER BY TABLE_NAME, COLUMN_NAME;

-- Debe devolver 0 filas si todas las reversiones se aplicaron correctamente.

-- Verificar que la tabla CotizacionEnvio fue eliminada (si se revirtió la 008)
SELECT COUNT(*) AS tabla_existe
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'CotizacionEnvio';
```
