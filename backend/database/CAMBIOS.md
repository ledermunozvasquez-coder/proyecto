# CAMBIOS.md — Modificaciones al Esquema Físico

**Proyecto**: Almacén El Hueco (Medellín)  
**Especs afectadas**: 001-roles-permisos, 002-gestion-usuarios, 003-gestion-acceso, 004-categorias, 005-productos, 006-proveedores, 007-compras, 008-clientes, 009-pedidos, 010-creditos-abonos, 011-ventas, 012-desempeno, 013-integracion-envio
**Documento único oficial**: este archivo es la única fuente de cambios de base de datos  
**Estado**: Propuestas pendientes de aprobacion/ejecucion manual, excepto 001/002 oficiales que ya se reportan aplicadas  

---

## 1. Principio rector

- No se eliminan tablas ni columnas existentes.
- No se modifican datos existentes sin autorización.
- Cada cambio se documenta con: columna/tabla, justificación, requisito funcional (RF), historia de usuario (HU) o regla de negocio (RN).
- Se reutilizan columnas existentes cuando su significado es equivalente.

---

## 2. Columnas existentes reutilizadas (sin cambios)

Estas columnas del SQL original se reutilizan sin agregar equivalentes duplicadas:

| Tabla | Columna existente | Reutilizada para | Justificación |
|-------|------------------|------------------|---------------|
| Pedidos | `Usuario_id` | Vendedor del pedido | Ya referencia al usuario que registró el pedido |
| Pedidos | `fecha_vencimiento` | Vencimiento de pago (24h) | Ya existe con tipo DATETIME |
| Pedidos | `Clientes_id` | Cliente del pedido | FK existente |
| Pedidos | `estado`, `fecha_creacion`, `fecha_actualizacion`, `codigo`, `fecha_pedido`, `observaciones` | Pedidos | Columnas originales |
| Detalle_pedido | `precio_total` | Subtotal del detalle | Ya existe con el mismo significado |
| Ventas | `valor_total` | Total de venta | Ya existe con el mismo significado |
| Ventas | `Metodos_de_pago_id` | Método de pago | Ya referencia a Metodos_de_pago |
| Ventas | `Clientes_id`, `Credito_id`, `Estado`, `fecha_creacion`, `fecha_actualizacion` | Ventas | Columnas originales |
| Detalle_Venta | `precio_total` | Subtotal del detalle | Ya existe con el mismo significado |
| Credito | `cupo_maximo` | Cupo aprobado | Mismo concepto |
| Credito | `saldo_pendiente` | Saldo del crédito | Mismo concepto |
| Credito | `estado_credito` | Estado del crédito | Mismo concepto |
| Credito | `cuotas` | Plazo en meses | Mismo concepto |
| Abonos | `monto` | Valor del abono | Mismo concepto |
| Abonos | `observaciones` | Observaciones del abono | Campo libre existente |
| Abonos | `Credito_id`, `Metodos_de_pago_id`, `fecha` | Abonos | Columnas originales |
| Producto | `precio_compra`, `precio_venta`, `Categoria_id`, `Impuesto_id`, `estado`, `fecha_creacion`, `fecha_actualizacion` | Producto | Columnas originales |
| Inventario | `cantidad`, `stock_minimo`, `stock_maximo`, `fecha_actualizacion`, `Producto_id` | Inventario | Columnas originales |

---

## 3. Columnas nuevas por tabla

### 3.0 Tabla `Clientes` (coordinación con módulo 008-clientes)

| Columna | Tipo | Justificación | RF | HU | RN | Observación |
|---------|------|---------------|----|----|-----|-------------|
| `Usuario_id` | INT FK → Usuario(id), NULL | Cuenta del portal vinculada al cliente | Spec 008 | HU cliente portal | — | Migración 010; vínculo único y opcional, sin asignar cuentas históricas. |
| `id_vendedor_asignado` | INT FK → Usuario(id), NULL | Vendedor responsable; limita el alcance de cartera y pedidos | RF-CRE-04 | HU-81 | — | Migración 010; los registros históricos quedan sin asignación. |

**Nota**: Esta columna es requerida por el módulo 010 (RF-CRE-04) pero su definición y población pertenecen al módulo 008-clientes.

---

### 3.1 Tabla `Producto`

| Columna | Tipo | Justificación | RF | HU | RN |
|---------|------|---------------|----|----|-----|
| `codigo` | VARCHAR(20) UNIQUE | Código SKU del producto | RF-PRD-01 | HU-34 | — |
| `referencia` | VARCHAR(40) | Modelo de prenda | SRS §6.1 | HU-34 | — |
| `descripcion` | VARCHAR(300) | Descripción del producto | RF-PRD-01 | HU-34 | — |
| `talla` | VARCHAR(10) | SKU = referencia + talla + color | SRS §6.1 | HU-34 | — |
| `color` | VARCHAR(30) | SKU = referencia + talla + color | SRS §6.1 | HU-34 | — |
| `costo_promedio` | DECIMAL(12,2) | Cálculo de precios por margen | RF-PRD-02 | HU-34 | RN-06 |
| `precio_mayorista` | DECIMAL(12,2) | Precio calculado (mayorista) | RF-PRD-02 | HU-34 | RN-06 |
| `precio_detal` | DECIMAL(12,2) | Precio calculado (detal) | RF-PRD-02 | HU-34 | RN-06 |
| `stock_reservado` | INT DEFAULT 0 | Unidades reservadas en pedidos pendientes | RF-PED-02 | HU-67 | RN-14 |
| `motivo_inactivacion` | VARCHAR(150) | Motivo de inactivación | RF-PRD-08 | HU-36 | — |

