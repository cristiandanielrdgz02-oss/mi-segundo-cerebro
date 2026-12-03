# MSB — seguimiento de etapa 1: integridad y recuperación

Fecha de corte: 2026-12-03 (actualización posterior)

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
- Se observó un objeto en `voice-recordings` sin fila coincidente en `public.voice_recordings`; tamaño aproximado 2.6 MB, creado el 2026-11-27. No se eliminó ni se expuso su ruta. La causa no está demostrada. Los registros de Storage del minuto de creación muestran una carga `storage.object.upload` con HTTP 200; no se observó una operación de eliminación en ese intervalo. Los registros disponibles no permiten vincular de forma concluyente esa carga con el objeto ni demostrar qué ocurrió con la inserción de metadatos.

## Hallazgos abiertos

### MSB-INT-001 — migraciones originales incompletas en el repositorio

El historial remoto conserva 13 versiones, pero el repositorio contiene solo dos SQL cuyos timestamps no coinciden con las versiones remotas. La comparación del cuerpo de la función viva `msb_admin_dashboard_metrics` tampoco demuestra equivalencia exacta con esos archivos.

Acción: recuperar los SQL originales desde fuentes fiables o mantener una reconstrucción del catálogo como artefacto de referencia. No inventar SQL históricos ni alterar el historial remoto.

### MSB-INT-002 — restauración completa no demostrada

Las pruebas actuales validan el backup/merge del cliente y su escritura local atómica. No demuestran restauración integral de base de datos, políticas, Auth, Storage y archivos en un destino limpio.

Acción: ejecutar una restauración sintética en un entorno Supabase-compatible aislado y comparar el catálogo resultante. No utilizar producción como banco de restauración.

### MSB-INT-003 — sincronización multi-dispositivo E2E pendiente

Falta una prueba autenticada con dos clientes que cubra desconexión, reintentos, conflictos, archivos y tombstones.

### MSB-INT-005 — objeto de voz sin metadatos

La consulta encontró un objeto de Storage sin fila coincidente en `voice_recordings`. El flujo anterior borraba primero la fila y después el objeto, lo que podía dejar un objeto residual si fallaba la segunda operación. Se corrigió el orden del flujo de borrado para nuevas operaciones; no se puede afirmar que esa sea la causa histórica del objeto detectado.

Acción: mantener el objeto intacto hasta rastrear referencias y registros. Definir limpieza solo después de demostrar que no existe una referencia válida. La inspección del código también detectó una ventana de carrera: los dos flujos de carga de audio pueden salir después de una carga exitosa si cambia la cuenta antes de insertar los metadatos. Esto podría dejar objetos residuales; todavía no se modificó el flujo porque la limpieza bajo una sesión ya cambiada debe diseñarse sin cruzar cuentas ni debilitar RLS.

## Bloqueadores para cerrar etapa 1

1. Recuperar o reconstruir de forma verificable la línea base de migraciones.
2. Ejecutar restauración limpia Supabase-compatible y comprobar diff de catálogo, RLS, grants, triggers, Auth y Storage.
3. Probar restauración de datos sintéticos y archivos.
4. Ejecutar E2E de sincronización multi-dispositivo y borrado sin resurrección.
5. Investigar el objeto de voz residual sin eliminarlo preventivamente y cerrar la carrera de cambio de cuenta durante las cargas.

## Verificación automatizada adicional

- Commit `81787cd9425960e83409725fe7342dfe2907d828`: ejecución 394 completada con éxito.
- Ocho controles del workflow pasaron; no se reportaron pasos fallidos.
- El despliegue de Pages para ese commit fue confirmado exitoso.
- La búsqueda exacta del SQL de `20261202155522 msb_telemetry_token_bucket_v2` en el código del repositorio no encontró coincidencias. La reconstrucción histórica sigue sin evidencia suficiente.

## Estado

**Etapa 1: abierta — no aprobada todavía.**

No se ejecutó DDL sobre producción, no se modificó el historial de migraciones y no se borraron datos ni objetos de Storage durante esta auditoría.
