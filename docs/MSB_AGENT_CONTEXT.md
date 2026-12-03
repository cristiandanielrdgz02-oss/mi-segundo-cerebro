# MSB agent context

Updated: 2026-12-03. GitHub `cristiandanielrdgz02-oss/mi-segundo-cerebro` is the source of truth. Use a work branch and reviewable commits. Never merge or deploy without explicit authorization.

## Current implementation and verified state

- Main is a static, web-first PWA with HTML/JavaScript, a service worker, Supabase SQL migrations and Node-based `.mjs` checks. No root `package.json` or lockfile is present, so there is no npm dependency graph to assume.
- `supabase/migrations` on main contains `20261201072000_extend_admin_dashboard_ai_usage_metrics.sql` and `20261201100000_fix_admin_active_users_counter.sql`. Supabase reports PostgreSQL 17.12 and 13 remote records; overlapping migration names have different version IDs, plus 11 remote records have no corresponding tracked file. Reconcile file contents and migration history before any push or repair; do not fabricate, stamp, or replay migrations.
- PR #31 (`codex/fix-schema-snapshot-fk-order-2026-12-03`) is open, unmerged, and has successful PostgreSQL 17 restore and PWA Actions (run #419). It corrects snapshot restore order/syntax, backup validation and the 25 MiB local-file limit.
- The current Cloudflare `msb-ai-api` Worker source was fetched read-only and restored to `cloudflare/msb-ai-api/worker.js` on the tooling audit branch. Its provider cap is 90,000 source characters, while the route truncates input at 200,000 before an unreachable over-200,000 check. The other Worker source endpoint returned an empty body. One Worker has persistent invocation logs with query-string redaction disabled; do not log sensitive query values. No production Worker was modified.
- Supabase security advisors currently report: 2 INFO RLS tables without policies (`msb_telemetry_events`, `msb_telemetry_rate_limits`); 2 WARN authenticated-executable SECURITY DEFINER usage functions; 1 WARN leaked-password protection disabled. Review each policy/function with owners and tests before changing production.
- Postman has a team workspace and collection named `MSB — API Tests` with two requests to postman-echo.com, not MSB endpoints. The connected toolset has no collection-run action, so it has no MSB contract test evidence.
- Datadog searches for MSB dashboards, monitors and metrics returned no matching data. Cloudflare Pages is linked to GitHub main; read-only Worker/Pages API access works.
- One Mermaid Chart personal diagram named `MSB — Arquitectura e integraciones` exists. Better Design catalog search works. GitBook site access is unverified because an organization ID the connector can reach is not available. Browser automation is blocked until the user accepts Gateway's updated Terms at https://trygateway.sh/app/legal/accept.
- Cloudinary account usage is available, but no MSB code/service link was found. Do not add Cloudinary while Supabase Storage remains the likely file store.
- OpenAI Platform connector exposes setup/key-management actions, not a read-only proof of MSB usage. Never create or reveal keys during audit.

## Agent operating rules

1. Read the current branch and Actions before editing.
2. Consult Context7 for the specific SDK/API behavior being changed.
3. Keep production inspections read-only. Do not run destructive requests, alter auth/schema, deploy, merge, create keys, or install paid services.
4. Add tests that assert boundaries and failure cases; report commands and exact results.
5. Record changed paths, branch, commit, test evidence, and unresolved risks in a work-branch document.
6. Treat `sources/` in the local ChatGPT mirror as read-only reference, not a checkout.
