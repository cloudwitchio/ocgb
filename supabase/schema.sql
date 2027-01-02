-- ============================================================================
-- OCGB Korean Golf League — Supabase Production Database & Storage Schema
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
-- ============================================================================

-- 1. Member Profiles, Photo, GHIN & WITB Table (Explicit Columns)
create table if not exists public.ocgb_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  member_id text unique,
  email text not null,
  full_name text not null,
  team_id text not null default '',
  profile_photo_url text not null default '',
  handicap numeric(4,1) not null default 12.0,
  ghin_number text not null default '',
  ghin_index numeric(4,1),
  ghin_club text not null default 'Oc Golfbang (SCGA)',
  ghin_expire_date text not null default '2027-12-31',
  favorite_course text not null default '',
  bio_en text not null default '',
  bio_kr text not null default '',
  -- What's In The Bag (WITB) Explicit Columns
  witb_driver text not null default '',
  witb_wood text not null default '',
  witb_hybrid text not null default '',
  witb_irons text not null default '',
  witb_wedges text not null default '',
  witb_putter text not null default '',
  witb_ball text not null default '',
  witb_bag text not null default '',
  updated_at timestamptz not null default now()
);

-- Safe additive columns if table already existed from earlier version
alter table public.ocgb_profiles add column if not exists profile_photo_url text not null default '';
alter table public.ocgb_profiles add column if not exists ghin_number text not null default '';
alter table public.ocgb_profiles add column if not exists ghin_index numeric(4,1);
alter table public.ocgb_profiles add column if not exists ghin_club text not null default 'Oc Golfbang (SCGA)';
alter table public.ocgb_profiles add column if not exists ghin_expire_date text not null default '2027-12-31';
alter table public.ocgb_profiles add column if not exists witb_driver text not null default '';
alter table public.ocgb_profiles add column if not exists witb_wood text not null default '';
alter table public.ocgb_profiles add column if not exists witb_hybrid text not null default '';
alter table public.ocgb_profiles add column if not exists witb_irons text not null default '';
alter table public.ocgb_profiles add column if not exists witb_wedges text not null default '';
alter table public.ocgb_profiles add column if not exists witb_putter text not null default '';
alter table public.ocgb_profiles add column if not exists witb_ball text not null default '';
alter table public.ocgb_profiles add column if not exists witb_bag text not null default '';

alter table public.ocgb_profiles enable row level security;

drop policy if exists "Public read profiles" on public.ocgb_profiles;
create policy "Public read profiles"
  on public.ocgb_profiles for select
  using (true);

drop policy if exists "Users insert own profile" on public.ocgb_profiles;
create policy "Users insert own profile"
  on public.ocgb_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users update own profile" on public.ocgb_profiles;
create policy "Users update own profile"
  on public.ocgb_profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Supabase Storage Bucket for Member Profile Photos (ocgb-avatars)
insert into storage.buckets (id, name, public)
values ('ocgb-avatars', 'ocgb-avatars', true)
on conflict (id) do nothing;

drop policy if exists "Public read avatars" on storage.objects;
create policy "Public read avatars"
  on storage.objects for select
  using (bucket_id = 'ocgb-avatars');

drop policy if exists "Users upload own avatar" on storage.objects;
create policy "Users upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'ocgb-avatars');

drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'ocgb-avatars')
  with check (bucket_id = 'ocgb-avatars');

drop policy if exists "Users delete own avatar" on storage.objects;
create policy "Users delete own avatar"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'ocgb-avatars');