**Nota**: No se agrega `stock` en Producto porque `Inventario.cantidad` es la fuente de verdad física.  
**Nota**: No se agrega `stock_minimo` en Producto porque `Inventario.stock_minimo` ya existe.  
**Coordinación requerida**: Esta tabla pertenece al módulo 005-productos. Coordinar con ese responsable antes de ejecutar ALTER TABLE.

### 3.2 Tabla `Pedidos`

| Columna | Tipo | Justificación | RF | HU | RN |
|---------|------|---------------|----|----|-----|
| `metodo_pago` | VARCHAR(45) NULL | Método de pago del pedido | RF-PED-01 | HU-67 | — |
| `fecha_confirmacion` | DATETIME NULL | Fecha de confirmación | RF-PED-11 | HU-71 | — |
| `requiere_envio` | TINYINT(1) NOT NULL DEFAULT 0 | Indica si el pedido requiere envío | RF-PED-24 | HU-78 | — |
| `transportadora` | VARCHAR(60) NULL | Transportadora del pedido enviado | RF-PED-13 | HU-71 | — |
| `numero_guia` | VARCHAR(40) NULL | Guía de seguimiento | RF-PED-13 | HU-71 | — |
| `valor_flete` | DECIMAL(10,2) NULL | Flete cotizado/registrado, sin sumarlo al saldo mientras no se defina quién lo asume | RF-PED-24 | HU-78 | — |
| `motivo_anulacion` | VARCHAR(200) NULL | Motivo de anulación | RF-PED-18 | HU-75 | — |

`metodo_pago` ya fue creado por la migración 001, aplicada. Las columnas de
flujo/envío de esta tabla se agregan en la migración 011. Subtotal, total,
abonos y saldo se calculan desde el detalle y los abonos; no se duplican en la
cabecera. No se agrega `iva` mientras no se defina el régimen aplicable.

### 3.3 Tabla `Detalle_pedido`

| Cambio | Justificación | RF | HU | RN |
|--------|---------------|----|----|-----|
| Restricción `UNIQUE(Pedidos_id, Producto_id)` | Evitar duplicados, permitir actualizar cantidad | RF-PED-06 | HU-69 | RN-14 |

**Nombres reales del SQL original**: `Pedidos_id` y `Producto_id`.

### 3.4 Tabla `Ventas`

| Columna | Tipo | Justificación | RF | HU | RN |
|---------|------|---------------|----|----|-----|
| `id_vendedor` | INT FK → Usuario(id) | Vendedor de la venta | RF-VEN-01 | HU-95 | — |
| `id_pedido` | INT FK → Pedidos(id) NULL | Pedido facturado (opcional) | RF-VEN-12 | HU-103 | — |
| `motivo_anulacion` | VARCHAR(200) NULL | Motivo de anulación | RF-VEN-08 | HU venta | — |

### 3.5 Tabla `Detalle_Venta`

| Columna | Tipo | Justificación | RF | HU | RN |
|---------|------|---------------|----|----|-----|
| `costo_unitario` | DECIMAL(12,2) | Costo histórico para cálculo de margen | RF-VEN-01 | HU-95 | RN-22 |

`Detalle_Venta.costo_unitario` no está en la secuencia oficial pendiente: definir
su tratamiento y migración antes de habilitar reportes de margen.

### 3.6 Tabla `Credito`

| Columna | Tipo | Justificación | RF | HU | RN | Observación |
|---------|------|---------------|----|----|-----|-------------|
| `codigo` | VARCHAR(15) UNIQUE | Código de crédito | RF-CRE-01 | HU-80 | — | — |
| `dia_pago` | TINYINT (1–28) | Día de pago acordado | RF-CRE-01 | HU-80 | — | — |
| `fecha_inicio` | DATE | Fecha de inicio del crédito | RF-CRE-01 | HU-80 | — | — |
| `condiciones` | VARCHAR(500) | Condiciones del crédito | RF-CRE-01 | HU-80 | — | — |
| `motivo_anulacion` | VARCHAR(200) NULL | Motivo de anulación | RF-CRE-08 | HU-85 | — | — |
| `id_otorgado_por` | INT FK → Usuario(id) | Usuario que otorgó el crédito | RF-CRE-01 | HU-80 | RN-18 | — |

**Nota**: `tasa_interes_mora` queda pendiente por TBD-07. No se implementa como regla definitiva.

### 3.7 Tabla `Abonos`

| Columna | Tipo | Justificación | RF | HU | RN | Observación |
|---------|------|---------------|----|----|-----|-------------|
| `codigo` | VARCHAR(20) UNIQUE | Código de abono | RF-CRE-10 | HU-87 | — | — |
| `id_pedido` | INT FK → Pedidos(id) | Pedido asociado al abono | RF-CRE-10 | HU-87 | RN-20 | — |
| `soporte_url` | VARCHAR(255) NULL | Comprobante de transferencia | RF-CRE-10 | HU-87 | — | — |
| `estado` | ENUM('pendiente','pagado','anulado') NULL DEFAULT 'pagado' | Estado del abono; valores NULL históricos se interpretan como pagados | RF-CRE-14 | HU-88 | RN-20 | Migración 010 |
| `registrado_por` | ENUM('bodega','cliente') | Quién registró el abono | RF-CRE-13 | HU-88 | — | — |
| `nota_credito` | VARCHAR(100) NULL | Nota de crédito | RF-CRE-10 | HU-87 | — | No se asume equivalente a `observaciones` |

