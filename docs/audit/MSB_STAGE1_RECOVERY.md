# MSB — seguimiento de etapa 1: integridad y recuperación

Fecha de corte: 2026-12-03 (seguimiento de cargas de voz) (actualización posterior)

## Alcance y seguridad

- Los cambios de aplicación se realizan directamente en `main`, según autorización del propietario.
- Cloudflare Pages despliega automáticamente los commits de `main` a producción.
- Se permite publicar cambios web; esto no autoriza borrar datos, objetos de Storage, reescribir migraciones ni ejecutar reconstrucciones DDL sobre producción.
- Las consultas de integridad indicadas abajo fueron de solo lectura.

## Correcciones publicadas en producción

- `7ed7e69517a099280f89151fc8c6b2e6aaefd5bf`: valida `client_uid` de una tombstone de archivo antes de intentar eliminar el objeto de `msb-files`.
- `c1006ad040c44484e7629b0d69771e442f87e8a4`: añade regresión estática para el orden de validación.
- `aa93d3c396ef76dffe58ebd8e41c085c333e86f3`: cambia el borrado de grabaciones para retirar primero el objeto de `voice-recordings`; si Storage falla, conserva el registro y permite reintentar. También detiene la operación si cambia la cuenta y usa el `userId` capturado.
- `dbcb040a0cbb741971c5f87b5aede2f48ec4f531`: añade comprobaciones estáticas para el orden de borrado de grabaciones, la identidad de la cuenta y el cambio de contexto.

Cloudflare Pages confirmó compilación y despliegue exitosos de los commits de corrección en `main`, incluido `81787cd9425960e83409725fe7342dfe2907d828`. GitHub Actions, ejecución 394 (`47160095281`) para ese commit, terminó `success`: pasaron los ocho controles del workflow, incluido el de retención de tombstones. Esto confirma controles automatizados y publicación, no una prueba E2E autenticada.

## Comprobaciones de integridad de solo lectura

- Proyecto Supabase: `ACTIVE_HEALTHY`, PostgreSQL 17.12.
- Historial remoto: 13 migraciones.
- 17 tablas públicas con RLS habilitada.
- Siete verificaciones de relaciones entre tablas y propiedad: cero fallos observados en los conjuntos consultados.
- Cinco referencias de `msb_files` y una referencia de `attachments` coincidieron con objetos existentes en Storage.
- Se observó un objeto en `voice-recordings` sin fila coincidente en `public.voice_recordings`; tamaño aproximado 2.6 MB, creado el 2026-11-27. No se eliminó ni se expuso su ruta. La consulta confirmó que existe exactamente un objeto para su propietario, cero filas `voice_recordings` para ese propietario y cero filas que coincidan con la ruta exacta. La revisión ampliada de registros encontró una carga HTTP 200 y, segundos después, múltiples solicitudes de URL firmada y lecturas HTTP 200/206 para el mismo objeto. Esto demuestra que el objeto fue reproducido/descargado tras la carga, pero no explica por qué falta la fila de metadatos. No se observó una eliminación en el intervalo revisado. Se considera potencialmente valioso y queda expresamente excluido de cualquier limpieza automática.

## Corrección adicional publicada: cargas de voz y cambio de cuenta

- `8367d5057b373ebbaa6905e4102fcac4d93c451a`: agrega una cola local de limpieza aislada por usuario para objetos subidos cuyo flujo se interrumpe al cambiar la sesión.
- `78d32d2cf2b71549da0f84966d9726854648b19c`: asegura que una excepción al retirar el objeto también conserve la limpieza pendiente.
- `b9b372fcbea9e21839324925b8d64e612af4915a`: añade pruebas de regresión para grabación, importación, aislamiento por cuenta y verificación de metadatos.
- `72336c317b91b8cd849e6153d12e57ab8ea7d5bd`: integra la prueba nueva al workflow.
- `6223d8c76b0146a3dfccac4abf18dc2e84a1c094`: endurece la validación de rutas rechazando separadores inversos.
- GitHub Actions, ejecución 400 (`47163724394`), terminó `success`: pasaron los doce controles, incluida la prueba de limpieza de cargas de voz.
- Cloudflare Pages confirmó despliegue de producción exitoso para el commit `6223d8c76b0146a3dfccac4abf18dc2e84a1c094`.

