-- Users who started the Telegram bot (used for broadcasts). Run once in the Supabase SQL editor.
create table if not exists public.bot_users (
  chat_id    bigint primary key,
  first_name text,
  username   text,
  lang       text,
  ref        text,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
create index if not exists bot_users_active_idx on public.bot_users (active);
-- RLS on with no policies: only the service role key (kept on the Render server) can read or write.
alter table public.bot_users enable row level security;