**Nota sobre `observaciones` vs `nota_credito`**: No se asume que `observaciones` cumpla la función de `nota_credito`. Son campos con significados diferentes.
El cliente del abono se obtiene desde el pedido/crédito asociado y no se agrega
una columna redundante `Abonos.id_cliente`.

---

## 4. Modelo de inventario (única fuente de verdad)

| Concepto | Tabla | Columna | Descripción |
|----------|-------|---------|-------------|
| Stock físico total | `Inventario` | `cantidad` | Única fuente de verdad para stock físico |
| Unidades reservadas | `Producto` | `stock_reservado` | Unidades separadas en pedidos pendientes |
| Stock mínimo | `Inventario` | `stock_minimo` | Umbral de alerta (ya existe) |
| Existencia disponible | Cálculo en servicio | `Inventario.cantidad - Producto.stock_reservado` | Stock físico menos reservas |

**Relación Producto–Inventario**: 1:1, garantizada por `UNIQUE KEY uk_inventario_producto (Producto_id)` en el SQL original.

---

## 5. Estados del inventario y flujo de descuento

| Momento | Tabla | Columna | Acción |
|---------|-------|---------|--------|
| Crear pedido | `Producto` | `stock_reservado` | `+= cantidad` (reserva) |
| Confirmar pedido | `Producto` | `stock_reservado` | Sin cambio (reserva mantenida) |
| Entregar/despachar | `Producto` | `stock_reservado` | `-= cantidad` (libera reserva) |
| Entregar/despachar | `Inventario` | `cantidad` | `-= cantidad` (descuenta stock físico) |
| Anular antes de entrega | `Producto` | `stock_reservado` | `-= cantidad_total` (libera reserva, sin tocar cantidad) |
| Registrar compra | `Inventario` | `cantidad` | `+= cantidad` |
| Registrar venta | `Inventario` | `cantidad` | `-= cantidad` |
| Anular venta | `Inventario` | `cantidad` | `+= cantidad` |

**Regla crítica**: `Inventario.cantidad` se descuenta exactamente una vez, cuando el producto sale físicamente de bodega. Al convertir pedido en venta, no se descuenta dos veces.

---

## 6. SQL de cambios (para revisión antes de ejecutar)

```sql
-- Ejemplo de estructura (no ejecutar sin revisión):
-- ALTER TABLE Producto ADD COLUMN codigo VARCHAR(20) UNIQUE;
-- ALTER TABLE Producto ADD COLUMN referencia VARCHAR(40);
-- ALTER TABLE Producto ADD COLUMN descripcion VARCHAR(300);
-- ALTER TABLE Producto ADD COLUMN talla VARCHAR(10);
-- ALTER TABLE Producto ADD COLUMN color VARCHAR(30);
-- ALTER TABLE Producto ADD COLUMN costo_promedio DECIMAL(12,2);
-- ALTER TABLE Producto ADD COLUMN precio_mayorista DECIMAL(12,2);
-- ALTER TABLE Producto ADD COLUMN precio_detal DECIMAL(12,2);
-- ALTER TABLE Producto ADD COLUMN stock_reservado INT DEFAULT 0;
-- ALTER TABLE Producto ADD COLUMN motivo_inactivacion VARCHAR(150);
-- 
-- ALTER TABLE Pedidos ADD COLUMN metodo_pago ENUM('efectivo','transferencia','credito');
-- ALTER TABLE Pedidos ADD COLUMN fecha_confirmacion DATETIME NULL;
-- ALTER TABLE Pedidos ADD COLUMN subtotal DECIMAL(14,2);
-- ALTER TABLE Pedidos ADD COLUMN iva DECIMAL(14,2);
-- ALTER TABLE Pedidos ADD COLUMN total DECIMAL(14,2);
-- ALTER TABLE Pedidos ADD COLUMN total_abonado DECIMAL(14,2) DEFAULT 0;
-- ALTER TABLE Pedidos ADD COLUMN saldo DECIMAL(14,2);
-- ALTER TABLE Pedidos ADD COLUMN requiere_envio BOOLEAN DEFAULT FALSE;
-- ALTER TABLE Pedidos ADD COLUMN transportadora VARCHAR(60) NULL;
-- ALTER TABLE Pedidos ADD COLUMN numero_guia VARCHAR(40) NULL;
-- ALTER TABLE Pedidos ADD COLUMN motivo_anulacion VARCHAR(200) NULL;
-- 
-- ALTER TABLE Detalle_pedido ADD CONSTRAINT uk_detalle_pedido UNIQUE (Pedidos_id, Producto_id);
-- 
-- ALTER TABLE Ventas ADD COLUMN subtotal DECIMAL(14,2);
-- ALTER TABLE Ventas ADD COLUMN iva DECIMAL(14,2);
-- ALTER TABLE Ventas ADD COLUMN id_vendedor INT;
-- ALTER TABLE Ventas ADD COLUMN id_pedido INT;
-- ALTER TABLE Ventas ADD CONSTRAINT fk_venta_vendedor FOREIGN KEY (id_vendedor) REFERENCES Usuario(id);
-- ALTER TABLE Ventas ADD CONSTRAINT fk_venta_pedido FOREIGN KEY (id_pedido) REFERENCES Pedidos(id);
-- 
-- ALTER TABLE Detalle_Venta ADD COLUMN costo_unitario DECIMAL(12,2);
-- 
-- ALTER TABLE Credito ADD COLUMN codigo VARCHAR(15) UNIQUE;
-- ALTER TABLE Credito ADD COLUMN dia_pago TINYINT;
-- ALTER TABLE Credito ADD COLUMN fecha_inicio DATE;
-- ALTER TABLE Credito ADD COLUMN condiciones VARCHAR(500);
-- ALTER TABLE Credito ADD COLUMN tasa_interes_mora DECIMAL(5,2) NULL;
-- ALTER TABLE Credito ADD COLUMN motivo_anulacion VARCHAR(200) NULL;
-- ALTER TABLE Credito ADD COLUMN id_otorgado_por INT;
-- ALTER TABLE Credito ADD CONSTRAINT fk_credito_otorgado_por FOREIGN KEY (id_otorgado_por) REFERENCES Usuario(id);
-- 
-- ALTER TABLE Abonos ADD COLUMN codigo VARCHAR(20) UNIQUE;
-- ALTER TABLE Abonos ADD COLUMN id_pedido INT;
-- ALTER TABLE Abonos ADD COLUMN id_cliente INT;
-- ALTER TABLE Abonos ADD COLUMN soporte_url VARCHAR(255) NULL;
-- ALTER TABLE Abonos ADD COLUMN estado ENUM('pendiente','pagado','anulado') DEFAULT 'pendiente';
-- ALTER TABLE Abonos ADD COLUMN registrado_por ENUM('bodega','cliente');
-- ALTER TABLE Abonos ADD COLUMN nota_credito VARCHAR(100) NULL;
-- ALTER TABLE Abonos ADD CONSTRAINT fk_abono_pedido FOREIGN KEY (id_pedido) REFERENCES Pedidos(id);
-- ALTER TABLE Abonos ADD CONSTRAINT fk_abono_cliente FOREIGN KEY (id_cliente) REFERENCES Clientes(id);
```

