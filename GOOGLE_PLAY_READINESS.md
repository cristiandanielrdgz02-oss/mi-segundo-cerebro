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

## 2026-12-01 — auditoría de seguimiento (15:26, Honduras)

- **Madurez del producto: 76/100.** Se conserva la evaluación de la auditoría anterior: producción sigue en `b1ea4a647875382df79d380a76824801e43cf49e`, sin nuevos commits en `main` desde esa revisión. El CI de producción [46734983552](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46734983552) pasó todas las comprobaciones disponibles. La puntuación reconoce la restauración de respaldo, la verificación de eliminaciones remotas, la retención de tombstones académicas y los controles PWA ya integrados. No sube porque siguen pendientes la persistencia segura de todas las colas de borrado, la sincronización real entre dos dispositivos/cuentas, el endurecimiento CSP y la validación física.
- **Preparación para Google Play: 18/100.** Sin cambio: el árbol de producción sigue sin `package.json`, configuración de Capacitor ni proyecto Android; no hay APK/AAB firmado y reproducible verificado, ni pruebas en dispositivo Android, ficha Play Console, Data Safety o política de privacidad final.
- **PWA e iconos:** inspeccioné los PNG actuales de `main`: `icons/icon-192.png` mide 192×192 y `icons/icon-512.png` mide 512×512. La imagen visible es un cerebro morado sobre una base/libro, no el icono genérico de lista/check. El test fija SHA-256 para ambos archivos, valida dimensiones, copias de raíz y referencias de manifiestos/Service Worker; el CI de producción lo ejecutó con éxito. La PWA mantiene versión 7.3.7 y caché `msb-shell-v7-3-7`. El adjunto original enviado por el usuario no apareció en los archivos disponibles de conversación/biblioteca en esta ejecución; por eso no afirmo una comparación píxel a píxel con el original. No se generó ni sustituyó ningún diseño.
- **Sincronización y borrados pendientes:** PR [#28](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/28) está abierto, ya no es borrador, apunta a `main` y su CI [46738702399](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738702399) pasó, incluida la nueva prueba de persistencia de tombstones. Su corrección todavía no está en producción. PR [#29](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/29) sigue en borrador, apunta a `main` y su CI [46738656955](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738656955) pasó; añade espera y verificación explícita de sincronización de originales de Biblioteca. Tampoco está integrado.
- **PRs apilados o desactualizados:** PR #25 sigue abierto con base antigua `e3bcce5`; se solapa funcionalmente con el trabajo más reciente de #29 y no debe integrarse sin rebase y comparación. PR #26 duplica la retención de tombstones académicas ya integrada mediante #27. PR #23/#24 continúan en borrador y apilados; la afirmación de migración de cuota administrativa en #24 no se verificó contra Supabase.
- **Seguridad del frontend:** `_headers` incluye `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY` y `Permissions-Policy`, pero no define Content-Security-Policy. `index.html` carga Tesseract.js y Supabase JS desde jsDelivr sin atributo SRI; las URLs fijan solo la versión mayor, por lo que conviene fijar versiones exactas y evaluar CSP con pruebas de regresión antes de endurecerla. Una búsqueda acotada en `index.html` no encontró referencias `service_role` ni un JWT literal; esto no sustituye un escaneo integral del repositorio ni de su historial.
- **Checks externos y alcance:** Cloudflare Pages pasó en los previews de #28/#29, pero `Workers Builds: mi-segundo-cerebro` falló en `main` y en ambos PR; no se diagnosticó ni modificó el Worker. Supabase Preview aparece omitido. La respuesta de GitHub para `main` informa `protected:false`, aunque expone el contexto requerido `pwa-update-checks`; la protección completa de rama debe confirmarse en configuración. No se consultaron ni modificaron políticas, tablas o datos de Supabase.

### Pendientes prioritarios

1. Revisar e integrar manualmente #28 y #29 solo después de revisar sus diffs y validar borrado/sincronización con dos cuentas y dos dispositivos.
2. Resolver la duplicidad/base antigua de #25 y #26; revisar #23/#24 por separado y verificar cualquier migración de Supabase antes de aceptar cambios.
3. Diagnosticar el fallo de Workers Builds fuera de esta auditoría, sin modificar el Worker.
4. Diseñar CSP compatible con los scripts inline/CDN y fijar versiones/SRI con pruebas.
5. Completar Capacitor/Android, AAB firmado y reproducible, pruebas físicas, privacidad/Data Safety y ficha de tienda.

**Cambios de esta auditoría:** no se modificó código de aplicación, Worker, secretos, credenciales ni Supabase. Esta actualización solo registra el estado acumulado; no fusiona ni despliega nada.
