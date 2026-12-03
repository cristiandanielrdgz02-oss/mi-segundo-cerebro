# MSB — contexto compartido para herramientas y agentes

Actualizado: 2026-12-03

## Objetivo y prioridades
MSB (Mi Segundo Cerebro) es una aplicación web de organización académica y personal. La prioridad actual es desarrollar la web estable, segura, funcional y recuperable. No iniciar la etapa APK/Play Store hasta que la web cumpla los criterios de calidad acordados. Objetivo de calidad: avanzar por evidencia hacia 9/10 antes de considerar la siguiente etapa; no declarar 10/10 sin pruebas reales suficientes.

## Reglas no negociables
- No desplegar, fusionar a main ni modificar producción sin validación explícita de pruebas y revisión del cambio.
- Trabajar en ramas/preview. Mantener datos reales y cuentas de usuarios fuera de pruebas destructivas.
- No ejecutar borrados de cuenta, cambios destructivos de base de datos, rotación de secretos ni cambios de permisos sin autorización específica.
- Proteger autenticación, RLS, aislamiento por usuario, privacidad de archivos, recuperación de datos, colas de eliminación y sincronización concurrente.
- No añadir dependencias o abstracciones sin necesidad demostrable; preferir lo nativo y reutilizar lo existente (Ponytail).
- Cada corrección debe tener una comprobación automatizada reproducible cuando sea razonable.
- Informar siempre qué se inspeccionó, qué se modificó, qué prueba pasó/falló y qué permanece sin verificar. Nunca presentar tests estáticos como pentest o validación real de navegador.

## Arquitectura conocida (verificar antes de cambiar)
- Repositorio: cristiandanielrdgz02-oss/mi-segundo-cerebro.
- Frontend principal: index.html; PWA: sw.js, manifest.webmanifest, manifest-test.webmanifest, _headers.
- Backend: Cloudflare Workers (mi-segundo-cerebro y msb-ai-api).
- Datos/Auth/Storage: Supabase project ref wgkduvgciqzbvsvwxbvo.
- Cloudflare account ref: 6a262efa8a5d6823290cdb483e848c32.
- Main anteriormente mostraba versión 7.3.7 y deploy conocido commit b43f3eee0e36a57674497b4bbd488b0062f4e00d. Son referencias históricas; comprobar el estado vivo antes de afirmarlas.
- La rama security/msb-web-hardening-2026-12-02 tuvo 13 comprobaciones automatizadas exitosas en run 46951918233; no equivale a pruebas autenticadas de navegador ni a aprobación de producción.
- Rama de trabajo actual: chore/ponytail-simplify-2026-12-03. Incluye consolidación CSS, retirada de una prueba PWA duplicada, playbook de herramientas y fuente completa del Worker msb-ai-api en workers/msb-ai-api/worker.js. Se corrigió en la rama el inventario de borrado de cuentas para incluir msb_telemetry_rate_limits (tiene user_id y estaba omitida). Los runs 47129130688 y 47129135815 pasaron en la rama (el segundo corresponde al SHA 93d27efb97e52cc4c2e6c2ca1f7c7a2581a7bc88): sintaxis de Service Worker y Worker, contrato de seguridad estático del Worker, sintaxis JS de frontend, estabilidad, backup/restore, iconos, sync merge, tombstones y guardas de borrado Storage. El cambio del Worker aún no está desplegado en Cloudflare ni integrado a main.

## Jerarquía de herramientas y roles
- Context7 (primera parada técnica): antes de implementar o modificar código que dependa de una librería, framework, API, runtime o estándar web, resolver la librería exacta y consultar documentación vigente para el concepto específico. Usar versiones que coincidan con el proyecto cuando estén identificadas. Contrastar ejemplos con el código real y pruebas del repo; Context7 no sustituye revisión ni ejecución de tests. Prioridad especial: Supabase Auth/RLS/RPC/Storage, Cloudflare Workers, JavaScript/HTML/CSS y Service Workers/IndexedDB/PWA.
- GitHub: fuente de verdad del código, ramas, commits, PR, workflows, incidencias y revisiones. Inspeccionar diffs y estado CI antes de integrar.
- Ponytail: revisión de complejidad y simplificación mínima. No quitar validaciones, controles de seguridad, accesibilidad ni recuperación.
- Postman: contratos HTTP, colecciones, pruebas de endpoints, mocks, monitores y preparación de API para agentes. Nunca ejecutar pruebas destructivas sobre producción.
- Supabase: esquema, migraciones, RLS, Auth, Storage, RPC, índices y consultas. Primero inspección de solo lectura; migraciones DDL solo tras revisar SQL y alcance.
- Cloudflare: Workers, Pages, DNS/headers/rutas/configuración y observabilidad. Revisar primero; no publicar ni alterar dominios/secretos sin aprobación.
- Cloudinary: inventario, metadata, entrega y optimización de medios. No borrar ni transformar originales sin validar referencias y copias.
- GitBook: documentación técnica/guías de operación. Mantener documentación derivada del código y cambios revisables, no publicar automáticamente.
- Mermaid Chart: diagramas de arquitectura, flujos de autenticación/sincronización y dependencias; los diagramas no sustituyen pruebas.
- Browser: verificación manual de flujos reales en navegador/preview, solo con cuentas de prueba y sin acciones destructivas.
- Gateway: operaciones de infraestructura/servidores únicamente si MSB realmente depende de esos servidores; no usar por defecto.
- OpenAI Developers: documentación/API OpenAI, claves y configuración IA. No exponer claves; secretos solo en almacenes seguros.
- Gmail: comunicación y notificaciones solo cuando se solicite; no enviar correos por iniciativa propia.
- Plugin Management: revisar disponibilidad/conexiones/permisos cuando el usuario lo solicite; no cambiar permisos globales ni conectar apps sin aprobación.
- Plantillas/Template Creator: artefactos auxiliares (informes, hojas, presentaciones), no fuente de verdad del software.

