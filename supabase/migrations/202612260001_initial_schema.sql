-- ORYTH backend foundation
-- Apply this migration in the Supabase SQL Editor.
-- User-owned rows are protected by Row Level Security (RLS).

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 2,
  app_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_app_state_data_is_object check (jsonb_typeof(app_data) = 'object')
);

create table if not exists public.user_planets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  planet_type text not null,
  planet_seed bigint not null,
  appearance jsonb not null default '{}'::jsonb,
  progression jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists user_app_state_updated_at_idx
  on public.user_app_state (updated_at desc);

drop trigger if exists user_profiles_set_updated_at on public.user_profiles;
create trigger user_profiles_set_updated_at
before update on public.user_profiles
for each row execute function public.set_updated_at();

drop trigger if exists user_app_state_set_updated_at on public.user_app_state;
create trigger user_app_state_set_updated_at
before update on public.user_app_state
for each row execute function public.set_updated_at();

drop trigger if exists user_planets_set_updated_at on public.user_planets;
create trigger user_planets_set_updated_at
before update on public.user_planets
for each row execute function public.set_updated_at();

-- Each newly-created Supabase Auth user receives a profile and one persistent,
-- randomly generated planet identity. The random seed/type are never regenerated
-- on ordinary sign-in or app-data synchronization.
create or replace function public.handle_new_oryth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  planet_types text[] := array['terrestrial', 'ocean', 'ice', 'desert', 'volcanic', 'toxic', 'rocky'];
  chosen_type text;
  chosen_seed bigint;
begin
  insert into public.user_profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  chosen_type := planet_types[1 + floor(random() * array_length(planet_types, 1))::integer];
  chosen_seed := floor(random() * 9007199254740991)::bigint;

  insert into public.user_planets (user_id, planet_type, planet_seed)
  values (new.id, chosen_type, chosen_seed)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_oryth on auth.users;
create trigger on_auth_user_created_oryth
after insert on auth.users
for each row execute procedure public.handle_new_oryth_user();

alter table public.user_profiles enable row level security;
alter table public.user_app_state enable row level security;
alter table public.user_planets enable row level security;

drop policy if exists "Users can read their own profile" on public.user_profiles;
create policy "Users can read their own profile"
on public.user_profiles for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
on public.user_profiles for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can read their own app state" on public.user_app_state;
create policy "Users can read their own app state"
on public.user_app_state for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own app state" on public.user_app_state;
create policy "Users can insert their own app state"
on public.user_app_state for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own app state" on public.user_app_state;
create policy "Users can update their own app state"
on public.user_app_state for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can read their own planet" on public.user_planets;
create policy "Users can read their own planet"
on public.user_planets for select
to authenticated
using (auth.uid() = user_id);

-- Planet identity is created only by the trusted auth trigger.
-- Clients cannot insert, delete, or change planet_type/planet_seed.
