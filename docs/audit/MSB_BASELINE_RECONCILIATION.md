# MSB — Reconciliación de baseline de Supabase

**Estado:** inventario de catálogo capturado; baseline ejecutable todavía NO aprobado.
**Fecha:** 2026-12-03. **Proyecto:** Mi Segundo Cerebro — PostgreSQL 17.

## Decisión técnica

No aplicar SQL reconstruido a producción. Conservar el historial remoto, recuperar los archivos exactos si existen y construir una instantánea fiel del esquema actual. Si los SQL originales no aparecen, preparar una baseline nueva en un entorno limpio compatible con Supabase.

## Evidencia confirmada

- Proyecto Supabase: ACTIVE_HEALTHY; PostgreSQL 17.12.
- Esquema public: 17 tablas, 118 columnas, 70 constraints, 50 índices, 21 políticas RLS, 7 funciones y 3 triggers.
- RLS habilitada en las 17 tablas públicas observadas.
- msb_telemetry_events y msb_telemetry_rate_limits no tienen políticas RLS; se mantienen deliberadamente fuera del acceso directo de clientes según auditoría previa. No crear políticas genéricas.
- Bucket msb-files: privado, límite de 25 MiB. Storage debe reconciliarse por separado.
- Extensiones observadas: pg_stat_statements 1.11, pgcrypto 1.3, plpgsql 1.0, supabase_vault 0.3.2, uuid-ossp 1.1.
- Historial remoto: 13 migraciones. Repositorio: 2 archivos SQL.
- Los dos archivos del repositorio tienen timestamps distintos de las versiones remotas. Sus nombres parecen corresponder a dos migraciones remotas, pero no se ha demostrado que su contenido sea idéntico. Por rigor, las 13 versiones remotas permanecen sin mapeo exacto.
- La organización Supabase reporta plan Free. La rama de desarrollo existente reportó MIGRATIONS_FAILED; producción permanece ACTIVE_HEALTHY.

## Archivos creados

- supabase/recovery/production_schema_manifest_2026-12-03.json: inventario versionado de catálogo, firmas y hashes de funciones, políticas, objetos y migraciones. No contiene datos de usuarios.
- test_msb_schema_manifest.mjs: validador estático para evitar confundir el inventario con una baseline ejecutable.

## Procedimiento

1. Buscar y mapear las 13 versiones remotas; dos archivos locales son candidatos por nombre, pero no están confirmados en el repositorio dentro de ramas, historial, artefactos, respaldos y archivos de trabajo.
2. Mapear las 13 versiones remotas contra los archivos SQL disponibles por versión y nombre. No deducir ausencias solo por conteo.
3. Capturar el DDL completo de tablas, constraints, índices, secuencias, políticas, grants, funciones, triggers, event triggers, tipos, extensiones y Storage.
4. Excluir datos personales, secretos, claves, tokens, contenido de usuarios y objetos privados del snapshot.
5. Generar una baseline nueva solo desde el catálogo verificado, con dependencias Supabase explícitas. Marcarla como baseline de reconstrucción, no como reproducción histórica.
6. Aplicarla únicamente en un entorno limpio aislado compatible con Supabase. No crear ni modificar objetos en producción.
7. Comparar catálogos normalizados: columnas, tipos, defaults, nullability, constraints, índices, RLS, políticas, grants, funciones, triggers y bucket policies.
8. Ejecutar pruebas negativas con cuentas sintéticas: aislamiento RLS, Storage privado y RPCs SECURITY DEFINER.
9. Probar restauración de datos sintéticos y archivos de prueba; comprobar conteos, relaciones y hashes.
10. Documentar cómo reconciliar el nuevo historial local con el remoto sin borrar ni reescribir migraciones de producción.

## Criterios de aprobación

- Cero diferencias no explicadas en objetos MSB del catálogo.
- RLS habilitada en todas las tablas públicas expuestas.
- Políticas y grants reproducen el modelo observado, incluidas las tablas de telemetría sin acceso directo de clientes.
- Funciones SECURITY DEFINER conservan propietario, ejecución restringida, validación de identidad y search_path seguro.
- Triggers y funciones dependientes existen y operan.
- Bucket privado, límite y políticas de Storage validados.
- Restauración de prueba completada en entorno aislado con datos sintéticos.
- CI verde y revisión manual del SQL completo.

## Límites de esta entrega

Esta entrega NO es un dump SQL completo ni una migración aplicable. Las consultas capturaron inventario, firmas y hashes, pero no un paquete DDL íntegro con grants, event triggers, políticas de Storage y todos los detalles Supabase. No hubo escrituras en producción, rama de pago, cambios al historial remoto ni exportación de datos de usuarios. La etapa 1 sigue abierta.