-- 3. Shared Tournament RSVPs
create table if not exists public.ocgb_rsvps (
  id bigint generated always as identity primary key,
  tournament_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_name text not null,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

alter table public.ocgb_rsvps enable row level security;

drop policy if exists "Public read rsvps" on public.ocgb_rsvps;
create policy "Public read rsvps"
  on public.ocgb_rsvps for select
  using (true);

drop policy if exists "Authenticated users manage own rsvp" on public.ocgb_rsvps;
create policy "Authenticated users manage own rsvp"
  on public.ocgb_rsvps for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated users delete own rsvp" on public.ocgb_rsvps;
create policy "Authenticated users delete own rsvp"
  on public.ocgb_rsvps for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. Shared Club Board Posts (Member Posts)
create table if not exists public.ocgb_board_posts (
  id text primary key,
  category text not null default 'free',
  title text not null,
  content text not null,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  author_team_id text,
  published_at timestamptz not null default now()
);

alter table public.ocgb_board_posts enable row level security;

drop policy if exists "Public read board posts" on public.ocgb_board_posts;
create policy "Public read board posts"
  on public.ocgb_board_posts for select
  using (true);

drop policy if exists "Authenticated users create board posts" on public.ocgb_board_posts;
create policy "Authenticated users create board posts"
  on public.ocgb_board_posts for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "Authenticated users delete own board posts" on public.ocgb_board_posts;
create policy "Authenticated users delete own board posts"
  on public.ocgb_board_posts for delete
  to authenticated
  using (auth.uid() = author_id);

drop policy if exists "Authenticated users update own board posts" on public.ocgb_board_posts;
create policy "Authenticated users update own board posts"
  on public.ocgb_board_posts for update
  to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- 5. Shared Comments (Club Board & Golf News)
create table if not exists public.ocgb_board_comments (
  id text primary key,
  post_id text not null,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.ocgb_board_comments enable row level security;

drop policy if exists "Public read board comments" on public.ocgb_board_comments;
create policy "Public read board comments"
  on public.ocgb_board_comments for select
  using (true);

drop policy if exists "Authenticated users create board comments" on public.ocgb_board_comments;
create policy "Authenticated users create board comments"
  on public.ocgb_board_comments for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "Authenticated users delete own board comments" on public.ocgb_board_comments;
create policy "Authenticated users delete own board comments"
  on public.ocgb_board_comments for delete
  to authenticated
  using (auth.uid() = author_id);

-- 6. Auto-sync trigger: whenever a new user signs up in auth.users, register their profile row immediately
create or replace function public.handle_new_ocgb_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member_id text;
  v_full_name text;
begin
  v_full_name := coalesce(
    nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
  v_member_id := nullif(trim(coalesce(new.raw_user_meta_data->>'member_id', '')), '');

  insert into public.ocgb_profiles (
    user_id, member_id, email, full_name, team_id, handicap, profile_photo_url
  ) values (
    new.id,
    v_member_id,
    coalesce(new.email, ''),
    v_full_name,
    coalesce(new.raw_user_meta_data->>'team_id', ''),
    coalesce((new.raw_user_meta_data->>'handicap')::numeric, 12.0),
    coalesce(new.raw_user_meta_data->>'profile_photo', '')
  )
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_ocgb on auth.users;
create trigger on_auth_user_created_ocgb
  after insert on auth.users
  for each row execute function public.handle_new_ocgb_user();

-- 7. One-time Backfill: copy all ALREADY signed-up users (e.g. John Park, Wongu Kim, Paul Kim, Jehyung Kim)
-- from auth.users into public.ocgb_profiles so they immediately disappear from the Sign Up dropdown!
insert into public.ocgb_profiles (
  user_id, member_id, email, full_name, team_id, handicap, profile_photo_url,
  favorite_course, bio_en, bio_kr,
  witb_driver, witb_wood, witb_hybrid, witb_irons, witb_wedges, witb_putter, witb_ball, witb_bag
)
select
  u.id,
  coalesce(
    nullif(trim(coalesce(u.raw_user_meta_data->>'member_id', '')), ''),
    nullif(trim(both '-' from regexp_replace(lower(trim(coalesce(u.raw_user_meta_data->>'full_name', ''))), '[^a-z0-9]+', '-', 'g')), '')
  ),
  coalesce(u.email, ''),
  coalesce(nullif(trim(coalesce(u.raw_user_meta_data->>'full_name', '')), ''), split_part(coalesce(u.email, ''), '@', 1)),
  coalesce(u.raw_user_meta_data->>'team_id', ''),
  coalesce((u.raw_user_meta_data->>'handicap')::numeric, 12.0),
  coalesce(u.raw_user_meta_data->>'profile_photo', ''),
  coalesce(u.raw_user_meta_data->>'favorite_course', ''),
  coalesce(u.raw_user_meta_data->>'bio_en', ''),
  coalesce(u.raw_user_meta_data->>'bio_kr', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'driver', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'wood', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'hybrid', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'irons', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'wedges', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'putter', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'ball', ''),
  coalesce(u.raw_user_meta_data->'witb'->>'bag', '')
from auth.users u
order by u.created_at asc
on conflict do nothing;

-- 8. Explicit Table Privileges for anon & authenticated roles (required on modern Supabase)
grant usage on schema public to anon, authenticated;

grant select on public.ocgb_profiles to anon, authenticated;
grant insert, update on public.ocgb_profiles to authenticated;

grant select on public.ocgb_rsvps to anon, authenticated;
grant insert, delete on public.ocgb_rsvps to authenticated;
grant usage, select on sequence public.ocgb_rsvps_id_seq to authenticated;

grant select on public.ocgb_board_posts to anon, authenticated;
grant insert, update, delete on public.ocgb_board_posts to authenticated;

grant select on public.ocgb_board_comments to anon, authenticated;
grant insert, delete on public.ocgb_board_comments to authenticated;

-- 9. Members-Only Club Accounting Ledger & Private Receipts (see also supabase/accounting.sql)
create or replace function public.is_ocgb_account_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.ocgb_profiles p
      where p.user_id = auth.uid()
        and (
          p.member_id in ('jehyung-kim', 'paul-kim', 'wongu-kim', 'john-park')
          or lower(p.email) in (
            'endlessdb1@gmail.com',
            'pkimtkd@gmail.com',
            'kwmg7550@gmail.com',
            'krapnhoj@gmail.com'
          )
        )
    )
    or lower(coalesce(auth.jwt()->>'email', '')) in (
      'endlessdb1@gmail.com',
      'pkimtkd@gmail.com',
      'kwmg7550@gmail.com',
      'krapnhoj@gmail.com'
    );
$$;

create table if not exists public.ocgb_accounting_transactions (
  id text primary key,
  tx_date date not null,
  tx_type text not null check (tx_type in ('income', 'expense')),
  category text not null check (
    category in (
      'dues',
      'donation',
      'green_fee',
      'tournament_course',
      'prizes',
      'dining',
      'operations',
      'carryover',
      'other'
    )
  ),
  amount numeric(10, 2) not null check (amount > 0),
  description text not null,
  member_name text not null default '',
  event_tag text not null default '',
  payment_method text not null default 'venmo',
  receipt_url text not null default '',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ocgb_accounting_tx_date
  on public.ocgb_accounting_transactions (tx_date desc, created_at desc);

alter table public.ocgb_accounting_transactions enable row level security;

drop policy if exists "Authenticated members read accounting" on public.ocgb_accounting_transactions;
create policy "Authenticated members read accounting"
  on public.ocgb_accounting_transactions for select
  to authenticated
  using (true);

drop policy if exists "Account admins insert accounting" on public.ocgb_accounting_transactions;
create policy "Account admins insert accounting"
  on public.ocgb_accounting_transactions for insert
  to authenticated
  with check (public.is_ocgb_account_admin());

drop policy if exists "Account admins update accounting" on public.ocgb_accounting_transactions;
create policy "Account admins update accounting"
  on public.ocgb_accounting_transactions for update
  to authenticated
  using (public.is_ocgb_account_admin())
  with check (public.is_ocgb_account_admin());

drop policy if exists "Account admins delete accounting" on public.ocgb_accounting_transactions;
create policy "Account admins delete accounting"
  on public.ocgb_accounting_transactions for delete
  to authenticated
  using (public.is_ocgb_account_admin());

revoke all on public.ocgb_accounting_transactions from anon;
grant select, insert, update, delete on public.ocgb_accounting_transactions to authenticated;

insert into storage.buckets (id, name, public)
values ('ocgb-receipts', 'ocgb-receipts', false)
on conflict (id) do update set public = false;

drop policy if exists "Authenticated members view receipts" on storage.objects;
create policy "Authenticated members view receipts"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'ocgb-receipts');

drop policy if exists "Account admins upload receipts" on storage.objects;
create policy "Account admins upload receipts"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'ocgb-receipts' and public.is_ocgb_account_admin());

drop policy if exists "Account admins update receipts" on storage.objects;
create policy "Account admins update receipts"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'ocgb-receipts' and public.is_ocgb_account_admin())
  with check (bucket_id = 'ocgb-receipts' and public.is_ocgb_account_admin());

drop policy if exists "Account admins delete receipts" on storage.objects;
create policy "Account admins delete receipts"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'ocgb-receipts' and public.is_ocgb_account_admin());

-- 10. Monthly Tournament Green Fee Tracker & Live Sync (see also supabase/tournament_fees.sql)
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
