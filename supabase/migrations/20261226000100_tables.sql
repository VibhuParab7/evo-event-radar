-- EVO's private database. Only one person can read it. Safe to run again.
-- feed: what the nightly scan found.  mine: your plans, people, notes and settings.  sent: alerts already sent.
grant usage on schema public to authenticated, service_role;

create table if not exists public.owner (one boolean primary key default true check (one), user_id uuid not null references auth.users (id) on delete cascade);
create table if not exists public.feed (key text primary key check (length(key) <= 40), data jsonb not null, updated timestamptz not null default now());
create table if not exists public.mine (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('plan', 'pipe', 'people', 'rating', 'added', 'review', 'watch', 'settings', 'seen', 'ticket', 'push')),
  id text not null check (length(id) between 1 and 200),
  data jsonb, updated timestamptz not null, gone boolean not null default false, seen timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id), check (pg_column_size(data) < 9000000));
create index if not exists mine_seen on public.mine (user_id, seen);
create table if not exists public.sent (id text primary key check (length(id) <= 200), kind text not null, at timestamptz not null default now());

-- Nobody gets in unless a rule below says so.
alter table public.owner enable row level security;
alter table public.feed enable row level security;
alter table public.mine enable row level security;
alter table public.sent enable row level security;
revoke all on public.owner, public.feed, public.mine, public.sent from public, anon, authenticated;
grant select on public.feed to authenticated;
grant select, insert, update, delete on public.mine to authenticated;
grant all on public.owner, public.feed, public.mine, public.sent to service_role;

create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.owner where user_id = (select auth.uid())) $$;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated, service_role;

drop policy if exists "only the owner reads the feed" on public.feed;
create policy "only the owner reads the feed" on public.feed for select to authenticated using ((select public.is_owner()));
drop policy if exists "only the owner uses their own rows" on public.mine;
create policy "only the owner uses their own rows" on public.mine for all to authenticated using (user_id = (select auth.uid()) and (select public.is_owner())) with check (user_id = (select auth.uid()) and (select public.is_owner()));

-- Two devices can change the same thing. The later change wins, and an older copy arriving late is ignored.
create or replace function public.later_wins() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated < old.updated then return null; end if;
  new.updated := least(new.updated, clock_timestamp() + interval '5 minutes'); new.seen := clock_timestamp(); return new;
end $$;
drop trigger if exists later_wins on public.mine;
create trigger later_wins before insert or update on public.mine for each row execute function public.later_wins();

-- How full the free database is, for the Control room.
create or replace function public.db_size() returns bigint language sql stable security definer set search_path = '' as $$ select pg_catalog.pg_database_size(pg_catalog.current_database()) $$;
revoke all on function public.db_size() from public, anon, authenticated;
grant execute on function public.db_size() to service_role;
