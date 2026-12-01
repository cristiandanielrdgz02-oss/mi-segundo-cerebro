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
