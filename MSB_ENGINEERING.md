# MSB engineering baseline

## Source of truth
- Frontend: `index.html`
- PWA worker: `sw.js`
- Cloudflare AI Worker: `worker.js`
- Production branch: `main`
- Preview branch: `msb-prueba`

The Cloudflare Worker source was recovered from the deployed Worker and checked into this repository. Secrets are intentionally not included. Cloudflare bindings and secrets remain managed in the Worker environment.

## Safe change protocol
1. Work in a dedicated branch.
2. Run `node --check worker.js` and `node test_msb7_static.mjs`.
3. Review the GitHub Actions result and preview deployment.
4. Test login, logout, password recovery, AI (Gemini primary and OpenAI fallback), admin, sync, delete-account on a disposable account, and PWA installation/update.
5. Merge to production only after all checks pass.

## Auth diagnostics
The Worker distinguishes a missing/invalid session from Supabase rate limiting and service outages. Never log bearer tokens, refresh tokens, user content, or full provider request bodies.

## PWA cache policy
- Navigation: network-first with cached shell fallback.
- JavaScript and CSS: network-first; cached fallback only when offline.
- Images and fonts: cache-first.
- Increment `CACHE_NAME` and manifest asset query versions when shipping a shell change.

## Known operational follow-ups
- Check Supabase Auth email rate limits and SMTP before repeated recovery/signup tests.
- Check Cloudflare Worker logs for structured Gemini fallback status/code; do not expose API key values.
- Validate account deletion only with a disposable user and verify every database table and private Storage bucket.
- Keep database schema migrations additive and reviewed; do not run destructive cleanup against production data as a diagnostic.
