# MSB — Auditoría de seguridad, Etapa 2 (trabajo paralelo, 2026-12-08)

Alcance:
- secretos en GitHub;
- privilegios por defecto de `supabase_admin`;
- protección de contraseñas en Supabase Auth;
- 2FA de Cloudflare.

La auditoría XSS no forma parte de este informe (la realiza otro agente).

Reglas respetadas:
- No se modificaron datos, roles, configuración de Auth ni de Cloudflare.
- No se rotaron credenciales.
- No se fusionó ni desplegó nada.
- Ningún valor secreto aparece en este documento.

Tipos de evidencia:
- **[LECTURA]** consulta de solo lectura a producción (Supabase SQL, API de Cloudflare o API de GitHub);
- **[ESCANEO]** análisis automatizado del repositorio;
- **[DOC]** documentación oficial vigente.

---

## 1. Resumen de hallazgos por gravedad

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| H1 | **Alta** | La única cuenta de Cloudflare (Super Administrator) **no tiene 2FA** y la exigencia de 2FA está desactivada. Esa cuenta controla Pages, el Worker de IA y sus secretos (incluida la clave `service_role` de Supabase). | Requiere al propietario |
| H2 | **Alta** | El repositorio es **público** y conserva **4 respaldos completos de producción cifrados** (BD, usuarios de Auth con hashes de contraseña y archivos de Storage) como artefactos de Actions, con caducidad en marzo de 2027. Su protección depende solo de la fortaleza de la frase de paso (GPG simétrico AES-256). Un atacante que los descargue puede probar contraseñas sin conexión y sin límite. | Requiere al propietario |
| H3 | **Alta** (privacidad) | **Los logs públicos de Actions publican rutas de Storage de usuarios reales.** `sha256sum --check` sin `--quiet` imprime `msb-files/<uuid del usuario>/<nombre de archivo> OK` por cada objeto respaldado: 8 rutas, con el identificador de usuario y el nombre de archivo elegido por él. Ocurre en el job de respaldo y en `restore-test`, `storage-api-restore-test` y `auth-api-restore-test`, que **se ejecutan en cada PR**. Comprobado en las ejecuciones 47761975698 y 47630981462 y en los jobs del PR #43 (`629031b`): 8 rutas en cada uno; 0 correos, 0 JWT, 0 hashes, 0 URLs con contraseña. | Corrección preparada; necesita un PR separado |
| M1 | Media | El secret scanning y la push protection de GitHub están **desactivados**, aunque son gratuitos en repositorios públicos. | Requiere al propietario |
| M2 | Media | La protección contra contraseñas filtradas **no está disponible en el plan Free** (requiere Pro). La organización está en **Free**. | Bloqueo de plan; hay mitigaciones |
| M3 | Media | Varios workflows exponen secretos de producción (`MSB_BACKUP_DB_URL`, `MSB_BACKUP_SERVICE_ROLE_KEY`, `MSB_BACKUP_PASSPHRASE`) en el `env` de **todo el job**. Con eso, la acción de terceros `supabase/setup-cli@v1`, fijada por etiqueta y no por SHA, se ejecuta con esos secretos en su entorno. | Corrección en repositorio, propuesta |
| B1 | Baja (latente) | Hay 24 privilegios por defecto amplios para `anon`/`authenticated`: **18** de `supabase_admin` (esquemas `public`, `graphql`, `graphql_public`) y **6** de `postgres` en `storage`. **Hoy no afectan a ningún objeto.** | Mitigado; detección propuesta |
| OK | — | No hay secretos en el historial: 889 commits, 56 ramas. | Confirmado |

