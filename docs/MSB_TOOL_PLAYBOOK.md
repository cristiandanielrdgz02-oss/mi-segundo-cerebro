# MSB — Playbook de integración de complementos

Fecha: 2026-12-03
Proyecto: Mi Segundo Cerebro (MSB)
Fuente de verdad del código: https://github.com/cristiandanielrdgz02-oss/mi-segundo-cerebro
Contexto maestro: docs/MSB_AGENT_CONTEXT.md

## Propósito
Este documento asigna a cada integración una función concreta dentro del ciclo de desarrollo de MSB. Los complementos no son agentes autónomos coordinados entre sí ni reciben automáticamente memoria compartida. Este playbook es el contrato operativo común: consultarlo antes de usar una integración relevante y registrar en GitHub los hallazgos que afecten al proyecto.

## Reglas comunes para todos
1. El objetivo actual es la aplicación web: estabilidad, seguridad, funcionalidad, privacidad, recuperación y experiencia real. APK/Play Store queda para una etapa posterior.
2. Nunca asumir que una integración conoce MSB por el nombre del workspace. Darle el enlace del repositorio, la rama/commit, el contexto maestro y la tarea específica.
3. Priorizar inspección de solo lectura. Los cambios van en rama o entorno de prueba, con diff y pruebas.
4. No publicar, fusionar, borrar datos/medios, alterar permisos, modificar dominios, cambiar secretos ni ejecutar operaciones irreversibles sin revisión y autorización específica.
5. No compartir secretos, tokens, service-role keys, datos personales ni contenido real de usuarios con herramientas externas.
6. Cada hallazgo debe incluir: evidencia, archivo/endpoint/objeto afectado, severidad, impacto, reproducción, recomendación, prueba de regresión y estado.
7. Context7 ayuda a usar correctamente APIs y librerías; no sustituye el código fuente, la revisión de seguridad ni las pruebas.
8. No duplicar trabajo: comprobar issues, ramas, pruebas y documentación existentes antes de crear otros artefactos.

## Instrucciones por complemento

### Context7 — referencia técnica prioritaria
Antes de cambiar código que use una librería, framework, runtime o API:
- Resolver la librería oficial exacta y, cuando sea posible, la versión usada por MSB.
- Consultar un concepto concreto, no una pregunta genérica.
- Prioridad: Supabase Auth/RLS/RPC/Storage; Cloudflare Workers; JavaScript/Web APIs; Service Workers, Cache API e IndexedDB; bibliotecas de hojas de cálculo, OCR y multimedia realmente usadas.
- Comparar la documentación con package/versiones, código existente y compatibilidad del runtime.
- Resumir el criterio técnico y su fuente; no copiar ejemplos a ciegas ni actualizar dependencias solo por novedad.
- Si la documentación no cubre el caso o contradice el comportamiento observado, detener el cambio y verificar con pruebas/documentación oficial adicional.

### GitHub — fuente de verdad y control de cambios
- Revisar primero rama, commit, issues, historial, archivos y workflows.
- Trabajar en ramas descriptivas; commits pequeños y reversibles.
- Revisar diff completo, tests y estado de CI.
- Mantener main y producción intactos hasta que el cambio esté validado y aprobado.
- Abrir PR cuando los permisos lo permitan; si no, dejar la rama lista y reportar la limitación.
- Actualizar este playbook/contexto cuando cambie arquitectura, estado o proceso.

### Ponytail — simplificación segura
- Buscar complejidad innecesaria, duplicación, dependencias evitables y código muerto demostrable.
- Preferir borrar o reutilizar antes que agregar abstracciones.
- Proponer el menor diff posible.
- Nunca eliminar validación, seguridad, autorización, manejo de errores, accesibilidad, recuperación ni protección de datos para reducir líneas.
- Todo cambio debe tener prueba de regresión; no hacer limpieza masiva especulativa.