---

## 7. Entidades lógicas pendientes de definición física

Las siguientes entidades aparecen en las Specs/código, pero no tienen una definición física aprobada ni están en el `schema.sql` vigente. Se documentan aquí como bloqueos; esta sección no autoriza crear tablas ni ejecutar migraciones.

| Entidad | Atributos establecidos por la fuente | Fuente | Impacto |
|---|---|---|---|
| `HistorialCategoria` | `id_historial`, `id_categoria`, `nombre_anterior`, `descripcion_anterior`, `id_usuario`, `fecha` | Spec 004 | Historial/restauración de categorías |
| `ImagenProducto` | `id_imagen`, `id_producto`, `url`, `orden` | Spec 005 | Persistencia de metadatos de imágenes |
| `TokenRecuperacion` | `id_token`, `id_usuario`, `token_hash`, `expira_en`, `usado` | Spec 003 | Recuperación segura de contraseña |
| `HistorialCambios` | `tabla`, `id_registro`, `accion`, valores anterior/nuevo, usuario y fecha | Utilidad existente; confirmar contrato con el equipo | Auditoría transversal |
| `Parametro` | `clave`, `valor` | Spec 005, modelo lógico de parámetros | Configuración de márgenes; el parámetro tributario queda sujeto a TBD-03/TBD-04 |

No se ha aplicado DDL ni se han modificado datos. Para activar las funciones dependientes, el equipo debe aprobar y documentar las claves foráneas, comportamiento al eliminar entidades y orden de despliegue. El estado de `Compras` sigue sujeto a la decisión de la sección de bloqueos: no se añade aquí.

---

## 8. Pendientes de decisión (no implementar como regla definitiva)

| ID | Qué falta | Impacto |
|----|-----------|---------|
| TBD-02 | Mecanismo de notificaciones al correo | Notificaciones registradas pero no implementadas como envío real |
| TBD-03 / TBD-04 | Régimen tributario e IVA aplicable | Afecta cálculo de `iva` en ventas y pedidos |
| TBD-07 | Cupo máximo, documentos, intereses de mora | `tasa_interes_mora` queda pendiente |
| FR-026 | Tiempo máximo pedido pagado sin recoger; quién paga el flete | Afecta lógica de envío y anulación automática |

---

## 9. Brechas adicionales identificadas en la auditoría

Los siguientes cambios no deben interpretarse como aprobados. Complementan las
propuestas de las secciones anteriores y requieren revisión del Product Owner.
No se deben duplicar columnas físicas existentes ni adivinar equivalencias
semánticas.