La cola se procesa cuando vuelve a cargar la lista de grabaciones la cuenta propietaria. Antes de retirar un objeto comprueba si ya existe una fila de metadatos para esa ruta; si existe, conserva el archivo. Las operaciones permanecen sujetas a la sesión y RLS de esa cuenta. No se modifica ni elimina el objeto histórico detectado durante la auditoría.

## Hallazgos abiertos

### MSB-INT-001 — migraciones originales incompletas en el repositorio

El historial remoto conserva 13 versiones, pero el repositorio contiene solo dos SQL cuyos timestamps no coinciden con las versiones remotas. La comparación del cuerpo de la función viva `msb_admin_dashboard_metrics` tampoco demuestra equivalencia exacta con esos archivos.

Acción: recuperar los SQL originales desde fuentes fiables o mantener una reconstrucción del catálogo como artefacto de referencia. No inventar SQL históricos ni alterar el historial remoto.

### MSB-INT-002 — restauración completa no demostrada

Las pruebas actuales validan el backup/merge del cliente y su escritura local atómica. No demuestran restauración integral de base de datos, políticas, Auth, Storage y archivos en un destino limpio.

Acción: ejecutar una restauración sintética en un entorno Supabase-compatible aislado y comparar el catálogo resultante. No utilizar producción como banco de restauración.

### MSB-INT-003 — sincronización multi-dispositivo E2E pendiente

Falta una prueba autenticada con dos clientes que cubra desconexión, reintentos, conflictos, archivos y tombstones.

### MSB-INT-006 — ventana de carrera durante cargas de voz

Se detectó que los flujos de grabación e importación podían abandonar la operación después de subir el objeto y antes de crear sus metadatos, si cambiaba la cuenta. Se añadió una cola local por usuario para limpiar ese objeto cuando vuelva la sesión propietaria. La limpieza verifica primero que no exista una fila válida y conserva el pendiente si Storage falla. La corrección pasó el workflow automatizado y se publicó en producción. La cobertura no sustituye todavía una prueba E2E con dos cuentas reales.

### MSB-INT-005 — objeto de voz sin metadatos

La consulta encontró un objeto de Storage sin fila coincidente en `voice_recordings`. El flujo anterior borraba primero la fila y después el objeto, lo que podía dejar un objeto residual si fallaba la segunda operación. Se corrigió el orden del flujo de borrado para nuevas operaciones; no se puede afirmar que esa sea la causa histórica del objeto detectado.

Acción: mantener el objeto intacto. La evidencia de reproducción posterior impide clasificarlo como descartable. Investigar si la referencia se conservó en estado local, si la inserción de metadatos falló o si hubo un flujo de reproducción que no dependía de la tabla. La inspección del código detectó una ventana de carrera durante el cambio de cuenta; la cola de limpieza por propietario ya fue implementada y publicada, pero todavía necesita E2E autenticada.

## Bloqueadores para cerrar etapa 1

1. Recuperar o reconstruir de forma verificable la línea base de migraciones.
2. Ejecutar restauración limpia Supabase-compatible y comprobar diff de catálogo, RLS, grants, triggers, Auth y Storage.
3. Probar restauración de datos sintéticos y archivos.
4. Ejecutar E2E de sincronización multi-dispositivo y borrado sin resurrección.
5. Investigar el objeto de voz residual sin eliminarlo preventivamente y validar la nueva cola con una prueba E2E autenticada de cambio entre dos cuentas.

## Verificación automatizada adicional

- Commit `81787cd9425960e83409725fe7342dfe2907d828`: ejecución 394 completada con éxito.
- Ocho controles del workflow pasaron; no se reportaron pasos fallidos.
- El despliegue de Pages para ese commit fue confirmado exitoso.
- La búsqueda exacta del SQL de `20261202155522 msb_telemetry_token_bucket_v2` en el código del repositorio no encontró coincidencias. La reconstrucción histórica sigue sin evidencia suficiente.



## Seguimiento adicional — 2026-12-03

