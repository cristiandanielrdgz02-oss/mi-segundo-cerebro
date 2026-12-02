# Auditoría de seguridad web — MSB 8.0

Fecha: 2026-12-02  
Base revisada: `main` en `b1ea4a647875382df79d380a76824801e43cf49e`  
Rama de trabajo: `security/msb-web-hardening-2026-12-02`

## Estado y alcance

Esta auditoría es una revisión técnica de código y configuración disponible. No es una certificación, pentest externo ni prueba de aislamiento con dos cuentas reales. No se modificó `main`, no se desplegó a producción y no se cambiaron datos ni políticas de producción.

La rama tiene despliegues **Preview** de Cloudflare Pages. El último despliegue confirmado en esta revisión es el commit `a8d19907dd1e0e6705710ebabe55755c3e932f67`, URL `https://ee5964e9.mi-segundo-cerebro-2e2.pages.dev`. El siguiente commit incorpora pruebas de IndexedDB y queda pendiente confirmar su ejecución y publicación. El preview comparte el backend Supabase de producción; por eso no deben introducirse datos reales ni credenciales de uso cotidiano.

## Cambios implementados en esta rama

- Cabeceras: HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy y Permissions-Policy.
- CSP con `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'` y `form-action 'self'`.
- Se retiró `unsafe-inline` de `script-src` y se agregó `script-src-attr 'none'`.
- Los cinco bloques JavaScript inline de `index.html` se movieron a seis módulos locales bajo `js/` (incluido el nuevo controlador seguro de acciones).
- Los seis manejadores HTML inline de clic se sustituyeron por acciones delegadas; las cuatro tarjetas interactivas también admiten teclado.
- Se actualizó el test de sintaxis para analizar todos los módulos JavaScript externos y el test de cabeceras para exigir CSP sin scripts inline.
- Se fijaron las versiones del cliente Supabase JS (2.120.0) y Tesseract.js (5.1.1) para evitar referencias flotantes.
- Se sustituyó SheetJS 0.18.5 por el build oficial 0.20.3: 0.18.5 estaba afectado por Prototype Pollution (CVE-2023-30533) y ReDoS (CVE-2024-22363); el proveedor indica que 0.20.3 corrige ambas familias.
- El workflow de calidad incluye la prueba de seguridad y está configurado para ejecutarse también en esta rama.

### Limitaciones CSP conocidas

- `wasm-unsafe-eval` se mantiene para compatibilidad con OCR/Tesseract.
- `style-src 'unsafe-inline'` se mantiene porque la interfaz actual utiliza estilos inline.
- La política permite los orígenes externos actualmente usados por Supabase, el Worker, jsDelivr y cdnjs.
- La ejecución de pruebas del navegador y la comprobación externa de cabeceras HTTP aún están pendientes. El despliegue Preview confirma que Cloudflare completó la publicación, no que todas las funciones de la aplicación hayan sido probadas.



## Mejoras adicionales de recuperación y almacenamiento (rama de seguridad)

- El Service Worker utiliza una nueva versión de caché y trata como esenciales el documento principal y los seis módulos locales de la aplicación. No activa una caché nueva si falta uno de esos recursos.
- Ante errores HTTP o pérdida de red, la navegación y los scripts intentan recuperar su copia de caché; las pruebas de runtime simulan tanto respuestas 503 como desconexión.
- La interfaz informa de inmediato la pérdida de conexión y señala que hay cambios pendientes.
- Los fallos de escritura en localStorage dejan un estado de error visible durante la sesión, en lugar de ocultarse tras un mensaje posterior de sincronización.
- Las transacciones de IndexedDB ahora esperan el cierre de la transacción para confirmar escritura/lectura/eliminación, manejan abortos y cierran la conexión tanto en éxito como en error.
- Se añadieron los tests `test_msb_sw_runtime.mjs` y `test_msb_indexeddb.mjs`; ambos se integraron al workflow de calidad. También se amplió `test_msb_account_storage.mjs` para comprobar fallos de cuota de almacenamiento.
- **Estado de evidencia:** la publicación Preview anterior fue confirmada por Cloudflare; no se afirma todavía que los últimos tests hayan terminado correctamente ni que se haya validado el comportamiento en un navegador real.

## Hallazgos de Supabase

### Controles positivos verificados

- Las 16 tablas del esquema `public` tienen RLS habilitado.
- Las tablas de datos académicos aplican políticas de propiedad mediante `auth.uid()`.
- Los buckets `msb-files` y `voice-recordings` son privados.
- Las políticas de Storage limitan las operaciones a carpetas cuyo primer segmento es el UID autenticado.
- Los roles `anon`, `authenticated` y `service_role` no tienen permiso CREATE sobre el esquema `public`.
- La clave `SUPABASE_SERVICE_ROLE_KEY` del Worker aparece configurada como secreto `secret_text`; no se expuso ni se leyó su valor.
- Las rutas protegidas del Worker verifican el token con Supabase Auth; la ruta administrativa verifica además el rol en `msb_admins`.
- El control de consumo de IA se reserva y finaliza con funciones que validan `auth.uid()` y el propietario del registro.