### Postman — contratos y pruebas de API
- Mantener workspace dedicado a MSB y nombrar colecciones por servicio/entorno.
- Organizar colecciones para Worker principal, msb-ai-api y APIs Supabase que se prueben.
- Documentar método, ruta, auth requerida, parámetros, esquema de entrada/salida, códigos de error, límites y efectos secundarios.
- Usar variables de entorno separadas para local/preview/producción; nunca guardar secretos reales en variables compartidas o exportaciones.
- Probar casos positivos, no autenticado, rol incorrecto, datos inválidos, límites, CORS y errores.
- Las pruebas destructivas y de borrado se simulan o ejecutan solo en entorno aislado con datos ficticios.
- Mantener colecciones sincronizadas con el contrato real; no inventar endpoints.

### Supabase — datos, identidad y autorización
- Empezar con inspección de esquema, migraciones, policies, grants, funciones, índices y advisories.
- Verificar RLS y aislamiento entre dos usuarios de prueba; no inferir seguridad solo porque RLS esté activado.
- Para SECURITY DEFINER, revisar owner, search_path fijo, nombres schema-qualified, auth.uid(), validación de propiedad y grants EXECUTE.
- Diferenciar hallazgos intencionales (p. ej. tablas de telemetría accesibles solo por service role) de exposición accidental.
- No ejecutar migraciones ni cambiar policies/grants en producción sin SQL revisado, respaldo/rollback y aprobación.
- No consultar ni mostrar valores de secretos o datos personales.

### Cloudflare — web, Workers y entrega
- Verificar Pages, preview/production deployments, Workers, bindings, headers, rutas, compatibilidad y logs.
- Comprobar que preview corresponde a la rama y commit esperados.
- Auditar auth, CORS allowlist, límites de cuerpo, rate limiting, manejo de errores, observabilidad y exposición de secretos.
- No desplegar Workers, Pages, cambiar DNS/domains, bindings o secrets sin aprobación específica.
- Diferenciar build/deploy exitoso de funcionamiento autenticado real.

### Cloudinary — medios y recursos
- Primero inventariar recursos, carpetas, formatos, tamaños, metadata, uso y cuotas.
- Determinar si MSB realmente depende de Cloudinary y localizar referencias en el código antes de proponer integración.
- Optimizar derivados (formatos/tamaños) preservando originales y accesibilidad.
- No borrar, mover ni sobrescribir assets sin mapear dependencias y validar backups.
- No subir archivos privados o datos de usuarios sin autorización.

### BrowserAct — automatización web
- Usarlo solo para flujos de navegador reproducibles en preview y cuentas de prueba.
- Verificar login, navegación, formularios, importación, administración, actualización PWA, offline y recuperación.
- Registrar pasos, resultado visible, errores de consola/red cuando estén disponibles y evidencia.
- No realizar compras, envíos externos, cambios administrativos ni borrados reales; no automatizar producción con cuentas reales.
- Si una acción tiene efecto persistente, detenerse antes de confirmarla.

### Browser — comprobación manual
- Abrir preview del commit que se está auditando, no una URL asumida.
- Probar flujos desde la perspectiva del usuario y reportar diferencias entre escritorio/móvil.
- Usar exclusivamente datos/cuentas de prueba para acciones de escritura.
- Browser verifica comportamiento visual y funcional; no reemplaza pruebas de API, seguridad ni CI.

### Code — implementación
- Usar para escribir cambios concretos, acotados y revisables en el repositorio.
- Leer primero instrucciones, convenciones, pruebas y arquitectura existente.
- Consultar Context7 antes de APIs/versiones inciertas.
- Evitar reescrituras amplias; añadir pruebas que reproduzcan el fallo.
- No incluir secretos ni dependencias nuevas sin justificar.

### Gateway — infraestructura
- No usar por defecto: solo si MSB depende de servidores/SSH/servicios administrados por Gateway.
- Antes de ejecutar comandos, inspeccionar host, propósito, entorno, alcance y plan de reversión.
- Preferir comandos de lectura; evitar reinicios, cambios de firewall, actualizaciones o borrados sin autorización.
- No copiar credenciales ni datos privados a resultados o logs.

