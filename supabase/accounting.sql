-- ============================================================================
-- OCGB Korean Golf League — Members-Only Club Accounting Ledger & Receipts
-- Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run
--
-- Security Model:
--   • Anonymous (logged-out) visitors: ZERO access (cannot read or write)
--   • Authenticated OCGB members: READ-ONLY access to ledger & receipts
--   • Board Officers / Treasurers (4 authorized accounts): FULL CRUD access
--       1. Jehyung Kim (jehyung-kim / endlessdb1@gmail.com)
--       2. Paul Kim    (paul-kim    / pkimtkd@gmail.com)
--       3. Wongu Kim   (wongu-kim   / kwmg7550@gmail.com)
--       4. John Park   (john-park   / krapnhoj@gmail.com)
-- ============================================================================

-- 1. Authorized Treasurer / Officer helper function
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

-- 2. Club Accounting Transactions Table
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

create index if not exists idx_ocgb_accounting_category
  on public.ocgb_accounting_transactions (category);

-- 3. Strict Row Level Security (Authenticated Members Read, 4 Officers Write)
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

-- Explicit table grants: NO access for anon
revoke all on public.ocgb_accounting_transactions from anon;
grant select, insert, update, delete on public.ocgb_accounting_transactions to authenticated;

-- 4. Private Storage Bucket for Receipt Photos (ocgb-receipts)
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
