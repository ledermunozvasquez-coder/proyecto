# Auditoría de requisitos y bloqueos del esquema

**Estado:** diagnóstico de brechas de Specs 001-008; los estados actuales de Specs 009-013 están en [`estado-entrega.md`](estado-entrega.md). No se aplicaron cambios SQL.
**Fuentes:** `constitution.md`, las Specs 001–012, SRS v1.0 disponible,
`backend/database/schema.sql` y `backend/database/CAMBIOS.md`.

## Alcance y límites de las fuentes

- Las Specs 001–013 están disponibles, aunque varias declaran derivar del SRS
  v2.0. Ese archivo no está disponible en el workspace. Se contrastaron con el
  SRS v1.0 existente sin asumir contenido de una versión posterior.
- No se encontró un archivo de la rúbrica oficial dentro del workspace. Por ello
  no se asigna puntaje ni se afirma cumplimiento de criterios que no se pueden
  inspeccionar.
- La Spec 013 es una extensión posterior de API externa y no forma parte del
  alcance de envíos declarado en el SRS v1.0. Su contraste con el código está
  en el informe de estado de entrega.
- `schema.sql` contiene un `DROP DATABASE IF EXISTS`; no es una migración y no se
  ejecutó. No se modificaron `schema.sql` ni `seed.sql`.
- El SRS v1.0 declara 14 tablas, pero enumera 15 nombres legados en inglés; el
  esquema físico actual declara 23 tablas con nombres mayoritariamente en
  español. No se asumió una equivalencia uno-a-uno ni se renombraron tablas.

## Cómo interpretar este diagnóstico

Las listas de rutas de Specs 001-008 que siguen son un diagnóstico de código y
esquema, no evidencia de funcionamiento contra MySQL. Se retiraron los
porcentajes anteriores porque mezclaban conteos de fechas distintas y no medían
criterios de aceptación. No usar esta auditoría como estado de Specs 009-013 ni
como puntaje de rúbrica; consultar [`estado-entrega.md`](estado-entrega.md).

## Endpoints disponibles y bloqueados

### Spec 001 — Roles y permisos

- **Implementación actual:** los 10 endpoints de la tabla de API tienen sus
  capas, reglas de negocio y rutas conectadas. Se implementaron operaciones
  transaccionales y auditoría en el repositorio.
- **Pruebas con mocks:** cubren historias HU-01–HU-11, límites de usuarios
  asociados, roles base, permisos activos, último permiso, auditoría y errores.
- **Bloqueo de despliegue:** según el estado de base informado para este cierre,
  las migraciones oficiales 001 y 002 ya se aplicaron. No repetirlas. La
  migración 003 de auditoría sigue pendiente y no se ha comprobado ninguna
  operación contra MySQL.
- **Funcionalidad no especificada:** HU-08 menciona crear permisos, pero no
  define endpoint ni payload; no se inventó una ruta.

### Spec 002 — Gestión de usuarios

- **Disponibles:** `POST /usuarios`, `GET /usuarios`, `GET /usuarios/:id`,
  `PUT /usuarios/:id`, `PATCH /usuarios/:id/estado`, `GET /usuarios/me`,
  `PUT /usuarios/me`, `GET /reportes/usuarios`.
- **Bloqueado:** `DELETE /usuarios/:id`.
- **Límites:** `Usuario.ubicacion` no existe. No hay relaciones físicas que
  permitan comprobar las dependencias de ventas y compras requeridas por HU-18;
  un borrado lógico no demostraría esa condición de aceptación.

### Spec 003 — Gestión de acceso

- **Disponibles:** `POST /auth/login`, `POST /auth/logout`.
- **Bloqueados:** `POST /auth/recuperar`, `POST /auth/restablecer`,
  `POST /auth/registro`.
- **Límites:** falta `TokenRecuperacion`, el transporte de correo es TBD-02 y no
  se ha resuelto la relación entre cuentas y clientes ni la activación del
  registro. La lista de revocación y el bloqueo de intentos actuales son locales
  al proceso, no persistentes entre instancias/reinicios.