### GitBook — documentación operativa
- Si existe sitio/espacio de MSB, mantener guías de arquitectura, despliegue, recuperación, pruebas y operación alineadas con el repositorio.
- Usar change requests para cambios documentales; no publicar directamente sin revisión.
- No crear un sitio duplicado si el repositorio ya es la documentación vigente y no existe un espacio útil.
- Enlazar archivos/commits concretos para que las guías sean verificables.

### Mermaid Chart — arquitectura y flujos
- Crear diagramas solo cuando aclaren arquitectura, autorización, sincronización, importación, IA o recuperación.
- Cada diagrama debe corresponder al código/flujo vigente y llevar fecha/commit de referencia.
- Guardar diagramas útiles y enlazarlos desde docs; evitar diagramas decorativos o desactualizados.
- Un diagrama no demuestra que el sistema funcione ni sustituye pruebas.

### OpenAI Developers — IA y APIs de OpenAI
- Consultar documentación vigente antes de cambiar endpoints, SDK, modelos, herramientas, autenticación o manejo de respuestas.
- Revisar límites, timeouts, reintentos, privacidad, costes, validación de salida y manejo de errores.
- Mantener claves en secretos del Worker; nunca en frontend, repositorio, Postman exportado ni logs.
- Comparar proveedor/modelo configurado realmente con el código y el contrato de MSB.

### Gmail — comunicaciones
- Uso limitado a notificaciones o comunicaciones que el usuario haya solicitado.
- No enviar correos, compartir datos del proyecto ni contactar terceros por iniciativa propia.
- Para pruebas, usar borradores o destinatarios de prueba y revisar contenido antes del envío.

### Plugin Management — conexiones y permisos
- Inventariar complementos conectados y capacidades reales cuando sea necesario.
- No instalar, desconectar, cambiar permisos ni autorizar scopes sin acción explícita del usuario.
- No asumir que instalar un complemento le entrega el contexto o acceso al repositorio.
- Preferir permisos mínimos necesarios.

### Default templates y Template Creator — entregables auxiliares
- Usar plantillas para informes de auditoría, planes de prueba, métricas y documentación ejecutiva.
- El contenido técnico debe derivarse de evidencia de GitHub, CI y servicios; no inventar métricas ni sustituir el repositorio.
- Evitar crear artefactos si un Markdown mantenible en docs/ es suficiente.

## Flujo coordinado de trabajo
1. GitHub identifica la rama/commit y el área afectada.
2. Context7 valida documentación y compatibilidad de las APIs implicadas.
3. Supabase/Cloudflare inspeccionan el servicio real según corresponda.
4. Code implementa el cambio mínimo; Ponytail revisa simplificación y deuda.
5. Postman valida contratos/API; BrowserAct/Browser valida flujos reales en preview.
6. Mermaid documenta flujos complejos; GitBook mantiene guías cuando haya un espacio existente.
7. CI de GitHub ejecuta pruebas automatizadas.
8. Se registra en GitHub el resultado, evidencia, limitaciones y siguiente paso.
9. Solo después de revisión y autorización se integra a main y se despliega.

## Formato de reporte obligatorio
- Área / rama / commit:
- Hallazgo y severidad:
- Evidencia reproducible:
- Riesgo e impacto:
- Cambio realizado (o motivo de no cambiar):
- Pruebas ejecutadas y resultado:
- Pendientes / limitaciones:
- Estado: pendiente, en reparación, validado en preview, aprobado para integración.

## Estado de configuración
Este playbook es el contexto central compartido del proyecto. No significa que se hayan instalado instrucciones persistentes dentro de cada proveedor. Cada complemento debe recibir el enlace a este documento/contexto cuando se use y operar dentro de sus límites de acceso.