| Tabla/entidad | Cambio propuesto | Trazabilidad | Motivo/bloqueo |
|---|---|---|---|
| `ROL` | `descripcion`, `estado`, `id_usuario_creador` | Spec 001: FR-001, FR-003, FR-006, FR-008, HU-01/02/03/05 | Crear, editar, listar y ver roles con los atributos requeridos. |
| `Permisos` | `nombre` de VARCHAR(45) a VARCHAR(60), `descripcion`, `estado` | Spec 001: FR-013–016, HU-08/09 | Admitir la longitud definida por el modelo lógico y los atributos del catálogo. |
| `HistorialCambios` | Tabla de auditoría con entidad/registro, acción, valores anterior/nuevo, actor y fecha | SRS v1.0: RNF-SEG-02; Spec 001: FR-005/015 y RNF-SEG-07; Constitution IV | Las escrituras no deben habilitarse sin historial. Definir tipos, retención y estrategia de valores antes del DDL. |
| `Usuario` | `ubicacion` | Spec 002: HU-15/19/20 | Campo solicitado por las fichas y no presente en el esquema físico. |
| Cuenta de recuperación | `TokenRecuperacion` con token hash, expiración y uso | Spec 003: recuperación/restablecimiento; CAMBIOS §7 | Persistir los tokens de un solo uso. Definir además transporte de correo (TBD-02). |
| `Categoria` | `id_categoria_padre` con FK autorreferente | Spec 004: creación de categorías hijas | La jerarquía no existe en el DDL. |
| `HistorialCategoria` | Historial de categoría y restauración según los atributos lógicos de §7 | Spec 004: edición/historial/restauración; RNF-SEG-07 | Mantener versiones auditables de las ediciones. |
| `Proveedores` | `razon_social`, `regimen`, `ciudad`, `ubicacion`, `direccion`, datos separados del contacto, `estado`, `categoria_productos` | Spec 006: FR-001–006, HU-45–50 | La ficha física actual no distingue varios de estos conceptos. No reutilizar nombre/documento del proveedor como contacto sin aprobación. |
| `Compras` | `metodo_pago`, `estado`, `Usuario_id`, `motivo_anulacion`, `fecha_compra` en cabecera | Spec 007: FR-001, FR-005, FR-007–009; SRS v1.0: RNF-SEG-02 | Persistir el ciclo de compra, responsable y anulación; `fecha_creacion` representa registro, no necesariamente fecha de compra. |
| `Clientes` | `razon_social`, `direccion`, `ciudad`, autorización y fecha, vínculo con `Usuario`; `id_vendedor_asignado` ya está propuesto en §3.0 | Spec 008; Spec 010: FR-004/009/015; Spec 009: HU-68/72 | Ficha y consentimiento, alcance por vendedor y cuenta autenticada del cliente. Definir cardinalidad/nullable del vínculo cuenta-cliente. |
| `Pedidos` | FK al crédito utilizado (`Credito_id`) | Spec 009: RN-17; Spec 010: FR-010/011 | Relacionar pedidos a crédito para aplicar saldos y abonos sin inferir la relación solo por cliente. |
| `Ventas` | `motivo_anulacion` | Spec 011: FR-011; SRS v1.0: RNF-SEG-02 | Persistir el motivo de anulación. `Ventas.estado`, `subtotal`, `iva`, `id_vendedor` e `id_pedido` ya se proponen en §3.4; aprobar la tarifa/régimen tributario por separado (TBD-03/TBD-04). |
| `Parametro` | Tabla `clave`/`valor` para márgenes mayorista/detal; decidir si incluye `iva` | Spec 005: RF-PRD-02, HU-34; modelo lógico de `Parametro` | No existe tabla física de márgenes. `Impuestos.porcentaje` ya existe; resolver también la semántica de `Tipo_Cliente.porcentaje` para evitar dos fuentes tributarias. TBD-03/TBD-04 siguen pendientes. |
| `Movimiento_Inventario` | `stock_resultante`, `referencia_documento` y confirmación de `motivo` frente a `observacion` | Spec 005: FR-015/020/022; entidad MovimientoInventario | El kardex físico no guarda el saldo resultante ni una referencia estructurada al documento origen. Definir diseño antes de añadir una relación polimórfica. |
| Historial de existencias | Estrategia de snapshots o reconstrucción histórica con baseline | Spec 012: FR-002 | `Movimiento_Inventario` no basta por sí solo para obtener el stock promedio del periodo si no existe un baseline histórico acordado. |
| `Categoria` | Ampliar longitudes de `nombre` 45→60 y `descripcion` 100→200 | Spec 004: modelo lógico | El límite físico actual no admite todos los valores permitidos por la Spec. Validar datos y compatibilidad antes del cambio. |
| Importes monetarios | Revisar precisión de `Compras.valor_total`, `Detalle_Compra.precio_unitario/precio_total`, `Ventas.valor_total`, `Detalle_Venta.precio_total`, `Credito.cupo_maximo/saldo_pendiente` y `Abonos.monto` frente a los modelos lógicos | Specs 007, 010 y 011 | El esquema usa DECIMAL(10,2) en varios campos que los modelos lógicos definen con DECIMAL(12,2) o DECIMAL(14,2). Confirmar límites, redondeo y datos máximos antes de ampliar. |

### 9.1 Dependencias de despliegue (propuesta)

1. Aprobar actores/auditoría y entidades comunes; definir el contrato de
   `HistorialCambios` y el comportamiento de claves foráneas.
2. Aprobar atributos base de categorías, productos, proveedores y clientes.
   Resolver una única fuente de márgenes/IVA frente a `Parametro`,
   `Impuestos.porcentaje` y `Tipo_Cliente.porcentaje`.
3. Aprobar relaciones entre clientes, usuarios, pedidos y créditos.
4. Aprobar atributos de compra/venta/abono y asegurar transacciones de cabecera,
   detalle, movimiento y saldos.
5. Definir el almacenamiento histórico requerido por indicadores y resolver los
   TBD antes de habilitar cálculos tributarios o de crédito.

Antes de ejecutar DDL, validar integridad y duplicados existentes, acordar
backfills, y decidir nullability, índices y reglas `ON DELETE`. Agregar columnas
`NOT NULL`, claves únicas o FK directamente puede fallar o alterar el
comportamiento si esos pasos no se realizan. Esta sección es trazabilidad
documental, no una autorización para ejecutar migraciones.

### 9.2 Boceto SQL adicional (todo comentado; NO ejecutar)

