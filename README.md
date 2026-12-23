# BimboRich: Telegram Mini App + Admin Panel

## Files
- `index.html`, `app.css`, `app.js`: user app (Telegram / iOS style, 8 languages)
- `admin/`: BimboRich Admin Panel (open `/admin/`)
- `shared.js`: data layer
- `supabase/schema.sql`: database tables and secure functions

## Current mode: DEMO
`shared.js` keeps data in the browser's localStorage. That lets you try everything now, and the app and admin sync with each other **in the same browser only**. Real users on different phones will not share data until you connect Supabase.

Open `index.html`, play through language, join channels, mining and tasks. Open `/admin/` (password `admin123`, change it in Settings) in another tab to change rates, add tasks, broadcast and so on.

## Go live (Cloudflare + Supabase)
1. Push this folder to a GitHub repository.
2. Cloudflare Pages: connect the repo, build command empty, output directory `/`. You get an `https://...pages.dev` URL.
3. Supabase: create a project, run `supabase/schema.sql` in the SQL Editor.
4. Create an admin user in Authentication, then insert its id into the `admins` table (last comment in the schema).
5. Replace the localStorage calls in `shared.js` with Supabase calls (`get_public_config`, `start_mining`, `convert_pending`, `claim_task`, `request_withdraw`, `register_user`, `leaderboard`). Use the project URL and publishable (anon) key in environment variables, never the service role key in front-end code.
6. Telegram: in @BotFather create a bot, then `/newapp` and set the Cloudflare URL as the Mini App link. Put that link in Admin, Settings, Bot link.
7. Replace the demo password login in `admin/` with Supabase Auth sign-in.

## Before real money is involved
- **User identity must be verified server-side.** In the schema, functions trust the `p_user` id sent by the client. Add a Supabase Edge Function that validates Telegram `initData` (HMAC with your bot token) and calls these functions with the service role, then revoke anon execute (instructions in the schema).
- **Channel join is not verified** right now: the app only checks that the user tapped each link. Real verification needs the bot to call `getChatMember` on each channel (bot must be an admin of the channel), done in an Edge Function.
- **Task claims** use a 6 second wait only. Link-open tasks can't be proven client-side.
- **Payouts** are manual: Mark paid only changes the record. Send the USDT yourself.
- Rewards per minute and per invite are set in Admin, Settings. Make sure the numbers fit your budget, since invite and mining rewards are paid out as real balance.
- Game and other features show "Coming soon" as requested.

## v1.2 notes
- Home: income hero (live ticking income, hr/day/month rates, Claim profit, How to earn), Mining and Balance cards, Add fund / Payout buttons.
- Wallet: Add Fund and Payout tabs, History icon in the corner. Admin sets the deposit address and approves add-fund requests.
- No emojis anywhere; all icons are inline SVG.
- v1.3: Telegram full-screen mode (profile header, safe-area insets) and Back button handling (sheets and tabs go back instead of closing the app).
- Files served by Cloudflare: index.html, app.css, app.js, i18n.js, shared.js, admin/*.


## v2.0: everything runs on the server

- The Mini App and the Admin Panel no longer keep data in the browser. All users, balances, tasks, payouts and settings live in Supabase and are handled by the Render server (`bot/`).
- One-time setup: run `supabase/bimborich.sql` in the Supabase SQL editor. On Render set `BOT_TOKEN`, `WEBHOOK_SECRET`, `ADMIN_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `WEBAPP_URL`.
- The Mini App learns the server address from the bot (`?api=` in the app URL). To open it some other way, put the Render URL in `config.js`.
- Admin Panel: open `/admin/`, enter the Render URL and the `ADMIN_KEY` password.
- Telegram sign-in is verified on the server with the signed `initData`; the browser never decides balances.

### Free-tier notes
- Render free sleeps after 15 minutes without traffic (first request takes 30-60 s). Ping `https://<your-service>.onrender.com/` every 5 minutes with UptimeRobot to keep it awake. The health check does not touch the database. One always-on free service fits the 750 free hours per month.
- Supabase free: mining is computed from timestamps, so there are no per-minute writes. Settings and users are cached in memory, the leaderboard for 60 s, the app refreshes every 60 s. The server also pings the database every 12 hours so the free project does not pause.