- Se volvió a consultar directamente `supabase_migrations.schema_migrations`: siguen registradas las 13 versiones históricas; no se modificó el historial.
- Se volvió a consultar el catálogo de tablas públicas: 17 de 17 tablas tienen RLS habilitada.
- Se volvió a listar `supabase/migrations` en `main`: siguen presentes solo dos archivos SQL. No se hallaron aquí los 11 scripts restantes ni evidencia para recrearlos con fidelidad.
- Investigación del objeto de voz residual: en el intervalo 2026-11-27 15:35–15:50 UTC se encontró un POST de carga HTTP 200 seguido de varias solicitudes de URL firmada y lecturas HTTP 200/206 al mismo objeto. La consulta de catálogo confirma un objeto para el propietario, cero filas de metadatos de grabación para ese propietario y cero coincidencias de la ruta exacta. Esta evidencia confirma uso posterior del objeto, no la causa de la ausencia de metadatos. No se eliminó el objeto.
- Seguridad de datos: los registros consultados incluyen datos sensibles de sesión; no se copian al informe. No se guardan rutas privadas, identificadores de usuario ni tokens.

## Estado

**Etapa 1: abierta — no aprobada todavía.**

No se ejecutó DDL sobre producción, no se modificó el historial de migraciones y no se borraron datos ni objetos de Storage durante esta auditoría.


## Auditoría real adicional — 2026-12-03 (solo lectura)

Se repitió la consulta de migraciones, el catálogo y los asesores de Supabase directamente contra el proyecto activo. No se ejecutó DDL ni se modificaron datos.

### Integridad referencial y aislamiento observados

- 17 tablas públicas; 17/17 con RLS habilitada.
- Cero constraints no validadas y cero tablas públicas sin clave primaria.
- Cero grants directos de tablas de telemetría a `anon` o `authenticated`; las dos tablas de telemetría conservan RLS sin políticas, coherente con acceso exclusivo del Worker/service role.
- Cero funciones `SECURITY DEFINER` públicas ejecutables por `anon`. Los dos RPC de consumo de IA siguen apareciendo en Advisor porque `authenticated` puede ejecutarlos; el código inspeccionado valida sesión/propietario y el acceso es parte del flujo de consumo. No se revocó a ciegas.
- Cero objetos Storage públicos.
- Cero inconsistencias de propietario en las relaciones consultadas: tareas/materias, horarios/materias, temas/materias, sesiones/temas y adjuntos/tareas.
- Cero archivos registrados en `msb_files` o `attachments` sin objeto Storage.
- Cero grabaciones con metadatos cuyo objeto falte.
- Persiste un único objeto de `voice-recordings` sin metadatos. Se mantiene protegido y no se elimina preventivamente.
- Los constraints de integridad están validados por PostgreSQL (cero constraints no validadas).

### Configuración y asesores

- Health Advisor: sin hallazgos.
- Security Advisor: protección contra contraseñas filtradas desactivada; dos avisos de funciones SECURITY DEFINER ejecutables por usuarios autenticados; dos avisos informativos de RLS sin políticas en tablas de telemetría.
- Performance Advisor: siete índices no usados. No se eliminaron; las estadísticas de uso pueden ser insuficientes para justificar una eliminación.
- Storage: ambos buckets son privados. `msb-files` tiene límite de 25 MiB; `voice-recordings` no tiene límite configurado ni lista MIME permitida. Esto queda como mejora pendiente: el Worker limita el audio enviado a transcripción, pero no demuestra por sí solo un límite equivalente para toda carga directa de grabaciones al bucket. No se modificó la configuración para no bloquear grabaciones legítimas sin validar antes la duración/tamaño real del producto.
- Historial remoto: 13 migraciones. El repositorio principal todavía conserva solo dos archivos SQL y no se ha demostrado equivalencia con las 13 versiones.

### Estado actualizado de etapa 1

Las comprobaciones de integridad referencial y propiedad realizadas sobre los datos existentes no detectaron cruces de propietarios ni referencias rotas en las relaciones consultadas. Esto mejora la evidencia sobre integridad actual, pero no sustituye una restauración limpia.

