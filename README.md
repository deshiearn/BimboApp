# BimboRich: Telegram Mini App + Admin Panel

Production setup. All data (users, balances, tasks, payouts, settings) lives on the server (Render) and in Supabase. The browser never decides a balance.

## Parts
- Cloudflare Worker `bimboapp` (static files): `index.html`, `app.css`, `app.js`, `i18n.js`, `shared.js`, `config.js`, `admin/*`. Auto-deploys from GitHub (`wrangler.jsonc`, `.assetsignore`).
- Render web service: `node server.js` (Telegram bot, Mini App API `/api/*`, Admin API `/admin/*`, broadcast).
- Supabase: run `supabase/bimborich.sql` once in the SQL editor.

## Render environment variables
`BOT_TOKEN`, `WEBHOOK_SECRET`, `WEBAPP_URL` (the Cloudflare URL), `ADMIN_KEY` (admin password), `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`.
Never put the service key or bot token in the front-end or in Git. Without Supabase the API answers 503 (set `ALLOW_MEMORY=1` only for local tests).

## First run
1. Open the bot, send /start, open the app.
2. Open `/admin/`, enter the Render URL and `ADMIN_KEY`. Dashboard must show Storage: supabase.
3. Admin > Settings: deposit address, rates, bot link. Admin > Tasks, Ads, Control (channels, force join) to add your real content. Nothing is pre-filled.

## Free tier notes
- Mining is computed from timestamps: no per-minute writes. Config and users are cached in memory; leaderboard cached 60 s.
- Render free sleeps after 15 min idle: ping `https://<service>.onrender.com/` every 5 minutes with UptimeRobot. Run a single instance only.
- A keepalive query every 12 h stops the free Supabase project from pausing.
- Channel join is verified with `getChatMember` for public channels where the bot is an admin.
- Payouts are manual: Mark paid only updates the record, send the USDT yourself.
