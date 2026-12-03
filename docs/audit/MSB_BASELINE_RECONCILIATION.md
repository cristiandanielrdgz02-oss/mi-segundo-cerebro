# MSB — Reconciliación de baseline de Supabase

**Estado:** inventario de catálogo capturado; baseline ejecutable todavía NO aprobado.  
**Fecha de captura:** 2026-12-03  
**Proyecto:** Mi Segundo Cerebro — PostgreSQL 17  
**Entorno consultado:** producción, mediante consultas de catálogo de solo lectura.

## Decisión técnica

No recuperar el historial aplicando SQL reconstruido a producción. Primero conservar el historial remoto, recuperar los archivos exactos si existen y construir una instantánea fiel del esquema actual. Si los SQL originales no aparecen, preparar una baseline nueva en un entorno limpio compatible con Supabase.

## Evidencia confirmada

- Proyecto Supabase: `ACTIVE_HEALTHY`; PostgreSQL 17.12.
- Esquema `public`: 17 tablas, 118 columnas, 70 constraints, 50 índices, 21 políticas RLS, 7 funciones y 3 triggers.
- RLS está habilitada en las 17 tablas públicas observadas.
- `msb_telemetry_events` y `msb_telemetry_rate_limits` no tienen políticas RLS; se mantienen deliberadamente fuera del acceso directo de clientes según la auditoría previa. No crear políticas genéricas.
- Bucket `msb-files`: privado, límite de 25 MiB. La configuración de Storage debe reconciliarse con sus políticas y objetos por separado.
- Extensiones observadas: pg_stat_statements 1.11, pgcrypto 1.3, plpgsql 1.0, supabase_vault 0.3.2, uuid-ossp 1.1.
- Historial remoto: 13 migraciones. Repositorio: 2 archivos SQL en `supabase/migrations`. El conteo por sí solo no demuestra cuáles faltan: hay que mapear versión y contenido uno por uno.
- La organización Supabase reporta plan Free. La rama de desarrollo existente reportó `MIGRATIONS_FAILED`; el proyecto de producción permanece `ACTIVE_HEALTHY`.

## Archivos creados

- `supabase/recovery/production_schema_manifest_2026-12-03.json`: inventario versionado de catálogo, firmas y hashes de funciones, políticas, objetos y migraciones observadas. No contiene datos de usuarios.
- Este documento: procedimiento de reconciliación y criterios de aceptación.
- `test_msb_schema_manifest.mjs`: validador estático para evitar que el inventario se confunda con una baseline ejecutable.

## Procedimiento de recuperación

1. Buscar los 11 scripts no representados en el repositorio dentro de ramas, historial, artefactos, respaldos y archivos de trabajo.
2. Mapear las 13 versiones remotas contra los archivos SQL disponibles por versión y nombre. No deducir ausencias solo por conteo.
3. Capturar el DDL completo de tablas, constraints, índices, secuencias, políticas, grants, funciones, triggers, event triggers, tipos, extensiones y Storage.
4. Excluir datos personales, secretos, claves, tokens, contenido de usuarios y objetos privados del snapshot de esquema.
5. Generar una baseline nueva solo desde el catálogo verificado, con dependencias Supabase explícitas. Marcarla como baseline de reconstrucción, no como reproducción histórica de los 13 cambios.
6. Aplicarla únicamente en un entorno limpio aislado compatible con Supabase. No crear ni modificar objetos en producción.
7. Comparar catálogos normalizados entre la base aislada y el snapshot: columnas, tipos, defaults, nullability, constraints, índices, RLS, políticas, grants, funciones (hash/definición), triggers y bucket policies.
8. Ejecutar pruebas negativas con cuentas sintéticas, incluyendo aislamiento RLS, Storage privado y RPCs SECURITY DEFINER.
9. Probar restauración de datos sintéticos y archivos de prueba; comprobar conteos, relaciones y hashes.
10. Solo después de aprobar todo, documentar cómo reconciliar el nuevo historial local con el historial remoto sin borrar ni reescribir migraciones de producción.

## Criterios para aprobar la baseline

- Cero diferencias no explicadas en objetos MSB del catálogo.
- RLS habilitada en todas las tablas públicas expuestas.
- Políticas y grants reproducen el modelo observado, incluidas las tablas de telemetría sin acceso directo de clientes.
- Funciones SECURITY DEFINER conservan propietario/ejecución restringida, validación de identidad y search_path seguro.
- Triggers y funciones dependientes existen y operan.
- Bucket privado, límite y políticas de Storage validados.
- Restauración de prueba completada en entorno aislado con datos sintéticos.
- CI verde y revisión manual del SQL completo.

## Límites de esta entrega

Esta entrega **no** es un dump SQL completo ni una migración aplicable. Las consultas de catálogo realizadas capturaron inventario, firmas y hashes, pero todavía no un paquete DDL íntegro con grants, event triggers, políticas de Storage y todos los detalles de Supabase. No se ejecutó ninguna escritura en producción, no se creó rama de pago, no se cambió el historial remoto y no se exportaron datos de usuarios. No declarar la etapa 1 aprobada todavía.
