-- ============================================================
-- NNB House Construction Tracker – Supabase Schema & Realtime
-- Run this once in Supabase Dashboard → SQL Editor → New Query
-- ============================================================

create table if not exists public.entries (
  id             bigint primary key,
  project_key    text not null default 'nnb-house',
  date           text not null,
  category       text not null,
  material       text not null,
  vendor         text not null default '',
  quantity       double precision not null default 0,
  unit           text not null default 'nos',
  rate           double precision not null default 0,
  labour_charge  double precision not null default 0,
  material_price double precision not null default 0,
  actual_price   double precision not null default 0,
  paid_price     double precision not null default 0,
  total_price    double precision not null default 0,
  floor          text not null default 'Foundation',
  notes          text not null default '',
  updated_at     timestamptz not null default now()
);

create index if not exists entries_project_key_idx on public.entries (project_key);

create table if not exists public.project_settings (
  project_key   text primary key,
  project_name  text not null default 'NNB House',
  project_info  jsonb not null default '{}'::jsonb,
  floor_plans   jsonb not null default '[]'::jsonb,
  updated_at    timestamptz not null default now()
);

-- Enable Row Level Security with shared-tracker policies
alter table public.entries enable row level security;
alter table public.project_settings enable row level security;

drop policy if exists "Public read entries" on public.entries;
create policy "Public read entries"
  on public.entries for select
  using (true);

drop policy if exists "Public write entries" on public.entries;
create policy "Public write entries"
  on public.entries for all
  using (true)
  with check (true);

drop policy if exists "Public read project_settings" on public.project_settings;
create policy "Public read project_settings"
  on public.project_settings for select
  using (true);

drop policy if exists "Public write project_settings" on public.project_settings;
create policy "Public write project_settings"
  on public.project_settings for all
  using (true)
  with check (true);

-- Enable Realtime broadcasts for instant cross-device updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'entries'
  ) then
    alter publication supabase_realtime add table public.entries;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_settings'
  ) then
    alter publication supabase_realtime add table public.project_settings;
  end if;
end $$;
