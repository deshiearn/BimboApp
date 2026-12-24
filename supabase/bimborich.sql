-- BimboRich: all tables used by the Render server. Safe to run more than once.
-- Run in Supabase: SQL Editor -> New query -> paste -> Run.

-- 1) Telegram bot users (for broadcasts)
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

-- 2) App settings, channels, tasks, ads, in-app messages (one small row each)
create table if not exists public.app_config (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3) Mini App users
create table if not exists public.app_users (
  id       text primary key,                 -- "tg" + Telegram user id
  name     text not null default '',
  username text not null default '',
  photo    text not null default '',
  balance  numeric(20,8) not null default 0,
  pending  numeric(20,8) not null default 0,
  invites  integer not null default 0,
  banned   boolean not null default false,
  created  bigint not null default 0,        -- ms since epoch
  data     jsonb not null default '{}'::jsonb -- lang, theme, mining, wallet, tasks ...
);
create index if not exists app_users_invites_idx on public.app_users (invites desc);
create index if not exists app_users_created_idx on public.app_users (created desc);

-- 4) Money records
create table if not exists public.payouts (
  id text primary key, uid text not null, name text not null default '',
  amount numeric(20,8) not null, address text not null default '', network text not null default '',
  status text not null default 'pending', time bigint not null
);
create index if not exists payouts_uid_idx on public.payouts (uid);
create index if not exists payouts_status_idx on public.payouts (status, time desc);

create table if not exists public.deposits (
  id text primary key, uid text not null, name text not null default '',
  amount numeric(20,8) not null, network text not null default '', txid text not null default '',
  status text not null default 'pending', time bigint not null
);
create index if not exists deposits_uid_idx on public.deposits (uid);
create index if not exists deposits_status_idx on public.deposits (status, time desc);
create unique index if not exists deposits_txid_uq on public.deposits (txid);

create table if not exists public.funds (
  id text primary key, uid text not null, name text not null default '',
  amount numeric(20,8) not null, note text not null default '', time bigint not null
);
create index if not exists funds_uid_idx on public.funds (uid);

-- 4b) Tasks created by users (advertiser tasks, paid from the creator's balance)
create table if not exists public.user_tasks (
  id         text primary key,
  owner      text not null,
  owner_name text not null default '',
  title      text not null,
  link       text not null,
  reward     numeric(20,8) not null,
  slots      integer not null,
  done       integer not null default 0,
  remaining  integer not null,
  status     text not null default 'pending',
  time       bigint not null
);
create index if not exists user_tasks_owner_idx  on public.user_tasks (owner, time desc);
create index if not exists user_tasks_status_idx on public.user_tasks (status, time desc);

-- 5) Security: Row Level Security on, no policies = only the server's service key can read/write.
alter table public.bot_users  enable row level security;
alter table public.app_config enable row level security;
alter table public.app_users  enable row level security;
alter table public.payouts    enable row level security;
alter table public.deposits   enable row level security;
alter table public.funds      enable row level security;
alter table public.user_tasks enable row level security;

-- 5b) Let the server's service_role use the tables (needed on newer Supabase projects)
grant usage on schema public to service_role;
grant all on public.bot_users, public.app_config, public.app_users, public.payouts, public.deposits, public.funds, public.user_tasks to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- 6) One-call dashboard numbers (keeps the admin dashboard to a single request)
create or replace function public.admin_stats() returns json language sql stable as $$
  select json_build_object(
    'users',            (select count(*) from public.app_users),
    'miners',           (select count(*) from public.app_users where data->'mining'->>'active' = 'true'),
    'balance',          (select coalesce(sum(balance),0) from public.app_users),
    'invites',          (select coalesce(sum(invites),0) from public.app_users),
    'pendingPayouts',   (select count(*) from public.payouts where status = 'pending'),
    'pendingPayoutAmt', (select coalesce(sum(amount),0) from public.payouts where status = 'pending'),
    'paidTotal',        (select coalesce(sum(amount),0) from public.payouts where status = 'paid'),
    'pendingDeposits',  (select count(*) from public.deposits where status = 'pending'),
    'botUsers',         (select count(*) from public.bot_users where active)
  );
$$;
revoke all on function public.admin_stats() from public, anon, authenticated;
grant execute on function public.admin_stats() to service_role;