Siguen siendo bloqueos reales para certificar recuperación: (1) reconciliar las 13 migraciones con archivos reproducibles; (2) disponer de un PostgreSQL 17/Supabase-compatible aislado para restaurar esquema, RLS, grants, funciones, triggers, Auth y Storage; (3) ejecutar restauración sintética de datos y archivos; (4) prueba E2E autenticada de dos dispositivos y cambio entre dos cuentas. El usuario indicó que las pruebas que requieran sus sesiones/dispositivos se harán conjuntamente en una sola ronda; no se debe simular ni marcar como aprobada esa cobertura.

**Etapa 1 continúa abierta.** No se modificó el esquema, los datos, las políticas ni los objetos de producción en esta auditoría.


## Consolidación de artefactos de recuperación en main — 2026-12-03

Se copiaron desde la rama de auditoría a `main` los siguientes artefactos, sin alterar producción:
- `supabase/recovery/production_schema_manifest_2026-12-03.json`
- `supabase/recovery/production_schema_snapshot_2026-12-03.sql`
- `test_msb_schema_manifest.mjs`

El workflow de calidad ahora ejecuta el validador del manifiesto. Este control comprueba coherencia interna del inventario y presencia de componentes del snapshot; **no ejecuta el SQL ni prueba una restauración PostgreSQL**.

### Advertencias de seguridad del snapshot

- El SQL conserva ACL observadas, incluidas concesiones amplias a `anon` en algunas tablas. Aunque RLS estaba habilitada, esto es evidencia histórica y NO una recomendación de seguridad.
- La instantánea no crea/configura buckets, no instala extensiones, no contiene objetos ni datos y no reconstruye los esquemas internos administrados por Supabase.
- Incluye políticas sobre `storage.objects`, que solo deben evaluarse en un entorno Supabase compatible.
- No se debe ejecutar en producción ni tratar como baseline aprobada. Requiere revisión de cada ACL/función y una comparación de catálogo en un entorno limpio.

### Próxima validación sin gasto adicional

Usar el runner gratuito de GitHub Actions para ejecutar el validador estático; después revisar los resultados y reforzar pruebas de esquema. No se creó infraestructura ni se activó ningún plan de pago. La restauración real permanece bloqueada por no disponer de un runtime PostgreSQL 17/Supabase aislado sin coste adicional.

**Estado:** etapa 1 abierta; artefactos consolidados y validador incorporado a CI.


### Evidencia de CI y despliegue tras consolidar — 2026-12-03

- GitHub Actions run #407 (commit `cf63eeea737a67f269fad67b5034de4eeaa5889f`): 13 controles, incluido `test_msb_schema_manifest.mjs`, todos completados correctamente.
- GitHub Actions run #408 (commit `aa689a317935ef2a91a37723d8d440b53fa5c048`): repetición completa; 13 controles aprobados.
- Cloudflare Pages producción: deployment `044f9e32-b5fd-4b17-9266-634f82c3d374`, commit `aa689a317935ef2a91a37723d8d440b53fa5c048`, etapa deploy finalizada con estado `success`.
- No se aplicó el SQL de snapshot a producción. No se creó infraestructura ni se incurrió en costos adicionales.

## Ensayo real de recuperación del artifact cifrado — 2026-12-06 (verificado)

### Evidencia de GitHub Actions
- Artifact de respaldo probado: run 47601920095, artifact 15968255530, nombre msb-encrypted-recovery-47601920095.
- Ensayo de restauración: run 47607288705, conclusión success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607288705
- CI de calidad posterior: run 47607288722, conclusión success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607288722
- El runner descifró el artifact, abrió gzip/tar y validó SHA256SUMS.
- Verificador de Storage: **8 objetos, 5.128.956 bytes**, ambos buckets registrados como privados.
- Nuevo paso Restore private Storage objects into disposable filesystem mirror: copió los 8 objetos a un destino temporal independiente y verificó tamaño y SHA-256 origen/destino byte por byte. Resultado: Disposable Storage filesystem restore: PASS.
- PostgreSQL 17 desechable: restauradas 17 tablas y 204 filas; comprobados 70 constraints, 27 claves foráneas validadas, 21 políticas públicas y RLS en las 17 tablas.
- La prueba sintética de aislamiento entre dos identidades pasó: el usuario B no pudo leer el registro creado por A.
- El job completo terminó success; el contenedor y la red temporales se eliminaron al finalizar.

