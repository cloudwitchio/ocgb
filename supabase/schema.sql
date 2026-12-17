-- ============================================================================
-- OCGB Korean Golf League — Supabase Multi-Device Cloud Sync Schema (Optional)
-- Paste into Supabase Dashboard -> SQL Editor -> Run (takes ~2 seconds)
-- Note: Email/Password Sign Up & Login already work immediately without this!
-- Running this SQL additionally enables real-time shared WITB edits,
-- tournament RSVPs, and Club Board posts/comments across all members' devices.
-- ============================================================================

-- 1. Member Profile & WITB Overrides (linked to auth.users)
create table if not exists public.ocgb_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  member_id text unique,
  email text not null,
  full_name text not null,
  team_id text not null default 'white-tigers',
  handicap numeric not null default 12.0,
  favorite_course text default '',
  bio_en text default '',
  bio_kr text default '',
  profile_photo text default '',
  witb_json jsonb default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.ocgb_profiles enable row level security;

create policy "Public read profiles"
  on public.ocgb_profiles for select
  using (true);

create policy "Users insert own profile"
  on public.ocgb_profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users update own profile"
  on public.ocgb_profiles for update
  to authenticated
  using (auth.uid() = user_id);

-- 2. Shared Tournament RSVPs
create table if not exists public.ocgb_rsvps (
  id bigint generated always as identity primary key,
  tournament_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_name text not null,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

alter table public.ocgb_rsvps enable row level security;

create policy "Public read rsvps"
  on public.ocgb_rsvps for select
  using (true);

create policy "Authenticated users manage own rsvp"
  on public.ocgb_rsvps for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Authenticated users delete own rsvp"
  on public.ocgb_rsvps for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Shared Club Board Posts (Member Posts)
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

create policy "Public read board posts"
  on public.ocgb_board_posts for select
  using (true);

create policy "Authenticated users create board posts"
  on public.ocgb_board_posts for insert
  to authenticated
  with check (auth.uid() = author_id);

-- 4. Shared Comments (for both Club Board & Golf News articles)
create table if not exists public.ocgb_board_comments (
  id text primary key,
  post_id text not null,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.ocgb_board_comments enable row level security;

create policy "Public read board comments"
  on public.ocgb_board_comments for select
  using (true);

create policy "Authenticated users create board comments"
  on public.ocgb_board_comments for insert
  to authenticated
  with check (auth.uid() = author_id);
