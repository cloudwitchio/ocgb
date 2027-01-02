-- ============================================================================
-- OCGB Korean Golf League — Monthly Tournament Green Fee Tracker & Live Sync
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
--
-- Prerequisite: supabase/accounting.sql (for public.is_ocgb_account_admin())
--
-- Security Model:
--   • ocgb_tournament_fees table:
--       - Anonymous (logged-out): ZERO direct table access
--       - Authenticated OCGB members: READ-ONLY access (amount, status, date)
--       - 4 Authorized Board Officers: FULL CRUD access
--   • get_tournament_paid_member_ids(p_tournament_id) RPC:
--       - Safe public badge lookup returning ONLY paid member_id list
--         (no dollar amounts, payment methods, or notes exposed)
--       - Powers live "Green Fee Paid" badges on /schedule/talega-opener
-- ============================================================================

-- 1. Tournament Green Fee Payments Table
create table if not exists public.ocgb_tournament_fees (
  tournament_id text not null,
  member_id text not null,
  member_name text not null,
  team_id text not null default '',
  is_paid boolean not null default false,
  amount numeric(10, 2) not null default 139.00 check (amount >= 0),
  payment_method text not null default 'venmo',
  paid_date date,
  notes text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_by_name text not null default '',
  updated_at timestamptz not null default now(),
  primary key (tournament_id, member_id)
);

create index if not exists idx_ocgb_tournament_fees_tid
  on public.ocgb_tournament_fees (tournament_id, is_paid);

-- 2. Strict Row Level Security (Members Read, 4 Officers Write, Anon Blocked)
alter table public.ocgb_tournament_fees enable row level security;

drop policy if exists "Authenticated members read tournament fees" on public.ocgb_tournament_fees;
create policy "Authenticated members read tournament fees"
  on public.ocgb_tournament_fees for select
  to authenticated
  using (true);

drop policy if exists "Account admins insert tournament fees" on public.ocgb_tournament_fees;
create policy "Account admins insert tournament fees"
  on public.ocgb_tournament_fees for insert
  to authenticated
  with check (public.is_ocgb_account_admin());

drop policy if exists "Account admins update tournament fees" on public.ocgb_tournament_fees;
create policy "Account admins update tournament fees"
  on public.ocgb_tournament_fees for update
  to authenticated
  using (public.is_ocgb_account_admin())
  with check (public.is_ocgb_account_admin());

drop policy if exists "Account admins delete tournament fees" on public.ocgb_tournament_fees;
create policy "Account admins delete tournament fees"
  on public.ocgb_tournament_fees for delete
  to authenticated
  using (public.is_ocgb_account_admin());

revoke all on public.ocgb_tournament_fees from anon;
grant select, insert, update, delete on public.ocgb_tournament_fees to authenticated;

-- 3. Safe Badge-Only RPC for Schedule / Talega Opener Entry List
--    Returns ONLY member_id values where is_paid = true (zero financial data exposed)
create or replace function public.get_tournament_paid_member_ids(p_tournament_id text)
returns table (member_id text)
language sql
stable
security definer
set search_path = public
as $$
  select f.member_id
  from public.ocgb_tournament_fees f
  where f.tournament_id = p_tournament_id
    and f.is_paid = true;
$$;

grant execute on function public.get_tournament_paid_member_ids(text) to anon, authenticated;

-- 4. Seed the 11 already-paid 2027 Jan Talega Opener players (safe idempotent insert)
insert into public.ocgb_tournament_fees (
  tournament_id, member_id, member_name, team_id, is_paid, amount, payment_method, paid_date, updated_by_name
) values
  ('t1-talega', 'john-chun',      'John Chun',      'white-tigers',    true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'albert-kim',     'Albert Kim',     'white-tigers',    true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'jonathan-cho',   'Jonathan Cho',   'white-tigers',    true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'jeeseong-chung', 'Jeeseong Chung', 'white-tigers',    true, 139.00, 'venmo', '2026-12-31', 'Initial Seed'),
  ('t1-talega', 'jehyung-kim',    'Jehyung Kim',    'blue-dragons',    true, 139.00, 'venmo', '2026-12-31', 'Initial Seed'),
  ('t1-talega', 'wongu-kim',      'Wongu Kim',      'blue-dragons',    true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'richard-kuk',    'Richard Kuk',    'red-phoenix',     true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'chongho-choi',   'Chongho Choi',   'black-tortoises', true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'paul-kim',       'Paul Kim',       'black-tortoises', true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'ilam-park',      'Ilam Park',      'black-tortoises', true, 139.00, 'venmo', '2026-12-30', 'Initial Seed'),
  ('t1-talega', 'sungjin-lee',    'Sungjin Lee',    'black-tortoises', true, 139.00, 'venmo', '2026-12-31', 'Initial Seed')
on conflict (tournament_id, member_id) do nothing;
