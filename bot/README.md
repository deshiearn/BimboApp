# A2Z bot (Render)
Telegram bot: /start sends a welcome message in the user's language with an "Open App" button. Referral links `t.me/<bot>?start=ref_<id>` open the app with the referral applied.

Render: New > Blueprint (uses ../render.yaml) or New > Web Service (Root Directory `bot`, Build `true`, Start `node server.js`, Free plan).
Env vars: `BOT_TOKEN` (from @BotFather), `WEBAPP_URL`, `WEBHOOK_SECRET` (any long random string).
The webhook is registered automatically on every start.
