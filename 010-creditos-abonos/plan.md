# Plan tecnico — Spec 010: Creditos y abonos

**Rama:** `010-creditos-abonos`
**SRS disponible:** v1.0; la Spec detalla HU-80–HU-94
**Estado:** rutas y logica de credito/abonos implementadas en codigo; despliegue
pendiente de migraciones e integracion MySQL.

## Alcance implementado

- Consultar y crear creditos; cambiar estado y anular con motivo.
- Consultar creditos propios y proximos a vencer.
- Registrar abonos de bodega o reportes de pago del cliente.
- Verificar/aprobar/rechazar y anular abonos, manteniendo saldos en transaccion.
- Consultar cartera propia, historial y detalle; generar PDF.
- Aplicar alcance de vendedor/cliente y validaciones de soporte, saldo,
  duplicados y sobrepagos.

Las operaciones que modifican varias tablas usan transacciones y bloqueos.
Estas afirmaciones describen codigo y pruebas unitarias; no son evidencia de
ejecucion contra MySQL.

## Dependencias fisicas y despliegue

La secuencia oficial pendiente para una base con 001/002 aplicadas es
003 (condicional), 004, 005, 006, 008, 010 y 011. La migracion 010 incorpora
el enlace de Clientes con Usuario, asignacion de vendedor y datos de creditos/
abonos; 004 y 006 enlazan pedidos con credito/abonos. Revise
[`../backend/database/PLAN_EJECUCION_MIGRACIONES.md`](../backend/database/PLAN_EJECUCION_MIGRACIONES.md)
antes de aplicar DDL manualmente. No mezcle `database/migrations/` con
`database/migraciones/` ni vuelva a ejecutar 001/002.

El SRS v1.0 describe abonos directos al credito mientras la Spec 010 incorpora
abonos asociados a pedidos. Mantenga esa diferencia trazable; no reasigne
registros historicos ni invente campos. Las precisiones monetarias fisicas y
la tasa/politica de mora deben revisarse conforme a `CAMBIOS.md`.

## TBD y comportamientos no disponibles

- `TBD-02`: transporte de correo. `POST /creditos/:id/recordatorio` responde
  `503 SERVICIO_CORREO_NO_CONFIGURADO`; no afirma que haya enviado un correo.
- `TBD-07`: politicas de cupo, documentacion e intereses de mora.
- Los abonos heredados sin estado se interpretan como `pagado`, segun la regla
  de compatibilidad documentada.

## Verificacion

Pruebas unitarias con repositorios simulados estan en `backend/tests/`.
Integracion MySQL pendiente de una base aislada con sufijo `_test` y migraciones
aplicadas. Consulte [`../backend/docs/estado-entrega.md`](../backend/docs/estado-entrega.md).