## Flujo de trabajo estándar
1. Confirmar estado vivo de rama, commit, despliegues, workflows y servicios.
2. Definir el riesgo y reproducir el problema con la prueba mínima.
3. Consultar Context7 primero para la tecnología y el concepto concretos; registrar biblioteca/versión y criterio técnico relevante.
4. Contrastar recomendación documental con la versión instalada y el código actual. No copiar ejemplos ciegamente ni actualizar dependencias solo porque haya una versión nueva.
5. Aplicar el cambio mínimo en rama de trabajo.
6. Ejecutar pruebas automatizadas, revisar diff y seguridad/regresiones.
7. Ejecutar pruebas de navegador autenticadas con cuentas de prueba cuando aplique.
8. Documentar resultado, límites y decisión pendiente. Mantener main/producción intactos hasta la aprobación.

## Pendientes de evidencia
- Revisar el diff final de la rama de simplificación antes de integrar.
- Pruebas de navegador autenticadas con dos cuentas para aislamiento de datos.
- Verificación externa de headers/CSP y pruebas reales de recuperación offline/actualización PWA.
- Reproducibilidad completa de migraciones desde cero en un entorno aislado.
- Revisar referencias a HTML históricos, iconos duplicados y manifest-test antes de eliminarlos.
- Revisar seguridad de Worker/RPC y rutas de IA con pruebas no destructivas.

## Estado y límites
Este documento es contexto operativo compartido dentro del repositorio, no una configuración que se haya insertado dentro de cada complemento de ChatGPT. Las herramientas deben consultarlo cuando sea relevante. Mantenerlo actualizado a partir de evidencia nueva; si hay conflicto, prevalecen el código, la configuración viva y los resultados recientes verificados.

## Hallazgos de auditoría 2026-12-03
- Supabase reporta 17 tablas públicas; las 17 tienen RLS habilitado. Dos tablas de telemetría no tienen policies y tampoco grants directos a anon/authenticated, lo que parece deliberado para acceso exclusivo del Worker con service role. No añadir policies de cliente a esas tablas.
- Las tablas principales con policies usan auth.uid() para restringir propiedad; esto es evidencia estática de configuración, no prueba de aislamiento entre dos sesiones reales.
- Supabase Security Advisor señala dos funciones SECURITY DEFINER ejecutables por authenticated: msb_reserve_ai_usage y msb_finish_ai_usage. Son RPC esperadas del flujo de consumo de IA; revisar sus definiciones, ownership, search_path, validación auth.uid() y argumentos antes de revocar permisos. No revocar a ciegas porque podría romper el consumo de IA.
- Supabase Auth tiene desactivada la protección de contraseñas filtradas (advertencia del plan/configuración; habilitar cuando el plan lo permita).
- Historial remoto de Supabase: 13 migraciones aplicadas: 20261201064109 create_msb_admin_dashboard_metrics; 20261201065130 restrict_trigger_function_execution; 20261201065946 extend_admin_dashboard_ai_usage_metrics; 20261201081936 fix_admin_active_users_counter; 20261201084515 allow_session_start_telemetry; 20261201084714 optimize_msb_rls_auth_uid_policies; 20261201091828 allow_session_start_telemetry_events; 20261201092955 admin_recent_incidents_filter; 20261201093014 index_uncovered_foreign_keys; 20261201164851 admin_ai_usage_unlimited; 20261202155220 msb_security_hardening_v1; 20261202155452 msb_harden_ai_usage_function_search_path; 20261202155522 msb_telemetry_token_bucket_v2. En GitHub solo hay 2 archivos de migración en supabase/migrations; faltan 11 archivos de historial para reproducibilidad. No reconstruir ni volver a aplicar migraciones en producción sin recuperar el SQL exacto y reconciliar versiones.
- Auditoría de eliminación de cuentas: el inventario del Worker ahora cubre las 17 tablas públicas y ambos buckets privados; la identidad Auth se elimina al final. Se añadió una prueba estática que compara el inventario con el esquema observado. Storage ahora falla de forma segura si la jerarquía excede seis niveles o si la API devuelve una respuesta de listado inválida, en vez de informar una limpieza incompleta como exitosa. CI pasó para estas guardas. Falta ejecutar el flujo con una cuenta sintética en entorno aislado.
- Browser en modo Chat solo permite leer pestañas abiertas; no permite conducir un navegador ni ejecutar flujos autenticados aquí. La vista previa Pages existe, pero el lector web no pudo acceder al contenido. Las pruebas reales de navegador y aislamiento multiusuario siguen pendientes.
- Revisión SQL de funciones privilegiadas: msb_reserve_ai_usage y msb_finish_ai_usage son SECURITY DEFINER con owner postgres y search_path fijo (pg_catalog, public); ambas están expuestas a authenticated intencionalmente y validan auth.uid(). reserve restringe la acción a analysis y crea la reserva para auth.uid(); finish actualiza solo la reserva cuyo user_id coincide con auth.uid() y cuyo estado es reserved. msb_consume_telemetry_rate_limit y msb_admin_dashboard_metrics son SECURITY DEFINER pero su EXECUTE se limita a postgres/service_role, no a authenticated. Mantener esta separación; no revocar las dos RPC de consumo sin migrar antes el flujo de frontend.
