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
