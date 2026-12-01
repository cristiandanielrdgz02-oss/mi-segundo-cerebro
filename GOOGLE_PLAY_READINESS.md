# Registro de preparación para Google Play

Este documento conserva el historial de evaluaciones. Los porcentajes son **estimaciones razonadas**, no métricas automáticas ni certificaciones de publicación.

## 2026-12-01 — auditoría actual

- **Madurez del producto: 72/100.** Sin cambio respecto de la auditoría anterior. La rama de producción `main` permanece en `e3bcce5fc396ac840350d6891338898e69214d78`; su CI está verde. El PR #22 añade comprobación de escritura y reversión para respaldos, y verificación remota de eliminaciones; su CI también está verde, pero todavía no está integrado en producción. Persisten pruebas manuales pendientes entre dispositivos, revisión completa del Worker y endurecimiento de seguridad.
- **Preparación para Google Play: 18/100.** Sin cambio. No se ha verificado un proyecto Android/Capacitor compilable, APK/AAB firmado, identificador definitivo de paquete, claves de firma bajo custodia del propietario, ficha de Play Console, política de privacidad/Data Safety, clasificación de contenido ni pruebas de instalación y permisos en dispositivos físicos.

### Evidencia y cambios de esta auditoría

- Producción: `main` en `e3bcce5fc396ac840350d6891338898e69214d78`; CI run [46663751849](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46663751849) exitoso.
- PR #22: [administración, respaldo y sincronización](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/22), actualizado con verificación de restauración y tombstones; CI run [46699669778](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46699669778) exitoso.
- PR #23: [paquetes ZIP y pruebas](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/23); CI run [46689330622](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46689330622) exitoso.
- PR #24 depende de PR #23 y sigue en borrador. Su descripción afirma que una migración de Supabase fue aplicada manualmente; esta auditoría no verificó ni modificó Supabase. Requiere revisión independiente antes de aceptar ese cambio.
- El PNG PWA de producción tiene dimensiones correctas, pero su ilustración actual no coincide con el original neón aportado en la conversación. Se prepararon PNG de 192x192 y 512x512 derivados del original, pero no se incorporaron al repositorio en esta auditoría; por tanto, la versión de caché continúa en 7.3.7.

### Pendientes antes de publicar

1. Integrar y verificar el arte PWA original; actualizar referencias, pruebas y versión de caché.
2. Integrar los PR de respaldo/sincronización y ejecutar pruebas manuales con dos cuentas y dos dispositivos.
3. Revisar Worker, autenticación/RLS y CSP con un alcance de seguridad formal; proteger `main` para exigir PR y CI.
4. Completar Capacitor/Android, firma y generación reproducible de AAB.
5. Completar política de privacidad, Data Safety, permisos, clasificación, ficha de tienda y pruebas de instalación/actualización/desinstalación.

**Regla de publicación:** no fusionar ni desplegar automáticamente; no publicar en Google Play hasta completar los puntos anteriores y una revisión explícita del propietario.


## 2026-12-01 — auditoría de seguimiento (13:38, Honduras)

- **Madurez del producto: 72/100.** Se conserva la evaluación anterior: `main` sigue en `e3bcce5fc396ac840350d6891338898e69214d78` y su CI [46663751849](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46663751849) continúa verde. Las correcciones de respaldo/eliminaciones del PR #22 y el guardado/sincronización de Biblioteca del PR #25 siguen fuera de producción.
- **Preparación para Google Play: 18/100.** Sin cambio: no se ha verificado un AAB firmado, proyecto Android/Capacitor reproducible, ficha Play Console, Data Safety, política de privacidad ni pruebas en dispositivos físicos.

### Evidencia nueva y corrección sobre los iconos