### Código y pruebas añadidos
- scripts/restore_msb_storage_test.py: restauración de los binarios en un espejo de filesystem temporal; valida buckets privados, rutas seguras, conteos, tamaños y SHA-256 byte por byte.
- test_msb_recovery_helpers.py: casos de restauración correcta y rechazo de path traversal.
- .github/workflows/msb-recovery-restore-test.yml: ejecuta el paso de restauración temporal de Storage antes de la restauración PostgreSQL.
- .github/workflows/msb-production-quality.yml: incluye compilación Python y pruebas unitarias del helper nuevo.
- La suite de calidad completa y el ensayo real de recuperación terminaron correctamente en los runs indicados.

### Alcance demostrado y límites restantes
- **Demostrado:** recuperación del artifact cifrado real, checksum, extracción, recuperación de binarios desde el archive a un destino temporal independiente, restauración del esquema/datos públicos en PostgreSQL 17 y prueba RLS sintética.
- **No demostrado todavía:** re-subida de objetos a un servicio Supabase Storage real de ensayo; restauración integral del proyecto Supabase administrado; usuarios/contraseñas/hashes/identities/MFA/sesiones/proveedores Auth; secretos, OAuth/SMTP, Edge Functions y configuración de plataforma.
- El ensayo usa stubs sintéticos de auth.users(id) para satisfacer referencias públicas; no contiene ni restaura identidades reales.
- No se modificó la base de datos productiva, no se escribieron ni borraron objetos de Storage productivo y no se publicaron rutas privadas.

### Bloqueadores que siguen abiertos
1. Diseñar y ejecutar un ensayo aislado de recuperación de Auth e identidades, con protección de PII y hashes.
2. Validar la re-subida de binarios a un Storage API de ensayo y la correspondencia de metadatos/rutas.
3. Comparar el catálogo restaurado en un destino Supabase-compatible limpio, incluyendo roles, ACL, extensiones, triggers y políticas de Storage.
4. Ejecutar E2E autenticada multi-dispositivo para sincronización, conflictos, cambio de cuenta, archivos y tombstones.
5. Investigar los dos objetos históricos sin referencia sin eliminarlos.

**Puntuación actual de etapa 1: 7.0/10.** Sube desde 6.0 por la recuperación real comprobada del artifact, PostgreSQL y los 8 binarios; no alcanza 9.0 porque Auth integral, Storage API real, destino Supabase-compatible y E2E multi-dispositivo siguen pendientes.

## Ampliación de recuperación Auth — 2026-12-06

### Nuevo backup cifrado
- Backup run: 47607891698, success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607891698
- Artifact: 15970146260, 4.726.864 bytes, retención hasta 2027-03-06.
- El backup ahora añade database/auth-data.sql mediante Supabase CLI 3.5.0 con --schema auth --data-only --use-copy. El archivo queda dentro del tar cifrado AES-256 y dentro de SHA256SUMS; no se publica como artifact independiente.
- Probe de exportación: run 47607531132, success. El flujo de datos se pasó directamente por un contador; se verificaron auth.users=10 y auth.identities=10 sin imprimir filas, correos, hashes ni tokens.

### Ensayo de recuperación con Auth incluido
- Restore run: 47607989765, success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607989765
- El nuevo artifact se descifró y pasó SHA256SUMS.
- Los 8 objetos privados (5.128.956 bytes) se restauraron al espejo temporal y pasaron SHA-256 byte por byte.
- Los datos de auth.users (10) y auth.identities (10) se copiaron a tablas temporales de texto en una segunda base PostgreSQL 17 desechable. Se aplicó una FK de identities.user_id a users.id y la comprobación de conteos/relaciones terminó PASS.
- El esquema público siguió restaurando 17 tablas, 204 filas, 70 constraints, 27 FKs validadas, 21 políticas públicas y RLS en 17/17 tablas. La prueba de aislamiento entre dos usuarios terminó PASS.
- CI de calidad asociado: run 47607989718, success.

