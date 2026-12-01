# Preparación de MSB para Capacitor

## Estado verificado (1 dic 2026)

- La aplicación actual es una PWA estática: el punto de entrada es `index.html` en la raíz.
- No existe `package.json`, configuración de Capacitor ni proyecto Android en el repositorio.
- La interfaz usa rutas web absolutas (`/...`), Supabase JS desde CDN, Tesseract.js desde CDN y un Service Worker web.
- La sesión de Supabase se persiste en el almacenamiento del navegador; los datos académicos usan claves de almacenamiento local por cuenta.
- El alta de cuenta usa una URL de retorno fija de producción (`https://mi-segundo-cerebro-2e2.pages.dev/`). El flujo de OAuth/confirmación/recuperación en Android nativo aún no está validado.

## Cambios seguros incluidos en esta fase

- Detectar el runtime nativo mediante la API pública de Capacitor, si está presente.
- No registrar el Service Worker web dentro de Android/iOS nativo.
- No mostrar el aviso de instalación PWA dentro de la app nativa.
- Mantener intacto el comportamiento PWA en Chrome y navegadores.

## Decisiones pendientes antes de crear el proyecto Android

1. Confirmar el identificador Android definitivo (applicationId, por ejemplo `com.empresa.msb`). No inventarlo: será difícil cambiarlo después de publicar.
2. Confirmar el nombre de marca y el icono final; convertir el arte aprobado a iconos Android adaptativos y recursos Play Store.
3. Definir si Capacitor empaquetará los archivos web localmente (`webDir`) o cargará una URL remota. Recomendación: empaquetado local para el shell y servicios remotos solo para APIs/datos.
4. Implementar y probar enlaces profundos para confirmación de correo, recuperación de contraseña y retorno de autenticación Supabase.
5. Validar permisos Android mínimos para cámara/archivos/notificaciones; pedirlos solo al usar cada función.
6. Añadir manejo de estado de red, errores de WebView y navegación Atrás de Android.
7. Probar persistencia y migración de datos locales entre PWA y Capacitor. No borrar ni sobrescribir datos existentes.
8. Crear `package.json`, instalar versiones compatibles de `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, generar `capacitor.config` y proyecto Android solo después de cerrar los puntos anteriores.

## Criterios de aceptación

- Las pruebas web PWA actuales siguen pasando.
- En Capacitor no se registra `/sw.js` ni se presenta `beforeinstallprompt`.
- Login, registro, confirmación de correo, recuperación, sesión persistente y cierre de sesión se prueban en dispositivo Android real.
- Tareas, clases, archivos y colas de borrado sobreviven reinicios y pérdida temporal de red.
- Ninguna credencial de servicio ni secreto de backend se incluye en el APK.
- Build Android reproducible y firmado con clave de publicación custodiada fuera del repositorio.

## Riesgos que no se deben ocultar

La detección nativa no resuelve por sí sola el retorno de Supabase Auth en una app empaquetada. La URL de retorno actual apunta a producción web y requiere configuración de deep links/redirect allowlist. Tampoco se debe asumir que el almacenamiento local de Chrome se transfiere automáticamente al contenedor Android: se necesita una estrategia de exportación/importación y pruebas de no pérdida.

Esta fase no crea ni publica APK/AAB. Es una preparación incremental y reversible.
