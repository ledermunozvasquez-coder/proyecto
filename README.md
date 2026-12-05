# Artefactos de spec-kit — Sistema de Gestión de Compras, Inventario y Ventas

Este repositorio contiene specs modulares de spec-kit. El unico SRS encontrado en el workspace es [`v1.0/SRS-Almacen_El_hueco-v1.0.md`](v1.0/SRS-Almacen_El_hueco-v1.0.md); algunas specs citan un SRS v2.0 que no esta disponible, por lo que no se asume que dicho documento exista ni que esas referencias acrediten conformidad. La Spec 013 es una extension de envios, fuera del alcance de envios del SRS v1.0.

Para configurar y ejecutar la API, consulte [`backend/README.md`](backend/README.md). El estado y los bloqueos de entrega estan en [`backend/docs/estado-entrega.md`](backend/docs/estado-entrega.md). Cada carpeta de spec corresponde a una rama de spec-kit (`NNN-modulo`).

## Cómo usarlas con GitHub spec-kit

1. Inicialice spec-kit en el repositorio del proyecto: `specify init . --ai <agente>` (o `uvx --from git+https://github.com/github/spec-kit.git specify init .`).
2. Copie `../constitution.md` en `.specify/memory/constitution.md` (o pásele su contenido a `/speckit.constitution`).
3. Copie esta carpeta `specs/` en la raíz del repositorio. Para cada módulo cree la rama con el mismo nombre de la carpeta: `git checkout -b 001-...`.
4. En la rama del módulo: `/speckit.clarify` (si hay `[NEEDS CLARIFICATION]`) → `/speckit.plan` → `/speckit.tasks` → `/speckit.analyze` → `/speckit.implement`.
5. No use `/speckit.specify` para reescribir estas specs: si algo cambia, edítelas a mano y registre el cambio en el SRS (los IDs `RF-` son la trazabilidad).

## Índice y orden sugerido

El orden sigue las dependencias: primero seguridad y datos maestros, luego operación, al final reportes. Dentro de cada spec, las historias P1 forman el MVP del módulo.

| Spec | Módulo | Prioridad | Historias | P1 / P2 / P3 | Puntos | Depende de |
|---|---|---|---|---|---|---|
| [`001-roles-permisos`](001-roles-permisos/spec.md) | Roles y permisos | Alta | 11 | 4 / 6 / 1 | 22 | — |
| [`002-gestion-usuarios`](002-gestion-usuarios/spec.md) | Gestión de usuarios | Alta | 10 | 3 / 5 / 2 | 18 | 001-roles-permisos |
| [`003-gestion-acceso`](003-gestion-acceso/spec.md) | Gestión de acceso | Alta | 5 | 5 / 0 / 0 | 11 | 002-gestion-usuarios |
| [`004-categorias`](004-categorias/spec.md) | Categorías de productos | Alta | 7 | 3 / 4 / 0 | 13 | 001-roles-permisos |
| [`005-productos`](005-productos/spec.md) | Productos y existencias | Alta | 11 | 7 / 2 / 2 | 30 | 004-categorias |
| [`006-proveedores`](006-proveedores/spec.md) | Proveedores | Alta | 7 | 2 / 4 / 1 | 13 | 001-roles-permisos |
| [`007-compras`](007-compras/spec.md) | Compras | Alta | 8 | 4 / 3 / 1 | 18 | 005-productos, 006-proveedores |
| [`008-clientes`](008-clientes/spec.md) | Clientes | Alta | 7 | 3 / 3 / 1 | 13 | 002-gestion-usuarios |
| [`009-pedidos`](009-pedidos/spec.md) | Pedidos | Alta | 13 | 7 / 5 / 1 | 36 | 005-productos, 008-clientes |
| [`010-creditos-abonos`](010-creditos-abonos/spec.md) | Créditos y abonos | Alta | 15 | 4 / 11 / 0 | 32 | 008-clientes, 009-pedidos |
| [`011-ventas`](011-ventas/spec.md) | Ventas | Alta | 9 | 5 / 3 / 1 | 22 | 005-productos, 008-clientes, 009-pedidos |
| [`012-desempeno`](012-desempeno/spec.md) | Desempeño organizacional | Media | 4 | 0 / 4 / 0 | 16 | 007-compras, 011-ventas |
| [`013-integracion-envio`](013-integracion-envio/spec.md) | Cotización de envíos | Extensión | 5 | 3 / 2 / 0 | — | 009-pedidos, API externa |

