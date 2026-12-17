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
  team_id text not null default 'white-tigers',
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
  with check (
    bucket_id = 'ocgb-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update own avatar" on storage.objects;
create policy "Users update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'ocgb-avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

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
