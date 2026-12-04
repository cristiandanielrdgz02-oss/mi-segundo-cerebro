# MSB — Runbook de integridad y recuperación

Fecha de revisión: 2026-12-04  
Proyecto Supabase: Mi Segundo Cerebro  
Región: us-west-2 · PostgreSQL 17.12 · Plan de organización: Free

## Estado comprobado

- Las 17 tablas públicas tienen RLS habilitado.
- El catálogo en vivo coincide con el manifiesto: 118 columnas, 70 restricciones, 50 índices, 21 políticas, 7 funciones MSB, 3 triggers públicos y 7 políticas de Storage sobre objetos.
- Las 27 claves foráneas están validadas; no hay índices públicos inválidos o no listos.
- No se encontraron registros relacionales huérfanos ni relaciones académicas cruzadas entre propietarios en las verificaciones ejecutadas.
- Las 15 migraciones remotas coinciden exactamente por versión y nombre con los 15 archivos SQL versionados en `supabase/migrations/`.
- La prueba de restauración aislada en PostgreSQL 17 pasó en CI (ejecuciones 47401466434 y 47401577756). Usa interfaces Auth/Storage simuladas y dos usuarios sintéticos; no equivale a restaurar el proyecto completo de Supabase.
- Los buckets `msb-files` y `voice-recordings` son privados. Se encontró un objeto sin referencia en los metadatos de Biblioteca/adjuntos y otro sin referencia en grabaciones. Ambos se conservaron; no se borró ningún objeto.
- La exportación JSON de MSB protege datos por cuenta y se restaura con escritura verificable/atómica, pero no incluye los binarios originales de Biblioteca.
- El proyecto está en el plan Free. Según la documentación de Supabase, los respaldos automáticos diarios se ofrecen en Pro, Team y Enterprise; para Free se recomienda exportar periódicamente con Supabase CLI y mantener copias fuera de Supabase.
- Precaución adicional: la referencia actual del CLI v3 indica que `supabase db dump` excluye por defecto los esquemas administrados `auth` y `storage`, mientras que la guía de migración de Supabase afirma que `auth.users` queda incluido. La documentación no es consistente; hasta probar el comando y la restauración real, no se debe dar por respaldada la identidad de las cuentas.
- Cloudflare R2 no está habilitado en la cuenta conectada (la consulta de buckets devolvió que debe habilitarse desde el Dashboard). No se creó ningún bucket ni recurso de pago.
- Los respaldos de base de datos de Supabase no incluyen los objetos binarios de Storage API. Estos requieren un respaldo separado.

## Capas de recuperación

### 1. Datos de la aplicación

Usar la exportación de respaldo JSON por cuenta desde MSB. El archivo incluye los datos académicos y metadatos compatibles, pero no contiene los binarios originales. La restauración debe ejecutarse con la misma cuenta propietaria y combinar sin sobrescribir registros existentes.

No desinstalar ni borrar el dispositivo original si MSB indica que hay archivos originales que todavía no tienen copia privada verificada en la nube.

### 2. Base de datos Supabase

En el plan Free no se debe asumir que existe un respaldo diario automático. Generar una exportación lógica con Supabase CLI y mantenerla fuera del proyecto. La documentación oficial recomienda `supabase db dump` para proyectos Free:

- https://supabase.com/docs/guides/platform/backups
- https://supabase.com/docs/reference/cli/supabase-db-dump

No guardar contraseñas, cadenas de conexión ni claves de servicio en el repositorio. Cualquier automatización debe usar secretos protegidos, cifrado antes de almacenar el archivo y retención fuera del entorno de producción.

### 3. Archivos originales de Storage

El contenido de `storage.objects` es metadato; el binario real no viaja dentro del dump de base de datos. Debe existir una exportación separada de los buckets privados `msb-files` y `voice-recordings`, preservando rutas, tipo MIME y metadatos necesarios. Nunca publicar objetos ni usar una clave service-role desde el navegador.

La automatización de este respaldo queda pendiente hasta definir un destino externo cifrado y las credenciales de acceso. No se debe crear un destino de pago ni añadir secretos sin una decisión explícita.

### 4. Restauración de ensayo

1. Preparar un proyecto/entorno aislado compatible con PostgreSQL 17.
2. Restaurar primero la base de datos y luego los objetos de Storage desde sus copias correspondientes.
3. Comparar catálogo, RLS, políticas, triggers, funciones, extensiones y conteos de filas.
4. Verificar que cada registro de Biblioteca tenga un objeto descargable y que no se mezclen propietarios.
5. Ejecutar las pruebas de aislamiento y flujos de recuperación.
6. Solo después de aprobar la prueba, documentar el procedimiento de recuperación de producción.

No ejecutar una restauración destructiva sobre producción como prueba.

## Hallazgos pendientes

1. **Respaldo automático fuera de Supabase:** no está configurado ni probado. Falta un destino externo cifrado y un secreto de conexión protegido.
2. **Respaldo de Storage:** no hay evidencia de una copia independiente de los binarios de ambos buckets.
3. **Objetos sin referencia:** uno en `msb-files` y uno en `voice-recordings`; investigar su origen y propietario antes de cualquier limpieza.
4. **Ensayo de restauración integral:** la prueba CI es un smoke test PostgreSQL 17 con shims; falta un ensayo completo en un proyecto Supabase aislado y una comparación del catálogo en limpio.
5. **Identidad/Auth:** validar explícitamente cómo exportar y restaurar `auth.users` y los identificadores asociados; no asumir que el dump estándar del CLI v3 lo contiene.
5. **Manifiesto DDL:** sigue marcado como revisión requerida; no recrea por sí solo los valores de producción, secretos, objetos binarios ni toda la configuración administrada por Supabase.

## Regla de seguridad

No eliminar objetos huérfanos, no purgar colas, no reemplazar respaldos y no ejecutar restauraciones en producción hasta disponer de una copia verificada y de un procedimiento de reversión. Las consultas de esta auditoría fueron de solo lectura; no se modificaron filas, políticas, migraciones ni objetos de Storage.