### Límite explícito de esta prueba Auth
El dump cifrado ya contiene los datos del schema auth y se verificó la exportación de usuarios e identidades. La restauración automatizada de esta ejecución sólo reconstruye users e identities en tablas de texto desechables; **no** arranca GoTrue ni restaura/verifica el esquema Auth completo, sesiones, refresh tokens, MFA, WebAuthn, OAuth, contraseñas mediante login ni emisión/renovación de JWT. No afirmar que la autenticación completa quedó restaurada.

### Siguiente prueba en curso
Se añadió un segundo job al workflow de recuperación para arrancar un Supabase local desechable, recrear los dos buckets privados y subir/descargar cada objeto mediante Storage API, verificando SHA-256 de ida y vuelta. Run en curso: 47608194700. Su resultado debe revisarse antes de elevar la puntuación.

**Puntuación provisional de etapa 1: 7.5/10.** Mejora por incorporar Auth al backup cifrado y probar la recuperación de users/identities con integridad referencial. Storage API real y Auth/GoTrue completo siguen pendientes.


## Reconciliación de migraciones y verificación ampliada — 2026-12-06

### Migraciones: discrepancia resuelta con evidencia

Se comparó el listado remoto obtenido directamente de Supabase con los nombres/versiones presentes en `supabase/migrations` de `main`.

- Supabase remoto registra **15 versiones**.
- El repositorio contiene **15 archivos SQL**.
- Las 15 versiones y sus nombres coinciden exactamente, en orden:
  - 20261201064109 create_msb_admin_dashboard_metrics
  - 20261201065130 restrict_trigger_function_execution
  - 20261201065946 extend_admin_dashboard_ai_usage_metrics
  - 20261201081936 fix_admin_active_users_counter
  - 20261201084515 allow_session_start_telemetry
  - 20261201084714 optimize_msb_rls_auth_uid_policies
  - 20261201091828 allow_session_start_telemetry_events
  - 20261201092955 admin_recent_incidents_filter
  - 20261201093014 index_uncovered_foreign_keys
  - 20261201164851 admin_ai_usage_unlimited
  - 20261202155220 msb_security_hardening_v1
  - 20261202155452 msb_harden_ai_usage_function_search_path
  - 20261202155522 msb_telemetry_token_bucket_v2
  - 20261204021919 restrict_msb_admins_client_write_access
  - 20261204021953 revoke_anonymous_public_schema_access
- Resultado: **15/15 coincidencias de versión y nombre**. La afirmación histórica de que solo había dos migraciones locales estaba desactualizada y queda reemplazada por esta verificación.
- Esta comparación valida inventario e historial, no demuestra por sí sola que un proyecto vacío pueda reconstruirse desde cero: todavía se debe ejecutar una restauración integral en un destino Supabase-compatible y comparar catálogo, roles, ACL, extensiones, triggers, Auth y Storage.
- No se aplicaron migraciones ni se modificó el historial remoto.

### Inventario del esquema Auth remoto

Consulta de solo lectura a `information_schema.tables` identificó 27 tablas base bajo el esquema `auth`, incluidas users, identities, sessions, refresh_tokens, MFA, OAuth, SAML, SCIM y WebAuthn. La exportación actual se incorpora al backup cifrado como `database/auth-data.sql`; el ensayo ya comprobado restaura users e identities en tablas temporales, pero no valida todavía las 27 tablas en el esquema Auth nativo ni arranca GoTrue con esos datos.

### Estado corregido

- Migraciones: inventario remoto/local reconciliado, **15/15**.
- Storage API: prueba aislada completada correctamente en run 47608803184.
- Auth: exportación cifrada y conteos users/identities verificados; recuperación Auth integral y prueba de servicio GoTrue siguen pendientes.
- E2E multi-dispositivo y análisis de objetos huérfanos siguen pendientes.

No se alteraron producción, los datos de usuarios, el historial de migraciones ni los objetos históricos de Storage.


## Ensayo integral ampliado de recuperación — resultado confirmado 2026-12-06

