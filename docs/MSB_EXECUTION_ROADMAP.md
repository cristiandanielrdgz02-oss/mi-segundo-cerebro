# MSB — Hoja maestra de ejecución y continuidad

Última actualización: 2026-12-28  
Rama de referencia: `main`  
Commit de referencia al abrir esta hoja: `34c842debe1a8cad591fb8f0f684b54e0c943cf0`

> Este documento es la fuente de continuidad entre sesiones. Antes de iniciar cualquier trabajo nuevo, leer esta hoja, comprobar el commit actual y actualizar el estado al terminar. No cambiar el orden de las etapas sin registrar el motivo.

## Objetivo del producto

MSB debe ser sencilla por fuera y extraordinariamente inteligente por dentro: comprender lo que necesita la persona, organizarlo, enseñarlo y ayudarla a completar sus objetivos. Mantener una experiencia original, clara, accesible y útil en móvil y escritorio.

## Orden oficial de ejecución

Las siete etapas de calidad siguen este orden y se califican de 0 a 10. Objetivo: todas en 9/10 o más antes de preparar la APK.

1. **Integridad y recuperación** — conservar datos, respaldar, restaurar, sincronizar y recuperar sin pérdida.
2. **Seguridad** — autenticación, aislamiento por cuenta, RLS, permisos, secretos y protección de operaciones.
3. **Estabilidad funcional** — todas las herramientas y flujos funcionan de extremo a extremo.
4. **Experiencia de usuario** — navegación, accesibilidad, guía interactiva, avisos y diseño adaptable móvil/escritorio.
5. **Inteligencia artificial** — comprensión, clasificación, tutoría y ciclo inteligente de aprendizaje.
6. **Rendimiento y PWA** — tamaño, carga, caché, instalación, actualizaciones y uso móvil.
7. **Auditoría final** — pruebas completas, regresiones, evidencia y puntuación final.

No avanzar a APK hasta cumplir el umbral de calidad acordado.

## Líneas de trabajo aprobadas

- **Ponytail / simplificación:** auditar todo el repositorio y reducir complejidad sin cambiar comportamiento.
- **MSB Neural Space:** evolución visual integral de todas las pestañas, no solo Inicio; escritorio y móvil.
- **Guía interactiva:** recorrido que señala botones y herramientas reales; recordar que ya se completó por cuenta y ofrecer repetirlo desde Ayuda. No repetir en cada inicio de sesión.
- **Ciclo inteligente de aprendizaje:** perfil inicial adaptable, materiales, tutor multimodal, ejercicios/exámenes, evaluación, adaptación y repasos.
- **Estudio inclusivo:** ofrecer modalidades configurables y apoyos accesibles sin diagnosticar ni encasillar a estudiantes neurodivergentes. Diseñar para niños, adolescentes y adultos.

## Estado de referencia verificado

- Aplicación principal: `index.html` (aprox. 295 KB en el commit de referencia).
- PWA: `manifest.webmanifest`, `sw.js`, iconos en `icons/`.
- CI: `.github/workflows/msb-production-quality.yml`; incluye comprobaciones de sintaxis, PWA, estabilidad, backup/restore, límites de archivos, iconos, sincronización, borrado, limpieza de voz y manifiesto de recuperación de esquema.
- El árbol de referencia tenía 75 archivos; 29 son documentos HTML, incluyendo 28 archivos de versiones anteriores además de `index.html`.
- Los cuatro PNG de iconos de raíz y `icons/` comparten SHA por pares; el manifiesto y el service worker referencian `/icons/`. No borrar las copias de raíz hasta verificar todas las referencias y uso externo.
- No hay `package.json` en la raíz del árbol revisado; no inferir dependencias npm ausentes o sin uso sin revisar scripts y carga dinámica.
- Las versiones históricas HTML podrían ser candidatas a archivo, pero todavía no se ha demostrado que sean prescindibles.
- La aplicación principal incluye lógica crítica de cuenta, sincronización, recuperación, biblioteca, estudio, agenda, voz y PWA. No hacer limpieza masiva ni reescritura monolítica.
- Supabase producción, RLS, permisos, migraciones y datos quedan fuera de cambios de esta auditoría salvo que una revisión separada demuestre necesidad y se diseñe una migración segura.

## Trabajo ya hecho y límites

- Auditoría inicial del árbol, HTML principal, manifiesto, service worker y workflow CI.
- Identificadas oportunidades candidatas: archivos históricos, iconos duplicados, bloques inline y utilidades de escape posiblemente repetidas.
- **No se han eliminado archivos ni dependencias.** No se ha modificado el comportamiento de la aplicación por esta auditoría.
- La auditoría Ponytail inicial no es todavía una revisión línea por línea de todos los archivos.
- PR #33 (diseño/UX) y PR #34 (Neural Space Inicio) existían abiertos en la última referencia. No asumir que están actualizados, aprobados, integrados o desplegados; comprobar estado antes de actuar.
- No dar por visualmente validado el diseño solo porque exista un prototipo.

## Reglas obligatorias de cambio

1. Leer el código completo y rastrear referencias antes de modificar o borrar.
2. Separar refactorizaciones de nuevas funcionalidades.
3. Un cambio pequeño por commit o PR cuando sea posible.
4. Antes de simplificar, identificar comportamiento esperado, efectos secundarios y rutas de error.
5. Ejecutar las pruebas existentes sin debilitarlas; añadir una prueba mínima para cada simplificación no trivial.
6. Si no se puede probar equivalencia, no modificar.
7. Nunca alterar datos de usuarios, credenciales, producción, esquema o políticas Supabase como parte de una limpieza casual.
8. No eliminar validación, manejo de errores, accesibilidad ni salvaguardas.
9. Revisar CI y despliegue; no declarar éxito hasta tener evidencia.
10. Mantener las siete etapas y actualizar esta hoja al cerrar cada sesión.

## Próximos pasos exactos

1. Comprobar el estado actual de `main`, PR #33 y PR #34, y CI.
2. Completar inventario del árbol: referencias a HTML históricos, iconos, recursos y scripts dinámicos.
3. Revisar todos los archivos de prueba y asociarlos a los siete bloques críticos.
4. Ejecutar Ponytail Audit por áreas y registrar cada hallazgo con ruta, evidencia, ahorro estimado y riesgo.
5. Aplicar solo recortes de riesgo bajo con prueba reproducible; dejar candidatos de riesgo medio/alto intactos hasta verificarlos.
6. Crear un informe final de auditoría y actualizar esta hoja.
7. Después, retomar el trabajo funcional en el orden oficial, empezando por la etapa que corresponda según la evidencia.

## Registro de sesiones

- 2026-12-04: creada la hoja maestra para preservar el orden y la continuidad. Auditoría inicial de inventario realizada; no se borró ni refactorizó código.

### Nota de continuidad — 2026-12-04, revisión de PR