### Spec 004 — Categorías

- **Disponibles:** crear categoría raíz, `GET /categorias`,
  `GET /categorias/:id`, `PATCH /categorias/:id/estado`,
  `DELETE /categorias/:id`.
- **Bloqueados:** `PATCH /categorias/:id`, `PUT /categorias/:id`,
  `GET /categorias/:id/historial`,
  `POST /categorias/:id/historial/:idHistorial/restauracion`.
- **Flujo condicional bloqueado:** crear categoría hija con
  `id_categoria_padre`.
- **Límites:** no existen `Categoria.id_categoria_padre` ni
  `HistorialCategoria`; editar sin conservar la versión anterior incumpliría la
  trazabilidad de la Spec. Además, `Categoria.nombre` y `descripcion` son
  `VARCHAR(45)`/`VARCHAR(100)` en el esquema, menores que los
  `VARCHAR(60)`/`VARCHAR(200)` del modelo lógico.

### Spec 005 — Productos e inventario

- **Disponibles:** `GET /productos`, `GET /productos/:id`,
  `GET /productos/sin-ventas`, `GET /productos/existencias-bajas`,
  `GET /productos/:id/comportamiento`, `GET /productos/:id/movimientos`,
  `GET /catalogo`, y aumentos mediante `POST /productos/:id/ajustes`.
- **Bloqueados:** `POST /productos`, `PUT /productos/:id`,
  `PATCH /productos/:id/estado`, `DELETE /productos/:id`,
  `POST /productos/:id/imagenes`.
- **Flujos condicionales bloqueados:** filtros de catálogo por talla/color y
  reducciones de inventario mediante ajustes.
- **Operaciones internas bloqueadas:** salidas y reservas del servicio de
  inventario.
- **Límites:** faltan los campos de identificación, variante, costo promedio,
  precios por tipo de cliente y reserva de la tabla `Producto`, la entidad
  `ImagenProducto`, el parámetro de márgenes y el historial de cambios. El
  modelo también solicita `stock_resultante` y `referencia_documento` en el
  kardex, no existentes en `Movimiento_Inventario`; no se asume que `motivo`
  equivalga a `observacion`. La Spec propone `Parametro.iva`, pero el esquema ya
  tiene `Impuestos.porcentaje`; se debe confirmar una única fuente tributaria y
  el papel de `Tipo_Cliente.porcentaje`. Sin `stock_reservado` no se debe tratar
  la existencia física como disponible para ventas o pedidos.

### Spec 006 — Proveedores

- **Disponibles:** `GET /proveedores`, `GET /proveedores/:id`,
  `DELETE /proveedores/:id` (solo sin compras).
- **Bloqueados:** `POST /proveedores`, `PUT /proveedores/:id`,
  `PATCH /proveedores/:id/estado`.
- **Flujo condicional bloqueado:** `GET /proveedores?estado=...`.
- **Límites:** `Proveedores` carece de razón social, régimen, ciudad, ubicación,
  dirección, datos diferenciados del contacto, estado y categoría de productos.
  No se reutilizan nombres/documentos físicos como si fueran esos atributos.

### Spec 007 — Compras

- **Disponibles:** `GET /compras`, `GET /compras/:id`,
  `GET /compras/:id/pdf`, `GET /reportes/compras`.
- **Bloqueados:** `POST /compras`, `PATCH /compras/:id/anulacion`.
- **Flujo condicional bloqueado:** filtrar compras por `estado`.
- **Límites:** faltan método de pago, estado, usuario responsable, motivo de
  anulación y fecha de compra en cabecera; también faltan estado de proveedor,
  costo promedio, precios por tipo de cliente y reserva para proteger anulaciones.
  La precisión física de `Compras.valor_total` y `Detalle_Compra.precio_total`
  también es menor que los `DECIMAL(14,2)` del modelo lógico; las líneas usan
  `precio_unitario DECIMAL(10,2)` frente a `DECIMAL(12,2)` solicitado para costo.
  Una compra parcial que solo cambie inventario no cumpliría FR-001/002/008.

