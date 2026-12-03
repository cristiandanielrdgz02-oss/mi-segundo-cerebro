# MSB 7.0 — Control de ingeniería y auditoría

Fecha de corte: 2026-12-03  
Rama: `chore/msb-audit-control-plane-2026-12-03`  
Estado: control documental y validación de esquema incorporados en rama; no desplegado.

## Propósito

Registro único para coordinar las siete etapas de ingeniería de MSB. Este documento y el archivo `MSB_FINDINGS.json` son artefactos de control; no representan por sí solos certificación de seguridad ni prueba de funcionamiento en producción.

## Reglas obligatorias

1. `main`, Pages de producción, Workers activos y datos reales permanecen protegidos.
2. No ejecutar migraciones destructivas, borrar datos, rotar secretos, cambiar permisos ni desplegar sin autorización específica.
3. No almacenar claves, tokens, cookies, datos personales ni secretos en Git.
4. No desactivar RLS para resolver fallos. No añadir políticas sin conocer el modelo de propiedad y acceso.
5. Usar cuentas y datos sintéticos en entornos aislados para pruebas que escriben o borran.
6. Toda reparación requiere evidencia reproducible y revisión de regresiones.
7. Diferenciar evidencia estática, prueba local, prueba de servicio conectado, prueba autenticada y prueba de producción.
8. No instalar dependencias ni activar planes de pago sin evaluar costo, duplicidad y autorización.
9. Aplicar Ponytail: mínimo diff, reusar, preferir APIs nativas y eliminar complejidad innecesaria sin sacrificar controles.
10. La puntuación de etapa solo puede ser >=9/10 con evidencias suficientes; no se infiere por cantidad de commits.

## Escala de gravedad

- **Crítica:** exposición confirmada, pérdida/corrupción de datos o bypass explotable.
- **Alta:** fallo importante de seguridad, recuperación o función principal, con impacto plausible y evidencia.
- **Media:** degradación relevante o control/prueba importante pendiente.
- **Baja:** mejora menor, deuda documental o impacto limitado.

Una incógnita no se etiqueta como vulnerabilidad confirmada. Registrar como pendiente de evidencia y asignar gravedad según el riesgo potencial, explicando la incertidumbre.

## Estados permitidos

`open`, `investigating`, `blocked`, `fixed_unverified`, `verified`, `accepted_risk`.

Solo `verified` cierra un hallazgo. `fixed_unverified` significa que hay un cambio pero falta prueba suficiente.

## Matriz de integraciones

| Herramienta | Disponibilidad observada | Uso en MSB | Restricción / verificación pendiente |
|---|---|---|---|
| GitHub | Conectado; repo privado accesible; permisos admin/push observados | Código, ramas, commits, CI y revisión | No fusionar ni publicar sin aprobación |
| Code (Python/Container/Code Mode) | Entornos de ejecución disponibles en ChatGPT | Análisis, scripts y validación local | No equivale a navegador autenticado ni entorno de producción |
| Context7 | Conectado y probado con Supabase | Documentación vigente antes de cambios | Resolver biblioteca y versión exactas por tarea |
| Ponytail | Metodología del proyecto, no conector independiente | Simplificación y control de complejidad | No retirar seguridad, accesibilidad ni tests |
| Supabase | Conectado; proyecto MSB activo saludable; PostgreSQL 17.12 | DB, Auth, RLS, Storage, migraciones | No ejecutar cambios destructivos; usar entorno aislado |
| Cloudflare | Identidad autenticada confirmada | Workers, Pages, APIs, observabilidad | Confirmar permisos de cada operación; no desplegar |
| Cloudinary | Conectado; plan Free; uso bajo observado | Inventario/entrega/optimización de medios si aplica | No duplicar Storage sin caso de uso y costo |
| Resend | No se encontró conector exacto | Posible correo transaccional vía API | No conectado; evaluar API/costos antes de introducir |
| Postman | Conectado; cuenta y cuotas consultadas | Contratos, colecciones, mocks, pruebas y monitores | Validar workspace/recursos; vigilar cuotas |
| BrowserAct | No se encontró conector exacto | Automatización E2E sería útil | Browser de Chat no pudo leer pestañas por falta de contexto; Gateway/TinyFish no se asumen equivalentes |
| Datadog | Conectado; 11 dashboards visibles | Logs, métricas, trazas y rendimiento | Dashboards encontrados son generales; confirmar ingestión MSB y costos |
| Better Design | Herramientas disponibles y usadas previamente | UX, diseño, mapa de funciones y espaciado | Revisión visual necesita captura/browser autenticado |
| Mermaid Chart | Herramientas disponibles | Diagramas de arquitectura y flujos | Acceso a espacio/diagramas no validado |
| GitBook | Herramientas disponibles | Manuales y documentación publicable | Organización/sitio MSB no validado |
| OpenAI Platform | Herramientas de configuración de API disponibles | Modelos, API y agentes | No prueba clave de inferencia configurada; nunca guardar claves en Git |
| Gateway | Catálogo amplio de operaciones de servidores e infraestructura | Automatización y operaciones de infraestructura solo si aplican | No confundir con evaluación específica de agentes; validar alcance antes de actuar |
| Browser | Conector presente | Lectura de pestañas/contexto | Error de contexto de navegador en esta sesión |
| Gmail | Conectado | Comunicación solo bajo solicitud | No sustituye proveedor transaccional de MSB |
| Plugin Management | Conectado y probado | Descubrimiento, estado y permisos | No instalar ni cambiar permisos sin autorización |

