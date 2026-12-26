# BimboApp – project rules for Claude

## Rule: every GitHub push must also be deployed to Cloudflare, then checked
Whenever code is pushed to GitHub, deploy the same files to Cloudflare in the same task, then verify.
(Exception: once GitHub is connected to the Worker under Cloudflare, Settings, Builds, pushes deploy automatically. Then only verify the build.)

- Cloudflare account: deshiearnofficial@gmail.com (id 334d4ba417c939153891bb2d16f190a8)
- Worker (static assets): `bimboapp`, URL https://bimboapp.deshiearnofficial.workers.dev/ (admin at `/admin/`)
- Served files: index.html, config.js, app.css, app.js, game.js, logo.png, logo.webp, i18n.js, shared.js, admin/index.html, admin/admin.css, admin/admin.js, admin/broadcast.js
  (README.md, CLAUDE.md, supabase/, bot/, render.yaml, server.js are not served; changes there need no Cloudflare deploy)

### Deploy steps (Cloudflare MCP: `execute`)
1. Hash each served file locally: first 32 hex chars of sha256(base64(file bytes) + extension without dot).
   Manifest = `{ "/path": { hash, size } }`.
2. POST `/accounts/{id}/workers/scripts/bimboapp/assets-upload-session` with `{ manifest }` -> `jwt`, `buckets`.
3. For files whose hash is in `buckets`, POST multipart to `/accounts/{id}/workers/assets/upload?base64=true`
   with header `Authorization: Bearer <jwt>`, one part per hash holding the base64 content.
   Verify each hash inside the call before uploading. The last upload returns the completion `jwt`.
   Use `String.raw` for file text so backslashes are not altered.
4. PUT `/accounts/{id}/workers/scripts/bimboapp` (multipart): metadata `{ main_module: "worker.js", compatibility_date, assets: { jwt: <completion>, config: { html_handling: "auto-trailing-slash", not_found_handling: "none" } }, bindings: [{ type: "assets", name: "ASSETS" }] }`
   plus `worker.js` = `export default { async fetch(request, env) { return env.ASSETS.fetch(request); } };`
5. Enable `workers.dev`: POST `.../workers/scripts/bimboapp/subdomain` `{ enabled: true, previews_enabled: false }`.

### Check
Confirm the deployment list shows a new deployment and ask the user to open the URL if it cannot be fetched from the session.
