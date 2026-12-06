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
- Alcance verificado del CLI: `supabase db dump` excluye los esquemas administrados `auth` y `storage`; el flujo automatizado exporta roles personalizados, esquema y datos de `public`. Por tanto, no respalda las cuentas de Auth ni la configuración/metadatos internos de Storage. La restauración de identidades sigue siendo una brecha explícita.
- Se eligió GitHub Actions en lugar de habilitar R2 o crear un servicio de pago. El repositorio es privado. GitHub Free incluye 500 MB de almacenamiento de artifacts compartidos con Packages; el respaldo queda limitado a un archivo cifrado de 30 MB por ejecución, semanal, con 90 días de retención (máximo teórico de ~390 MB para 13 copias, sin contar otros artifacts/packages). Si supera el límite, el workflow falla de forma segura; no se trunca el respaldo.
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

Se creó `.github/workflows/msb-encrypted-recovery-backup.yml` para descargar y preservar ambos buckets privados con `@supabase/supabase-js`, guardar manifiesto y metadatos, calcular SHA-256, cifrar con GPG AES-256 y publicar solo el archivo cifrado como artifact privado de GitHub durante 90 días. Se ejecuta semanalmente (domingo 08:17 UTC) y manualmente. El script nunca elimina ni modifica objetos. La automatización requiere que se configuren los secretos indicados abajo antes de poder completar la primera ejecución.

### 4. Restauración de ensayo

1. Preparar un proyecto/entorno aislado compatible con PostgreSQL 17.
2. Restaurar primero la base de datos y luego los objetos de Storage desde sus copias correspondientes.
3. Comparar catálogo, RLS, políticas, triggers, funciones, extensiones y conteos de filas.
4. Verificar que cada registro de Biblioteca tenga un objeto descargable y que no se mezclen propietarios.
5. Ejecutar las pruebas de aislamiento y flujos de recuperación.
6. Solo después de aprobar la prueba, documentar el procedimiento de recuperación de producción.

No ejecutar una restauración destructiva sobre producción como prueba.

## Activación de los respaldos automatizados

En GitHub, abre Settings → Secrets and variables → Actions → New repository secret y configura estos cuatro secretos. No los pegues en el chat ni en el repositorio:

- `MSB_BACKUP_DB_URL`: cadena de conexión PostgreSQL del proyecto, preferiblemente el Session Pooler (no Transaction Pooler), con la contraseña URL-encoded.
- `MSB_BACKUP_SUPABASE_URL`: URL HTTPS del proyecto `https://wgkduvgciqzbvsvwxbvo.supabase.co`.
- `MSB_BACKUP_SERVICE_ROLE_KEY`: clave service-role/secret del proyecto; solo se utiliza dentro del runner para leer Storage. Nunca se incorpora al archivo de respaldo ni al navegador.
- `MSB_BACKUP_PASSPHRASE`: frase aleatoria fuerte de al menos 24 caracteres. Guardar una copia fuera de GitHub en un gestor de contraseñas; sin ella no se puede descifrar el respaldo.

Después, abre Actions → MSB encrypted recovery backup → Run workflow. La primera ejecución debe terminar en verde y generar `msb-encrypted-recovery-<run_id>`. Descarga el artifact y verifica que se pueda descifrar y que `SHA256SUMS` pase antes de considerar el respaldo operativo.

**Límites:** el dump CLI cubre roles personalizados, esquema y datos públicos; excluye `auth` y `storage`. Los objetos binarios de los dos buckets sí se copian, pero no se restauran automáticamente. No hay respaldo de usuarios/credenciales de Auth, configuración de proveedores OAuth/SMTP, secrets ni funciones edge. El artifact de GitHub es una retención temporal de 90 días, no un archivo histórico permanente. GitHub Free permite 500 MB compartidos entre Actions artifacts y Packages; el workflow falla si el archivo cifrado supera 30 MB para evitar consumir toda la cuota.

## Hallazgos pendientes

