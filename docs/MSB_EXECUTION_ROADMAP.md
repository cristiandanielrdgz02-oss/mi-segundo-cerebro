# MSB — Hoja maestra de ejecución y continuidad

Última actualización: 2026-12-04  
Rama de referencia: `main`  
Commit de referencia al abrir esta hoja: `5fb4e24ec5754009197b84118ffd90d2369216f1`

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
