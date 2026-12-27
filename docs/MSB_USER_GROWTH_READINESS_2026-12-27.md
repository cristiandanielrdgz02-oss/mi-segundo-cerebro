# MSB — Preparación para recepción y crecimiento de usuarios

Fecha de auditoría: 2026-12-27  
Rama base revisada: `main`  
Commit revisado: `ca2bfdfa59434e1e14a39faed06430142d5f5ca8`

## Objetivo

Preparar MSB para recibir usuarios procedentes de TikTok y otros canales sin comprometer seguridad, privacidad, estabilidad ni claridad de uso. Este documento separa capacidades ya presentes de mejoras propuestas; no declara funciones como desplegadas si no hay evidencia.

## Hallazgos comprobados en el código actual

1. **Acceso y registro:** la pantalla pública presenta elección entre iniciar sesión y crear cuenta. El formulario contempla nombre, correo, contraseña, confirmación de contraseña y contenedor de Turnstile.
2. **Seguridad de autenticación:** existe una prueba de contrato que exige Turnstile en registro, inicio de sesión, reenvío de confirmación y recuperación de contraseña. No se debe quitar ni degradar esta protección para reducir fricción.
3. **Bienvenida posterior al acceso:** existe una guía de bienvenida con resumen de Pendientes, Agenda, Estudio, Memoria de voz y Captura universal. Incluye opción de saltar y botón para comenzar.
4. **Ayuda:** existe una vista de ayuda accesible mediante botón flotante, con opción de volver a mostrar la bienvenida.
5. **Sincronización y aislamiento:** el CI contiene pruebas para fusión de cambios, Realtime, cambios entre cuentas, eliminaciones entre dispositivos y recuperación. Estas pruebas reducen riesgos técnicos, pero no equivalen a una prueba de carga de muchos usuarios simultáneos.
6. **Publicación:** `test_msb_public_build.mjs` comprueba que el build público contiene los recursos requeridos y no publica archivos internos del repositorio.
7. **Analítica de adquisición:** en esta auditoría del HTML principal y de los contratos de pruebas revisados no se encontró evidencia suficiente para certificar un embudo de adquisición con eventos de visita → registro → primera actividad → retorno. No se debe afirmar que ese panel ya existe.

## Brechas prioritarias

### P0 — Antes de impulsar tráfico significativamente

- Añadir una explicación pública, breve y orientada al beneficio antes de pedir registro: qué es MSB, para quién sirve y qué puede hacer la persona al entrar.
- Mantener dos llamadas a la acción claras: «Crear cuenta» y «Ya tengo cuenta».
- Explicar por qué se solicita la verificación de seguridad, sin ocultarla ni eliminarla.
- Revisar visualmente registro, inicio de sesión, recuperación y bienvenida en móvil, con pruebas reales de navegador y sin cuentas de producción de terceros.
- Definir una ruta de soporte visible: cómo reportar un problema y qué información no debe compartir el usuario (contraseñas, códigos, datos privados).

### P1 — Medición respetuosa de la privacidad

Diseñar un embudo mínimo con métricas agregadas:
- visitas a la página pública;
- inicio y finalización del registro;
- primera actividad completada;
- retorno a 7 días;
- errores técnicos por flujo.

Antes de instrumentar, documentar consentimiento, minimización de datos, retención, acceso y exclusión de contenido privado. No registrar contraseñas, tokens, texto de tareas, archivos, transcripciones ni contenido académico.

### P1 — Capacidad y operación

- Ejecutar pruebas de carga controladas en entorno desechable; no generar tráfico artificial contra producción.
- Definir umbrales de latencia y error para login, carga inicial y sincronización.
- Revisar límites y cuotas de Supabase, Cloudflare y Worker antes de aumentar tráfico pagado.
- Preparar un procedimiento de respuesta a incidentes y un canal para reportes de usuarios.
- No mover ni borrar los backups existentes: el traslado permanece fuera de este bloque hasta nueva autorización.

## Criterios de aceptación

- Una persona que llega desde un video entiende el propósito de MSB antes de crear cuenta.
- Puede iniciar registro o login desde móvil sin perderse.
- La guía inicial conduce a una primera acción útil y se puede repetir desde Ayuda.
- Turnstile, aislamiento de cuentas, RLS, límites y recuperación permanecen intactos.
- El embudo solo mide eventos mínimos y agregados; no recopila contenido privado.
- Hay evidencia de pruebas móviles, de navegador y de carga en un entorno no productivo antes de afirmar capacidad para una cifra concreta de usuarios.

## Orden de implementación propuesto

1. Mejorar la presentación pública de la pantalla de acceso (sin alterar autenticación).
2. Añadir pruebas automatizadas para contenido, accesibilidad básica y navegación de las llamadas a la acción.
3. Validar el recorrido completo en móvil con Playwright y entorno desechable.
4. Diseñar e instrumentar métricas agregadas después de revisión de privacidad.
5. Medir capacidad con pruebas controladas y registrar límites reales.
6. Publicar una guía de ayuda/soporte y un proceso de revisión de feedback.

## Límites de esta auditoría

- No se han creado usuarios ni modificado cuentas.
- No se han cambiado datos, secretos, políticas RLS, configuración de Turnstile ni servicios de producción.
- No se ha ejecutado una prueba de carga.
- No se ha afirmado una capacidad máxima de usuarios.
- No se han movido ni eliminado backups.