### Spec 008 — Clientes

- **Disponibles:** `GET /clientes`, `GET /clientes/:id`,
  `PUT /clientes/:id` para los atributos físicos, `DELETE /clientes/:id`
  (borrado lógico) y `PATCH /clientes/:id/estado`.
- **Bloqueado:** `POST /clientes`.
- **Flujos condicionales bloqueados:** actualizar atributos no físicos.
- **Límites:** faltan razón social, domicilio, ciudad, asignación de vendedor,
  consentimiento/fecha de autorización y relación con `Usuario`. La creación no
  persiste datos personales sin su autorización.

## Estado actual de Specs 009-013

La auditoría inicial de esas Specs quedó obsoleta al completarse cambios de
código y propuestas de migración. Consulte la matriz por endpoint en
[`estado-entrega.md`](estado-entrega.md), que distingue lógica en código,
dependencias del esquema, decisiones pendientes y pruebas MySQL no ejecutadas.

## Migraciones y cambios pendientes de aprobación

El detalle de campos, trazabilidad y orden de implementación permanece en el
documento oficial [`database/CAMBIOS.md`](../database/CAMBIOS.md). Los grupos
principales son:

1. **Auditoría:** `HistorialCambios` se crea en la migración 003 pendiente; si
   ya existe, validar su estructura y FK antes de decidir si se omite.
2. **Acceso y usuarios:** ubicación pendiente, almacenamiento persistente de
   recuperación y enlaces requeridos por el registro; además decidir persistencia
   para revocación/limitación de intentos.
3. **Categorías, productos y proveedores:** relación jerárquica e historial de
   categorías; longitudes de categoría; atributos de producto, imágenes,
   parámetro de márgenes y reservas; ficha/estado completo del proveedor.
   Resolver si `Parametro.iva` debe coexistir con `Impuestos.porcentaje` y
   precisar el uso de `Tipo_Cliente.porcentaje` antes de calcular precios.
4. **Clientes:** ficha, autorización, asignación de vendedor y relación con
   usuario.
5. **Compras, pedidos, créditos, abonos y ventas:** estado, actor, fechas,
   motivos, valores de cabecera y relaciones entre documentos; mantener todas
   las modificaciones multi-tabla en transacciones.
6. **Indicadores:** definir cómo persistir existencias históricas para la
   rotación, ampliar precisiones monetarias tras validar los datos, y aprobar
   reglas fiscales antes de habilitar IVA/comprobantes.

Las migraciones oficiales 001 y 002 ya se aplicaron, segun el estado informado
para este cierre. Las migraciones posteriores siguen pendientes de ejecucion
manual. Antes de aplicar DDL deben revisarse duplicados, relaciones, acciones
`ON DELETE` y cualquier conciliacion historica; no ejecutar las carpetas
`migraciones/` y `migrations/` como si fueran una sola secuencia.

## Operaciones que sí tienen soporte físico

- Las lecturas que aparecen disponibles en las matrices consultan exclusivamente
  datos existentes y muestran sus límites mediante `meta`.
- `PATCH /creditos/:id/estado` usa `Credito.estado_credito` y no permite
  finalizar con saldo pendiente.
- Los aumentos de inventario usan `Inventario.cantidad`, bloquean la fila con
  `FOR UPDATE`, insertan `Movimiento_Inventario` y confirman ambos cambios en una
  transacción.
- Las funciones y rutas incorporadas despues de esta auditoria inicial se
  evaluan en [`estado-entrega.md`](estado-entrega.md). Las escrituras que
  dependen de migraciones siguen sin validar contra MySQL.

## Verificación y estado de rúbrica

La verificacion de esta auditoria se hizo antes de los cambios de cierre y sus
conteos estan obsoletos. Los resultados nuevos deben leerse en el resumen de
entrega. Las pruebas MySQL permanecen pendientes y se protegen con las variables
de entorno documentadas en [`../README.md`](../README.md).
La rubrica oficial no esta disponible en el workspace; su puntaje queda **no
evaluable** hasta recibir el archivo oficial.
