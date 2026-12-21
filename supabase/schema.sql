-- A2Z Airdrop: Supabase schema (run in SQL Editor)
-- Security model: the public (anon) app talks ONLY through the SECURITY DEFINER functions below.
-- Tables have RLS enabled with no anon policies, so nobody can read or write them directly.
-- The admin panel must use Supabase Auth (an admin user) once you move off demo mode.

create extension if not exists pgcrypto;

create table if not exists app_settings (
  id int primary key default 1 check (id = 1),
  app_name text not null default 'A2Z Airdrop',
  currency text not null default 'USDT',
  per_minute numeric(20,8) not null default 0.00001,
  per_invite numeric(20,8) not null default 0.05,
  session_hours numeric not null default 24,
  min_convert numeric(20,8) not null default 0.0005,
  min_withdraw numeric(20,8) not null default 1,
  bot_link text not null default 'https://t.me/YourBot/app',
  force_join boolean not null default true,
  maintenance boolean not null default false,
  features jsonb not null default '{"mining":true,"game":true,"tasks":true,"invite":true}'
);
insert into app_settings (id) values (1) on conflict do nothing;

create table if not exists admins (user_id uuid primary key references auth.users on delete cascade);

create table if not exists app_users (
  id text primary key,                       -- e.g. tg123456789
  name text not null, username text, photo text,
  balance numeric(20,8) not null default 0 check (balance >= 0),
  pending numeric(20,8) not null default 0 check (pending >= 0),
  mining_active boolean not null default false,
  mining_start timestamptz, last_tick timestamptz,
  invites int not null default 0,
  ref_by text references app_users(id),
  banned boolean not null default false,
  lang text, theme text not null default 'system', notif boolean not null default true,
  joined boolean not null default false,
  wallet_address text, wallet_network text default 'TRC20',
  created_at timestamptz not null default now()
);

create table if not exists channels (id uuid primary key default gen_random_uuid(), name text not null, link text not null);
create table if not exists tasks (id uuid primary key default gen_random_uuid(), title text not null, reward numeric(20,8) not null, link text not null, active boolean not null default true);
create table if not exists user_tasks (user_id text references app_users(id) on delete cascade, task_id uuid references tasks(id) on delete cascade, state text not null, started_at timestamptz not null default now(), primary key (user_id, task_id));
create table if not exists ads (id uuid primary key default gen_random_uuid(), title text not null, body text, link text, active boolean not null default true);
create table if not exists broadcasts (id uuid primary key default gen_random_uuid(), title text not null, body text not null, created_at timestamptz not null default now());
create table if not exists payouts (id uuid primary key default gen_random_uuid(), user_id text not null references app_users(id), amount numeric(20,8) not null check (amount > 0), address text not null, network text not null, status text not null default 'pending' check (status in ('pending','paid','rejected')), created_at timestamptz not null default now());
create table if not exists fund_log (id uuid primary key default gen_random_uuid(), user_id text references app_users(id), amount numeric(20,8) not null, note text, created_at timestamptz not null default now());

alter table app_settings enable row level security; alter table admins enable row level security;
alter table app_users enable row level security; alter table channels enable row level security;
alter table tasks enable row level security; alter table user_tasks enable row level security;
alter table ads enable row level security; alter table broadcasts enable row level security;
alter table payouts enable row level security; alter table fund_log enable row level security;

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;

-- Admin full access to every table (authenticated admin users only)
do $$ declare t text; begin
  foreach t in array array['app_settings','app_users','channels','tasks','user_tasks','ads','broadcasts','payouts','fund_log'] loop
    execute format('drop policy if exists admin_all on %I', t);
    execute format('create policy admin_all on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Public config (safe fields only)
create or replace function get_public_config() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'settings', (select to_jsonb(s) from app_settings s where id = 1),
    'channels', coalesce((select jsonb_agg(c) from channels c), '[]'),
    'tasks',    coalesce((select jsonb_agg(t) from tasks t where active), '[]'),
    'ads',      coalesce((select jsonb_agg(a) from ads a where active), '[]'),
    'broadcasts', coalesce((select jsonb_agg(b order by b.created_at desc) from broadcasts b), '[]'))
$$;