1. **Activación del respaldo:** el workflow y el script están versionados, pero la primera ejecución está bloqueada hasta configurar los cuatro secretos de GitHub y verificar el artifact cifrado.
2. **Restauración de Storage:** se ha implementado la exportación cifrada, pero falta ejecutar y verificar la primera copia y ensayar la restauración de los objetos en un entorno aislado.
3. **Objetos sin referencia:** uno en `msb-files` y uno en `voice-recordings`; investigar su origen y propietario antes de cualquier limpieza.
4. **Ensayo de restauración integral:** la prueba CI es un smoke test PostgreSQL 17 con shims; falta un ensayo completo en un proyecto Supabase aislado y una comparación del catálogo en limpio.
5. **Identidad/Auth:** exportar y ensayar la restauración de `auth.users` e identificadores asociados sin asumir que el CLI los incluye.
6. **Manifiesto DDL:** sigue marcado como revisión requerida; no recrea por sí solo los valores de producción, secretos, objetos binarios ni toda la configuración administrada por Supabase.

## Regla de seguridad

No eliminar objetos huérfanos, no purgar colas, no reemplazar respaldos y no ejecutar restauraciones en producción hasta disponer de una copia verificada y de un procedimiento de reversión. Las consultas de esta auditoría fueron de solo lectura; no se modificaron filas, políticas, migraciones ni objetos de Storage.

## Investigación de recuperación de Auth — 2026-12-05

Se revisó la documentación oficial actual de Supabase. La brecha de Auth tiene una ruta técnica que merece ensayo, pero todavía no se debe declarar resuelta:

- Supabase documenta que es posible migrar el esquema `auth`, incluidos usuarios y hashes de contraseñas, mediante un respaldo completo `.backup` o exportación/importación SQL con `pg_dump` y `psql`. No ofrece un script único para exportar únicamente Auth. Referencia: https://supabase.com/kb/troubleshooting/migrating-auth-users-between-supabase-projects
- La guía oficial también explica que se pueden consultar `auth.users` y `auth.identities` desde SQL Editor para exportar información de usuarios; esto no sustituye una prueba de restauración de hashes, identidades y relaciones. Referencia: https://supabase.com/docs/guides/auth/managing-user-data
- En una restauración a otro proyecto, los tokens/sesiones existentes pueden dejar de ser válidos si cambia la clave de firma; el procedimiento debe asumir que los usuarios tendrán que autenticarse de nuevo salvo que se configure de forma compatible. Las claves asimétricas privadas no se pueden exportar/reutilizar como si fueran un archivo normal. Referencia: https://supabase.com/kb/troubleshooting/migrating-auth-users-between-supabase-projects
- La clonación de proyecto de Supabase aparece documentada como beta y copia datos de Auth, pero exige reconfigurar manualmente elementos como Storage y otros ajustes. No se adoptará como mecanismo de respaldo sin revisar disponibilidad, costos y limitaciones para este proyecto Free. Referencia: https://supabase.com/docs/guides/platform/clone-project

### Plan seguro para cerrar esta brecha

1. No añadir todavía `auth` al workflow actual a ciegas: `auth` es un esquema administrado y puede contener dependencias/objetos internos que no deben recrearse sobre producción mediante un dump parcial.
2. Preparar un ensayo independiente en una base/proyecto aislado: comprobar qué permite exportar el Session Pooler con `pg_dump` para `auth.users`, `auth.identities` y las dependencias requeridas; no registrar datos personales ni hashes en logs.
3. Restaurar en un proyecto aislado compatible, verificar usuarios, identidades, IDs UUID, hashes, relaciones con las tablas públicas, restricciones, triggers y capacidad de iniciar sesión con credenciales de prueba.
4. Documentar qué no se preserva: sesiones/tokens posiblemente inválidos, claves de firma, proveedores OAuth, SMTP, URLs/callbacks, secretos, plantillas y configuración de Auth.
5. Solo después de un ensayo correcto, decidir si se incorpora un archivo Auth cifrado al workflow o si se adopta otro procedimiento oficial compatible.

**Estado:** investigación documental completada; exportación/restauración real de Auth aún no ejecutada. No se han consultado ni exportado datos personales de usuarios, no se han tocado credenciales y no se ha modificado producción.
### Conexión PostgreSQL de GitHub Actions — ajuste operativo