### Advertencias que requieren criterio

1. **Protección de contraseñas filtradas desactivada.** Supabase informa que esta función está disponible en planes Pro y superiores. La organización del proyecto está en plan Free; no se puede activar desde el código SQL ni desde este conjunto de herramientas. Requiere cambiar el plan o aceptar esta limitación y habilitarla desde Auth settings cuando el plan lo permita.
2. **Dos funciones SECURITY DEFINER ejecutables por authenticated:** `msb_reserve_ai_usage` y `msb_finish_ai_usage`. El Worker las invoca con el JWT del usuario. Ambas son propiedad de `postgres`, fijan `search_path=public, pg_temp`, exigen `auth.uid()` y filtran las actualizaciones/consultas por el UID propietario. Una consulta SQL de solo lectura volvió a verificar que `anon` no tiene EXECUTE y que `authenticated` y `service_role` sí lo tienen. No se concedió acceso a `anon`.
   
   El permiso de `authenticated` es necesario para que el Worker invoque las RPC usando el JWT del usuario; revocarlo rompería la reserva y finalización de cuotas. Las tablas se referencian con esquema explícito. Se conservan sin cambios en producción. Como endurecimiento futuro, conviene rechazar explícitamente parámetros NULL con `IS DISTINCT FROM` y evaluar un `search_path` vacío en una migración probada; no se aplicó porque supondría modificar funciones de producción sin un entorno aislado para validar el flujo de IA.
3. **Telemetría sin políticas RLS.** RLS está habilitado y no hay políticas de cliente. El Worker inserta mediante la clave de servicio después de autenticar al usuario, limita el esquema del evento y comprueba una cuota por usuario. Esto parece intencional; no se debe abrir una política genérica para resolver el aviso del linter.

### Revalidación SQL de solo lectura

El 2 de diciembre de 2026 se consultaron `pg_proc`, privilegios efectivos y `pg_get_functiondef` para las dos RPC. Se confirmó owner `postgres`, `SECURITY DEFINER`, configuración de búsqueda fija, validación de identidad y filtro `user_id = auth.uid()`. La consulta no modificó datos, permisos ni definiciones.

## Worker y Cloudflare

- Las claves de proveedores y Supabase se almacenan como secretos del Worker.
- El Worker restringe CORS a la aplicación y a previews del proyecto.
- Las rutas de IA exigen sesión y aplican reserva de consumo mensual.
- La telemetría limita tamaño, tipos de evento, campos y frecuencia por usuario.
- El endpoint administrativo verifica el rol antes de consultar métricas.
- Los logs persistentes están habilitados con muestreo del 100%. El código revisado no registra cuerpos de solicitudes ni documentos, pero registra mensajes de error acotados. Debe revisarse periódicamente la retención y el contenido real de los logs.

## Evidencia de pruebas automatizadas

- Workflow `msb-production-quality.yml`, ejecución **46804043290**, commit `dc78aac16424a23558792465f7df52ee91ae9aa9`: **success** (12 pasos).
- Los nuevos tests de recuperación del Service Worker, transacciones IndexedDB y fallo de cuota se añadieron después de esa ejecución; su resultado está pendiente de confirmación.
- Los 12 pasos del job terminaron correctamente: cabeceras/CSP, sintaxis del Service Worker, sintaxis de módulos externos, contrato de actualización PWA, salvaguardas de estabilidad, backup/restore, iconos PWA, fusión de sincronización/aislamiento estático y retención de tombstones.
- La ejecución cubre pruebas automatizadas de código y contratos; no equivale a pruebas de navegador autenticado ni a una prueba real de aislamiento entre cuentas.

## Pendientes antes de declarar seguridad alta

- Abrir el Preview sin iniciar sesión y verificar que los recursos carguen sin errores CSP.
- Probar login, logout, recuperación, OCR, importación, IA, sincronización y PWA con cuenta de prueba desechable; no usar datos reales en Preview.
- Probar aislamiento con dos cuentas de prueba: lectura, escritura, actualización, borrado y acceso a archivos cruzados.
- Probar que usuarios no administradores reciben 403 en rutas administrativas y que tokens ausentes/expirados reciben 401.
- Revisar límites de Auth (CAPTCHA, rate limits, confirmación de correo y políticas de contraseña) según las opciones del plan.
- Realizar pruebas de seguridad independientes sobre Worker, Storage, RLS y flujos de eliminación de cuenta.
- Integrar únicamente después de revisión y pruebas; no hacer merge ni despliegue automático.

## Criterio de puntuación

La puntuación de seguridad no se eleva a 10/10 por añadir cabeceras o pasar comprobaciones estáticas. Requiere evidencia de pruebas de autorización, aislamiento, resistencia a abuso, funcionamiento de los flujos y revisión de configuración de plataforma.
