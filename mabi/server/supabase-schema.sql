-- Mabi — Supabase Postgres schema (19 tables)
-- Run this once in your Supabase project (SQL Editor), or let the migration
-- `create_mabi_tables` do it. The server also works without it, falling
-- back to the local JSON file.
do $$
declare t text;
begin
  foreach t in array array['users','foods','recipes','exercises','diary_entries','water_entries','weight_entries','exercise_logs','planner_items','favorites','subscriptions','day_notes']
  loop
    execute format('create table if not exists public.%I (id text primary key, user_id text, entry_date text, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('create index if not exists %I_user_id_idx on public.%I (user_id)', t, t);
    execute format('create index if not exists %I_entry_date_idx on public.%I (entry_date)', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
create table if not exists public.app_meta (id text primary key, data jsonb not null, updated_at timestamptz not null default now());
alter table public.app_meta enable row level security;

-- Market tables (supermarkets, orders, GPS delivery)
do $$
declare t text;
begin
  foreach t in array array['stores','store_products','orders','couriers']
  loop
    execute format('create table if not exists public.%I (id text primary key, user_id text, entry_date text, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('create index if not exists %I_user_id_idx on public.%I (user_id)', t, t);
    execute format('create index if not exists %I_entry_date_idx on public.%I (entry_date)', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Finance settings (admin system page: commission / courier payout rates)
do $$
declare t text;
begin
  foreach t in array array['settings']
  loop
    execute format('create table if not exists public.%I (id text primary key, user_id text, entry_date text, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('create index if not exists %I_user_id_idx on public.%I (user_id)', t, t);
    execute format('create index if not exists %I_entry_date_idx on public.%I (entry_date)', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Parcel deliveries A → B (pickup → drop-off with handover codes + GPS trail)
do $$
declare t text;
begin
  foreach t in array array['deliveries']
  loop
    execute format('create table if not exists public.%I (id text primary key, user_id text, entry_date text, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('create index if not exists %I_user_id_idx on public.%I (user_id)', t, t);
    execute format('create index if not exists %I_entry_date_idx on public.%I (entry_date)', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