Para el runner IPv4 de GitHub Actions, usar la cadena **Shared Pooler / Session pooler**, obtenida desde Connect en el Dashboard. Debe ser el URI completo generado por Supabase, con host `*.pooler.supabase.com`, puerto `5432`, base `postgres` y usuario `postgres.<PROJECT_REF>`. Sustituir únicamente `[YOUR-DATABASE-PASSWORD]` por la contraseña PostgreSQL y codificar los caracteres reservados conforme a RFC 3986. No construir manualmente host, usuario ni puerto. No usar conexión directa (`db.<project-ref>.supabase.co`) ni copiar solamente parámetros separados.

El puerto `5432` de Shared Pooler corresponde al modo sesión y admite IPv4; el puerto `6543` corresponde al modo transacción. Para este workflow de dump se utiliza Session pooler. La URI nunca debe mostrarse en logs ni enviarse por chat.

El workflow usa `supabase db dump --remote=<postgresql-url>` en lugar de `--db-url`, porque la CLI v3 marca `--db-url` como obsoleto y lo elimina en v4. El valor completo se mantiene en el secreto `MSB_BACKUP_DB_URL`.

### Diagnóstico de intentos iniciales

- La primera ejecución falló en `Validate required secrets` porque `MSB_BACKUP_PASSPHRASE` no alcanzaba 24 caracteres o contenía un salto de línea. Se corrigió al guardar una frase de cifrado más larga; no incluir su valor en el registro.
- Un intento posterior utilizó conexión directa IPv6 y falló por `Network is unreachable` desde el runner.
- Otro intento alcanzó el Shared Pooler por puerto `6543`, pero autenticó como usuario `postgres` sin el sufijo de proyecto y recibió rechazo de contraseña. El URI correcto de Shared Pooler debe contener `postgres.<PROJECT_REF>`.
- Un intento adicional devolvió `failed to parse connection string`; revisar que el secreto contenga el URI completo de Supabase en una sola línea, no los parámetros separados ni un texto parcialmente copiado.
- Estos intentos no produjeron un artifact de respaldo. No considerar operativo hasta que la ejecución complete exportación de roles/esquema/datos, Storage, checksums, cifrado y carga del artifact.

Referencias oficiales para el formato y modos de conexión: https://supabase.com/docs/guides/database/connecting-to-postgres y https://supabase.com/kb/troubleshooting/tenant-or-user-not-found.
## Prueba de restauración del artefacto cifrado — implementación — 2026-12-06

### Artefacto disponible
- Ejecución de respaldo #3: run ID `47601920095`; artifact ID `15968255530`; nombre `msb-encrypted-recovery-47601920095`; tamaño 4,720,831 bytes; SHA-256 del ZIP registrado por GitHub: `b51180d8cff0cfdf58033d9ade1fa6abcec975a917af1f2682b6ce78387209a4`; expiración reportada por GitHub: 2027-03-06.
- El ZIP externo contiene `msb-recovery.tar.gz.gpg`. El artefacto fue descargado e inspeccionado a nivel ZIP; el contenido GPG todavía debe descifrarse y restaurarse en la nueva prueba.
- Importante: la ejecución #3 se generó con una versión anterior del workflow, que no ejecutaba una auto-verificación de descifrado antes de subir el artifact. No afirmar que #3 ya pasó SHA-256 o restauración; la nueva workflow hará esas pruebas sobre el artifact real.