-- Mining: credits whole elapsed minutes, never beyond the session end
create or replace function mine_tick(p_user text) returns void language plpgsql security definer set search_path = public as $$
declare u app_users; s app_settings; ends timestamptz; mins int;
begin
  select * into s from app_settings where id = 1;
  select * into u from app_users where id = p_user for update;
  if not found or not u.mining_active then return; end if;
  ends := u.mining_start + make_interval(hours => s.session_hours::int);
  mins := floor(extract(epoch from (least(now(), ends) - u.last_tick)) / 60);
  if mins > 0 then
    update app_users set pending = pending + mins * s.per_minute, last_tick = last_tick + make_interval(mins => mins) where id = p_user;
  end if;
  if now() >= ends then update app_users set mining_active = false where id = p_user; end if;
end $$;

create or replace function start_mining(p_user text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform mine_tick(p_user);
  update app_users set mining_active = true, mining_start = now(), last_tick = now()
   where id = p_user and not banned and not mining_active;
end $$;

create or replace function convert_pending(p_user text) returns numeric language plpgsql security definer set search_path = public as $$
declare amt numeric; s app_settings;
begin
  select * into s from app_settings where id = 1;
  perform mine_tick(p_user);
  select pending into amt from app_users where id = p_user for update;
  if amt is null or amt < s.min_convert then raise exception 'below minimum'; end if;
  update app_users set balance = balance + pending, pending = 0 where id = p_user;
  return amt;
end $$;

create or replace function claim_task(p_user text, p_task uuid) returns void language plpgsql security definer set search_path = public as $$
declare ut user_tasks; r numeric;
begin
  select * into ut from user_tasks where user_id = p_user and task_id = p_task for update;
  if not found or ut.state <> 'started' or now() - ut.started_at < interval '6 seconds' then raise exception 'not claimable'; end if;
  select reward into r from tasks where id = p_task and active;
  if r is null then raise exception 'task inactive'; end if;
  update user_tasks set state = 'claimed' where user_id = p_user and task_id = p_task;
  update app_users set balance = balance + r where id = p_user and not banned;
end $$;

create or replace function request_withdraw(p_user text, p_amount numeric, p_addr text, p_net text) returns uuid language plpgsql security definer set search_path = public as $$
declare s app_settings; pid uuid;
begin
  select * into s from app_settings where id = 1;
  if p_amount < s.min_withdraw then raise exception 'below minimum'; end if;
  update app_users set balance = balance - p_amount, wallet_address = p_addr, wallet_network = p_net where id = p_user and not banned; -- CHECK (balance >= 0) blocks overdraw
  if not found then raise exception 'user not found or banned'; end if;
  insert into payouts (user_id, amount, address, network) values (p_user, p_amount, p_addr, p_net) returning id into pid;
  return pid;
end $$;

create or replace function register_user(p_id text, p_name text, p_username text, p_photo text, p_ref text) returns void language plpgsql security definer set search_path = public as $$
declare s app_settings;
begin
  if exists (select 1 from app_users where id = p_id) then return; end if;
  select * into s from app_settings where id = 1;
  insert into app_users (id, name, username, photo, ref_by) values (p_id, p_name, p_username, p_photo, case when p_ref <> p_id and exists (select 1 from app_users where id = p_ref) then p_ref end);
  update app_users set balance = balance + s.per_invite, invites = invites + 1 where id = (select ref_by from app_users where id = p_id);
end $$;

create or replace function leaderboard() returns table (id text, name text, photo text, invites int) language sql stable security definer set search_path = public as $$
  select id, name, photo, invites from app_users where not banned order by invites desc limit 10
$$;

-- IMPORTANT: p_user is client-supplied here, so anyone who knows another user's id could act as them.
-- Before launch, verify Telegram initData on a Supabase Edge Function (HMAC with your bot token) and call these
-- functions from there with the service role, then revoke execute from anon:
--   revoke execute on function mine_tick, start_mining, convert_pending, claim_task, request_withdraw, register_user from anon;
grant execute on function get_public_config(), leaderboard() to anon, authenticated;
grant execute on function mine_tick(text), start_mining(text), convert_pending(text), claim_task(text, uuid), request_withdraw(text, numeric, text, text), register_user(text, text, text, text, text) to anon, authenticated;

-- After creating your admin user in Authentication > Users, run:
-- insert into admins (user_id) values ('<that user uuid>');
