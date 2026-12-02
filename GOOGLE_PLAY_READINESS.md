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

## 2026-12-01 — auditoría de seguimiento (16:15, Honduras)

- **Madurez del producto: 76/100.** Se conserva la evaluación razonada anterior. `main` continúa en `b1ea4a647875382df79d380a76824801e43cf49e` (último commit 14:11:59, Honduras); no entraron nuevos commits de producción desde la auditoría anterior. El CI [46734983552](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46734983552) completó correctamente sintaxis del Service Worker y JavaScript, contrato PWA, salvaguardas de estabilidad, respaldo/restauración, iconos, aislamiento de cuentas, sincronización y tombstones. No sube la puntuación porque las correcciones de persistencia y confirmación de Biblioteca de #28/#29 aún no están integradas y falta validación manual real entre dispositivos.
- **Preparación para Google Play: 18/100.** Sin cambio: no se verificó proyecto Capacitor/Android compilable, APK/AAB firmado y reproducible, pruebas físicas, ficha de Play Console, Data Safety ni política de privacidad final.
- **Iconos PWA:** los cuatro PNG (copias en raíz y `/icons`) conservan paridad binaria. Los blobs de producción `57ee6fc91f45f0f51db28b389886d4e5c07abd1c` (192 px) y `c0d942396778659b7fc074ba976a83240f6e3da8` (512 px) coinciden con los activos del PR #20, cuyo registro los identifica como el arte morado de cerebro aprobado. El CI de producción volvió a pasar el test que valida dimensiones, firma PNG, SHA-256, copias y referencias.
- **Bloqueo del original:** apareció en la Biblioteca el archivo `Icono neón de cerebro y aprendizaje.png` (creado el 27 de noviembre), pero muestra otro diseño lineal con birrete, calendario, casillas de verificación, libro y texto MSB; no coincide con el arte aprobado de PR #20 y no hay evidencia suficiente para tratarlo como el original aprobado enviado por el usuario. No lo integré ni generé sustitutos. El original aprobado exacto no está disponible entre los archivos de usuario localizados, así que no se afirma comparación píxel a píxel. No se cambiaron referencias ni caché: producción permanece en 7.3.7 / `msb-shell-v7-3-7`.
- **Sincronización pendiente:** PR [#28](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/28) sigue abierto contra `main`, head `f6a4f16075af9734cbcba2670464ec4b9ee27d46`; CI [46738702399](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738702399) pasó. Evita quitar elementos locales si no puede persistirse la tombstone. PR [#29](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/29) sigue en borrador contra `main`, head `45bb764489b19e4acd7ce150de6ea8378b8b3781`; CI [46738656955](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738656955) pasó. Verifica que los originales recién guardados tengan `storage_path` y que la sincronización termine realmente. Ninguna corrección está en producción.
- **PR antiguos/apilados:** #25 conserva una base antigua (`e3bcce5`) y se solapa con #29; #26 duplica tombstones académicas ya integradas en #27; #23/#24 siguen apilados en borrador. No se modificaron esos PR ni se verificó ninguna afirmación sobre migraciones de Supabase.
- **Seguridad/infraestructura:** `_headers` conserva las protecciones existentes, pero no hay CSP; Tesseract.js y Supabase JS se cargan desde jsDelivr sin SRI y con referencias de versión mayor, pendiente de fijar versiones exactas y evaluar CSP. La búsqueda en `index.html` no encontró `service_role` ni un JWT literal, pero no equivale a un escaneo integral. GitHub informa `main protected:false`. En el commit de producción y en #28/#29, Cloudflare Pages pasó, Supabase Preview se omitió y **Workers Builds: mi-segundo-cerebro** falló. No se diagnosticó ni modificó el Worker.
- **Resultado de cambios:** no se encontró un defecto nuevo y claro de bajo riesgo en el código de `main` que no esté ya cubierto por #28/#29. No se duplicaron correcciones ni se tocó producción, Worker, secretos, credenciales, políticas/tablas/datos de Supabase. Este seguimiento solo actualiza el registro documental en este PR.

### Pendientes prioritarios

1. Revisar #28 y #29 manualmente y validar borrado, recuperación y sincronización con dos cuentas y dos dispositivos antes de integrarlos.
2. Confirmar el arte original aprobado si se desea una comparación píxel a píxel; no usar el diseño neón alternativo.
3. Diagnosticar Workers Builds sin modificar el Worker.
4. Diseñar CSP compatible, fijar dependencias externas y agregar SRI con pruebas.
5. Completar Capacitor/Android, AAB firmado reproducible, pruebas físicas, privacidad/Data Safety y ficha de tienda.

**Control:** este seguimiento no fusiona ni despliega; solo actualiza el registro acumulado de este PR.


## 2026-12-01 — auditoría de seguimiento (17:02, Honduras)

- **Madurez del producto: 76/100.** Se conserva la evaluación razonada anterior. `main` permanece en `b1ea4a647875382df79d380a76824801e43cf49e`; no hay commits nuevos de producción desde la revisión previa. El CI de producción [46734983552](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46734983552) sigue aprobado y sus pasos de sintaxis, estabilidad, respaldo/restauración, PWA, iconos, aislamiento, merge de sincronización y tombstones terminaron correctamente. No sube la puntuación porque #28 y #29 siguen fuera de producción y faltan pruebas reales entre dos cuentas/dispositivos.
- **Preparación para Google Play: 18/100.** Sin cambio: el árbol de `main` no contiene `package.json`, configuración de Capacitor ni proyecto Android/Gradle; tampoco se verificó APK/AAB firmado y reproducible, prueba física, ficha de Play Console, Data Safety ni política de privacidad final.
- **Estado de PR funcionales:** #28 sigue abierto contra `main`, head `f6a4f16075af9734cbcba2670464ec4b9ee27d46`; CI [46738702399](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738702399) aprobó también la prueba nueva de persistencia verificable de tombstones. #29 sigue en borrador contra `main`, head `45bb764489b19e4acd7ce150de6ea8378b8b3781`; CI [46738656955](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738656955) aprobó la prueba de espera/confirmación de sincronización de originales. Ninguna corrección está integrada. #30 continúa abierto; su CI [46758884189](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46758884189) pasó la suite de calidad.
- **Checks externos:** en los commits revisados de #28, #29 y #30, Cloudflare Pages terminó correctamente, Supabase Preview fue omitido y `Workers Builds: mi-segundo-cerebro` falló. No se investigó ni modificó el Worker. No se consultaron ni modificaron políticas, tablas o datos de Supabase.
- **Iconos PWA:** los SVG de producción dibujan un cerebro con gradiente morado sobre páginas/libro, no el icono de lista/check. El test de producción fija SHA-256 para los PNG de 192 y 512 px y valida firma PNG, dimensiones, copias raíz y referencias de manifiesto/Service Worker; el paso correspondiente pasó en CI. Versión y caché permanecen en `7.3.7` / `msb-shell-v7-3-7`. La búsqueda de archivos de conversación no encontró adjuntos; en la Biblioteca solo apareció `Icono neón de cerebro y aprendizaje.png`, que inspeccioné y que muestra otro arte (birrete, calendario, checks, libro y texto MSB). No coincide con los SVG/PNG aprobados de producción, por lo que no se integró ni se usó como sustituto. La comparación píxel a píxel con el original aprobado sigue bloqueada.
- **Seguridad:** `_headers` contiene protecciones básicas (nosniff, Referrer-Policy, X-Frame-Options y Permissions-Policy), pero no CSP. Tesseract.js y Supabase JS se cargan desde jsDelivr sin SRI y con referencias de versión mayor; fijar versiones y CSP requiere una prueba de compatibilidad antes de modificar el frontend. La API de ramas de GitHub devuelve `protected:false`, aunque la misma respuesta incluye `protection.enabled:true` y el contexto `pwa-update-checks`; la protección efectiva de rama queda ambigua y debe confirmarse en configuración.
- **Cambios de esta ejecución:** no se encontró un defecto nuevo y claro de bajo riesgo en `main` que no esté ya cubierto por #28/#29. No se abrió un PR funcional duplicado ni se modificó código de aplicación, Worker, secretos, credenciales o Supabase. Esta entrada solo amplía el registro documental en el PR #30; no fusiona ni despliega.

### Pendientes prioritarios

1. Revisar manualmente #28/#29 y validar borrado, recuperación y sincronización con dos cuentas en dos dispositivos.
2. Localizar el archivo original aprobado para poder hacer comparación visual exacta; mantener los activos actuales mientras tanto.
3. Aclarar la protección efectiva de `main` y diagnosticar el check de Workers Builds sin tocar el Worker.
4. Planificar CSP y versiones exactas/SRI con pruebas de regresión.
5. Completar Capacitor/Android, AAB firmado reproducible, pruebas físicas y requisitos de Play Console.


## 2026-12-01 — auditoría de seguimiento (18:15, Honduras)

- **Madurez del producto: 76/100.** Evaluación razonada sin cambio. La referencia de producción `main` sigue en `b1ea4a647875382df79d380a76824801e43cf49e`; los últimos ocho commits consultados confirman que no hay avance posterior en producción. El CI de `main` [46734983552](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46734983552) terminó correctamente y sus once pasos principales (incluida sintaxis, estabilidad, respaldo/restauración, PWA, iconos, aislamiento, merge académico y tombstones) pasaron. No aumenta la puntuación: #28 y #29 siguen sin integrarse y no se han ejecutado pruebas físicas de dos cuentas en dos dispositivos.
- **Preparación para Google Play: 18/100.** Evaluación razonada sin cambio. El listado raíz de `main` no contiene `package.json`, proyecto Android/Gradle ni configuración de Capacitor. No hay evidencia verificada de AAB firmado/reproducible, instalación física, ficha de Play Console, Data Safety ni política final de privacidad.
- **PR funcionales:** #28 continúa abierto contra `main`, head `f6a4f16075af9734cbcba2670464ec4b9ee27d46`; CI [46738702399](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738702399) aprobado. #29 continúa en borrador contra `main`, head `45bb764489b19e4acd7ce150de6ea8378b8b3781`; CI [46738656955](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46738656955) aprobado. No se detectaron cambios nuevos en esos heads ni se duplicaron sus correcciones.
- **PR documental #30:** sigue abierto, no fusionado, con base `main` en `b1ea4a6`; su diff frente a producción contiene únicamente `GOOGLE_PLAY_READINESS.md`. El workflow [46766223739](https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/46766223739) pasó en el head anterior `c185cfe`, antes de esta actualización documental. En el head actual `8aa1976`, Cloudflare Pages terminó correctamente y Supabase Preview fue omitido; no apareció un nuevo run de `MSB production quality` para este SHA. Como el commit actual solo cambia documentación, no altera el código cubierto por las pruebas previas, pero no se afirma CI verde sobre el SHA exacto actual.
- **Checks externos:** en `main`, #28, #29 y #30, Cloudflare Pages pasó; Workers Builds falló; Supabase Preview fue omitido. El fallo de Workers Builds sigue siendo externo y no se investigó ni modificó el Worker. Supabase no se consultó ni modificó.
- **PWA e iconos:** `manifest.webmanifest` apunta a `/icons/icon-192.png?v=7.3.7` y `/icons/icon-512.png?v=7.3.7`; `sw.js` usa `msb-shell-v7-3-7`. El test `test_msb_pwa_icons.mjs` fija las huellas SHA-256 de los PNG aprobados, valida firma PNG, dimensiones 192×192 y 512×512, copias raíz y referencias versionadas; el paso pasó en CI. Los SVG activos bajo `/icons/` dibujan el cerebro morado sobre páginas/libro. Se encontraron dos SVG antiguos de lista/check en la raíz (`icon-192.svg` y `icon-512.svg`), pero el HTML y el manifiesto actuales no los referencian; no se modificaron ni eliminaron. La búsqueda de archivos encontró solamente `Icono neón de cerebro y aprendizaje.png`, un diseño distinto con birrete/calendario/checks/libro/MSB, no el arte aprobado. El original exacto sigue sin localizarse, así que no se hizo comparación píxel a píxel ni se sustituyeron iconos.
- **Instalación:** el Service Worker conserva navegación network-first y fallback a `/index.html`; el manifiesto declara identidad y alcance `/`, pantalla standalone y ambos PNG. El aviso personalizado de instalación captura `beforeinstallprompt` solo en teléfonos; en escritorio queda la instalación nativa del navegador y en iPad/iOS no se verificó un flujo manual. No hubo prueba física en esta auditoría.
- **Seguridad:** `_headers` mantiene `nosniff`, `Referrer-Policy`, `X-Frame-Options` y `Permissions-Policy`, pero no CSP. Tesseract.js y Supabase JS siguen cargándose desde jsDelivr sin SRI y con versión mayor. El cliente contiene URL y publishable key de Supabase (no se trató como secreto); no se encontró referencia literal a `service_role` en la búsqueda acotada de `index.html`. No equivale a un escaneo integral del historial. La API de GitHub devuelve `protected:false` junto con `protection.enabled:true` y el contexto requerido `pwa-update-checks`; la protección efectiva queda ambigua y requiere confirmación en configuración.
- **Cambios de esta ejecución:** no se encontró un defecto funcional nuevo y claro de bajo riesgo que no esté ya cubierto por #28/#29. No se abrió PR funcional duplicado ni se modificó código de aplicación, Worker, secretos, credenciales o Supabase. Solo se añadió esta entrada al registro de auditoría en el PR #30; no se fusionó ni desplegó.

### Pendientes prioritarios

1. Revisar manualmente #28/#29 y validar borrado, recuperación y sincronización con dos cuentas en dos dispositivos.
2. Localizar el original aprobado para comparación visual exacta; conservar los PNG actuales hasta entonces.
3. Diagnosticar Workers Builds sin tocar el Worker y aclarar la protección efectiva de `main`.
4. Planificar CSP, fijar versiones exactas de CDN y agregar SRI con pruebas de compatibilidad.
5. Completar Capacitor/Android, AAB firmado reproducible, pruebas físicas, privacidad/Data Safety y ficha de Google Play.