### Nueva prueba aislada
- Creado `.github/workflows/msb-recovery-restore-test.yml`, disparo manual, con Postgres 17 desechable como service. Valor por defecto de `artifact_run_id`: `47601920095`.
- La workflow descarga el artifact del run elegido, descifra con el secreto `MSB_BACKUP_PASSPHRASE` dentro de GitHub Actions, comprueba gzip/tar y `SHA256SUMS`, valida archivos de Storage contra `storage/storage-manifest.json` (rutas seguras, archivos presentes, tamaños, conteos y buckets privados), y restaura roles/esquema/datos públicos en una instancia temporal.
- El ensayo crea únicamente stubs de `auth.users(id)` a partir de UUID presentes en los datos públicos, para satisfacer las claves foráneas. No exporta ni restaura contraseñas, emails, identities, MFA, sesiones ni configuración de proveedores Auth.
- Verificaciones previstas: 17 tablas públicas, 70 restricciones, 27 claves foráneas validadas, 21 políticas públicas, RLS en las 17 tablas y una prueba RLS con dos usuarios sintéticos para demostrar que B no ve datos insertados por A.
- Los binarios de los buckets se verifican por existencia e integridad en el runner temporal. No se re-suben a un Storage de ensayo; tampoco se crea un proyecto Supabase nuevo ni un recurso de pago.
- La prueba es deliberadamente no destructiva: no se conecta a la base productiva para restaurar, no escribe ni elimina objetos del Storage productivo.

### Helpers y controles
- `scripts/verify_msb_storage_manifest.py`: valida la configuración privada, los dos buckets esperados, rutas sin traversal, correspondencia exacta de archivos, tamaños y bytes totales.
- `scripts/prepare_msb_restore_test.py`: extrae únicamente UUID de columnas `user_id` y `profiles.id` de bloques COPY para crear IDs Auth ficticios en el PostgreSQL temporal; no extrae PII ni credenciales.
- `test_msb_recovery_helpers.py` cubre las rutas correctas de manifiesto, rechazo de buckets públicos y extracción de IDs. CI incluye sintaxis Python y pruebas de helpers.
- Corregido el checksum: los artefactos anteriores escribían rutas `msb-recovery/...`; la nueva verificación se ejecuta desde el directorio padre. Las copias futuras ahora generan `SHA256SUMS` relativo a la raíz del backup y verifican el archivo `storage-manifest.json` correcto.
- Puntuación de etapa 1 permanece en 6.0/10 hasta que la prueba manual de restauración aislada finalice correctamente y se cierre la brecha de recuperación de Auth/configuración.

### Cómo ejecutar la prueba
1. En GitHub abre Actions → `MSB encrypted recovery restore test` (no el workflow de backup).
2. Pulsa `Run workflow`; conserva `artifact_run_id` como `47601920095` para probar la copia #3.
3. Confirma `Run workflow`. La prueba no requiere modificar secretos ni escribir la frase en la pantalla; el runner lee `MSB_BACKUP_PASSPHRASE` como secreto.
4. Revisa que cada paso termine en verde, sobre todo `Decrypt the selected backup`, `Verify checksums and private Storage files`, `Restore public schema and data into disposable PostgreSQL 17` y `Verify restored schema, data and account isolation`.
5. Si falla, abrir el primer paso rojo y revisar el mensaje sin publicar registros que puedan contener información privada.

**Límite de alcance:** incluso si esta prueba pasa, acredita recuperación del dump de roles/esquema/datos públicos y la integridad de los archivos de Storage, no una restauración completa de Auth ni una recuperación de un proyecto Supabase íntegro. La estrategia Auth sigue pendiente.
### Ajustes finales del verificador — 2026-12-06

- El checksum del artefacto #3 usa rutas con prefijo `msb-recovery/`; los backups futuros usan rutas `./...` relativas al root interno. `msb-recovery-restore-test.yml` detecta ambos formatos y valida desde la raíz adecuada.
- Antes de cifrar futuras copias, `msb-encrypted-recovery-backup.yml` ejecuta `verify_msb_storage_manifest.py`; además crea checksum relativo al backup y verifica descifrado, tar, checksums y nombre real `storage-manifest.json` antes de subir.
- Los helpers verifican que no haya rutas vacías, absolutas o de traversal, archivos faltantes, archivos no incluidos, conteos/tamaños discrepantes o bucket marcado público.
- La suite CI `MSB production quality` run 496 terminó en success después de incorporar el test de helpers y el test de contrato del workflow de restauración. Las comprobaciones posteriores al ajuste final siguen ejecutándose en runs 497/498 al momento de registrar esta nota.
- La workflow manual `MSB encrypted recovery restore test` está activa en GitHub. Aún no se ha iniciado contra el artifact #3; el paso pendiente es dispararla manualmente con el `artifact_run_id` predeterminado `47601920095`.
## Resultado del primer ensayo real del artifact cifrado — 2026-12-06

