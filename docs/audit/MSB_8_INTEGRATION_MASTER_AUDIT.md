# MSB 8.0 — Integración maestra y auditoría

**Estado:** documento de planificación/auditoría; no representa integraciones activadas ni etapas aprobadas.  
**Rama:** `msb-8.0-integration-audit`  
**Regla de seguridad:** no desplegar desde esta rama, no tocar producción, no crear claves, no activar servicios facturables ni ejecutar cambios destructivos sin autorización expresa.

## 1. Inventario verificado de herramientas

| Herramienta | Estado comprobado | Uso propuesto en MSB | Pendiente / límite |
|---|---|---|---|
| GitHub | Conectado; repositorio privado accesible | Código, historial, revisiones y CI | La creación de PR ha devuelto 403; no asumir permisos de PR |
| GitHub Actions | Workflows existentes y ejecuciones consultables | Pruebas automáticas gratuitas dentro de cuotas | No se dispone de dispatch desde esta integración |
| Cloudflare Pages | Proyecto MSB vinculado a `main` | Hosting PWA | Push a `main` puede desplegar; esta rama no debe fusionarse sin autorización |
| Cloudflare Workers | Workers `mi-segundo-cerebro` y `msb-ai-api` identificados | API segura y operaciones servidor | Verificar bindings por nombre y configuración sin revelar valores secretos |
| Supabase | Proyecto activo; PostgreSQL 17.12 | Auth, PostgreSQL, Storage privado y RLS | Reconciliar historial de migraciones y validar restauración aislada |
| Context7 | Conectado y usado para documentación actual | Consultar documentación oficial de SDK/API | No sustituye pruebas reales |
| Postman | Conectado; rol de equipo administrador observado | Contratos, colecciones y pruebas API | Revisar colecciones/monitores y cuotas antes de ejecutar cargas |
| Better Design | Disponible y utilizado para revisión UX | Sistema visual, accesibilidad y flujos | No sustituye pruebas con usuarios/dispositivos |
| Mermaid Chart | Conectado/autenticado | Diagramas de arquitectura y procesos | La cuenta alcanzó el límite de diagramas; no se guardaron diagramas nuevos |
| Datadog | Conectado | Observabilidad, errores y rendimiento | No hay métricas ni dashboards identificados con MSB; falta instrumentación |
| Cloudinary | Conectado, plan Free; uso observado muy bajo | No requerido por ahora | No duplicar Supabase Storage ni migrar archivos |
| GitBook | Herramienta conectada | Manual y documentación publicada | La cuenta no devuelve organizaciones accesibles; usar docs del repositorio mientras tanto |
| Browser connector | Disponible, no operativo en esta sesión | Pruebas manuales web asistidas | Requiere contexto de navegador de origen y extensión conectada |
| OpenAI Platform | Herramientas de gestión de claves disponibles | API de IA desde Worker | No se ha verificado que exista una clave configurada en MSB; no crear ni exponer claves |
| Gateway | Conectado como administración de servidores/infraestructura | Operaciones auxiliares si fueran necesarias | No hay servidores; no se ha demostrado que sea Gateway for Agents; navegador requiere aceptar términos y puede tener coste |
| Gmail | Conectado | Notificaciones o comunicaciones administrativas | No enviar mensajes sin instrucción |
| Ponytail | Metodología, no integración | YAGNI, cambios mínimos, reutilizar y reducir complejidad | No instalar ni tratar como servicio |
| BrowserAct | No se encontró integración exacta | Ninguno por ahora | No es bloqueo |
| Template Creator | No se encontró integración exacta | Ninguno por ahora | Las plantillas OpenAI existentes sirven para artefactos; Plugin Creator no es Template Creator |

## 2. Arquitectura objetivo (conceptual)

```mermaid
flowchart LR
  U[Usuario] --> UI[Web MSB / PWA]
  UI --> AUTH[Supabase Auth]
  UI --> DB[(Supabase PostgreSQL)]
  UI --> ST[(Supabase Storage privado)]
  UI --> WR[Cloudflare Worker]
  WR --> AI[Proveedor de IA]
  WR --> DB
  WR --> TEL[Telemetría MSB]
  GH[GitHub privado] --> CI[GitHub Actions]
  CI --> TEST[Pruebas automatizadas]
  CF[Cloudflare Pages] --> UI
  DD[Datadog] -. pendiente: instrumentación .-> TEL
  CTX[Context7] -. documentación .-> DEV[Desarrollo]
  DEV --> GH
  PD[Postman] --> TEST
```

**Principios:** cliente sin secretos; autorización validada en servidor; RLS como defensa en profundidad; archivos privados; IA mediada por Worker; telemetría minimizada y sin contenido sensible; fallos y reintentos explícitos.

## 3. Panel administrativo central — propuesta

El panel debe mostrar únicamente datos derivados de fuentes verificables y distinguir estado real de estado desconocido.

- **Servicios:** Supabase, Workers, Pages, IA, Storage y CI; estado, última comprobación y fuente.
- **Sincronización:** última sincronización, cola pendiente, reintentos, conflictos y errores recuperables.
- **Incidentes:** eventos recientes, severidad, módulo, estado y vínculo al registro técnico.
- **IA:** solicitudes, modelo, latencia, tokens/coste cuando la fuente lo permita, límites, errores y reservas de consumo. Nunca mostrar claves.
- **Rendimiento:** tiempos de carga, errores de frontend, latencia Worker y disponibilidad.
- **Recuperación:** fecha del último respaldo verificable, alcance, prueba de restauración y limitaciones.
- **Auditoría:** siete etapas, puntuación, evidencias, bloqueos y responsable.
- **Actualizaciones:** versión desplegada, commit, fecha y resultado de CI.