### Decisiones de arquitectura

- Mantener Supabase como DB/Auth/Storage y Cloudflare como Workers/Pages mientras la arquitectura existente cubra las necesidades.
- Cloudinary y Resend son opcionales; no añadirlos por disponibilidad. Evaluar duplicidad, transferencia, límites, retención, costos y salida/migración.
- Postman complementa pruebas de contrato; CI local sigue siendo la base de regresión determinista.
- Datadog solo se considera observabilidad de MSB cuando existan datos etiquetados y tráfico de MSB verificables.
- Browser, Gateway y herramientas de navegador son distintas; no afirmar E2E autenticado sin ejecutar el flujo con cuentas sintéticas.
- GitBook es destino opcional de publicación; la fuente de verdad documental permanece en Git hasta aprobar publicación.

## Las siete etapas

| Etapa | Herramientas prioritarias | Salida verificable | Puerta de salida |
|---|---|---|---|
| 1. Integridad y recuperación | GitHub, Supabase, Cloudflare, Code, Mermaid | Inventario de persistencia; migraciones reconciliadas; respaldo/restauración; archivos y sync probados | Restauración y sincronización sin pérdida en entorno aislado; migraciones reproducibles |
| 2. Seguridad | Supabase, Cloudflare, GitHub, Postman, Datadog | Matriz de amenazas, RLS, Auth, permisos, secretos y Workers probados | Aislamiento con dos cuentas sintéticas y pruebas de acceso negativo |
| 3. Estabilidad funcional | Postman, Browser/Gateway, Code, Context7, GitHub | Casos de prueba por módulo y regresiones | Flujos principales completados y regresiones verdes |
| 4. UX y accesibilidad | Better Design, Browser/Gateway, Mermaid, Code | Sistema visual, componentes y pruebas responsive/teclado/lector | Revisión real de móvil/escritorio y accesibilidad documentada |
| 5. IA | OpenAI Platform, Context7, Code, Cloudinary si aplica, Gateway | Dataset de evaluación, métricas de calidad/latencia/costo y errores | Umbrales medidos y controles de consumo/privacidad |
| 6. Rendimiento y PWA | Cloudflare, Datadog, Browser/Gateway, Code, GitHub | Mediciones de carga, memoria, cache, offline y actualización | Pruebas repetibles en perfiles de red/dispositivo |
| 7. Auditoría final | Todas las pertinentes | Repetición completa, diff, hallazgos y evidencias | Ningún hallazgo crítico/alto abierto; etapas >=9/10 con evidencia |

No avanzar de etapa por calendario. La etapa 1 sigue siendo la etapa activa.

## Flujo de trabajo por cambio

1. Confirmar rama, SHA, CI y estado de servicios.
2. Identificar hallazgo y riesgo; reproducir con la prueba mínima.
3. Consultar documentación actualizada con Context7 para la tecnología concreta.
4. Aplicar cambio mínimo en rama de trabajo.
5. Ejecutar prueba focal, suite de regresión y revisión del diff.
6. Para flujos reales, usar staging y cuentas sintéticas.
7. Registrar evidencia, resultado, límites y commit en `MSB_FINDINGS.json`.
8. No desplegar, fusionar ni tocar producción sin autorización específica.

## Registro de evidencia

Cada hallazgo debe incluir:
- ID único, etapa, título, gravedad, descripción.
- Evidencia observable y origen (archivo, commit, test, consulta o log).
- Causa raíz (o marcarla como no determinada).
- Solución propuesta y estado.
- Prueba de verificación, resultado, fecha y commit.
- Riesgos residuales y dependencias/costos, si existen.

## Estado actual conocido

- Rama de simplificación existente: `chore/ponytail-simplify-2026-12-03`.
- Rama de control creada desde commit `5bc74546e8902c9158f9312b98168b2fa5057e0e`; no altera `main`.
- Historial remoto previamente consultado: 13 migraciones aplicadas; el repositorio de referencia contiene 2 SQL de migración. 11 scripts faltantes son un bloqueo de reproducibilidad; no reconstruir SQL a ciegas.
- Pruebas estáticas previas cubren backup/restore, merge de sincronización, tombstones, sintaxis y guardas del Worker. No equivalen a E2E real, prueba de restauración de DB ni aislamiento entre sesiones autenticadas.
- Browser devolvió error por falta del contexto de navegador de origen.
- No se ha verificado ingestión Datadog de MSB.
- No se ha conectado Resend ni BrowserAct.
- No se ha realizado deploy ni cambio de producción en esta tarea.

## Archivos relacionados

- `docs/audit/MSB_FINDINGS.json`: registro estructurado de hallazgos.
- `docs/audit/MSB_ARCHITECTURE.mmd`: diagrama de servicios y límites.
- `test_msb_audit_registry.mjs`: validador del esquema del registro, integrado en CI.