Las líneas siguientes muestran el alcance físico preliminar derivado de las
Specs. Se mantienen comentadas deliberadamente: faltan decisiones de
nullability/backfill, índices, auditoría y reglas de borrado. No son scripts
aplicados ni una migración lista para producción. La sección 6 conserva los
bocetos ya documentados para productos, pedidos, ventas, créditos y abonos.

```sql
-- Roles, permisos y perfil (Spec 001 FR-001/003/006/008/014; Spec 002 HU-15/19):
-- ALTER TABLE ROL ADD COLUMN descripcion VARCHAR(150) NULL;
-- ALTER TABLE ROL ADD COLUMN estado ENUM('activo','inactivo') NULL;
-- ALTER TABLE ROL ADD COLUMN id_usuario_creador INT NULL;
-- ALTER TABLE ROL ADD CONSTRAINT fk_rol_creador FOREIGN KEY (id_usuario_creador) REFERENCES Usuario(id);
-- ALTER TABLE Permisos ADD COLUMN descripcion VARCHAR(150) NULL;
-- ALTER TABLE Permisos ADD COLUMN estado ENUM('activo','inactivo') NULL;
-- ALTER TABLE Usuario ADD COLUMN ubicacion VARCHAR(100) NULL;
--
-- Categorías (Spec 004 HU-27/30/31; los tamaños corresponden al modelo lógico):
-- ALTER TABLE Categoria ADD COLUMN id_categoria_padre INT NULL;
-- ALTER TABLE Categoria ADD CONSTRAINT fk_categoria_padre FOREIGN KEY (id_categoria_padre) REFERENCES Categoria(id);
-- CREATE TABLE HistorialCategoria (
--   id_historial INT NOT NULL AUTO_INCREMENT,
--   Categoria_id INT NOT NULL,
--   nombre_anterior VARCHAR(60) NULL,
--   descripcion_anterior VARCHAR(200) NULL,
--   Usuario_id INT NOT NULL,
--   fecha DATETIME NOT NULL,
--   PRIMARY KEY (id_historial),
--   FOREIGN KEY (Categoria_id) REFERENCES Categoria(id),
--   FOREIGN KEY (Usuario_id) REFERENCES Usuario(id)
-- ) ENGINE=InnoDB;
--
-- Proveedores (Spec 006 HU-45/50; NIT/documento ya tienen columnas físicas):
-- ALTER TABLE Proveedores ADD COLUMN razon_social VARCHAR(100) NULL;
-- ALTER TABLE Proveedores ADD COLUMN regimen ENUM('responsable_iva','no_responsable_iva') NULL;
-- ALTER TABLE Proveedores ADD COLUMN ciudad VARCHAR(60) NULL;
-- ALTER TABLE Proveedores ADD COLUMN ubicacion VARCHAR(100) NULL;
-- ALTER TABLE Proveedores ADD COLUMN direccion VARCHAR(120) NULL;
-- ALTER TABLE Proveedores ADD COLUMN nombre_contacto VARCHAR(50) NULL;
-- ALTER TABLE Proveedores ADD COLUMN apellido_contacto VARCHAR(50) NULL;
-- ALTER TABLE Proveedores ADD COLUMN tipo_documento_contacto ENUM('CC','CE') NULL;
-- ALTER TABLE Proveedores ADD COLUMN documento_contacto VARCHAR(15) NULL;
-- ALTER TABLE Proveedores ADD COLUMN estado ENUM('activo','inactivo') NULL;
-- ALTER TABLE Proveedores ADD COLUMN categoria_productos VARCHAR(60) NULL;
-- ALTER TABLE Proveedores ADD UNIQUE KEY uk_proveedor_documento_contacto (documento_contacto);
--
-- Clientes (Spec 008; no crear NIT duplicado hasta decidir su relación con documento):
-- ALTER TABLE Clientes ADD COLUMN id_usuario INT NULL;
-- ALTER TABLE Clientes ADD COLUMN razon_social VARCHAR(100) NULL;
-- ALTER TABLE Clientes ADD COLUMN nombre_contacto VARCHAR(50) NULL;
-- ALTER TABLE Clientes ADD COLUMN apellido_contacto VARCHAR(50) NULL;
-- ALTER TABLE Clientes ADD COLUMN direccion VARCHAR(120) NULL;
-- ALTER TABLE Clientes ADD COLUMN ciudad VARCHAR(60) NULL;
-- ALTER TABLE Clientes ADD COLUMN acepta_tratamiento_datos BOOLEAN NULL;
-- ALTER TABLE Clientes ADD COLUMN fecha_autorizacion DATETIME NULL;
-- ALTER TABLE Clientes ADD CONSTRAINT fk_cliente_usuario FOREIGN KEY (id_usuario) REFERENCES Usuario(id);
-- ALTER TABLE Clientes ADD CONSTRAINT fk_cliente_vendedor FOREIGN KEY (id_vendedor_asignado) REFERENCES Usuario(id);
--
-- Compras (Spec 007; Compra.fecha_compra pertenece a la cabecera):
-- ALTER TABLE Compras ADD COLUMN metodo_pago ENUM('efectivo','transferencia','credito_proveedor') NULL;
-- ALTER TABLE Compras ADD COLUMN estado ENUM('registrada','anulada') NULL;
-- ALTER TABLE Compras ADD COLUMN Usuario_id INT NULL;
-- ALTER TABLE Compras ADD COLUMN motivo_anulacion VARCHAR(200) NULL;
-- ALTER TABLE Compras ADD COLUMN fecha_compra DATE NULL;
-- ALTER TABLE Compras ADD CONSTRAINT fk_compra_usuario FOREIGN KEY (Usuario_id) REFERENCES Usuario(id);
--
-- Pedido a crédito (Spec 009 RN-17; la FK no está en el DDL físico):
-- ALTER TABLE Pedidos ADD COLUMN Credito_id INT NULL;
-- ALTER TABLE Pedidos ADD CONSTRAINT fk_pedido_credito FOREIGN KEY (Credito_id) REFERENCES Credito(id);
--
-- Anulación de venta (Spec 011 FR-011; estado ya existe):
-- ALTER TABLE Ventas ADD COLUMN motivo_anulacion VARCHAR(200) NULL;
--
-- Parámetros, imágenes y datos adicionales de kardex (Specs 005/012):
-- CREATE TABLE Parametro (
--   clave VARCHAR(40) NOT NULL,
--   valor DECIMAL(5,2) NOT NULL,
--   PRIMARY KEY (clave)
-- ) ENGINE=InnoDB;
-- CREATE TABLE ImagenProducto (
--   id INT NOT NULL AUTO_INCREMENT,
--   Producto_id INT NOT NULL,
--   url VARCHAR(255) NOT NULL,
--   orden INT NOT NULL,
--   PRIMARY KEY (id),
--   FOREIGN KEY (Producto_id) REFERENCES Producto(id)
-- ) ENGINE=InnoDB;
-- ALTER TABLE Movimiento_Inventario ADD COLUMN stock_resultante INT NULL;
-- ALTER TABLE Movimiento_Inventario ADD COLUMN referencia_documento VARCHAR(30) NULL;
-- ALTER TABLE Movimiento_Inventario ADD COLUMN observacion VARCHAR(200) NULL;
--
-- Ensanchamientos no destructivos sugeridos por modelos lógicos (validar antes):
-- ALTER TABLE Categoria MODIFY nombre VARCHAR(60) NOT NULL;
-- ALTER TABLE Categoria MODIFY descripcion VARCHAR(200) NULL;
-- ALTER TABLE Compras MODIFY valor_total DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Detalle_Compra MODIFY precio_unitario DECIMAL(12,2) NOT NULL;
-- ALTER TABLE Detalle_Compra MODIFY precio_total DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Ventas MODIFY valor_total DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Detalle_Venta MODIFY precio_total DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Credito MODIFY cupo_maximo DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Credito MODIFY saldo_pendiente DECIMAL(14,2) NOT NULL;
-- ALTER TABLE Abonos MODIFY monto DECIMAL(14,2) NOT NULL;
```