Ejecución GitHub Actions #9: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47611304531
- Resultado global: **SUCCESS**, 3/3 jobs aprobados.
- `restore-test`: PostgreSQL 17 desechable restauró 17 tablas públicas, 204 filas, 70 constraints, 27 FKs validadas, 21 políticas RLS y RLS en 17/17 tablas; prueba de aislamiento de dos usuarios sintéticos PASS.
- `storage-api-restore-test`: restauración vía API local Supabase; bucket `msb-files` 7 objetos y `voice-recordings` 1 objeto; round-trip upload/download y SHA-256 PASS, total 8 objetos / 5.128.956 bytes. Ambos buckets privados.
- `auth-api-restore-test`: importación de Auth data al Supabase local desechable; conteos restaurados users=10 e identities=10. Endpoint GoTrue settings saludable y `auth.admin.listUsers` devolvió 10 usuarios, coincidiendo con `auth.users`. Log confirmó: “Disposable GoTrue API: healthy; admin listUsers count matches restored auth.users”. No se imprimieron datos de usuarios.
- CI de calidad del mismo commit: run 47611304446, SUCCESS.

### Alcance y límites
Esta prueba demuestra que el dump Auth puede importarse en un stack local desechable y que GoTrue puede enumerar las 10 cuentas restauradas. No demuestra login con credenciales reales, validez de contraseñas, emisión/renovación de JWT, sesiones activas, MFA/OAuth/WebAuthn ni equivalencia total de configuración del proyecto productivo. Tampoco sustituye una restauración de catálogo completo en un proyecto Supabase limpio.

### Estado revisado
- Inventario migraciones remoto/local: 15/15 coincidencias.
- PostgreSQL aislado: PASS.
- Storage filesystem y Storage API round-trip: PASS.
- Auth import + GoTrue listUsers: PASS con 10/10 usuarios y 10/10 identidades en la importación.
- Pendiente para cerrar etapa 1 >=9/10: restauración integral de plataforma/catálogo en destino Supabase-compatible limpio; E2E autenticada de dos cuentas/dispositivos (incluyendo login, sesiones y sincronización); revisar referencias de los dos objetos históricos sin borrarlos; repetir la recuperación con un backup reciente para demostrar reproducibilidad.

**Puntuación de etapa 1: 8.5/10 provisional.** Se eleva desde 8.0 por evidencia de importación Auth en Supabase local y lectura por GoTrue. No se declara 9/10 hasta completar las pruebas E2E y de reconstrucción limpia restantes. No hubo escrituras ni eliminaciones en producción.


## Revisión no destructiva de objetos Storage sin referencia — 2026-12-07

Consulta read-only de `storage.objects` comparada con `public.voice_recordings`, `public.msb_files` y `public.attachments`:

- Se confirman dos objetos sin fila de referencia: un audio MP4 en `voice-recordings` (2,605,757 bytes) y una imagen JPEG en `msb-files` (630,331 bytes), ambos creados el 2026-11-27 con unos 16 minutos de diferencia.
- Ambos tienen campos owner/owner_id presentes, pero ninguno coincide con un ID de usuario actualmente existente en `auth.users`; metadata de usuario vacía. Esto no basta para identificar al propietario histórico ni para inferir que el contenido sea descartable.
- Cero registros huérfanos en sentido inverso: cada fila actual de `msb_files` y `attachments` conserva su objeto de Storage.
- Las consultas de logs para las dos ventanas de creación (15:35–15:59 y 16:00–16:24 UTC) no devolvieron eventos. La causa de los residuos sigue sin determinarse.
- Se preservan ambos objetos sin modificación, descarga ni publicación de rutas. No ejecutar borrado ni limpieza automática.

## Repetición de recuperación desde backup fresco — 2026-12-07

- Backup nuevo run 47761975698: **SUCCESS**. Artifact 16034521886, 4,726,525 bytes, SHA-256 `25418878149ba610ddae7129e553f11bd6d2cada38c97fa01feb4615162909ba`, expiración 2027-03-07.
- Restauración integral actualizada para ese artifact: run 47762155047, **IN_PROGRESS** al corte. Incluye PostgreSQL 17, Storage API, Auth/GoTrue, comparación catálogo Supabase limpio y aislamiento sintético de dos cuentas. No declarar PASS hasta que termine.
- La inspección no modificó producción ni objetos.
