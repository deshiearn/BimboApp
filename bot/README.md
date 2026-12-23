# BimboRich server (Render)
Telegram bot: /start sends a welcome message in the user's language with an "Open App" button. Referral links `t.me/<bot>?start=ref_<id>` open the app with the referral applied.

Render: New > Blueprint (uses ../render.yaml) or New > Web Service (Root Directory `bot`, Build `true`, Start `node server.js`, Free plan).
Env vars: `BOT_TOKEN` (from @BotFather), `WEBAPP_URL`, `WEBHOOK_SECRET` (any long random string).
The webhook is registered automatically on every start.

## Broadcast (admin panel -> Broadcast)
Extra env vars: `ADMIN_KEY` (any secret; typed into the admin panel), `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` (server only, never put it in front-end code).
Run `supabase/bot_users.sql` once in Supabase. Users are saved when they press Start. Without Supabase they are kept in memory and lost on restart.
Endpoints (header `x-admin-key`): `GET /stats`, `POST /broadcast`, `GET /broadcast/status?id=`.