Los `NULL` del boceto son únicamente una forma de evitar asumir valores para
registros existentes; no fijan la nullability final. `HistorialCambios`,
`TokenRecuperacion`, `ImagenProducto`, las columnas de §3 y la relación de
movimientos a documentos requieren aprobación de contrato completa antes de
definir sus migraciones ejecutables. En particular, no se puede desplegar
`HistorialCambios` con tipos de valores anterior/nuevo no acordados, ni
`TokenRecuperacion` sin política de expiración/consumo y transporte.

Como entrega de desarrollo, se preparó `database/migraciones/001_roles_permisos.sql`
con los atributos ya trazados para Spec 001 y una propuesta explícita de
estructura de auditoría. El archivo sigue **pendiente de aprobación**: los tipos
JSON, la retención y el estado inicial propuesto no se consideran decisiones
aprobadas ni deben ejecutarse hasta recibir confirmación.

También se preparó `database/migraciones/002_token_recuperacion.sql` para
`TokenRecuperacion` (Spec 003 FR-004/FR-005). Es una propuesta no aplicada:
requiere aprobar la regla de eliminación de cuentas, la vigencia/consumo de
tokens previos y el transporte de correo TBD-02.

Se prepararon además las propuestas `003_productos_inventario.sql`,
`004_pedidos.sql`, `005_creditos_abonos.sql` y `006_ventas.sql`, trazadas a las
Specs 005/009/010/011. Ninguna está aplicada. Sus encabezados identifican los
preflight y backfills necesarios; no cubren decisiones aún abiertas como SKU y
precios históricos, flete, vinculación cliente-cuenta, asignación de vendedor,
TBD-07 o TBD-03/TBD-04.

`003b_reconciliar_stock_reservado.sql` es un paso de datos manual posterior a
la carga de `seed.sql`; calcula reservas desde pedidos activos y deja una
consulta de verificación. Requiere revisión de resultados antes de habilitar
operaciones de inventario.

---

## 10. Cambios aplicados para desbloquear POST /api/v1/pedidos (Spec 009)

### 10.1 Migraciones SQL preparadas (versiónadas y reversibles)

| Archivo | Cambio | Estado | Reversa |
|---------|--------|--------|---------|
| `database/migrations/001_add_metodo_pago_pedidos.sql` | `ALTER TABLE Pedidos ADD COLUMN metodo_pago VARCHAR(45) NULL` | Aplicada segun el estado informado; no repetir | `ALTER TABLE Pedidos DROP COLUMN metodo_pago` |
| `database/migrations/002_add_unique_detalle_pedido_producto.sql` | `ALTER TABLE Detalle_pedido ADD CONSTRAINT uk_detalle_pedido_producto UNIQUE (Pedidos_id, Producto_id)` | Aplicada segun el estado informado; no repetir | `ALTER TABLE Detalle_pedido DROP INDEX uk_detalle_pedido_producto` |