- Respaldo probado: GitHub Actions run 47601920095, artifact 15968255530.
- Ensayo: GitHub Actions run 47607288705, success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607288705
- Se descifró el archivo, se abrió el tar/gzip y se validó SHA256SUMS.
- Los dos buckets privados contienen 8 objetos y 5.128.956 bytes en el artifact. El manifiesto, la presencia de cada archivo, los tamaños y el total de bytes coinciden.
- Los 8 objetos se copiaron a un espejo de filesystem desechable separado del contenido extraído y se verificaron byte por byte con SHA-256. La prueba terminó PASS.
- La base pública se restauró en PostgreSQL 17 desechable: 17 tablas, 204 filas, 70 constraints, 27 FKs validadas, 21 políticas públicas y RLS habilitado en las 17 tablas.
- La prueba sintética de aislamiento entre dos usuarios terminó PASS.
- El workflow eliminó el contenedor y la red temporales al finalizar. No se conectó para restaurar ni escribió o eliminó datos/objetos de producción.

### Qué queda demostrado y qué no
El ensayo demuestra que el artifact cifrado real es descifrable y que sus datos públicos y binarios se pueden recuperar a un entorno temporal. La copia de Storage se verificó como espejo de filesystem, no como carga a un Storage API real. Los stubs Auth son UUID sintéticos; no se exportaron ni restauraron usuarios, hashes, identidades, MFA, sesiones o proveedores.

Siguen pendientes:
1. Probar la carga/restauración de objetos y metadatos en un servicio Supabase Storage aislado.
2. Ensayar Auth/identidades de forma aislada y segura.
3. Comparar el catálogo completo contra un destino Supabase-compatible limpio, incluidos roles, ACL, extensiones, triggers y políticas administradas.
4. Ejecutar E2E autenticada multi-dispositivo para sincronización y borrado sin resurrección.
5. Investigar los dos objetos históricos sin referencia; no eliminarlos.

La ejecución verde no autoriza una restauración sobre producción ni convierte el artifact temporal de GitHub (retención de 90 días) en archivo permanente. Mantener una copia externa segura de la frase de cifrado y renovar el backup antes de su vencimiento.

## Auth incluido en el backup cifrado — 2026-12-06

El workflow de backup ahora exporta también el schema auth en database/auth-data.sql con Supabase CLI 3.5.0 (--schema auth --data-only --use-copy). Se cifra dentro del mismo archivo GPG AES-256 y se incluye en SHA256SUMS. Nunca subir ese SQL por separado ni imprimir su contenido: incluye información sensible de autenticación.

- Backup nuevo: run 47607891698, artifact 15970146260, 4.726.864 bytes, vence 2027-03-06.
- Probe de exportación: run 47607531132, success; verificó 10 usuarios y 10 identidades sin mostrar valores.
- Restauración del nuevo artifact: run 47607989765, success.
- Prueba Auth aislada: restauró 10 users y 10 identities en tablas temporales de texto en PostgreSQL 17 y validó la FK identities.user_id -> users.id. No inicia GoTrue ni demuestra login, sesiones, MFA, WebAuthn, OAuth o JWT.
- Storage filesystem mirror: 8 objetos / 5.128.956 bytes, ambos buckets privados, comparación SHA-256 byte por byte.
- PostgreSQL público: 17 tablas, 204 filas, 70 constraints, 27 FKs validadas, 21 políticas públicas y RLS 17/17; aislamiento RLS sintético PASS.
- CI de calidad: run 47607989718, success.

### Próximo paso: Storage API real en entorno local
El workflow ahora incluye un job separado que inicia un stack Supabase local desechable, recrea los buckets privados y hace upload/download de cada objeto con supabase-js, verificando SHA-256. Ejecución 47608194700: pendiente de resultado. Este paso no escribe en Storage productivo.

Hasta que ese job pase, la recuperación de Storage está probada a nivel de filesystem, no a nivel de API. Hasta que se restaure el schema Auth completo en un stack Supabase compatible y se compruebe el servicio GoTrue, no declarar Auth completamente recuperable.
