# MSB — Etapa 2: revisión de configuración (Auth/2FA, backups privados, secret scanning)

Fecha: 2026-12-08. Todo en **solo lectura**: no se cambiaron ajustes de cuenta, planes, permisos, artefactos, secretos ni producción. No repite XSS ni el alcance de los PR #44/#45.

## 1. Evidencia comprobada

| Área | Comprobación (API, solo lectura) | Resultado |
|---|---|---|
| GitHub | `GET /repos/{repo}` → `security_and_analysis` | `secret_scanning`, `secret_scanning_push_protection`, `secret_scanning_non_provider_patterns`, `secret_scanning_validity_checks` y `dependabot_security_updates`: **disabled**. Repositorio `public`. |
| GitHub | `GET /repos/{repo}/branches/main` y `/protection` | `protected: false`; "Branch protection has been disabled on this repository". |
| GitHub | `GET /repos/{repo}/rulesets` | Sin rulesets. |
| Cloudflare | `GET /accounts/{id}` → `settings.enforce_twofactor` | `false`. |
| Cloudflare | `GET /user` → `two_factor_authentication_enabled` | `false`. |
| Cloudflare | `GET /accounts/{id}/members` | 1 miembro. |
| Cloudflare | `GET /accounts/{id}/r2/buckets` | HTTP 403, código 10042: R2 no está habilitado en la cuenta. |
| Supabase | Security Advisor | `auth_leaked_password_protection` (WARN); 2 funciones `SECURITY DEFINER` ejecutables por `authenticated` (WARN); 2 tablas de telemetría con RLS sin políticas (INFO). |
| Supabase | `pg_proc` de `msb_reserve_ai_usage` / `msb_finish_ai_usage` | Ambas fijan `search_path=pg_catalog, public` y filtran por `auth.uid()`. |

**Bloqueado (no verificable desde esta sesión):**
- Alertas de secret scanning y Dependabot: el proxy de la sesión deniega esas rutas.
- Permisos de Actions (token por defecto, aprobación de PR de forks): el proxy deniega esas rutas.
- MFA de la cuenta de GitHub y de Supabase: no hay API de lectura con este acceso.

## 2. Hallazgos y pasos concretos para el propietario

### H1 — 2FA de Cloudflare desactivado (Alta)
La cuenta controla Pages, el Worker de IA y el DNS; con 1 solo miembro, ese usuario es el único punto de control.
1. Cloudflare Dashboard → *My Profile* → *Authentication* → *Two-Factor Authentication*: activar con app TOTP o llave de seguridad.
2. Guardar los códigos de recuperación fuera del equipo (gestor de contraseñas).
3. Después: *Manage Account* → *Members* → activar "Enforce two-factor authentication" para la cuenta.
- **Verificación:** `GET /user` → `two_factor_authentication_enabled: true` y `GET /accounts/{id}` → `enforce_twofactor: true`.
- Hacer lo mismo en GitHub (*Settings → Password and authentication*) y Supabase (*Account → Security → MFA*); no son verificables desde aquí.

### N1 — `main` sin protección de rama (Alta, nuevo)
Cualquier push directo o fusión sin CI verde llega a `main`, y `main` despliega a producción (Cloudflare Pages). Es relevante para la integración y el "despliegue automático" pendientes de decidir.
1. *Settings → Rules → Rulesets → New branch ruleset*, objetivo `main` (gratis en repos públicos).
2. Activar: *Require a pull request before merging*; *Require status checks to pass*: `pwa-update-checks`, `schema-restore-smoke`, `restore-test`, `app-real-sync-e2e`; *Block force pushes*; *Restrict deletions*.
3. No es necesario exigir aprobaciones de revisores si solo hay un propietario; los checks son la barrera.
- **Verificación:** `GET /repos/{repo}/rulesets` lista la regla con `enforcement: active`.