**Decisión del propietario (comentario en el PR #43, 2026-12-08):** el repositorio **se mantiene público durante el desarrollo**. Las correcciones de H2 y H3 se diseñan compatibles con un repositorio público; no se recomienda cambiar la visibilidad.

**Discrepancias aclaradas (solo contabilidad, sin nueva inspección):**
- **874 frente a 889 commits.** El primer escaneo (registrado en la hoja maestra del PR #43) se ejecutó antes de traer todas las ramas remotas y cubrió los 874 commits disponibles en ese momento. El segundo se ejecutó después de `git fetch origin '+refs/heads/*:refs/remotes/origin/*'` y cubrió 889 commits de 56 ramas. Ambos dieron 0 secretos. La cifra vigente es **889 commits, 56 ramas** (`git rev-list --all`).
- **38 frente a 39 sinks XSS.** 38 son asignaciones `innerHTML` (expresión `innerHTML\s*\+?=` en `index.html`) y 1 es el `document.write` del manifiesto. El total de sinks es **39**: la auditoría del otro agente contó ambos tipos y la mía separó el `document.write`. No hay diferencia en lo revisado.

---

## 2. Secretos en GitHub

**Evidencia [ESCANEO]:**
- Se analizaron los 889 commits de las 56 ramas remotas (`git log --all -p`, solo líneas añadidas) con patrones de:
  - JWT `service_role`, `sb_secret_`;
  - claves de OpenAI, Anthropic, Google y Groq;
  - tokens de GitHub (`ghp_`, `github_pat_`), AWS (`AKIA`) y Cloudflare;
  - claves privadas PEM, secretos de Turnstile (`0x4AAAAAAA…`);
  - URLs de Postgres con contraseña;
  - asignaciones genéricas `secret|password|passphrase|api_key`.
- La salida solo muestra tipo, archivo y commit; nunca el valor.

**Resultados:**
- **0 coincidencias** en todas las familias de secretos reales.
- Clave publicable de Supabase (`sb_publishable_…`) en `index.html` y versiones antiguas: **falso positivo**, es pública por diseño y está protegida por RLS.
- 56 coincidencias de "password" con 16 caracteres: son el atributo HTML `autocomplete="current-password"`. **Falso positivo.**
- 2 coincidencias en `scripts/e2e_msb_two_browser_contexts.mjs`: prefijo de una contraseña sintética que se genera con `randomUUID()` en cada prueba. **Falso positivo.**
- No hay archivos `.env`, `.dev.vars`, `.pem`, `.key` ni de credenciales en el repositorio.
- Workflows: todas las credenciales se leen de `secrets.*`; ningún `echo` de secretos ni `set -x`; los permisos de token son `contents: read` donde se declaran.
- No se pudo ejecutar `gitleaks`: la política del entorno no permite ejecutar binarios descargados.
- La API de alertas de secret scanning no es accesible desde este entorno, pero la configuración del repositorio confirma que **está desactivado** (M1).

**H2: respaldos cifrados en un repositorio público [LECTURA].**
- Artefactos activos:
  - `msb-encrypted-recovery-47761975698`
  - `msb-encrypted-recovery-47630981462`
  - `msb-encrypted-recovery-47607891698`
  - `msb-encrypted-recovery-47601920095`
- Tamaño: unos 4,7 MB cada uno.
- Retención: 90 días.
- Según la documentación de GitHub, en repositorios públicos los artefactos pueden descargarse con cualquier cuenta de GitHub con sesión iniciada.
- La prueba anónima desde este entorno no es concluyente, porque el proxy puede añadir credenciales; no se descargó ningún artefacto.
- Contenido según `msb-encrypted-recovery-backup.yml`:
  - volcado de la base de datos;
  - exportación de `auth.users` e `auth.identities`;
  - objetos privados de Storage.

**Auditoría de los artefactos [LECTURA, sin descargar ni abrir su contenido]:**
- **Quién puede acceder:** cualquier cuenta de GitHub con sesión iniciada, por ser repositorio público ([DOC] GitHub). Los consumidores legítimos son los jobs de restauración, mediante `actions/download-artifact` con `GITHUB_TOKEN` y `actions: read`.
- **Contenido** (deducido del workflow, no inspeccionado): `msb-recovery.tar.gz.gpg`, cifrado con GPG simétrico AES-256 y la frase del secreto `MSB_BACKUP_PASSPHRASE`. Contiene esquema y datos de `public`, `auth.users` y `auth.identities` (con hashes de contraseña) y los objetos privados de Storage.
- **Retención:** `retention-days: 90`. Las 4 caducan entre el 2027-03-06 y el 2027-03-07. Se genera uno nuevo cada domingo (`cron 17 8 * * 0`) y en cada envío del disparador.
- **Riesgo:** quien descargue el archivo puede intentar adivinar la frase sin conexión y sin límite. La protección depende solo de su entropía, que no se puede ni debe verificar desde aquí.

**Estrategia privada compatible con un repositorio público** (propuesta; nada se ha ejecutado):
1. **Repositorio privado auxiliar solo para respaldos** (recomendada por ser el cambio mínimo).
   - Crear `mi-segundo-cerebro-backups` (privado) con los dos workflows de respaldo y restauración y los secretos de respaldo.
   - Sus jobs hacen checkout de este repositorio público para usar los scripts.
   - Los artefactos, sus logs y los secretos quedan en el repositorio privado. El repositorio público conserva la E2E de la app real, que no usa datos reales.
   - Requiere que el propietario cree el repositorio y copie los secretos en él; no hay que revelar ningún valor.
2. **Alternativa: bucket R2 privado.** El job de respaldo sube el `.gpg` a un bucket privado con un token de R2 de solo escritura en ese bucket. Los jobs de restauración usan otro token de solo lectura. Los artefactos públicos dejan de usarse.
3. **Los 4 artefactos existentes:** quedan como están. **Borrarlos es destructivo**: decide el propietario, y solo después de comprobar que existe un respaldo válido en el destino privado.
4. **Requisito de la frase de paso**, a comprobar por el propietario **localmente y sin compartirla**: al menos 32 caracteres generados aleatoriamente (por ejemplo, `openssl rand -base64 32`). Si no lo cumple, generar una nueva en el gestor de secretos de GitHub, crear un respaldo nuevo y tratar los artefactos antiguos como expuestos.
5. Opcional al regenerar: endurecer la derivación de clave con `--s2k-mode 3 --s2k-count 65011712 --s2k-digest-algo SHA512`.
6. Activar el secret scanning y la push protection (M1): Settings → Code security → Secret Protection. Son gratuitos en repositorios públicos.
7. Activar 2FA en la cuenta de GitHub del propietario. No se puede comprobar desde aquí.

**H3: corrección preparada (PR separado, sin tocar producción):**
- Usar `sha256sum --check --quiet` en las 4 verificaciones que hoy listan cada archivo (`msb-encrypted-recovery-backup.yml:99`, `msb-recovery-restore-test.yml:121,123,326,418`); la línea 546 ya usa `--quiet`. Así solo se imprimen los fallos.
- Los logs antiguos siguen siendo públicos hasta que caduquen (90 días) o el propietario los borre. Borrarlos es destructivo y es decisión suya.

**M3: corrección propuesta (cambio de repositorio, sin tocar producción):**
- Mover los secretos del `env` del job al `env` de los pasos que los necesitan.
- Fijar `supabase/setup-cli`, `actions/checkout`, `actions/upload-artifact` y `actions/download-artifact` a un SHA de commit concreto, con la versión en un comentario.
- Prueba necesaria: ejecutar los workflows de respaldo y restauración y comprobar que terminan igual.

---

## 3. Privilegios por defecto de `supabase_admin` (y `postgres` en `storage`)

**Evidencia [LECTURA]** (`pg_default_acl` con `aclexplode`):

| Propietario | Esquema | Objetos | `anon` y `authenticated` reciben |
|---|---|---|---|
| supabase_admin | public | tablas | SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN |
| supabase_admin | public | secuencias | SELECT, UPDATE, USAGE |
| supabase_admin | public | funciones | EXECUTE |
| supabase_admin | graphql | tablas, secuencias, funciones | los mismos privilegios |
| supabase_admin | graphql_public | tablas, secuencias, funciones | los mismos privilegios |
| postgres | storage | tablas, secuencias, funciones | los mismos privilegios |

Total: 24 entradas (12 combinaciones × 2 roles). **Corrección al informe anterior:** solo 18 pertenecen a `supabase_admin`; 6 pertenecen a `postgres` en `storage`.

**Riesgo real hoy [LECTURA]:**
- `public`: 17 tablas, 1 secuencia y 8 funciones, **todas propiedad de `postgres`**. Hay 0 objetos de `supabase_admin`, así que esos privilegios por defecto no se aplican a nada.
- `pg_graphql` **no está instalado** (extensiones: plpgsql, pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault). `graphql` tiene 0 objetos y `graphql_public`, 1 objeto de la plataforma.
- `storage`: sus tablas no son de `postgres`. Los privilegios por defecto de `postgres` allí solo afectarían a objetos que `postgres` creara en `storage`, lo que no hace la app.
- El activador de eventos `ensure_rls` (`rls_auto_enable`) activa RLS en tablas nuevas. Eso no cubre `TRUNCATE`.

**Cuándo se volvería un riesgo:**
- Si alguien instala una extensión **en el esquema `public`** desde el Dashboard. Las extensiones se instalan como `supabase_admin`, y sus tablas y funciones heredarían esos privilegios, incluido `TRUNCATE` para `anon`.
- Lo mismo con cualquier objeto que la plataforma cree en `public`.

**Procedimiento oficial [DOC]:**
- La guía de Supabase para cerrar privilegios automáticos ("Securing your API → Default privileges") **solo cubre `for role postgres`**, y PR #41 ya lo aplicó.
- `supabase_admin` es un rol reservado de la plataforma: el rol `postgres` no es miembro y la documentación no ofrece forma de modificarlo.
- Supabase anunció que cambiará el valor por defecto de la plataforma para revocar estas concesiones automáticas.
- No corresponde una migración del proyecto: fallaría por falta de permisos o, peor, requeriría escalar privilegios, cosa que no se intentó.

**Propuesta segura, reversible y verificable:**
1. **Regla operativa:** instalar siempre las extensiones en el esquema `extensions`, nunca en `public`.
2. **Control de detección:** añadir esta consulta de solo lectura a la verificación periódica del manifiesto. Debe devolver 0; un valor distinto bloquea el cierre de cualquier etapa:

   ```sql
   select count(*) from (
     select c.oid from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and pg_get_userbyid(c.relowner)<>'postgres'
     union all
     select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and pg_get_userbyid(p.proowner)<>'postgres'
   ) x;
   ```

   Puede añadirse al manifiesto como `public_objects_not_owned_by_postgres: 0` junto a la verificación en vivo.
3. **Petición a soporte de Supabase** (texto sugerido para el propietario, desde Dashboard → Support):
   > Project ref wgkduvgciqzbvsvwxbvo. Please revoke the default privileges for role supabase_admin in schemas public, graphql and graphql_public that grant ALL on tables, USAGE/SELECT/UPDATE on sequences and EXECUTE on functions to anon and authenticated, in line with the announced platform change to revoke automatic grants. We have already applied the equivalent change for role postgres.
4. Los 6 privilegios de `postgres` en `storage`: técnicamente se pueden revocar (son del propio rol), pero `storage` es un esquema gestionado por Supabase y el riesgo es nulo hoy. **Se recomienda no tocarlos** y documentarlos como aceptados.

---

## 4. Supabase Auth: protección contra contraseñas filtradas

**Evidencia:**
- [LECTURA] La organización `Mi Segundo Cerebro` está en el plan **free** (`tier_free`).
- [DOC] "Password security": *"Leaked password protection is available on the Pro Plan and above."* Usa la API Pwned Passwords de HaveIBeenPwned.
- [LECTURA] El asesor de seguridad sigue mostrando `auth_leaked_password_protection` (WARN).
- [LECTURA] Turnstile **sí** se valida en el servidor: Supabase Auth rechaza el inicio de sesión sin token o con un token inválido (`captcha_failed`).

**Instrucciones exactas para el propietario:**
1. Pasar la organización a **Pro**: Dashboard → Organization settings → Billing → Change plan.
2. Dashboard → proyecto → **Authentication → Sign In / Providers → Email**.
   - (La documentación enlaza a `/dashboard/project/_/auth/providers?provider=Email`.)
   - Activar **"Prevent use of leaked passwords"**.
   - En la misma pantalla:
     - **Minimum password length** ≥ 10, idealmente 12;
     - **Password requirements** = dígitos, minúsculas, mayúsculas y símbolos;
     - **Secure password change**: activado.
   - Guardar.
3. Alternativa por la Management API (campos `password_hibp_enabled` y `password_min_length`, confirmados en el contrato de la API que usa el CLI de Supabase) con un token personal del propietario (nunca pegarlo en un chat):
   - `PATCH https://api.supabase.com/v1/projects/wgkduvgciqzbvsvwxbvo/config/auth` con cuerpo JSON `{"password_hibp_enabled": true, "password_min_length": 12}`.
   - Verificar después con `GET` en la misma ruta.
4. Verificación posterior: el aviso `auth_leaked_password_protection` desaparece del asesor de seguridad.
   - Una prueba de registro con una contraseña filtrada conocida debe fallar con `weak_password`.
   - Hacerla en un entorno de pruebas o con un correo desechable; no en cuentas reales.

**Si se mantiene el plan Free (mitigaciones sin coste):**
- Subir la longitud mínima y los caracteres obligatorios: está disponible en Free, en la misma pantalla.
- Opcional, en la aplicación: comprobar la contraseña con la API de rangos k-anonimato de Pwned Passwords al registrarse o cambiarla. Solo se envían 5 caracteres del hash SHA-1.
  - Es una defensa en el cliente, se puede eludir llamando a la API directamente.
  - Turnstile, la limitación de peticiones de Auth y la cuota por usuario ya reducen el abuso.
  - Requiere implementación y pruebas: **no implementado**, por la regla de no añadir funcionalidades.

---

## 5. Cloudflare: 2FA

**Evidencia [LECTURA]** (API de Cloudflare: `GET /accounts/{id}`, `GET /user`, `GET /accounts/{id}/members`):
- Cuenta `standard`, `enforce_twofactor: false`.
- **1 miembro**, rol "Super Administrator - All Privileges", **sin 2FA** (`two_factor_authentication_enabled: false`).
- No se pudieron listar los tokens de API de la cuenta (403 por permisos de esta sesión).

**Procedimiento seguro (sin riesgo de quedarse fuera):**
1. Iniciar sesión en el panel de Cloudflare con un navegador de confianza.
2. **Profile → Authentication → Two-Factor Authentication**. Activar con:
   - una **app de autenticación** (TOTP);
   - si es posible, una **llave de seguridad** (WebAuthn/passkey) como segundo método.
3. **Guardar los códigos de recuperación** fuera del ordenador (impresos o en un gestor de contraseñas). Sin ellos, perder el teléfono implica una recuperación lenta con soporte.
4. Cerrar sesión y volver a entrar para comprobar que el segundo factor funciona.
5. Solo entonces: **Manage Account → Members → "Enforce Two-Factor Authentication"** (`enforce_twofactor: true`). Con un solo miembro, protege sobre todo a futuros miembros. El paso 2 es lo que reduce el riesgo hoy.
6. Revisar **Profile → API Tokens**:
   - borrar los tokens que no se usen;
   - preferir tokens con permisos mínimos y caducidad a la Global API Key.
7. Recomendación equivalente para las cuentas de **GitHub** y **Supabase** del propietario, que controlan el código y la base de datos.

**Verificación posterior [LECTURA, la repetiré cuando se me pida]:** `GET /user` → `two_factor_authentication_enabled: true`, y `GET /accounts/{id}` → `settings.enforce_twofactor: true`.

---

## 6. Puntuación de la Etapa 2, basada en evidencia

**Controles demostrados:**
- RLS 17/17;
- Storage privado;
- privilegios mínimos de `postgres` (PR #41) verificados en vivo y con la E2E de la app real;
- dependencias externas con SRI (PR #43, en verde, sin fusionar);
- Turnstile validado en el servidor;
- el Worker rechaza peticiones sin sesión o con JWT falsificado;
- sin secretos en el historial.

**Riesgos abiertos:** H1 y H2 son altos y dependen del propietario; M1 a M3 son medios; además, no hay CSP ni HSTS.

**Puntuación actual: 7.0/10.** Baja respecto al 8.0 provisional porque esta auditoría encontró H1, H2 y H3, que no estaban contabilizados. H3 se corrige con un cambio pequeño en los workflows (PR separado).

**Ruta a 9/10 o más:**

| Acción | Quién | Puntuación estimada |
|---|---|---|
| H1: 2FA en Cloudflare | Propietario | +0.5 |
| H2: respaldos en un destino privado (repositorio auxiliar o R2) y requisito de la frase comprobado localmente por el propietario | Propietario y yo | +0.5 |
| H3: `--quiet` en las verificaciones (PR separado) | Yo | +0.3 |
| M1: secret scanning y push protection | Propietario | +0.2 |
| M3: secretos por paso y acciones fijadas por SHA | Yo, con pruebas | +0.2 |
| M2: Pro con protección contra contraseñas filtradas, o en Free longitud y complejidad mínimas | Propietario | +0.2 / +0.1 |
| CSP y HSTS probados en navegador (coordinado con la auditoría XSS) | Pendiente | +0.3 |

Con H1, H2, M1 y M3 resueltos y la CSP probada, la Etapa 2 alcanzaría **9.0–9.4/10**.

---

## 7. Cómo incorporarlo a `docs/MSB_EXECUTION_ROADMAP.md`

Propuesta, sin editar la hoja maestra desde este trabajo paralelo para no chocar con el otro agente:
- Añadir al final de la sección de la Etapa 2 un apartado **"Auditoría paralela 2026-12-08 (secretos, supabase_admin, Auth, Cloudflare)"** con:
  - la tabla de la sección 1;
  - un enlace a este informe;
  - la puntuación revisada (7.0/10) y su justificación.
- Sustituir en la sección "Continuación de auditoría de seguridad" la frase "permanecen 24 entradas … propiedad de `supabase_admin`" por: **"18 de `supabase_admin` y 6 de `postgres` en `storage`; hoy no afectan a ningún objeto (0 objetos de `public` fuera de `postgres`)"**.
- Marcar como cerrado el pendiente "escaneo de secretos del historial" (sección 2).
- Añadir H3 (rutas de Storage en logs públicos) a la tabla de riesgos y, cuando se fusione su PR separado, marcarlo como corregido citando la ejecución que lo demuestre.
- Añadir a "Pendientes del propietario": H1, H2 (destino privado de los respaldos y comprobación local de la frase, sin compartirla), M1 y M2, con los procedimientos de las secciones 2, 4 y 5.
- Registrar la decisión del propietario: el repositorio se mantiene público durante el desarrollo.
