# MSB tooling playbook

## Safe development loop

1. GitHub is canonical. Branch from current main; inspect diff before creating a PR. Keep each fix isolated.
2. Use Context7 to resolve the exact package/API docs before implementation. Context7 resolved Supabase docs successfully in this audit.
3. For Supabase, read project, migration history, tables and advisors first. Use read-only SQL for diagnosis. Never push, alter Auth settings, or reconcile migration history by stamping without a reviewed plan and backup/restore proof.
4. For Cloudflare, use GET for inventory/source/health. Save source to GitHub only after scanning it for embedded secrets. Deployments remain a separate, explicitly approved step.
5. Postman collections/contracts may be inspected safely. Do not claim they execute until a collection runner or an explicit safe preview endpoint is available and the run has recorded evidence.
6. Datadog needs an actual MSB service, metrics and monitors. A connected account with empty searches is not production observability.
7. Keep design tokens in MSB itself. Use Better Design for review and design-system discovery, not as a new runtime dependency. Store Mermaid source in GitHub; sync diagrams only after review.
8. Use GitBook only when an accessible organization/site is confirmed. Cloudinary should be added only if it solves a storage requirement that Supabase Storage cannot meet. OpenAI API secrets stay in managed secret storage and are never generated or copied during audits.

## Admin diagnostics panel

Prefer a read-only admin endpoint with server-side authorization and bounded queries. Show service health/last check, sync cursor and last successful sync, sanitized incident counts, AI request/error/token totals by provider/model, latency percentiles, backup age and last restore-test result, audit status, and last deployment commit/time. Never expose payloads, user text, tokens, connection strings or raw logs. Keep high-cardinality identifiers out of charts; paginate incidents; include stale-data timestamps. Source service health from health endpoints, sync state from existing sync metadata, AI metrics from the existing admin metrics RPC, and backups/audits from scheduled jobs. Datadog remains optional until MSB telemetry is intentionally instrumented and a cost/retention plan is approved.

## Current order and provisional scores

The repository does not define authoritative names for the seven stages in this mission; these are provisional workstream scores, not a release approval:

1. Snapshot restore and CI: **8/10** — PostgreSQL 17 Actions green on PR #31; PR remains open and the stage gate is not declared complete.
2. Migration reconciliation: **3/10** — 13 remote records versus 2 tracked SQL files; content/history audit required.
3. Worker source and version control: **7/10** — AI Worker source recovered on this branch; second Worker source endpoint returned an empty body.
4. AI input limit: **5/10** — code has a 90,000-character provider cap and accepts/truncates a larger request; behavior needs an explicit contract and tests.
5. Backup restore and 25 MiB boundary: **8/10** — fixes and tests are on PR #31; CI is green, PR is unmerged.
6. Supabase security and backups: **4/10** — advisor findings above; backup inventory/restore evidence still needs review.
7. Observability, admin diagnostics and release docs: **4/10** — Supabase metrics RPC exists; no MSB Datadog metrics/monitors, Postman execution evidence, or confirmed GitBook site.

Do not start the next stage as complete until the preceding stage has evidence and scores at least 9/10. These scores are an audit snapshot and must be updated from fresh evidence.