Cada indicador debe incluir `observed_at`, origen y estado `ok | warning | error | unknown`. No convertir ausencia de datos en estado saludable.

## 4. Flujo de recuperación y control de calidad

```mermaid
flowchart TD
  A[Inventario de esquema remoto, solo lectura] --> B[Snapshot y manifest]
  B --> C[Validación automática]
  C --> D[Restauración aislada PostgreSQL 17]
  D --> E{¿Restauración completa?}
  E -- No --> F[Analizar error y corregir el artefacto de prueba]
  F --> D
  E -- Sí --> G[Pruebas de integridad, RLS y relaciones]
  G --> H[Pruebas de Storage y recuperación de archivos]
  H --> I{¿Evidencia suficiente y sin bloqueos críticos?}
  I -- No --> F
  I -- Sí --> J[Revisión y aprobación de etapa]
  J --> K[Autorización explícita antes de cualquier cambio en producción]
```

## 5. Siete etapas y puertas de aprobación

```mermaid
flowchart TD
  S1[1. Integridad y recuperación] --> G1{>= 9/10 con evidencia}
  G1 -- No --> S1
  G1 -- Sí --> S2[2. Seguridad]
  S2 --> G2{>= 9/10 con evidencia}
  G2 -- No --> S2
  G2 -- Sí --> S3[3. Estabilidad funcional]
  S3 --> G3{>= 9/10 con evidencia}
  G3 -- No --> S3
  G3 -- Sí --> S4[4. UX y accesibilidad]
  S4 --> G4{>= 9/10 con evidencia}
  G4 -- No --> S4
  G4 -- Sí --> S5[5. IA y control de consumo]
  S5 --> G5{>= 9/10 con evidencia}
  G5 -- No --> S5
  G5 -- Sí --> S6[6. Rendimiento y PWA]
  S6 --> G6{>= 9/10 con evidencia}
  G6 -- No --> S6
  G6 -- Sí --> S7[7. Auditoría final y regresión]
  S7 --> G7{Todas las etapas verificadas}
  G7 -- No --> S1
  G7 -- Sí --> READY[Preparar fase APK]
```

No avanzar de etapa por intuición. Cada puerta requiere resultados repetibles, logs o artefactos, alcance de pruebas y cero bloqueos críticos.

## 6. Pendientes concretos conocidos

1. **Bloqueador de Etapa 1:** el smoke test de restauración PostgreSQL 17 falló al crear la FK compuesta `attachments(user_id, task_id) -> tasks(user_id, id)`: la tabla referenciada no tiene una restricción única que coincida con esas columnas. Investigar el esquema real y el snapshot en entorno aislado; no alterar producción para hacer pasar el test.
2. Reconciliar las 13 migraciones remotas con el historial local incompleto; construir baseline reproducible sin reaplicar migraciones ni inventar SQL histórico.
3. Definir y probar un respaldo real que incluya datos y política de recuperación de Storage. El snapshot de esquema actual no es un backup completo.
4. Investigar un objeto huérfano en el bucket privado `voice-recordings`; no borrar directamente filas de `storage.objects`.
5. Verificar configuración de IA en Workers por nombres de bindings y rutas de uso, nunca leyendo ni registrando valores secretos.
6. Diseñar telemetría mínima de MSB y revisar coste/cuotas antes de habilitar ingestión en Datadog.
7. Revisar colecciones, entornos y monitores Postman sin consumir cuotas innecesarias.
8. Crear documentación de arquitectura y runbooks en GitBook cuando exista una organización accesible; hasta entonces mantenerlos versionados aquí.
9. Habilitar contexto de navegador conectado para pruebas manuales; no usar Gateway Browser sin revisar condiciones y posibles costes.

## 7. Criterios de privacidad y coste

- No registrar prompts, documentos, transcripciones, nombres, correos, tokens ni URLs firmadas en telemetría.
- Usar identificadores seudónimos y retención limitada; documentar consentimiento y finalidad.
- No enviar claves al navegador, repositorio, logs, capturas ni panel de administración.
- No activar proveedores duplicados si Supabase/Cloudflare ya cubren la necesidad.
- No crear ramas de base de datos Supabase facturables, planes pagos ni servicios nuevos sin aprobación.
- Toda migración debe probarse primero en PostgreSQL aislado y tener plan de reversión.
- La rama de este documento no está vinculada a despliegue; no fusionar a `main` sin revisión y autorización.

## 8. Registro de evidencia

| Evidencia | Resultado observado | Estado |
|---|---|---|
| PostgreSQL / RLS | 17 tablas públicas; RLS habilitado en las 17 | Verificado en auditoría previa |
| Constraints | 70 observadas; 0 no validadas en comprobación previa | Verificado en auditoría previa |
| Políticas RLS | 21 observadas | Verificado en auditoría previa |
| CI previo | Run #409: 13/13 checks exitosos | Histórico; no sustituye la última ejecución |
| Smoke test PostgreSQL 17 | Run #412: fallo en FK compuesta de attachments | Bloqueador abierto |
| Datadog MSB | 0 métricas y 0 dashboards MSB encontrados | Ausencia confirmada en búsqueda |
| Mermaid | 0 diagramas existentes; límite de plan alcanzado al intentar guardar | Limitación de cuenta |
| GitBook | 0 organizaciones listadas para la conexión actual | Acceso no disponible |
| Browser | Error por falta de contexto de navegador de origen | Requiere acción del usuario |
| Gateway | 0 servidores; plan Free; navegador no iniciado | Sin infraestructura configurada |

**Última regla:** una fila solo cambia a “resuelto” cuando exista evidencia nueva y comprobable.