### M1 — Secret scanning y push protection desactivados (Media)
Ambos son gratuitos en repositorios públicos.
1. *Settings → Code security* → activar **Secret Protection** (secret scanning) y **Push protection**.
2. Opcional: *Non-provider patterns* y *Validity checks*, y **Dependabot security updates**.
3. Revisar la pestaña *Security → Secret scanning*; si aparece una alerta, rotar el secreto en su proveedor (no copiarlo en chats ni comentarios) y cerrar la alerta como "revoked".
- **Verificación:** `GET /repos/{repo}` → `security_and_analysis.*.status: enabled`.
- Complementa a `test_msb_workflow_security.mjs` (PR #45), que solo revisa el árbol actual con patrones propios.

### M2 — Protección de contraseñas filtradas (Media)
`password_hibp_enabled` requiere plan Pro. Opciones:
- **Con Pro:** *Authentication → Providers → Email* → activar "Prevent use of leaked passwords".
- **Sin Pro (mitigación):** misma pantalla → longitud mínima ≥ 10–12 y requisitos de caracteres. Turnstile ya protege login/registro contra fuerza bruta automatizada.
- **Verificación:** el advisor `auth_leaked_password_protection` desaparece (solo con Pro).

### H2 — Backups cifrados como artefactos públicos (Alta)
Los 4 artefactos (≈4,7 MB, retención 90 días) están cifrados con GPG AES256 pero son descargables en un repositorio público; su seguridad depende solo de la passphrase. Opciones, de menor a mayor cambio:

| Opción | Coste | Cambio | Comentario |
|---|---|---|---|
| A. Repositorio **privado** dedicado solo a backups, con el mismo workflow | Gratis | Mover el workflow de backup y sus 4 secretos al repo privado; el repo de la app sigue público | Recomendada: conserva el flujo actual (artefacto + restore test) sin cambiar de proveedor. Artefactos de repos privados solo los ve quien tenga acceso. |
| B. Cloudflare R2 (bucket privado) | Plan gratuito con límites; requiere habilitar R2 (hoy deshabilitado) | Subida con token R2 de solo escritura a un bucket; restore test lee con token de solo lectura | Separa almacenamiento y repo; requiere nuevos secretos y cambios de workflow. |
| C. Seguir en este repo, solo endurecer | Gratis | Retención más corta (p. ej. 14–30 días) | No elimina la exposición; solo la reduce. |

Pasos para la opción A (sin pedir ni mover valores de secretos por chat):
1. Crear un repositorio privado (p. ej. `msb-backups`).
2. Cargar allí los mismos 4 secretos desde el gestor de contraseñas del propietario.
3. Copiar `msb-encrypted-recovery-backup.yml` (versión de #45) y los scripts que usa; ejecutar una vez con `workflow_dispatch` y confirmar el artefacto.
4. Solo entonces desactivar el workflow en el repo público y decidir si dejar expirar o borrar los 4 artefactos existentes (decisión del propietario).
- Comprobar localmente, sin compartirla, que la passphrase tenga ≥ 24 caracteres aleatorios.

### B2 — Funciones `SECURITY DEFINER` y tablas de telemetría (Baja, informativo)
- `msb_reserve_ai_usage` y `msb_finish_ai_usage` son las RPC de cuota de IA: usan `auth.uid()` y `search_path` fijo, por lo que el aviso es esperado. No se recomienda cambiarlas sin revisar el Worker de IA.
- `msb_telemetry_events` y `msb_telemetry_rate_limits` tienen RLS sin políticas: deniega todo acceso cliente, que es el comportamiento seguro si solo se escriben vía funciones o `service_role`.

## 3. Puntuación de Etapa 2 (con evidencia)
- Hoy: **7.0/10**, sin cambio respecto al informe del PR #43. #44/#45 cierran H3 y M3 al fusionarse, pero siguen sin fusionar.
- Con #44 + #45 fusionados y CI verde: ~7.5.
- + H1 (2FA) + N1 (ruleset) + M1 (secret scanning): ~8.5.
- + H2 (backups fuera del repo público): **≥ 9.0**. M2 solo con Pro; sin Pro queda como riesgo aceptado con mitigación.

## 4. Propuesta para `docs/MSB_EXECUTION_ROADMAP.md`
Añadir en la sección de Etapa 2 una tabla "Acciones del propietario" con H1, N1, M1, M2 y H2, cada una con su verificación por API, y marcar cada fila como comprobada solo cuando la verificación devuelva el valor esperado.

## 5. Verificación posterior a la fusión del PR #43 (2026-12-08, solo lectura)

### 5.1 Producción con CSP (comprobado)
- `GET https://mi-segundo-cerebro-2e2.pages.dev/` devuelve `content-security-policy`, `strict-transport-security: max-age=31536000; includeSubDomains` y `cross-origin-opener-policy: same-origin-allow-popups`. El HTML publicado contiene `MSB_VOICE_BITS_PER_SECOND` (= 32000).
- Prueba en Chromium contra producción, sin iniciar sesión y sin escribir datos:
  - supabase-js cargado; `fetch` a `/auth/v1/health` del proyecto y a `/health` del Worker de IA permitidos por la CSP.
  - pdf.js, XLSX, Mammoth y JSZip cargados con SRI.
  - OCR real con Tesseract ("PRUEBA 7").
  - Turnstile: `msbInitTurnstile()` crea el iframe de `challenges.cloudflare.com`.
  - **0 violaciones CSP y 0 errores de página.**
- No comprobado en producción: flujos con sesión iniciada. Están cubiertos por el E2E de la app real en CI (16/16 con la misma CSP).

### 5.2 Coherencia de la migración de voz (comprobado)
- Historial remoto: 20 migraciones; la última es `20261208042700 msb_voice_bucket_limits`.
- `md5` de `statements` en `supabase_migrations.schema_migrations` = `ac8f174b5ade53a85a631f785fcd935a`, idéntico al `md5` del archivo `supabase/migrations/20261208042700_msb_voice_bucket_limits.sql` (sin el salto de línea final).
- Manifiesto: 15 migraciones de la instantánea + 5 posteriores (`…203944`, `…000634`, `…004500`, `…004512`, `…042700`) = 20; `pending_production_migrations: []`.
- Estado en vivo: `voice-recordings` privado, 50 MB, `audio/*`; `msb-files` privado, 25 MB, sin cambios; 17 tablas, 21 políticas, 17 con RLS; 1 objeto de voz existente conservado.

### 5.3 Estado de la cuenta y el repositorio (comprobado, sin cambios)
| Control | Valor actual | Fuente |
|---|---|---|
| 2FA de usuario Cloudflare | `false` | `GET /user` |
| 2FA obligatoria en la cuenta Cloudflare | `false` | `GET /accounts/{id}` |
| Secret scanning / push protection (GitHub) | `disabled` / `disabled` | `GET /repos/{repo}` |
| Protección de `main` / rulesets | `protected: false` / 0 | `GET /branches/main`, `GET /rulesets` |
| Artefactos de backup | 4, cifrados, no expirados, expiran 2027-03-06/07 | `GET /actions/artifacts` (metadatos) |
| Workflow de backup en `main` | secretos a nivel de job; acciones por tag (`@v4`, `@v1`) | `main:.github/workflows/msb-encrypted-recovery-backup.yml` — lo corrige el PR #45 |

**Bloqueado para Claude (por diseño, no técnico del proyecto):**
- Activar secret scanning: el proxy de la sesión deniega escrituras de ajustes del repositorio (HTTP 403).
- Crear el ruleset de `main`: denegado por el control automático de la sesión (cambio de controles de supervisión).
- La 2FA requiere el dispositivo del propietario.

## 6. Plan verificable para los 4 artefactos públicos (sin descargarlos ni borrarlos)
1. **Detener nuevas exposiciones:** fusionar el PR #45 y, antes del próximo `schedule` (domingo 08:17 UTC), desactivar el workflow de backup en este repo (*Actions → MSB encrypted recovery backup → Disable workflow*) o moverlo al repo privado (paso 2).
   - Verificación: `GET /repos/{repo}/actions/workflows` → `state: disabled_manually`.
2. **Destino privado:** repo privado `msb-backups` con el mismo workflow (versión de #45), los mismos 4 secretos cargados por el propietario desde su gestor y una ejecución `workflow_dispatch` exitosa.
   - Verificación: el artefacto existe en el repo privado; su prueba de restauración pasa allí.
3. **Artefactos existentes:** expiran solos entre el 2027-03-06 y el 2027-03-07. Hasta entonces su protección es la passphrase (AES-256, ≥ 24 caracteres según la validación del workflow). Opciones, solo por decisión del propietario:
   - dejarlos expirar (riesgo aceptado y documentado);
   - borrarlos tras el primer backup correcto en el repo privado (`DELETE /actions/artifacts/{id}`, irreversible).
   - Verificación: `GET /actions/artifacts` → 0 artefactos `msb-encrypted-recovery-*` en el repo público.
4. **Si se sospecha que la passphrase es débil o se compartió:** rotarla en el gestor del propietario, regenerar un backup en el repo privado y borrar los 4 artefactos públicos. Nunca se comparte el valor.

## 7. Puntuación de Etapa 2 (solo con evidencia)
| Control | Estado | Evidencia |
|---|---|---|
| RLS y aislamiento entre cuentas (A no lee, modifica ni borra datos de B) | ✅ | E2E de la app real en CI (escenario de segunda cuenta; Realtime privado) |
| Storage privado y propiedad por carpeta | ✅ | Consulta en vivo (buckets privados, políticas con `auth.uid()`); E2E de voz (escritura en carpeta ajena rechazada) |
| Límites de bucket de voz | ✅ | §5.2 |
| CSP, HSTS, anti-framing y SRI en producción | ✅ | §5.1 |
| Turnstile verificado en servidor (Worker de IA) | ✅ | PR #43 |
| Privilegios mínimos del esquema público | ✅ | Manifiesto `…004512`, `verified_live` |
| Logs públicos sin rutas de Storage | ✅ | `main` sin `sha256sum --check` ruidoso |
| Secretos por paso y acciones fijadas a SHA | ⏳ | PR #45 abierto |
| 2FA en Cloudflare | ❌ | §5.3 |
| Protección de `main` | ❌ | §5.3 |
| Secret scanning / push protection | ❌ | §5.3 |
| Backups fuera del repo público | ❌ | §6 |
| Protección de contraseñas filtradas | ❌ | Requiere plan Pro |

**Puntuación: 8.0/10.** 7 controles comprobados en producción; 1 en revisión (#45); 5 dependen del propietario. Llegar a ≥ 9.0 exige #45 y al menos la 2FA, el ruleset, el secret scanning y el paso 1 de §6.