**Nota:** No se confirma aqui una consulta de duplicados contra MySQL. Las migraciones posteriores deben prevalidarse y aplicarse manualmente; `POST /api/v1/pedidos` requiere ademas las migraciones y datos conciliados que se indican en el plan oficial.

### 10.2 Archivos de código modificados

| Archivo | Cambio |
|---------|--------|
| `backend/src/repositories/pedidos.repository.js` | Agregadas funciones: `ejecutarTransaccion`, `verificarClienteExiste`, `verificarProductoExiste`, `verificarStockSuficiente`, `insertar`, `insertarDetalle`. Exportadas todas. |
| `backend/src/services/pedidos.service.js` | Implementado `crear(datos, usuario)` con transacción MySQL. Valida cliente, producto, stock suficiente, precio histórico de `Producto.precio_venta`, y crea pedido + detalles en una sola transacción con rollback ante errores. |
| `backend/src/models/pedido.model.js` | `crearPedido` ahora lee `fila.metodo_pago ?? null` en lugar de hardcodear `null`. |
| `backend/tests/pedidos.routes.test.js` | Mock del repositorio actualizado con `ejecutarTransaccion`, `verificarClienteExiste`, `verificarProductoExiste`, `verificarStockSuficiente`, `insertar`, `insertarDetalle`. Prueba de creación ahora espera 201. |
| `backend/tests/pedidos.service.test.js` | Removido `crear` de la lista de operaciones bloqueadas (501). Agregados 4 tests: creación exitosa en transacción, rechazo por cliente inexistente, rechazo por producto inexistente, rechazo por stock insuficiente. |

### 10.3 Registro historico de pruebas de la primera implementacion

Los siguientes conteos son historicos y no representan la suite actual ni una
integracion MySQL aprobada. Para el estado de cierre, ejecutar `npm test` y
`npm run test:integration` segun `backend/docs/estado-entrega.md`.

| Lote | Pruebas | Pasadas | Falladas |
|------|---------|---------|----------|
| `tests/pedidos.routes.test.js` | 1 | 1 | 0 |
| `tests/pedidos.service.test.js` | 7 | 7 | 0 |
| Módulos relacionados (compras, ventas, creditos-abonos, roles, usuarios, categorias, productos, proveedores) | 8 | 8 | 0 |
| **Total** | **16** | **16** | **0** |

### 10.4 Limitación conocida

Las migraciones 001 y 002 constan como **ya aplicadas** según el estado del proyecto y no deben repetirse. Ninguna migración pendiente se ejecutó desde este trabajo. Antes de aplicar DDL, ejecutar solo las consultas de lectura en `VALIDACIONES_PREVIAS_MIGRACIONES.sql`.

### 10.5 Migraciones nuevas para relaciones Pedidos → Ventas → Créditos → Abonos → Envíos

| Archivo | Cambio | Estado | Espec / HU |
|---------|--------|--------|------------|
| `database/migrations/004_add_credito_id_pedidos.sql` | `ALTER TABLE Pedidos ADD COLUMN credito_id INT NULL` + FK a `Credito.id` | Preparado | Spec 009 RN-17 / Spec 010 |
| `database/migrations/005_add_pedido_id_ventas.sql` | `ALTER TABLE Ventas ADD COLUMN pedido_id INT NULL` + FK a `Pedidos.id` + UNIQUE | Preparado | Spec 011 HU-103 |
| `database/migrations/006_add_pedido_id_abonos.sql` | `ALTER TABLE Abonos ADD COLUMN pedido_id INT NULL` + FK a `Pedidos.id` | Preparado | Spec 010 HU-87 / RF-CRE-10 |
| `database/migrations/008_create_cotizaciones_envio.sql` | `CREATE TABLE CotizacionEnvio` con FK a `Usuario(id)` y `Pedidos(id)` | Preparado | Spec 013 HU-89/HU-90 |
| `database/migrations/009_add_id_pedido_cotizaciones_envio.sql` | Validacion de solo lectura; no agrega ni repara DDL, no contar como migracion aplicada | Verificacion opcional | Spec 013 HU-91 |
| `database/migrations/010_add_creditos_abonos_cliente_portal.sql` | Crea el rol `Cliente` si falta y agrega campos físicos de portal, créditos y abonos | Preparado | Spec 008, Spec 010 |
| `database/migrations/011_add_pedido_venta_workflow.sql` | Stock reservado, fecha/guía/motivo de pedido y trazabilidad de venta | Preparado | Spec 009, Spec 011 |

**Nota:** Las migraciones 004 a 006 de `backend/database/migraciones/` (propuestas originales) contienen columnas adicionales no incluidas en este diseño aprobado. **No aplicar ambas migraciones para la misma tabla** para evitar columnas duplicadas. Usar exclusivamente las migraciones en `backend/database/migrations/` para la secuencia oficial.

**Secuencia oficial DDL pendiente:** 003 (solo si `HistorialCambios` no existe) → 004 → 005 → 006 → 008 → 010 → 011. La 009 es una consulta opcional de verificacion, no DDL. Las migraciones 001 y 002 estan aplicadas y no se repiten. El archivo 007 no existe en la carpeta oficial y no se reemplaza por propuestas de `database/migraciones/`. La migracion 008 crea una sola `CotizacionEnvio.id_pedido`; 006 crea `Abonos.pedido_id`.

**Nuevas columnas son NULLABLE** para conservar integridad con registros existentes (registros históricos quedan con NULL en las nuevas columnas).