- **Corrección de la nota anterior sobre PWA:** volví a inspeccionar los PNG reales de `main`. `/icons/icon-192.png` es 192×192 y `/icons/icon-512.png` es 512×512. Ambos son PNG válidos y el arte visible es un cerebro morado sobre un libro; no es el icono genérico de lista/check. El test `test_msb_pwa_icons.mjs` en `main` fija las huellas SHA-256 de ese arte, comprueba las dimensiones, las copias raíz y las referencias de manifiestos/Service Worker. Ese test pasó en el CI de producción y el mismo arte está registrado como aprobado en el PR #19.
- El archivo fuente original no apareció en la búsqueda de archivos de conversación/biblioteca de esta ejecución, por lo que no puedo hacer una comparación píxel a píxel con el adjunto original. Los PNG alternativos generados previamente en el entorno temporal muestran otro diseño (neón con birrete/calendario/libro y letras MSB); **no coinciden con el arte aprobado que está en producción y no deben sustituirlo**. No cambié iconos, manifiestos ni caché: producción sigue en 7.3.7 / `msb-shell-v7-3-7`.
- PR #25: [Fix original library cloud sync confirmation](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/25), head `01695f8e6d9e0f511772591f275cc8d942d87b96`, CI [46723279116](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46723279116) aprobado. Sus pruebas cubren espera de sincronización ocupada, cambio de cuenta, timeout, fallo de sincronización, metadatos locales ausentes e IDs sin ruta remota. Dos ejecuciones anteriores fallaron por una aserción estática desactualizada; la ejecución más reciente pasó todos los pasos.
- PR #24: CI [46725336988](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46725336988) aprobado. Sigue en borrador y su base es la rama de PR #23, no `main`. Su descripción afirma que se aplicó una migración de cuota en Supabase, pero el diff visible del PR solo incluye `index.html`, pruebas estáticas y workflow; esta auditoría no verificó ni modificó Supabase. La exención server-side debe comprobarse de forma independiente antes de integrar.
- En los commits de `main`, PR #25 y PR #24, el check externo **Workers Builds: mi-segundo-cerebro** continúa fallando; **Cloudflare Pages** pasa y **Supabase Preview** aparece omitido. No se diagnosticó ni modificó el Worker.
- La rama `main` informa `protected: false`; conviene exigir PR y CI mediante reglas de protección. No se cambió la configuración del repositorio.

### Pendientes que siguen bloqueando la publicación

1. Revisar e integrar de forma ordenada PR #22, #23 y #25; no mezclar ramas apiladas sin confirmar sus bases y diffs.
2. Ejecutar pruebas ZIP adversariales y validación manual autenticada en dos cuentas/dispositivos.
3. Verificar la migración y el control de cuota administrativa del PR #24 sin asumir que la etiqueta de UI constituye autorización del servidor.
4. Diagnosticar el check de Workers Builds por separado, sin modificar el Worker durante esta auditoría.
5. Completar Capacitor/Android, AAB firmado, política de privacidad, Data Safety, ficha de tienda y pruebas físicas.

**Cambios de esta ejecución:** solo se amplió este registro acumulado en la rama del PR #22. No se modificó código de producción, Worker, secretos, credenciales ni Supabase; no se fusionó ni desplegó nada.


## 2026-12-01 — auditoría de persistencia de órdenes de borrado (14:12, Honduras)

- **Madurez del producto: 76/100.** Aumenta 4 puntos frente a 72/100 porque PR #22 ya está integrado en main y el CI de producción confirma las salvaguardas de restauración atómica, verificación remota de borrados y retención de tombstones académicas. El nuevo hallazgo de persistencia local de tombstones permanece en PR #28, sin integrar. Aún faltan pruebas físicas en Android y entre dispositivos, revisión de Worker/CSP y pruebas ZIP adversariales.
- **Preparación para Google Play: 18/100.** Sin cambio: no se ha demostrado un AAB Android firmado/reproducible, pruebas nativas, ficha Play Console, Data Safety ni política de privacidad.
- **Hallazgo nuevo:** las colas de eliminación usaban `writeForUser()`, que absorbe excepciones de `localStorage`. Los flujos de tareas, horarios, exámenes y Biblioteca podían quitar el registro local aunque la tombstone no se hubiera guardado.
- **Corrección propuesta en PR separado:** verificar la persistencia de todas las tombstones antes de quitar datos locales o eliminar el original de Biblioteca; abortar la acción si la cuenta cambia o el almacenamiento falla. Se añade prueba de cuota agotada, deduplicación y orden de operaciones.
- **Producción:** `main` en `b1ea4a647875382df79d380a76824801e43cf49e`; CI [46734983552](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46734983552) exitoso.
- **Pendientes:** ejecutar el nuevo CI, validar borrado en dos dispositivos, completar Android/Capacitor y revisar CSP/Worker por separado.

**Regla de seguridad:** no fusionar ni desplegar automáticamente. No se modifican Worker, secretos, credenciales, políticas, tablas ni datos de Supabase.