- Se confirmó que siguen abiertos PR #33 y #34, ambos sin integración; no asumir que sus ramas están al día ni que pasaron CI.
- También hay PR históricos abiertos (#19, #23–#30 y otros) relacionados con iconos, recuperación, borrado, paquetes y sincronización. Antes de integrar cualquier diseño o refactor, revisar dependencias, base SHA, cambios solapados y checks de cada PR. No fusionar en lote.
- Tras crear esta hoja en main (commit `daadb3c07212d1188b2b32aebaef8e2dae765b88`), la consulta de ejecuciones por commit/evento push no devolvió runs. Por tanto, no declarar CI ejecutado para ese commit; comprobar Actions directamente en la siguiente sesión.
- Siguiente acción inmediata: inventario de referencias a los 28 HTML históricos y revisión de scripts de pruebas; no borrar nada hasta completar el rastreo.

## Limpieza de GitHub — plan y estado (2026-12-04)

- Inventario consultado: 48 ramas listadas en la primera página (incluye `main`) y 14 PR abiertos.
- **No se han borrado ramas ni cerrado PRs.** La lista contiene ramas de backup, seguridad, recuperación, sincronización, iconos, administración, ZIP y diseño.
- PRs abiertos inspeccionados: #6, #11, #13, #17, #19, #23, #24, #25, #26, #28, #29, #30, #33, #34. Varios tienen `mergeable=false`; no deben fusionarse directamente.
- Dependencias apiladas observadas: #23 apunta a `work/msb-main-admin-audit-2026-12-01`; #24 se basa en la rama de #23; #26 se basa en la rama de #24. No cambiar base ni borrar estas ramas antes de reconstruir la cadena de commits.
- #33 y #34 son dos propuestas visuales diferentes, ambas de un archivo y ambas no fusionables en su estado consultado. No integrar ambas sin consolidar primero el diseño elegido.
- #25 y #29 abordan verificación de sincronización de Biblioteca en ramas separadas; #28 y #26 abordan persistencia de tombstones. Requieren comparación por contenido antes de decidir duplicación o integración.
- #6 y #11 tocan telemetría/calendario; #19 iconos; #17 backups; #13 preparación Capacitor; #30 documentación. Ninguno se elimina por antigüedad.
- Limitación operativa: la integración GitHub disponible permite listar/buscar ramas y PRs, comparar refs, fusionar PRs y cerrar PRs, pero no expone una operación de borrar refs de ramas. La eliminación final deberá hacerse en GitHub UI o con una herramienta autorizada que soporte borrar refs.

### Procedimiento de limpieza aprobado
1. Mantener `main` como única rama estable de referencia y protegerla.
2. Para cada PR abierto: comparar head contra main, revisar diff, CI, dependencias y si su contenido ya está en main.
3. Clasificar cada PR como integrar, rebase/consolidar, cerrar por duplicado/sustituido o conservar bloqueado.
4. Para PR apilados (#23 → #24 → #26), consolidar la cadena en una rama limpia basada en main, preservando commits y pruebas; después cerrar PRs viejos y retirar ramas solo cuando el sucesor esté validado.
5. Fusionar un PR por vez, preferiblemente squash cuando no se requiera conservar la secuencia, con CI verde y head SHA esperado.
6. Después de merge, borrar únicamente la rama fuente si ya no es necesaria y el PR está merged; conservar backups etiquetados y tags de release.
7. Archivar HTML históricos en Git (no borrar la historia); decidir después si mantenerlos bajo `archive/` o sacarlos del árbol activo, solo tras verificar referencias y respaldo.
8. Repetir inventario hasta dejar únicamente `main`, ramas activas de trabajo y backups/releases claramente identificados.

### Siguiente acción
Revisar diffs y CI de las PRs en grupos por dependencia, empezando por la cadena #23/#24/#26 y las correcciones de sincronización #25/#29/#28. No borrar ni fusionar a ciegas.

### Limpieza ejecutada / revisión adicional — 2026-12-04

- Se volvió a consultar el inventario: 48 ramas en la primera página del buscador y 14 PR abiertos en la consulta (la paginación de ramas devuelve cursor; total del repositorio aún no confirmado).
- Comparación contra main: PR #6 tiene 11 commits exclusivos y cambios en _headers/index/test; PR #11 tiene 2 commits exclusivos en index/test; PR #13 aporta documentación y pruebas de Capacitor; PR #17 aporta cambios de backup/restore; PR #19 aporta iconos/manifiestos y pruebas. No son ramas vacías ni se deben borrar por antigüedad.
- Varias PR muestran divergencia considerable (entre 49 y 57 commits detrás de main en ejemplos consultados), lo que exige rebase/cherry-pick o reconstrucción controlada, no merge directo.
- PR #23/#24/#26 son apiladas; #25/#29 se solapan en verificación de sincronización; #28 y #26 se solapan en tombstones. Pendiente comparación semántica antes de consolidar.
- PR #33/#34 son alternativas visuales no fusionadas. Se conserva ambas temporalmente para no perder trabajo, pero se debe escoger una dirección y reimplementar en una sola rama limpia basada en main.
- No se ha cerrado ninguna PR ni eliminado rama. La integración GitHub conectada no expone delete-ref ni delete-branch; no se debe fingir que se limpiaron refs. Para borrar ramas se necesitará la interfaz GitHub o una conexión con permiso/operación explícita de eliminación.
- Próximo paso seguro: reconstruir en rama limpia desde main solo los cambios aún necesarios de PR #23/#24/#26 y #25/#29/#28, uno por uno con pruebas. Luego cerrar PR antiguos reemplazados y retirar ramas fuente desde GitHub.


### Limpieza realizada — 2026-12-04 (continuación)

- Confirmado el commit actual de `main`: `16930789d2426de0afaf9123c97c8a47703120dc`.
- Confirmado CI de producción en ese commit: ejecución `47394409348`, estado `completed`, conclusión `success`.
- Inventario de ramas: 48 ramas en total (primera página 48 y segunda página vacía).
- Cerrado PR #25 como supersedido por PR #29, que contiene el mismo objetivo de sincronización de Biblioteca y pruebas de espera/confirmación. La rama fuente queda preservada hasta validar e integrar el sucesor.
- Cerrado PR #33 porque la dirección visual elegida es Neural Space; no se mezclarán las propuestas Mente Viva y Neural Space. Su rama queda preservada.
- PR #34 permanece abierto como referencia visual de Neural Space, pero solo cubre Inicio y aún requiere extensión y validación visual.
- Ponytail: leído el flujo oficial, la auditoría repo-wide y las reglas de simplificación. La auditoría Ponytail enumera hallazgos pero no aplica cambios automáticamente. Principio aplicado: entender primero, simplificar solo con equivalencia demostrable y prueba.
- No se eliminaron archivos, código ni ramas. No se fusionó ningún PR en esta sesión: los candidatos de sincronización/borrado contienen cambios de seguridad de datos y requieren consolidación en una rama limpia con pruebas completas.
- Limitación confirmada: el conector GitHub no expone una operación de borrar refs de ramas. Sí permite cerrar PRs, crear/actualizar ramas, comparar y fusionar; no se debe afirmar que las ramas fueron borradas.

### Próximos pasos exactos de limpieza
1. Consolidar #26 y #28 como dos salvaguardas complementarias (tombstone inválida no se descarta + persistencia local verificable); revisar el código completo y tests antes de integrar.
2. Revalidar #29 sobre el `main` actual y confirmar que la versión más completa de la corrección de Biblioteca no está ya incorporada.
3. Revisar #23/#24 y su dependencia apilada, incluyendo el impacto de la migración de cuota administrativa y el importador ZIP; no fusionar sin validación de seguridad.
4. Revisar #6/#11: #6 incluye corrección de escape del tiempo del calendario y endurecimiento de cabeceras; #11 solo actualiza telemetría. Verificar qué quedó en `main` antes de cerrar cualquiera.
5. Mantener #13, #17, #19 y #30 hasta determinar si su contenido ya está integrado o aún aporta cambios útiles.
6. Repetir CI después de cada consolidación. Solo entonces cerrar PR supersedidos y retirar ramas desde una herramienta con permiso de borrar refs.

**Estado de limpieza:** parcial y segura. Dos PR redundantes/alternativos cerrados; 12 PR siguen abiertos. Las 48 ramas siguen presentes. No se han tocado datos ni producción.


### Revisión técnica de consolidación — 2026-12-04 (continuación)

- PR #29 (Biblioteca) aporta espera de sincronización, retorno explícito true/false de `cloudSyncAll`, comprobación de metadatos locales y `storage_path` remoto. Su test cubre cambio de cuenta, timeout, sync fallida, IDs ausentes y confirmación de ruta. CI histórico del head `45bb764489b19e4acd7ce150de6ea8378b8b3781`: ejecución `46738656955`, success.
- PR #28 aporta helper `msbPersistDeletionTombstones`: valida identidad, JSON, deduplicación y lectura posterior de la escritura; conserva elementos ante cuota agotada y evita borrar localmente antes de persistir. Test `test_msb_delete_persistence.mjs` cubre estos casos y orden de cuatro flujos. CI histórico del head `f6a4f16075af9734cbcba2670464ec4b9ee27d46`: ejecución `46738702399`, success.
- PR #26 complementa #28: una tombstone heredada sin ID verificable no se descarta en `cloudProcessDeletions` ni en borrados académicos; permanece pendiente y la sincronización informa el error. Su base está apilada sobre #24 y tiene 73 commits exclusivos / 49 detrás frente a main actual; no integrar directamente.
- Comparaciones actuales: #29 = 4 commits exclusivos, 47 detrás; #28 = 13 exclusivos, 47 detrás; #26 = 73 exclusivos, 49 detrás. La divergencia de #26 incluye trabajo acumulado ajeno al arreglo puntual.
- Decisión técnica: consolidar el helper de persistencia de #28 con la salvaguarda de tombstone inválida de #26 y el flujo de sincronización confirmado de #29, pero solo tras aplicar esos cambios puntualmente a una rama nueva desde main y ejecutar CI actualizado. No cerrar #26/#28/#29 aún.
- Hallazgo a revisar en #28: el test de orden verifica la presencia de los helpers antes de los filtros locales, pero no sustituye una prueba de integración de la cola completa, ni prueba física de cuota real del navegador. La prueba de #29 usa mocks y no demuestra sincronización entre dispositivos.
- No se cambió código de producción en esta revisión.

### Consolidación completada — 2026-12-04 (PR #35)

- Rama limpia creada desde main (sin commits detrás); PR #35 revisado y fusionado mediante squash en 55ada5af7d48317cc0bca449b7517f175f647ec4.
- CI de PR #35, ejecución 47401235208: ambos trabajos completados con éxito. Pasaron sintaxis JavaScript, contrato PWA, estabilidad, backups, tamaño de archivos, iconos, aislamiento y fusión de sincronización, retención de tombstones, persistencia verificable de borrados, espera/confirmación de Biblioteca, limpieza de voz y restauración de esquema PostgreSQL 17.
- cloudSyncAll() ahora devuelve resultado explícito; el guardado de originales y contenido de Biblioteca espera una sincronización libre y comprueba metadatos locales y presencia de storage_path antes de mostrar confirmación de copia en nube.
- Los borrados de tareas, horarios, exámenes y Biblioteca persisten y verifican la tombstone local antes de retirar el registro; si cambia la cuenta o falla el almacenamiento, se conserva el elemento.
- La protección de tombstones sin identificador ya estaba en main; se mantuvo sin duplicar el cambio apilado de PR #26.
- PR #26, #28 y #29 cerrados como supersedidos por la consolidación #35. PR #6 y #11 cerrados como supersedidos: calendario con hora escapada, confirmación de actualización PWA, cabeceras de seguridad y versión de telemetría 7.3.7 ya estaban en main. No se aplicaron sus parches antiguos porque contenían cadenas literales \\n y/o versiones obsoletas.
- PR #35 quedó integrado en main. CI post-merge de producción iniciado: ejecución 47401466434, pendiente al registrar esta nota. No declarar el despliegue validado hasta que termine.
- Límite aún abierto: no hay prueba real en navegador con cuota agotada ni sincronización entre dos dispositivos físicos; las pruebas actuales simulan el almacenamiento y la sincronización.
- No se modificaron datos, esquema, políticas ni secretos de Supabase. No se borraron ramas GitHub: la conexión no expone una operación de eliminación de refs.

Estado de limpieza: progreso real; PRs históricos cerrados por redundancia/sustitución (#6, #11, #25, #26, #28, #29) y #33 por decisión de diseño. #35 integrado. Continuar revisión de #13, #17, #19, #23, #24, #30 y #34 antes de cerrar la limpieza.

### Limpieza de PR y cierre del inventario — 2026-12-04

- No quedan PR abiertos en el repositorio. Se cerraron como redundantes/supersedidos #6, #11, #17, #19, #25, #26, #28, #29 y #30; #13, #23, #24 y #34 se cerraron por aplazamiento o alcance incompleto, conservando sus ramas como referencia. #33 ya estaba cerrado por decisión de diseño. PR #35 fue integrado.
- Confirmado CI post-merge de PR #35: ejecución 47401466434, ambos jobs success. La actualización documental posterior también pasó CI en ejecución 47401577756.
- Inventario de ramas: 50 ramas. La conexión GitHub disponible no ofrece delete-ref/delete-branch; por tanto, las ramas antiguas siguen existiendo. Se conservaron backups/releases y ramas aplazadas; no se afirma que la limpieza física de refs esté terminada.
- Se compararon los iconos de PR #19 con main: los cuatro PNG son idénticos por SHA; el test de arte/dimensiones ya está en CI.
- Se confirmó que los cambios de backup/restauración de PR #17 ya están integrados en main y cubiertos por test_msb_backup.mjs.

### Etapa 1 — Integridad y recuperación: auditoría inicial — 2026-12-04

- Supabase proyecto ACTIVE_HEALTHY, PostgreSQL 17.12, región us-west-2. La organización está en plan Free.
- Catálogo en vivo coincide con el manifiesto: 17 tablas públicas, 118 columnas, 70 restricciones, 50 índices, 21 políticas, 7 funciones MSB, 3 triggers públicos, 7 políticas de Storage y 1 event trigger RLS. RLS habilitado en 17/17 tablas.
- 27 claves foráneas públicas validadas; 0 sin validar. 0 índices públicos inválidos/no listos. Consultas relacionales detectaron 0 huérfanos en subjects/tasks/attachments/study_topics/study_sessions y 0 relaciones académicas cruzadas entre propietarios.
- Migraciones: 15 remotas y 15 SQL locales; versiones y nombres coinciden exactamente (incluidas las dos migraciones del 2026-12-04). Se resuelve la alerta histórica de versiones remotas ausentes en local.
- Prueba de restauración aislada PostgreSQL 17 pasa en CI (47401466434 y 47401577756): 17 tablas, 70 constraints, 21 políticas públicas, 7 políticas Storage, 7 funciones, trigger Auth, event trigger y aislamiento sintético entre dos usuarios. Es un smoke test con shims Auth/Storage, no una restauración integral de Supabase.
- Storage: ambos buckets privados. Auditoría cruzada con Biblioteca y adjuntos: 1 objeto sin referencia en msb-files y 1 en voice-recordings; no se eliminó ninguno. No se detectaron metadatos con objeto faltante en los registros comprobados.
- Brecha crítica de recuperación: el plan Free no tiene respaldo diario automático de base de datos; Supabase recomienda exportación periódica con CLI y copias off-site. Los respaldos de base de datos no incluyen binarios de Storage. El JSON de MSB tampoco incluye los binarios originales.
- Hallazgo adicional: la referencia actual del CLI v3 indica que `supabase db dump` excluye por defecto `auth` y `storage`, mientras que la guía de migración dice que incluye `auth.users`; la documentación oficial es inconsistente. No se puede certificar el respaldo de identidad hasta probar exportación/restauración real. Cloudflare R2 no está habilitado en la cuenta conectada; no se creó recurso ni se aceptó ningún costo.
- Creado docs/MSB_RECOVERY_RUNBOOK.md con estado, límites y pasos de recuperación. Actualizado supabase/recovery/production_schema_manifest_2026-12-03.json con evidencia de catálogo, smoke test y objetos sin referencia; test_msb_schema_manifest.mjs ahora comprueba esos datos.
- No se modificaron datos, migraciones, políticas, buckets ni objetos de producción durante esta auditoría; todas las consultas fueron de solo lectura.

**Puntuación provisional de etapa 1: 6.0/10.** Integridad relacional y consistencia de migraciones fuertes; recuperación todavía incompleta por ausencia de respaldo automático/off-site verificado de base de datos y Storage, objetos sin referencia y falta de ensayo integral en un entorno Supabase aislado.

### Próximas acciones exactas para llevar etapa 1 a ≥9/10
1. Definir destino externo cifrado para respaldos (sin crear recursos de pago ni exponer secretos).
2. Configurar exportación periódica de base de datos usando Supabase CLI, con credenciales en secretos y verificación de integridad.
3. Respaldar por separado los objetos binarios de msb-files y voice-recordings, incluyendo checksums y configuración privada.
4. Investigar los dos objetos sin referencia; conservarlos hasta demostrar que no son recuperables/propiedad de un usuario activo.
5. Ejecutar una restauración integral en un proyecto Supabase aislado, comparar catálogo y comprobar descargas de objetos y aislamiento por cuenta.
6. Repetir pruebas de recuperación tras reinicio/cambio de cuenta y validar el ciclo completo con evidencia.

### Respaldo externo cifrado — implementación inicial — 2026-12-04

- Se eligió GitHub Actions sobre habilitar R2, evitando crear recursos o aceptar cargos en Cloudflare.
- Repo privado y plan GitHub Free: 500 MB de almacenamiento de Actions artifacts compartidos con Packages (documentación GitHub: https://docs.github.com/en/actions/reference/limits). Para proteger la cuota, respaldo semanal domingo 08:17 UTC, retención 90 días, límite estricto 30 MB por artifact y 13 copias teóricas (~390 MB). Si el archivo supera 30 MB, el job falla sin truncar ni subir datos parciales.
- Creado `.github/workflows/msb-encrypted-recovery-backup.yml`: exporta roles personalizados, esquema y datos de public usando Supabase CLI; exporta binarios de `msb-files` y `voice-recordings`; guarda configuración privada, rutas, metadatos y tamaños; calcula SHA-256; cifra con GPG AES-256; solo publica el archivo cifrado como artifact privado.
- Creado `scripts/backup_supabase_storage.mjs`, con paginación recursiva, validación contra traversal de rutas, escritura exclusiva y solo lectura de Storage. No elimina ni modifica objetos.
- Añadido `test_msb_recovery_backup.mjs` al CI para revisar contrato de workflow, cifrado, secretos, retención, límites y seguridad del script; CI también ejecuta `node --check` al script.
- El dump CLI excluye los esquemas administrados `auth` y `storage`; el respaldo implementado incluye datos de `public` y los binarios de Storage, pero todavía NO incluye identidades/credenciales Auth, secrets, proveedores OAuth/SMTP ni Edge Functions. No declarar recuperación completa.
- La consulta de Storage en vivo registró 7 objetos / 2.41 MiB en `msb-files` y 1 objeto / 2.49 MiB en `voice-recordings` (total ~4.90 MiB), por debajo del presupuesto inicial. La ejecución real debe confirmar el tamaño comprimido.
- La automatización todavía requiere configurar manualmente cuatro GitHub Actions secrets: `MSB_BACKUP_DB_URL` (usar Session Pooler), `MSB_BACKUP_SUPABASE_URL`, `MSB_BACKUP_SERVICE_ROLE_KEY` y `MSB_BACKUP_PASSPHRASE` (mínimo 24 caracteres; guardar una copia fuera de GitHub). La conexión GitHub no permite crear/leer secretos; nunca enviar valores al chat.
- Primera ejecución pendiente de esos secretos. Debe ejecutarse manualmente desde Actions, verificar el artifact, descifrarlo y validar SHA256SUMS antes de considerar el respaldo operativo. La prueba automatizada del contrato no equivale a un backup real.
- No se ha creado R2 ni ningún recurso de pago. Etapa 1 permanece en 6.0/10 hasta verificar la primera copia y resolver Auth/restauración integral.

**Siguiente paso:** configurar los cuatro secretos de forma privada en GitHub y ejecutar manualmente `MSB encrypted recovery backup`; después ensayar la restauración en un proyecto aislado, incluida la recuperación de Storage y la estrategia independiente para Auth.


## Principio rector del producto — MSB como sistema integral (2026-12-05)

### Definición aprobada
MSB es un segundo cerebro inteligente que ayuda a las personas a organizar su tiempo, aprender de manera efectiva y desarrollar su conocimiento. Integra planificación, acompañamiento educativo y adaptación continua en una experiencia sencilla, inclusiva y conectada.

**Regla central:** MSB no debe pedirle a la persona que se adapte rígidamente a la aplicación; debe adaptar su acompañamiento a la persona, conservar su autonomía y hacer que la complejidad permanezca detrás de una experiencia sencilla.

### Tres motores coordinados
1. **Organización:** materias, horarios, tareas, fechas, prioridades, sesiones, descansos y disponibilidad.
2. **Aprendizaje:** explicación, ejemplos, ejercicios, preguntas, exámenes, recuperación activa, apuntes y repasos.
3. **Inteligencia adaptativa:** utiliza resultados y preferencias explícitas para ajustar ritmo, fragmentación, modalidad, dificultad y estrategia; nunca diagnostica ni encasilla.

Los tres motores comparten contexto y progreso. No son módulos aislados ni tres aplicaciones separadas.

### Principios funcionales aprobados
- **Multimetodología:** combinar Pomodoro, recuperación activa, repetición espaciada, método Feynman, práctica intercalada, práctica deliberada, mapas conceptuales y autoevaluación según objetivo y evidencia de utilidad.
- **Concentración con continuidad:** permitir pausar, registrar una distracción, retomar exactamente donde se quedó, dividir una actividad abrumadora y elegir una pausa o explicación alternativa. No inferir estados mentales ni interrumpir de forma insistente.
- **Sesión coordinada:** relacionar tema, objetivo, tiempo disponible, actividades, descansos, evaluación, notas y próximos repasos.
- **Aprendizaje inclusivo:** diseñar para niños, adolescentes y adultos, personas neurodivergentes y neurotípicas; las modalidades visual, auditiva, lectura/escritura y práctica son recursos combinables, no categorías rígidas.
- **Autonomía:** las sugerencias pueden aceptarse, rechazarse o editarse. Confirmar antes de crear compromisos externos o fechas importantes.
- **Medición:** valorar comprensión, retención, progreso y utilidad de cada estrategia; no confundir tiempo conectado con aprendizaje.
- **Simplicidad:** automatizar coordinación cuando sea seguro, explicar por qué se recomienda una estrategia y evitar configuración innecesaria.

### Starmap / Neural Space
El concepto visual aprobado es un espacio tipo mapa estelar/neural: nodos y conexiones que representan relaciones reales entre materias, temas, conceptos, grabaciones, apuntes, tareas, sesiones y evaluaciones. No debe ser solo decoración. La vista espacial será complementaria; las acciones cotidianas seguirán siendo accesibles mediante navegación convencional, clara y rápida. El rediseño debe abarcar todas las pestañas, móvil y escritorio, no solo Inicio.

### Integración con el sistema existente: criterio obligatorio
Antes de crear un módulo nuevo, inventariar y reutilizar los flujos existentes de estudio, cuestionarios, agenda, tareas, biblioteca, grabaciones, transcripción, sincronización y administración. Construir un mapa de capacidades actuales → brechas → integración necesaria → pruebas. No duplicar motores ni reemplazar funciones estables sin demostrar una ventaja y una ruta de migración segura.

Flujo objetivo de extremo a extremo:
1. La persona indica materia/objetivo o aporta material.
2. MSB relaciona material, tareas, fechas y tiempo disponible.
3. Propone un plan de sesión con metodologías combinables y bloques ajustables.
4. Acompaña con explicación, práctica y evaluación.
5. Registra resultados y conserva el punto de continuidad.
6. Programa repasos y actualiza el plan académico con autorización cuando corresponda.

### Calidad de audio y captura inteligente aprobadas
Mejorar captura con capacidades disponibles del dispositivo/navegador (supresión de ruido, cancelación de eco y control automático de ganancia cuando sean compatibles), advertencias de calidad y recomendaciones de ubicación/distancia. Después de transcribir, clasificar y proponer destino automáticamente: apuntes/conceptos/repasos para estudio; tareas/fechas para organización. No prometer recuperar voz que nunca se capturó claramente. Las acciones con consecuencias (crear tareas, fechas o recordatorios) deben tener confirmación ligera.

### Fichas para preservar nuevas ideas
Toda idea nueva se registra con: problema, resultado esperado, pilar afectado, conexiones con funciones existentes, comportamiento, prioridad, dependencias y pruebas de aceptación. Clasificación inicial:
- Aprendizaje.
- Concentración y continuidad.
- Organización del tiempo.
- Memoria y conocimiento.
- Inteligencia adaptativa.
- Experiencia Starmap.

Una idea puede pertenecer a varios pilares; no forzar una sola categoría.

### Plan de encaje y finalización
Mantener estrictamente el orden oficial de las siete etapas. La visión integral es el criterio de producto, no permiso para saltar los bloqueos de calidad.
1. **Etapa 1 — Integridad y recuperación:** completar backup real cifrado, verificación de artefacto/checksums, estrategia de Auth y restauración aislada integral. Los secretos pendientes requieren intervención privada del propietario; nunca pedirlos en chat. Puntuación registrada: 6.0/10, no cambiar sin evidencia.
2. **Etapa 2 — Seguridad:** revalidar Auth, aislamiento, RLS, Storage, secretos, operaciones privilegiadas y configuración de producción.
3. **Etapa 3 — Estabilidad funcional:** inventariar funciones actuales y probar recorridos completos entre grabación, estudio, tareas, agenda, biblioteca, sincronización y recuperación; resolver fallos antes de sumar complejidad.
4. **Etapa 4 — Experiencia de usuario:** aplicar Neural Space/Starmap a todas las secciones, accesibilidad, responsividad y guía interactiva sin alterar la funcionalidad estable.
5. **Etapa 5 — Inteligencia artificial:** integrar clasificación automática de capturas, tutor, metodologías combinables, planificación de sesiones y adaptación basada en resultados.
6. **Etapa 6 — Rendimiento y PWA:** medir impacto del rediseño y la IA en carga, memoria, caché, offline y móvil.
7. **Etapa 7 — Auditoría final:** pruebas de regresión y aceptación de los flujos integrales; cada etapa debe alcanzar al menos 9/10 antes de considerar APK.

### Criterios de aceptación del sistema integral
- Una sesión puede iniciarse desde una materia, tarea, calendario o material sin perder el contexto.
- Un plan combina metodologías apropiadas y permite editarlas, pausarlas y reanudarlas.
- Una distracción o interrupción no pierde progreso ni obliga a reiniciar.
- El tutor puede explicar, preguntar, evaluar y ofrecer otra estrategia cuando sea necesario.
- Los resultados generan repasos y recomendaciones justificadas, no cambios silenciosos de compromisos.
- Las grabaciones y documentos se clasifican y conectan con su destino, con revisión humana para acciones importantes.
- El mapa Starmap refleja relaciones reales y cada nodo conduce a la función correspondiente.
- Las pruebas demuestran aislamiento por cuenta, persistencia, sincronización y funcionamiento en móvil/escritorio.

### Estado de implementación
Esta sección formaliza la dirección aprobada por el propietario el 2026-12-05. Es una especificación de producto y hoja de ruta; **no afirma que estas nuevas capacidades ya estén implementadas**. La auditoría de código y pruebas debe determinar qué existe, qué puede reutilizarse y qué falta. No se cambia la puntuación de las etapas por aprobar esta visión.

## Registro de sesiones

- 2026-12-05: dirección integral aprobada: combinar organización académica, acompañamiento de estudio e inteligencia adaptativa. Se formaliza multimetodología, concentración con continuidad, inclusión, Starmap como mapa funcional de relaciones y criterios de encaje con las capacidades actuales. Sin cambios de código ni de producción en esta actualización.


## Dirección operativa y aclaración de seguridad — 2026-12-05

### Dos protecciones distintas: recuperación y seguridad

No confundir el respaldo/restauración de la etapa 1 con la seguridad de la etapa 2. Se complementan, pero resuelven riesgos diferentes:

- **Recuperación del proyecto (etapa 1):** poder reconstruir el servicio y recuperar la información después de un error, pérdida o incidente. Incluye base de datos, archivos de Storage, configuración necesaria, estrategia de recuperación de Auth, copias cifradas, checksums y ensayo de restauración.
- **Seguridad de la plataforma/proyecto (etapa 2):** proteger la infraestructura y la operación de MSB: GitHub, Cloudflare, Supabase, despliegues, secretos, configuración, funciones privilegiadas, administración y exposición pública.
- **Seguridad por cuenta/persona (etapa 2):** impedir que una cuenta acceda o altere información de otra. Incluye autenticación, autorización, RLS, propiedad de filas y archivos, sincronización, recuperación, operaciones administrativas y pruebas negativas entre usuarios.

La etapa 1 no queda completa por tener RLS; la etapa 2 no queda completa por tener backups. Tampoco se debe rehacer lo que ya está verificado: partir de la evidencia existente y comprobar las brechas restantes.

### Dirección única del producto

La definición integral anterior es la autoridad de producto para todas las sesiones y decisiones. MSB será un solo sistema inteligente, no una suma de aplicaciones ni un producto exclusivamente académico. Sus capacidades conectadas incluyen organización personal y académica, aprendizaje, memoria/conocimiento, captura, proyectos/productividad y administración. Los tres motores coordinados (organización, aprendizaje e inteligencia adaptativa) comparten contexto, progreso y continuidad.

La experiencia debe mantener dos formas complementarias de uso:
- Acciones convencionales, rápidas y claras para quien quiere completar una tarea sin navegar por un mapa.
- Starmap/Neural Space para explorar y comprender relaciones reales entre información, actividades, objetivos y conocimiento.

No se construirá una segunda versión de una función existente sin antes demostrar que la actual no sirve o que integrarla es insuficiente.

### Plan de ejecución obligatorio y concreto

Se conserva el orden oficial de siete etapas. No se adelanta trabajo de una etapa posterior para aparentar progreso ni se cambia la puntuación sin pruebas.

1. **Cerrar etapa 1 — Integridad y recuperación.**
   - Mantener el flujo de backup cifrado ya implementado; no declararlo operativo hasta configurar los secretos de forma privada y obtener una ejecución real correcta.
   - Verificar el artefacto, descifrado, checksums y contenido de base de datos y Storage.
   - Definir y probar por separado la recuperación de identidades/Auth y los elementos de configuración que no están incluidos en el backup actual.
   - Investigar los dos objetos de Storage sin referencia sin eliminarlos.
   - Ensayar restauración integral en un proyecto aislado y comprobar datos, archivos, catálogo y aislamiento entre dos cuentas.
   - Bloqueo externo conocido: los cuatro GitHub Actions secrets requieren intervención privada del propietario desde GitHub; no solicitarlos por chat. Hasta completar la prueba real, etapa 1 sigue en 6.0/10.

2. **Cerrar etapa 2 — Seguridad de plataforma y de cuentas.**
   - Auditar primero la configuración real de GitHub, Cloudflare y Supabase y el camino de despliegue.
   - Revalidar Auth, RLS y permisos tabla por tabla; probar explícitamente que la cuenta A no puede leer, modificar, borrar ni recuperar recursos de B.
   - Verificar Storage privado y propiedad de objetos, URLs firmadas, sincronización al cambiar de cuenta, funciones SECURITY DEFINER, operaciones administrativas y exposición de secretos.
   - Separar hallazgos confirmados, riesgos potenciales y controles ya satisfechos. No desactivar protecciones ni cambiar producción sin migración y pruebas.
   - Mantener cualquier control que pueda bloquear al propietario (por ejemplo, MFA) sin cambios no autorizados.

3. **Etapa 3 — Estabilidad funcional e integración.**
   - Inventariar todas las funciones actuales y clasificarlas como estable, incompleta, defectuosa o pendiente.
   - Trazar cómo se conectan estudio, cuestionarios, agenda, tareas, biblioteca, grabaciones, transcripción, proyectos, administración, sincronización y recuperación.
   - Probar recorridos de extremo a extremo y reparar primero los fallos. Reutilizar lo estable; no duplicar módulos.
   - Construir una matriz capacidad actual → brecha → integración → dependencia → prueba de aceptación.

4. **Etapa 4 — Experiencia de usuario.**
   - Aplicar una dirección coherente Neural Space a todas las secciones, no solo Inicio; validar escritorio, móvil, accesibilidad y navegación convencional.
   - Incorporar guía interactiva basada en controles reales y opción para repetirla desde Ayuda.

5. **Etapa 5 — Inteligencia artificial.**
   - Conectar captura, clasificación, conocimiento, planificación, tutoría, evaluación y adaptación en un ciclo continuo.
   - Automatizar propuestas seguras y pedir confirmación para compromisos, fechas o cambios importantes.
   - Medir resultados y utilidad; no presentar capacidades especificadas como implementadas hasta probarlas.

6. **Etapa 6 — Rendimiento y PWA.**
   - Medir carga, tamaño, memoria, caché, modo sin conexión, instalación y actualización en dispositivos reales.
   - Evitar que Neural Space o IA degraden la experiencia móvil.

7. **Etapa 7 — Auditoría final.**
   - Ejecutar regresión completa, pruebas de aislamiento, recuperación, flujos integrales y aceptación móvil/escritorio.
   - Exigir al menos 9/10 documentado en cada etapa antes de preparar la APK.

### Forma de trabajo y continuidad entre chats

- Esta hoja maestra es la fuente de verdad: toda sesión nueva debe leerla antes de actuar y comprobar el estado actual del repositorio.
- Al terminar cada sesión, registrar cambios realmente hechos, commits, CI, pruebas, bloqueos, puntuaciones justificadas y siguiente acción exacta.
- Mantener separadas las etiquetas **implementado**, **verificado**, **pendiente** y **bloqueado por intervención del propietario**.
- No afirmar que algo funciona por existir código o una prueba estática; indicar qué tipo de prueba lo demuestra.
- El propietario autoriza mejoras rutinarias y espera que el trabajo avance sin pedir permiso repetidamente. Consultar solo decisiones irreversibles, con costo, riesgo de pérdida de datos, bloqueo de acceso o cambio importante de producto.
- No preparar APK hasta que la web alcance los umbrales acordados.

### Siguiente acción de ingeniería

Continuar con etapa 1 sin esperar para tareas que no requieren secretos: revisar el alcance exacto de recuperación de Auth/configuración, fortalecer el runbook y preparar una lista reproducible de validación del primer backup. En paralelo, no modificar la etapa 2 ni producción a ciegas: preparar la matriz de controles ya verificados y pruebas faltantes para auditar plataforma y aislamiento por cuenta cuando corresponda.

**Aclaración de estado:** esta actualización ordena el producto y el trabajo. No implementa por sí sola nuevas funciones ni cambia las puntuaciones técnicas.

### Etapa 1 — preparación de restauración aislada del artefacto real — 2026-12-06

- Primer respaldo cifrado real creado en GitHub Actions: run `47601920095`, artifact `15968255530`, 4,720,831 bytes; vigencia reportada hasta 2027-03-06. El artifact ZIP fue descargado y se confirmó que contiene `msb-recovery.tar.gz.gpg`.
- No declarar el artefacto #3 descifrado/restaurado: esa ejecución usó una versión anterior del workflow sin auto-verificación de descifrado. Su validez criptográfica y estructural debe probarse mediante el flujo aislado nuevo.
- Añadidos `scripts/verify_msb_storage_manifest.py` y `scripts/prepare_msb_restore_test.py`. El primero verifica privacidad de ambos buckets, rutas seguras, presencia, tamaño y conteo de archivos; el segundo extrae solo IDs UUID de datos públicos para stubs Auth temporales, sin exportar PII ni credenciales.
- Creado `.github/workflows/msb-recovery-restore-test.yml`: descarga un artifact seleccionado (por defecto run `47601920095`), descifra con el secreto dentro del runner, verifica checksum, comprueba archivos Storage y restaura roles/esquema/datos públicos en PostgreSQL 17 desechable. Comprueba catálogo (17 tablas, 70 constraints, 27 FKs, 21 políticas, RLS) y aislamiento con dos usuarios sintéticos.
- El flujo de restauración no toca producción ni re-sube archivos a Storage; comprueba los binarios dentro del runner. Los IDs Auth se simulan para satisfacer FKs: no restaura usuarios, contraseñas, identidades, MFA, sesiones ni proveedores.
- Corregido el formato SHA-256: las copias futuras escriben paths relativos al raíz del backup; la nueva prueba valida el checksum desde la carpeta padre para ser compatible también con el artifact #3, que fue generado con paths `msb-recovery/...`.
- Corregida la verificación interna del backup para buscar `storage/storage-manifest.json` (nombre real del script) y no `metadata.json`.
- Añadidas pruebas unitarias de helpers Python al CI y comprobaciones del contrato de backup.
- Estado: código y prueba aislada preparados; ejecución de restauración real todavía pendiente del propietario al abrir Actions → `MSB encrypted recovery restore test` y ejecutar con el `artifact_run_id` por defecto `47601920095`. No se necesita cambiar secretos ni compartir contraseña.
- Etapa 1 sigue en **6.0/10**. Solo subir la puntuación después de una ejecución verde de restauración real y completar la estrategia independiente de Auth/configuración.
### Continuidad — 2026-12-06 (ajustes de validación)

- `SHA256SUMS` ahora se crea desde la raíz del backup para los respaldos nuevos. La prueba de restauración detecta también el formato heredado con prefijo `msb-recovery/` presente en el artifact #3.
- La creación de backup ahora valida el manifiesto y archivos reales de Storage antes de cifrar; la auto-verificación comprueba el descifrado y el manifiesto `storage-manifest.json` correcto.
- La prueba aislada manual ya está definida y habilitada en GitHub. Falta ejecutarla desde Actions sobre el run `47601920095`; no asumir restauración completa ni subir puntuación antes de obtener el resultado real.
- No se modificó la base de producción, datos, políticas ni Storage durante la preparación de estas pruebas. La estrategia de recuperación de Auth completa sigue pendiente.
### Continuidad — 2026-12-06 (ensayo real de recuperación completado)

Esta nota **sustituye el estado pendiente** descrito en las notas anteriores del 2026-12-06: el propietario no necesita ejecutar nada manualmente; la restauración se disparó y verificó desde GitHub Actions.

- Artifact real probado: backup run 47601920095, artifact 15968255530.
- Ensayo aislado PostgreSQL 17 + Storage mirror: run 47607288705, success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607288705
- CI de calidad tras incorporar el helper de restauración de binarios: run 47607288722, success: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47607288722
- El artifact se descifró, se abrió gzip/tar y pasó SHA256SUMS.
- Storage: 8 objetos / 5.128.956 bytes verificados en los dos buckets privados; los 8 se copiaron a un espejo temporal independiente y pasaron comparación SHA-256 byte por byte.
- PostgreSQL 17: 17 tablas, 204 filas, 70 constraints, 27 FKs validadas, 21 políticas públicas y RLS en 17/17 tablas.
- La prueba RLS sintética con dos usuarios terminó PASS.
- Nuevo helper: scripts/restore_msb_storage_test.py. Añadidas pruebas unitarias de restauración correcta y rechazo de path traversal; el workflow ejecuta la restauración temporal antes de validar PostgreSQL.
- Cambios de prueba/documentación no escriben en la base productiva ni en Storage productivo. No se borró ningún objeto.

**Puntuación de etapa 1: 7.0/10.** El respaldo real, el descifrado, checksums, restauración de datos públicos en PostgreSQL y recuperación byte a byte de los binarios ya están demostrados. No se asigna 9/10 porque aún faltan Auth/identidades completas, carga a un Storage API real de ensayo, comparación de un proyecto Supabase-compatible limpio, E2E multi-dispositivo y la investigación de los dos objetos sin referencia.

**Siguiente trabajo obligatorio, en este orden:**
1. Ensayar Auth/identidades sin exponer PII, hashes ni credenciales en logs o artifacts.
2. Probar la restauración de los objetos y metadatos contra un Storage API aislado.
3. Preparar destino Supabase-compatible limpio y comparar catálogo, ACL, extensiones, triggers, roles y políticas de Storage.
4. Ejecutar E2E autenticada de dos dispositivos/cuentas para sincronización, conflictos, cambio de cuenta y tombstones.
5. Investigar los objetos sin referencia sin eliminarlos.
6. Repetir backup/restauración en una ejecución nueva para comprobar reproducibilidad y no depender solo del artifact #3.

La prueba de Storage actual es una recuperación de archivos a filesystem temporal; no presentarla como restauración completa de Supabase Storage. La prueba de Auth usa IDs sintéticos y no recupera identidades reales. La APK sigue bloqueada hasta que las siete etapas alcancen al menos 9/10.

### Continuidad de etapa 1 — Auth y nueva prueba de Storage (2026-12-06)

- Backup cifrado nuevo: run 47607891698, artifact 15970146260, 4.726.864 bytes, retención 90 días hasta 2027-03-06. Incluye public, Auth data dump, roles y Storage privado.
- Auth export probe: run 47607531132, success; confirmó 10 auth.users y 10 auth.identities sin imprimir datos personales, hashes ni tokens.
- Restore del nuevo artifact: run 47607989765, success. Descifrado y SHA256SUMS correctos; 8 objetos de Storage (5.128.956 bytes) restaurados a espejo temporal con hash idéntico; 17 tablas/204 filas restauradas a PostgreSQL 17; 70 constraints, 27 FKs validadas, 21 políticas y RLS 17/17; prueba de aislamiento RLS PASS.
- Auth: 10 users y 10 identities restaurados en una segunda base PostgreSQL 17 desechable, con FK identities.user_id -> users.id y conteos correctos. Es una prueba parcial de datos Auth; no valida GoTrue, login, sesiones, MFA, OAuth, WebAuthn ni JWT.
- CI de calidad: run 47607989718, success.
- Se añadió el job storage-api-restore-test: arranca un stack Supabase local desechable, crea los buckets privados, sube y descarga los objetos por Storage API y compara SHA-256. Run 47608194700 está en curso; no contar este punto como superado hasta que termine en success.

**Puntuación provisional: 7.5/10.** La recuperación del backup, public DB, archivos a filesystem y users/identities parciales ya se ejecuta y verifica sin producción. Para llegar a 9/10 todavía faltan Storage API real, restauración Auth/GoTrue completa, validación de destino Supabase-compatible, E2E autenticada multi-dispositivo y la investigación de los dos objetos sin referencia.


### Corrección de evidencia — 2026-12-06 (migraciones y Auth)

La nota histórica que indicaba 13 migraciones remotas y solo dos SQL locales queda superada por una comparación directa más reciente:

- Supabase remoto: 15 migraciones.
- `main/supabase/migrations`: 15 archivos.
- Versiones y nombres: 15/15 coincidentes exactamente.
- No hay que reconstruir ni inventar las migraciones históricas. La discrepancia queda cerrada a nivel de inventario; la restauración de catálogo en un proyecto Supabase limpio sigue siendo una prueba separada.

Nueva ampliación de Auth:
- Se añadió `scripts/verify_msb_auth_api_restore.mjs`, que consulta el endpoint de configuración GoTrue y pagina `auth.admin.listUsers` sin imprimir datos personales.
- El workflow `.github/workflows/msb-recovery-restore-test.yml` incorpora un job aislado que descifra el backup y trata de importar `auth-data.sql` al esquema Auth de un Supabase local desechable; después contrasta el servicio GoTrue con el conteo restaurado.
- El ensayo se ejecuta en el runner de GitHub; no utiliza la base productiva ni cambia contraseñas, sesiones o identidades en producción.
- Ejecución lanzada: run 47610254461. No declarar recuperación Auth completa hasta que el job termine en success y se inspeccione el resultado.

Estado actual de etapa 1: **8.0/10 provisional**. La prueba de Storage API ya pasó (run 47608803184); el inventario de migraciones está reconciliado; la prueba Auth/GoTrue, el destino Supabase limpio, E2E multi-dispositivo y la investigación de objetos residuales siguen pendientes de evidencia.


### Resultado confirmado del ensayo Auth + recuperación — 2026-12-06

- Run #9: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/actions/runs/47611304531 — **SUCCESS**, 3/3 jobs.
- PostgreSQL 17 aislado: restauración y aislamiento RLS PASS.
- Storage API local: round-trip de 8 objetos / 5.128.956 bytes con SHA-256 PASS; buckets privados.
- Auth: 10 usuarios y 10 identidades importados; GoTrue saludable y `admin.listUsers` devolvió 10/10 usuarios coincidentes.
- CI calidad del mismo commit: run 47611304446 — SUCCESS.
- Límites: aún no se ha demostrado login con contraseñas reales, sesiones/JWT, MFA/OAuth/WebAuthn ni reconstrucción total de un proyecto Supabase limpio.

**Etapa 1: 8.5/10 provisional.** Próximos bloqueadores: E2E realista con dos cuentas/dispositivos en entorno aislado, restauración y comparación de catálogo/plataforma en Supabase limpio, investigación no destructiva de los dos objetos históricos sin referencia y repetición de recuperación desde un backup nuevo. No iniciar APK hasta alcanzar el umbral acordado.

### Continuidad de seguridad de autenticación — Turnstile (2026-12-06)

- Creado en Cloudflare el widget administrado **MSB Auth Protection** para `mi-segundo-cerebro-2e2.pages.dev`, `localhost` y `127.0.0.1`. Sitekey pública integrada en el frontend; el secreto permanece fuera de Git.
- Rama: `feat/turnstile-auth-protection`.
- PR #36: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro/pull/36 (draft; no integrado a `main`).
- `index.html` ahora solicita y envía `captchaToken` a Supabase Auth en registro, inicio de sesión, reenvío de confirmación y solicitud de recuperación; renueva el token de un solo uso y maneja expiración/errores.
- Añadido `test_msb_turnstile_auth.mjs` y conectado al workflow de calidad.
- CI del PR: run 47621796190. Job `pwa-update-checks` SUCCESS; el paso de sintaxis JS inline y el nuevo contrato Turnstile terminaron SUCCESS, igual que las pruebas de estabilidad, backup/restore, sincronización, aislamiento y demás controles del job.
- Job `schema-restore-smoke` estaba aún en curso al registrar esta nota.
- **Pendiente de configuración del propietario:** activar CAPTCHA en Supabase Auth con proveedor Cloudflare Turnstile y guardar el secreto del widget en la configuración Auth de Supabase. El conector Supabase disponible no expone una operación para editar esa configuración; no se ha cambiado producción.
- **Pendiente de validación de extremo a extremo:** una vez guardado el secreto y habilitado CAPTCHA, probar registro, login, reenvío y recuperación con token válido; rechazar token ausente, inválido, caducado y reutilizado; comprobar que los endpoints Auth directos también rechazan solicitudes sin token.
- Turnstile reduce abuso automatizado; no sustituye la protección contra contraseñas filtradas (Pwned Passwords).
- Este trabajo no cambia la puntuación de etapa 1 ni cierra la advertencia de contraseñas filtradas. No desplegar/activar el frontend desde el PR hasta completar la configuración y las pruebas reales.


### Integración de Turnstile a main — 2026-12-06

- El propietario autorizó integrar PR #36 a main para habilitar las pruebas desde la aplicación publicada.
- PR #36 integrado mediante squash: commit `502c9e2e7ba9eeb7e654b8cd3c7e7f74631c11cd`; cambios en `index.html`, `test_msb_turnstile_auth.mjs`, workflow de calidad y esta hoja.
- Antes del merge, CI del head `046e1ef58e87a48eebde20fed6a45c30681c84ee` pasó ambos jobs: `pwa-update-checks` y `schema-restore-smoke`. La prueba de contrato Turnstile y sintaxis JS pasaron.
- Cloudflare API confirma widget `MSB Auth Protection`, modo managed, dominios localhost/127.0.0.1 y el dominio Pages de MSB.
- Context7 confirma que las cuatro llamadas JS usan las firmas actuales de Supabase Auth para `captchaToken`.
- **Pendiente de verificación en producción:** comprobar que CAPTCHA está habilitado y el secreto del widget guardado en Supabase Auth; el conector disponible no permite leer esa configuración. Ejecutar E2E de token válido/ausente/inválido/caducado/reutilizado y los cuatro flujos de Auth.
- No se modifica la puntuación de etapa 1. Turnstile no sustituye Pwned Passwords. El merge habilita pruebas en main; no equivale a demostrar protección de servidor hasta verificar Supabase Auth.


### Repetición de recuperación desde backup fresco — 2026-12-07

- Backup cifrado nuevo: workflow run 47761975698 — SUCCESS. Artifact `msb-encrypted-recovery-47761975698`, ID 16034521886, 4,726,525 bytes; SHA-256 del artifact `25418878149ba610ddae7129e553f11bd6d2cada38c97fa01feb4615162909ba`; retención hasta 2027-03-07. Exportó PostgreSQL/roles, Auth users/identities y Storage privado; checksums/encriptación completados.
- Calidad del commit de backup: run 47761975693, completado SUCCESS.
- Se actualizó el workflow de restauración para usar este artifact fresco y se lanzó la suite completa: run 47762155047. Al registrar esta nota está **in_progress**; incluye PostgreSQL 17, espejo Storage, Supabase local desechable, GoTrue/Auth, comparación de catálogo y E2E sintética de dos cuentas. No declarar aprobada hasta que los tres jobs terminen SUCCESS.
- Calidad del commit que dispara la suite: run 47762155017, en cola al registrar esta nota.
- Auditoría SQL de solo lectura sobre Storage confirma exactamente dos objetos sin referencia: uno en `voice-recordings` (2,605,757 bytes, audio/mp4; creado 2026-11-27 15:43 UTC) y uno en `msb-files` (630,331 bytes, image/jpeg; creado 2026-11-27 15:59 UTC). No se consultaron ni publicaron las rutas.
- Ambos registros tienen owner/owner_id pero esos valores no corresponden a un `auth.users.id` actual; `user_metadata` está vacío. No se puede atribuir con certeza a una cuenta activa ni determinar causa histórica.
- Logs unificados consultados para las ventanas históricas 15:35–15:59 y 16:00–16:24 UTC del 2026-11-27 devolvieron cero eventos. Por tanto no hay evidencia de logs suficiente para reconstruir la carga o la pérdida de metadatos.
- Confirmado también: cero filas huérfanas en `msb_files` y `attachments` (todos los registros tienen objeto Storage). Los dos objetos residuales se mantienen intactos; prohibida cualquier limpieza automática.
- No hubo escrituras en DB productiva ni operaciones sobre objetos Storage productivos durante esta inspección.
- Puntuación etapa 1 permanece **8.5/10 provisional** hasta completar restore run 47762155047 y la prueba E2E real multi-dispositivo/cuenta del propietario.


### Cierre de validaciones automatizadas de recuperación — 2026-12-07 (actualización)

La nota anterior que marcaba el run 47762155047 como `in_progress` queda superada por el resultado final consultado en GitHub Actions:

- **Restore run 47762155047: SUCCESS, 3/3 jobs.**
  - `restore-test`: PostgreSQL 17.12 restaurado en entorno desechable; checksum y estructura verificados; 8 objetos / 5.128.956 bytes comprobados en espejo temporal; Auth IDs y datos públicos restaurados; RLS sintética aprobada.
  - `auth-api-restore-test`: importó 10 usuarios y 10 identidades al Supabase local desechable; GoTrue saludable; `admin.listUsers` coincide con los usuarios restaurados. E2E de dos cuentas sintéticas: ambas acceden a sus propios datos y se rechazan lecturas/escrituras cruzadas.
  - `storage-api-restore-test`: recuperación y round-trip por API de Storage en stack local desechable, con comprobación de integridad; no se tocó Storage productivo.
- **Calidad run 47762467277: SUCCESS, 2/2 jobs.** Pasaron `schema-restore-smoke` y `pwa-update-checks`; las 11 pruebas Python de recuperación y las comprobaciones JS/PWA/sincronización/borrado también pasaron.
- La comparación contra un Supabase local limpio confirmó el catálogo público esperado: 17 tablas, 70 constraints, 27 FKs validadas, 21 políticas públicas y RLS en 17/17 tablas. Esto valida el catálogo restaurado en el stack local, pero no demuestra equivalencia exhaustiva de cada configuración de plataforma, extensión, ACL global o proveedor externo del proyecto productivo.
- La prueba de dos cuentas es automatizada y usa cuentas sintéticas en un único runner/stack local. **No equivale todavía a una prueba de dos dispositivos físicos o navegadores reales** ni valida el comportamiento de red/intermitencia en dispositivos distintos.
- Los dos objetos Storage sin referencia siguen preservados. La investigación no encontró eventos históricos ni identidad propietaria vigente; con la evidencia disponible no es posible atribuirlos ni determinar su causa. No se borraron ni modificaron.
- La repetición desde un backup cifrado recién creado quedó completada: backup run 47761975698, restore run 47762155047. La calidad del commit correctivo también pasó en run 47762467277.

**Estado actualizado de etapa 1:** se consideran superadas las validaciones automatizadas de backup/restauración PostgreSQL, Auth/GoTrue, Storage API, aislamiento sintético de dos cuentas y catálogo MSB en Supabase local. Se mantiene **8.5/10 provisional**: no se aumenta la puntuación hasta completar E2E real en dos dispositivos/navegadores con dos cuentas controladas, validar continuidad de sesión/sincronización/cambio de cuenta/conflictos/tombstones en esa ejecución y cerrar con una decisión documentada de conservar los dos objetos huérfanos (su procedencia no es recuperable con los logs actuales). No tocar producción ni borrar esos objetos para forzar el cierre.


### Mejora de resiliencia de sincronización Realtime — 2026-12-07

- Se adelantó la suscripción Realtime al inicio de la sesión autenticada, inmediatamente después de validar/cargar el perfil y antes de esperar la carga de grabaciones. Esto reduce la ventana en la que podrían ocurrir cambios remotos sin una suscripción activa.
- Se añadió manejo explícito de estados de Supabase Realtime: `SUBSCRIBED`, `CHANNEL_ERROR`, `TIMED_OUT` y `CLOSED`. Los fallos generan reintentos con espera exponencial limitada a 30 segundos; al reconectar se agenda una sincronización de reconciliación para recuperar cambios ocurridos durante la desconexión.
- Los reintentos quedan ligados a una generación de suscripción y al UUID de la cuenta. Al cambiar de usuario se cancela el temporizador y se invalida cualquier callback anterior, evitando que una reconexión de la cuenta anterior reactive su canal.
- Al recuperar conectividad se renueva la suscripción y se programa la reconciliación.
- Se conserva el filtro `user_id=eq.<UUID de la sesión>` para cada tabla escuchada. No se modificaron RLS, datos, Storage, esquema ni producción.
- Se conserva la protección contra bucles: los eventos recibidos mientras corre la sincronización completa no generan otra sincronización inmediata, porque los propios upserts también emiten eventos. La descarga de la ejecución en curso reconcilia el estado remoto; la cobertura de conflictos concurrentes durante esa ventana sigue pendiente de E2E específico.
- **Validación pendiente:** ejecutar CI del PR y pruebas reales en dos dispositivos/navegadores, incluyendo desconexión/reconexión, cambio de cuenta y cambios remotos concurrentes. Esta mejora no demuestra todavía una reducción cuantificada de latencia ni cierra etapa 1. Puntuación se mantiene en **8.5/10 provisional**.


### Optimización incremental de tareas y reconexión nativa — 2026-12-07

- Se separó el evento Realtime de `tasks` de los demás módulos: ahora agenda una reconciliación ligera que ejecuta `cloudDownloadTasks` (incluye el merge local/remoto existente, filtros de tombstones, restauración de evidencias y render). No vuelve a subir tareas ni recorre horarios, exámenes, transcripciones, grabaciones o Biblioteca para cada cambio remoto de tarea.
- La ruta ligera captura el UUID y la generación de contexto de la cuenta, evita solaparse con `cloudSyncAll`, encola cambios recibidos durante una operación activa y libera el bloqueo en `finally`. Si falla, informa el estado y cae a una sincronización completa de respaldo.
- La sincronización completa espera a que termine una actualización ligera; los cambios de tareas que lleguen mientras corre la sincronización completa quedan encolados para una reconciliación posterior. La sincronización completa sigue siendo la ruta para cambios locales y otros módulos.
- Ajuste de reconexión tras revisar documentación actual de Supabase: el cliente Realtime ya reintenta con backoff y vuelve a unir canales tras cortes de red. Se retiró el reintento manual paralelo que podía duplicar canales/reconexiones; MSB observa `SUBSCRIBED` para reconciliar después de conectar o reconectar y registra estados de error sin competir con el mecanismo nativo.
- Se agregó `test_msb_realtime_sync.mjs` y se incorporó a `msb-production-quality.yml` para verificar aislamiento por cuenta, ruta ligera, bloqueo/cola, fallback y uso de reconexión nativa.
- **Pendiente de evidencia:** CI del PR, pruebas de desconexión/reconexión reales y comparación medida de latencia en tablet. No se afirma todavía que el retardo haya desaparecido; la puntuación de etapa 1 sigue en **8.5/10 provisional**. Sin cambios en producción, RLS, esquema ni Storage.


### CI de la optimización Realtime — 2026-12-07

- Workflow run **47861253099: SUCCESS, 2/2 jobs** (`pwa-update-checks` y `schema-restore-smoke`).
- El nuevo chequeo `MSB lightweight Realtime task refresh and reconnect checks: OK` pasó junto con sintaxis JS inline, estabilidad, aislamiento/merge, colas de eliminación/tombstones, Biblioteca, limpieza de voz, manifiesto de esquema y restauración PostgreSQL 17.
- El run anterior 47861082032 falló únicamente en el primer borrador del test por un marcador de fin de bloque incorrecto; se corrigió el test y la ejecución completa posterior pasó. No se ocultó ni se contó el intento fallido como éxito.
- La mejora queda validada por CI automatizado, pero aún no por uso en la app publicada: el PR #38 permanece abierto, sin merge ni despliegue. Falta medir latencia y probar red intermitente en la tablet/navegador con la cuenta del propietario.


### Prueba de comportamiento Realtime (2026-12-07)

- La prueba estática anterior no ejecutaba los callbacks de la aplicación; por tanto, solo demostraba la presencia de protecciones en el código. No debe presentarse como simulación funcional.
- Se añadió `test_msb_realtime_runtime.mjs`, que evalúa el bloque real de sincronización extraído de `index.html` dentro de un entorno Node aislado con un canal Supabase simulado y temporizadores deterministas.
- Casos incluidos: seis suscripciones con filtro por UUID, evento de tareas que dispara solo descarga ligera, eventos de otros módulos que conservan sincronización completa, eventos concurrentes encolados, cambio de cuenta y retirada del canal anterior, callbacks tardíos de cuenta antigua ignorados, fallback cuando falla la descarga ligera y recuperación del listener `online`.
- Se conectó la prueba de comportamiento al workflow `msb-production-quality.yml`. No usa credenciales ni conecta a Supabase productivo; no modifica base de datos, Storage, RLS ni despliegues.
- **Estado al registrar el cambio:** prueba añadida y CI pendiente de ejecutar sobre el head actualizado. No contar los casos como aprobados hasta que GitHub Actions confirme el resultado.
- **Límite explícito:** el canal es simulado; esta prueba valida el comportamiento del código cliente bajo eventos controlados, no la entrega real del servicio Realtime ni la latencia de red en dispositivos físicos. Sigue pendiente la validación real de desconexión/reconexión en tablet y navegador.
- La nota anterior sobre reintentos manuales exponenciales queda superada por la corrección posterior: el cliente Supabase Realtime administra la reconexión nativa; MSB reconcilia al recibir `SUBSCRIBED` y no mantiene un segundo bucle de reintentos.
- La etapa 1 permanece en **8.5/10 provisional**. No se integra ni despliega el PR hasta revisar CI y las pruebas de dispositivo.


### Auditoría inicial del programador principal y corrección de PR #38 — 2026-12-07

**Contexto verificado (evidencia):**
- `main` = `5ec4dd0`; CI de calidad en `main` SUCCESS (`pwa-update-checks`, `schema-restore-smoke`). El check externo **Cloudflare Workers Builds** falla en `main`, #37 y #38 mientras **Cloudflare Pages** pasa; pendiente identificar si existe un proyecto Workers conectado por error (no bloquea Pages, pero ensucia el estado `unstable` de los PR).
- PR abiertos: **#37** (E2E de dos contextos Chromium contra Supabase local desechable) y **#38** (resiliencia Realtime). Ambos 0 commits detrás de `main`, `mergeable=true`, `mergeable_state=unstable`.
- #37: su último restore run 47856112905 tiene `auth-api-restore-test` y `restore-test` SUCCESS, pero `storage-api-restore-test` FAILURE (“Disposable local Supabase stack failed to start”, sin diagnóstico porque el log se descarta). El mismo job pasó en 47854117181 y en `main` (47762155047): probable inestabilidad del arranque del stack local; #37 solo añadió diagnóstico saneado al job de Auth, no al de Storage. Antes de integrar #37: añadir el mismo diagnóstico saneado al job de Storage y repetir.
- Suite local (Node 22 / Python 3) ejecutada en `main` y en la rama de #38: 14/14 y 16/16 pruebas JS + 11 pruebas Python PASS.

**Defectos confirmados en PR #38 (antes de integrarlo):**
1. **Riesgo de pérdida de datos (crítico para etapa 1).** La ruta ligera `cloudRefreshTasksOnly` solo descarga. Si el dispositivo tenía una edición de tarea aún no subida (sincronización pendiente o programada), un evento Realtime de `tasks` (p. ej. otro dispositivo) revertía localmente la edición antes de subirla; la siguiente sincronización subía el valor antiguo. Reproducido ejecutando el código real de #38 con cliente simulado (tarea marcada completada → volvía a pendiente).
2. **Falso error en Biblioteca.** Las dos esperas de `msbRunCloudSyncWhenIdle` solo miraban `cloudSyncBusy`; con #38, si coincidía una actualización ligera, `cloudSyncAll()` devolvía `false` y se mostraba “La sincronización no confirmó un resultado correcto”.
3. `cloudSyncTimer` nunca volvía a `null` tras dispararse (necesario para la guarda de 1).

**Corrección implementada** en la rama `claude/exciting-bell-tj39xu` (parte del head de #38, `b3402df`, sin reescribir su historia):
- `cloudRefreshTasksOnly` delega en la sincronización completa (sube antes de descargar) si hay sincronización pendiente (`msb_sync_state`) o programada.
- `cloudSyncTimer` se libera al dispararse, al cerrar sesión, al borrar la cuenta y al cambiar de cuenta; al cerrar sesión también se cancela la actualización ligera pendiente.
- Las esperas de Biblioteca consideran `cloudSyncBusy || cloudTaskRefreshBusy`.
- Nueva prueba `test_msb_realtime_pending_edits.mjs` (ejecuta el código real de `cloudDownloadTasks`/`cloudRefreshTasksOnly`): falla contra #38 original y pasa con la corrección; añadida al CI. `test_msb_realtime_runtime.mjs` declara explícitamente el estado estable (sin cambios pendientes) que asume.
- Prueba de humo en Chromium local: la página carga sin `pageerror`; los recursos externos (CDN/Supabase/Turnstile) no son accesibles desde el contenedor, así que no es una prueba funcional autenticada.

**Hallazgo de sincronización en producción (solo lectura, sin cambios):**
- La publicación `supabase_realtime` contiene solo `tasks` y `msb_user_state`. La app se suscribe también a `class_schedule`, `study_topics`, `msb_quizzes`, `msb_voice_transcripts` y `msb_files`, que **nunca emiten eventos**. Esos módulos solo se actualizan entre dispositivos al volver a la pestaña, recuperar red, reconectar o editar localmente.
- Según la documentación de Supabase Realtime, los eventos DELETE **no son filtrables**; con el filtro `user_id=eq.<uuid>`, los borrados remotos de tareas no llegan en vivo (se reconcilian por tombstones y sincronización completa; no hay pérdida, pero sí retraso). No se propone escuchar DELETE sin filtro: RLS no se aplica a DELETE y expondría claves primarias de otras cuentas.
- Corrección propuesta (requiere autorización por ser cambio de producción): migración `alter publication supabase_realtime add table public.class_schedule, public.study_topics, public.msb_quizzes, public.msb_voice_transcripts, public.msb_files;`. RLS SELECT existe en las cinco (1 política cada una) y cada suscripción filtra por UUID. Debe ir con migración versionada en `supabase/migrations`, actualización del manifiesto y prueba.
- Catálogo en vivo sin cambios respecto al manifiesto: 17 tablas, RLS 17/17, 21 políticas, 70 constraints, 0 FK sin validar, 0 índices inválidos, 0 buckets públicos.
- Advisors de seguridad (para etapa 2): protección de contraseñas filtradas desactivada; `msb_reserve_ai_usage`/`msb_finish_ai_usage` SECURITY DEFINER ejecutables por `authenticated` (revisar si es intencional); dos tablas de telemetría con RLS sin políticas (acceso solo por funciones; informativo).

**Etapa 1: 8.5/10 provisional (sin cambio).** La corrección elimina un riesgo de pérdida de datos introducido por #38, pero no añade evidencia de dispositivos reales.

**Pendiente, en orden:**
1. CI de esta rama; después decidir con el propietario cómo integrar (PR nuevo que sustituya a #38, o llevar los commits a #38).
2. ~~Autorización para la migración de publicación Realtime (5 tablas).~~ Hecho (ver nota siguiente).
3. Estabilizar `storage-api-restore-test` de #37 (diagnóstico saneado + repetición) antes de integrarlo.
4. E2E real con dos navegadores/dispositivos y dos cuentas controladas: edición offline, reconexión, conflicto, borrado, cambio de cuenta (requiere al propietario o un entorno con acceso a la app publicada).
5. Decisión documentada del propietario de conservar los dos objetos Storage sin referencia.
6. ~~Investigar el fallo de Cloudflare Workers Builds.~~ Diagnosticado (ver nota de despliegue Cloudflare).


### Migración de publicación Realtime aplicada — 2026-12-07

- Autorización del propietario: respuesta “haz lo que creas mejor” a la pregunta explícita sobre esta migración.
- Documentación actual de Supabase (Context7): si una tabla escuchada no pertenece a `supabase_realtime`, el servidor rechaza la suscripción (“Unable to subscribe to changes with given parameters”). MSB usa un canal único con 6 tablas, por lo que la ausencia de 5 tablas pudo invalidar también los eventos de `tasks`. Los logs de Realtime de las últimas 24 h solo muestran replicación de la publicación de broadcast y “Stopping Postgres Changes streaming … no active subscriptions”: compatible con esa hipótesis, pero **no la demuestra**.
- Migración `20261207203944_add_msb_sync_tables_to_realtime_publication` aplicada a producción (idempotente, solo `alter publication … add table`; sin cambios de datos, RLS ni permisos). Verificación posterior en vivo: publicación = `class_schedule, msb_files, msb_quizzes, msb_user_state, msb_voice_transcripts, study_topics, tasks`; 17 tablas, 21 políticas, RLS 17/17; 16 migraciones remotas.
- Archivo local con la misma versión en `supabase/migrations/`. El manifiesto registra la migración como `post_snapshot_migrations` (no altera los conteos de la instantánea del 2026-12-03) y `realtime_publication_tables`.
- `test_msb_schema_manifest.mjs` ahora exige que cada SQL local figure en el manifiesto y que toda tabla escuchada por `index.html` esté en la publicación. Prueba de mutación: al retirar `study_topics` del manifiesto, la prueba falla con el mensaje esperado.
- Reversión, si fuera necesaria: `alter publication supabase_realtime drop table public.<tabla>;` (no afecta datos).
- **Pendiente de evidencia real:** comprobar desde dos dispositivos que un cambio en horarios/temarios/cuestionarios/Biblioteca aparece en el otro sin recargar y que el canal llega a `SUBSCRIBED`. Etapa 1 sigue en **8.5/10 provisional**.


### Despliegue Cloudflare: diagnóstico y hallazgo de exposición — 2026-12-07

- **CI de PR #39 (head `4b237ff`):** `pwa-update-checks` SUCCESS (incluye `test_msb_realtime_pending_edits.mjs` y el manifiesto reforzado), `schema-restore-smoke` SUCCESS, Cloudflare Pages SUCCESS (vista previa `claude-exciting-bell-tj39xu.mi-segundo-cerebro-2e2.pages.dev`).
- **Workers Builds (causa raíz, vía API de Cloudflare):** el Worker `mi-segundo-cerebro` (con assets, sin archivo Wrangler en el repo) tiene un trigger de producción en `main` con `npx wrangler deploy` (10/10 compilaciones recientes correctas) y, para otras ramas, compilaciones de vista previa con `npx wrangler preview`, que fallan siempre: “Your Wrangler configuration is missing a `previews` block”. Corrección de la nota anterior: el fallo atribuido a `main` provenía de la rama de trabajo que apuntaba al mismo commit; `main` no falla. Decisión del propietario: desactivar las vistas previas de Workers en ramas que no son de producción (recomendado; Pages ya genera vistas previas) o añadir `wrangler.jsonc` con `previews: {}` y un directorio de assets explícito.
- **Hallazgo de seguridad (etapa 2, severidad media):** Pages publica la raíz completa del repositorio (`build_command` y `destination_dir` vacíos) y el Worker también sirve assets sin configuración. Quedan públicos `docs/` (hoja maestra y runbook de recuperación), `supabase/recovery/` (instantánea DDL con políticas y funciones de producción), pruebas, workflows, scripts y las 28 versiones HTML antiguas. Escaneo de archivos versionados: **no se encontraron secretos** (sin claves service_role, privadas ni tokens). No se pudo verificar por HTTP porque el proxy del contenedor bloquea `pages.dev`; la conclusión se basa en la configuración devuelta por la API.
- **Corrección propuesta (etapa 2, requiere autorización por cambiar el despliegue):** publicar solo los archivos de la app (`index.html`, `sw.js`, `manifest.webmanifest`, `_headers`, iconos, `robots.txt`) desde un directorio de salida dedicado, ajustar Pages y el Worker a ese directorio y verificar con pruebas que `docs/`, `supabase/`, `scripts/` y pruebas responden 404. Comprobar antes qué versiones HTML antiguas siguen enlazadas o en uso.


### Publicación restringida a los archivos de la app — 2026-12-07

Autorización del propietario: “tienes mi permiso para cualquier cambio actual o futuro”.

- **Antes (evidencia HTTP real vía Cloudflare Browser Rendering):** `https://mi-segundo-cerebro-2e2.pages.dev/docs/MSB_EXECUTION_ROADMAP.md` devolvía la hoja maestra completa a cualquier visitante. El Worker `mi-segundo-cerebro` (workers.dev) publicaba igualmente la raíz del repositorio.
- **Cambio en el repositorio:** `scripts/build_public.sh` genera `dist/` con una lista explícita de 14 archivos (`index.html`, `sw.js`, ambos manifiestos, `_headers`, `robots.txt`, iconos). `wrangler.jsonc` define el Worker como solo assets (`./dist`) e incluye `previews: {}`. `dist/` en `.gitignore`. `test_msb_public_build.mjs` (en CI) comprueba que todo recurso referenciado por `index.html`, `sw.js` y los manifiestos está publicado, que no se publica nada interno y que las copias son idénticas; prueba de mutación verificada.
- **Excluidos deliberadamente de la web:** `demo` y las 28 versiones HTML antiguas. Son copias antiguas de la app conectadas a la base productiva con lógica de sincronización anterior (riesgo de integridad). Siguen en Git.
- **Cambio en Cloudflare:** Pages `build_command = bash scripts/build_public.sh`, `destination_dir = dist`. Worker Builds: mismo comando de build en producción, en la configuración base de vistas previas y en las 50 vistas previas existentes; los comandos de despliegue no cambian.
- **Verificación:** vista previa de Pages `a7839b00` desplegada desde `dist` (13 assets; las vistas previas de Pages están protegidas por Cloudflare Access). Vista previa del Worker (build `0dfe5e54`) **SUCCESS** por primera vez; por HTTP real sirve la app (`MSB · Mi Segundo Cerebro 7.3.7`) y `/docs/MSB_EXECUTION_ROADMAP.md` responde `Not found`.
- **Pendiente:** fusionar en `main` (la configuración nueva de producción requiere el script) y repetir la comprobación HTTP sobre el dominio de producción.

### Validación E2E de dos contextos Chromium y corrección de CI — 2026-12-07

- Corregido el job `auth-api-restore-test`: cada job de GitHub Actions es una máquina independiente; Playwright/Chromium no quedaban instalados en Auth al estar instalados únicamente en Storage. La dependencia se incorporó al job correcto.
- El primer reintento encontró además que el stack local Supabase Auth no arrancaba con el conjunto de servicios predeterminado. Se redujeron servicios no necesarios para Auth y se añadieron diagnósticos de arranque sanitizados. Chromium se instala después de validar GoTrue, para no competir por recursos durante el arranque.
- Commit validado: `93b784c1c44a2df6f6b6dd7fdb378502a0951985`, PR #37.
- Restore run 47854117181: **SUCCESS, 3/3 jobs**:
  - PostgreSQL restore: SUCCESS.
  - Storage API restore: SUCCESS.
  - Auth API restore: SUCCESS; 10 usuarios y 10 identidades importados en Supabase local desechable; GoTrue saludable y conteo admin coincidente.
  - Catálogo MSB: 17 tablas, 70 constraints, 27 FKs validadas, 21 políticas y RLS 17/17.
  - Prueba Chromium de dos contextos independientes: **PASS**. Dos usuarios sintéticos autenticados por separado; persistencia de sesión/datos tras reload; aislamiento de lectura entre cuentas; rechazo de escritura con owner falsificado; cierre de sesión en A no afecta sesión B.
- Calidad run 47854117250: **SUCCESS, 2/2 jobs** (`pwa-update-checks` y `schema-restore-smoke`).
- Toda la prueba usa un Supabase local desechable y cuentas sintéticas. No se modificó producción.
- Los dos objetos Storage históricos sin referencia permanecen preservados. Decisión operativa: conservarlos sin alterar ni exponer rutas hasta disponer de evidencia de procedencia o una política de retención aprobada; los logs históricos consultados no permiten atribuirlos.
- **Límite restante:** la prueba Chromium no es una prueba del flujo completo de sincronización de la aplicación MSB entre dos dispositivos físicos ni cubre conflictos/tombstones bajo desconexión real. Se necesita una validación final de la app desplegada con dos cuentas/dispositivos controlados y continuidad de sincronización.
- La puntuación de etapa 1 se mantiene en **8.5/10 provisional** hasta cerrar esa validación de aplicación real y documentar el resultado. No se ha fusionado PR #37 ni desplegado a producción.

## Eliminaciones entre dispositivos que reaparecían — corrección (2026-12-07)

**Etapa 1 · criterio "eliminaciones que no reaparecen".** Diagnóstico sobre el código de `main` (7edc0c6), confirmado con una prueba que falla contra esa versión:

- **Resurrección en la nube:** `cloudSyncAcademicData` y `cloudSyncExtendedData` hacían `upsert` de *todos* los registros locales (horarios, temarios, exámenes, transcripciones, metadatos de Biblioteca). Si el dispositivo A eliminaba un registro, el dispositivo B lo volvía a crear en la nube en su siguiente sincronización y A lo recibía de nuevo.
- **Copias fantasma locales:** `cloudDownloadTasks` y `msbMergeAcademicRecords` conservaban localmente cualquier registro ausente de la nube, incluso los que ya habían estado en ella (tareas con `cloudId`), por lo que la eliminación hecha en otro dispositivo nunca desaparecía en éste.
- **Lecturas sin paginar:** las descargas no paginaban; con más filas que el límite de PostgREST se habría trabajado con listas truncadas.

**Corrección (semántica documentada: la eliminación gana):**

- Un registro "ya sincronizado" (`cloudId` o `cloudSynced:true`, marcado solo cuando la nube lo confirma) se **actualiza** (`UPDATE … RETURNING`) en lugar de `upsert`. 0 filas actualizadas = otro dispositivo lo eliminó → se retira localmente y no se recrea, aunque tuviera una edición local pendiente.
- Los registros que nunca llegaron a la nube (creados sin conexión) se siguen subiendo con `upsert`.
- Al fusionar, un registro ya sincronizado que no aparece en la lista remota **completa** se retira. En Biblioteca también se libera su original en caché local (solo si su propietario es la cuenta actual).
- `msbSelectAllRows` lee por páginas con `count:'exact'` y avanza por filas recibidas. Si la lista llega incompleta lanza un error y no se elimina nada localmente.
- Restaurar un respaldo quita `cloudId`/`cloudSynced`/`cloudAttachmentPath` de los registros importados (`msbDetachBackupRecordFromCloud`), de modo que lo restaurado se vuelve a crear en la nube en vez de confundirse con una eliminación remota.
- Verificado en producción (solo lectura): las seis tablas tienen política RLS `FOR ALL` del propietario, por lo que `UPDATE … RETURNING` devuelve la fila y "0 filas" significa realmente "eliminada".
- **Transición:** exámenes, transcripciones y archivos locales sin marca `cloudSynced` (datos anteriores a esta versión) usan `upsert` una última vez y quedan marcados en esa misma sincronización. Las tareas, horarios y temarios ya usaban `cloudId`, así que quedan protegidos de inmediato.

**Pruebas:**

- Automatizadas: nueva `test_msb_cross_device_deletions.mjs`, añadida a CI. Ejecuta el código real de sincronización en dos contextos aislados que comparten una nube simulada en memoria con un límite de 3 filas por respuesta. Cubre:
  - paginación;
  - eliminación en A con edición pendiente en B para los seis módulos;
  - creación sin conexión que sí se sube;
  - convergencia de A;
  - restauración de respaldo que recrea;
  - una lista truncada que no borra nada.
- Mutación: la misma prueba **falla** contra `index.html` de `main` ("B no debe recrear el horario eliminado en A"). Esta prueba además destapó un fallo en la primera versión de la paginación (saltaba filas si el servidor limitaba a menos de 1000), ya corregido.
- Se actualizaron sin debilitar `test_msb_sync_merge.mjs`, `test_msb_realtime_pending_edits.mjs` y `test_msb7_static.mjs`. Suite local completa en verde.
- Simuladas/real: sin pruebas en dispositivo real todavía.

**Pendiente:** E2E con la app real en dos contextos Chromium contra Supabase local (Realtime, desconexión/reconexión, eliminación, cambio de cuenta) y la prueba del propietario en dos dispositivos. Las eliminaciones remotas siguen llegando en la siguiente sincronización completa, no en vivo: Realtime no filtra DELETE por usuario y se descartó escuchar eliminaciones sin filtro por privacidad.

**Etapa 1: 8.5/10 provisional (sin cambio)** hasta disponer de la evidencia E2E y de dispositivo real.

## Validación de la aplicación real en dos navegadores, bucle de sincronización y avisos privados (2026-12-07)

**Tipo de prueba: automatizada con la APLICACIÓN REAL** (`dist/index.html` publicado, Chromium/Playwright) contra un **Supabase local y desechable** (Auth, PostgREST, Realtime, Storage).
- El Supabase local se construye con el esquema `public` del respaldo cifrado (solo `schema.sql`; el resto del respaldo se borra antes de arrancar: **ningún usuario ni dato real**), más las migraciones del repositorio y un fixture idempotente de publicación Realtime/Storage.
- La URL y la clave se reemplazan una sola vez. Todo host externo se bloquea y se registra; la prueba falla si se intenta contactar `*.supabase.co`.
- Script: `scripts/e2e_msb_real_app_sync.mjs`. Job de CI: `app-real-sync-e2e` en `msb-recovery-restore-test.yml`.
- **No es una prueba en dispositivos físicos**; esa sigue pendiente del propietario.

**Escenarios (14/14 PASS en el commit 23dbe45, run 47925…/job 146999409880):**
1. Inicio de sesión real en dos dispositivos de la misma cuenta.
2. Alta → otro dispositivo en vivo: 1,6 s.
3. Edición → 0,9 s.
4. Horario → 1,4 s.
5. Sin conexión: tareas creadas y editadas sin red, con cambios simultáneos en el otro dispositivo; al reconectar no se pierde nada (subida en 0,6 s; convergencia en 0,8 s).
6. Eliminación en A mientras B está sin conexión y con una edición pendiente de ese registro: **no reaparece** ni en la nube ni en B (tareas y horarios).
7. Eliminación con ambos en línea: 0,9 s.
8. **Eliminación del último horario: 1,6 s** (requiere el aviso privado; antes solo llegaba con la sincronización periódica de 30 s).
9. Segunda cuenta independiente:
   - Bob no ve datos de Alice.
   - RLS rechaza leer, insertar en nombre de otro, actualizar y borrar filas ajenas desde el cliente de la app.
   - **Bob no puede suscribirse al tema privado de Alice** (rechazado y 0 mensajes recibidos).
10. Cambio de cuenta en el mismo navegador sin mezclar ni subir datos ajenos.
11. Persistencia tras recargar.
12. **0 escrituras en 20 s de reposo** en cada dispositivo.
13. Ninguna petición hacia producción (solo se bloquearon tesseract y la telemetría del Worker).

**Defectos encontrados con esta prueba y corregidos:**
- **Bucle de sincronización por reescritura total.** Cada sincronización completa reescribía TODAS las filas (tareas, horarios, temarios, exámenes, transcripciones, Biblioteca) y resolvía la materia de cada una, aunque nada hubiera cambiado. En producción, a las 15:00 UTC se registraron 470 PATCH de `tasks` y 554 lecturas de `subjects` en una hora.
  - Con Realtime activo en esas tablas, cada reescritura generaba eventos (también para el propio dispositivo) que disparaban otra sincronización.
  - Evidencia: con el código anterior y los avisos activos, el dispositivo 2 nunca quedó en reposo (job 146998352989).
  - Corrección: huella `cloudKey` del contenido confirmado en la nube; lo que no cambió no se escribe. Prueba unitaria: una sincronización sin cambios hace 0 escrituras; una edición, exactamente 1; recibir una edición, 0. Falla contra el código anterior.
  - **Riesgo actual en producción:** el cliente desplegado sigue reescribiendo todas las filas en cada sincronización. Fusionar #40 lo elimina.
- **Eliminaciones que no llegaban en vivo.** Postgres Changes no filtra DELETE ni les aplica RLS (documentación oficial de Supabase).
  - Corrección: migración `20261208000634_msb_private_account_change_broadcast.sql` (aplicada el 2026-12-08, ver abajo).
    - Un trigger envía `{table, op}` (sin datos ni identificadores) con `realtime.send` al tema privado `msb-user:<uuid>`.
    - Una política SELECT en `realtime.messages` limita cada usuario a su propio tema; no hay política de publicación desde el cliente.
    - Un fallo del aviso nunca revierte la escritura.
  - El cliente se suscribe además a ese canal privado. Es compatible hacia atrás: si el servidor lo rechaza, siguen el canal anterior y la sincronización periódica.
  - El manifiesto la registra como `pending_production_migrations` con su delta de inventario (+1 función, +7 triggers, +1 política de realtime). Tras aplicarla hará falta una instantánea nueva.
- **CI:** las listas `--exclude` usaban nombres que Supabase CLI 3.5 ignora en silencio (`mail`, `pooler`, `functions`), por lo que arrancaban mailpit, supavisor y edge-runtime. Eso provocó límites de descarga del registro y una colisión de puertos en `auth-api-restore-test`. Corregido; la prueba valida cada nombre.

**Estado de la Etapa 1: 8.8/10 (sube desde 8.5, con evidencia de la app real).** Para cerrar ≥ 9/10 falta:
1. Aplicar la migración de avisos privados en producción y verificarla (requiere autorización).
2. Fusionar #40 con todos los checks en verde.
3. Prueba del propietario en dos dispositivos físicos (misma cuenta) y con una segunda cuenta.

### Migración de avisos privados aplicada en producción (2026-12-08, autorizada por el propietario)
- Aplicada vía Supabase MCP. Versión remota `20261208000634`; el archivo del repositorio se renombró para que coincida exactamente con el historial remoto.
- Estado previo comprobado: 7 funciones, 3 triggers, 0 políticas de realtime.
- **Verificación en vivo (solo lectura):**
  - 8 funciones y 10 triggers públicos (los 7 nuevos activos en las 7 tablas sincronizadas).
  - Función `SECURITY DEFINER` con `search_path=''` y sin EXECUTE para `anon` ni `authenticated`.
  - Una sola política `SELECT` para `authenticated` en `realtime.messages`, limitada a `msb-user:<auth.uid()>`.
  - Sin hallazgos nuevos del asesor de seguridad (siguen solo los pendientes de la Etapa 2).
- **Prueba funcional en producción dentro de una transacción revertida:** una actualización sin cambios de una tarea generó exactamente 1 mensaje privado en el tema `msb-user:` con solo `{table, op}`. Todo se revirtió (ningún dato modificado).
- Manifiesto: la migración pasa a `post_snapshot_migrations` con `inventory_delta` y `verified_live`. La prueba del manifiesto exige ahora que lo verificado en vivo sea igual a la instantánea más los deltas acumulados, y que el historial remoto cuadre (comprobado con mutación: un recuento incorrecto de triggers falla).

### PR #40 fusionado y desplegado (2026-12-08, autorizado por el propietario)
- Fusionado (squash) como `f824e3e`, fijado al commit `c6f7f58` con todos los checks en verde.
- Checks en `main`, todos en verde: restore-test, schema-restore-smoke, auth-api-restore-test, storage-api-restore-test, app-real-sync-e2e, pwa-update-checks, MSB production quality, Cloudflare Pages, Workers Builds, Supabase Preview.
- Producción comprobada: `mi-segundo-cerebro-2e2.pages.dev` y `mi-segundo-cerebro.cristiandanielrdgz02.workers.dev` sirven el cliente nuevo (canal privado `msb-user:` y huellas `cloudKey`).
- **Etapa 1: 9.0/10.** Integridad de eliminaciones, bucle de sincronización, avisos privados y aislamiento entre cuentas quedan demostrados con pruebas automatizadas sobre la app real y verificados en producción.
- **Pendiente para subir de 9.0:**
  - Prueba del propietario en dos dispositivos físicos (aún no hay evidencia en dispositivos reales).
  - Confirmar en los registros de producción que desaparecen las ráfagas de PATCH una vez que los clientes cargan la versión nueva.

### Etapa 2 — auditoría de privilegios y endurecimiento (2026-12-08)

**Auditoría directa de producción (solo lectura):**
- RLS estaba activo en las 17/17 tablas públicas y las políticas académicas limitaban las filas por `auth.uid()`.
- Ambos buckets de Storage son privados; sus políticas filtran por la primera carpeta = UID autenticado.
- Hallazgo importante: `authenticated` tenía `MAINTAIN`, `TRUNCATE`, `REFERENCES` y `TRIGGER` en 12 tablas públicas. RLS no controla `TRUNCATE` ni `MAINTAIN`; esos privilegios no son necesarios para el cliente web.
- Los privilegios por defecto de `postgres` y `supabase_admin` concedían permisos amplios sobre tablas, secuencias y funciones a `anon` y `authenticated`; las funciones además heredaban `EXECUTE` de `PUBLIC`. El rol de migración disponible no es miembro de `supabase_admin`, por lo que no puede cambiar los defaults de ese propietario.
- Las funciones `msb_reserve_ai_usage` y `msb_finish_ai_usage` son `SECURITY DEFINER`, pero el Worker las invoca con el JWT del usuario. Sus cuerpos validan `auth.uid()`, limitan la acción de reserva y filtran el cierre por `user_id = auth.uid()` y estado reservado. Se conserva su ejecución para `authenticated`; se revoca la ejecución de las demás funciones públicas a clientes.
- Las tablas de telemetría no tienen políticas RLS, pero tampoco conceden acceso directo a `authenticated`; el Worker las usa mediante el secreto de servicio y un límite por usuario.

**Corrección integrada y aplicada (PR #41, commit `e97b93f`, migración remota `20261208004512`):**
- Migración `20261208004512_msb_restrict_public_schema_privileges.sql`: retira `MAINTAIN/TRUNCATE/REFERENCES/TRIGGER` de los roles cliente; revoca `EXECUTE` de funciones públicas a `PUBLIC`, `anon` y `authenticated`, reotorgando solo los dos RPC de cuota; cierra los privilegios por defecto de futuras tablas, secuencias y funciones creadas por `postgres`.
- CI PR #41: `pwa-update-checks` SUCCESS y `schema-restore-smoke` SUCCESS en ejecución `47956416496`. Prueba transaccional en producción con ROLLBACK: PASS. Tras aplicar la migración, verificación en vivo: cero grants elevados en las 17 tablas; CRUD preservado en las 7 tablas principales; solo los dos RPC de cuota siguen ejecutables por authenticated; defaults de postgres = 0 grants amplios.
- No se modifican filas, políticas RLS, Storage ni secretos.

**Auditoría del Worker Cloudflare `msb-ai-api`:**
- Los secretos de proveedores y `SUPABASE_SERVICE_ROLE_KEY` están ligados como `secret_text`; no se mostraron sus valores.
- Las rutas funcionales pasan por autenticación Supabase; `/admin/stats` comprueba el rol en `msb_admins`; `/account/delete` opera sobre el UID del token verificado.
- CORS restringe al dominio de producción y previews HTTPS del proyecto; los cuerpos tienen límites y las llamadas externas usan timeout.
- No se encontró validación server-side de Turnstile en el Worker de IA. Las operaciones dependen de sesión Supabase y cuota mensual por usuario.
- Observabilidad del Worker tiene logs activos, pero trazas desactivadas. Cloudflare informa `enforce_twofactor=false`; no se activó para evitar bloquear el acceso sin comprobar antes el segundo factor.
- No se pudo certificar el escaneo de secretos del historial GitHub ni la protección contra contraseñas filtradas de Supabase Auth. Esta última sigue pendiente.
- La CSP no se activó: el HTML usa scripts inline y servicios externos; una política restrictiva sin hashes/nonces podría romper login, Turnstile, Supabase y la app.

**Limitación restante:** permanecen 24 entradas de privilegios por defecto propiedad de `supabase_admin`; el rol `postgres` del conector no puede cambiarlas (no es miembro de ese rol). También siguen pendientes protección contra contraseñas filtradas, 2FA, escaneo de secretos del historial y revisión completa de XSS/CSP. Etapa 2 continúa abierta.

### Verificación independiente del PR #41 (2026-12-08)
- **Confirmado en producción (solo lectura):**
  - `authenticated` conserva únicamente SELECT/INSERT/UPDATE/DELETE en las tablas de la app; las de cuotas, admins y entitlements quedan solo en lectura.
  - Solo `msb_reserve_ai_usage` y `msb_finish_ai_usage` son ejecutables por `authenticated`.
  - Ninguna política RLS invoca funciones públicas, y el cliente no llama a RPC directamente, por lo que revocar EXECUTE no rompe consultas.
  - Los triggers de avisos privados siguen funcionando: no requieren EXECUTE del rol que escribe.
- **Defecto encontrado: Supabase Preview falló en `main`** con "Remote migration versions not found in local migrations directory".
  - La migración se aplicó dos veces en producción (versiones `20261208004500` y `20261208004512`, SQL idéntico según `supabase_migrations.schema_migrations`; es idempotente).
  - El commit `2dc4388` borró el archivo `…004500` del repositorio.
  - **Corrección:** restaurado el archivo exactamente como estaba, registrado en el manifiesto y corregido el recuento remoto de 004512 (19, no 18). Historial local = remoto: 19/19. No se tocó producción.
- **Brecha de CI corregida:** PR #41 no ejecutó la prueba de la app real (`app-real-sync-e2e`) porque el workflow no se activaba con cambios en `supabase/migrations/**` ni en el manifiesto. Ahora sí, para que cualquier cambio de privilegios se pruebe con login, CRUD, Realtime y aislamiento reales.
- **Nota operativa:** los privilegios por defecto de `postgres` ya no conceden acceso a tablas nuevas. Cada migración futura que cree una tabla debe incluir su `GRANT` explícito y su RLS.

### Continuación de auditoría de seguridad (2026-12-08)

- **CI de main confirmado en verde:** ejecución 47956706979, commit e334a16b84862e5bc6fd94a596ac49cfb553ad26. pwa-update-checks y schema-restore-smoke completaron SUCCESS; todas las etapas del job PWA, incluida la prueba de comportamiento Realtime, aislamiento, tombstones y recuperación, terminaron correctamente.
- **Revisión estática dirigida de DOM/XSS en index.html (320,875 bytes; 3,937 líneas):** se localizaron 39 asignaciones/uso de sinks innerHTML, document.write y equivalentes. Los casos revisados usan texto fijo, nodos DOM con textContent, o escape explícito (escapeHtml, escapeCalendarText, escapeOcrHtml) para datos dinámicos; los nombres de tareas, materias, transcripciones y preguntas se insertan mediante textContent o propiedades de formulario. No se identificó un vector XSS explotable en esta pasada estática dirigida. **No equivale a fuzzing dinámico ni a auditoría completa**; quedan por probar payloads maliciosos en todos los campos y revisar los flujos de importación/IA.
- document.write solo elige entre dos rutas de manifiesto constantes según el hostname; no concatena datos proporcionados por el usuario.
- **Cabeceras actuales (_headers):** nosniff, Referrer-Policy: strict-origin-when-cross-origin, X-Frame-Options: DENY y Permissions-Policy limitada. No están configurados HSTS ni CSP. No se añadió CSP/HSTS a ciegas: falta probar compatibilidad con scripts inline, Supabase Auth, Turnstile y previews antes de aplicar una política que pueda bloquear login o funciones.
- **Protección contra contraseñas filtradas:** la documentación oficial vigente indica que se configura en Auth settings del Dashboard y que está disponible en Pro o superior. El conector Supabase disponible no expone una operación para modificar esa configuración de Auth; no se cambió ni se afirma que esté habilitada. Hallazgo del asesor sigue activo.
- **Acceso administrativo pendiente:** siguen sin resolverse los 24 ACL por defecto pertenecientes a supabase_admin; el rol postgres disponible no puede modificarlos. No se intentó elevar privilegios ni alterar el rol.
- **2FA de Cloudflare:** enforce_twofactor=false; se conserva sin cambios porque es una configuración de cuenta que podría bloquear acceso si el propietario no tiene segundo factor configurado.
- **Puntuación de etapa 2:** se mantiene en **8.0/10 provisional**. El CI verde y la revisión estática mejoran la evidencia, pero no cierran los tres bloqueos de plataforma ni el escaneo completo del historial Git. No avanzar a etapa 3 todavía.
### Etapa 2 — dependencias externas, XSS, secretos y Turnstile (2026-12-08)

**1. Scripts externos fijados con Subresource Integrity (SRI). Tipo de prueba: automatizada + navegador real (Chromium) contra los CDN reales.**
- `supabase-js` pasaba de `@2` flotante a `2.120.0`, y `tesseract.js` de `@5` a `5.1.1`. Ahora ambos llevan `integrity` sha384, `crossorigin="anonymous"` y `referrerpolicy="no-referrer"`. Los hashes se calcularon de los paquetes npm y coinciden byte a byte con lo que sirve jsdelivr.
- **Hallazgo adicional:** el cargador bajo demanda de lectores de documentos (pdf.js 3.11.174, mammoth 1.8.0, jszip 3.10.1, xlsx 0.18.5, desde cdnjs) inyectaba scripts **sin integridad**.
  - Ahora solo acepta URLs de una lista cerrada (`MSB_EXTERNAL_SCRIPT_INTEGRITY`) con sha512; los hashes coinciden con la API SRI oficial de cdnjs.
- Comprobado en Chromium:
  - los 6 scripts cargan con su hash;
  - un hash alterado bloquea el script ("Failed to find a valid digest");
  - una URL fuera de la lista se rechaza ("Lector no autorizado").
- Nueva prueba `test_msb_sri.mjs` (en CI): exige versión exacta, integridad y CORS en todo script externo y en la lista dinámica. Verificada con mutación.
  - La E2E de la app real comprueba que su bundle local coincide con el hash fijado; el job instala `supabase-js@2.120.0`.
- Excepción documentada: `api.js` de Turnstile se carga sin SRI porque Cloudflare exige su URL oficial sin versión.
- Riesgos residuales:
  - `pdf.worker.min.js` se carga como worker, al que el navegador no aplica SRI.
  - `xlsx 0.18.5` tiene avisos conocidos (contaminación de prototipo y ReDoS al leer archivos manipulados). Solo procesa archivos que el propio usuario sube; la versión corregida no está en cdnjs. Pendiente: alojarla en el propio dominio.

**2. Auditoría XSS de `index.html`. Tipo: estática + revisión manual.**
- 39 sinks revisados (38 asignaciones `innerHTML` y 1 `document.write`): todo dato de usuario, nube, IA u OCR pasa por `escapeHtml`, `escapeCalendarText` o `escapeOcrHtml`. Lo no escapado es numérico o sale de listas internas fijas (`calendarTypeClass`, `recordMode`, tipos de tarea).
- Sin `eval`, `new Function` ni `insertAdjacentHTML`; el único `document.write` usa dos constantes.
- Las URLs asignadas son `blob:` locales, URLs firmadas de Storage o `data:image` validadas con expresión regular antes de abrirse.
- El endpoint de IA es una constante (no configurable desde `localStorage`).
- **Sin vulnerabilidades XSS encontradas.**
- Pendiente: CSP. Requiere mover scripts inline a hashes o nonces; se hará con pruebas en navegador para no romper el login.

**3. Secretos en el historial de Git. Tipo: escaneo automatizado, sin imprimir valores.** Primera pasada: 874 commits disponibles localmente; segunda, después de traer las 56 ramas remotas: 889 commits. 0 secretos en ambas (detalle en `docs/MSB_STAGE2_SECURITY_AUDIT_2026-12-08.md`).
- No hay claves `service_role`, `sb_secret`, de proveedores de IA, tokens de GitHub o Cloudflare, claves privadas, secretos de Turnstile ni URLs de Postgres con contraseña.
- Solo aparece la clave publicable de Supabase, que es pública por diseño.
- Los 58 aciertos genéricos de "password" son el atributo HTML `current-password` y un prefijo de contraseña sintética de la E2E.
- (No se pudo ejecutar `gitleaks`: la política del entorno no permite ejecutar binarios descargados. Se usó un escáner propio con las mismas familias de patrones.)

**4. Turnstile en el servidor. Tipo: sondeo real a producción con un correo inexistente, sin crear nada.**
- **Ya se valida en el servidor.** Supabase Auth rechaza el inicio de sesión sin token (`captcha_failed: no captcha_token found`) y con un token falso (`invalid-input-response`, el código de verificación de Cloudflare).
- Registro, inicio de sesión y recuperación pasan por esa verificación.
- El Worker de IA responde 401 sin sesión o con un JWT falsificado en `/transcribe`, `/admin/stats`, `/account/delete` y `/telemetry`, y no concede CORS a orígenes ajenos.
- Como toda llamada a la IA exige una sesión obtenida tras Turnstile, más la cuota mensual por usuario, **no se añade Turnstile por petición**: los tokens son de un solo uso y añadirían fricción sin reducir el riesgo.

### Etapa 2 — CSP, límites de voz y revisión de configuración (2026-12-08, sesión Claude)

**Hecho y comprobado (local, sin desplegar):**
- `_headers` publica una **CSP aplicada** (no solo informativa): `default-src 'self'`, solo los orígenes que la app usa (proyecto Supabase http/wss, Worker de IA, cdnjs, jsDelivr, Turnstile, datos de Tesseract), `object-src 'none'`, `base-uri`/`form-action 'self'`, `frame-ancestors 'none'`, sin `'unsafe-eval'` (solo `'wasm-unsafe-eval'` para OCR). Añade HSTS de 1 año y `Cross-Origin-Opener-Policy`.
  - Se mantiene `'unsafe-inline'` en scripts porque la app es un único HTML con scripts y manejadores en línea; aun así se bloquean scripts de otros dominios y la exfiltración a hosts no listados. Quitarlo exige mover el JavaScript a archivos y queda como mejora futura.
  - Prueba en Chromium con la CSP aplicada: cargan JSZip, Mammoth, XLSX, pdf.js (con worker), Tesseract (OCR real "HOLA 2026"), Turnstile y supabase-js; un script y un `fetch` a un dominio ajeno quedan bloqueados.
  - `test_msb_security_headers.mjs` (en CI) rechaza comodines, `http:`, `unsafe-eval`, orígenes no justificados y directivas debilitadas. Prueba de mutación: 7/7 detectadas.
  - El E2E de la app real sirve la CSP publicada y falla ante cualquier violación. 16/16 escenarios correctos con la CSP activa. Mutación: quitar el origen `wss` hace fallar el E2E.
- Bucket `voice-recordings`: no tenía límite de tamaño ni de tipo. Migración `20261208042700_msb_voice_bucket_limits.sql` **aplicada en producción el 2026-12-08** (verificado: bucket privado, 50 MB, `audio/*`; 1 objeto existente conservado) (50 MB y `audio/*`), registrada en el manifiesto. Probada contra la API de Storage local: audio aceptado; HTML y binarios rechazados (415); carpeta ajena rechazada.
- **Defecto funcional corregido:** la grabadora usaba el bitrate por defecto de Chromium (121 kbps medidos). Las clases de más de ~55 min ya superaban el límite de 50 MB del plan y las de más de ~22 min el de 20 MB de transcripción. Ahora pide 32 kbps (medido 32 kbps en el E2E): ~4,8 h y ~1,9 h respectivamente.
- Nuevo escenario E2E de grabación de voz con micrófono simulado: objeto privado en Storage, fila en `voice_recordings`, bitrate ≤ 48 kbps y escritura en carpeta ajena rechazada.
- Revisión de configuración (solo lectura) en `docs/MSB_STAGE2_CONFIG_REVIEW_2026-12-08.md` (rama local `claude/msb-stage2-config-report`):
  - GitHub: secret scanning, push protection y Dependabot desactivados; `main` **sin protección de rama ni rulesets**.
  - Cloudflare: 2FA desactivada; 1 miembro; R2 no habilitado.
  - Supabase: buckets privados y políticas por propietario (`auth.uid()`); las RPC `SECURITY DEFINER` de cuota usan `auth.uid()` y `search_path` fijo.

**Pendiente del propietario (bloquea 9/10):**
1. 2FA en Cloudflare y exigirla en la cuenta (H1).
2. Ruleset de `main`: PR obligatorio, checks requeridos y sin force-push (N1).
3. Secret scanning y push protection (M1).
4. Backups fuera del repositorio público (H2).
5. Fusionar #44, #45 y #43 para desplegar la CSP y el bitrate de voz (la migración de voz ya está aplicada).

**Puntuación de etapa 2:** **7.5/10**. Los controles técnicos de código (CSP, límites de Storage y bitrate) están probados pero sin desplegar. Al desplegarlos junto con #44 y #45 sube a ~8.0; con los pasos 1–3 del propietario, a ~8.5–9.0; con el 4, a ≥ 9.0.

### Etapa 2 — reconciliación tras fusionar el PR #43 (2026-12-08)
- **Hecho y comprobado en producción:**
  - El PR #43 se fusionó en `main` (`5335961`), con el commit del #44 incluido.
  - La CSP, HSTS, COOP, el SRI y el bitrate de voz de 32 kbps están publicados. Prueba en Chromium contra producción: 0 violaciones CSP, librerías, OCR y Turnstile operativos.
  - La migración `20261208042700` coincide byte a byte con el historial remoto (md5 de las sentencias).
  - Detalle en `docs/MSB_STAGE2_CONFIG_REVIEW_2026-12-08.md` §5–7.
- **Pendiente:**
  - PR #45: secretos por paso y SHA en `main`.
  - Acciones del propietario: 2FA, ruleset de `main`, secret scanning y backups fuera del repo público.
- **Puntuación de etapa 2: 8.0/10** (sustituye el 7.5 anterior; basada en la tabla del §7 del informe).
- **Actualización (2026-12-27):** el PR #47 se fusionó en `main` (`ca2bfdf`) con el contenido del #45: secretos por paso y acciones fijadas por SHA. Siguen pendientes solo las acciones del propietario. Puntuación sin cambios: **8.0/10**.

## Etapa 3 — Estabilidad funcional: primer bloque (2026-12-27)

**Inventario:** un agente de solo lectura revisó el proyecto completo y encontró 17 problemas funcionales. Este bloque corrige cinco y añade pruebas E2E sobre la app real (Playwright + Supabase local).

**Defectos corregidos en `index.html`:**
1. Evidencias PDF de tareas:
   - se guardan como `data:application/pdf`, con botón "Ver PDF" y extensión `.pdf` en la nube;
   - límite de 1 MB, con aviso claro si se supera.
2. IA caída: el estado pasa a "IA no disponible" (`#aiMessage`) y se muestra un error en español, en lugar de fallar sin aviso.
3. Almacenamiento local lleno: se avisa una sola vez al usuario, en lugar de perder escrituras sin aviso.
4. Quiz: un repintado de la lista ya no borra el intento en curso (`quizAttemptActive`).
5. Horas de clase que llegan de la nube como `HH:MM:SS`: se recortan a `HH:MM`, lo que evitaba editar y validar.

**Nuevos escenarios E2E (`scripts/e2e_msb_real_app_sync.mjs`):** temas de estudio, quiz manual, biblioteca de archivos, evidencias de imagen y PDF, almacenamiento lleno, agenda (edición y hora inválida), IA caída, y ninguna excepción no capturada en la página.

**Pruebas:**
- Automatizadas en local: 26/26 pasos E2E y todas las pruebas estáticas.
- CI: pendiente del PR.
- Dispositivo real: no realizada.

**Ampliación (2026-12-27, tras la revisión del propietario):**
- Faltaba un paso E2E para el defecto 4, y al añadirlo apareció un **defecto nuevo, ya corregido**.
- **Qué pasaba:** si la app sincronizaba mientras se resolvía un examen, el intento seguía en pantalla, pero al entregarlo **el resultado se perdía**. Se guardaba en la copia del examen que se abrió, y la sincronización ya la había reemplazado por un objeto nuevo.
- **Corrección:** el resultado se escribe en el examen vigente, buscado por `client_uid` o por `id`. Si el examen se eliminó en otro dispositivo durante el intento, se avisa y no se escribe nada.
- **Prueba:** el paso «Cuestionarios…» ahora lanza una sincronización real y un repintado durante el intento. Comprueba que el intento sigue en pantalla y que la puntuación llega a la nube.
- **Mutaciones detectadas: 2/2** (quitar la protección del intento y volver a escribir en la copia vieja).
- **Resultado en local con Supabase:** 26/26.

**Pendiente de etapa 3, del inventario:**
- límites de transcripción (50 MB frente a 20 MB);
- textos internos visibles al usuario;
- Turnstile sin tiempo límite;
- topes silenciosos de 50 elementos;
- horarios duplicados;
- prompt específico de UNAH;
- PDF escaneados sin OCR;
- formatos aceptados que luego fallan;
- backup incompleto;
- sin caché offline;
- sin aviso `beforeunload`.

**Puntuación de etapa 3:** 6.5/10. Estimación propia, no comprobada con ninguna escala externa; los flujos principales tienen cobertura E2E, pero 11 hallazgos siguen abiertos.

## Etapa 3 — integridad: segundo bloque (2026-12-27, rama `claude/msb-stage3-integrity`)

Tres hallazgos del inventario de etapa 3, sin cambios de esquema, RLS, autenticación, Turnstile ni configuración.

1. **Cerrar o cambiar de app con cambios en espera.**
   - **Antes:** los cambios esperaban el temporizador (0,9 s o más). Al cambiar de app en el móvil o cerrar la pestaña antes de que venciera, quedaban pendientes hasta volver a abrir la app.
   - **Ahora:** en `visibilitychange` (oculta) y en `pagehide`, `msbFlushPendingSync()` lanza la sincronización de inmediato.
   - Sin conexión, los cambios siguen marcados como pendientes y se envían al volver.
   - Es un esfuerzo razonable: el navegador puede cortar la petición si cierra la página de golpe. No se usó `beforeunload`, que es poco fiable en móvil e impide la caché de retroceso del navegador.
2. **El tope de 50 transcripciones podía perder datos.**
   - **Antes:** `slice(0,50)`, tanto al guardar como al sincronizar, podía descartar una transcripción creada sin conexión que aún no había subido.
   - **Ahora:** `msbCapTranscripts` guarda en el dispositivo las 50 sincronizadas más recientes y **nunca descarta las pendientes**.
   - Si en la nube hay más, se avisa: «Se muestran las 50… Las N anteriores siguen guardadas en tu cuenta».
3. **Mensajes con detalles internos.**
   - Los errores de sincronización, registro, correo, servicio de cuentas, IA y audio grande mencionaban RLS, Supabase, CORS, Worker o SMTP.
   - Ahora explican qué pasa y qué hacer. El detalle técnico de la sincronización va a la consola.
   - Se mantienen los avisos del botón de diagnóstico de IA, que `test_msb7_static.mjs` protege.

**Pruebas:**
- `test_msb_integrity_messages.mjs` es nueva y está en la CI. Revisa más de 50 mensajes, prueba en unidad `msbCapTranscripts` y `msbFlushPendingSync`, y **falla en `main`**.
- E2E de la app real: pasos «Al ocultar la app…» y «Transcripciones: el tope local de 50…». **18/18** en local con Supabase.
- **Mutaciones detectadas: 2/2** (sin envío al ocultar; recorte ciego a 50).

**Pendiente:** CI de la rama. Validación en un teléfono físico real (cambiar de app justo después de crear una tarea).

> **Integración (2026-12-27):** #48 se fusionó en `main` (`4c5f85e`). La rama de #51 incorpora `main` con la misma resolución que se verificó en el borrador #52. El E2E combinado conserva los 26 escenarios de #48 y los 2 de #51 (28 en total); los de #51 se ejecutan antes de la comprobación final de errores de página.
> **Alcance de #51:** `visibilitychange`/`pagehide` solo **intentan adelantar** la sincronización. Si el navegador cierra la página de golpe puede cortar la petición: no es una garantía de entrega. Lo que no se envía queda pendiente en el dispositivo y sube al volver a abrir la app con conexión.


## Crecimiento — entrada pública sencilla y bienvenida tras el registro, P0 (2026-12-27)

**Base:** decisiones del propietario (PR #49) y su ajuste en el PR #50: la explicación de funciones va **después** de crear la cuenta e iniciar sesión, no antes. Solo cambia la presentación; autenticación, Turnstile, RLS, aislamiento, límites, recuperación, datos y configuración quedan intactos.

**Cambios en `index.html`:**
- **Pantalla pública:**
  - contiene solo el logo, un titular, una frase sobre MSB y dos acciones diferenciadas: «Crear cuenta nueva», que va primero, y «Ya tengo una cuenta»;
  - en un iPhone SE se ve completa sin desplazarse.
- **Bienvenida existente, reutilizada sin duplicar:**
  - solo se abre en el primer inicio de sesión de la cuenta, como ya hacía;
  - mantiene sus cinco secciones;
  - añade «Tu primer paso», con dos acciones: «Añadir mi primera tarea» abre Pendientes y enfoca el campo, y «Añadir una clase a mi agenda» abre Agenda;
  - se puede saltar y volver a ver desde Ayuda (?), que solo aparece con sesión iniciada;
  - sus botones miden ahora al menos 44 px.
- **Formulario:**
  - las acciones principales ocupan todo el ancho en móvil;
  - en registro se oculta «Olvidé mi contraseña»;
  - el texto de Turnstile explica para qué sirve, sin cambiar su funcionamiento.
- **Metadatos para compartir el enlace:** `og:*` y `twitter:card` del origen propio. No se añade analítica ni rastreadores.

**Pruebas:**
- **`test_msb_public_intro.mjs` (estática, en CI):**
  - portada breve con dos acciones, sin explicar las funciones;
  - la bienvenida y la ayuda solo funcionan con sesión;
  - cinco secciones y primeras acciones que apuntan a secciones y campos que existen;
  - «Saltar» y «Ver bienvenida» presentes; Turnstile intacto; sin rastreadores.
  - Mutaciones detectadas: 11/11.
- **`scripts/e2e_msb_public_entry.mjs` (job `public-entry-mobile`):**
  - iPhone SE, Pixel 7 y escritorio, con la CSP publicada y sin backend;
  - antes de autenticarse no se ve la bienvenida, la ayuda ni la explicación de funciones;
  - sin desbordamiento, objetivos táctiles de 44 px o más, acciones visibles sin desplazarse, orden de foco, recorridos de registro, acceso y volver, y sin errores de página ni de CSP.
  - Resultado en local: 27/27. Mutaciones detectadas: 4/4.
- **`scripts/e2e_msb_real_app_sync.mjs`, paso nuevo con Supabase local y móvil de 375 px:**
  - recorrido: cuenta nueva → la bienvenida aparece solo tras iniciar sesión → «Añadir mi primera tarea» abre Pendientes con el campo enfocado → Ayuda → «Ver bienvenida» → «Saltar» → al recargar no reaparece.
  - Resultado en local: 17/17. La mutación de la primera acción se detecta.
- **Dispositivo real:** no realizada.

**Pendiente:**
- Revisión en un teléfono real.
- Ruta de soporte visible: el propietario debe elegir el canal.
- Medición del embudo, después de una revisión de privacidad.

### Entrada pública: segunda iteración autorizada (comentario del propietario 8125130663, 2026-12-27)

1. **Las dos primeras acciones, con E2E.**
   - La E2E de la app real pulsa también «Añadir una clase a mi agenda».
   - Comprueba que la guía se cierra, que Agenda queda activa en la sección y en la pestaña, y que el foco termina en `#className`.
   - Se ejecuta en un móvil emulado de 375 px con Supabase local. La cuenta de prueba se borra en un `finally`, incluso si el paso falla.
2. **Accesibilidad de la bienvenida y de la Ayuda.** Antes declaraban `aria-modal`, pero no gestionaban el foco. Ahora:
   - al abrir, el foco va al título;
   - Tab y Mayús+Tab no salen del diálogo;
   - Escape lo cierra;
   - al cerrar, el foco vuelve al control que lo abrió (Ayuda), así que no queda detrás de la capa;
   - todos los botones tienen un foco visible (contorno de 3 px);
   - se corrigió un fallo propio: `offsetParent` es `null` en el botón fijo de Ayuda; ahora se usa `getClientRects`.
3. **Portada y registro.**
   - **Contraste:** se mide contra los píxeles reales del fondo degradado. El botón principal «Crear mi cuenta» tenía **4,33:1** (por debajo de AA). Con un degradado más oscuro, solo en el formulario de acceso, sube a **5,47:1**; el texto con menos contraste queda en 6,01:1.
   - **Tamaño táctil:** «← Volver» medía 30 px y «Ya tengo cuenta: iniciar sesión» 40 px. Ahora ambos miden al menos 44 px.
   - **Estado de error:** al fallar el inicio de sesión, el mensaje queda visible, el botón se reactiva y el correo se conserva.
   - No cambia el flujo de autenticación ni el de Turnstile.
   - **Observación sin cambio:** mientras Turnstile espera a que la persona complete la verificación, el mensaje dice «Iniciando sesión…» y el botón sigue desactivado. Queda para que el propietario decida, porque afecta al flujo de Turnstile.

**Pruebas:**
- Entrada pública (Playwright, sin backend): **36/36** en iPhone SE, Pixel 7 y escritorio.
- App real con Supabase local: **17/17**.
- `test_msb_public_intro.mjs` amplía la comprobación de accesibilidad de los diálogos.
- **Mutaciones detectadas: 3/3** (la acción de clase va a la sección equivocada, Tab sale del diálogo, el foco no vuelve).
- Los fallos previos de contraste y de tamaño táctil se detectaron antes de corregirlos.
- **No hay prueba en un teléfono físico.**


---

## Reconciliación de continuidad y estado integrado — 2026-12-28

**Referencia verificada:** `main` en `34c842debe1a8cad591fb8f0f684b54e0c943cf0` (merge de PR #50). Esta nota sustituye los próximos pasos históricos que ya quedaron resueltos; no borra el historial anterior ni reescribe sus puntuaciones retrospectivamente.

### Cambios integrados desde la última nota de esta hoja

- **PR #48 — estabilidad funcional:** integrado en `main` mediante `4c5f85e`. Incluye cinco correcciones funcionales y pruebas de la aplicación real.
- **PR #51 — integridad y sincronización:** integrado mediante `6594e9a`. El E2E real acumuló 28 escenarios, incluidos los de sincronización al ocultar la página y conservación de transcripciones pendientes.
- **PR #50 — entrada pública y bienvenida:** integrado mediante `34c842d`. La portada pública es breve; la explicación detallada y las acciones de bienvenida aparecen después de autenticarse. Incluye mejoras de foco, teclado, contraste y objetivos táctiles.
- **CI post-merge de #50:** verificada en GitHub Actions, workflow `MSB production quality`, evento `push`, conclusión `success`.
- **Cloudflare Pages producción:** proyecto `mi-segundo-cerebro`, rama de producción `main`. El despliegue `ce3b7bec-164a-49f7-97ed-9db509b13f03` terminó con build y deploy `success`; el trigger corresponde exactamente al commit `34c842d`. URL canónica: https://mi-segundo-cerebro-2e2.pages.dev.

### Estado de las siete etapas — corte documental, no certificación final

| Etapa | Evidencia disponible | Estado y brecha |
|---|---|---|
| 1. Integridad y recuperación | E2E de sincronización de aplicación real, 28 escenarios acumulados en #51; pruebas de restauración de esquema y APIs en CI. | Avance fuerte. Sigue pendiente la prueba del propietario en dispositivos físicos y no se declara una restauración integral de producción probada en esta actualización. |
| 2. Seguridad | Controles de código, SRI, CSP/HSTS/COOP, Turnstile server-side y aislamiento/RLS cubiertos por auditorías y pruebas anteriores. | Última puntuación registrada: 8.0/10 provisional (2026-12-08), no recalculada aquí. Persisten acciones de propietario/plataforma documentadas en la auditoría de configuración; requieren nueva lectura antes de afirmar cierre. |
| 3. Estabilidad funcional | #48 y #51 integrados; E2E de aplicación real reportado en 29/29 tras #50; CI post-merge de #50 success. | Mejorada y desplegada. El inventario funcional original no se considera cerrado: revisar cada hallazgo restante y evitar asignar una puntuación sin repetir el inventario actualizado. |
| 4. Experiencia de usuario | Entrada pública y bienvenida de #50; E2E de entrada 36/36 y app real 29/29 en la validación del PR; foco, teclado, contraste y áreas táctiles revisados. | Portada y bienvenida cubiertas por pruebas automatizadas. Falta validación visual y funcional en teléfono físico. Canal de soporte y medición del embudo siguen sin decisión/validación. |
| 5. Inteligencia artificial | Existen pruebas de comportamiento cuando la IA no está disponible y controles de cuota/autenticación previamente documentados. | Auditoría integral del ciclo inteligente de aprendizaje no realizada en este corte. |
| 6. Rendimiento y PWA | CI incluye comprobaciones PWA y actualización; la app se publica por Cloudflare Pages. | No se ha realizado aquí una medición actual de Core Web Vitals, carga bajo concurrencia, uso prolongado offline ni matriz física de navegadores/dispositivos. |
| 7. Auditoría final | CI y despliegue de los commits integrados comprobados. | Abierta. Requiere cerrar brechas de etapas 1–6, regresión completa, prueba física y puntuaciones sustentadas en evidencia. |

**Regla de puntuación:** no se inventan nuevas notas del 0 al 10. Se conserva la última puntuación histórica solo cuando está identificada como tal; las demás quedan sin recalcular hasta repetir una evaluación comparable y documentar criterios, cobertura y bloqueos. La APK continúa aplazada hasta que todas las etapas alcancen al menos 9/10 con evidencia suficiente.

### Pendientes operativos actualizados

1. Hacer prueba guiada en un teléfono físico: registro/inicio de sesión, Turnstile, bienvenida después de autenticarse, primera tarea, primera clase, ayuda y retorno del foco.
2. Repetir inventario de los hallazgos funcionales originales y marcar cada uno como corregido, pendiente o no reproducible con referencia a prueba.
3. Reauditar configuración de seguridad de GitHub, Cloudflare y Supabase en modo lectura; separar claramente controles de código de controles que solo puede activar el propietario.
4. Completar pruebas de recuperación documentadas sin mover, borrar ni alterar los backups existentes.
5. Auditar el ciclo de IA y las métricas de rendimiento/PWA antes de puntuar las etapas 5 y 6.
6. Ejecutar auditoría final y actualizar las puntuaciones solo con resultados reproducibles.

### PR abiertos detectados durante esta reconciliación

- **#46 — endurecimiento de workflows de recuperación:** permanece abierto y sin fusionar. Revisar diff, vigencia, CI y solapamiento con el estado actual de `main` antes de decidir su destino. No cerrarlo ni fusionarlo automáticamente.
- **#52 — verificación combinada de #48 + #51:** permanece abierto como borrador de verificación; ahora es redundante respecto a los cambios ya integrados, pero se conserva abierto hasta recibir autorización explícita para cerrarlo.

### Límites de esta actualización

- No se cambió `index.html`, autenticación, Turnstile, RLS, esquema, datos, secretos ni configuración de producción.
- No se movió, descargó ni eliminó ningún backup.
- No se modificó ni cerró ningún PR existente.
- La CI verde y el despliegue exitoso no sustituyen la prueba en un teléfono físico ni demuestran por sí solos recuperación integral de producción.
